import { API_BASE_URL, request } from '@/shared/api/client';

const API_URL = `${API_BASE_URL}/admin`;

// Giữ nguyên hành vi adminService cũ: parse lỗi thành {} (không strictJson),
// luôn gửi Authorization.
export const getAdminDashboard = (params = {}) => {
    const query = new URLSearchParams();
    if (params?.semesterId) {
        query.set('semester_id', String(params.semesterId));
    }
    const suffix = query.toString() ? `?${query.toString()}` : '';
    return request(`${API_URL}/dashboard${suffix}`, {
        fallbackMessage: 'Không thể kết nối đến máy chủ.',
        requireToken: true,
    });
};
