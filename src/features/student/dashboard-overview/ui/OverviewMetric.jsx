import { createElement } from 'react';

export default function OverviewMetric({
    icon,
    label,
    value,
    suffix = '',
    hint,
    tone = 'blue',
    progress = null,
    actionLabel = '',
    onAction,
}) {
    const normalizedProgress = progress === null
        ? null
        : Math.min(Math.max(Number(progress) || 0, 0), 100);
    const progressTone = normalizedProgress === null
        ? ''
        : normalizedProgress < 40
            ? 'is-low'
            : normalizedProgress < 70
                ? 'is-medium'
                : 'is-high';

    return (
        <div className={`student-overview-metric student-overview-metric--${tone}`}>
            {normalizedProgress === null ? (
                <span className="student-overview-metric__icon">
                    {createElement(icon, { size: 22 })}
                </span>
            ) : (
                <span
                    className={`student-overview-metric__progress ${progressTone}`}
                    role="progressbar"
                    aria-label={`${label}: ${normalizedProgress} trên 100`}
                    aria-valuemin="0"
                    aria-valuemax="100"
                    aria-valuenow={normalizedProgress}
                >
                    <svg className="student-overview-metric__progress-ring" viewBox="0 0 42 42" aria-hidden="true">
                        <circle className="student-overview-metric__progress-track" cx="21" cy="21" r="17" />
                        <circle
                            className="student-overview-metric__progress-value"
                            cx="21"
                            cy="21"
                            r="17"
                            pathLength="100"
                            style={{ strokeDashoffset: 100 - normalizedProgress }}
                        />
                    </svg>
                    <span className="student-overview-metric__progress-icon" aria-hidden="true">
                        {createElement(icon, { size: 15 })}
                    </span>
                </span>
            )}
            <div>
                <span>{label}</span>
                <strong>{value}{suffix && <small>{suffix}</small>}</strong>
                {hint && <small className="student-overview-metric__hint">{hint}</small>}
                {actionLabel && onAction && (
                    <button type="button" className="student-overview-metric__action" onClick={onAction}>
                        {actionLabel}
                    </button>
                )}
            </div>
        </div>
    );
}
