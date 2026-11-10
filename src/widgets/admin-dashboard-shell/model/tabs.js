import {
    BookOpen,
    Calendar,
    Layers,
    LayoutDashboard,
    ScrollText,
    ShieldCheck,
    UserCheck,
    Users,
} from 'lucide-react';

export const TABS = [
    { key: 'overview', label: 'Tổng quan', icon: LayoutDashboard },
    { key: 'users', label: 'Người dùng', icon: Users },
    { key: 'semesters', label: 'Học kỳ & Năm học', icon: Calendar },
    { key: 'courses', label: 'Học phần & CLO', icon: BookOpen },
    { key: 'assignments', label: 'Phân công Giảng viên', icon: UserCheck },
    { key: 'classes', label: 'Lớp học phần', icon: Layers },
    { key: 'audit', label: 'Nhật ký', icon: ScrollText },
    { key: 'security', label: 'Bảo mật', icon: ShieldCheck },
];
