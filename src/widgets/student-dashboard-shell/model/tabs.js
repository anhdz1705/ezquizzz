import { Award, BookOpen, Brain, History, LayoutDashboard, UserRound } from 'lucide-react';

export const tabs = [
    { id: 'overview', label: 'Tổng quan', hint: 'Lịch thi & chỉ số học vụ', icon: LayoutDashboard },
    { id: 'quizzes', label: 'Bài thi & Tự luyện', hint: 'Đề thi và bài tập lớp', icon: BookOpen },
    { id: 'gradebook', label: 'Bảng điểm & CLO', hint: 'Điểm môn và chuẩn đầu ra', icon: Award },
    { id: 'smart-review', label: 'Ôn tập thông minh', hint: 'Khắc phục câu sai & CLO', icon: Brain },
    { id: 'history', label: 'Lịch sử nộp bài', hint: 'Kết quả các lượt thi', icon: History },
    { id: 'profile', label: 'Hồ sơ sinh viên', hint: 'Định danh học vụ & bảo mật', icon: UserRound },
];
