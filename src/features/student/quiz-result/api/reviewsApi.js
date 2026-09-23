import { API_BASE_URL } from '@/shared/api/config';

// API đánh giá quiz cộng đồng — move nguyên văn từ services/studentDashboardService (ARCH-023).

const API_URL = `${API_BASE_URL}/student-dashboard`;

function authHeaders(isJson = true) {
    const token = localStorage.getItem('quizz_token');
    const headers = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;
    if (isJson) headers['Content-Type'] = 'application/json';
    return headers;
}

async function request(endpoint, options = {}) {
    const response = await fetch(`${API_URL}${endpoint}`, {
        headers: authHeaders(),
        ...options,
    });
    const result = await response.json();

    if (!response.ok) {
        const error = new Error(result.message || 'Không thể tải dữ liệu Dashboard');
        error.code = result.code || null;
        error.status = response.status;
        error.data = result;
        throw error;
    }

    return result;
}

function buildQuery(params = {}) {
    const searchParams = new URLSearchParams();

    Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== '') {
            searchParams.set(key, String(value));
        }
    });

    const query = searchParams.toString();
    return query ? `?${query}` : '';
}

export function getCommunityQuizReviews(quizId, params) {
    return request(`/practice-quizzes/${quizId}/reviews${buildQuery(params)}`);
}

export function saveCommunityQuizReview(quizId, review) {
    return request(`/practice-quizzes/${quizId}/review`, {
        method: 'PUT',
        body: JSON.stringify(review),
    });
}

export function deleteCommunityQuizReview(quizId) {
    return request(`/practice-quizzes/${quizId}/review`, { method: 'DELETE' });
}
