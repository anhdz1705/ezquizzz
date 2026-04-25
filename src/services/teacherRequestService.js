/**
 * Teacher Request Service
 * Quản lý yêu cầu cấp tài khoản giảng viên
 * Kết nối với backend MySQL thông qua API (http://localhost:5000/api)
 */

const API_URL = 'http://localhost:5000/api';

async function fetchAPI(endpoint, options = {}) {
    const response = await fetch(`${API_URL}${endpoint}`, {
        ...options,
        headers: {
            'Content-Type': 'application/json',
            ...(options.headers || {})
        },
    });
    
    const result = await response.json();
    if (!response.ok) {
        throw new Error(result.message || 'Lỗi kết nối đến máy chủ');
    }
    return result;
}

export async function getTeacherRequests() {
    return await fetchAPI('/admin/teacher-requests', { method: 'GET' });
}

export async function getTeacherRequestsByStatus(status) {
    const requests = await getTeacherRequests();
    return requests.filter(r => r.status === status);
}

export async function getPendingCount() {
    const requests = await getTeacherRequests();
    return requests.filter(r => r.status === 'pending').length;
}

export async function addTeacherRequest(request) {
    return await fetchAPI('/teacher-requests', {
        method: 'POST',
        body: JSON.stringify({
            name: request.fullName,
            email: request.email,
            phone: request.phone,
            school: request.institution,
            subject: request.department,
            experience: request.title,
            status: 'pending'
        })
    });
}

export async function approveTeacherRequest(id, reviewNote = '') {
    return await fetchAPI(`/admin/teacher-requests/${id}/approve`, { method: 'POST' });
}

export async function rejectTeacherRequest(id, reviewNote = '') {
    return await fetchAPI(`/admin/teacher-requests/${id}/reject`, { method: 'POST' });
}


