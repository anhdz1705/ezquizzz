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
    let closed = false;
    let retryTimer = null;
    let controller = null;

    const handleFrame = (frame) => {
        if (!frame.trim()) return;
        let eventName = 'message';
        const dataLines = [];

        frame.split(/\r?\n/).forEach((line) => {
            if (!line || line.startsWith(':')) return;
            const separatorIndex = line.indexOf(':');
            const field = separatorIndex === -1 ? line : line.slice(0, separatorIndex);
            const rawValue = separatorIndex === -1 ? '' : line.slice(separatorIndex + 1);
            const value = rawValue.startsWith(' ') ? rawValue.slice(1) : rawValue;
            if (field === 'event') eventName = value;
            if (field === 'data') dataLines.push(value);
        });

        if (eventName !== 'teacher_requests_changed') return;
        try {
            onUpdate?.(dataLines.length ? JSON.parse(dataLines.join('\n')) : {});
        } catch (error) {
            onError?.(error);
        }
    };

    const connect = async () => {
        const token = localStorage.getItem('quizz_token');
        if (!token || closed) return;

        controller = new AbortController();
        try {
            const response = await fetch(`${API_URL}/teacher-requests/stream`, {
                method: 'GET',
                headers: {
                    Accept: 'text/event-stream',
                    Authorization: `Bearer ${token}`,
                },
                signal: controller.signal,
            });

            if (!response.ok || !response.body) {
                throw new Error('Khong the mo kenh cap nhat Admin.');
            }

            const reader = response.body.getReader();
            const decoder = new TextDecoder();
            let buffer = '';

            while (!closed) {
                const { value, done } = await reader.read();
                if (done) break;
                buffer += decoder.decode(value, { stream: true });
                const frames = buffer.split(/\r?\n\r?\n/);
                buffer = frames.pop() || '';
                frames.forEach(handleFrame);
            }
        } catch (error) {
            if (!closed && error.name !== 'AbortError') {
                onError?.(error);
            }
        } finally {
            if (!closed) {
                retryTimer = window.setTimeout(connect, 2000);
            }
        }
    };

    connect();

    return () => {
        closed = true;
        if (retryTimer) window.clearTimeout(retryTimer);
        if (controller) controller.abort();
    };
}
