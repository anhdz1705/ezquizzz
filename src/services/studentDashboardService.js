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

/* ── Đã chuyển sang feature API (ARCH-012) — re-export giữ nguyên bề mặt module.
      Nhóm quiz-flow + community review chuyển nốt ở PR quiz-attempt-hooks; facade xóa ở cleanup. ── */
export {
    getDashboardSummary,
    getDashboardQuizzes,
    getDashboardHistory,
    lookupJoinCode,
    joinQuizByCode,
    publicJoinLookup,
} from '../features/student/dashboard-overview/api/summaryApi';
export { getMyQuizzes } from '../features/student/my-quizzes/api/myQuizzesApi';
export { getPracticeQuizzes, getPracticeQuizDetail } from '../features/student/practice-quizzes/api/practiceApi';
export {
    updateDashboardProfile,
    updateDashboardPassword,
    uploadDashboardAvatar,
} from '../features/student/profile/api/profileApi';

// ─── Community reviews (chuyển ở PR quiz-attempt-hooks) ─────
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

// ─── Quiz Flow (chuyển ở PR quiz-attempt-hooks) ──────────────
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
