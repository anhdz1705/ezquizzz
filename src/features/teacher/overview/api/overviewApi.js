import { API_BASE_URL, request } from '@/shared/api/client';

const API = `${API_BASE_URL}/teacher`;

export const getTeacherDashboard = () => request(`${API}/dashboard`, {
    fallbackMessage: 'Lỗi kết nối server',
    strictJson: true,
    requireToken: true,
});
