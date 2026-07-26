import { ListOrdered, Shuffle, Timer, Users } from 'lucide-react';

export const guestLinks = [
    { href: '/features', label: 'Tính năng' },
    { href: '/pricing', label: 'Bảng giá' },
    { href: '/#about', label: 'Giới thiệu' },
    { href: '/#testimonials', label: 'Đánh giá' },
    { href: '/faq', label: 'FAQ' },
    { type: 'tools', label: 'Công cụ' },
    { href: '/contact', label: 'Liên hệ' },
];

export const toolLinks = [
    {
        href: '/tools/random-wheel',
        label: 'Vòng quay ngẫu nhiên',
        description: 'Bốc thăm tên, nhóm, câu hỏi.',
        icon: Shuffle,
    },
    {
        label: 'Chia nhóm nhanh',
        description: 'Tạo nhóm học viên tự động.',
        icon: Users,
        disabled: true,
    },
    {
        label: 'Bốc thứ tự trình bày',
        description: 'Xếp lượt báo cáo công bằng.',
        icon: ListOrdered,
        disabled: true,
    },
    {
        label: 'Đếm ngược phòng thi',
        description: 'Canh giờ làm bài trên lớp.',
        icon: Timer,
        disabled: true,
    },
];
