import { API_BASE_URL, request, withQuery } from '@/shared/api/client';

const API_URL = `${API_BASE_URL}/admin`;

const req = (endpoint, options = {}) => request(`${API_URL}${endpoint}`, {
    fallbackMessage: 'Không thể kết nối đến máy chủ.',
    requireToken: true,
    ...options,
});

export const getAdminCategories = (params = {}) => req(withQuery('/categories', params));

export const createAdminCategory = (data) => req('/categories', {
    method: 'POST',
    body: JSON.stringify(data),
});

export const updateAdminCategory = (id, data) => req(`/categories/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
});

export const deleteAdminCategory = (id) => req(`/categories/${id}`, {
    method: 'DELETE',
});
