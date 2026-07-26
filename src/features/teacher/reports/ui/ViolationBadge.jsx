import { violationMeta } from '../lib/securityMeta';

export default function ViolationBadge({ level = 'none' }) {
    const meta = violationMeta[level] || violationMeta.none;
    return <span className={`teacher-violation-badge teacher-violation-badge--${meta.className}`}>{meta.label}</span>;
}
