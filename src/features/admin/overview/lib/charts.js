import { Activity, BarChart3, BookOpenCheck, FolderTree, Users } from 'lucide-react';

export function formatLocalDateKey(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

export function getChartDateKey(value) {
    const valueText = String(value || '');
    if (/^\d{4}-\d{2}-\d{2}$/.test(valueText)) return valueText;

    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : formatLocalDateKey(date);
}

export function buildTrend(rows = []) {
    const mapped = new Map(
        rows
            .map((row) => [getChartDateKey(row.date), Number(row.total || 0)])
            .filter(([date]) => date)
    );

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return Array.from({ length: 7 }, (_, index) => {
        const date = new Date(today);
        date.setDate(date.getDate() - (6 - index));
        const key = formatLocalDateKey(date);
        return {
            key,
            label: date.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' }),
            total: mapped.get(key) || 0,
        };
    });
}

export function buildTrend30(rows = []) {
    const mapped = new Map(
        rows
            .map((row) => [getChartDateKey(row.date), Number(row.total || 0)])
            .filter(([date]) => date)
    );

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return Array.from({ length: 30 }, (_, index) => {
        const date = new Date(today);
        date.setDate(date.getDate() - (29 - index));
        const key = formatLocalDateKey(date);
        return {
            key,
            label: date.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' }),
            total: mapped.get(key) || 0,
        };
    });
}

export function getActivityIcon(action = '') {
    if (action.includes('user')) return Users;
    if (action.includes('quiz')) return BookOpenCheck;
    if (action.includes('attempt')) return BarChart3;
    if (action.includes('category')) return FolderTree;
    return Activity;
}

export function getActivityTitle(activity) {
    const action = activity.action || '';
    if (action === 'user_created') return `Người dùng mới: ${activity.title}`;
    if (action === 'quiz_created') return `Bài thi mới: ${activity.title}`;
    if (action === 'attempt_submitted') return `Lượt thi: ${activity.title}`;
    if (action === 'user_locked') return `Đã khóa tài khoản: ${activity.title}`;
    if (action === 'category_created') return `Đã thêm danh mục: ${activity.title}`;
    if (action === 'category_updated') return `Đã cập nhật danh mục: ${activity.title}`;
    if (action === 'category_archived') return `Đã ẩn danh mục: ${activity.title}`;
    if (action === 'category_deleted') return `Đã xóa danh mục: ${activity.title}`;
    if (action === 'community_quiz_submitted') return `Quiz cộng đồng chờ duyệt: ${activity.title}`;
    if (action === 'community_quiz_approved') return `Đã duyệt quiz cộng đồng: ${activity.title}`;
    if (action === 'community_quiz_rejected') return `Đã từ chối quiz cộng đồng: ${activity.title}`;
    return activity.title || 'Hoạt động hệ thống';
}
