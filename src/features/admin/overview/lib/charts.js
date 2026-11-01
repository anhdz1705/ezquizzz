import { Activity, BarChart3, BookOpenCheck, FolderTree, GraduationCap, School, Target, Users } from 'lucide-react';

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
    if (action.includes('course')) return GraduationCap;
    if (action.includes('class')) return School;
    if (action.includes('clo')) return Target;
    if (action.includes('user')) return Users;
    if (action.includes('quiz')) return BookOpenCheck;
    if (action.includes('attempt')) return BarChart3;
    if (action.includes('category')) return FolderTree;
    return Activity;
}

export function getActivityTitle(activity) {
    const action = activity.action || '';
    if (action === 'user_created') return `Người dùng mới: ${activity.title}`;
    if (action === 'course_created') return `Học phần mới: ${activity.title}`;
    if (action === 'course_updated') return `Cập nhật học phần: ${activity.title}`;
    if (action === 'class_created') return `Lớp học phần mới: ${activity.title}`;
    if (action === 'clo_created') return `Chuẩn đầu ra CLO: ${activity.title}`;
    if (action === 'quiz_created') return `Bài thi học thuật: ${activity.title}`;
    if (action === 'attempt_submitted') return `Nộp bài thi: ${activity.title}`;
    if (action === 'user_locked') return `Đã khóa tài khoản: ${activity.title}`;
    if (action === 'password_changed') return `Đổi mật khẩu: ${activity.title}`;
    if (action === 'admin_created_user') return `Tạo tài khoản: ${activity.title}`;
    if (action === 'admin_reset_user_password') return `Cấp lại mật khẩu: ${activity.title}`;
    if (action === 'admin_batch_import_students') return `Nạp sinh viên Excel: ${activity.title}`;
    if (action === 'admin_semester_created') return `Học kỳ mới: ${activity.title}`;
    if (action === 'admin_course_created') return `Học phần mới: ${activity.title}`;
    if (action === 'admin_assignment_created') return `Phân công học phần: ${activity.title}`;
    if (action === 'admin_class_reassigned') return `Điều chuyển giảng viên: ${activity.title}`;

    if (action === 'community_quiz_submitted') return `Quiz cộng đồng chờ duyệt: ${activity.title}`;
    if (action === 'community_quiz_approved') return `Đã duyệt quiz cộng đồng: ${activity.title}`;
    return activity.title || 'Hoạt động hệ thống';
}

