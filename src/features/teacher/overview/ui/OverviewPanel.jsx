import {
    AlertTriangle,
    ArrowRight,
    BarChart3,
    BookOpen,
    BookOpenCheck,
    ChartNoAxesCombined,
    CheckCircle2,
    ClipboardCheck,
    ClipboardList,
    Clock3,
    FileSpreadsheet,
    GraduationCap,
    Layers,
    School,
    Target,
    Users,
} from 'lucide-react';
import {
    Cell,
    Pie,
    PieChart,
    ResponsiveContainer,
    Tooltip,
} from 'recharts';
import { formatNumber } from '@/features/teacher/shared/lib/format';

const DIFFICULTY_META = [
    { key: 'easy', label: 'Dễ (Nhận biết / Hiểu)', shortLabel: 'Dễ', color: '#10b981' },
    { key: 'medium', label: 'Trung bình (Vận dụng)', shortLabel: 'Trung bình', color: '#f59e0b' },
    { key: 'hard', label: 'Khó (Phân tích / Đánh giá)', shortLabel: 'Khó', color: '#ef4444' },
];

const ROLE_BADGE_META = {
    instructor: { label: 'Giảng dạy', bg: '#ecfdf5', fg: '#047857', border: '#a7f3d0' },
    author: { label: 'Biên soạn đề', bg: '#eef2ff', fg: '#4338ca', border: '#c7d2fe' },
    reviewer: { label: 'Phản biện', bg: '#fffbeb', fg: '#b45309', border: '#fde68a' },
};

/* ════════════════ TEACHER ACADEMIC OBE OVERVIEW ════════════════ */
export default function OverviewPanel({ stats, recentQuizzes, loading = false, error = '', onNavigate, onQuizAction, onRetry }) {
    const s = stats || {};
    const quizzes = Number(s.quizzes || 0);
    const students = Number(s.students || 0);
    const questions = Number(s.questions || 0);
    const approvedQuestions = Number(s.approvedQuestions ?? questions);
    const pendingQuestions = Number(s.pendingQuestions || 0);
    const avgScoreRaw = Number(s.avgScore || 0);
    const avgScoreScale10 = Math.round((avgScoreRaw / 10) * 100) / 100;
    const attempts = Number(s.attempts || 0);
    const assignedCourses = Array.isArray(s.assignedCourses) ? s.assignedCourses : [];
    const coursesCount = Number(s.coursesCount || assignedCourses.length || 0);
    const classesCount = Number(s.classesCount || 0);

    const safeRecentQuizzes = Array.isArray(recentQuizzes) ? recentQuizzes : [];
    const visibleQuizzes = safeRecentQuizzes.slice(0, 5);
    const openQuizzes = Number(s.published ?? safeRecentQuizzes.filter((quiz) => quiz.status === 'published').length);
    const draftQuizzes = Number(s.drafts ?? safeRecentQuizzes.filter((quiz) => quiz.status === 'draft').length);

    const questionAnalysis = s.questionAnalysis || {};
    const difficultyDistribution = Array.isArray(questionAnalysis.difficultyDistribution)
        ? questionAnalysis.difficultyDistribution
        : [];
    const rawCourseBreakdown = Array.isArray(questionAnalysis.courses) ? questionAnalysis.courses : [];
    const rawCategoryBreakdown = Array.isArray(questionAnalysis.categories) ? questionAnalysis.categories : [];
    const useCourseBreakdown = rawCourseBreakdown.length > 0;
    const topicBreakdown = [...(useCourseBreakdown ? rawCourseBreakdown : rawCategoryBreakdown)]
        .sort((a, b) => Number(b.totalQuestions || 0) - Number(a.totalQuestions || 0))
        .slice(0, 5);
    const hasQuestionAnalysis = difficultyDistribution.length > 0 || topicBreakdown.length > 0;
    const showQuestionAnalysis = questions > 0 || hasQuestionAnalysis;

    const difficultySeries = DIFFICULTY_META.map((meta) => {
        const source = difficultyDistribution.find((item) => item.difficulty === meta.key);
        const count = Number(source?.count || 0);
        return { ...meta, count };
    });
    const difficultyTotal = difficultySeries.reduce((sum, item) => sum + item.count, 0);
    const activeDifficultyPie = difficultySeries.filter((item) => item.count > 0);

    const statCards = [
        {
            label: 'Học phần & Lớp phụ trách',
            value: formatNumber(coursesCount),
            suffix: ' học phần',
            Icon: BookOpen,
            tone: 'blue',
            subtext: `${formatNumber(classesCount)} lớp học phần trực tiếp giảng dạy`,
        },
        {
            label: 'Đề thi & Ca thi',
            value: formatNumber(quizzes),
            suffix: ' đề thi',
            Icon: ClipboardList,
            tone: 'green',
            subtext: `${formatNumber(openQuizzes)} ca đang mở · ${formatNumber(draftQuizzes)} bản nháp`,
        },
        {
            label: 'Ngân hàng Câu hỏi CLO',
            value: formatNumber(questions),
            suffix: ' câu',
            Icon: FileSpreadsheet,
            tone: 'amber',
            subtext: `${formatNumber(approvedQuestions)} đã duyệt chuẩn · ${formatNumber(pendingQuestions)} chờ phản biện`,
        },
        {
            label: 'Điểm TB Khảo thí',
            value: formatNumber(avgScoreScale10),
            suffix: '/10',
            Icon: Target,
            tone: 'slate',
            progress: Math.max(0, Math.min(100, avgScoreRaw)),
            progressLabel: `Điểm trung bình ${formatNumber(avgScoreScale10)} trên 10`,
            subtext: attempts > 0
                ? `Từ ${formatNumber(attempts)} lượt nộp · ${formatNumber(students)} sinh viên dự thi`
                : 'Chưa phát sinh lượt nộp bài trong học kỳ',
        },
    ];

    const statusMeta = {
        published: { label: 'Đang mở', tone: 'active' },
        draft: { label: 'Bản nháp', tone: 'draft' },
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
                <div className="teacher-heading__intro">
                    <span className="teacher-heading__icon" aria-hidden="true">
                        <GraduationCap size={16} />
                    </span>
                    <div className="teacher-overview-title-block">
                        <h1 className="teacher-overview-page-title">Tổng quan Học vụ &amp; Khảo thí</h1>
                        <p>Theo dõi nhiệm vụ chuyên môn học kỳ, tiến độ ca thi các lớp phụ trách và chất lượng ngân hàng câu hỏi CLO.</p>
                    </div>
                </div>
                <nav className="teacher-overview-actions" aria-label="Thao tác nhanh">
                    <button type="button" className="teacher-overview-action teacher-overview-action--primary" onClick={() => onNavigate('questions')}>
                        <FileSpreadsheet size={16} />
                        Ngân hàng câu hỏi
                        <ArrowRight size={15} />
                    </button>
                    <button type="button" className="teacher-overview-action" onClick={() => onNavigate('question-review')}>
                        <ClipboardCheck size={15} />
                        Phản biện
                    </button>
                    <button type="button" className="teacher-overview-action" onClick={() => onNavigate('results')}>
                        <BarChart3 size={15} />
                        Báo cáo OBE
                    </button>
                </nav>
            </div>

            {/* Tầng 1: 4 Thẻ chỉ số Học vụ Học kỳ */}
            <div className="teacher-overview-stats" aria-label="Chỉ số tổng quan học kỳ">
                {statCards.map((card) => {
                    const Icon = card.Icon;
                    return (
                        <article key={card.label} className={`teacher-overview-stat teacher-overview-stat--${card.tone}`}>
                            <div className="teacher-overview-stat__content">
                                <span className="teacher-overview-stat__label">{card.label}</span>
                                <strong>
                                    {card.value}
                                    {card.suffix && <small>{card.suffix}</small>}
                                </strong>
                                <span className="teacher-overview-stat__trend teacher-overview-stat__trend--neutral">
                                    <CheckCircle2 size={12} style={{ color: '#2563eb' }} />
                                    {card.subtext}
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

            {/* Tầng 2: Không gian làm việc 2 cột cân bằng 50% | 50% */}
            <div className="teacher-overview-workspace teacher-overview-workspace--balanced">
                {/* Cột Trái (50%): Học phần & Nhiệm vụ Chuyên môn */}
                <section className="teacher-overview-panel">
                    <div className="teacher-overview-panel__head">
                        <div>
                            <h3>Học phần &amp; Nhiệm vụ chuyên môn</h3>
                        </div>
                        <button type="button" onClick={() => onNavigate('courses')}>
                            Đề cương &amp; CLO
                            <ArrowRight size={15} />
                        </button>
                    </div>

                    {assignedCourses.length > 0 ? (
                        <div className="teacher-overview-quiz-list">
                            {assignedCourses.map((course) => {
                                const roles = Array.isArray(course.roles) ? course.roles : ['instructor'];
                                const classCodes = Array.isArray(course.classCodes) ? course.classCodes : [];
                                return (
                                    <article
                                        key={course.courseId || course.courseCode}
                                        className="teacher-overview-quiz teacher-overview-course-item"
                                    >
                                        <span
                                            className="teacher-overview-quiz__type"
                                            style={{ width: 30, height: 30, background: '#eff6ff', color: '#1d4ed8' }}
                                            title="Học phần phụ trách"
                                        >
                                            <GraduationCap size={15} />
                                        </span>
                                        <div className="teacher-overview-quiz__body">
                                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                                <span
                                                    style={{
                                                        padding: '1px 7px',
                                                        borderRadius: 6,
                                                        background: '#dbeafe',
                                                        color: '#1d4ed8',
                                                        fontSize: 11,
                                                        fontWeight: 800,
                                                        fontFamily: 'monospace',
                                                    }}
                                                >
                                                    {course.courseCode}
                                                </span>
                                                <h4 style={{ margin: 0 }}>{course.courseName}</h4>
                                                <span style={{ fontSize: 11, color: '#64748b', fontWeight: 600 }}>
                                                    ({course.credits} TC)
                                                </span>
                                            </div>
                                            <p style={{ marginTop: 3, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                                                <span>{course.cloCount} CLO</span>
                                                <span>·</span>
                                                <span>{course.questionCount} câu hỏi</span>
                                                <span>·</span>
                                                <span>{course.quizCount} đề thi</span>
                                                {classCodes.length > 0 && (
                                                    <>
                                                        <span>·</span>
                                                        <span style={{ color: '#047857', fontWeight: 700 }}>
                                                            Lớp: {classCodes.join(', ')}
                                                        </span>
                                                    </>
                                                )}
                                            </p>
                                        </div>
                                        <div className="teacher-overview-course-item__roles">
                                            {roles.map((rKey) => {
                                                const rMeta = ROLE_BADGE_META[rKey] || ROLE_BADGE_META.instructor;
                                                return (
                                                    <span
                                                        key={rKey}
                                                        style={{
                                                            padding: '2px 8px',
                                                            borderRadius: 999,
                                                            fontSize: 10.5,
                                                            fontWeight: 700,
                                                            background: rMeta.bg,
                                                            color: rMeta.fg,
                                                            border: `1px solid ${rMeta.border}`,
                                                            whiteSpace: 'nowrap',
                                                        }}
                                                    >
                                                        {rMeta.label}
                                                    </span>
                                                );
                                            })}
                                        </div>
                                    </article>
                                );
                            })}
                        </div>
                    ) : (
                        <div className="teacher-overview-empty">
                            <School size={22} />
                            <strong>Chưa có học phần được phân công</strong>
                            <span>Khi Quản trị viên phân công học phần hoặc lớp giảng dạy, danh sách nhiệm vụ chuyên môn sẽ hiển thị tại đây.</span>
                        </div>
                    )}
                </section>

                {/* Cột Phải (50%): Ca thi các lớp phụ trách */}
                <section className="teacher-overview-panel">
                    <div className="teacher-overview-panel__head">
                        <div>
                            <h3>Ca thi các lớp phụ trách</h3>
                        </div>
                        <button type="button" onClick={() => onNavigate('results')}>
                            Xem báo cáo
                            <ArrowRight size={15} />
                        </button>
                    </div>

                    {visibleQuizzes.length ? (
                        <div className="teacher-overview-quiz-list">
                            {visibleQuizzes.map((quiz, index) => {
                                const meta = statusMeta[quiz.status] || { label: 'Không rõ', tone: 'closed' };
                                const quizAttempts = Number(quiz.attempts || 0);
                                const QuizIcon = quiz.quiz_type === 'practice' ? BookOpenCheck : ClipboardCheck;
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
            </div>

            {/* Tầng 3: Phân tích Ngân hàng Câu hỏi theo Độ khó & Học phần (50% | 50%) */}
            {showQuestionAnalysis && (
                <section className="teacher-overview-panel teacher-overview-panel--analysis">
                    <div className="teacher-overview-panel__head">
                        <div>
                            <h3>Phân tích Ngân hàng Câu hỏi &amp; Cấu trúc Độ khó</h3>
                        </div>
                        <button type="button" onClick={() => onNavigate('questions')}>
                            Mở ngân hàng
                            <ArrowRight size={15} />
                        </button>
                    </div>
                    {hasQuestionAnalysis ? (
                        <div className="teacher-overview-analysis-grid teacher-overview-analysis-grid--equal">
                            <div className="teacher-overview-analysis-block teacher-overview-analysis-block--donut">
                                <span className="teacher-overview-analysis-label">Tỷ trọng độ khó câu hỏi</span>
                                <div className="teacher-overview-difficulty">
                                    <div
                                        className="teacher-overview-recharts-donut"
                                        role="img"
                                        aria-label={difficultySeries.map((item) => `${item.shortLabel}: ${item.count}`).join(', ')}
                                    >
                                        <ResponsiveContainer width="100%" height={132}>
                                            <PieChart>
                                                <Pie
                                                    data={activeDifficultyPie.length > 0 ? activeDifficultyPie : [{ key: 'empty', shortLabel: 'Trống', count: 1, color: '#e2e8f0' }]}
                                                    dataKey="count"
                                                    nameKey="shortLabel"
                                                    cx="50%"
                                                    cy="50%"
                                                    innerRadius={40}
                                                    outerRadius={58}
                                                    paddingAngle={activeDifficultyPie.length > 1 ? 3 : 0}
                                                    strokeWidth={0}
                                                    isAnimationActive={true}
                                                    animationDuration={650}
                                                >
                                                    {(activeDifficultyPie.length > 0 ? activeDifficultyPie : [{ key: 'empty', color: '#e2e8f0' }]).map((entry) => (
                                                        <Cell key={entry.key} fill={entry.color} style={{ outline: 'none' }} />
                                                    ))}
                                                </Pie>
                                                {activeDifficultyPie.length > 0 && (
                                                    <Tooltip
                                                        cursor={false}
                                                        formatter={(value, name) => {
                                                            const pct = difficultyTotal ? Math.round((Number(value) / difficultyTotal) * 100) : 0;
                                                            return [`${value} câu hỏi (${pct}%)`, name];
                                                        }}
                                                        contentStyle={{
                                                            border: '1px solid #dbe3ee',
                                                            borderRadius: 10,
                                                            boxShadow: '0 10px 24px rgba(15, 23, 42, 0.1)',
                                                            fontSize: 12,
                                                        }}
                                                    />
                                                )}
                                            </PieChart>
                                        </ResponsiveContainer>
                                        <div className="teacher-overview-recharts-donut__center" aria-hidden="true">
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
                                    {useCourseBreakdown ? 'Quy mô câu hỏi theo học phần' : 'Quy mô câu hỏi theo chủ đề'}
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
                                                <strong>{formatNumber(total)} câu</strong>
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
