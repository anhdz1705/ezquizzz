import { ROLE_LABELS, STATUS_LABELS } from '../lib/statusMeta';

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
