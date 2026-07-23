import { API_BASE_URL } from './apiConfig';

const API_URL = API_BASE_URL;

function jsonHeaders(includeAuth = false) {
    const headers = { 'Content-Type': 'application/json' };
    const token = localStorage.getItem('quizz_token');
    if (includeAuth && token) headers.Authorization = `Bearer ${token}`;
    return headers;
}

async function fetchJson(endpoint, options = {}, includeAuth = false) {
    const response = await fetch(`${API_URL}${endpoint}`, {
        ...options,
        headers: {
            ...jsonHeaders(includeAuth),
            ...(options.headers || {}),
        },
    });

    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
        throw new Error(result.message || 'Không thể kết nối đến máy chủ.');
    }
    return result;
}

async function fetchForm(endpoint, formData, method = 'POST', includeAuth = false) {
    const token = localStorage.getItem('quizz_token');
    const headers = {};
    if (includeAuth && token) headers.Authorization = `Bearer ${token}`;

    const response = await fetch(`${API_URL}${endpoint}`, {
        method,
        headers,
        body: formData,
    });

    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
        throw new Error(result.message || 'Không thể gửi hồ sơ xác minh.');
    }
    return result;
}

export async function sendTeacherVerificationCode(email) {
    return fetchJson('/teacher-requests/send-verification-code', {
        method: 'POST',
        body: JSON.stringify({ email }),
    });
}

export async function verifyTeacherWorkEmail(email, code) {
    return fetchJson('/teacher-requests/verify-email', {
        method: 'POST',
        body: JSON.stringify({ email, code }),
    });
}

export async function submitTeacherVerificationRequest(form, evidenceFile) {
    const formData = new FormData();
    Object.entries(form).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
            formData.append(key, value);
        }
    });
    if (evidenceFile) formData.append('evidenceFile', evidenceFile);

    return fetchForm('/teacher-requests/submit', formData);
}

export async function getTeacherVerificationStatus(email) {
    const query = new URLSearchParams({ email }).toString();
    return fetchJson(`/teacher-requests/status?${query}`, {}, true);
}

export async function supplementTeacherVerificationRequest(id, form, evidenceFile) {
    const formData = new FormData();
    Object.entries(form).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
            formData.append(key, value);
        }
    });
    if (evidenceFile) formData.append('evidenceFile', evidenceFile);

    return fetchForm(`/teacher-requests/${id}/supplement`, formData, 'PUT', true);
}

export async function getTeacherRequests() {
    return fetchJson('/admin/teacher-requests', { method: 'GET' }, true);
}

export async function getTeacherRequestsByStatus(status) {
    const requests = await getTeacherRequests();
    return requests.filter((request) => request.status === status);
}

export async function getPendingCount() {
    const requests = await getTeacherRequests();
    return requests.filter((request) => ['pending', 'under_review', 'need_more_info'].includes(request.status)).length;
}

// Backward-compatible helper for older callers.
export async function addTeacherRequest(request) {
    return fetchJson('/teacher-requests', {
        method: 'POST',
        body: JSON.stringify({
            full_name: request.fullName,
            email: request.email,
            phone: request.phone,
            institution: request.institution,
            department: request.department,
            title: request.title,
            employee_id: request.employeeId,
            reason: request.reason,
        }),
    });
}

export async function approveTeacherRequest(id, adminNote = '') {
    return fetchJson(`/admin/teacher-requests/${id}/approve`, {
        method: 'PUT',
        body: JSON.stringify({ adminNote }),
    }, true);
}

export async function rejectTeacherRequest(id, adminNote = '') {
    return fetchJson(`/admin/teacher-requests/${id}/reject`, {
        method: 'PUT',
        body: JSON.stringify({ adminNote }),
    }, true);
}
