export default function OverviewMetric({ icon: Icon, label, value, hint, tone = 'blue' }) {
    return (
        <div className={`student-overview-metric student-overview-metric--${tone}`}>
            <span className="student-overview-metric__icon">
                <Icon size={22} />
            </span>
            <div>
                <span>{label}</span>
                <strong>{value}</strong>
                <small>{hint}</small>
            </div>
        </div>
    );
}
