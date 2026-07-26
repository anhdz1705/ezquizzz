import { API_BASE_URL, request } from '@/shared/api/client';

const API_URL = `${API_BASE_URL}/admin`;

// Giữ nguyên hành vi adminService cũ: parse lỗi thành {} (không strictJson),
// luôn gửi Authorization.
export const getAdminDashboard = () => request(`${API_URL}/dashboard`, {
    fallbackMessage: 'Không thể kết nối đến máy chủ.',
    requireToken: true,
});
