import { BookOpen, History, KeyRound, LibraryBig, UserRound } from 'lucide-react';

export const tabs = [
    { id: 'overview', label: 'Tổng quan', hint: 'Nhập mã và tiếp tục bài', icon: KeyRound },
    { id: 'quizzes', label: 'Bài kiểm tra', hint: 'Bài đã tham gia', icon: BookOpen },
    { id: 'practice', label: 'Ôn tập', hint: 'Quiz công khai', icon: LibraryBig },
    { id: 'history', label: 'Lịch sử', hint: 'Kết quả đã nộp', icon: History },
    { id: 'profile', label: 'Hồ sơ', hint: 'Tài khoản cá nhân', icon: UserRound },
];
