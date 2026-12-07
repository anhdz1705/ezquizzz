import { API_BASE_URL, getToken, request } from '@/shared/api/client';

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
export const getActivityLogs = (params = {}) => {
    const query = new URLSearchParams();
    Object.entries(params || {}).forEach(([key, value]) => {
        if (value !== undefined && value !== null && String(value).trim() !== '') {
            query.set(key, String(value));
        }
    });
    return req(`${ADMIN}/activity-logs?${query.toString()}`);
};

export const downloadActivityLogsExcel = async (params = {}) => {
    const token = getToken();
    const query = new URLSearchParams();
    ['search', 'action', 'startDate', 'endDate'].forEach((key) => {
        const value = params?.[key];
        if (value !== undefined && value !== null && String(value).trim() !== '') {
            query.set(key, String(value).trim());
        }
    });
    const suffix = query.toString() ? `?${query.toString()}` : '';
    const response = await fetch(`${ADMIN}/activity-logs/export${suffix}`, {
        headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
    });
    if (!response.ok) {
        const errJson = await response.json().catch(() => ({}));
        throw new Error(errJson.message || 'Không thể xuất nhật ký kiểm toán Excel.');
    }
    const blob = await response.blob();
    const downloadUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = `Nhat_ky_kiem_toan_${new Date().toISOString().slice(0, 10)}.xlsx`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(downloadUrl);
};
