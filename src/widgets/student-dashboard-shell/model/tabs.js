import { Award, BookOpen, GraduationCap, LayoutDashboard, UserRound } from 'lucide-react';

export const tabs = [
    { id: 'overview', label: 'Tổng quan', hint: 'Lịch thi & nhắc nhở ca thi', icon: LayoutDashboard },
    { id: 'quizzes', label: 'Bài thi học phần', hint: 'Các ca thi cần hoàn thành', icon: BookOpen, group: 'learning' },
    { id: 'gradebook', label: 'Bảng điểm & Lịch sử', hint: 'Điểm thành phần, tổng kết học phần & lịch sử nộp bài', icon: Award, group: 'learning' },
    { id: 'profile', label: 'Hồ sơ sinh viên', hint: 'Định danh học vụ & bảo mật', icon: UserRound, group: 'account' },
];

export const STUDENT_TREE_GROUPS = [
    {
        id: 'learning',
        title: 'Khảo thí & Học tập',
        icon: GraduationCap,
        defaultOpen: true,
        items: ['quizzes', 'gradebook'],
    },
    {
        id: 'account',
        title: 'Tài khoản Cá nhân',
        sectionLabel: 'TIỆN ÍCH CÁ NHÂN',
        icon: UserRound,
        defaultOpen: true,
        items: ['profile'],
    },
];
