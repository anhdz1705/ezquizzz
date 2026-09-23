import { API_BASE_URL, request, withQuery } from '@/shared/api/client';
import { consumeSse } from '@/shared/api/sse';

const API = `${API_BASE_URL}/teacher`;

const req = (url, options = {}) => request(url, {
    fallbackMessage: 'Lỗi kết nối server',
    strictJson: true,
    requireToken: true,
    ...options,
});

export const getReports = (params = {}) => req(withQuery(`${API}/reports`, params));
export const getQuizAttempts = (quizId, params = {}) => req(withQuery(`${API}/reports/${quizId}/attempts`, params));
export const getQuizQuestionStats = (quizId) => req(`${API}/reports/${quizId}/question-stats`);
export const getQuizSecurityReport = (quizId) => req(`${API}/reports/${quizId}/security`);
export const getQuizSecurityEvents = (quizId, attemptId) => req(`${API}/reports/${quizId}/security/${attemptId}/events`);
export const getQuizItemAnalysis = (quizId) => req(`${API}/reports/${quizId}/item-analysis`);
export const streamExamRoomMonitor = (quizId, options) => consumeSse(
    `${API}/reports/${quizId}/monitor/stream`,
    options
);
