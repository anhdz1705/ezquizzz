import { API_BASE_URL, request } from '@/shared/api/client';

const API_URL = `${API_BASE_URL}/student-dashboard`;

export function getMyQuizzes() {
    return request(`${API_URL}/my-quizzes`, {
        fallbackMessage: 'Không thể tải dữ liệu Dashboard',
        strictJson: true,
    });
}
