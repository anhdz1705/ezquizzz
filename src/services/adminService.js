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

export const getAdminInstitutions = (params = {}) => request(withQuery('/institutions', params));

export const createAdminInstitution = (data) => request('/institutions', {
    method: 'POST',
    body: JSON.stringify(data),
});

export const updateAdminInstitution = (id, data) => request(`/institutions/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
});

export const approveAdminInstitution = (id, adminNote = '') => request(`/institutions/${id}/approve`, {
    method: 'PUT',
    body: JSON.stringify({ adminNote }),
});

export const rejectAdminInstitution = (id, adminNote = '') => request(`/institutions/${id}/reject`, {
    method: 'PUT',
    body: JSON.stringify({ adminNote }),
});

export const deactivateAdminInstitution = (id, adminNote = '') => request(`/institutions/${id}/deactivate`, {
    method: 'PUT',
    body: JSON.stringify({ adminNote }),
});

function toQuery(params = {}) {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== '' && value !== 'all') query.set(key, value);
    });
    const queryString = query.toString();
    return queryString ? `?${queryString}` : '';
}

export const getAdminTeacherRequests = (params = {}) => request(`/teacher-requests${toQuery(params)}`);

export const getAdminTeacherRequest = (id) => request(`/teacher-requests/${id}`);

export const approveAdminTeacherRequest = (id, adminNote = '') => request(`/teacher-requests/${id}/approve`, {
    method: 'PUT',
    body: JSON.stringify({ adminNote }),
});

export const rejectAdminTeacherRequest = (id, adminNote = '') => request(`/teacher-requests/${id}/reject`, {
    method: 'PUT',
    body: JSON.stringify({ adminNote }),
});

export const requestMoreInfoTeacherRequest = (id, adminNote = '') => request(`/teacher-requests/${id}/request-more-info`, {
    method: 'PUT',
    body: JSON.stringify({ adminNote }),
});

export function subscribeTeacherRequestUpdates(onUpdate, onError) {
    const token = localStorage.getItem('quizz_token');
    if (!token || typeof EventSource === 'undefined') return () => {};

    const source = new EventSource(`${API_URL}/teacher-requests/stream?token=${encodeURIComponent(token)}`);
    source.addEventListener('teacher_requests_changed', (event) => {
        const payload = event.data ? JSON.parse(event.data) : {};
        onUpdate?.(payload);
    });
    source.onerror = (event) => {
        onError?.(event);
    };

    return () => source.close();
}
