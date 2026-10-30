import {
    GraduationCap,
    LayoutDashboard,
    ScrollText,
    ShieldCheck,
    Users,
} from 'lucide-react';

export const TABS = [
    { key: 'overview', label: 'Tổng quan', icon: LayoutDashboard },
    { key: 'users', label: 'Người dùng', icon: Users },
    { key: 'academic', label: 'Học phần & Đào tạo', icon: GraduationCap },
    { key: 'audit', label: 'Nhật ký', icon: ScrollText },
    { key: 'security', label: 'Bảo mật', icon: ShieldCheck },
];
