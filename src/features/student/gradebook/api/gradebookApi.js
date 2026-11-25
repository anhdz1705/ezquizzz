import { API_BASE_URL, getToken, request } from '@/shared/api/client';

const API_URL = `${API_BASE_URL}/student-dashboard`;

// Bộ nhớ đệm dùng chung giữa Tổng quan (OverviewAcademicWidgets) và Bảng điểm & CLO (GradebookPanel)
// giúp chuyển sang tab Bảng điểm hiển thị tức thì (0ms, không giật/nhảy) ngay từ lần bấm đầu tiên.
let lastGradebookToken = null;
let lastGradebookData = null;

const req = (endpoint, options = {}) => request(`${API_URL}${endpoint}`, {
    fallbackMessage: 'Không thể tải dữ liệu Bảng điểm & Chuẩn đầu ra',
    strictJson: true,
    ...options,
});

export function getCachedStudentGradebookData() {
    const currentToken = getToken();
    if (!currentToken || currentToken !== lastGradebookToken) return null;
    return lastGradebookData;
}

export async function getStudentGradebook() {
    const currentToken = getToken();
    const res = await req('/gradebook');
    if (res?.data) {
        lastGradebookToken = currentToken;
        lastGradebookData = res.data;
    }
    return res;
}

export function getStudentCourseCloRadar(courseId) {
    return req(`/courses/${courseId}/clo-radar`);
}

export function getExamTimeline() {
    return req('/exam-timeline');
}
