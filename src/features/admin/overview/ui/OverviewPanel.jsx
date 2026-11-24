import { useMemo, useState } from 'react';
import {
    BarChart,
    Bar,
    Cell,
    CartesianGrid,
    XAxis,
    YAxis,
    Tooltip,
    ResponsiveContainer,
} from 'recharts';
import {
    Activity,
    ArrowRight,
    Award,
    BarChart3,
    BookOpenCheck,
    Calendar,
    ChevronRight,
    GraduationCap,
    RefreshCw,
    School,
    Target,
    Users,
} from 'lucide-react';
import { formatNumber, formatDate } from '@/features/admin/shared/lib/format';
import { ErrorBlock, EmptyBlock } from '@/features/admin/shared/ui/blocks';
import { getActivityIcon, getActivityTitle } from '../lib/charts';
import './OverviewPanel.css';

const DEFAULT_SCORE_BANDS = [
    { band: 'F', label: 'F (< 4.0)', gradeName: 'Chưa đạt (F)', rangeText: '0.0 – 3.9 đ', color: '#ef4444', count: 0, percent: 0 },
    { band: 'D', label: 'D / D+', gradeName: 'Trung bình yếu (D, D+)', rangeText: '4.0 – 5.4 đ', color: '#f59e0b', count: 0, percent: 0 },
    { band: 'C', label: 'C / C+', gradeName: 'Trung bình (C, C+)', rangeText: '5.5 – 6.9 đ', color: '#8b5cf6', count: 0, percent: 0 },
    { band: 'B', label: 'B / B+', gradeName: 'Khá (B, B+)', rangeText: '7.0 – 8.4 đ', color: '#3b82f6', count: 0, percent: 0 },
    { band: 'A', label: 'A / A+', gradeName: 'Giỏi & Xuất sắc (A, A+)', rangeText: '8.5 – 10 đ', color: '#10b981', count: 0, percent: 0 },
];

function CourseBankTooltip({ active, payload }) {
    if (!active || !payload?.length) return null;
    const data = payload[0]?.payload;
    if (!data) return null;
    return (
        <div className="admin-overview__custom-tooltip">
            <strong>{data.courseCode} — {data.courseName}</strong>
            <div className="admin-overview__tooltip-row">
                <span className="admin-overview__tooltip-dot" style={{ background: '#4f46e5' }} />
                <span>Câu hỏi đã duyệt (Approved):</span>
                <b>{formatNumber(data.approvedQuestions)} câu</b>
            </div>
            <div className="admin-overview__tooltip-row">
                <span className="admin-overview__tooltip-dot" style={{ background: '#f59e0b' }} />
                <span>Câu hỏi chờ phản biện / nháp:</span>
                <b>{formatNumber(data.pendingQuestions)} câu</b>
            </div>
            <div className="admin-overview__tooltip-row">
                <span className="admin-overview__tooltip-dot" style={{ background: '#10b981' }} />
                <span>Đề thi đã phát hành:</span>
                <b>{formatNumber(data.publishedQuizzes)} / {formatNumber(data.totalQuizzes)} đề</b>
            </div>
        </div>
    );
}

function ScoreDistributionTooltip({ active, payload }) {
    if (!active || !payload?.length) return null;
    const data = payload[0]?.payload;
    if (!data) return null;
    return (
        <div className="admin-overview__custom-tooltip">
            <strong>{data.gradeName}</strong>
            <div className="admin-overview__tooltip-row">
                <span className="admin-overview__tooltip-dot" style={{ background: data.color }} />
                <span>Thang điểm hệ 10:</span>
                <b>{data.rangeText}</b>
            </div>
            <div className="admin-overview__tooltip-row">
                <span>Số lượt bài đạt mức này:</span>
                <b>{formatNumber(data.count)} lượt ({data.percent || 0}%)</b>
            </div>
        </div>
    );
}

export default function OverviewPanel({
    dashboard,
    loading,
    error,
    onRefresh,
    onNavigateTab,
}) {
    const [chartAnimSeed, setChartAnimSeed] = useState(0);
    const stats = dashboard.stats;
    const currentSemester = dashboard.currentSemester;

    const handleRefreshClick = () => {
        setChartAnimSeed((prev) => prev + 1);
        onRefresh?.();
    };
    const courseBankDistribution = useMemo(
        () => dashboard.courseBankDistribution || [],
        [dashboard.courseBankDistribution]
    );
    const scoreDistribution = useMemo(
        () => (dashboard.scoreDistribution?.length ? dashboard.scoreDistribution : DEFAULT_SCORE_BANDS),
        [dashboard.scoreDistribution]
    );
    const topClasses = dashboard.topClasses || [];
    const recentActivities = dashboard.recentActivities || [];

    const attemptsDelta = Number(stats.attemptsTodayDelta || 0);

    const totalBankQuestions = useMemo(
        () => courseBankDistribution.reduce((sum, item) => sum + Number(item.totalQuestions || 0), 0),
        [courseBankDistribution]
    );

    const totalScoredAttempts = useMemo(
        () => scoreDistribution.reduce((sum, item) => sum + Number(item.count || 0), 0),
        [scoreDistribution]
    );

    if (error) return <ErrorBlock message={error} onRetry={onRefresh} />;

    const statCards = [
        {
            key: 'courses',
            label: 'Học phần & Chuẩn CLO',
            value: stats.totalCourses,
            unit: 'môn',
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
            unit: 'lớp',
            icon: School,
            tone: 'tone-emerald',
            detail: `${formatNumber(stats.totalEnrollments)} SV ghi danh · ${stats.classesWithTeacherRate || 0}% có GV`,
            progress: stats.classesWithTeacherRate || 0,
            tabKey: 'classes',
        },
        {
            key: 'quizzes',
            label: 'Đề thi học thuật',
            value: stats.totalQuizzes,
            unit: 'đề',
            icon: BookOpenCheck,
            tone: 'tone-amber',
            detail: `${stats.publishedQuizzes || 0} đang mở thi · ${formatNumber(stats.activeQuestions)} câu hỏi`,
            progress: stats.totalQuizzes > 0 ? Math.round(((stats.publishedQuizzes || 0) / stats.totalQuizzes) * 100) : 0,
            tabKey: 'quizzes',
        },
        {
            key: 'attempts',
            label: 'Lượt nộp bài thi',
            value: stats.submittedAttempts,
            unit: 'lượt',
            icon: Target,
            tone: 'tone-violet',
            detail: stats.avgScore > 0
                ? `Điểm TB: ${stats.avgScore}/10 · Hôm nay: ${attemptsDelta >= 0 ? '+' : ''}${formatNumber(attemptsDelta)}`
                : (attemptsDelta === 0 ? 'Chưa có lượt thi hôm nay' : `${attemptsDelta > 0 ? '+' : ''}${formatNumber(attemptsDelta)} hôm nay`),
            progress: stats.avgScore ? Math.min(100, Math.round(stats.avgScore * 10)) : 0,
            tabKey: 'results',
        },
    ];

    return (
        <section className="admin-section admin-overview admin-overview--academic">
            {/* Header: Thanh tiêu đề thanh lịch, thuần giáo dục */}
            <header className="admin-overview__toolbar">
                <div className="admin-overview__intro">
                    <span className="admin-overview__intro-icon" aria-hidden="true">
                        <GraduationCap size={16} />
                    </span>
                    <div>
                        <h2>Tổng quan đào tạo & khảo thí</h2>
                        <p>Theo dõi học kỳ hiện tại, quy mô ngân hàng câu hỏi học phần và phổ điểm tín chỉ toàn trường</p>
                    </div>
                </div>

                <div className="admin-overview__context-actions">
                    <div className="admin-overview__semester-chip" title={currentSemester ? 'Học kỳ đang được kích hoạt vận hành (Live)' : 'Chưa kích hoạt học kỳ'}>
                        <Calendar size={14} />
                        <span>Học kỳ: <strong>{currentSemester ? currentSemester.name : 'Chưa kích hoạt'}</strong></span>
                        {currentSemester && (
                            <span className="admin-overview__live-indicator" aria-label="Đang diễn ra (Live)" title="Đang diễn ra (Live)">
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

            {/* Bộ 4 Thẻ Chỉ số Cốt lõi (Vital KPIs) */}
            <div className="admin-overview__metrics">
                {statCards.map((card) => {
                    const Icon = card.icon;
                    return (
                        <article
                            className={`admin-overview__metric admin-overview__metric--${card.tone}`}
                            key={card.key}
                            onClick={() => onNavigateTab && card.tabKey && onNavigateTab(card.tabKey)}
                            role={onNavigateTab ? 'button' : undefined}
                            tabIndex={onNavigateTab ? 0 : undefined}
                            title={onNavigateTab ? `Nhấp để mở ${card.label}` : undefined}
                        >
                            <div className="admin-overview__metric-main">
                                <div>
                                    <span className="admin-overview__metric-label">{card.label}</span>
                                    <strong className="admin-overview__metric-value">
                                        {formatNumber(card.value)}
                                        <small className="admin-overview__metric-unit">{card.unit}</small>
                                    </strong>
                                </div>
                                <div className="admin-overview__metric-icon">
                                    <Icon size={18} />
                                </div>
                            </div>

                            <div className="admin-overview__metric-track">
                                <div
                                    className="admin-overview__metric-bar"
                                    style={{ width: `${Math.min(100, Math.max(4, card.progress))}%` }}
                                />
                            </div>

                            <div className="admin-overview__metric-footer">
                                <p>{card.detail}</p>
                                {onNavigateTab && <ChevronRight size={13} className="admin-overview__metric-arrow" />}
                            </div>
                        </article>
                    );
                })}
            </div>

            {/* Hai Biểu đồ Trọng tâm: Quy mô Ngân hàng Câu hỏi & Phổ điểm Tín chỉ Đại học */}
            <div className="admin-grid admin-overview__chart-grid">
                {/* Biểu đồ 1: Quy mô Ngân hàng Câu hỏi & Đề thi theo Học phần */}
                <section className="admin-panel admin-overview__panel">
                    <div className="admin-panel__head">
                        <div className="admin-overview__panel-heading">
                            <h3><BarChart3 size={15} />Quy mô Ngân hàng Câu hỏi &amp; Đề thi theo Học phần</h3>
                        </div>
                        <span className="admin-overview__panel-value">
                            {formatNumber(totalBankQuestions || stats.activeQuestions)} câu hỏi · {formatNumber(stats.totalQuizzes)} đề
                        </span>
                    </div>
                    <div className="admin-panel__body admin-overview__chart-body">
                        {courseBankDistribution.length > 0 ? (
                            <>
                                <div className="admin-chart-frame admin-overview__chart-frame" key={`bank-${chartAnimSeed}`} aria-label="Biểu đồ quy mô ngân hàng câu hỏi và đề thi theo học phần">
                                    <ResponsiveContainer width="100%" height={185}>
                                        <BarChart
                                            data={courseBankDistribution}
                                            margin={{ top: 12, right: 12, left: -22, bottom: 2 }}
                                            barGap={4}
                                        >
                                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                            <XAxis
                                                dataKey="courseCode"
                                                axisLine={false}
                                                tickLine={false}
                                                tick={{ fontSize: 11, fill: '#475569', fontWeight: 600 }}
                                                dy={6}
                                            />
                                            <YAxis
                                                axisLine={false}
                                                tickLine={false}
                                                tick={{ fontSize: 11, fill: '#94a3b8' }}
                                                allowDecimals={false}
                                                domain={[0, (dataMax) => Math.max(4, Math.ceil(dataMax * 1.18))]}
                                            />
                                            <Tooltip
                                                cursor={false}
                                                content={<CourseBankTooltip />}
                                            />
                                            <Bar
                                                dataKey="approvedQuestions"
                                                name="Câu hỏi đã duyệt"
                                                fill="#4f46e5"
                                                radius={[5, 5, 0, 0]}
                                                maxBarSize={26}
                                                isAnimationActive={true}
                                                animationDuration={680}
                                                animationEasing="ease-out"
                                            />
                                            <Bar
                                                dataKey="pendingQuestions"
                                                name="Chờ phản biện"
                                                fill="#f59e0b"
                                                radius={[5, 5, 0, 0]}
                                                maxBarSize={26}
                                                isAnimationActive={true}
                                                animationDuration={760}
                                                animationEasing="ease-out"
                                            />
                                            <Bar
                                                dataKey="publishedQuizzes"
                                                name="Đề thi mở"
                                                fill="#10b981"
                                                radius={[5, 5, 0, 0]}
                                                maxBarSize={26}
                                                isAnimationActive={true}
                                                animationDuration={840}
                                                animationEasing="ease-out"
                                            />
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                                <div className="admin-overview__chart-legend">
                                    <span><i style={{ background: '#4f46e5' }} />Câu hỏi đã duyệt</span>
                                    <span><i style={{ background: '#f59e0b' }} />Chờ phản biện</span>
                                    <span><i style={{ background: '#10b981' }} />Đề thi đã phát hành</span>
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

                {/* Biểu đồ 2: Phổ điểm Khảo thí theo Thang Tín chỉ Đại học */}
                <section className="admin-panel admin-overview__panel">
                    <div className="admin-panel__head">
                        <div className="admin-overview__panel-heading">
                            <h3><Award size={15} />Phổ điểm Khảo thí (Thang Tín chỉ Đại học)</h3>
                        </div>
                        <span className="admin-overview__panel-value">
                            {formatNumber(totalScoredAttempts)} lượt chấm · TB {stats.avgScore || 0}/10
                        </span>
                    </div>
                    <div className="admin-panel__body admin-overview__chart-body">
                        <div className="admin-chart-frame admin-overview__chart-frame" key={`score-${chartAnimSeed}`} aria-label="Biểu đồ phổ điểm khảo thí theo thang tín chỉ đại học">
                            <ResponsiveContainer width="100%" height={185}>
                                <BarChart
                                    data={scoreDistribution}
                                    margin={{ top: 14, right: 12, left: -22, bottom: 2 }}
                                >
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                    <XAxis
                                        dataKey="label"
                                        axisLine={false}
                                        tickLine={false}
                                        tick={{ fontSize: 11, fill: '#475569', fontWeight: 600 }}
                                        dy={6}
                                    />
                                    <YAxis
                                        axisLine={false}
                                        tickLine={false}
                                        tick={{ fontSize: 11, fill: '#94a3b8' }}
                                        allowDecimals={false}
                                        domain={[0, (dataMax) => Math.max(4, Math.ceil(dataMax * 1.2))]}
                                    />
                                    <Tooltip
                                        cursor={false}
                                        content={<ScoreDistributionTooltip />}
                                    />
                                    <Bar
                                        dataKey="count"
                                        name="Số lượt bài"
                                        radius={[6, 6, 0, 0]}
                                        maxBarSize={42}
                                        isAnimationActive={true}
                                        animationDuration={720}
                                        animationEasing="ease-out"
                                    >
                                        {scoreDistribution.map((entry) => (
                                            <Cell key={entry.band} fill={entry.color} />
                                        ))}
                                    </Bar>
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                        <div className="admin-overview__chart-legend">
                            {scoreDistribution.map((band) => (
                                <span key={band.band}>
                                    <i style={{ background: band.color }} />
                                    {band.label}: <strong>{band.count}</strong> ({band.percent}%)
                                </span>
                            ))}
                        </div>
                    </div>
                </section>
            </div>

            {/* Phân khu Dưới: Tình hình Lớp học phần kỳ này & Nhật ký Khảo thí */}
            <div className="admin-grid admin-overview__lower-grid">
                {/* Lớp học phần đang mở */}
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

                {/* Nhật ký Khảo thí & An ninh Vận hành */}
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
                                                <span>{activity.subtitle} · {formatDate(activity.createdAt)}</span>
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
