import { API_BASE_URL } from './apiConfig';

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

async function publicRequest(endpoint) {
    const response = await fetch(`${API_BASE_URL}${endpoint}`);
    const result = await response.json();

    if (!response.ok) {
        throw new Error(result.message || 'Không thể tải thông tin bài kiểm tra');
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

// ─── Dashboard ──────────────────────────────────────
export function getDashboardSummary() {
    return request('/summary');
}

export function getDashboardQuizzes(params) {
    return request(`/quizzes${buildQuery(params)}`);
}

export function getDashboardHistory() {
    return request('/history');
}

export function lookupJoinCode(code) {
    return request('/join/lookup', {
        method: 'POST',
        body: JSON.stringify({ code }),
    });
}

export function joinQuizByCode(code, joinedBy = 'code') {
    return request('/join', {
        method: 'POST',
        body: JSON.stringify({ code, joinedBy }),
    });
}

export function getMyQuizzes() {
    return request('/my-quizzes');
}

export function getPracticeQuizzes(params) {
    return request(`/practice-quizzes${buildQuery(params)}`);
}

export function getPracticeQuizDetail(id) {
    return request(`/practice-quizzes/${id}`);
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

export function publicJoinLookup(code) {
    return publicRequest(`/join/${encodeURIComponent(code)}`);
}

// ─── Profile ────────────────────────────────────────
export function updateDashboardProfile(profile) {
    return request('/profile', {
        method: 'PATCH',
        body: JSON.stringify(profile),
    });
}

export function updateDashboardPassword(passwordData) {
    return request('/profile/password', {
        method: 'PATCH',
        body: JSON.stringify(passwordData),
    });
}

export function uploadDashboardAvatar(file, onProgress) {
    return new Promise((resolve, reject) => {
        const formData = new FormData();
        formData.append('avatar', file);

        const xhr = new XMLHttpRequest();
        xhr.open('POST', `${API_URL}/profile/avatar`);

        // Add auth header
        const token = localStorage.getItem('quizz_token');
        if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);

        xhr.upload.onprogress = (event) => {
            if (!event.lengthComputable || !onProgress) return;
            onProgress(Math.round((event.loaded / event.total) * 100));
        };

        xhr.onload = () => {
            let result;
            try {
                result = JSON.parse(xhr.responseText);
            } catch {
                reject(new Error('Phản hồi upload không hợp lệ.'));
                return;
            }

            if (xhr.status >= 200 && xhr.status < 300) {
                resolve(result);
            } else {
                reject(new Error(result.message || 'Không thể upload ảnh đại diện.'));
            }
        };

        xhr.onerror = () => reject(new Error('Không thể kết nối máy chủ upload.'));
        xhr.send(formData);
    });
}

// ─── Quiz Flow ──────────────────────────────────────
export function getQuizInfo(quizId) {
    return request(`/quiz/${quizId}`);
}

export function startQuiz(quizId) {
    return request(`/quiz/${quizId}/start`, { method: 'POST' });
}

export function submitQuiz(quizId, attemptId, answers) {
    return request(`/quiz/${quizId}/submit`, {
        method: 'POST',
        body: JSON.stringify({ attemptId, answers }),
    });
}

export function saveAnswer(data) {
    return request('/quiz/save-answer', {
        method: 'POST',
        body: JSON.stringify(data),
    });
}

export function logQuizSecurityEvent(data) {
    return request('/quiz/security-event', {
        method: 'POST',
        body: JSON.stringify(data),
    });
}

export function reviewAttempt(attemptId) {
    return request(`/quiz/review/${attemptId}`);
}
