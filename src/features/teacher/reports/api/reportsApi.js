import { API_BASE_URL, request } from '@/shared/api/client';

const API = `${API_BASE_URL}/teacher`;

const req = (url, options = {}) => request(url, {
    fallbackMessage: 'Lỗi kết nối server',
    strictJson: true,
    requireToken: true,
    ...options,
});

export const getReports = () => req(`${API}/reports`);
export const getQuizAttempts = (quizId) => req(`${API}/reports/${quizId}/attempts`);
export const getQuizQuestionStats = (quizId) => req(`${API}/reports/${quizId}/question-stats`);
export const getQuizSecurityReport = (quizId) => req(`${API}/reports/${quizId}/security`);
export const getQuizSecurityEvents = (quizId, attemptId) => req(`${API}/reports/${quizId}/security/${attemptId}/events`);
