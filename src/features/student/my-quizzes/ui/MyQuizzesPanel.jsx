import { useMemo, useState } from 'react';
import { Award, BookOpen, Inbox, Loader2, Search, ShieldCheck } from 'lucide-react';
import { formatScore10WithMax, safeNumber } from '@/features/student/shared/lib/utils';
import EmptyState from '@/features/student/shared/ui/EmptyState';
import { matchesMyQuizFilter, myQuizFilters } from '../lib/filters';
import MyQuizRow from './MyQuizRow';
import ExamTimelineSection from './ExamTimelineSection';
import ExamReadinessCard from './ExamReadinessCard';

export default function MyQuizzesPanel({ quizzes = [], stats, loading, filter, setFilter, navigate, onStartQuiz }) {
    const [keyword, setKeyword] = useState('');

    const visibleQuizzes = useMemo(() => {
        const normalizedKeyword = keyword.trim().toLocaleLowerCase('vi-VN');
        return quizzes.filter((quiz) => {
            if (!matchesMyQuizFilter(quiz, filter)) return false;
            if (!normalizedKeyword) return true;
            const haystack = [
                quiz.title,
                quiz.courseCode,
                quiz.courseName,
                quiz.classCode,
                quiz.className,
                quiz.componentName,
                quiz.teacherName,
            ]
                .filter(Boolean)
                .join(' ')
                .toLocaleLowerCase('vi-VN');
            return haystack.includes(normalizedKeyword);
        });
    }, [filter, keyword, quizzes]);

    const bestScore = stats?.bestScore;
    const pendingCount = safeNumber(stats?.joined) + safeNumber(stats?.inProgress);
    const statItems = [
        { label: 'TỔNG BÀI LỚP', value: safeNumber(stats?.total ?? quizzes.length), icon: BookOpen, tone: 'blue' },
        { label: 'CHƯA HOÀN THÀNH', value: pendingCount, icon: Inbox, tone: 'slate' },
        { label: 'ĐÃ NỘP BÀI', value: safeNumber(stats?.submitted), icon: ShieldCheck, tone: 'green' },
        {
            label: 'ĐIỂM CAO NHẤT',
            value: bestScore === null || bestScore === undefined ? '—' : formatScore10WithMax(bestScore),
            icon: Award,
            tone: 'amber',
        },
    ];

    return (
        <div className="student-view">
            <header className="student-page-head">
                <span className="student-page-head__icon" aria-hidden="true">
                    <BookOpen size={16} />
                </span>
                <div className="student-page-head__copy">
                    <h1>Bài thi & Tự luyện lớp học phần</h1>
                    <p>Danh sách ca thi chính thức, bài kiểm tra thường xuyên và bài tự luyện thuộc các lớp học phần của sinh viên.</p>
                </div>
            </header>

            <ExamTimelineSection onStartQuiz={onStartQuiz} />

            <ExamReadinessCard />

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

            <div className="student-quizzes-toolbar">
                <div className="student-filter-tabs" role="tablist" aria-label="Lọc loại bài kiểm tra">
                    {myQuizFilters.map((item) => (
                        <button
                            key={item.value}
                            type="button"
                            className={filter === item.value ? 'is-active' : ''}
                            onClick={() => setFilter(item.value)}
                        >
                            {item.label}
                        </button>
                    ))}
                </div>
                <label className="student-search student-quizzes-search">
                    <Search size={15} />
                    <input
                        value={keyword}
                        onChange={(event) => setKeyword(event.target.value)}
                        placeholder="Tìm theo tên đề, mã môn, lớp học phần..."
                        aria-label="Tìm bài thi hoặc lớp học phần"
                    />
                </label>
            </div>

            {loading ? (
                <EmptyState icon={Loader2} title="Đang tải danh sách bài thi" description="Hệ thống đang đồng bộ đề thi và bài tập từ các lớp học phần." />
            ) : visibleQuizzes.length ? (
                <div className="student-quiz-list">
                    {visibleQuizzes.map((quiz) => (
                        <MyQuizRow key={quiz.id} quiz={quiz} navigate={navigate} onStartQuiz={onStartQuiz} />
                    ))}
                </div>
            ) : (
                <EmptyState
                    title="Chưa có bài kiểm tra phù hợp"
                    description="Khi giảng viên mở ca thi cho lớp học phần hoặc bạn nhập mã tham gia ở tab Tổng quan, bài thi sẽ xuất hiện tại đây."
                />
            )}
        </div>
    );
}
