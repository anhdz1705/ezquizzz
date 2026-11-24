import { Award, BookOpen, GraduationCap, History, LayoutDashboard, UserRound } from 'lucide-react';

export const tabs = [
    { id: 'overview', label: 'Tổng quan', hint: 'Lịch thi & chỉ số học vụ', icon: LayoutDashboard },
    { id: 'quizzes', label: 'Bài thi & Tự luyện', hint: 'Đề thi và bài tập lớp', icon: BookOpen, group: 'learning' },
    { id: 'gradebook', label: 'Bảng điểm & CLO', hint: 'Điểm môn và chuẩn đầu ra', icon: Award, group: 'learning' },
    { id: 'history', label: 'Lịch sử nộp bài', hint: 'Kết quả các lượt thi', icon: History, group: 'learning' },
    { id: 'profile', label: 'Hồ sơ sinh viên', hint: 'Định danh học vụ & bảo mật', icon: UserRound, group: 'account' },
];

export const STUDENT_TREE_GROUPS = [
    {
        id: 'learning',
        title: 'Khảo thí & Học tập',
        icon: GraduationCap,
        defaultOpen: true,
        items: ['quizzes', 'gradebook', 'history'],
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
