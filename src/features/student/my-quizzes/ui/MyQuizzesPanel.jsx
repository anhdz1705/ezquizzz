import { Award, BookOpen, Inbox, Loader2, ShieldCheck } from 'lucide-react';
import { safeNumber } from '@/features/student/shared/lib/utils';
import EmptyState from '@/features/student/shared/ui/EmptyState';
import { myQuizFilters } from '../lib/filters';
import MyQuizRow from './MyQuizRow';
import ExamTimelineSection from './ExamTimelineSection';

export default function MyQuizzesPanel({ quizzes, stats, loading, filter, setFilter, navigate, onStartQuiz }) {
    const visibleQuizzes = filter === 'all' ? quizzes : quizzes.filter((quiz) => quiz.participantStatus === filter);
    const bestScore = stats?.bestScore;
    const statItems = [
        { label: 'TỔNG BÀI', value: safeNumber(stats?.total), icon: BookOpen, tone: 'blue' },
        { label: 'CHƯA LÀM', value: safeNumber(stats?.joined), icon: Inbox, tone: 'slate' },
        { label: 'ĐÃ NỘP', value: safeNumber(stats?.submitted), icon: ShieldCheck, tone: 'green' },
        {
            label: 'ĐIỂM CAO NHẤT',
            value: bestScore === null || bestScore === undefined ? '-' : `${safeNumber(bestScore)}%`,
            icon: Award,
            tone: 'amber',
        },
    ];

    return (
        <div className="student-view">
            <header className="student-page-head">
                <div>
                    <h1>Bài kiểm tra của tôi</h1>
                    <p>Các bài bạn đã tham gia bằng mã hoặc link từ giảng viên.</p>
                </div>
            </header>

            {/* Trục thời gian ca thi & Đếm ngược */}
            <ExamTimelineSection onStartQuiz={onStartQuiz} />
            <div className="student-stat-strip">
                {statItems.map((item) => {
                    const Icon = item.icon;
                    return (
                        <div className={`student-stat-card student-stat-card--${item.tone}`} key={item.label}>
                            <div className="student-stat-card__main">
                                <span>{item.label}</span>
                                <strong>{item.value}</strong>
                            </div>
                            <span className="student-stat-card__icon">
                                <Icon size={22} />
                            </span>
                        </div>
                    );
                })}
            </div>
            <div className="student-filter-tabs">
                {myQuizFilters.map((item) => (
                    <button key={item.value} type="button" className={filter === item.value ? 'is-active' : ''} onClick={() => setFilter(item.value)}>
                        {item.label}
                    </button>
                ))}
            </div>
            {loading ? (
                <EmptyState icon={Loader2} title="Đang tải bài kiểm tra" description="Hệ thống đang lấy danh sách bài đã tham gia." />
            ) : visibleQuizzes.length ? (
                <div className="student-quiz-list">
                    {visibleQuizzes.map((quiz) => <MyQuizRow key={quiz.id} quiz={quiz} navigate={navigate} onStartQuiz={onStartQuiz} />)}
                </div>
            ) : (
                <EmptyState title="Chưa có bài kiểm tra phù hợp" description="Nhập mã ở tab Tổng quan để tham gia bài kiểm tra do giảng viên cung cấp." />
            )}
        </div>
    );
}
