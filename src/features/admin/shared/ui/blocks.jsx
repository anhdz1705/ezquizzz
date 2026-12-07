import { createElement } from 'react';
import { Activity, AlertTriangle, Loader2, RefreshCw } from 'lucide-react';

export function LoadingBlock({ label = 'Đang tải dữ liệu...', subLabel = 'Vui lòng chờ trong giây lát...' }) {
    return (
        <div className="admin-loading" role="status" aria-live="polite">
            <div className="admin-loading__container">
                <div className="admin-loading__spinner-wrap">
                    <div className="admin-loading__pulse" aria-hidden="true" />
                    <Loader2 size={30} className="admin-loading__icon" />
                </div>
                <strong className="admin-loading__label">{label}</strong>
                {subLabel && <p className="admin-loading__sublabel">{subLabel}</p>}
                <div className="admin-loading__bar" aria-hidden="true">
                    <div className="admin-loading__bar-fill" />
                </div>
            </div>
        </div>
    );
}

export function ErrorBlock({ message, onRetry }) {
    return (
        <div className="admin-error">
            <div>
                <AlertTriangle size={30} />
                <strong>Không tải được dữ liệu</strong>
                <p>{message}</p>
                {onRetry && (
                    <button className="admin-btn admin-btn--danger" onClick={onRetry}>
                        <RefreshCw size={15} />
                        Thử lại
                    </button>
                )}
            </div>
        </div>
    );
}

export function EmptyBlock({ icon = Activity, title, description }) {
    const iconElement = createElement(icon, { size: 32 });
    return (
        <div className="admin-empty">
            <div className="admin-empty__content">
                <span className="admin-empty__icon">{iconElement}</span>
                <strong>{title}</strong>
                <p>{description}</p>
            </div>
        </div>
    );
}
