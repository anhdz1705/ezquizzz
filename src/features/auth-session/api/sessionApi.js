import { API_BASE_URL, request } from '@/shared/api/client';

const API = `${API_BASE_URL}/auth`;

const req = (path, options = {}) => request(`${API}${path}`, {
    requireToken: true,
    fallbackMessage: 'Không thể cập nhật phiên đăng nhập.',
    ...options,
});

export const getSessions = () => req('/sessions');
export const revokeSession = (id) => req(`/sessions/${id}`, { method: 'DELETE' });
export const revokeOtherSessions = () => req('/sessions/others', { method: 'DELETE' });
