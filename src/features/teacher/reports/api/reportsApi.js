import { API_BASE_URL, getToken, request, withQuery } from '@/shared/api/client';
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
export const invalidateQuizAttempt = (quizId, attemptId, reason = '') => req(
    `${API}/reports/${quizId}/attempts/${attemptId}/invalidate`,
    {
        method: 'POST',
        body: JSON.stringify({ reason }),
    }
);
export const getExamRoomMonitor = (quizId) => req(`${API}/reports/${quizId}/monitor`);
export const executeProctorAttemptAction = (quizId, attemptId, payload = {}) => req(
    `${API}/reports/${quizId}/attempts/${attemptId}/proctor-action`,
    {
        method: 'POST',
        body: JSON.stringify(payload || {}),
    }
);
export const streamExamRoomMonitor = (quizId, options) => consumeSse(
    `${API}/reports/${quizId}/monitor/stream`,
    options
);

export const downloadQuizReportExcel = async (quizId, quizTitle = 'bai_thi') => {
    const token = getToken();
    const url = `${API}/reports/${quizId}/export`;
    const response = await fetch(url, {
        headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
    });

    if (!response.ok) {
        const errJson = await response.json().catch(() => ({}));
        throw new Error(errJson.message || 'Không thể xuất bảng điểm Excel.');
    }

    const blob = await response.blob();
    const safeSlug = String(quizTitle || `quiz_${quizId}`)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/Đ/g, 'D')
        .replace(/[^a-zA-Z0-9_-]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 48) || `quiz_${quizId}`;

    const downloadUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = `Bang_diem_${safeSlug}_${new Date().toISOString().slice(0, 10)}.xlsx`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(downloadUrl);
};

export const downloadReportsSummaryExcel = async (params = {}) => {
    const token = getToken();
    const url = withQuery(`${API}/reports/export-summary`, params);
    const response = await fetch(url, {
        headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
    });

    if (!response.ok) {
        const errJson = await response.json().catch(() => ({}));
        throw new Error(errJson.message || 'Không thể xuất báo cáo tổng hợp Excel.');
    }

    const blob = await response.blob();
    const downloadUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = `Bao_cao_tong_hop_khao_thi_${new Date().toISOString().slice(0, 10)}.xlsx`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(downloadUrl);
};
