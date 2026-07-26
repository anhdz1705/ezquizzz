import { API_BASE_URL, request, withQuery } from '@/shared/api/client';

const API_URL = `${API_BASE_URL}/student-dashboard`;

const req = (url, options = {}) => request(url, {
    fallbackMessage: 'Không thể tải dữ liệu Dashboard',
    strictJson: true,
    ...options,
});

// withQuery mặc định GIỮ giá trị "all" trong query — đúng hành vi buildQuery cũ.
export function getPracticeQuizzes(params) {
    return req(withQuery(`${API_URL}/practice-quizzes`, params || {}));
}

export function getPracticeQuizDetail(id) {
    return req(`${API_URL}/practice-quizzes/${id}`);
}
