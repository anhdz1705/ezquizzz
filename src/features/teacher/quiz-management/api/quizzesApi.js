import { API_BASE_URL, request } from '@/shared/api/client';

const API = `${API_BASE_URL}/teacher`;

// Giữ nguyên hành vi teacherService cũ: strictJson + luôn gửi Authorization.
const req = (url, options = {}) => request(url, {
    fallbackMessage: 'Lỗi kết nối server',
    strictJson: true,
    requireToken: true,
    ...options,
});

export const getQuizzes = (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return req(`${API}/quizzes?${qs}`);
};
export const getQuiz = (id) => req(`${API}/quizzes/${id}`);
export const createQuiz = (data) => req(`${API}/quizzes`, { method: 'POST', body: JSON.stringify(data) });
export const updateQuiz = (id, data) => req(`${API}/quizzes/${id}`, { method: 'PATCH', body: JSON.stringify(data) });
export const deleteQuiz = (id) => req(`${API}/quizzes/${id}`, { method: 'DELETE' });
export const updateQuizQuestions = (id, data) => req(`${API}/quizzes/${id}/questions`, {
    method: 'PUT',
    body: JSON.stringify(Array.isArray(data) ? { questionIds: data } : data),
});
export const scheduleCommonQuiz = (id, data) => req(`${API}/quizzes/${id}/schedule-class`, {
    method: 'POST',
    body: JSON.stringify(data),
});
export const getQuizJoinCode = (id) => req(`${API}/quizzes/${id}/join-code`);
export const enableQuizJoinCode = (id, data = {}) => req(`${API}/quizzes/${id}/join-code`, {
    method: 'POST',
    body: JSON.stringify(data),
});
export const disableQuizJoinCode = (id) => req(`${API}/quizzes/${id}/join-code/disable`, { method: 'PUT' });
export const releaseQuizResults = (id) => req(`${API}/quizzes/${id}/release-results`, { method: 'PUT' });
export const submitCommunityContribution = (id, submissionNote = '') => req(`${API}/quizzes/${id}/submit-contribution`, {
    method: 'PUT',
    body: JSON.stringify({ submissionNote }),
});
export const withdrawCommunityContribution = (id) => req(`${API}/quizzes/${id}/withdraw-contribution`, { method: 'PUT' });
export const getQuizCloMatrix = (id) => req(`${API}/quizzes/${id}/clo-matrix`);
export const checkBlueprintAvailability = (data) => req(`${API}/quizzes/blueprint/availability`, {
    method: 'POST',
    body: JSON.stringify(data),
});
export const generateBlueprintSamplePreview = (data) => req(`${API}/quizzes/blueprint/sample-preview`, {
    method: 'POST',
    body: JSON.stringify(data),
});
