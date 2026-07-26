import { API_BASE_URL } from './apiConfig';

const API_URL = `${API_BASE_URL}/admin`;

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
        throw new Error(result.message || 'Không thể kết nối đến máy chủ.');
    }
    return result;
}

function withQuery(endpoint, params = {}) {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== '') query.set(key, value);
    });
    const queryString = query.toString();
    return queryString ? `${endpoint}?${queryString}` : endpoint;
}

export const getAdminDashboard = () => request('/dashboard');

export const getAdminPaymentSummary = () => request('/payments/summary');

export const getAdminPayments = (params = {}) => request(withQuery('/payments', params));

export const getAdminPaymentDetail = (id) => request(`/payments/${id}`);

export const getAdminUsers = (params = {}) => request(withQuery('/users', params));

export const updateAdminUserStatus = (id, status) => request(`/users/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
});

export const getAdminCategories = (params = {}) => request(withQuery('/categories', params));

export const createAdminCategory = (data) => request('/categories', {
    method: 'POST',
    body: JSON.stringify(data),
});

export const updateAdminCategory = (id, data) => request(`/categories/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
});

export const deleteAdminCategory = (id) => request(`/categories/${id}`, {
    method: 'DELETE',
});

export const getAdminCommunityContributions = (params = {}) => request(withQuery('/community-contributions', params));

export const getAdminCommunityContribution = (id) => request(`/community-contributions/${id}`);

export const approveAdminCommunityContribution = (id, adminNote = '') => request(`/community-contributions/${id}/approve`, {
    method: 'PUT',
    body: JSON.stringify({ adminNote }),
});

export const rejectAdminCommunityContribution = (id, adminNote) => request(`/community-contributions/${id}/reject`, {
    method: 'PUT',
    body: JSON.stringify({ adminNote }),
});
