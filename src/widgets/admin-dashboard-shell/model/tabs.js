import { BookOpenCheck, CreditCard, FolderTree, LayoutDashboard, Users } from 'lucide-react';

export const TABS = [
    { key: 'overview', label: 'Tổng quan', icon: LayoutDashboard },
    { key: 'users', label: 'Người dùng', icon: Users },
    { key: 'categories', label: 'Danh mục', icon: FolderTree },
    { key: 'community', label: 'Quiz cộng đồng', icon: BookOpenCheck },
    { key: 'payments', label: 'Giao dịch', icon: CreditCard },
];
