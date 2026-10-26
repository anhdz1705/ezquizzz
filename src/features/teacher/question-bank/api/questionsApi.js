import { API_BASE_URL, request } from '@/shared/api/client';

const API = `${API_BASE_URL}/teacher`;

// Giữ nguyên hành vi teacherService cũ: strictJson + luôn gửi Authorization.
const req = (url, options = {}) => request(url, {
    fallbackMessage: 'Lỗi kết nối server',
    strictJson: true,
    requireToken: true,
    ...options,
});

export const getQuestions = (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return req(`${API}/questions?${qs}`);
};
export const getQuestion = (id) => req(`${API}/questions/${id}`);
export const createQuestion = (data) => req(`${API}/questions`, { method: 'POST', body: JSON.stringify(data) });
export const bulkCreateQuestions = (data) => req(`${API}/questions/bulk-create`, { method: 'POST', body: JSON.stringify(data) });
export const bulkAssignClo = (data) => req(`${API}/questions/bulk-assign-clo`, { method: 'POST', body: JSON.stringify(data) });
export const importQuestionsCsv = (file, options = {}) => {
    const qs = options.courseId ? `?course_id=${encodeURIComponent(options.courseId)}` : '';
    return req(`${API}/questions/import-csv${qs}`, {
        method: 'POST',
        headers: { 'Content-Type': 'text/csv; charset=utf-8' },
        body: file,
    });
};
export const updateQuestion = (id, data) => req(`${API}/questions/${id}`, { method: 'PATCH', body: JSON.stringify(data) });
export const deleteQuestion = (id) => req(`${API}/questions/${id}`, { method: 'DELETE' });
export const approveQuestion = (id) => req(`${API}/questions/${id}/approve`, { method: 'POST' });
export const rejectQuestion = (id, reason = '') => req(`${API}/questions/${id}/reject`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
});
export const generateQuestionsWithAI = (data) => req(`${API}/ai/generate-questions`, { method: 'POST', body: JSON.stringify(data) });
