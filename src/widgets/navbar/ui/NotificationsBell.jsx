import { useEffect, useRef } from 'react';
import { formatRelativeTime } from '../lib/format';

/** Chuông + dropdown thông báo (JSX giữ nguyên từ Navbar cũ; ref outside-click chuyển vào đây). */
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
            if (notificationRef.current && !notificationRef.current.contains(event.target)) {
                onClose();
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [open, onClose]);

    return (
        <div ref={notificationRef} style={{ position: 'relative', marginRight: 8 }}>
            <button onClick={onOpen} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 8, display: 'flex', position: 'relative' }} aria-label="Thông báo">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#475569" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path></svg>
                {unreadCount > 0 && (
                    <span style={{ position: 'absolute', top: 2, right: 2, minWidth: 17, height: 17, padding: '0 4px', background: '#ef4444', borderRadius: 999, border: '2px solid #fff', color: '#fff', fontSize: 10, fontWeight: 800, lineHeight: '13px', textAlign: 'center' }}>
                        {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                )}
            </button>
            {open && (
                <div style={{ position: 'absolute', top: '100%', right: -60, width: 320, background: '#fff', borderRadius: 12, boxShadow: '0 10px 40px rgba(0,0,0,0.1)', border: '1px solid #e2e8f0', zIndex: 50, overflow: 'hidden', animation: 'fadeInUp 0.2s ease-out' }}>
                    <div style={{ padding: '12px 16px', borderBottom: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <strong style={{ fontSize: 14, color: '#0f172a' }}>Thông báo</strong>
                        <button type="button" onClick={onMarkAll} disabled={!unreadCount} style={{ fontSize: 12, color: unreadCount ? '#3b82f6' : '#94a3b8', cursor: unreadCount ? 'pointer' : 'default', fontWeight: 600, background: 'none', border: 'none', padding: 0 }}>Đánh dấu đã đọc</button>
                    </div>
                    <div style={{ maxHeight: 300, overflowY: 'auto' }}>
                        {loading && notifications.length === 0 ? (
                            <div style={{ padding: 18, color: '#64748b', fontSize: 13, textAlign: 'center' }}>Đang tải thông báo...</div>
                        ) : notifications.length > 0 ? notifications.map((notification) => (
                            <button type="button" key={notification.id} onClick={() => onItemClick(notification)} style={{ width: '100%', textAlign: 'left', padding: '12px 16px', border: 0, borderBottom: '1px solid #f8fafc', background: notification.isRead ? '#fff' : '#eff6ff', cursor: notification.link ? 'pointer' : 'default' }} className="notification-item">
                                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, marginBottom: 4 }}>
                                    <strong style={{ fontSize: 13, color: '#1e293b' }}>{notification.title}</strong>
                                    <span style={{ fontSize: 11, color: '#94a3b8', whiteSpace: 'nowrap' }}>{formatRelativeTime(notification.createdAt)}</span>
                                </div>
                                <p style={{ margin: 0, fontSize: 12, color: '#475569', lineHeight: 1.5 }}>{notification.message}</p>
                            </button>
                        )) : (
                            <div style={{ padding: 18, color: '#64748b', fontSize: 13, textAlign: 'center' }}>Chưa có thông báo mới.</div>
                        )}
                    </div>
                    <button type="button" onClick={onRefresh} style={{ width: '100%', padding: '10px', textAlign: 'center', background: '#f8fafc', fontSize: 13, color: '#64748b', cursor: 'pointer', fontWeight: 600, border: 0 }}>Làm mới</button>
                </div>
            )}
        </div>
    );
}
