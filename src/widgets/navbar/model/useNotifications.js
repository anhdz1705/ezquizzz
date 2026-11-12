import { useCallback, useEffect, useState } from 'react';
import {
    getNotifications,
    markAllNotificationsAsRead,
    markNotificationAsRead,
    streamNotifications,
} from '@/features/notifications/api/notificationsApi';

/** State + polling thông báo của Navbar — logic giữ nguyên từ components/Navbar.jsx. */
export function useNotifications(user) {
    const [notifications, setNotifications] = useState([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const [notificationsLoading, setNotificationsLoading] = useState(false);

    const loadNotifications = useCallback(async () => {
        if (!user) return;
        setNotificationsLoading(true);
        try {
            const result = await getNotifications(8);
            setNotifications(result.data || []);
            setUnreadCount(Number(result.unreadCount || 0));
        } catch (error) {
            console.error('Không thể tải thông báo:', error);
        } finally {
            setNotificationsLoading(false);
        }
    }, [user]);

    useEffect(() => {
        if (!user) {
            setNotifications([]);
            setUnreadCount(0);
            return undefined;
        }

        let active = true;
        let controller;
        let reconnectTimer;
        const connect = async () => {
            controller = new AbortController();
            try {
                await streamNotifications({
                    signal: controller.signal,
                    onEvent: (event, payload) => {
                        if (!active) return;
                        if (event === 'snapshot') {
                            setNotifications(payload.notifications || []);
                            setUnreadCount(Number(payload.unreadCount || 0));
                            setNotificationsLoading(false);
                        }
                        if (event === 'notification') {
                            setNotifications((items) => [payload, ...items].slice(0, 8));
                            setUnreadCount((count) => count + 1);
                        }
                    },
                });
            } catch (error) {
                if (error.name === 'AbortError') return;
            }
            if (active) {
                reconnectTimer = window.setTimeout(connect, 3000);
            }
        };
        setNotificationsLoading(true);
        connect();
        return () => {
            active = false;
            controller?.abort();
            window.clearTimeout(reconnectTimer);
        };
    }, [loadNotifications, user]);

    const markAllAsRead = async () => {
        try {
            await markAllNotificationsAsRead();
            setNotifications((items) => items.map((item) => ({ ...item, isRead: true })));
            setUnreadCount(0);
        } catch (error) {
            console.error('Không thể đánh dấu thông báo đã đọc:', error);
        }
    };

    const markOneAsRead = async (notification) => {
        if (!notification) return;
        try {
            if (notification.id) {
                await markNotificationAsRead(notification.id);
                setNotifications((items) => items.map((item) => (
                    item.id === notification.id ? { ...item, isRead: true } : item
                )));
                setUnreadCount((count) => Math.max(count - 1, 0));
            } else {
                await markAllNotificationsAsRead();
                await loadNotifications();
            }
        } catch (error) {
            console.error('Không thể cập nhật thông báo:', error);
        }
    };

    return {
        notifications,
        unreadCount,
        notificationsLoading,
        loadNotifications,
        markAllAsRead,
        markOneAsRead,
    };
}
