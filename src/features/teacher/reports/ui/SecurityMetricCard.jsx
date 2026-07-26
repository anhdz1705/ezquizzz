/* ════════════════ REPORT PANEL ════════════════ */
export default function SecurityMetricCard({ label, value, hint, tone = 'default' }) {
    return (
        <div className={`teacher-security-card teacher-security-card--${tone}`}>
            <span>{label}</span>
            <strong>{value}</strong>
            {hint && <small>{hint}</small>}
        </div>
    );
}
