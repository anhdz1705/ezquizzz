import { API_BASE_URL, request } from '@/shared/api/client';

const AUTH = `${API_BASE_URL}/auth`;
const ADMIN = `${API_BASE_URL}/admin`;
const req = (url, options = {}) => request(url, {
    requireToken: true,
    fallbackMessage: 'Không thể tải cấu hình bảo mật.',
    ...options,
});

export const getTwoFactorStatus = () => req(`${AUTH}/2fa/status`);
export const setupTwoFactor = () => req(`${AUTH}/2fa/setup`, { method: 'POST' });
export const enableTwoFactor = (code) => req(`${AUTH}/2fa/enable`, {
    method: 'POST',
    body: JSON.stringify({ code }),
});
export const disableTwoFactor = (code) => req(`${AUTH}/2fa/disable`, {
    method: 'POST',
    body: JSON.stringify({ code }),
});
export const getActivityLogs = (params = {}) => req(`${ADMIN}/activity-logs?${new URLSearchParams(params)}`);
