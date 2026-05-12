const API_URL = 'http://localhost:5000/api/admin';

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

export const getAdminTeacherRequests = () => request('/teacher-requests');

export const approveAdminTeacherRequest = (id, reviewNote = '') => request(`/teacher-requests/${id}/approve`, {
    method: 'POST',
    body: JSON.stringify({ review_note: reviewNote }),
});

export const rejectAdminTeacherRequest = (id, reviewNote = '') => request(`/teacher-requests/${id}/reject`, {
    method: 'POST',
    body: JSON.stringify({ review_note: reviewNote }),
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
