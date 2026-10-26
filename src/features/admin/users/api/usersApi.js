import { API_BASE_URL, request, withQuery } from '@/shared/api/client';

const API_URL = `${API_BASE_URL}/admin`;

const req = (endpoint, options = {}) => request(`${API_URL}${endpoint}`, {
    fallbackMessage: 'Không thể kết nối đến máy chủ.',
    requireToken: true,
    ...options,
});

export const getAdminUsers = (params = {}) => req(withQuery('/users', params));

export const updateAdminUserStatus = (id, status) => req(`/users/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
});

export const createAdminUser = (userData) => req('/users', {
    method: 'POST',
    body: JSON.stringify(userData),
});

export const resetAdminUserPassword = (id, password = null) => req(`/users/${id}/reset-password`, {
    method: 'POST',
    body: JSON.stringify({ password }),
});
