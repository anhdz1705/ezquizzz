import { API_BASE_URL } from '@/shared/api/config';

// API luồng làm bài — move nguyên văn từ services/studentDashboardService (ARCH-023).
// Giữ nguyên shape lỗi {code, status, data}: useAutosave dựa vào err.code
// ATTEMPT_AUTO_SUBMITTED và err.data.result để điều hướng khi bị auto-submit.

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
