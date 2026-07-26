import { API_BASE_URL, request, withQuery } from '@/shared/api/client';

const API_URL = `${API_BASE_URL}/admin`;

const req = (endpoint, options = {}) => request(`${API_URL}${endpoint}`, {
    fallbackMessage: 'Không thể kết nối đến máy chủ.',
    requireToken: true,
    ...options,
});

export const getAdminPaymentSummary = () => req('/payments/summary');

export const getAdminPayments = (params = {}) => req(withQuery('/payments', params));

export const getAdminPaymentDetail = (id) => req(`/payments/${id}`);
