import { API_BASE_URL, request } from '@/shared/api/client';

const API_URL = `${API_BASE_URL}/student-dashboard`;

// Giữ nguyên hành vi studentDashboardService cũ: strictJson (throw khi body
// không phải JSON), chỉ gửi Authorization khi có token.
const req = (endpoint, options = {}) => request(`${API_URL}${endpoint}`, {
    fallbackMessage: 'Không thể tải dữ liệu Dashboard',
    strictJson: true,
    ...options,
});

export function getDashboardSummary() { return req('/summary'); }

export function getDashboardQuizzes(params) { return req(`/quizzes${buildQuery(params)}`); }

export function getDashboardHistory() { return req('/history'); }

export function lookupJoinCode(code) {
    return req('/join/lookup', { method: 'POST', body: JSON.stringify({ code }) });
}

export function joinQuizByCode(code, joinedBy = 'code') {
    return req('/join', { method: 'POST', body: JSON.stringify({ code, joinedBy }) });
}

// Route công khai (trang /join/:code) — không gửi header nào, parse chặt như cũ.
export function publicJoinLookup(code) {
    return request(`${API_BASE_URL}/join/${encodeURIComponent(code)}`, {
        fallbackMessage: 'Không thể tải thông tin bài kiểm tra',
        strictJson: true,
        headers: {},
    });
}

function buildQuery(params = {}) {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== '') {
            searchParams.set(key, String(value));
        }
    });
    const query = searchParams.toString();
    return query ? `?${query}` : '';
}
