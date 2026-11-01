import {
    AlertTriangle,
    ArrowDownRight,
    ArrowRight,
    ArrowUpRight,
    BarChart3,
    BookOpenCheck,
    ChartNoAxesCombined,
    ClipboardCheck,
    ClipboardList,
    Clock3,
    Copy,
    FileSpreadsheet,
    Minus,
    Pencil,
    Target,
    TrendingUp,
    Users,
    Zap,
} from 'lucide-react';
import { formatNumber } from '@/features/teacher/shared/lib/format';

const DIFFICULTY_META = [
    { key: 'easy', label: 'Dễ', color: '#10b981' },
    { key: 'medium', label: 'Trung bình', color: '#f59e0b' },
    { key: 'hard', label: 'Khó', color: '#ef6a6a' },
];

function hasComparison(value) {
    return value
        && Number.isFinite(Number(value.current))
        && Number.isFinite(Number(value.previous));
}

function buildTrend(comparison, fallback, { precision = 0, emptyLabel = 'Chưa phát sinh trong 7 ngày' } = {}) {
    if (!hasComparison(comparison)) return { tone: 'neutral', text: fallback };

    const current = Number(comparison.current);
    const previous = Number(comparison.previous);
    const delta = Math.round((current - previous) * (10 ** precision)) / (10 ** precision);
    if (current === 0 && previous === 0) return { tone: 'neutral', text: emptyLabel };
    if (delta === 0) return { tone: 'neutral', text: 'Không đổi so với 7 ngày trước' };

    return {
        tone: delta > 0 ? 'positive' : 'negative',
        text: `${delta > 0 ? 'Tăng' : 'Giảm'} ${formatNumber(Math.abs(delta))} so với 7 ngày trước`,
    };
}

function buildDonutGradient(series) {
    const total = series.reduce((sum, item) => sum + item.count, 0);
    if (!total) return '#e8eef5';

    let cursor = 0;
    const stops = series
        .filter((item) => item.count > 0)
        .map((item) => {
            const start = cursor;
            cursor += (item.count / total) * 100;
            return `${item.color} ${start}% ${cursor}%`;
        });
    return `conic-gradient(${stops.join(', ')})`;
}

/* ════════════════ OVERVIEW ════════════════ */
export default function OverviewPanel({ stats, recentQuizzes, loading = false, error = '', onNavigate, onQuizAction, onRetry }) {
    const s = stats || {};
    const quizzes = Number(s.quizzes || 0);
    const students = Number(s.students || 0);
    const questions = Number(s.questions || 0);
    const avgScoreRaw = Number(s.avgScore || 0);
    const avgScoreScale10 = Math.round((avgScoreRaw / 10) * 100) / 100;
    const attempts = Number(s.attempts || 0);
    const coursesCount = Number(s.coursesCount || 0);
    const classesCount = Number(s.classesCount || 0);
    const weeklyComparison = s.weeklyComparison || {};
    const scaledWeeklyAvgScore = hasComparison(weeklyComparison.avgScore)
        ? {
            current: Number(weeklyComparison.avgScore.current) / 10,
            previous: Number(weeklyComparison.avgScore.previous) / 10,
        }
        : undefined;
    const safeRecentQuizzes = Array.isArray(recentQuizzes) ? recentQuizzes : [];
    const visibleQuizzes = safeRecentQuizzes.slice(0, 5);
    const openQuizzes = Number(s.published ?? safeRecentQuizzes.filter((quiz) => quiz.status === 'published').length);
    const draftQuizzes = Number(s.drafts ?? safeRecentQuizzes.filter((quiz) => quiz.status === 'draft').length);
    const hasQuestions = questions > 0;
    const questionAnalysis = s.questionAnalysis || {};
    const difficultyDistribution = Array.isArray(questionAnalysis.difficultyDistribution)
        ? questionAnalysis.difficultyDistribution
        : [];
    const rawCourseBreakdown = Array.isArray(questionAnalysis.courses) ? questionAnalysis.courses : [];
    const rawCategoryBreakdown = Array.isArray(questionAnalysis.categories) ? questionAnalysis.categories : [];
    const useCourseBreakdown = rawCourseBreakdown.length > 0;
    const topicBreakdown = [...(useCourseBreakdown ? rawCourseBreakdown : rawCategoryBreakdown)]
        .sort((a, b) => Number(b.totalQuestions || 0) - Number(a.totalQuestions || 0))
        .slice(0, 4);
    const hasQuestionAnalysis = difficultyDistribution.length > 0 || topicBreakdown.length > 0;
    const showQuestionAnalysis = questions > 0 || hasQuestionAnalysis;
    const primaryAction = hasQuestions
        ? { label: 'Tạo bài thi', tab: 'quizzes', Icon: Zap }
        : { label: 'Thêm câu hỏi', tab: 'questions', Icon: FileSpreadsheet };
    const PrimaryActionIcon = primaryAction.Icon;
    const difficultySeries = DIFFICULTY_META.map((meta) => {
        const source = difficultyDistribution.find((item) => item.difficulty === meta.key);
        return { ...meta, count: Number(source?.count || 0) };
    });
    const difficultyTotal = difficultySeries.reduce((sum, item) => sum + item.count, 0);
    const donutGradient = buildDonutGradient(difficultySeries);
    const hasWeeklyAttempts = hasComparison(weeklyComparison.attempts);
    const questionFallbackHint = useCourseBreakdown
        ? `${formatNumber(rawCourseBreakdown.length)} học phần đang có câu hỏi`
        : `${formatNumber(topicBreakdown.length)} chủ đề đang có dữ liệu`;
    const statCards = [
        {
            label: 'Bài thi', value: formatNumber(quizzes), Icon: ClipboardList, tone: 'blue',
            trend: buildTrend(weeklyComparison.quizzes, `${formatNumber(openQuizzes)} đang mở · ${formatNumber(draftQuizzes)} bản nháp`),
        },
        {
            label: 'Sinh viên', value: formatNumber(students), Icon: Users, tone: 'green',
            trend: buildTrend(weeklyComparison.students, `${formatNumber(attempts)} lượt nộp đã ghi nhận`, { emptyLabel: 'Chưa có sinh viên hoạt động tuần này' }),
        },
        {
            label: 'Câu hỏi', value: formatNumber(questions), Icon: FileSpreadsheet, tone: 'amber',
            trend: buildTrend(weeklyComparison.questions, questionFallbackHint),
        },
        {
            label: 'Điểm trung bình',
            value: formatNumber(avgScoreScale10),
            suffix: '/10',
            Icon: Target,
            tone: 'slate',
            progress: Math.max(0, Math.min(100, avgScoreRaw)),
            progressLabel: `Điểm trung bình ${formatNumber(avgScoreScale10)} trên 10`,
            trend: buildTrend(scaledWeeklyAvgScore, attempts ? `Từ ${formatNumber(attempts)} lượt nộp` : 'Chưa có dữ liệu chấm điểm', { precision: 2, emptyLabel: 'Chưa có điểm mới trong 7 ngày' }),
        },
    ];
    const signalItems = [
        {
            label: 'Bài đang mở',
            value: formatNumber(openQuizzes),
            Icon: Clock3,
            tone: 'blue',
            hint: 'Sẵn sàng nhận bài',
        },
        {
            label: hasWeeklyAttempts ? 'Lượt nộp 7 ngày' : 'Tổng lượt nộp',
            value: formatNumber(hasWeeklyAttempts ? weeklyComparison.attempts.current : attempts),
            Icon: TrendingUp,
            tone: 'green',
            hint: hasWeeklyAttempts ? 'Gần nhất' : 'Đã ghi nhận',
        },
        {
            label: 'Bản nháp',
            value: formatNumber(draftQuizzes),
            Icon: ClipboardList,
            tone: 'amber',
            hint: 'Chờ hoàn thiện',
        },
        ...(classesCount > 0 || coursesCount > 0 ? [{
            label: 'Lớp học phần',
            value: formatNumber(classesCount),
            Icon: Users,
            tone: 'blue',
            hint: `${formatNumber(coursesCount)} học phần phụ trách`,
        }] : []),
    ];
    const statusMeta = {
        published: { label: 'Đang mở', tone: 'active' },
        draft: { label: 'Nháp', tone: 'draft' },
        closed: { label: 'Đã đóng', tone: 'closed' },
        archived: { label: 'Đã đóng', tone: 'closed' },
    };

    if (loading) {
        return (
            <section className="teacher-overview teacher-overview--loading" aria-busy="true">
                <div className="teacher-overview-skeleton teacher-overview-skeleton--toolbar" />
                <div className="teacher-overview-skeleton-row">
                    <div className="teacher-overview-skeleton" />
                    <div className="teacher-overview-skeleton" />
                    <div className="teacher-overview-skeleton" />
                    <div className="teacher-overview-skeleton" />
                </div>
                <div className="teacher-overview-skeleton-grid">
                    <div className="teacher-overview-skeleton teacher-overview-skeleton--panel" />
                    <div className="teacher-overview-skeleton teacher-overview-skeleton--panel" />
                </div>
            </section>
        );
    }

    if (error) {
        return (
            <section className="teacher-overview">
                <div className="teacher-overview-error" role="alert">
                    <span className="teacher-overview-error__icon"><AlertTriangle size={22} /></span>
                    <div>
                        <h2>Chưa tải được dữ liệu tổng quan</h2>
                        <p>{error}</p>
                    </div>
                    <button type="button" onClick={onRetry}>Thử tải lại</button>
                </div>
            </section>
        );
    }

    return (
        <section className="teacher-overview">
            <div className="teacher-overview-header">
                <div className="teacher-overview-title-block">
                    <h1 className="teacher-overview-page-title">Tổng quan</h1>
                    <p>Theo dõi bài thi, lớp học phần, sinh viên và chất lượng ngân hàng câu hỏi.</p>
                </div>
                <nav className="teacher-overview-actions" aria-label="Thao tác nhanh">
                    <button type="button" className="teacher-overview-action teacher-overview-action--primary" onClick={() => onNavigate(primaryAction.tab)}>
                        <PrimaryActionIcon size={16} />
                        {primaryAction.label}
                        <ArrowRight size={15} />
                    </button>
                    <button type="button" className="teacher-overview-action" onClick={() => onNavigate('questions')}>
                        <FileSpreadsheet size={15} />
                        Câu hỏi
                    </button>
                    <button type="button" className="teacher-overview-action" onClick={() => onNavigate('results')}>
                        <BarChart3 size={15} />
                        Báo cáo
                    </button>
                </nav>
            </div>

            <div className="teacher-overview-stats" aria-label="Chỉ số tổng quan">
                {statCards.map((card) => {
                    const Icon = card.Icon;
                    const TrendIcon = card.trend.tone === 'positive'
                        ? ArrowUpRight
                        : card.trend.tone === 'negative'
                            ? ArrowDownRight
                            : Minus;
                    return (
                        <article key={card.label} className={`teacher-overview-stat teacher-overview-stat--${card.tone}`}>
                            <div className="teacher-overview-stat__content">
                                <span className="teacher-overview-stat__label">{card.label}</span>
                                <strong>
                                    {card.value}
                                    {card.suffix && <small>{card.suffix}</small>}
                                </strong>
                                <span className={`teacher-overview-stat__trend teacher-overview-stat__trend--${card.trend.tone}`}>
                                    <TrendIcon size={12} />
                                    {card.trend.text}
                                </span>
                            </div>
                            <span className="teacher-overview-stat__icon"><Icon size={20} /></span>
                            {card.progress !== undefined && (
                                <span
                                    className="teacher-overview-stat__progress"
                                    aria-label={card.progressLabel || `Điểm trung bình ${card.value} trên 10`}
                                >
                                    <span style={{ width: `${card.progress}%` }} />
                                </span>
                            )}
                        </article>
                    );
                })}
            </div>

            <div className="teacher-overview-workspace">
                <section className="teacher-overview-panel teacher-overview-panel--wide">
                    <div className="teacher-overview-panel__head">
                        <div>
                            <h3>Bài thi gần đây</h3>
                        </div>
                        <button type="button" onClick={() => onNavigate('quizzes')}>
                            Xem tất cả
                            <ArrowRight size={15} />
                        </button>
                    </div>

                    {visibleQuizzes.length ? (
                        <div className="teacher-overview-quiz-list">
                            {visibleQuizzes.map((quiz, index) => {
                                const meta = statusMeta[quiz.status] || { label: 'Không rõ', tone: 'closed' };
                                const quizAttempts = Number(quiz.attempts || 0);
                                const QuizIcon = quiz.quiz_type === 'practice' ? BookOpenCheck : ClipboardCheck;
                                const canCopyLink = quiz.status === 'published' && !!quiz.join_code && !!quiz.join_enabled;
                                const courseLabel = quiz.courseCode
                                    ? `[${quiz.courseCode}] ${quiz.courseName || ''}`.trim()
                                    : (quiz.courseName || quiz.categoryName || 'Chưa gắn học phần');
                                const classLabel = quiz.classCode ? ` · Lớp ${quiz.classCode}` : '';
                                return (
                                    <article key={quiz.id || `${quiz.title}-${index}`} className={`teacher-overview-quiz teacher-overview-quiz--${meta.tone}`}>
                                        <span
                                            className={`teacher-overview-quiz__type teacher-overview-quiz__type--${quiz.quiz_type === 'practice' ? 'practice' : 'exam'}`}
                                            title={quiz.quiz_type === 'practice' ? 'Bài ôn tập' : 'Bài kiểm tra'}
                                        >
                                            <QuizIcon size={14} />
                                        </span>
                                        <div className="teacher-overview-quiz__body">
                                            <h4>{quiz.title}</h4>
                                            <p>{courseLabel}{classLabel} · {formatNumber(quiz.question_count || 0)} câu hỏi · {formatNumber(quizAttempts)} lượt nộp</p>
                                        </div>
                                        <div className="teacher-overview-quiz__tail">
                                            <span className={`teacher-overview-status teacher-overview-status--${meta.tone}`}>
                                                {meta.label}
                                            </span>
                                            <div className="teacher-overview-quiz__actions" aria-label={`Thao tác với ${quiz.title}`}>
                                                <button
                                                    type="button"
                                                    onClick={() => onQuizAction?.('copy-link', quiz)}
                                                    disabled={!canCopyLink}
                                                    aria-label={`Sao chép link ${quiz.title}`}
                                                    title={canCopyLink ? 'Sao chép link tham gia' : 'Bài thi chưa bật link tham gia'}
                                                >
                                                    <Copy size={14} />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => onQuizAction?.('edit', quiz)}
                                                    aria-label={`Chỉnh sửa ${quiz.title}`}
                                                    title="Chỉnh sửa bài thi"
                                                >
                                                    <Pencil size={14} />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => onQuizAction?.('results', quiz)}
                                                    aria-label={`Xem kết quả ${quiz.title}`}
                                                    title="Xem kết quả"
                                                >
                                                    <ChartNoAxesCombined size={14} />
                                                </button>
                                            </div>
                                        </div>
                                    </article>
                                );
                            })}
                        </div>
                    ) : (
                        <div className="teacher-overview-empty">
                            <Clock3 size={22} />
                            <strong>Chưa có bài thi nào</strong>
                            <span>Khi bạn tạo hoặc lên lịch bài thi cho lớp học phần, các mục cần theo dõi sẽ xuất hiện tại đây.</span>
                        </div>
                    )}
                </section>

                <aside className="teacher-overview-panel teacher-overview-panel--signals">
                    <div className="teacher-overview-panel__head">
                        <div>
                            <h3>Hoạt động</h3>
                        </div>
                    </div>
                    <div className="teacher-overview-signals">
                        {signalItems.map((item) => {
                            const Icon = item.Icon;
                            return (
                                <article key={item.label} className={`teacher-overview-signal teacher-overview-signal--${item.tone}`}>
                                    <span className="teacher-overview-signal__icon" aria-hidden="true"><Icon size={14} /></span>
                                    <div className="teacher-overview-signal__content">
                                        <small>{item.label}</small>
                                        <strong>{item.value}</strong>
                                    </div>
                                    <span className="teacher-overview-signal__hint">{item.hint}</span>
                                </article>
                            );
                        })}
                    </div>
                </aside>
            </div>

            {showQuestionAnalysis && (
                <section className="teacher-overview-panel teacher-overview-panel--analysis">
                    <div className="teacher-overview-panel__head">
                        <div>
                            <h3>Phân tích ngân hàng</h3>
                        </div>
                        <button type="button" onClick={() => onNavigate('questions')}>
                            Mở ngân hàng
                            <ArrowRight size={15} />
                        </button>
                    </div>
                    {hasQuestionAnalysis ? (
                        <div className="teacher-overview-analysis-grid">
                            <div className="teacher-overview-analysis-block teacher-overview-analysis-block--donut">
                                <span className="teacher-overview-analysis-label">Độ khó câu hỏi</span>
                                <div className="teacher-overview-difficulty">
                                    <div
                                        className="teacher-overview-donut"
                                        style={{ background: donutGradient }}
                                        role="img"
                                        aria-label={difficultySeries.map((item) => `${item.label}: ${item.count}`).join(', ')}
                                    >
                                        <div className="teacher-overview-donut__center">
                                            <strong>{formatNumber(questions)}</strong>
                                            <span>câu hỏi</span>
                                        </div>
                                    </div>
                                    <div className="teacher-overview-donut-legend">
                                        {difficultySeries.map((item) => {
                                            const percentage = difficultyTotal ? Math.round((item.count / difficultyTotal) * 100) : 0;
                                            return (
                                                <div key={item.key} className="teacher-overview-donut-legend__item">
                                                    <span className="teacher-overview-donut-legend__dot" style={{ background: item.color }} />
                                                    <span>{item.label}</span>
                                                    <strong>{formatNumber(item.count)}</strong>
                                                    <small>{percentage}%</small>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>
                            <div className="teacher-overview-analysis-block">
                                <span className="teacher-overview-analysis-label">
                                    {useCourseBreakdown ? 'Học phần có nhiều câu hỏi' : 'Chủ đề có nhiều câu hỏi'}
                                </span>
                                <div className="teacher-overview-category-list">
                                    {topicBreakdown.map((item, index) => {
                                        const total = Number(item.totalQuestions || 0);
                                        const maxTotal = Number(topicBreakdown[0]?.totalQuestions || 0);
                                        const percentage = maxTotal ? Math.max(8, Math.round((total / maxTotal) * 100)) : 0;
                                        return (
                                            <div key={item.courseId || item.categoryId || item.label} className="teacher-overview-category-row">
                                                <span className="teacher-overview-category-rank">{String(index + 1).padStart(2, '0')}</span>
                                                <span className="teacher-overview-category-name">{item.label}</span>
                                                <span className="teacher-overview-category-meter"><span style={{ width: `${percentage}%` }} /></span>
                                                <strong>{formatNumber(total)}</strong>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="teacher-overview-analysis-empty">
                            <span>Chưa có đủ dữ liệu để phân tích ngân hàng câu hỏi.</span>
                            <button type="button" onClick={() => onNavigate('questions')}>Bổ sung câu hỏi <ArrowRight size={14} /></button>
                        </div>
                    )}
                </section>
            )}
        </section>
    );
}
