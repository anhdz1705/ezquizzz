import { API_BASE_URL, request, withQuery } from '@/shared/api/client';

const API = `${API_BASE_URL}/teacher`;

// Giữ nguyên hành vi teacherService cũ: strictJson + luôn gửi Authorization;
// withQuery bỏ giá trị 'all' khỏi query string (skipAll).
const req = (url, options = {}) => request(url, {
    fallbackMessage: 'Lỗi kết nối server',
    strictJson: true,
    requireToken: true,
    ...options,
});

export const getTeacherSubscription = () => req(`${API}/subscription/me`);
export const getSubscriptionPlans = () => req(`${API}/subscription/plans`);
export const createZaloPaySubscriptionPayment = (planCode) => req(`${API}/subscription/payments/zalopay/create`, { method: 'POST', body: JSON.stringify({ planCode }) });
export const getPaymentStatus = (orderId) => req(`${API}/subscription/payments/${encodeURIComponent(orderId)}`);
export const getPaymentHistory = () => req(`${API}/subscription/payments`);
export const getTeacherBillingOverview = () => req(`${API}/billing/overview`);
export const getTeacherPaymentHistory = (params = {}) => req(withQuery(`${API}/billing/payments`, params, { skipAll: true }));
export const getTeacherCreditHistory = (params = {}) => req(withQuery(`${API}/billing/credits`, params, { skipAll: true }));
