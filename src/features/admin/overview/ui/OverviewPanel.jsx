import { useMemo, useState } from 'react';
import {
    BarChart,
    Bar,
    CartesianGrid,
    XAxis,
    YAxis,
    Tooltip,
    ResponsiveContainer,
} from 'recharts';
import {
    Activity,
    AlertTriangle,
    ArrowRight,
    BarChart3,
    BookOpenCheck,
    Calendar,
    CheckCircle2,
    ChevronRight,
    ClipboardCheck,
    Clock3,
    GraduationCap,
    RefreshCw,
    School,
    ShieldAlert,
    Target,
    Users,
} from 'lucide-react';
import { formatNumber, formatDate } from '@/features/admin/shared/lib/format';
import { ErrorBlock, EmptyBlock } from '@/features/admin/shared/ui/blocks';
import { getActivityIcon, getActivitySubtitle, getActivityTitle } from '../lib/charts';
import './OverviewPanel.css';

function CourseBankTooltip({ active, payload }) {
    if (!active || !payload?.length) return null;
    const data = payload[0]?.payload;
    if (!data) return null;
    const approved = Number(data.approvedQuestions || 0);
    const pending = Number(data.pendingQuestions || 0);
    const revision = Number(data.revisionQuestions || 0);
    const quota = Number(data.quotaTotal || 0);
    const deficit = quota > 0 ? Math.max(0, quota - approved) : 0;

    return (
        <div className="admin-overview__custom-tooltip">
            <strong>{data.courseCode} — {data.courseName}</strong>
            <div className="admin-overview__tooltip-row">
                <span className="admin-overview__tooltip-dot" style={{ background: '#4f46e5' }} />
                <span>Đã duyệt sẵn sàng:</span>
                <b>{formatNumber(approved)} câu</b>
            </div>
            <div className="admin-overview__tooltip-row">
                <span className="admin-overview__tooltip-dot" style={{ background: '#f59e0b' }} />
                <span>Chờ phản biện:</span>
                <b>{formatNumber(pending)} câu</b>
            </div>
            {revision > 0 && (
                <div className="admin-overview__tooltip-row">
                    <span className="admin-overview__tooltip-dot" style={{ background: '#ef4444' }} />
                    <span>Cần chỉnh sửa:</span>
                    <b>{formatNumber(revision)} câu</b>
                </div>
            )}
            <div className="admin-overview__tooltip-divider" />
            {quota > 0 && (
                <div className="admin-overview__tooltip-row">
                    <span>Định mức học phần:</span>
                    <b style={{ color: deficit > 0 ? '#d97706' : '#059669' }}>
                        {formatNumber(approved)} / {formatNumber(quota)} câu
                    </b>
                </div>
            )}
            <div className="admin-overview__tooltip-row">
                <span>Đề thi đã phát hành:</span>
                <b>{formatNumber(data.publishedQuizzes)} / {formatNumber(data.totalQuizzes)} đề</b>
            </div>
        </div>
    );
}

export default function OverviewPanel({
    dashboard,
    loading,
    error,
    selectedSemesterId = 'active',
    onSemesterChange,
    onRefresh,
    onNavigateTab,
}) {
    const [chartAnimSeed, setChartAnimSeed] = useState(0);
    const stats = dashboard.stats;
    const currentSemester = dashboard.currentSemester;
    const semesters = useMemo(
        () => (Array.isArray(dashboard.semesters) ? dashboard.semesters : []),
        [dashboard.semesters]
    );
    const actionQueue = useMemo(() => dashboard.actionQueue || {}, [dashboard.actionQueue]);

    const handleRefreshClick = () => {
        setChartAnimSeed((prev) => prev + 1);
        onRefresh?.();
    };

    const courseBankDistribution = useMemo(
        () => dashboard.courseBankDistribution || [],
        [dashboard.courseBankDistribution]
    );
    const topClasses = dashboard.topClasses || [];
    const recentActivities = (dashboard.recentActivities || []).slice(0, 6);

    const attemptsDelta = Number(stats.attemptsTodayDelta || 0);

    const totalBankQuestions = useMemo(
        () => courseBankDistribution.reduce((sum, item) => sum + Number(item.totalQuestions || 0), 0),
        [courseBankDistribution]
    );
    const hasRevisionSeries = useMemo(
        () => courseBankDistribution.some((item) => Number(item.revisionQuestions || 0) > 0),
        [courseBankDistribution]
    );

    const queueItems = useMemo(() => {
        const underQuotaCount = Number(actionQueue.coursesUnderQuota || 0);
        const underQuotaCodes = Array.isArray(actionQueue.underQuotaCourseCodes)
            ? actionQueue.underQuotaCourseCodes
            : [];
        const pendingReview = Number(actionQueue.pendingReviewQuestions || 0);
        const pendingCourses = Number(actionQueue.pendingReviewCoursesCount || 0);
        const revisionQuestions = Number(actionQueue.revisionQuestions || 0);
        const unreleased = Number(actionQueue.unreleasedQuizzes || 0);
        const highViolationQuizzes = Number(actionQueue.highViolationQuizzes || 0);
        const highViolationAttempts = Number(actionQueue.highViolationAttempts || 0);

        return [
            {
                key: 'quota',
                label: 'Học phần chưa đủ kho câu hỏi',
                count: underQuotaCount,
                unit: 'môn',
                detail: underQuotaCount > 0
                    ? (underQuotaCodes.length > 0 ? `Gồm: ${underQuotaCodes.join(', ')}${underQuotaCount > underQuotaCodes.length ? '…' : ''}` : 'Cần bổ sung câu hỏi đã duyệt')
                    : 'Các học phần đều đã có câu hỏi đạt chuẩn',
                tone: underQuotaCount > 0 ? 'warning' : 'ok',
                icon: AlertTriangle,
                tabKey: 'courses',
                cta: 'Kiểm tra',
            },
            {
                key: 'review',
                label: 'Câu hỏi chờ phản biện',
                count: pendingReview,
                unit: 'câu',
                detail: pendingReview > 0
                    ? `${pendingCourses} học phần${revisionQuestions > 0 ? ` · ${revisionQuestions} câu cần sửa` : ''}`
                    : (revisionQuestions > 0 ? `${revisionQuestions} câu đang chờ GV chỉnh sửa` : 'Không có câu hỏi tồn đọng'),
                tone: pendingReview > 0 ? 'info' : 'ok',
                icon: ClipboardCheck,
                tabKey: 'assignments',
                cta: 'Điều phối',
            },
            {
                key: 'unreleased',
                label: 'Ca thi chờ công bố điểm',
                count: unreleased,
                unit: 'ca',
                detail: unreleased > 0
                    ? 'Đã có sinh viên nộp bài, chờ công bố điểm'
                    : 'Mọi ca thi có bài nộp đã được công bố',
                tone: unreleased > 0 ? 'indigo' : 'ok',
                icon: Clock3,
                tabKey: 'results',
                tabParams: { view: 'unreleased' },
                cta: 'Công bố điểm',
            },
            {
                key: 'violations',
                label: 'Cảnh báo gian lận mức cao',
                count: highViolationQuizzes,
                unit: 'ca',
                detail: highViolationQuizzes > 0
                    ? `${formatNumber(highViolationAttempts)} lượt thi cần rà soát biên bản`
                    : 'Chưa ghi nhận vi phạm nghiêm trọng',
                tone: highViolationQuizzes > 0 ? 'danger' : 'ok',
                icon: ShieldAlert,
                tabKey: 'results',
                tabParams: { view: 'violations' },
                cta: 'Rà soát',
            },
        ];
    }, [actionQueue]);

    const totalActionNeeded = useMemo(
        () => queueItems.reduce((sum, item) => sum + (item.count > 0 ? 1 : 0), 0),
        [queueItems]
    );
    const classesWithoutTeacher = Number(actionQueue.classesWithoutTeacher || 0);

    if (error) return <ErrorBlock message={error} onRetry={onRefresh} />;

    const statCards = [
        {
            key: 'courses',
            label: 'Học phần & Chuẩn CLO',
            value: stats.totalCourses,
            icon: GraduationCap,
            tone: 'tone-indigo',
            detail: `${stats.activeCourses || 0} đang mở · ${stats.obeAlignmentRate || 0}% có CLO`,
            progress: stats.obeAlignmentRate || 0,
            tabKey: 'courses',
        },
        {
            key: 'classes',
            label: 'Lớp học phần',
            value: stats.totalClasses,
            icon: School,
            tone: 'tone-emerald',
            detail: `${formatNumber(stats.totalEnrollments)} SV · ${stats.classesWithTeacherRate || 0}% có GV`,
            progress: stats.classesWithTeacherRate || 0,
            tabKey: 'classes',
        },
        {
            key: 'quizzes',
            label: 'Đề thi & Ca thi',
            value: stats.totalQuizzes,
            icon: BookOpenCheck,
            tone: 'tone-amber',
            detail: `${stats.publishedQuizzes || 0} đang mở · ${formatNumber(stats.activeQuestions)} câu hỏi`,
            progress: stats.totalQuizzes > 0 ? Math.round(((stats.publishedQuizzes || 0) / stats.totalQuizzes) * 100) : 0,
            tabKey: 'quizzes',
        },
        {
            key: 'attempts',
            label: 'Lượt nộp bài thi',
            value: stats.submittedAttempts,
            icon: Target,
            tone: 'tone-violet',
            detail: attemptsDelta === 0
                ? (stats.attemptsToday > 0
                    ? `${formatNumber(stats.attemptsToday)} lượt hôm nay · TB ${Number(stats.avgScore || 0).toFixed(2)}/10`
                    : (stats.submittedAttempts > 0 ? `Điểm TB kỳ: ${Number(stats.avgScore || 0).toFixed(2)}/10` : 'Chưa có lượt nộp bài'))
                : `${attemptsDelta > 0 ? '+' : ''}${formatNumber(attemptsDelta)} so với hôm qua · TB ${Number(stats.avgScore || 0).toFixed(2)}/10`,
            progress: null,
            tabKey: 'results',
        },
    ];

    const semesterDateRange = currentSemester?.start_date && currentSemester?.end_date
        ? `${new Date(currentSemester.start_date).toLocaleDateString('vi-VN')} – ${new Date(currentSemester.end_date).toLocaleDateString('vi-VN')}`
        : '';

    return (
        <section className="admin-section admin-overview admin-overview--academic">
            {/* Header: Thanh tiêu đề gọn, rõ mục tiêu điều hành */}
            <header className="admin-overview__toolbar">
                <div className="admin-overview__intro">
                    <span className="admin-overview__intro-icon" aria-hidden="true">
                        <GraduationCap size={16} />
                    </span>
                    <div className="admin-overview__intro-text">
                        <h2>Tổng quan đào tạo &amp; khảo thí</h2>
                        <p>Điều hành học kỳ hiện tại, theo dõi tiến độ ngân hàng câu hỏi CLO và các đầu việc khảo thí cần xử lý</p>
                    </div>
                </div>

                <div className="admin-overview__context-actions">
                    <div
                        className="admin-overview__semester-chip"
                        title={
                            currentSemester
                                ? `Học kỳ đang chọn${semesterDateRange ? ` (${semesterDateRange})` : ''}`
                                : 'Đang xem dữ liệu tất cả học kỳ'
                        }
                    >
                        <Calendar size={14} />
                        {semesters.length > 0 && onSemesterChange ? (
                            <label className="admin-overview__semester-select-wrap">
                                <span>Học kỳ:</span>
                                <select
                                    className="admin-overview__semester-select"
                                    value={
                                        selectedSemesterId === 'all'
                                            ? 'all'
                                            : (currentSemester ? String(currentSemester.id) : String(selectedSemesterId))
                                    }
                                    onChange={(e) => onSemesterChange(e.target.value)}
                                    aria-label="Chọn học kỳ thống kê tổng quan"
                                >
                                    {semesters.map((sem) => (
                                        <option key={sem.id} value={String(sem.id)}>
                                            {sem.name}{sem.is_active ? ' (Hiện tại)' : ''}
                                        </option>
                                    ))}
                                    <option value="all">Tất cả học kỳ</option>
                                </select>
                            </label>
                        ) : (
                            <span className="admin-overview__semester-text">
                                Học kỳ: <strong>{currentSemester ? currentSemester.name : 'Chưa kích hoạt'}</strong>
                                {semesterDateRange && (
                                    <small className="admin-overview__semester-dates">({semesterDateRange})</small>
                                )}
                            </span>
                        )}
                        {currentSemester && Boolean(currentSemester.is_active) && (
                            <span
                                className="admin-overview__live-indicator"
                                aria-label="Đang diễn ra"
                                title="Đang diễn ra theo khung thời gian học kỳ"
                            >
                                <span className="admin-overview__live-dot" />
                            </span>
                        )}
                    </div>

                    <button
                        type="button"
                        className="admin-overview__refresh-btn"
                        onClick={handleRefreshClick}
                        disabled={loading}
                        title="Cập nhật lại số liệu"
                    >
                        <RefreshCw size={13} className={loading ? 'teacher-spin' : ''} />
                        <span>Làm mới</span>
                    </button>
                </div>
            </header>

            {/* Tầng 1: 4 Thẻ Chỉ số Cốt lõi (2 cột trên mobile, 4 cột trên desktop) */}
            <div className="admin-overview__metrics">
                {statCards.map((card) => {
                    const Icon = card.icon;
                    return (
                        <article
                            className={`admin-overview__metric admin-overview__metric--${card.tone}`}
                            key={card.key}
                            onClick={() => onNavigateTab && card.tabKey && onNavigateTab(card.tabKey)}
                            onKeyDown={(e) => {
                                if ((e.key === 'Enter' || e.key === ' ') && onNavigateTab && card.tabKey) {
                                    e.preventDefault();
                                    onNavigateTab(card.tabKey);
                                }
                            }}
                            role={onNavigateTab ? 'button' : undefined}
                            tabIndex={onNavigateTab ? 0 : undefined}
                            title={onNavigateTab ? `Nhấp để mở ${card.label}` : undefined}
                        >
                            <div className="admin-overview__metric-main">
                                <div className="admin-overview__metric-copy">
                                    <span className="admin-overview__metric-label">{card.label}</span>
                                    <strong className="admin-overview__metric-value">
                                        {formatNumber(card.value)}
                                    </strong>
                                </div>
                                <div className="admin-overview__metric-icon">
                                    <Icon size={17} />
                                </div>
                            </div>

                            {card.progress != null && (
                                <div className="admin-overview__metric-track">
                                    <div
                                        className="admin-overview__metric-bar"
                                        style={{ width: `${Math.min(100, Math.max(4, card.progress))}%` }}
                                    />
                                </div>
                            )}

                            <div className="admin-overview__metric-footer">
                                <p>{card.detail}</p>
                                {onNavigateTab && <ChevronRight size={13} className="admin-overview__metric-arrow" />}
                            </div>
                        </article>
                    );
                })}
            </div>

            {/* Tầng 2: Hàng đợi cần xử lý ngay (Operational Action Queue) */}
            <section className="admin-overview__queue-panel" aria-label="Hàng đợi cần xử lý ngay">
                <div className="admin-overview__queue-head">
                    <div className="admin-overview__queue-title">
                        {totalActionNeeded > 0 ? (
                            <span className="admin-overview__queue-badge admin-overview__queue-badge--warn">
                                {totalActionNeeded} đầu việc cần lưu ý
                            </span>
                        ) : (
                            <span className="admin-overview__queue-badge admin-overview__queue-badge--ok">
                                <CheckCircle2 size={12} /> Vận hành ổn định
                            </span>
                        )}
                        <h3>Hàng đợi điều hành khảo thí</h3>
                    </div>

                    {classesWithoutTeacher > 0 && onNavigateTab && (
                        <button
                            type="button"
                            className="admin-overview__queue-pill-alert"
                            onClick={() => onNavigateTab('classes')}
                        >
                            <AlertTriangle size={12} />
                            <span>{classesWithoutTeacher} lớp chưa phân công GV</span>
                            <ChevronRight size={12} />
                        </button>
                    )}
                </div>

                {totalActionNeeded === 0 && classesWithoutTeacher === 0 ? (
                    <div className="admin-overview__queue-all-clear">
                        <CheckCircle2 size={16} />
                        <span>
                            Không có đầu việc khảo thí tồn đọng: kho câu hỏi các học phần đã sẵn sàng, không có ca thi chờ trả điểm hoặc cảnh báo gian lận mức cao.
                        </span>
                    </div>
                ) : (
                    <div className="admin-overview__queue-grid">
                        {queueItems.map((item) => {
                            const Icon = item.icon;
                            const isActive = item.count > 0;
                            return (
                                <button
                                    key={item.key}
                                    type="button"
                                    className={`admin-overview__queue-card admin-overview__queue-card--${item.tone}`}
                                    onClick={() => onNavigateTab && item.tabKey && onNavigateTab(item.tabKey, isActive ? item.tabParams : undefined)}
                                >
                                    <div className="admin-overview__queue-card-top">
                                        <span className="admin-overview__queue-card-icon" aria-hidden="true">
                                            <Icon size={15} />
                                        </span>
                                        <span className="admin-overview__queue-card-count">
                                            <strong>{formatNumber(item.count)}</strong>
                                            <small>{item.unit}</small>
                                        </span>
                                    </div>
                                    <div className="admin-overview__queue-card-body">
                                        <strong>{item.label}</strong>
                                        <span>{item.detail}</span>
                                    </div>
                                    <div className="admin-overview__queue-card-foot">
                                        <span>{isActive ? item.cta : 'Ổn định'}</span>
                                        <ArrowRight size={12} />
                                    </div>
                                </button>
                            );
                        })}
                    </div>
                )}
            </section>

            {/* Tầng 3: Tiến độ Ngân hàng Câu hỏi theo Học phần & Lớp học phần đang vận hành */}
            <div className="admin-grid admin-overview__chart-grid">
                {/* Biểu đồ 1: Chỉ dùng 1 trục Y (số câu hỏi) — xếp chồng Đã duyệt / Chờ phản biện / Cần sửa */}
                <section className="admin-panel admin-overview__panel">
                    <div className="admin-panel__head">
                        <div className="admin-overview__panel-heading">
                            <h3><BarChart3 size={15} />Tiến độ Ngân hàng Câu hỏi theo Học phần</h3>
                        </div>
                        <span className="admin-overview__panel-value">
                            {formatNumber(totalBankQuestions || stats.activeQuestions)} câu · {formatNumber(stats.totalQuizzes)} đề
                        </span>
                    </div>
                    <div className="admin-panel__body admin-overview__chart-body">
                        {courseBankDistribution.length > 0 ? (
                            <>
                                <div
                                    className="admin-chart-frame admin-overview__chart-frame"
                                    key={`bank-${chartAnimSeed}`}
                                    aria-label="Biểu đồ tiến độ ngân hàng câu hỏi theo học phần"
                                >
                                    <ResponsiveContainer width="100%" height="100%" minHeight={235}>
                                        <BarChart
                                            data={courseBankDistribution}
                                            margin={{ top: 14, right: 12, left: -18, bottom: 4 }}
                                            barCategoryGap="24%"
                                        >
                                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                            <XAxis
                                                dataKey="courseCode"
                                                axisLine={false}
                                                tickLine={false}
                                                tick={{ fontSize: 11, fill: '#334155', fontWeight: 600 }}
                                                interval={0}
                                                dy={6}
                                            />
                                            <YAxis
                                                axisLine={false}
                                                tickLine={false}
                                                tick={{ fontSize: 11, fill: '#94a3b8' }}
                                                allowDecimals={false}
                                                domain={[0, (dataMax) => Math.max(4, Math.ceil(dataMax * 1.15))]}
                                            />
                                            <Tooltip
                                                cursor={false}
                                                content={<CourseBankTooltip />}
                                            />
                                            <Bar
                                                dataKey="approvedQuestions"
                                                stackId="bank"
                                                name="Đã duyệt"
                                                fill="#4f46e5"
                                                radius={hasRevisionSeries ? [0, 0, 0, 0] : [4, 4, 0, 0]}
                                                maxBarSize={42}
                                                isAnimationActive={true}
                                                animationDuration={650}
                                            />
                                            <Bar
                                                dataKey="pendingQuestions"
                                                stackId="bank"
                                                name="Chờ phản biện"
                                                fill="#f59e0b"
                                                radius={hasRevisionSeries ? [0, 0, 0, 0] : [4, 4, 0, 0]}
                                                maxBarSize={42}
                                                isAnimationActive={true}
                                                animationDuration={720}
                                            />
                                            {hasRevisionSeries && (
                                                <Bar
                                                    dataKey="revisionQuestions"
                                                    stackId="bank"
                                                    name="Cần chỉnh sửa"
                                                    fill="#ef4444"
                                                    radius={[4, 4, 0, 0]}
                                                    maxBarSize={42}
                                                    isAnimationActive={true}
                                                    animationDuration={780}
                                                />
                                            )}
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                                <div className="admin-overview__chart-legend">
                                    <span><i style={{ background: '#4f46e5' }} />Đã duyệt sẵn sàng</span>
                                    <span><i style={{ background: '#f59e0b' }} />Chờ phản biện</span>
                                    {hasRevisionSeries && (
                                        <span><i style={{ background: '#ef4444' }} />Cần chỉnh sửa</span>
                                    )}
                                </div>
                            </>
                        ) : (
                            <EmptyBlock
                                icon={BarChart3}
                                title="Chưa có dữ liệu học phần"
                                description="Khởi tạo học phần và ngân hàng câu hỏi để theo dõi quy mô đề thi từng môn."
                            />
                        )}
                    </div>
                </section>

                {/* Cột 2: Lớp học phần đang vận hành */}
                <section className="admin-panel admin-overview__panel">
                    <div className="admin-panel__head">
                        <div className="admin-overview__panel-heading">
                            <h3><School size={15} />Lớp học phần đang vận hành</h3>
                        </div>
                        {onNavigateTab && (
                            <button
                                type="button"
                                className="admin-overview__view-all-btn"
                                onClick={() => onNavigateTab('classes')}
                            >
                                Xem tất cả
                                <ArrowRight size={12} />
                            </button>
                        )}
                    </div>
                    <div className="admin-panel__body">
                        {topClasses.length > 0 ? (
                            <div className="admin-overview__classes-list">
                                {topClasses.map((cls) => (
                                    <div className="admin-overview__class-card" key={cls.id}>
                                        <div className="admin-overview__class-main">
                                            <div className="admin-overview__class-badges">
                                                <span className="admin-overview__class-code">{cls.classCode}</span>
                                                <span className="admin-overview__course-tag">{cls.courseCode}</span>
                                            </div>
                                            <h4 className="admin-overview__class-title">{cls.className || cls.courseName}</h4>
                                            <span className="admin-overview__class-teacher">
                                                <Users size={12} />
                                                {cls.teacherName}
                                                {(Number(cls.quizCount || 0) > 0 || Number(cls.attemptCount || 0) > 0) && (
                                                    <> · {formatNumber(cls.quizCount || 0)} bài thi · {formatNumber(cls.attemptCount || 0)} lượt nộp</>
                                                )}
                                            </span>
                                        </div>
                                        <div className="admin-overview__class-students">
                                            <span className="admin-overview__students-count">
                                                {formatNumber(cls.studentCount)}
                                            </span>
                                            <small>sinh viên</small>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <EmptyBlock
                                icon={School}
                                title="Chưa có lớp học phần"
                                description="Hãy tạo học kỳ và phân lớp học phần để bắt đầu kỳ học mới."
                            />
                        )}
                    </div>
                </section>
            </div>

            {/* Tầng 4: Nhật ký vận hành gần đây (6 sự kiện mới nhất) */}
            <div className="admin-grid admin-overview__lower-grid" style={{ gridTemplateColumns: '1fr' }}>
                <section className="admin-panel admin-overview__panel">
                    <div className="admin-panel__head">
                        <div className="admin-overview__panel-heading">
                            <h3><Activity size={15} />Nhật ký vận hành gần đây</h3>
                        </div>
                        {onNavigateTab && (
                            <button
                                type="button"
                                className="admin-overview__view-all-btn"
                                onClick={() => onNavigateTab('audit')}
                            >
                                Xem tất cả
                                <ArrowRight size={12} />
                            </button>
                        )}
                    </div>
                    <div className="admin-panel__body">
                        {recentActivities.length > 0 ? (
                            <div className="admin-list admin-overview__activity-stream">
                                {recentActivities.map((activity, index) => {
                                    const Icon = getActivityIcon(activity.action);
                                    return (
                                        <div className="admin-activity" key={`${activity.action}-${activity.targetId}-${index}`}>
                                            <div className="admin-activity__icon">
                                                <Icon size={15} />
                                            </div>
                                            <div className="admin-activity__details">
                                                <strong>{getActivityTitle(activity)}</strong>
                                                <span>{getActivitySubtitle(activity)} · {formatDate(activity.createdAt)}</span>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        ) : (
                            <EmptyBlock
                                icon={Activity}
                                title="Chưa có nhật ký hoạt động"
                                description="Các sự kiện tạo bài thi, nộp bài và quản lý đào tạo sẽ xuất hiện tại đây."
                            />
                        )}
                    </div>
                </section>
            </div>
        </section>
    );
}
