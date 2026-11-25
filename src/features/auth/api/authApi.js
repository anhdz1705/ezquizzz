/**
 * Auth Service — Quản lý xác thực người dùng
 * Kết nối với backend MySQL thông qua VITE_API_BASE_URL.
 */

import { API_BASE_URL } from '@/shared/api/config';
import {
    clearSession as clearCoordinatedSession,
    getAccessToken,
    getRefreshToken,
    getSessionUser,
    refreshSession as coordinateRefreshSession,
    storeSession,
} from '@/shared/api/sessionCoordinator';

const API_URL = `${API_BASE_URL}/auth`;

// Lưu user và token vào localStorage
function setSession(user, token, refreshToken) {
    return storeSession(user, token, { refreshToken });
}

// Xóa session
function clearSession() {
    clearCoordinatedSession();
}

// Hàm fetch chung để gọi API
async function fetchAPI(endpoint, data) {
    const response = await fetch(`${API_URL}${endpoint}`, {
        method: 'POST',
        credentials: 'include',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
    });

    const result = await response.json();
    if (!response.ok) {
        const error = new Error(result.message || 'Lỗi kết nối đến máy chủ');
        error.status = response.status;
        error.code = result.code;
        throw error;
    }
    return result;
}

/* ── Login ──────────────────────────────────────────── */

export async function loginStudent(identifier, password, options = {}) {
    const loginMode = options?.loginMode === 'bypass_code' ? 'bypass_code' : 'password';
    const data = await fetchAPI('/login', {
        email: identifier,
        identifier,
        password,
        role: 'student',
        loginMode,
    });
    return setSession(data.user, data.token, data.refreshToken);
}

export async function loginTeacher(email, password) {
    const data = await fetchAPI('/login', { email, password, role: 'teacher' });
    return setSession(data.user, data.token, data.refreshToken);
}

export async function loginAdmin(email, password) {
    const data = await fetchAPI('/login', { email, password, role: 'admin' });
    if (data.requiresTwoFactor) return data;
    return setSession(data.user, data.token, data.refreshToken);
}

export async function verifyAdminTwoFactorLogin(challengeToken, code) {
    const data = await fetchAPI('/2fa/verify-login', { challengeToken, code });
    return setSession(data.user, data.token, data.refreshToken);
}


/* ── Register (Student) ────────────────────────────── */

export async function registerStudent(name, email, password) {
    const data = await fetchAPI('/register', { name, email, password, role: 'student' });
    return setSession(data.user, data.token, data.refreshToken);
}

export async function registerTeacher(name, email, password) {
    return fetchAPI('/register/teacher', { name, email, password });
}

export async function verifyEmail(token) {
    const data = await fetchAPI('/verify-email', { token });
    return setSession(data.user, data.token, data.refreshToken);
}

export async function resendEmailVerification(email) {
    return fetchAPI('/resend-verification', { email });
}

/* ── Forgot Password ───────────────────────────────── */

export async function forgotPassword(email) {
    return await fetchAPI('/forgot-password', { email });
}

export async function resetPassword(token, newPassword) {
    return await fetchAPI('/reset-password', { token, newPassword });
}

export async function changePassword(currentPassword, newPassword) {
    const token = getAccessToken();
    const response = await fetch(`${API_URL}/change-password`, {
        method: 'POST',
        credentials: 'include',
        headers: {
            'Content-Type': 'application/json',
            ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ currentPassword, newPassword }),
    });

    const result = await response.json();
    if (!response.ok) {
        const error = new Error(result.message || 'Lỗi đổi mật khẩu.');
        error.status = response.status;
        throw error;
    }
    return result;
}

/* ── Logout ─────────────────────────────────────────── */

export function refreshSession() {
    return coordinateRefreshSession();
}

export function logout() {
    const refreshToken = getRefreshToken();
    fetch(`${API_URL}/logout`, {
        method: 'POST',
        credentials: 'include',
        ...(refreshToken ? {
            headers: {
                'Content-Type': 'application/json',
                'X-Refresh-Token': refreshToken,
            },
            body: JSON.stringify({ refreshToken }),
        } : {}),
    }).catch(() => {});
    clearSession();
}

/* ── Get Current User ──────────────────────────────── */

export function getCurrentUser() {
    return getSessionUser();
}

export function getToken() {
    return getAccessToken();
}
