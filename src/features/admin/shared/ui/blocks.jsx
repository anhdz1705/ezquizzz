import { createElement } from 'react';
import { Activity, AlertTriangle, Loader2, RefreshCw } from 'lucide-react';

export function LoadingBlock({ label = 'Đang tải dữ liệu...' }) {
    return (
        <div className="admin-loading">
            <div>
                <Loader2 size={28} />
                <strong>{label}</strong>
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
