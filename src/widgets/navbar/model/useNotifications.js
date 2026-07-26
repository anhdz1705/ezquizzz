import { useCallback, useEffect, useState } from 'react';
import {
    getNotifications,
    markAllNotificationsAsRead,
    markNotificationAsRead,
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

        loadNotifications();
        const timer = setInterval(loadNotifications, 60000);
        return () => clearInterval(timer);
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
        try {
            await markNotificationAsRead(notification.id);
            setNotifications((items) => items.map((item) => (
                item.id === notification.id ? { ...item, isRead: true } : item
            )));
            setUnreadCount((count) => Math.max(count - 1, 0));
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
