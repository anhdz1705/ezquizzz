import { useMemo } from 'react';
import { AreaChart, Area, CartesianGrid, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import {
    Activity,
    ArrowRight,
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
import { LoadingBlock, ErrorBlock, EmptyBlock } from '@/features/admin/shared/ui/blocks';
import { buildTrend, getActivityIcon, getActivityTitle } from '../lib/charts';
import './OverviewPanel.css';

export default function OverviewPanel({
    dashboard,
    loading,
    error,
    onRefresh,
    onNavigateTab,
}) {
    const stats = dashboard.stats;
    const currentSemester = dashboard.currentSemester;
    const bloomDistribution = useMemo(() => dashboard.bloomDistribution || [], [dashboard.bloomDistribution]);
    const topClasses = dashboard.topClasses || [];
    const recentActivities = dashboard.recentActivities || [];

    const trend = useMemo(() => buildTrend(dashboard.attemptTrend), [dashboard.attemptTrend]);
    const attemptsThisWeek = trend.reduce((total, item) => total + Number(item.total || 0), 0);
    const attemptsDelta = Number(stats.attemptsTodayDelta || 0);

    const totalCloCount = useMemo(() => (
        bloomDistribution.reduce((acc, item) => acc + Number(item.count || 0), 0)
    ), [bloomDistribution]);

    if (loading) {
        return (
            <LoadingBlock
                label="Đang tải dữ liệu tổng quan..."
                subLabel="Tổng hợp số liệu học kỳ, học phần, chuẩn đầu ra và tiến độ thi cử."
            />
        );
    }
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
            tabKey: 'academic',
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
            tabKey: 'academic',
        },
        {
            key: 'quizzes',
            label: 'Đề thi học thuật',
            value: stats.totalQuizzes,
            unit: 'đề',
            icon: BookOpenCheck,
            tone: 'tone-amber',
            detail: `${stats.publishedQuizzes || 0} công khai · ${formatNumber(stats.activeQuestions)} câu hỏi`,
            progress: stats.totalQuizzes > 0 ? Math.round(((stats.publishedQuizzes || 0) / stats.totalQuizzes) * 100) : 0,
            tabKey: 'community',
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
            tabKey: 'academic',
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
                        <p>Theo dõi học kỳ hiện tại, tiến độ học phần, lớp học và nhịp độ thi cử</p>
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
                        onClick={onRefresh}
                        title="Cập nhật lại số liệu"
                    >
                        <RefreshCw size={13} />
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

            {/* Hai Biểu đồ Trọng tâm: Nhịp độ Khảo thí & Cơ cấu Thang đo Bloom */}
            <div className="admin-grid admin-overview__chart-grid">
                {/* Biểu đồ 1: Nhịp độ Khảo thí 7 ngày */}
                <section className="admin-panel admin-overview__panel">
                    <div className="admin-panel__head">
                        <div className="admin-overview__panel-heading">
                            <h3><BarChart3 size={15} />Nhịp độ nộp bài thi (7 ngày)</h3>
                        </div>
                        <span className="admin-overview__panel-value">
                            {formatNumber(attemptsThisWeek)} lượt thi
                        </span>
                    </div>
                    <div className="admin-panel__body admin-overview__chart-body">
                        <div className="admin-chart-frame admin-overview__chart-frame" aria-label="Biểu đồ nhịp độ nộp bài thi 7 ngày qua">
                            <ResponsiveContainer width="100%" height={175}>
                                <AreaChart data={trend} margin={{ top: 10, right: 6, left: -26, bottom: 0 }}>
                                    <defs>
                                        <linearGradient id="colorAttempts" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.3} />
                                            <stop offset="95%" stopColor="#4f46e5" stopOpacity={0} />
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                    <XAxis
                                        dataKey="label"
                                        axisLine={false}
                                        tickLine={false}
                                        tick={{ fontSize: 11, fill: '#64748b' }}
                                        dy={8}
                                        padding={{ left: 10, right: 10 }}
                                    />
                                    <YAxis
                                        axisLine={false}
                                        tickLine={false}
                                        tick={{ fontSize: 11, fill: '#94a3b8' }}
                                        allowDecimals={false}
                                        domain={[0, (dataMax) => Math.max(4, Math.ceil(dataMax * 1.2))]}
                                    />
                                    <Tooltip
                                        contentStyle={{
                                            borderRadius: '6px',
                                            border: '1px solid #e2e8f0',
                                            boxShadow: '0 4px 14px rgba(15,23,42,0.06)',
                                            fontSize: '12px',
                                            padding: '7px 11px',
                                        }}
                                        itemStyle={{ color: '#0f172a', fontWeight: 600 }}
                                        labelStyle={{ color: '#64748b', fontWeight: 500, marginBottom: '2px' }}
                                        formatter={(val) => [`${formatNumber(val)} lượt thi`, 'Số bài nộp']}
                                    />
                                    <Area
                                        type="monotone"
                                        dataKey="total"
                                        name="Lượt thi"
                                        stroke="#4f46e5"
                                        strokeWidth={2}
                                        fillOpacity={1}
                                        fill="url(#colorAttempts)"
                                        activeDot={{ r: 4, strokeWidth: 0, fill: '#4338ca' }}
                                    />
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                </section>

                {/* Biểu đồ 2: Cơ cấu Chuẩn đầu ra theo Thang đo Bloom (Bloom's Taxonomy Breakdown) */}
                <section className="admin-panel admin-overview__panel">
                    <div className="admin-panel__head">
                        <div className="admin-overview__panel-heading">
                            <h3><Target size={15} />Phân bố chuẩn đầu ra CLO (Thang đo Bloom)</h3>
                        </div>
                        <span className="admin-overview__panel-value">
                            {formatNumber(totalCloCount)} CLO
                        </span>
                    </div>
                    <div className="admin-panel__body admin-overview__bloom-body">
                        {totalCloCount > 0 ? (
                            <div className="admin-overview__bloom-list">
                                {bloomDistribution.map((level) => {
                                    const percent = totalCloCount > 0
                                        ? Math.round((Number(level.count || 0) / totalCloCount) * 100)
                                        : 0;
                                    return (
                                        <div className="admin-overview__bloom-row" key={level.level || level.code}>
                                            <div className="admin-overview__bloom-meta">
                                                <span className="admin-overview__bloom-pill" style={{ color: level.color, borderColor: level.color }}>
                                                    {level.code}
                                                </span>
                                                <span className="admin-overview__bloom-name">{level.fullName || level.name}</span>
                                                <span className="admin-overview__bloom-count">
                                                    <strong>{formatNumber(level.count)}</strong> CLO ({percent}%)
                                                </span>
                                            </div>
                                            <div className="admin-overview__bloom-track">
                                                <div
                                                    className="admin-overview__bloom-bar"
                                                    style={{
                                                        width: `${Math.max(level.count > 0 ? 5 : 0, percent)}%`,
                                                        backgroundColor: level.color,
                                                    }}
                                                />
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        ) : (
                            <div className="admin-overview__bloom-empty">
                                <Target size={26} className="admin-overview__bloom-empty-icon" />
                                <div>
                                    <strong>Chưa có chuẩn đầu ra CLO</strong>
                                    <p>Vào tab Học phần & Đào tạo để thiết lập mục tiêu năng lực và thang đo Bloom cho từng môn học.</p>
                                </div>
                            </div>
                        )}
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
                                onClick={() => onNavigateTab('academic')}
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
