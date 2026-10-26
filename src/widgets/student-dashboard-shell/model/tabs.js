import { Award, BookOpen, Brain, History, KeyRound, LibraryBig, UserRound } from 'lucide-react';

export const tabs = [
    { id: 'overview', label: 'Tổng quan', hint: 'Nhập mã và tiếp tục bài', icon: KeyRound },
    { id: 'quizzes', label: 'Bài kiểm tra', hint: 'Bài đã tham gia', icon: BookOpen },
    { id: 'gradebook', label: 'Bảng điểm & CLO', hint: 'Điểm môn và chuẩn đầu ra', icon: Award },
    { id: 'practice', label: 'Ôn tập', hint: 'Quiz công khai', icon: LibraryBig },
    { id: 'smart-review', label: 'Ôn tập thông minh', hint: 'Câu sai đến hạn', icon: Brain },
    { id: 'history', label: 'Lịch sử', hint: 'Kết quả đã nộp', icon: History },
    { id: 'profile', label: 'Hồ sơ', hint: 'Tài khoản cá nhân', icon: UserRound },
];
