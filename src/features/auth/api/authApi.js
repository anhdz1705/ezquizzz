/**
 * Auth Service — Quản lý xác thực người dùng
 * Kết nối với backend MySQL thông qua VITE_API_BASE_URL.
 */

import { API_BASE_URL } from '@/shared/api/config';

const API_URL = `${API_BASE_URL}/auth`;
const USER_KEY = 'quizUser';
const TOKEN_KEY = 'quizz_token';
let refreshRequest = null;

// Lưu user và token vào localStorage
function setSession(user, token) {
    if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
    if (token) localStorage.setItem(TOKEN_KEY, token);
    return user;
}

// Xóa session
function clearSession() {
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem(TOKEN_KEY);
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

export async function loginStudent(email, password) {
    const data = await fetchAPI('/login', { email, password, role: 'student' });
    return setSession(data.user, data.token);
}

export async function loginTeacher(email, password) {
    const data = await fetchAPI('/login', { email, password, role: 'teacher' });
    return setSession(data.user, data.token);
}

export async function loginAdmin(email, password) {
    const data = await fetchAPI('/login', { email, password, role: 'admin' });
    return setSession(data.user, data.token);
}

/* ── Google Login (Student only) ───────────────────── */

export async function loginWithGoogle(credential) {
    const data = await fetchAPI('/google-login', { credential });
    return setSession(data.user, data.token);
}

/* ── Register (Student) ────────────────────────────── */

export async function registerStudent(name, email, password) {
    const data = await fetchAPI('/register', { name, email, password, role: 'student' });
    return setSession(data.user, data.token);
}

export async function registerTeacher(name, email, password) {
    return fetchAPI('/register/teacher', { name, email, password });
}

export async function verifyEmail(token) {
    const data = await fetchAPI('/verify-email', { token });
    return setSession(data.user, data.token);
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

/* ── Logout ─────────────────────────────────────────── */

export function refreshSession() {
    // React Strict Mode can mount providers twice in development. Sharing the
    // in-flight request prevents a refresh-token rotation race between mounts.
    if (!refreshRequest) {
        refreshRequest = fetch(`${API_URL}/refresh`, {
            method: 'POST',
            credentials: 'include',
        })
            .then(async (response) => {
                const result = await response.json().catch(() => ({}));
                if (!response.ok) {
                    throw new Error(result.message || 'Phien dang nhap da het han');
                }
                return setSession(result.user, result.token);
            })
            .finally(() => {
                refreshRequest = null;
            });
    }

    return refreshRequest;
}

export function logout() {
    fetch(`${API_URL}/logout`, {
        method: 'POST',
        credentials: 'include',
    }).catch(() => {});
    clearSession();
}

/* ── Get Current User ──────────────────────────────── */

export function getCurrentUser() {
    const data = localStorage.getItem(USER_KEY);
    if (!data) return null;

    try {
        return JSON.parse(data);
    } catch {
        clearSession();
        return null;
    }
}

export function getToken() {
    return localStorage.getItem(TOKEN_KEY);
}
