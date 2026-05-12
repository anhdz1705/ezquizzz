const API_URL = 'http://localhost:5000/api';

function headers(includeAuth = false) {
    const base = { 'Content-Type': 'application/json' };
    const token = localStorage.getItem('quizz_token');
    if (includeAuth && token) base.Authorization = `Bearer ${token}`;
    return base;
}

async function fetchAPI(endpoint, options = {}, includeAuth = false) {
    const response = await fetch(`${API_URL}${endpoint}`, {
        ...options,
        headers: {
            ...headers(includeAuth),
            ...(options.headers || {}),
        },
    });

    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
        throw new Error(result.message || 'Không thể kết nối đến máy chủ.');
    }
    return result;
}

export async function getTeacherRequests() {
    return fetchAPI('/admin/teacher-requests', { method: 'GET' }, true);
}

export async function getTeacherRequestsByStatus(status) {
    const requests = await getTeacherRequests();
    return requests.filter((request) => request.status === status);
}

export async function getPendingCount() {
    const requests = await getTeacherRequests();
    return requests.filter((request) => request.status === 'pending').length;
}

export async function addTeacherRequest(request) {
    return fetchAPI('/teacher-requests', {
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

export async function approveTeacherRequest(id, reviewNote = '') {
    return fetchAPI(`/admin/teacher-requests/${id}/approve`, {
        method: 'POST',
        body: JSON.stringify({ review_note: reviewNote }),
    }, true);
}

export async function rejectTeacherRequest(id, reviewNote = '') {
    return fetchAPI(`/admin/teacher-requests/${id}/reject`, {
        method: 'POST',
        body: JSON.stringify({ review_note: reviewNote }),
    }, true);
}
