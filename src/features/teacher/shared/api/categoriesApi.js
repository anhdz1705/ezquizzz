import { API_BASE_URL, request } from '@/shared/api/client';

const API = `${API_BASE_URL}/teacher`;

// Giữ nguyên hành vi teacherService cũ: strictJson (throw khi body không phải
// JSON) + luôn gửi Authorization ("Bearer null" khi chưa có token).
const req = (url, options = {}) => request(url, {
    fallbackMessage: 'Lỗi kết nối server',
    strictJson: true,
    requireToken: true,
    ...options,
});

// Dùng chung bởi question-bank, quiz-management và quiz-builder (wizard).
export const getCategories = () => req(`${API}/categories`);
export const createCategory = (data) => req(`${API}/categories`, { method: 'POST', body: JSON.stringify(data) });
