import { ROLE_LABELS, STATUS_LABELS, PAYMENT_STATUS, COMMUNITY_STATUS } from '../lib/statusMeta';

export function PaymentStatusBadge({ status }) {
    const normalizedStatus = String(status || '').trim().toLowerCase();
    const meta = PAYMENT_STATUS[normalizedStatus] || { label: status || 'Không rõ', className: 'admin-badge--inactive' };
    return <span className={`admin-badge ${meta.className}`}>{meta.label}</span>;
}

export function CommunityStatusBadge({ status }) {
    const meta = COMMUNITY_STATUS[status] || { label: status || 'Không rõ', className: 'admin-badge--inactive' };
    return <span className={`admin-badge ${meta.className}`}>{meta.label}</span>;
}

export function StatusBadge({ status }) {
    const label = STATUS_LABELS[status] || status;
    return (
        <span className={`admin-badge admin-badge--status admin-badge--${status}`}>
            <span className="admin-badge__dot" aria-hidden="true" />
            <span>{label}</span>
        </span>
    );
}

export function RoleBadge({ role }) {
    return <span className={`admin-badge admin-badge--${role}`}>{ROLE_LABELS[role] || role}</span>;
}
