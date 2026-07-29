import { API_BASE_URL, request } from '@/shared/api/client';

const API = `${API_BASE_URL}/student-dashboard/smart-review`;
const req = (path = '', options = {}) => request(`${API}${path}`, {
    requireToken: true,
    fallbackMessage: 'Không thể tải nội dung ôn tập thông minh.',
    ...options,
});

export const getDueReviewCards = () => req();
export const answerReviewCard = (cardId, answer) => req(`/${cardId}/answer`, {
    method: 'POST',
    body: JSON.stringify(answer),
});
