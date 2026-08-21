import { PAYMENT_STATUS_META, CREDIT_TYPE_META } from '../lib/billingMeta';

export function BillingStatusBadge({ status }) {
    const meta = PAYMENT_STATUS_META[status?.toLowerCase()] || { label: status || 'Không rõ', className: 'cancelled' };
    return <span className={`billing-status billing-status--${meta.className}`}>{meta.label}</span>;
}

export function CreditTypeBadge({ type }) {
    const meta = CREDIT_TYPE_META[type] || { label: type || 'Khác', className: 'adjustment' };
    return <span className={`billing-credit-type billing-credit-type--${meta.className}`}>{meta.label}</span>;
}
