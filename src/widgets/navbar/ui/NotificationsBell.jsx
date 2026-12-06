import { useEffect, useRef } from 'react';
import { Bell, CheckCheck, ExternalLink, RefreshCw } from 'lucide-react';
import { formatRelativeTime } from '../lib/format';

/** Chuông + dropdown thông báo. */
export default function NotificationsBell({
    open,
    onOpen,
    onClose,
    notifications,
    unreadCount,
    loading,
    onRefresh,
    onMarkAll,
    onItemClick,
}) {
    const notificationRef = useRef(null);

    useEffect(() => {
        if (!open) return undefined;

        const handleClickOutside = (event) => {
            // Bỏ qua nếu instance này đang bị ẩn bởi responsive CSS (tránh xung đột desktop vs mobile)
            if (!notificationRef.current || notificationRef.current.offsetParent === null) {
                return;
            }
            if (event.target?.closest?.('[data-notifications-bell="true"]')) {
                return;
            }
            if (!notificationRef.current.contains(event.target)) {
                onClose();
            }
        };

        const handleEscape = (event) => {
            if (event.key === 'Escape') onClose();
        };

        document.addEventListener('mousedown', handleClickOutside);
        window.addEventListener('keydown', handleEscape);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            window.removeEventListener('keydown', handleEscape);
        };
    }, [open, onClose]);

    const handleToggle = () => {
        if (open) {
            onClose();
        } else {
            onOpen();
        }
    };

    return (
        <div
            ref={notificationRef}
            data-notifications-bell="true"
            className="nav-notifications-wrap"
        >
            <button
                type="button"
                onClick={handleToggle}
                aria-label="Thông báo"
                aria-expanded={open}
                style={{
                    background: open ? '#eff6ff' : 'none',
                    border: open ? '1px solid #bfdbfe' : '1px solid transparent',
                    borderRadius: 10,
                    cursor: 'pointer',
                    padding: 8,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    position: 'relative',
                    color: open ? '#2563eb' : '#475569',
                    transition: 'all 0.15s ease',
                }}
            >
                <Bell size={20} />
                {unreadCount > 0 && (
                    <span
                        style={{
                            position: 'absolute',
                            top: 2,
                            right: 2,
                            minWidth: 17,
                            height: 17,
                            padding: '0 4px',
                            background: '#ef4444',
                            borderRadius: 999,
                            border: '2px solid #fff',
                            color: '#fff',
                            fontSize: 10,
                            fontWeight: 800,
                            lineHeight: '13px',
                            textAlign: 'center',
                        }}
                    >
                        {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                )}
            </button>

            {open && (
                <div
                    className="nav-notifications-dropdown"
                    style={{
                        position: 'absolute',
                        top: 'calc(100% + 8px)',
                        right: -12,
                        width: 348,
                        maxWidth: 'calc(100vw - 24px)',
                        background: '#ffffff',
                        borderRadius: 14,
                        boxShadow: '0 16px 42px rgba(15, 23, 42, 0.14)',
                        border: '1px solid #e2e8f0',
                        zIndex: 80,
                        overflow: 'hidden',
                        animation: 'fadeInUp 0.18s ease-out',
                    }}
                >
                    <div
                        className="nav-notifications-dropdown__head"
                        style={{
                            padding: '12px 14px',
                            borderBottom: '1px solid #f1f5f9',
                            background: 'linear-gradient(90deg, #ffffff 50%, #f8faff 100%)',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            flexWrap: 'wrap',
                            gap: 8,
                        }}
                    >
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                            <strong style={{ fontSize: 13.5, color: '#0f172a', fontWeight: 750 }}>Thông báo</strong>
                            {unreadCount > 0 && (
                                <span
                                    style={{
                                        padding: '1px 7px',
                                        borderRadius: 999,
                                        background: '#eff6ff',
                                        border: '1px solid #bfdbfe',
                                        color: '#1d4ed8',
                                        fontSize: 11,
                                        fontWeight: 700,
                                    }}
                                >
                                    {unreadCount} chưa đọc
                                </span>
                            )}
                        </div>
                        <button
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                onMarkAll?.();
                            }}
                            disabled={!unreadCount}
                            style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 4,
                                fontSize: 12,
                                color: unreadCount ? '#2563eb' : '#94a3b8',
                                cursor: unreadCount ? 'pointer' : 'default',
                                fontWeight: 650,
                                background: unreadCount ? '#eff6ff' : 'transparent',
                                border: unreadCount ? '1px solid #bfdbfe' : '1px solid transparent',
                                borderRadius: 7,
                                padding: '4px 8px',
                                transition: 'all 0.15s ease',
                            }}
                        >
                            <CheckCheck size={13} />
                            <span>Đánh dấu đã đọc</span>
                        </button>
                    </div>

                    <div className="nav-notifications-dropdown__list" style={{ maxHeight: 'min(65vh, 340px)', overflowY: 'auto' }}>
                        {loading && notifications.length === 0 ? (
                            <div style={{ padding: 24, color: '#64748b', fontSize: 12.5, textAlign: 'center' }}>
                                Đang tải thông báo...
                            </div>
                        ) : notifications.length > 0 ? (
                            notifications.map((notification, idx) => {
                                const isUnread = !notification.isRead;
                                const dotColor = !isUnread
                                    ? '#cbd5e1'
                                    : notification.type === 'warning'
                                        ? '#d97706'
                                        : notification.type === 'success'
                                            ? '#059669'
                                            : notification.type === 'error'
                                                ? '#dc2626'
                                                : '#2563eb';
                                const dotHalo = !isUnread
                                    ? 'none'
                                    : notification.type === 'warning'
                                        ? '0 0 0 3px rgba(217, 119, 6, 0.16)'
                                        : '0 0 0 3px rgba(37, 99, 235, 0.15)';
                                return (
                                    <button
                                        type="button"
                                        key={notification.id || idx}
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            onItemClick?.(notification);
                                        }}
                                        className="notification-item"
                                        style={{
                                            width: '100%',
                                            textAlign: 'left',
                                            padding: '11px 14px',
                                            border: 0,
                                            borderBottom: '1px solid #f1f5f9',
                                            background: isUnread ? '#f0f7ff' : '#ffffff',
                                            cursor: 'pointer',
                                            display: 'flex',
                                            alignItems: 'flex-start',
                                            gap: 10,
                                            transition: 'background 0.15s ease',
                                        }}
                                    >
                                        <span
                                            aria-hidden="true"
                                            style={{
                                                width: 8,
                                                height: 8,
                                                borderRadius: '50%',
                                                marginTop: 5,
                                                flexShrink: 0,
                                                background: dotColor,
                                                boxShadow: dotHalo,
                                            }}
                                        />
                                        <div style={{ flex: 1, minWidth: 0 }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, marginBottom: 3 }}>
                                                <strong
                                                    style={{
                                                        fontSize: 12.5,
                                                        fontWeight: isUnread ? 750 : 600,
                                                        color: isUnread ? '#0f172a' : '#334155',
                                                        lineHeight: 1.35,
                                                        overflowWrap: 'anywhere',
                                                    }}
                                                >
                                                    {notification.title}
                                                </strong>
                                                <span style={{ fontSize: 11, color: '#64748b', whiteSpace: 'nowrap', flexShrink: 0 }}>
                                                    {formatRelativeTime(notification.createdAt)}
                                                </span>
                                            </div>
                                            <p
                                                style={{
                                                    margin: 0,
                                                    fontSize: 12,
                                                    color: isUnread ? '#334155' : '#64748b',
                                                    lineHeight: 1.45,
                                                    overflowWrap: 'anywhere',
                                                }}
                                            >
                                                {notification.message}
                                            </p>
                                            {notification.link && (
                                                <span
                                                    style={{
                                                        display: 'inline-flex',
                                                        alignItems: 'center',
                                                        gap: 4,
                                                        marginTop: 5,
                                                        fontSize: 11,
                                                        fontWeight: 650,
                                                        color: '#2563eb',
                                                    }}
                                                >
                                                    <span>Xem chi tiết</span>
                                                    <ExternalLink size={11} />
                                                </span>
                                            )}
                                        </div>
                                    </button>
                                );
                            })
                        ) : (
                            <div style={{ padding: 28, color: '#64748b', fontSize: 12.5, textAlign: 'center' }}>
                                Chưa có thông báo mới.
                            </div>
                        )}
                    </div>

                    <button
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation();
                            onRefresh?.();
                        }}
                        style={{
                            width: '100%',
                            padding: '9px 12px',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 6,
                            background: '#f8fafc',
                            borderTop: '1px solid #f1f5f9',
                            fontSize: 12,
                            color: '#475569',
                            cursor: 'pointer',
                            fontWeight: 650,
                            border: 0,
                        }}
                    >
                        <RefreshCw size={12} />
                        <span>Làm mới</span>
                    </button>
                </div>
            )}
        </div>
    );
}
