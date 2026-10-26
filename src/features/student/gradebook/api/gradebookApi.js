import { API_BASE_URL, request } from '@/shared/api/client';

const API_URL = `${API_BASE_URL}/student-dashboard`;

const req = (endpoint, options = {}) => request(`${API_URL}${endpoint}`, {
    fallbackMessage: 'Không thể tải dữ liệu Bảng điểm & Chuẩn đầu ra',
    strictJson: true,
    ...options,
});

export function getStudentGradebook() {
    return req('/gradebook');
}

export function getStudentCourseCloRadar(courseId) {
    return req(`/courses/${courseId}/clo-radar`);
}

export function getExamTimeline() {
    return req('/exam-timeline');
}
