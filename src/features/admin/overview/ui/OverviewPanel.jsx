import { useMemo } from 'react';
import { AreaChart, Area, PieChart, Pie, Cell, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { Activity, BarChart3, BookOpenCheck, FolderTree, TrendingUp, Users } from 'lucide-react';
import { formatNumber, formatMoney, formatDate } from '@/features/admin/shared/lib/format';
import { ROLE_LABELS } from '@/features/admin/shared/lib/statusMeta';
import { LoadingBlock, ErrorBlock, EmptyBlock } from '@/features/admin/shared/ui/blocks';
import { buildTrend, buildTrend30, getActivityIcon, getActivityTitle } from '../lib/charts';

export default function OverviewPanel({ dashboard, loading, error, onRefresh }) {
    const stats = dashboard.stats;
    const trend = useMemo(() => buildTrend(dashboard.attemptTrend), [dashboard.attemptTrend]);
    const revenueTrend = useMemo(() => buildTrend30(dashboard.revenueTrend || []), [dashboard.revenueTrend]);
    const maxCategoryMetric = Math.max(
        1,
        ...dashboard.categoryStats.map((category) => Number(category.quizCount || 0) + Number(category.questionCount || 0))
    );

    if (loading) return <LoadingBlock />;
    if (error) return <ErrorBlock message={error} onRetry={onRefresh} />;

    const statCards = [
        {
            label: 'Tổng người dùng',
            value: stats.totalUsers,
            icon: Users,
            tone: 'tone-blue',
        },
        {
            label: 'Tổng bài thi',
            value: stats.totalQuizzes,
            icon: BookOpenCheck,
            tone: 'tone-green',
        },
        {
            label: 'Lượt thi hôm nay',
            value: stats.attemptsToday,
            icon: BarChart3,
            tone: 'tone-amber',
        },
    ];

    return (
        <section className="admin-section">
            <div className="admin-stat-grid admin-overview-stat-grid">
                {statCards.map((card) => {
                    const Icon = card.icon;
                    return (
                        <div className="admin-stat" key={card.label}>
                            <div className="admin-stat__top">
                                <div>
                                    <div className="admin-stat__label">{card.label}</div>
                                    <div className="admin-stat__value">{formatNumber(card.value)}</div>
                                </div>
                                <div className={`admin-stat__icon ${card.tone}`}>
                                    <Icon size={23} />
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>

            <div className="admin-grid">
                <div className="admin-panel">
                    <div className="admin-panel__head">
                        <h3>
                            <BarChart3 size={18} />
                            Lượt thi 7 ngày
                        </h3>
                    </div>
                    <div className="admin-panel__body">
                        <div style={{ width: '100%', height: 150 }}>
                            <ResponsiveContainer>
                                <AreaChart data={trend} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                                    <defs>
                                        <linearGradient id="colorTotal" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#6366f1" stopOpacity={0.5} />
                                            <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                                        </linearGradient>
                                    </defs>
                                    <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#64748b', fontWeight: 600 }} dy={10} />
                                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                                    <Tooltip
                                        contentStyle={{ borderRadius: '10px', border: '1px solid #e2e8f0', boxShadow: '0 10px 25px rgba(0,0,0,0.05)' }}
                                        itemStyle={{ color: '#0f172a', fontWeight: 700 }}
                                        labelStyle={{ color: '#64748b', fontWeight: 600, marginBottom: '4px' }}
                                    />
                                    <Area type="monotone" dataKey="total" name="Lượt thi" stroke="#6366f1" strokeWidth={3} fillOpacity={1} fill="url(#colorTotal)" activeDot={{ r: 6, strokeWidth: 0, fill: '#4f46e5' }} />
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                </div>

                <div className="admin-panel">
                    <div className="admin-panel__head">
                        <h3>
                            <Users size={18} />
                            Cơ cấu người dùng
                        </h3>
                    </div>
                    <div className="admin-panel__body">
                        <div style={{ width: '100%', height: 150 }}>
                            <ResponsiveContainer>
                                <PieChart>
                                    <Pie
                                        data={dashboard.roleDistribution}
                                        cx="40%"
                                        cy="50%"
                                        innerRadius={45}
                                        outerRadius={65}
                                        paddingAngle={5}
                                        dataKey="total"
                                        nameKey="role"
                                        stroke="none"
                                    >
                                        {dashboard.roleDistribution.map((entry, index) => {
                                            const COLORS = ['#8b5cf6', '#0ea5e9', '#10b981', '#f59e0b', '#ec4899'];
                                            return <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />;
                                        })}
                                    </Pie>
                                    <Tooltip
                                        formatter={(value, name) => [formatNumber(value), ROLE_LABELS[name] || name]}
                                        contentStyle={{ borderRadius: '10px', border: '1px solid #e2e8f0', boxShadow: '0 10px 25px rgba(0,0,0,0.05)' }}
                                        itemStyle={{ color: '#0f172a', fontWeight: 700 }}
                                    />
                                    <Legend
                                        verticalAlign="middle"
                                        align="right"
                                        layout="vertical"
                                        iconType="circle"
                                        wrapperStyle={{ paddingLeft: '20px' }}
                                        formatter={(value) => <span style={{ color: '#334155', fontWeight: 700, fontSize: '13px' }}>{ROLE_LABELS[value] || value}</span>}
                                    />
                                </PieChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                </div>
            </div>

            <div className="admin-panel admin-panel--full">
                <div className="admin-panel__head">
                    <h3>
                        <TrendingUp size={18} />
                        Doanh thu 30 ngày
                    </h3>
                    <span>Tổng hợp giao dịch thành công</span>
                </div>
                <div className="admin-panel__body">
                    <div style={{ width: '100%', height: 180 }}>
                        <ResponsiveContainer>
                            <AreaChart data={revenueTrend} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                                <defs>
                                    <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#10b981" stopOpacity={0.4} />
                                        <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                                    </linearGradient>
                                </defs>
                                <XAxis
                                    dataKey="label"
                                    axisLine={false}
                                    tickLine={false}
                                    tick={{ fontSize: 11, fill: '#64748b', fontWeight: 600 }}
                                    dy={10}
                                    interval={4}
                                />
                                <YAxis
                                    axisLine={false}
                                    tickLine={false}
                                    tick={{ fontSize: 11, fill: '#64748b' }}
                                    tickFormatter={(val) => {
                                        if (val === 0) return '0';
                                        if (val >= 1000000) return `${(val / 1000000).toFixed(1)}M`;
                                        if (val >= 1000) return `${(val / 1000).toFixed(0)}k`;
                                        return val.toString();
                                    }}
                                />
                                <Tooltip
                                    formatter={(value) => [formatMoney(value), 'Doanh thu']}
                                    contentStyle={{ borderRadius: '10px', border: '1px solid #e2e8f0', boxShadow: '0 10px 25px rgba(0,0,0,0.05)' }}
                                    itemStyle={{ color: '#0f172a', fontWeight: 700 }}
                                    labelStyle={{ color: '#64748b', fontWeight: 600, marginBottom: '4px' }}
                                />
                                <Area type="monotone" dataKey="total" name="Doanh thu" stroke="#10b981" strokeWidth={2.5} fillOpacity={1} fill="url(#colorRevenue)" activeDot={{ r: 5, strokeWidth: 0, fill: '#059669' }} dot={false} />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                </div>
            </div>

            <div className="admin-grid">
                <div className="admin-panel">
                    <div className="admin-panel__head">
                        <h3>
                            <FolderTree size={18} />
                            Danh mục đang vận hành
                        </h3>
                        <span>{formatNumber(stats.activeCategories)} danh mục active</span>
                    </div>
                    <div className="admin-panel__body">
                        {dashboard.categoryStats.length ? (
                            <div className="admin-progress-list">
                                {dashboard.categoryStats.map((category) => {
                                    const metric = Number(category.quizCount || 0) + Number(category.questionCount || 0);
                                    return (
                                        <div className="admin-progress-row" key={category.id}>
                                            <div className="admin-progress-row__meta">
                                                <span>{category.name}</span>
                                                <span>{formatNumber(category.quizCount)} bài thi</span>
                                            </div>
                                            <div className="admin-progress-track">
                                                <div
                                                    className="admin-progress-fill"
                                                    style={{
                                                        width: `${Math.max(4, (metric / maxCategoryMetric) * 100)}%`,
                                                        background: category.color || '#2563eb',
                                                    }}
                                                />
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        ) : (
                            <EmptyBlock icon={FolderTree} title="Chưa có danh mục" description="Thêm danh mục để giảng viên phân loại câu hỏi." />
                        )}
                    </div>
                </div>

                <div className="admin-panel">
                    <div className="admin-panel__head">
                        <h3>
                            <Activity size={18} />
                            Hoạt động gần đây
                        </h3>
                    </div>
                    <div className="admin-panel__body">
                        {dashboard.recentActivities.length ? (
                            <div className="admin-list">
                                {dashboard.recentActivities.map((activity, index) => {
                                    const Icon = getActivityIcon(activity.action);
                                    return (
                                        <div className="admin-activity" key={`${activity.action}-${activity.targetId}-${index}`}>
                                            <div className="admin-activity__icon">
                                                <Icon size={17} />
                                            </div>
                                            <div>
                                                <strong>{getActivityTitle(activity)}</strong>
                                                <span>{activity.subtitle} · {formatDate(activity.createdAt)}</span>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        ) : (
                            <EmptyBlock icon={Activity} title="Chưa có hoạt động" description="Hoạt động hệ thống sẽ xuất hiện tại đây." />
                        )}
                    </div>
                </div>
            </div>
        </section>
    );
}
