import { API_BASE_URL } from './config';

const USER_KEY = 'quizUser';
const TOKEN_KEY = 'quizz_token';
const REFRESH_TOKEN_KEY = 'quizz_refresh_token';
const REFRESH_LOCK_KEY = 'quizz_refresh_lock_v1';
const REFRESH_LOCK_MS = 8000;
const REFRESH_CHANNEL_NAME = 'ezquizzz_auth_session';
const tabId = globalThis.crypto?.randomUUID?.()
    || `tab-${Date.now()}-${Math.random().toString(16).slice(2)}`;

let refreshRequest = null;
const subscribers = new Set();
const channel = typeof BroadcastChannel === 'function'
    ? new BroadcastChannel(REFRESH_CHANNEL_NAME)
    : null;

function emitSessionEvent(event, broadcast = true) {
    subscribers.forEach((subscriber) => subscriber(event));
    if (broadcast) channel?.postMessage(event);
}

channel?.addEventListener('message', (event) => {
    if (!event.data || event.data.source === tabId) return;
    emitSessionEvent(event.data, false);
});

window.addEventListener('storage', (event) => {
    if (![USER_KEY, TOKEN_KEY].includes(event.key)) return;
    emitSessionEvent({
        type: event.newValue ? 'session_updated' : 'session_cleared',
        source: 'storage',
        user: getSessionUser(),
    }, false);
});

export function getAccessToken() {
    return localStorage.getItem(TOKEN_KEY);
}

export function getRefreshToken() {
    return localStorage.getItem(REFRESH_TOKEN_KEY);
}

export function getSessionUser() {
    const data = localStorage.getItem(USER_KEY);
    if (!data) return null;
    try {
        return JSON.parse(data);
    } catch {
        clearSession();
        return null;
    }
}

export function storeSession(user, token, { refreshToken, broadcast = true } = {}) {
    if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
    if (token) localStorage.setItem(TOKEN_KEY, token);
    if (refreshToken) localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
    emitSessionEvent({
        type: 'session_updated',
        source: tabId,
        user: user || getSessionUser(),
    }, broadcast);
    return user;
}

export function clearSession({ broadcast = true } = {}) {
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
    emitSessionEvent({
        type: 'session_cleared',
        source: tabId,
        user: null,
    }, broadcast);
}

export function subscribeSession(listener) {
    subscribers.add(listener);
    return () => subscribers.delete(listener);
}

async function performRefresh() {
    const currentAccessToken = getAccessToken();
    const currentRefreshToken = getRefreshToken();
    const headers = {};
    if (currentAccessToken) {
        headers.Authorization = `Bearer ${currentAccessToken}`;
    }
    if (currentRefreshToken) {
        headers['Content-Type'] = 'application/json';
        headers['X-Refresh-Token'] = currentRefreshToken;
    }

    const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        ...(Object.keys(headers).length ? { headers } : {}),
        ...(currentRefreshToken ? { body: JSON.stringify({ refreshToken: currentRefreshToken }) } : {}),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
        const error = new Error(result.message || 'Phiên đăng nhập đã hết hạn');
        error.status = response.status;
        error.code = result.code;
        throw error;
    }
    const previousUser = getSessionUser();
    const mergedUser = previousUser?.is_exam_bypass_session && result.user
        ? { ...result.user, must_change_password: false, is_exam_bypass_session: true }
        : result.user;
    return storeSession(mergedUser, result.token, { refreshToken: result.refreshToken });
}

function readRefreshLock() {
    try {
        return JSON.parse(localStorage.getItem(REFRESH_LOCK_KEY) || 'null');
    } catch {
        return null;
    }
}

function waitForAnotherTab(startingToken, timeoutMs) {
    return new Promise((resolve) => {
        let settled = false;
        const finish = () => {
            if (settled) return;
            settled = true;
            unsubscribe();
            clearTimeout(timer);
            resolve(getSessionUser());
        };
        const unsubscribe = subscribeSession((event) => {
            if (event.type === 'session_cleared' || getAccessToken() !== startingToken) finish();
        });
        const timer = setTimeout(finish, timeoutMs);
    });
}

async function refreshWithStorageLock(startingToken) {
    const existingLock = readRefreshLock();
    const now = Date.now();
    if (existingLock?.owner && existingLock.owner !== tabId && existingLock.expiresAt > now) {
        await waitForAnotherTab(startingToken, existingLock.expiresAt - now + 250);
        if (getAccessToken() !== startingToken) return getSessionUser();
    }

    const lock = { owner: tabId, expiresAt: Date.now() + REFRESH_LOCK_MS };
    localStorage.setItem(REFRESH_LOCK_KEY, JSON.stringify(lock));
    const acquired = readRefreshLock();
    if (acquired?.owner !== tabId) {
        await waitForAnotherTab(startingToken, REFRESH_LOCK_MS);
        if (getAccessToken() !== startingToken) return getSessionUser();
        return refreshWithStorageLock(startingToken);
    }

    try {
        if (getAccessToken() !== startingToken) return getSessionUser();
        return await performRefresh();
    } finally {
        if (readRefreshLock()?.owner === tabId) {
            localStorage.removeItem(REFRESH_LOCK_KEY);
        }
    }
}

export function refreshSession({ staleToken } = {}) {
    if (refreshRequest) return refreshRequest;
    const startingToken = staleToken || getAccessToken();
    if (!getSessionUser() || !startingToken) {
        return Promise.reject(new Error('Phiên đăng nhập đã hết hạn'));
    }
    if (staleToken && getAccessToken() !== staleToken) {
        return Promise.resolve(getSessionUser());
    }

    const refreshWork = globalThis.navigator?.locks?.request
        ? navigator.locks.request('ezquizzz-auth-refresh', async () => {
            if (getAccessToken() !== startingToken) return getSessionUser();
            return performRefresh();
        })
        : refreshWithStorageLock(startingToken);

    refreshRequest = Promise.resolve(refreshWork).finally(() => {
        refreshRequest = null;
    });
    return refreshRequest;
}
