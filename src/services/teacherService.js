import { API_BASE_URL } from './apiConfig';

const API = `${API_BASE_URL}/teacher`;

function authHeaders() {
    const token = localStorage.getItem('quizz_token');
    return { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };
}

async function request(url, options = {}) {
    const res = await fetch(url, { headers: authHeaders(), ...options });
    const data = await res.json();
    if (!res.ok) {
        const error = new Error(data.message || 'Lỗi kết nối server');
        error.status = res.status;
        error.code = data.code;
        error.subscription = data.subscription;
        error.limitType = data.limitType;
        error.response = data;
        throw error;
    }
    return data;
}

function withQuery(url, params = {}) {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== '' && value !== 'all') query.set(key, value);
    });
    const queryString = query.toString();
    return queryString ? `${url}?${queryString}` : url;
}

export const getTeacherDashboard = () => request(`${API}/dashboard`);
export const getCategories = () => request(`${API}/categories`);
export const createCategory = (data) => request(`${API}/categories`, { method: 'POST', body: JSON.stringify(data) });
export const generateQuestionsWithAI = (data) => request(`${API}/ai/generate-questions`, { method: 'POST', body: JSON.stringify(data) });
export const getTeacherSubscription = () => request(`${API}/subscription/me`);
export const getSubscriptionPlans = () => request(`${API}/subscription/plans`);
export const createZaloPaySubscriptionPayment = (planCode) => request(`${API}/subscription/payments/zalopay/create`, { method: 'POST', body: JSON.stringify({ planCode }) });
export const getPaymentStatus = (orderId) => request(`${API}/subscription/payments/${encodeURIComponent(orderId)}`);
export const getPaymentHistory = () => request(`${API}/subscription/payments`);
export const getTeacherBillingOverview = () => request(`${API}/billing/overview`);
export const getTeacherPaymentHistory = (params = {}) => request(withQuery(`${API}/billing/payments`, params));
export const getTeacherCreditHistory = (params = {}) => request(withQuery(`${API}/billing/credits`, params));

export const getQuestions = (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`${API}/questions?${qs}`);
};
export const getQuestion = (id) => request(`${API}/questions/${id}`);
export const createQuestion = (data) => request(`${API}/questions`, { method: 'POST', body: JSON.stringify(data) });
export const bulkCreateQuestions = (data) => request(`${API}/questions/bulk-create`, { method: 'POST', body: JSON.stringify(data) });
export const updateQuestion = (id, data) => request(`${API}/questions/${id}`, { method: 'PATCH', body: JSON.stringify(data) });
export const deleteQuestion = (id) => request(`${API}/questions/${id}`, { method: 'DELETE' });

// Quizzes
export const getQuizzes = (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`${API}/quizzes?${qs}`);
};
export const getCommunityContributions = () => request(`${API}/community-contributions`);
export const submitCommunityContribution = (id, submissionNote = '') => request(`${API}/quizzes/${id}/submit-contribution`, {
    method: 'PUT',
    body: JSON.stringify({ submissionNote }),
});
export const withdrawCommunityContribution = (id) => request(`${API}/quizzes/${id}/withdraw-contribution`, { method: 'PUT' });
export const getQuiz = (id) => request(`${API}/quizzes/${id}`);
export const createQuiz = (data) => request(`${API}/quizzes`, { method: 'POST', body: JSON.stringify(data) });
export const updateQuiz = (id, data) => request(`${API}/quizzes/${id}`, { method: 'PATCH', body: JSON.stringify(data) });
export const deleteQuiz = (id) => request(`${API}/quizzes/${id}`, { method: 'DELETE' });
export const updateQuizQuestions = (id, questionIds) => request(`${API}/quizzes/${id}/questions`, { method: 'PUT', body: JSON.stringify({ questionIds }) });
export const getQuizJoinCode = (id) => request(`${API}/quizzes/${id}/join-code`);
export const enableQuizJoinCode = (id) => request(`${API}/quizzes/${id}/join-code`, { method: 'POST' });
export const disableQuizJoinCode = (id) => request(`${API}/quizzes/${id}/join-code/disable`, { method: 'PUT' });
export const releaseQuizResults = (id) => request(`${API}/quizzes/${id}/release-results`, { method: 'PUT' });

// Reports
export const getReports = () => request(`${API}/reports`);
export const getQuizAttempts = (quizId) => request(`${API}/reports/${quizId}/attempts`);
export const getQuizQuestionStats = (quizId) => request(`${API}/reports/${quizId}/question-stats`);
export const getQuizSecurityReport = (quizId) => request(`${API}/reports/${quizId}/security`);
export const getQuizSecurityEvents = (quizId, attemptId) => request(`${API}/reports/${quizId}/security/${attemptId}/events`);

// Profile
export const getTeacherProfile = () => request(`${API}/profile`);
export const updateTeacherProfile = (data) => request(`${API}/profile`, { method: 'PATCH', body: JSON.stringify(data) });
export const uploadTeacherAvatar = (file, onProgress = () => {}) => new Promise((resolve, reject) => {
    const formData = new FormData();
    formData.append('avatar', file);

    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API}/profile/avatar`);

    const token = localStorage.getItem('quizz_token');
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);

    xhr.upload.onprogress = (event) => {
        if (!event.lengthComputable) return;
        onProgress(Math.round((event.loaded / event.total) * 100));
    };

    xhr.onload = () => {
        let data = {};
        try {
            data = JSON.parse(xhr.responseText || '{}');
        } catch {
            data = {};
        }

        if (xhr.status >= 200 && xhr.status < 300) {
            onProgress(100);
            resolve(data);
            return;
        }

        reject(new Error(data.message || 'Upload ảnh đại diện thất bại.'));
    };

    xhr.onerror = () => reject(new Error('Lỗi kết nối server.'));
    xhr.send(formData);
});
