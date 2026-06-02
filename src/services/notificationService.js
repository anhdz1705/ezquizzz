import { API_BASE_URL } from './apiConfig';

const API_URL = `${API_BASE_URL}/notifications`;

function authHeaders() {
    const token = localStorage.getItem('quizz_token');
    return {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
    };
}

async function request(endpoint, options = {}) {
    const response = await fetch(`${API_URL}${endpoint}`, {
        ...options,
        headers: {
            ...authHeaders(),
            ...(options.headers || {}),
        },
    });

    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
        throw new Error(result.message || 'Không thể tải thông báo.');
    }

    return result;
}

export function getNotifications(limit = 8) {
    return request(`?limit=${limit}`);
}

export function getUnreadNotificationCount() {
    return request('/unread-count');
}

export function markNotificationAsRead(id) {
    return request(`/${id}/read`, { method: 'PATCH' });
}

export function markAllNotificationsAsRead() {
    return request('/read-all', { method: 'PATCH' });
}
