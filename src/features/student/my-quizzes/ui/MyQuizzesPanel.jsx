import { useMemo, useState } from 'react';
import { BookOpen, Clock, Inbox, Loader2, PlayCircle, Search } from 'lucide-react';
import EmptyState from '@/features/student/shared/ui/EmptyState';
import { matchesMyQuizFilter, myQuizFilters } from '../lib/filters';
import MyQuizRow from './MyQuizRow';
import ExamReadinessCard from './ExamReadinessCard';

function hasRemainingRetake(quiz) {
    if (quiz.participantStatus !== 'submitted') return false;
    const isClosed = quiz.closeTime ? new Date() > new Date(quiz.closeTime) : false;
    if (isClosed) return false;
    const maxAttempts = quiz.maxAttempts === undefined || quiz.maxAttempts === null
        ? 1
        : Number(quiz.maxAttempts);
    const completed = Number(quiz.completedAttemptCount ?? 1);
    const isPractice = quiz.examType === 'practice' || quiz.quizType === 'practice';
    if (maxAttempts === 0) return isPractice;
    return maxAttempts > 1 && completed < maxAttempts;
}

export default function MyQuizzesPanel({ quizzes = [], loading, filter, setFilter, navigate, onStartQuiz }) {
    const [keyword, setKeyword] = useState('');

    // Lấy các bài thi chưa nộp (chờ làm / đang làm dở) hoặc bài cho phép làm lại còn lượt
    const activeQuizzes = useMemo(
        () => quizzes.filter((q) => q.participantStatus !== 'submitted' || hasRemainingRetake(q)),
        [quizzes]
    );

    const visibleQuizzes = useMemo(() => {
        const normalizedKeyword = keyword.trim().toLocaleLowerCase('vi-VN');
        return activeQuizzes.filter((quiz) => {
            if (!matchesMyQuizFilter(quiz, filter)) return false;
            if (!normalizedKeyword) return true;
            const haystack = [
                quiz.title,
                quiz.courseCode,
                quiz.courseName,
                quiz.classCode,
                quiz.className,
                quiz.teacherName,
            ]
                .filter(Boolean)
                .join(' ')
                .toLocaleLowerCase('vi-VN');
            return haystack.includes(normalizedKeyword);
        });
    }, [activeQuizzes, filter, keyword]);

    const inProgressCount = useMemo(
        () => activeQuizzes.filter((q) => q.participantStatus === 'in_progress').length,
        [activeQuizzes]
    );
    const notStartedCount = Math.max(0, activeQuizzes.length - inProgressCount);

    const statItems = [
        { label: 'BÀI THI CẦN LÀM', value: activeQuizzes.length, icon: BookOpen, tone: 'blue' },
        { label: 'CHƯA BẮT ĐẦU', value: notStartedCount, icon: Inbox, tone: 'slate' },
        { label: 'ĐANG LÀM DỞ', value: inProgressCount, icon: PlayCircle, tone: 'amber' },
    ];

    return (
        <div className="student-view">
            <header className="student-page-head">
                <span className="student-page-head__icon" aria-hidden="true">
                    <BookOpen size={16} />
                </span>
                <div className="student-page-head__copy">
                    <h1>Bài thi học phần</h1>
                    <p>Danh sách các ca thi và bài kiểm tra đang mở hoặc sắp diễn ra thuộc các lớp học phần của sinh viên.</p>
                </div>
            </header>

            <ExamReadinessCard />

            <div className="student-stat-strip" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
                {statItems.map((item) => {
                    const Icon = item.icon;
                    return (
                        <div className={`student-stat-card student-stat-card--${item.tone}`} key={item.label}>
                            <div className="student-stat-card__main">
                                <span>{item.label}</span>
                                <strong>{item.value}</strong>
                            </div>
                            <span className="student-stat-card__icon">
                                <Icon size={20} />
                            </span>
                        </div>
                    );
                })}
            </div>

            <div className="student-quizzes-toolbar">
                <div className="student-filter-tabs" role="tablist" aria-label="Lọc trạng thái bài thi">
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
                        placeholder="Tìm theo tên bài thi, mã môn, lớp học phần..."
                        aria-label="Tìm bài thi hoặc lớp học phần"
                    />
                </label>
            </div>

            {loading ? (
                <EmptyState icon={Loader2} title="Đang tải danh sách bài thi" description="Hệ thống đang đồng bộ ca thi từ các lớp học phần." />
            ) : visibleQuizzes.length ? (
                <div className="student-quiz-list">
                    {visibleQuizzes.map((quiz) => (
                        <MyQuizRow key={quiz.id} quiz={quiz} navigate={navigate} onStartQuiz={onStartQuiz} />
                    ))}
                </div>
            ) : (
                <EmptyState
                    icon={Clock}
                    title="Hiện không có bài thi nào cần làm"
                    description="Các bài thi bạn đã nộp đã được chuyển sang mục Bảng điểm & CLO và Lịch sử nộp bài."
                />
            )}
        </div>
    );
}
