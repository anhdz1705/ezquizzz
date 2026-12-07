import { useEffect } from 'react';
import { AlertTriangle, Trash2, X, Loader2 } from 'lucide-react';
import './ConfirmModal.css';

/**
 * Custom Confirmation Dialog
 * Replaces browser's native window.confirm() with a sleek, polished modal.
 */
export default function ConfirmModal({
    isOpen,
    title = 'Xác nhận hành động',
    message,
    confirmText = 'Xác nhận',
    cancelText = 'Hủy bỏ',
    variant = 'danger', // 'danger' | 'warning' | 'primary'
    icon: Icon = null,
    loading = false,
    onConfirm,
    onClose,
}) {
    useEffect(() => {
        if (!isOpen) return;
        const handleKeyDown = (e) => {
            if (e.key === 'Escape' && !loading) {
                onClose?.();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isOpen, loading, onClose]);

    if (!isOpen) return null;

    const DefaultIcon = variant === 'danger' ? Trash2 : AlertTriangle;
    const DisplayIcon = Icon || DefaultIcon;

    return (
        <div
            className="custom-confirm-overlay"
            onClick={(e) => e.target === e.currentTarget && !loading && onClose?.()}
            role="dialog"
            aria-modal="true"
        >
            <div className="custom-confirm-modal" role="alertdialog">
                <button
                    type="button"
                    className="custom-confirm-close"
                    onClick={onClose}
                    disabled={loading}
                    aria-label="Đóng"
                >
                    <X size={18} />
                </button>

                <div className="custom-confirm-body">
                    <div className={`custom-confirm-icon-box is-${variant}`}>
                        <DisplayIcon size={22} />
                    </div>

                    <div className="custom-confirm-content">
                        <h3 className="custom-confirm-title">{title}</h3>
                        <div className="custom-confirm-desc">{message}</div>
                    </div>
                </div>

                <div className="custom-confirm-actions">
                    <button
                        type="button"
                        className="custom-confirm-btn custom-confirm-btn--cancel"
                        onClick={onClose}
                        disabled={loading}
                    >
                        {cancelText}
                    </button>
                    <button
                        type="button"
                        className={`custom-confirm-btn custom-confirm-btn--${variant}`}
                        onClick={onConfirm}
                        disabled={loading}
                    >
                        {loading && <Loader2 size={15} className="teacher-spin" />}
                        <span>{confirmText}</span>
                    </button>
                </div>
            </div>
        </div>
    );
}
