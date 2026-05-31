import { API_BASE_URL } from './apiConfig';

const API = `${API_BASE_URL}/teacher`;

function authHeaders() {
    const token = localStorage.getItem('quizz_token');
    return { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };
}

async function request(url, options = {}) {
    const res = await fetch(url, { headers: authHeaders(), ...options });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Lỗi kết nối server');
    return data;
}

export const getTeacherDashboard = () => request(`${API}/dashboard`);
export const getCategories = () => request(`${API}/categories`);
export const createCategory = (data) => request(`${API}/categories`, { method: 'POST', body: JSON.stringify(data) });
export const generateQuestionsWithAI = (data) => request(`${API}/ai/generate-questions`, { method: 'POST', body: JSON.stringify(data) });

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
export const getQuiz = (id) => request(`${API}/quizzes/${id}`);
export const createQuiz = (data) => request(`${API}/quizzes`, { method: 'POST', body: JSON.stringify(data) });
export const updateQuiz = (id, data) => request(`${API}/quizzes/${id}`, { method: 'PATCH', body: JSON.stringify(data) });
export const deleteQuiz = (id) => request(`${API}/quizzes/${id}`, { method: 'DELETE' });
export const updateQuizQuestions = (id, questionIds) => request(`${API}/quizzes/${id}/questions`, { method: 'PUT', body: JSON.stringify({ questionIds }) });

// Reports
export const getReports = () => request(`${API}/reports`);
export const getQuizAttempts = (quizId) => request(`${API}/reports/${quizId}/attempts`);
export const getQuizQuestionStats = (quizId) => request(`${API}/reports/${quizId}/question-stats`);
export const getQuizSecurityReport = (quizId) => request(`${API}/reports/${quizId}/security`);
export const getQuizSecurityEvents = (quizId, attemptId) => request(`${API}/reports/${quizId}/security/${attemptId}/events`);

// Profile
export const getTeacherProfile = () => request(`${API}/profile`);
export const updateTeacherProfile = (data) => request(`${API}/profile`, { method: 'PATCH', body: JSON.stringify(data) });
