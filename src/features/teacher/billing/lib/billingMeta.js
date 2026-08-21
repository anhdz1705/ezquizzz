import { BarChart3, CreditCard, Crown, Sparkles } from 'lucide-react';

export const BILLING_TABS = [
    { id: 'overview', label: 'Tổng quan', icon: BarChart3 },
    { id: 'plans', label: 'Gói dịch vụ', icon: Crown },
    { id: 'payments', label: 'Thanh toán', icon: CreditCard },
    { id: 'credits', label: 'AI Credits', icon: Sparkles },
];

export const PAYMENT_STATUS_META = {
    success: { label: 'Thành công', className: 'success' },
    pending: { label: 'Chờ xử lý', className: 'pending' },
    failed: { label: 'Thất bại', className: 'failed' },
    expired: { label: 'Hết hạn', className: 'cancelled' },
    cancelled: { label: 'Đã hủy', className: 'cancelled' },
};

export const CREDIT_TYPE_META = {
    grant: { label: 'Cộng credits', className: 'grant' },
    consume: { label: 'Dùng credits', className: 'consume' },
    refund: { label: 'Hoàn credits', className: 'refund' },
    adjustment: { label: 'Điều chỉnh', className: 'adjustment' },
};

export function formatBillingDate(value, fallback = 'Chưa có') {
    if (!value) return fallback;
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return fallback;
    return date.toLocaleString('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
}
