import { useMemo } from 'react';
import {
    AlertTriangle,
    ArrowRight,
    BarChart3,
    BookOpen,
    ChartNoAxesCombined,
    CheckCircle2,
    ClipboardCheck,
    ClipboardList,
    Clock3,
    Edit3,
    FileSpreadsheet,
    GraduationCap,
    Radio,
    School,
    ShieldAlert,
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
    { key: 'easy', label: 'Mức Dễ', shortLabel: 'Dễ', color: '#10b981' },
    { key: 'medium', label: 'Mức Trung bình', shortLabel: 'Trung bình', color: '#f59e0b' },
    { key: 'hard', label: 'Mức Khó', shortLabel: 'Khó', color: '#ef4444' },
];

const ROLE_BADGE_META = {
    instructor: { label: 'Giảng dạy', bg: '#ecfdf5', fg: '#047857', border: '#a7f3d0' },
    author: { label: 'Biên soạn', bg: '#eef2ff', fg: '#4338ca', border: '#c7d2fe' },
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
    const needsRevisionQuestions = Number(s.needsRevisionQuestions || 0);
    const rejectedQuestions = Number(s.rejectedQuestions || 0);
    const otherStatusQuestions = Math.max(
        0,
        questions - approvedQuestions - pendingQuestions - needsRevisionQuestions - rejectedQuestions
    );
    const attempts = Number(s.attempts || 0);
    const avgScore10 = Math.round((Number(s.avgScore || 0) / 10) * 10) / 10;
    const assignedCourses = useMemo(
        () => (Array.isArray(s.assignedCourses) ? s.assignedCourses : []),
        [s.assignedCourses]
    );
    const coursesCount = Number(s.coursesCount || assignedCourses.length || 0);
    const classesCount = Number(s.classesCount || 0);

    const roleFlags = useMemo(() => {
        if (s.roleFlags) return s.roleFlags;
        return {
            canAuthor: assignedCourses.some((c) => Array.isArray(c.roles) && c.roles.includes('author')) || questions > 0,
            canReview: assignedCourses.some((c) => Array.isArray(c.roles) && c.roles.includes('reviewer')),
            canTeach: classesCount > 0 || assignedCourses.some((c) => Array.isArray(c.roles) && c.roles.includes('instructor')),
        };
    }, [s.roleFlags, assignedCourses, questions, classesCount]);

    const workQueue = useMemo(() => s.workQueue || {}, [s.workQueue]);
    const safeRecentQuizzes = Array.isArray(recentQuizzes) ? recentQuizzes : [];
    const visibleQuizzes = safeRecentQuizzes.slice(0, 5);
    const openQuizzes = Number(s.published ?? safeRecentQuizzes.filter((quiz) => quiz.status === 'published').length);
    const draftQuizzes = Number(s.drafts ?? safeRecentQuizzes.filter((quiz) => quiz.status === 'draft').length);

    const questionAnalysis = s.questionAnalysis || {};
    const difficultyDistribution = Array.isArray(questionAnalysis.difficultyDistribution)
        ? questionAnalysis.difficultyDistribution
        : [];
    const rawCourseBreakdown = Array.isArray(questionAnalysis.courses) ? questionAnalysis.courses : [];
    const courseBreakdown = [...rawCourseBreakdown]
        .sort((a, b) => Number(b.totalQuestions || 0) - Number(a.totalQuestions || 0))
        .slice(0, 5);
    const hasQuestionAnalysis = difficultyDistribution.length > 0 || courseBreakdown.length > 0;
    const showQuestionAnalysis = questions > 0 || hasQuestionAnalysis;

    const difficultySeries = DIFFICULTY_META.map((meta) => {
        const source = difficultyDistribution.find((item) => item.difficulty === meta.key);
        const count = Number(source?.count || 0);
        return { ...meta, count };
    });
    const difficultyTotal = difficultySeries.reduce((sum, item) => sum + item.count, 0);
    const activeDifficultyPie = difficultySeries.filter((item) => item.count > 0);

    // Xây dựng danh sách "Việc cần làm hôm nay" cá nhân hóa theo đúng vai trò (FR-GV-01)
    const todayTasks = useMemo(() => {
        const tasks = [];
        const needsRevision = Number(workQueue.needsRevisionQuestions || 0);
        const pendingReview = Number(workQueue.pendingReviewToApprove || 0);
        const underQuotaCourses = Number(workQueue.authorCoursesUnderQuota || 0);
        const underQuotaCodes = Array.isArray(workQueue.authorUnderQuotaCodes) ? workQueue.authorUnderQuotaCodes : [];
        const missingQuota = Number(workQueue.missingQuotaQuestions || 0);
        const unreleased = Number(workQueue.unreleasedQuizzes || 0);
        const highViolQuizzes = Number(workQueue.highViolationQuizzes || 0);
        const highViolAttempts = Number(workQueue.highViolationAttempts || 0);
        const liveQuizzes = Number(workQueue.liveQuizzes ?? openQuizzes);

        if (roleFlags.canReview && pendingReview > 0) {
            tasks.push({
                key: 'review-pending',
                roleTag: 'Phản biện',
                label: 'Câu hỏi chờ thẩm định',
                count: pendingReview,
                unit: 'câu',
                detail: 'Cần rà soát CLO và phê duyệt đưa vào kho đề',
                tone: 'info',
                icon: ClipboardCheck,
                tab: 'question-review',
                cta: 'Phản biện ngay',
            });
        }

        if (roleFlags.canAuthor && needsRevision > 0) {
            tasks.push({
                key: 'author-revision',
                roleTag: 'Biên soạn',
                label: 'Câu hỏi cần chỉnh sửa',
                count: needsRevision,
                unit: 'câu',
                detail: 'Phản biện đã góp ý, cần cập nhật và gửi duyệt lại',
                tone: 'warning',
                icon: Edit3,
                tab: 'questions',
                cta: 'Sửa câu hỏi',
            });
        }

        if (roleFlags.canAuthor && underQuotaCourses > 0) {
            tasks.push({
                key: 'author-quota',
                roleTag: 'Biên soạn',
                label: 'Học phần còn thiếu định mức',
                count: missingQuota > 0 ? missingQuota : underQuotaCourses,
                unit: missingQuota > 0 ? 'câu' : 'môn',
                detail: underQuotaCodes.length > 0
                    ? `Gồm ${underQuotaCodes.join(', ')}${underQuotaCourses > underQuotaCodes.length ? '…' : ''}`
                    : `${underQuotaCourses} học phần chưa đủ câu hỏi đã duyệt`,
                tone: 'amber',
                icon: AlertTriangle,
                tab: 'questions',
                cta: 'Bổ sung kho',
            });
        }

        if (roleFlags.canTeach && highViolQuizzes > 0) {
            tasks.push({
                key: 'teach-violation',
                roleTag: 'Giảng dạy',
                label: 'Cảnh báo gian lận mức cao',
                count: highViolQuizzes,
                unit: 'ca',
                detail: `${formatNumber(highViolAttempts)} lượt thi cần rà soát biên bản`,
                tone: 'danger',
                icon: ShieldAlert,
                tab: 'results',
                params: { view: 'violations' },
                cta: 'Xem biên bản',
            });
        }

        if (roleFlags.canTeach && unreleased > 0) {
            tasks.push({
                key: 'teach-unreleased',
                roleTag: 'Giảng dạy',
                label: 'Ca thi chờ công bố điểm',
                count: unreleased,
                unit: 'ca',
                detail: 'Sinh viên đã nộp bài, chờ rà soát và trả kết quả',
                tone: 'indigo',
                icon: Clock3,
                tab: 'results',
                params: { view: 'unreleased' },
                cta: 'Kiểm tra điểm',
            });
        }

        if (roleFlags.canTeach && liveQuizzes > 0 && tasks.length < 4) {
            tasks.push({
                key: 'teach-live',
                roleTag: 'Giảng dạy',
                label: 'Ca thi đang mở',
                count: liveQuizzes,
                unit: 'ca',
                detail: 'Theo dõi tiến độ làm bài và phòng thi trực tuyến',
                tone: 'success',
                icon: Radio,
                tab: 'results',
                cta: 'Theo dõi',
            });
        }

        return tasks.slice(0, 4);
    }, [workQueue, roleFlags, openQuizzes]);

    const pendingReviewBadge = Number(workQueue.pendingReviewToApprove || 0);
    const unreleasedCount = Number(workQueue.unreleasedQuizzes || 0);

    const questionSubtextParts = [`${formatNumber(approvedQuestions)} đã duyệt`];
    if (pendingQuestions > 0 || (needsRevisionQuestions === 0 && rejectedQuestions === 0 && otherStatusQuestions === 0)) {
        questionSubtextParts.push(`${formatNumber(pendingQuestions)} chờ duyệt`);
    }
    if (needsRevisionQuestions > 0) {
        questionSubtextParts.push(`${formatNumber(needsRevisionQuestions)} cần sửa`);
    }
    if (rejectedQuestions > 0) {
        questionSubtextParts.push(`${formatNumber(rejectedQuestions)} từ chối`);
    }
    if (otherStatusQuestions > 0) {
        questionSubtextParts.push(`${formatNumber(otherStatusQuestions)} khác`);
    }

    const showQuestionBankCard = roleFlags.canAuthor || roleFlags.canReview || questions > 0;

    const statCards = [
        {
            key: 'courses',
            label: 'Học phần phụ trách',
            value: formatNumber(coursesCount),
            Icon: BookOpen,
            tone: 'blue',
            subtext: `${formatNumber(classesCount)} lớp trực tiếp giảng dạy`,
            tab: 'courses',
        },
        {
            key: 'quizzes',
            label: 'Ca thi lớp phụ trách',
            value: formatNumber(quizzes),
            Icon: ClipboardList,
            tone: 'green',
            subtext: unreleasedCount > 0
                ? `${formatNumber(openQuizzes)} đang mở · ${formatNumber(unreleasedCount)} chờ trả điểm`
                : `${formatNumber(openQuizzes)} đang mở · ${formatNumber(draftQuizzes)} bản nháp`,
            tab: 'results',
        },
        ...(showQuestionBankCard ? [{
            key: 'questions',
            label: 'Ngân hàng Câu hỏi',
            value: formatNumber(questions),
            Icon: FileSpreadsheet,
            tone: 'amber',
            subtext: questionSubtextParts.join(' · '),
            tab: 'questions',
        }] : []),
        {
            key: 'attempts',
            label: 'Lượt nộp bài',
            value: formatNumber(attempts),
            Icon: Users,
            tone: 'slate',
            subtext: attempts > 0
                ? `${formatNumber(students)} SV dự thi · TB ${avgScore10}đ`
                : 'Chưa có lượt nộp trong kỳ',
            tab: 'results',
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

    const showAuthorAction = roleFlags.canAuthor || (!roleFlags.canReview && !roleFlags.canTeach);
    const showReviewAction = roleFlags.canReview;

    return (
        <section className="teacher-overview">
            <div className="teacher-overview-header">
                <div className="teacher-heading__intro">
                    <span className="teacher-heading__icon" aria-hidden="true">
                        <GraduationCap size={16} />
                    </span>
                    <div className="teacher-overview-title-block">
                        <h1 className="teacher-overview-page-title">Tổng quan Học vụ &amp; Khảo thí</h1>
                        <p>Theo dõi việc cần làm theo đúng vai trò phân công, tiến độ ngân hàng câu hỏi CLO và các ca thi lớp phụ trách.</p>
                    </div>
                </div>
                <nav className="teacher-overview-actions" aria-label="Thao tác nhanh">
                    {showAuthorAction && (
                        <button
                            type="button"
                            className="teacher-overview-action teacher-overview-action--primary"
                            onClick={() => onNavigate('questions')}
                        >
                            <FileSpreadsheet size={15} />
                            <span>Ngân hàng đề</span>
                            <ArrowRight size={14} />
                        </button>
                    )}
                    {showReviewAction && (
                        <button
                            type="button"
                            className={`teacher-overview-action ${!showAuthorAction ? 'teacher-overview-action--primary' : ''}`}
                            onClick={() => onNavigate('question-review')}
                        >
                            <ClipboardCheck size={15} />
                            <span>Phản biện</span>
                            {pendingReviewBadge > 0 && (
                                <span className="teacher-overview-action__count">{pendingReviewBadge}</span>
                            )}
                        </button>
                    )}
                    <button
                        type="button"
                        className={`teacher-overview-action ${!showAuthorAction && !showReviewAction ? 'teacher-overview-action--primary' : ''}`}
                        onClick={() => onNavigate('results')}
                    >
                        <BarChart3 size={15} />
                        <span>Báo cáo OBE</span>
                    </button>
                </nav>
            </div>

            {/* Tầng 1: Thẻ chỉ số Học vụ Học kỳ (3 thẻ cho GV chỉ giảng dạy, 4 thẻ khi có biên soạn/phản biện) */}
            <div
                className="teacher-overview-stats"
                style={statCards.length === 3 ? { gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' } : undefined}
                aria-label="Chỉ số tổng quan học kỳ"
            >
                {statCards.map((card) => {
                    const Icon = card.Icon;
                    return (
                        <article
                            key={card.key}
                            className={`teacher-overview-stat teacher-overview-stat--${card.tone} teacher-overview-stat--clickable`}
                            onClick={() => onNavigate?.(card.tab)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    onNavigate?.(card.tab);
                                }
                            }}
                            role="button"
                            tabIndex={0}
                            title={`Mở ${card.label}`}
                        >
                            <div className="teacher-overview-stat__content">
                                <span className="teacher-overview-stat__label">{card.label}</span>
                                <strong>{card.value}</strong>
                                <span className="teacher-overview-stat__trend teacher-overview-stat__trend--neutral">
                                    {card.subtext}
                                </span>
                            </div>
                            <span className="teacher-overview-stat__icon"><Icon size={19} /></span>
                        </article>
                    );
                })}
            </div>

            {/* Tầng 1B: Việc cần làm hôm nay (FR-GV-01 — cá nhân hóa theo đúng vai trò) */}
            <section className="teacher-overview-todo" aria-label="Việc cần làm hôm nay">
                <div className="teacher-overview-todo__head">
                    <div className="teacher-overview-todo__title">
                        <h3>Việc cần làm hôm nay</h3>
                        {todayTasks.length > 0 ? (
                            <span className="teacher-overview-todo__pill teacher-overview-todo__pill--active">
                                {todayTasks.length} đầu việc ưu tiên
                            </span>
                        ) : (
                            <span className="teacher-overview-todo__pill teacher-overview-todo__pill--clear">
                                <CheckCircle2 size={12} /> Không có việc tồn đọng
                            </span>
                        )}
                    </div>
                </div>

                {todayTasks.length > 0 ? (
                    <div className="teacher-overview-todo__grid">
                        {todayTasks.map((task) => {
                            const Icon = task.icon;
                            return (
                                <button
                                    key={task.key}
                                    type="button"
                                    className={`teacher-overview-todo__card teacher-overview-todo__card--${task.tone}`}
                                    onClick={() => onNavigate?.(task.tab, task.params)}
                                >
                                    <div className="teacher-overview-todo__card-top">
                                        <span className="teacher-overview-todo__role">{task.roleTag}</span>
                                        <span className="teacher-overview-todo__count">
                                            <Icon size={13} />
                                            <strong>{formatNumber(task.count)}</strong>
                                            <small>{task.unit}</small>
                                        </span>
                                    </div>
                                    <div className="teacher-overview-todo__card-body">
                                        <strong>{task.label}</strong>
                                        <span>{task.detail}</span>
                                    </div>
                                    <span className="teacher-overview-todo__cta">
                                        {task.cta} <ArrowRight size={12} />
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                ) : (
                    <div className="teacher-overview-todo__empty">
                        <CheckCircle2 size={15} />
                        <span>
                            Mọi nhiệm vụ biên soạn, phản biện và công bố điểm các lớp bạn phụ trách hiện đều đang ổn định.
                        </span>
                    </div>
                )}
            </section>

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
                                const approved = Number(course.approvedCount ?? course.questionCount ?? 0);
                                const quotaTotal = Number(course.quotaTotal || 0);
                                const pendingCourseReview = Number(course.pendingReviewCount || 0);
                                const hasQuota = quotaTotal > 0;
                                const isQuotaMet = hasQuota && approved >= quotaTotal;

                                return (
                                    <article
                                        key={course.courseId || course.courseCode}
                                        className="teacher-overview-quiz teacher-overview-course-item"
                                    >
                                        <span
                                            className="teacher-overview-quiz__type teacher-overview-course-item__icon"
                                            title="Học phần phụ trách"
                                        >
                                            <GraduationCap size={15} />
                                        </span>
                                        <div className="teacher-overview-quiz__body">
                                            <div className="teacher-overview-course-item__title-row">
                                                <span className="teacher-overview-course-code">{course.courseCode}</span>
                                                <h4>{course.courseName}</h4>
                                                <span className="teacher-overview-course-credits">
                                                    ({course.credits} TC)
                                                </span>
                                            </div>
                                            <p className="teacher-overview-course-meta">
                                                <span>{course.cloCount} CLO</span>
                                                <span>·</span>
                                                {hasQuota ? (
                                                    <span className={isQuotaMet ? 'teacher-overview-quota--ok' : 'teacher-overview-quota--warn'}>
                                                        Kho: {formatNumber(approved)}/{formatNumber(quotaTotal)} câu
                                                    </span>
                                                ) : (
                                                    <span>{formatNumber(course.questionCount)} câu hỏi</span>
                                                )}
                                                {pendingCourseReview > 0 && (
                                                    <>
                                                        <span>·</span>
                                                        <span className="teacher-overview-quota--warn">
                                                            {pendingCourseReview} chờ duyệt
                                                        </span>
                                                    </>
                                                )}
                                                {classCodes.length > 0 && (
                                                    <>
                                                        <span>·</span>
                                                        <span className="teacher-overview-course-classes">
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
                                                        className="teacher-overview-role-pill"
                                                        style={{
                                                            background: rMeta.bg,
                                                            color: rMeta.fg,
                                                            borderColor: rMeta.border,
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
                                const highViol = Number(quiz.highViolationCount || 0);
                                const isUnreleased = quizAttempts > 0 && quiz.resultsReleased === false;
                                const courseLabel = quiz.courseCode
                                    ? `[${quiz.courseCode}] ${quiz.courseName || ''}`.trim()
                                    : (quiz.courseName || 'Chưa gắn học phần');
                                const classLabel = quiz.classCode ? ` · Lớp ${quiz.classCode}` : '';

                                return (
                                    <article
                                        key={quiz.id || `${quiz.title}-${index}`}
                                        className={`teacher-overview-quiz teacher-overview-quiz--${meta.tone}`}
                                    >
                                        <span
                                            className="teacher-overview-quiz__type teacher-overview-quiz__type--exam"
                                            title="Ca thi trắc nghiệm"
                                        >
                                            <ClipboardCheck size={14} />
                                        </span>
                                        <div className="teacher-overview-quiz__body">
                                            <h4>{quiz.title}</h4>
                                            <p>
                                                {courseLabel}{classLabel} · {formatNumber(quiz.question_count || 0)} câu · {formatNumber(quizAttempts)} lượt nộp
                                            </p>
                                            {(isUnreleased || highViol > 0) && (
                                                <div className="teacher-overview-quiz__signals">
                                                    {isUnreleased && (
                                                        <span className="teacher-overview-quiz__flag teacher-overview-quiz__flag--warn">
                                                            Chờ trả điểm
                                                        </span>
                                                    )}
                                                    {highViol > 0 && (
                                                        <span className="teacher-overview-quiz__flag teacher-overview-quiz__flag--danger">
                                                            {highViol} cảnh báo cao
                                                        </span>
                                                    )}
                                                </div>
                                            )}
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
                                                    title="Xem báo cáo & kết quả"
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
                            <strong>Chưa có ca thi nào được lên lịch</strong>
                            <span>Khi Phòng Khảo thí lên lịch ca thi cho các lớp bạn giảng dạy, danh sách ca thi sẽ xuất hiện tại đây.</span>
                        </div>
                    )}
                </section>
            </div>

            {/* Tầng 3: Phân tích Ngân hàng Câu hỏi theo Độ khó & Học phần (50% | 50%) */}
            {showQuestionAnalysis && (
                <section className="teacher-overview-panel teacher-overview-panel--analysis">
                    <div className="teacher-overview-panel__head">
                        <div>
                            <h3>Phân tích Ngân hàng Câu hỏi &amp; Cơ cấu Độ khó</h3>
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
                                <span className="teacher-overview-analysis-label">Quy mô câu hỏi theo học phần</span>
                                <div className="teacher-overview-category-list">
                                    {courseBreakdown.map((item, index) => {
                                        const total = Number(item.totalQuestions || 0);
                                        const maxTotal = Number(courseBreakdown[0]?.totalQuestions || 0);
                                        const percentage = maxTotal ? Math.max(8, Math.round((total / maxTotal) * 100)) : 0;
                                        return (
                                            <div key={item.courseId || item.label} className="teacher-overview-category-row">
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
