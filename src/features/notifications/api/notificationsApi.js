import { API_BASE_URL, request } from '@/shared/api/client';
import { consumeSse } from '@/shared/api/sse';

const API_URL = `${API_BASE_URL}/notifications`;

// Giữ nguyên hành vi của services/notificationService.js cũ:
// luôn gửi header Authorization (kể cả khi chưa có token) + parse lỗi thành {}.
function req(endpoint, options = {}) {
    return request(`${API_URL}${endpoint}`, {
        fallbackMessage: 'Không thể tải thông báo.',
        requireToken: true,
        ...options,
    });
}

export function getNotifications(limit = 8) {
    return req(`?limit=${limit}`);
}

export function getUnreadNotificationCount() {
    return req('/unread-count');
}

export function markNotificationAsRead(id) {
    return req(`/${id}/read`, { method: 'PATCH' });
}

export function markAllNotificationsAsRead() {
    return req('/read-all', { method: 'PATCH' });
}

export function streamNotifications(options) {
    return consumeSse(`${API_URL}/stream`, options);
}
