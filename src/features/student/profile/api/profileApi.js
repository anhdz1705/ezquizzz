import { API_BASE_URL, request, uploadWithProgress } from '@/shared/api/client';

const API_URL = `${API_BASE_URL}/student-dashboard`;

const req = (endpoint, options = {}) => request(`${API_URL}${endpoint}`, {
    fallbackMessage: 'Không thể tải dữ liệu Dashboard',
    strictJson: true,
    ...options,
});

export function updateDashboardProfile(profile) {
    return req('/profile', { method: 'PATCH', body: JSON.stringify(profile) });
}

export function updateDashboardPassword(passwordData) {
    return req('/profile/password', { method: 'PATCH', body: JSON.stringify(passwordData) });
}

// Giữ nguyên hành vi upload cũ của studentDashboardService: body không parse
// được → reject, KHÔNG gọi onProgress(100), message lỗi giữ nguyên văn.
export function uploadDashboardAvatar(file, onProgress) {
    return uploadWithProgress(`${API_URL}/profile/avatar`, {
        file,
        onProgress,
        invalidResponseMessage: 'Phản hồi upload không hợp lệ.',
        errorFallbackMessage: 'Không thể upload ảnh đại diện.',
        networkErrorMessage: 'Không thể kết nối máy chủ upload.',
    });
}
