import { createElement, useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import { AreaChart, Area, PieChart, Pie, Cell, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import {
    Activity,
    AlertTriangle,
    BarChart3,
    BookOpenCheck,
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    ClipboardCheck,
    Clock3,
    Copy,
    CreditCard,
    Edit3,
    ExternalLink,
    Eye,
    EyeOff,
    FolderTree,
    GraduationCap,
    LayoutDashboard,
    Loader2,
    Lock,
    Plus,
    RefreshCw,
    Save,
    Search,
    Send,
    Shield,
    School,
    Sparkles,
    Trash2,
    TrendingUp,
    Unlock,
    UserCheck,
    Users,
    X,
    XCircle,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { toBackendUrl } from '../../services/apiConfig';
import * as adminApi from '../../services/adminService';
import './AdminPortal.css';

const EMPTY_DASHBOARD = {
    stats: {
        totalUsers: 0,
        totalStudents: 0,
        totalTeachers: 0,
        totalAdmins: 0,
        activeUsers: 0,
        lockedUsers: 0,
        newUsersToday: 0,
        totalQuizzes: 0,
        publishedQuizzes: 0,
        activeQuestions: 0,
        activeCategories: 0,
        pendingTeacherRequests: 0,
        pendingCommunityContributions: 0,
        submittedAttempts: 0,
        attemptsToday: 0,
        attemptsYesterday: 0,
        attemptsTodayDelta: 0,
        avgScore: 0,
    },
    roleDistribution: [],
    statusDistribution: [],
    categoryStats: [],
    requestStats: { pending: 0, under_review: 0, need_more_info: 0, approved: 0, rejected: 0 },
    attemptTrend: [],
    recentActivities: [],
};

const TABS = [
    { key: 'overview', label: 'Tổng quan', icon: LayoutDashboard },
    { key: 'users', label: 'Người dùng', icon: Users },
    { key: 'categories', label: 'Danh mục', icon: FolderTree },
    { key: 'community', label: 'Quiz cộng đồng', icon: BookOpenCheck },
    { key: 'payments', label: 'Giao dịch', icon: CreditCard },
];

const ROLE_LABELS = {
    admin: 'Admin',
    teacher: 'Giảng viên',
    student: 'Học viên',
};

const STATUS_LABELS = {
    active: 'Đang hoạt động',
    locked: 'Đã khóa',
    inactive: 'Tạm ngưng',
};

const REQUEST_STATUS = {
    pending: { label: 'Chờ xét duyệt', icon: Clock3, className: 'admin-badge--pending' },
    under_review: { label: 'Đang xem xét', icon: Clock3, className: 'admin-badge--under-review' },
    need_more_info: { label: 'Cần bổ sung', icon: AlertTriangle, className: 'admin-badge--need-more-info' },
    approved: { label: 'Đã duyệt', icon: CheckCircle2, className: 'admin-badge--approved' },
    rejected: { label: 'Đã từ chối', icon: XCircle, className: 'admin-badge--rejected' },
};

const VERIFICATION_LEVEL = {
    high: { label: 'Cao', className: 'admin-badge--high' },
    medium: { label: 'Trung bình', className: 'admin-badge--medium' },
    low: { label: 'Thấp', className: 'admin-badge--low' },
};

const DOMAIN_MATCH_STATUS = {
    matched: { label: 'Khớp', className: 'admin-badge--matched' },
    mismatched: { label: 'Không khớp', className: 'admin-badge--mismatched' },
    unknown: { label: 'Chưa có domain', className: 'admin-badge--unknown' },
    invalid_email: { label: 'Email không hợp lệ', className: 'admin-badge--rejected' },
};

const INSTITUTION_TYPES = {
    university: 'Đại học',
    college: 'Cao đẳng',
    academy: 'Học viện',
    institute: 'Viện',
    other: 'Khác',
};

const INSTITUTION_STATUS = {
    active: { label: 'Đang hoạt động', className: 'admin-badge--active' },
    pending: { label: 'Chờ duyệt', className: 'admin-badge--pending' },
    rejected: { label: 'Đã từ chối', className: 'admin-badge--rejected' },
    inactive: { label: 'Đã ẩn', className: 'admin-badge--inactive' },
};

const numberFormatter = new Intl.NumberFormat('vi-VN');

function formatNumber(value) {
    return numberFormatter.format(Number(value || 0));
}

function formatMoney(value) {
    return `${formatNumber(value)}đ`;
}

function formatDate(value, fallback = 'Chưa có') {
    if (!value) return fallback;
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return fallback;
    return date.toLocaleString('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
}

const PAYMENT_STATUS = {
    success: { label: 'Thành công', className: 'admin-badge--active' },
    pending: { label: 'Chờ xử lý', className: 'admin-badge--pending' },
    failed: { label: 'Thất bại', className: 'admin-badge--rejected' },
    cancelled: { label: 'Đã hủy', className: 'admin-badge--inactive' },
};

const COMMUNITY_STATUS = {
    pending: { label: 'Chờ duyệt', className: 'admin-badge--pending' },
    approved: { label: 'Đang công khai', className: 'admin-badge--approved' },
    rejected: { label: 'Cần chỉnh sửa', className: 'admin-badge--rejected' },
    withdrawn: { label: 'Đã rút', className: 'admin-badge--inactive' },
};

function PaymentStatusBadge({ status }) {
    const meta = PAYMENT_STATUS[status] || { label: status || 'Không rõ', className: 'admin-badge--inactive' };
    return <span className={`admin-badge ${meta.className}`}>{meta.label}</span>;
}

function CommunityStatusBadge({ status }) {
    const meta = COMMUNITY_STATUS[status] || { label: status || 'Không rõ', className: 'admin-badge--inactive' };
    return <span className={`admin-badge ${meta.className}`}>{meta.label}</span>;
}

function getInitial(name = '?') {
    return name.trim().charAt(0).toUpperCase() || '?';
}

function getAvatarUrl(avatar) {
    if (!avatar) return null;
    return avatar.startsWith('/uploads') ? toBackendUrl(avatar) : avatar;
}

function makeSlug(value = '') {
    return value
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/Đ/g, 'D')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 50);
}

function normalizeDashboard(payload) {
    return {
        ...EMPTY_DASHBOARD,
        ...payload,
        stats: { ...EMPTY_DASHBOARD.stats, ...(payload?.stats || {}) },
        requestStats: { ...EMPTY_DASHBOARD.requestStats, ...(payload?.requestStats || {}) },
        roleDistribution: payload?.roleDistribution || [],
        statusDistribution: payload?.statusDistribution || [],
        categoryStats: payload?.categoryStats || [],
        attemptTrend: payload?.attemptTrend || [],
        recentActivities: payload?.recentActivities || [],
    };
}

function formatLocalDateKey(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function getChartDateKey(value) {
    const valueText = String(value || '');
    if (/^\d{4}-\d{2}-\d{2}$/.test(valueText)) return valueText;

    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : formatLocalDateKey(date);
}

function buildTrend(rows = []) {
    const mapped = new Map(
        rows
            .map((row) => [getChartDateKey(row.date), Number(row.total || 0)])
            .filter(([date]) => date)
    );

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return Array.from({ length: 7 }, (_, index) => {
        const date = new Date(today);
        date.setDate(date.getDate() - (6 - index));
        const key = formatLocalDateKey(date);
        return {
            key,
            label: date.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' }),
            total: mapped.get(key) || 0,
        };
    });
}

function buildTrend30(rows = []) {
    const mapped = new Map(
        rows
            .map((row) => [getChartDateKey(row.date), Number(row.total || 0)])
            .filter(([date]) => date)
    );

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return Array.from({ length: 30 }, (_, index) => {
        const date = new Date(today);
        date.setDate(date.getDate() - (29 - index));
        const key = formatLocalDateKey(date);
        return {
            key,
            label: date.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' }),
            total: mapped.get(key) || 0,
        };
    });
}

function getActivityIcon(action = '') {
    if (action.includes('teacher_request')) return GraduationCap;
    if (action.includes('user')) return Users;
    if (action.includes('quiz')) return BookOpenCheck;
    if (action.includes('attempt')) return BarChart3;
    if (action.includes('category')) return FolderTree;
    return Activity;
}

function getActivityTitle(activity) {
    const action = activity.action || '';
    if (action === 'user_created') return `Người dùng mới: ${activity.title}`;
    if (action === 'quiz_created') return `Bài thi mới: ${activity.title}`;
    if (action === 'attempt_submitted') return `Lượt thi: ${activity.title}`;
    if (action === 'teacher_request_pending') return `Yêu cầu giảng viên: ${activity.title}`;
    if (action === 'teacher_request_approved') return `Đã duyệt giảng viên: ${activity.title}`;
    if (action === 'teacher_request_rejected') return `Đã từ chối yêu cầu: ${activity.title}`;
    if (action === 'user_locked') return `Đã khóa tài khoản: ${activity.title}`;
    if (action === 'category_created') return `Đã thêm danh mục: ${activity.title}`;
    if (action === 'category_updated') return `Đã cập nhật danh mục: ${activity.title}`;
    if (action === 'category_archived') return `Đã ẩn danh mục: ${activity.title}`;
    if (action === 'category_deleted') return `Đã xóa danh mục: ${activity.title}`;
    if (action === 'community_quiz_submitted') return `Quiz cộng đồng chờ duyệt: ${activity.title}`;
    if (action === 'community_quiz_approved') return `Đã duyệt quiz cộng đồng: ${activity.title}`;
    if (action === 'community_quiz_rejected') return `Đã từ chối quiz cộng đồng: ${activity.title}`;
    return activity.title || 'Hoạt động hệ thống';
}

function LoadingBlock({ label = 'Đang tải dữ liệu...' }) {
    return (
        <div className="admin-loading">
            <div>
                <Loader2 size={28} />
                <strong>{label}</strong>
            </div>
        </div>
    );
}

function ErrorBlock({ message, onRetry }) {
    return (
        <div className="admin-error">
            <div>
                <AlertTriangle size={30} />
                <strong>Không tải được dữ liệu</strong>
                <p>{message}</p>
                {onRetry && (
                    <button className="admin-btn admin-btn--danger" onClick={onRetry}>
                        <RefreshCw size={15} />
                        Thử lại
                    </button>
                )}
            </div>
        </div>
    );
}

function EmptyBlock({ icon = Activity, title, description }) {
    const iconElement = createElement(icon, { size: 32 });
    return (
        <div className="admin-empty">
            <div className="admin-empty__content">
                <span className="admin-empty__icon">{iconElement}</span>
                <strong>{title}</strong>
                <p>{description}</p>
            </div>
        </div>
    );
}

function StatusBadge({ status }) {
    const label = STATUS_LABELS[status] || status;
    return <span className={`admin-badge admin-badge--${status}`}>{label}</span>;
}

function RoleBadge({ role }) {
    return <span className={`admin-badge admin-badge--${role}`}>{ROLE_LABELS[role] || role}</span>;
}

function RequestStatusBadge({ status }) {
    const meta = REQUEST_STATUS[status] || REQUEST_STATUS.pending;
    const Icon = meta.icon;
    return (
        <span className={`admin-badge ${meta.className}`}>
            <Icon size={14} />
            {meta.label}
        </span>
    );
}

function InstitutionStatusBadge({ status }) {
    const meta = INSTITUTION_STATUS[status] || INSTITUTION_STATUS.inactive;
    return <span className={`admin-badge ${meta.className}`}>{meta.label}</span>;
}

function OverviewPanel({ dashboard, loading, error, onRefresh }) {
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

function UsersPanel({ onChanged }) {
    const [filters, setFilters] = useState({ search: '', role: 'all', status: 'all', page: 1 });
    const [users, setUsers] = useState([]);
    const [summary, setSummary] = useState({});
    const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [actionId, setActionId] = useState(null);

    const loadUsers = useCallback(async () => {
        setLoading(true);
        try {
            const result = await adminApi.getAdminUsers({ ...filters, limit: 12 });
            setUsers(result.data || []);
            setSummary(result.summary || {});
            setPagination(result.pagination || { page: 1, totalPages: 1, total: 0 });
            setError('');
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, [filters]);

    useEffect(() => {
        const timer = setTimeout(loadUsers, 220);
        return () => clearTimeout(timer);
    }, [loadUsers]);

    const updateFilter = (field, value) => {
        setFilters((current) => ({ ...current, [field]: value, page: 1 }));
    };

    const changePage = (page) => {
        setFilters((current) => ({ ...current, page }));
    };

    const handleStatusChange = async (user, status) => {
        setActionId(user.id);
        try {
            const result = await adminApi.updateAdminUserStatus(user.id, status);
            toast.success(result.message || 'Đã cập nhật tài khoản.');
            await loadUsers();
            onChanged();
        } catch (err) {
            toast.error(err.message);
        } finally {
            setActionId(null);
        }
    };

    return (
        <section className="admin-section">
            <div className="admin-stat-grid">
                {[
                    { label: 'Tất cả', value: summary.all, icon: Users, tone: 'tone-blue' },
                    { label: 'Học viên', value: summary.student, icon: UserCheck, tone: 'tone-green' },
                    { label: 'Giảng viên', value: summary.teacher, icon: GraduationCap, tone: 'tone-violet' },
                    { label: 'Đã khóa', value: summary.locked, icon: Lock, tone: 'tone-rose' },
                ].map((item) => {
                    const Icon = item.icon;
                    return (
                        <div className="admin-stat" key={item.label}>
                            <div className="admin-stat__top">
                                <div>
                                    <div className="admin-stat__label">{item.label}</div>
                                    <div className="admin-stat__value">{formatNumber(item.value)}</div>
                                </div>
                                <div className={`admin-stat__icon ${item.tone}`}>
                                    <Icon size={22} />
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>

            <div className="admin-toolbar admin-toolbar--single-line">
                <div className="admin-toolbar__filters">
                    <div className="admin-search">
                        <Search size={16} />
                        <input
                            value={filters.search}
                            onChange={(event) => updateFilter('search', event.target.value)}
                            placeholder="Tìm theo tên, email, trường..."
                        />
                    </div>
                    <select className="admin-select" value={filters.role} onChange={(event) => updateFilter('role', event.target.value)}>
                        <option value="all">Tất cả vai trò</option>
                        <option value="student">Học viên</option>
                        <option value="teacher">Giảng viên</option>
                        <option value="admin">Admin</option>
                    </select>
                    <select className="admin-select" value={filters.status} onChange={(event) => updateFilter('status', event.target.value)}>
                        <option value="all">Tất cả trạng thái</option>
                        <option value="active">Đang hoạt động</option>
                        <option value="locked">Đã khóa</option>
                        <option value="inactive">Tạm ngưng</option>
                    </select>
                </div>
                <button className="admin-btn admin-btn--secondary" onClick={loadUsers}>
                    <RefreshCw size={15} />
                    Làm mới
                </button>
            </div>

            {error ? (
                <ErrorBlock message={error} onRetry={loadUsers} />
            ) : loading ? (
                <LoadingBlock label="Đang tải danh sách người dùng..." />
            ) : users.length ? (
                <>
                    <div className="admin-table-wrap">
                        <table className="admin-table">
                            <thead>
                                <tr>
                                    <th>Người dùng</th>
                                    <th>Vai trò</th>
                                    <th>Trạng thái</th>
                                    <th>Dữ liệu liên quan</th>
                                    <th>Đăng nhập cuối</th>
                                    <th>Thao tác</th>
                                </tr>
                            </thead>
                            <tbody>
                                {users.map((user) => {
                                    const avatarUrl = getAvatarUrl(user.avatar);
                                    const canManage = user.role !== 'admin';
                                    const nextStatus = user.status === 'locked' ? 'active' : 'locked';
                                    return (
                                        <tr key={user.id}>
                                            <td>
                                                <div className="admin-user">
                                                    <div className="admin-avatar">
                                                        {avatarUrl ? <img src={avatarUrl} alt={user.name} /> : getInitial(user.name)}
                                                    </div>
                                                    <div>
                                                        <strong>{user.name}</strong>
                                                        <span>{user.email}</span>
                                                        {(user.institution || user.school) && <span>{user.institution || user.school}</span>}
                                                    </div>
                                                </div>
                                            </td>
                                            <td><RoleBadge role={user.role} /></td>
                                            <td><StatusBadge status={user.status} /></td>
                                            <td>
                                                {user.role === 'teacher'
                                                    ? `${formatNumber(user.quiz_count)} bài thi`
                                                    : `${formatNumber(user.attempt_count)} lượt thi`}
                                            </td>
                                            <td>{formatDate(user.last_login_at)}</td>
                                            <td>
                                                <div className="admin-row-actions">
                                                    {canManage ? (
                                                        <button
                                                            className={`admin-btn ${nextStatus === 'locked' ? 'admin-btn--warning' : 'admin-btn--success'}`}
                                                            disabled={actionId === user.id}
                                                            onClick={() => handleStatusChange(user, nextStatus)}
                                                        >
                                                            {nextStatus === 'locked' ? <Lock size={15} /> : <Unlock size={15} />}
                                                            {nextStatus === 'locked' ? 'Khóa' : 'Mở khóa'}
                                                        </button>
                                                    ) : (
                                                        <span className="admin-badge admin-badge--admin">Bảo vệ</span>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                    <div className="admin-pagination">
                        <button
                            className="admin-btn admin-btn--secondary"
                            disabled={pagination.page <= 1}
                            onClick={() => changePage(pagination.page - 1)}
                        >
                            Trước
                        </button>
                        <span>Trang {pagination.page}/{pagination.totalPages} · {formatNumber(pagination.total)} người dùng</span>
                        <button
                            className="admin-btn admin-btn--secondary"
                            disabled={pagination.page >= pagination.totalPages}
                            onClick={() => changePage(pagination.page + 1)}
                        >
                            Sau
                        </button>
                    </div>
                </>
            ) : (
                <EmptyBlock icon={Users} title="Không có người dùng phù hợp" description="Thử đổi bộ lọc hoặc từ khóa tìm kiếm." />
            )}
        </section>
    );
}

function CategoryModal({ mode, category, saving, onClose, onSubmit }) {
    const [slugTouched, setSlugTouched] = useState(mode === 'edit');
    const [form, setForm] = useState(() => ({
        name: category?.name || '',
        slug: category?.slug || '',
        description: category?.description || '',
        icon: category?.icon || '',
        color: category?.color || '#2563eb',
        sort_order: category?.sort_order || 0,
        is_active: category?.is_active ?? true,
    }));

    const update = (field, value) => {
        setForm((current) => ({ ...current, [field]: value }));
    };

    const updateName = (value) => {
        setForm((current) => ({
            ...current,
            name: value,
            slug: slugTouched ? current.slug : makeSlug(value),
        }));
    };

    const submit = (event) => {
        event.preventDefault();
        onSubmit(form);
    };

    return (
        <div className="admin-modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
            <form className="admin-modal" onSubmit={submit}>
                <div className="admin-modal__head">
                    <h3>{mode === 'create' ? 'Thêm danh mục' : 'Sửa danh mục'}</h3>
                    <button type="button" className="admin-icon-btn" onClick={onClose} aria-label="Đóng">
                        <X size={17} />
                    </button>
                </div>
                <div className="admin-modal__body">
                    <div className="admin-form-grid">
                        <div className="admin-field">
                            <label>Tên danh mục</label>
                            <input className="admin-input" value={form.name} onChange={(event) => updateName(event.target.value)} required />
                        </div>
                        <div className="admin-field">
                            <label>Slug</label>
                            <input
                                className="admin-input"
                                value={form.slug}
                                onChange={(event) => {
                                    setSlugTouched(true);
                                    update('slug', makeSlug(event.target.value));
                                }}
                                required
                            />
                        </div>
                        <div className="admin-field">
                            <label>Icon</label>
                            <input className="admin-input" value={form.icon} onChange={(event) => update('icon', event.target.value)} placeholder="VD: calculator, code, book" />
                        </div>
                        <div className="admin-field">
                            <label>Thứ tự</label>
                            <input className="admin-input" type="number" value={form.sort_order} onChange={(event) => update('sort_order', event.target.value)} />
                        </div>
                        <div className="admin-field">
                            <label>Màu nhận diện</label>
                            <div className="admin-color-field">
                                <input type="color" value={form.color} onChange={(event) => update('color', event.target.value)} />
                                <input className="admin-input" value={form.color} onChange={(event) => update('color', event.target.value)} />
                            </div>
                        </div>
                        <div className="admin-field">
                            <label>Trạng thái</label>
                            <select className="admin-select" value={form.is_active ? 'active' : 'inactive'} onChange={(event) => update('is_active', event.target.value === 'active')}>
                                <option value="active">Đang dùng</option>
                                <option value="inactive">Ẩn</option>
                            </select>
                        </div>
                        <div className="admin-field admin-field--full">
                            <label>Mô tả</label>
                            <textarea className="admin-textarea" value={form.description} onChange={(event) => update('description', event.target.value)} />
                        </div>
                    </div>
                </div>
                <div className="admin-modal__footer">
                    <button type="button" className="admin-btn admin-btn--secondary" onClick={onClose}>Hủy</button>
                    <button type="submit" className="admin-btn admin-btn--primary" disabled={saving}>
                        <Save size={15} />
                        {saving ? 'Đang lưu...' : 'Lưu danh mục'}
                    </button>
                </div>
            </form>
        </div>
    );
}

function CategoriesPanel({ onChanged }) {
    const [categories, setCategories] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [modal, setModal] = useState(null);
    const [saving, setSaving] = useState(false);
    const [actionId, setActionId] = useState(null);

    const loadCategories = useCallback(async () => {
        setLoading(true);
        try {
            const result = await adminApi.getAdminCategories({ includeInactive: true });
            setCategories(result.data || []);
            setError('');
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadCategories();
    }, [loadCategories]);

    const saveCategory = async (form) => {
        setSaving(true);
        try {
            const payload = {
                ...form,
                sort_order: Number(form.sort_order) || 0,
            };
            const result = modal.mode === 'create'
                ? await adminApi.createAdminCategory(payload)
                : await adminApi.updateAdminCategory(modal.category.id, payload);
            toast.success(result.message || 'Đã lưu danh mục.');
            setModal(null);
            await loadCategories();
            onChanged();
        } catch (err) {
            toast.error(err.message);
        } finally {
            setSaving(false);
        }
    };

    const toggleCategory = async (category) => {
        setActionId(category.id);
        try {
            const result = await adminApi.updateAdminCategory(category.id, { is_active: !category.is_active });
            toast.success(result.message || 'Đã cập nhật danh mục.');
            await loadCategories();
            onChanged();
        } catch (err) {
            toast.error(err.message);
        } finally {
            setActionId(null);
        }
    };

    const deleteCategory = async (category) => {
        const confirmed = window.confirm(`Xóa danh mục "${category.name}"? Nếu danh mục đã có bài thi hoặc câu hỏi, hệ thống sẽ chuyển sang trạng thái ẩn.`);
        if (!confirmed) return;

        setActionId(category.id);
        try {
            const result = await adminApi.deleteAdminCategory(category.id);
            toast.success(result.message || 'Đã xóa danh mục.');
            await loadCategories();
            onChanged();
        } catch (err) {
            toast.error(err.message);
        } finally {
            setActionId(null);
        }
    };

    return (
        <section className="admin-section">
            <div className="admin-toolbar">
                <div>
                    <strong>Danh mục hệ thống</strong>
                    <p style={{ margin: '4px 0 0', color: '#64748b', fontSize: 13 }}>
                        Admin tạo danh mục hệ thống dùng chung; danh mục cá nhân do giảng viên tự tạo trong dashboard riêng.
                    </p>
                </div>
                <button className="admin-btn admin-btn--primary" onClick={() => setModal({ mode: 'create', category: null })}>
                    <Plus size={15} />
                    Thêm danh mục
                </button>
            </div>

            {error ? (
                <ErrorBlock message={error} onRetry={loadCategories} />
            ) : loading ? (
                <LoadingBlock label="Đang tải danh mục..." />
            ) : categories.length ? (
                <div className="admin-category-grid">
                    {categories.map((category) => (
                        <div className="admin-category-row" key={category.id}>
                            <div className="admin-category-name">
                                <div className="admin-category-swatch" style={{ background: category.color || '#2563eb' }}>
                                    {category.icon ? category.icon.slice(0, 2).toUpperCase() : getInitial(category.name)}
                                </div>
                                <div>
                                    <strong>{category.name}</strong>
                                    <span>/{category.slug} · {category.description || 'Chưa có mô tả'}</span>
                                    <span>{category.is_active ? <CheckCircle2 size={13} /> : <EyeOff size={13} />} {category.is_active ? 'Đang dùng' : 'Đang ẩn'}</span>
                                </div>
                            </div>
                            <div className="admin-category-metrics">
                                <span>{formatNumber(category.quiz_count)} bài thi</span>
                                <span>{formatNumber(category.question_count)} câu hỏi</span>
                                <span>{formatNumber(category.attempt_count)} lượt thi</span>
                            </div>
                            <div className="admin-row-actions">
                                <button className="admin-btn admin-btn--secondary" onClick={() => setModal({ mode: 'edit', category })}>
                                    <Edit3 size={15} />
                                    Sửa
                                </button>
                                <button className="admin-btn admin-btn--warning" disabled={actionId === category.id} onClick={() => toggleCategory(category)}>
                                    {category.is_active ? <EyeOff size={15} /> : <CheckCircle2 size={15} />}
                                    {category.is_active ? 'Ẩn' : 'Khôi phục'}
                                </button>
                                <button className="admin-btn admin-btn--danger" disabled={actionId === category.id} onClick={() => deleteCategory(category)}>
                                    <Trash2 size={15} />
                                    Xóa
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            ) : (
                <EmptyBlock icon={FolderTree} title="Chưa có danh mục" description="Thêm danh mục đầu tiên để giảng viên tạo bài thi." />
            )}

            {modal && (
                <CategoryModal
                    mode={modal.mode}
                    category={modal.category}
                    saving={saving}
                    onClose={() => setModal(null)}
                    onSubmit={saveCategory}
                />
            )}
        </section>
    );
}

function CommunityContributionDetailModal({ detail, loading, saving, onClose, onReview }) {
    const [adminNote, setAdminNote] = useState('');

    useEffect(() => {
        setAdminNote(detail?.community_admin_note || detail?.adminNote || '');
    }, [detail?.id, detail?.community_admin_note, detail?.adminNote]);

    if (!detail && !loading) return null;
    const status = detail?.community_status || detail?.communityStatus;
    const questions = detail?.questions || [];
    const rewardCredits = Number(detail?.approvalRewardCredits || 5);
    const rewardGrantedAt = detail?.community_reward_granted_at || detail?.rewardGrantedAt;
    const rewardAlreadyGranted = Boolean(rewardGrantedAt);

    const review = (action) => {
        if (action === 'reject' && !adminNote.trim()) {
            toast.error('Vui lòng nhập lý do từ chối để Giảng viên có thể chỉnh sửa.');
            return;
        }
        onReview(action, adminNote.trim());
    };

    return (
        <div className="admin-modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
            <section className="admin-modal admin-community-detail-modal" aria-modal="true" role="dialog" aria-labelledby="community-detail-title">
                <div className="admin-modal__head">
                    <div>
                        <span className="admin-community-kicker">Kiểm duyệt nội dung</span>
                        <h3 id="community-detail-title">{detail?.title || 'Quiz cộng đồng'}</h3>
                    </div>
                    <button type="button" className="admin-icon-btn" onClick={onClose} aria-label="Đóng"><X size={17} /></button>
                </div>

                {loading ? (
                    <div className="admin-modal__body"><LoadingBlock label="Đang tải nội dung quiz..." /></div>
                ) : (
                    <div className="admin-community-detail-body">
                        <div className="admin-community-summary">
                            <div><span>Giảng viên</span><strong>{detail.teacherName}</strong><small>{detail.teacherEmail}</small></div>
                            <div><span>Danh mục</span><strong>{detail.categoryName || 'Chưa phân loại'}</strong><small>{detail.difficulty || 'medium'}</small></div>
                            <div><span>Cấu trúc</span><strong>{questions.length} câu hỏi</strong><small>{detail.duration || 0} phút</small></div>
                            <div><span>Trạng thái</span><CommunityStatusBadge status={status} /><small>{formatDate(detail.community_submitted_at || detail.submittedAt)}</small></div>
                        </div>

                        <section className="admin-community-description">
                            <h4>Mô tả quiz</h4>
                            <p>{detail.description || 'Giảng viên chưa thêm mô tả.'}</p>
                            {(detail.community_submission_note || detail.submissionNote) && (
                                <div><strong>Lời nhắn của Giảng viên:</strong> {detail.community_submission_note || detail.submissionNote}</div>
                            )}
                        </section>

                        <section className="admin-community-question-section">
                            <div className="admin-community-section-head">
                                <h4>Nội dung câu hỏi</h4>
                                <span>{questions.length} câu</span>
                            </div>
                            <div className="admin-community-question-list">
                                {questions.map((question, index) => (
                                    <article key={question.id} className="admin-community-question">
                                        <div className="admin-community-question__title">
                                            <span>{String(index + 1).padStart(2, '0')}</span>
                                            <div>
                                                <strong>{question.content}</strong>
                                                <small>{question.topic || 'Chưa có chủ đề'} · {question.difficulty || 'medium'}</small>
                                            </div>
                                        </div>
                                        <div className="admin-community-options">
                                            {(question.options || []).map((option, optionIndex) => (
                                                <div key={option.id || optionIndex} className={option.isCorrect ? 'is-correct' : ''}>
                                                    {option.isCorrect ? <CheckCircle2 size={15} /> : <span>{String.fromCharCode(65 + optionIndex)}</span>}
                                                    <p>{option.optionText}</p>
                                                </div>
                                            ))}
                                        </div>
                                        {question.explanation && <p className="admin-community-explanation"><strong>Giải thích:</strong> {question.explanation}</p>}
                                    </article>
                                ))}
                            </div>
                        </section>

                        {status === 'pending' && (
                            <section className="admin-community-review-box">
                                <div className={`admin-community-approval-policy${rewardAlreadyGranted ? ' is-repeat' : ''}`}>
                                    <Sparkles size={17} />
                                    <div>
                                        <strong>
                                            {rewardAlreadyGranted
                                                ? 'Quiz đã nhận thưởng ở lần duyệt đầu'
                                                : `Duyệt lần đầu sẽ thưởng +${formatNumber(rewardCredits)} AI Credits`}
                                        </strong>
                                        <span>
                                            Sau khi duyệt, Học viên được xem ngay kết quả, lời giải và bảng xếp hạng. Duyệt lại không cộng thêm credits.
                                        </span>
                                    </div>
                                </div>
                                <label htmlFor="community-admin-note">Nhận xét kiểm duyệt</label>
                                <textarea
                                    id="community-admin-note"
                                    value={adminNote}
                                    onChange={(event) => setAdminNote(event.target.value.slice(0, 1000))}
                                    placeholder="Ghi chú khi duyệt hoặc nhập rõ lý do cần chỉnh sửa khi từ chối..."
                                    rows="4"
                                />
                                <small>{adminNote.length}/1000 · Lý do là bắt buộc khi từ chối.</small>
                            </section>
                        )}
                    </div>
                )}

                <div className="admin-modal__footer admin-community-detail-footer">
                    <button type="button" className="admin-btn admin-btn--secondary" onClick={onClose}>Đóng</button>
                    {!loading && status === 'pending' && (
                        <>
                            <button type="button" className="admin-btn admin-btn--danger" disabled={saving} onClick={() => review('reject')}>
                                <XCircle size={15} /> Từ chối
                            </button>
                             <button type="button" className="admin-btn admin-btn--success" disabled={saving} onClick={() => review('approve')}>
                                 {saving ? <Loader2 className="admin-spin" size={15} /> : <CheckCircle2 size={15} />}
                                 {rewardAlreadyGranted
                                     ? 'Duyệt lại nội dung'
                                     : `Duyệt & thưởng ${formatNumber(rewardCredits)} credits`}
                             </button>
                        </>
                    )}
                </div>
            </section>
        </div>
    );
}

function CommunityContributionsPanel({ onChanged }) {
    const [items, setItems] = useState([]);
    const [stats, setStats] = useState({ pending: 0, approved: 0, rejected: 0, withdrawn: 0 });
    const [filters, setFilters] = useState({ status: 'pending', search: '', page: 1 });
    const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [detail, setDetail] = useState({ open: false, data: null, loading: false });
    const [saving, setSaving] = useState(false);

    const loadContributions = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const result = await adminApi.getAdminCommunityContributions({ ...filters, limit: 20 });
            setItems(result.data || []);
            setStats(result.stats || {});
            setPagination(result.pagination || { page: 1, totalPages: 1, total: 0 });
        } catch (loadError) {
            setError(loadError.message);
        } finally {
            setLoading(false);
        }
    }, [filters]);

    useEffect(() => {
        const timer = setTimeout(loadContributions, 220);
        return () => clearTimeout(timer);
    }, [loadContributions]);

    const updateFilter = (field, value) => {
        setFilters((current) => ({ ...current, [field]: value, page: 1 }));
    };

    const openDetail = async (item) => {
        setDetail({ open: true, data: item, loading: true });
        try {
            const result = await adminApi.getAdminCommunityContribution(item.id);
            setDetail({ open: true, data: result.data || item, loading: false });
        } catch (detailError) {
            toast.error(detailError.message);
            setDetail({ open: false, data: null, loading: false });
        }
    };

    const reviewContribution = async (action, adminNote) => {
        if (!detail.data?.id) return;
        setSaving(true);
        try {
            const result = action === 'approve'
                ? await adminApi.approveAdminCommunityContribution(detail.data.id, adminNote)
                : await adminApi.rejectAdminCommunityContribution(detail.data.id, adminNote);
            toast.success(result.message || 'Đã xử lý quiz cộng đồng.');
            setDetail({ open: false, data: null, loading: false });
            await loadContributions();
            onChanged();
        } catch (reviewError) {
            toast.error(reviewError.message);
        } finally {
            setSaving(false);
        }
    };

    return (
        <section className="admin-section admin-community-section">
            <div className="admin-community-stats">
                <button type="button" className={filters.status === 'pending' ? 'is-active' : ''} onClick={() => updateFilter('status', 'pending')}>
                    <span>Chờ duyệt</span><strong>{formatNumber(stats.pending)}</strong>
                </button>
                <button type="button" className={filters.status === 'approved' ? 'is-active' : ''} onClick={() => updateFilter('status', 'approved')}>
                    <span>Đang công khai</span><strong>{formatNumber(stats.approved)}</strong>
                </button>
                <button type="button" className={filters.status === 'rejected' ? 'is-active' : ''} onClick={() => updateFilter('status', 'rejected')}>
                    <span>Cần chỉnh sửa</span><strong>{formatNumber(stats.rejected)}</strong>
                </button>
                <button type="button" className={filters.status === 'all' ? 'is-active' : ''} onClick={() => updateFilter('status', 'all')}>
                    <span>Tất cả lịch sử</span><strong>{formatNumber(Object.values(stats).reduce((sum, value) => sum + Number(value || 0), 0))}</strong>
                </button>
            </div>

            <div className="admin-toolbar admin-toolbar--single-line">
                <div className="admin-search">
                    <Search size={15} />
                    <input
                        value={filters.search}
                        onChange={(event) => updateFilter('search', event.target.value)}
                        placeholder="Tìm quiz, Giảng viên hoặc email..."
                    />
                </div>
                <button type="button" className="admin-btn admin-btn--secondary" onClick={loadContributions} disabled={loading}>
                    <RefreshCw size={15} /> Làm mới
                </button>
            </div>

            {error ? (
                <ErrorBlock message={error} onRetry={loadContributions} />
            ) : loading ? (
                <LoadingBlock label="Đang tải quiz cộng đồng..." />
            ) : items.length ? (
                <>
                    <div className="admin-table-wrap">
                        <table className="admin-table admin-community-table">
                            <thead>
                                <tr>
                                    <th>Quiz</th>
                                    <th>Giảng viên</th>
                                    <th>Nội dung</th>
                                    <th>Trạng thái</th>
                                    <th>Ngày gửi</th>
                                    <th>Thao tác</th>
                                </tr>
                            </thead>
                            <tbody>
                                {items.map((item) => (
                                    <tr key={item.id}>
                                        <td><div className="admin-community-quiz-cell"><strong>{item.title}</strong><span>{item.categoryName || 'Chưa phân loại'}</span></div></td>
                                        <td><div className="admin-community-teacher-cell"><strong>{item.teacherName}</strong><span>{item.teacherEmail}</span></div></td>
                                        <td><strong>{formatNumber(item.questionCount)} câu</strong><span className="admin-community-sub">{item.difficulty || 'medium'} · {item.duration || 0} phút</span></td>
                                        <td>
                                            <div className="admin-community-status-cell">
                                                <CommunityStatusBadge status={item.communityStatus} />
                                                {item.rewardGrantedAt && Number(item.rewardCredits) > 0 && (
                                                    <small><Sparkles size={11} /> +{formatNumber(item.rewardCredits)} credits</small>
                                                )}
                                            </div>
                                        </td>
                                        <td>{formatDate(item.submittedAt)}</td>
                                        <td>
                                            <button type="button" className="admin-icon-btn" onClick={() => openDetail(item)} title="Xem và kiểm duyệt" aria-label={`Xem quiz ${item.title}`}>
                                                <Eye size={15} />
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    {pagination.totalPages > 1 && (
                        <div className="admin-pagination">
                            <button
                                type="button"
                                className="admin-btn admin-btn--secondary"
                                disabled={pagination.page <= 1}
                                onClick={() => setFilters((current) => ({ ...current, page: current.page - 1 }))}
                            >
                                <ChevronLeft size={15} /> Trước
                            </button>
                            <span>Trang {formatNumber(pagination.page)} / {formatNumber(pagination.totalPages)} · {formatNumber(pagination.total)} quiz</span>
                            <button
                                type="button"
                                className="admin-btn admin-btn--secondary"
                                disabled={pagination.page >= pagination.totalPages}
                                onClick={() => setFilters((current) => ({ ...current, page: current.page + 1 }))}
                            >
                                Sau <ChevronRight size={15} />
                            </button>
                        </div>
                    )}
                </>
            ) : (
                <EmptyBlock icon={BookOpenCheck} title="Không có quiz phù hợp" description="Quiz do Giảng viên gửi duyệt sẽ xuất hiện tại đây." />
            )}

            {detail.open && (
                <CommunityContributionDetailModal
                    detail={detail.data}
                    loading={detail.loading}
                    saving={saving}
                    onClose={() => setDetail({ open: false, data: null, loading: false })}
                    onReview={reviewContribution}
                />
            )}
        </section>
    );
}

function InstitutionModal({ mode, institution, saving, onClose, onSubmit }) {
    const [form, setForm] = useState(() => ({
        name: institution?.name || '',
        shortName: institution?.shortName || institution?.short_name || '',
        institutionCode: institution?.institutionCode || institution?.institution_code || '',
        type: institution?.type || 'university',
        province: institution?.province || '',
        website: institution?.website || '',
        emailDomain: institution?.emailDomain || institution?.email_domain || '',
        status: institution?.status || 'active',
        source: institution?.source || 'admin',
        adminNote: institution?.adminNote || institution?.admin_note || '',
    }));

    const update = (field, value) => {
        setForm((current) => ({ ...current, [field]: value }));
    };

    const submit = (event) => {
        event.preventDefault();
        onSubmit(form);
    };

    return (
        <div className="admin-modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
            <form className="admin-modal admin-modal--wide" onSubmit={submit}>
                <div className="admin-modal__head">
                    <h3>{mode === 'create' ? 'Thêm cơ sở giáo dục' : 'Sửa cơ sở giáo dục'}</h3>
                    <button type="button" className="admin-icon-btn" onClick={onClose} aria-label="Đóng">
                        <X size={17} />
                    </button>
                </div>
                <div className="admin-modal__body">
                    <div className="admin-form-grid">
                        <div className="admin-field admin-field--full">
                            <label>Tên cơ sở</label>
                            <input className="admin-input" value={form.name} onChange={(event) => update('name', event.target.value)} required />
                        </div>
                        <div className="admin-field">
                            <label>Tên viết tắt</label>
                            <input className="admin-input" value={form.shortName} onChange={(event) => update('shortName', event.target.value)} />
                        </div>
                        <div className="admin-field">
                            <label>Mã cơ sở</label>
                            <input className="admin-input" value={form.institutionCode} onChange={(event) => update('institutionCode', event.target.value)} />
                        </div>
                        <div className="admin-field">
                            <label>Loại hình</label>
                            <select className="admin-select" value={form.type} onChange={(event) => update('type', event.target.value)}>
                                {Object.entries(INSTITUTION_TYPES).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                            </select>
                        </div>
                        <div className="admin-field">
                            <label>Trạng thái</label>
                            <select className="admin-select" value={form.status} onChange={(event) => update('status', event.target.value)}>
                                {Object.entries(INSTITUTION_STATUS).map(([key, meta]) => <option key={key} value={key}>{meta.label}</option>)}
                            </select>
                        </div>
                        <div className="admin-field">
                            <label>Tỉnh/thành phố</label>
                            <input className="admin-input" value={form.province} onChange={(event) => update('province', event.target.value)} />
                        </div>
                        <div className="admin-field">
                            <label>Domain email</label>
                            <input className="admin-input" value={form.emailDomain} onChange={(event) => update('emailDomain', event.target.value)} placeholder="dut.udn.vn" />
                        </div>
                        <div className="admin-field admin-field--full">
                            <label>Website</label>
                            <input className="admin-input" value={form.website} onChange={(event) => update('website', event.target.value)} placeholder="https://dut.udn.vn" />
                        </div>
                        <div className="admin-field">
                            <label>Nguồn dữ liệu</label>
                            <input className="admin-input" value={form.source} onChange={(event) => update('source', event.target.value)} />
                        </div>
                        <div className="admin-field admin-field--full">
                            <label>Ghi chú admin</label>
                            <textarea className="admin-textarea" value={form.adminNote} onChange={(event) => update('adminNote', event.target.value)} />
                        </div>
                    </div>
                </div>
                <div className="admin-modal__footer">
                    <button type="button" className="admin-btn admin-btn--secondary" onClick={onClose}>Hủy</button>
                    <button type="submit" className="admin-btn admin-btn--primary" disabled={saving}>
                        <Save size={15} />
                        {saving ? 'Đang lưu...' : 'Lưu cơ sở'}
                    </button>
                </div>
            </form>
        </div>
    );
}

function InstitutionsPanel({ onChanged }) {
    const [institutions, setInstitutions] = useState([]);
    const [filters, setFilters] = useState({ keyword: '', status: 'pending', type: 'all' });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [modal, setModal] = useState(null);
    const [saving, setSaving] = useState(false);
    const [actionId, setActionId] = useState(null);

    const loadInstitutions = useCallback(async () => {
        setLoading(true);
        try {
            const result = await adminApi.getAdminInstitutions(filters);
            setInstitutions(result.data || []);
            setError('');
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, [filters]);

    useEffect(() => {
        const timer = setTimeout(loadInstitutions, 220);
        return () => clearTimeout(timer);
    }, [loadInstitutions]);

    const updateFilter = (field, value) => {
        setFilters((current) => ({ ...current, [field]: value }));
    };

    const saveInstitution = async (form) => {
        setSaving(true);
        try {
            const result = modal.mode === 'create'
                ? await adminApi.createAdminInstitution(form)
                : await adminApi.updateAdminInstitution(modal.institution.id, form);
            toast.success(result.message || 'Đã lưu cơ sở giáo dục.');
            setModal(null);
            await loadInstitutions();
            onChanged();
        } catch (err) {
            toast.error(err.message);
        } finally {
            setSaving(false);
        }
    };

    const runInstitutionAction = async (institution, action) => {
        const promptText = action === 'reject'
            ? 'Nhập lý do từ chối cơ sở giáo dục này:'
            : 'Ghi chú admin (không bắt buộc):';
        const adminNote = window.prompt(promptText, '') ?? null;
        if (adminNote === null) return;

        setActionId(institution.id);
        try {
            let result;
            if (action === 'approve') result = await adminApi.approveAdminInstitution(institution.id, adminNote);
            if (action === 'reject') result = await adminApi.rejectAdminInstitution(institution.id, adminNote);
            if (action === 'deactivate') result = await adminApi.deactivateAdminInstitution(institution.id, adminNote);
            toast.success(result?.message || 'Đã cập nhật cơ sở giáo dục.');
            await loadInstitutions();
            onChanged();
        } catch (err) {
            toast.error(err.message);
        } finally {
            setActionId(null);
        }
    };

    return (
        <section className="admin-section">
            <div className="admin-toolbar admin-toolbar--single-line admin-toolbar--institutions">
                <div className="admin-toolbar__filters">
                    <div className="admin-search">
                        <Search size={15} />
                        <input value={filters.keyword} onChange={(event) => updateFilter('keyword', event.target.value)} placeholder="Tìm tên, viết tắt, tỉnh/thành, domain..." />
                    </div>
                    <select className="admin-select" value={filters.status} onChange={(event) => updateFilter('status', event.target.value)}>
                        <option value="all">Tất cả trạng thái</option>
                        {Object.entries(INSTITUTION_STATUS).map(([key, meta]) => <option key={key} value={key}>{meta.label}</option>)}
                    </select>
                    <select className="admin-select" value={filters.type} onChange={(event) => updateFilter('type', event.target.value)}>
                        <option value="all">Tất cả loại hình</option>
                        {Object.entries(INSTITUTION_TYPES).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                    </select>
                </div>
                <div className="admin-topbar__actions admin-toolbar__actions">
                    <button className="admin-btn admin-btn--secondary" onClick={loadInstitutions}>
                        <RefreshCw size={15} />
                        Làm mới
                    </button>
                    <button className="admin-btn admin-btn--primary" onClick={() => setModal({ mode: 'create', institution: null })}>
                        <Plus size={15} />
                        Thêm mới
                    </button>
                </div>
            </div>

            {error ? (
                <ErrorBlock message={error} onRetry={loadInstitutions} />
            ) : loading ? (
                <LoadingBlock label="Đang tải danh sách cơ sở giáo dục..." />
            ) : institutions.length ? (
                <div className="admin-table-wrap">
                    <table className="admin-table admin-institutions-table">
                        <thead>
                            <tr>
                                <th>Tên cơ sở</th>
                                <th>Tên viết tắt</th>
                                <th>Loại hình</th>
                                <th>Tỉnh/thành phố</th>
                                <th>Website</th>
                                <th>Domain email</th>
                                <th>Trạng thái</th>
                                <th>Ngày tạo</th>
                                <th>Hành động</th>
                            </tr>
                        </thead>
                        <tbody>
                            {institutions.map((institution) => (
                                <tr key={institution.id}>
                                    <td>
                                        <div className="admin-category-name">
                                            <strong>{institution.name}</strong>
                                            {(institution.suggestedByName || institution.suggested_by_name) && (
                                                <span>Đề xuất bởi {institution.suggestedByName || institution.suggested_by_name}</span>
                                            )}
                                        </div>
                                    </td>
                                    <td>{institution.shortName || institution.short_name || 'Chưa có'}</td>
                                    <td>{INSTITUTION_TYPES[institution.type] || institution.type}</td>
                                    <td>{institution.province || 'Chưa có'}</td>
                                    <td>
                                        {institution.website ? (
                                            <a href={institution.website} target="_blank" rel="noreferrer" className="admin-inline-link">
                                                Website <ExternalLink size={13} />
                                            </a>
                                        ) : 'Chưa có'}
                                    </td>
                                    <td>{institution.emailDomain || institution.email_domain || 'Chưa có'}</td>
                                    <td><InstitutionStatusBadge status={institution.status} /></td>
                                    <td>{formatDate(institution.createdAt || institution.created_at)}</td>
                                    <td>
                                        <div className="admin-row-actions admin-row-actions--compact">
                                            <button className="admin-icon-btn" onClick={() => setModal({ mode: 'edit', institution })} title="Sửa">
                                                <Edit3 size={15} />
                                            </button>
                                            {institution.status === 'pending' && (
                                                <>
                                                    <button className="admin-icon-btn admin-icon-btn--success" disabled={actionId === institution.id} onClick={() => runInstitutionAction(institution, 'approve')} title="Duyệt">
                                                        <CheckCircle2 size={15} />
                                                    </button>
                                                    <button className="admin-icon-btn admin-icon-btn--danger" disabled={actionId === institution.id} onClick={() => runInstitutionAction(institution, 'reject')} title="Từ chối">
                                                        <XCircle size={15} />
                                                    </button>
                                                </>
                                            )}
                                            {institution.status === 'active' && (
                                                <button className="admin-icon-btn admin-icon-btn--warning" disabled={actionId === institution.id} onClick={() => runInstitutionAction(institution, 'deactivate')} title="Vô hiệu hóa">
                                                    <EyeOff size={15} />
                                                </button>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            ) : (
                <EmptyBlock icon={School} title="Không có cơ sở giáo dục phù hợp" description="Thử đổi bộ lọc hoặc thêm cơ sở mới." />
            )}

            {modal && (
                <InstitutionModal
                    mode={modal.mode}
                    institution={modal.institution}
                    saving={saving}
                    onClose={() => setModal(null)}
                    onSubmit={saveInstitution}
                />
            )}
        </section>
    );
}

function VerificationLevelBadge({ level }) {
    const config = VERIFICATION_LEVEL[level] || VERIFICATION_LEVEL.low;
    return <span className={`admin-badge ${config.className}`}>{config.label}</span>;
}

function DomainMatchBadge({ status }) {
    const config = DOMAIN_MATCH_STATUS[status] || DOMAIN_MATCH_STATUS.unknown;
    return <span className={`admin-badge ${config.className}`}>{config.label}</span>;
}

function VerificationBreakdownCard({ breakdown }) {
    const data = breakdown || { score: 0, level: 'low', items: [] };
    return (
        <section className="admin-detail-card admin-detail-card--full admin-score-card">
            <div className="admin-score-head">
                <div>
                    <h4>Đánh giá xác thực của hệ thống</h4>
                    <p>{data.recommendation || 'Admin nên kiểm tra minh chứng trước khi quyết định.'}</p>
                </div>
                <div className="admin-score-value">
                    <strong>{data.score || 0}/100</strong>
                    <VerificationLevelBadge level={data.level} />
                </div>
            </div>
            <div className="admin-score-breakdown">
                {(data.items || []).map((item) => (
                    <div key={item.key} className={item.passed ? 'is-passed' : 'is-failed'}>
                        {item.passed ? <CheckCircle2 size={15} /> : <XCircle size={15} />}
                        <span>{item.label}</span>
                        <strong>+{item.points}/{item.maxPoints}</strong>
                    </div>
                ))}
            </div>
        </section>
    );
}

function RequestActionModal({ request, action, saving, onClose, onConfirm }) {
    const isApprove = action === 'approve';
    const isMoreInfo = action === 'more_info';
    const defaultApproveNote = 'Đã xác minh. Chào mừng bạn đến với EZQuizz.';
    const [note, setNote] = useState(() => (isApprove ? defaultApproveNote : ''));
    const title = isApprove ? 'Duyệt hồ sơ giảng viên' : isMoreInfo ? 'Yêu cầu bổ sung thông tin' : 'Từ chối hồ sơ';
    const noteLabel = isApprove ? 'Ghi chú duyệt' : isMoreInfo ? 'Nội dung cần bổ sung' : 'Lý do từ chối';
    const placeholder = isApprove
        ? 'Đã xác minh thông tin và cấp quyền giảng viên.'
        : isMoreInfo
            ? 'Ví dụ: vui lòng bổ sung giấy xác nhận công tác hoặc link hồ sơ trên website trường.'
            : 'Thông tin chưa đầy đủ hoặc chưa phù hợp.';

    useEffect(() => {
        setNote(isApprove ? defaultApproveNote : '');
    }, [action, defaultApproveNote, isApprove, request?.id]);

    const submit = (event) => {
        event.preventDefault();
        if (!isApprove && !note.trim()) {
            toast.error(isMoreInfo ? 'Vui lòng nhập nội dung cần bổ sung.' : 'Vui lòng nhập lý do từ chối.');
            return;
        }
        onConfirm(note);
    };

    return (
        <div className="admin-modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
            <form className="admin-modal" onSubmit={submit}>
                <div className="admin-modal__head">
                    <h3>{title}</h3>
                    <button type="button" className="admin-icon-btn" onClick={onClose} aria-label="Đóng">
                        <X size={17} />
                    </button>
                </div>
                <div className="admin-modal__body">
                    <div className="admin-request__identity">
                        <div className="admin-avatar">
                            {getAvatarUrl(request.teacherAvatar) ? <img src={getAvatarUrl(request.teacherAvatar)} alt={request.full_name || request.fullName} /> : getInitial(request.full_name || request.fullName)}
                        </div>
                        <div>
                            <strong>{request.full_name || request.fullName}</strong>
                            <span>{request.work_email || request.email}</span>
                        </div>
                    </div>
                    <div className="admin-field">
                        <label>{noteLabel}</label>
                        <textarea
                            className="admin-textarea"
                            value={note}
                            onChange={(event) => setNote(event.target.value)}
                            placeholder={placeholder}
                        />
                    </div>
                    {isApprove && (
                        <div className="admin-alert">
                            <div>
                                <strong>Tài khoản sẽ được tạo hoặc kích hoạt</strong>
                                <span>Hệ thống sẽ gửi email thông báo duyệt kèm liên kết thiết lập mật khẩu cho tài khoản mới nếu mailer đã cấu hình.</span>
                            </div>
                        </div>
                    )}
                </div>
                <div className="admin-modal__footer">
                    <button type="button" className="admin-btn admin-btn--secondary" onClick={onClose}>Hủy</button>
                    <button
                        type="submit"
                        className={`admin-btn ${isApprove ? 'admin-btn--success' : isMoreInfo ? 'admin-btn--warning' : 'admin-btn--danger'}`}
                        disabled={saving}
                    >
                        {isApprove ? <CheckCircle2 size={15} /> : isMoreInfo ? <Send size={15} /> : <XCircle size={15} />}
                        {saving ? 'Đang xử lý...' : isApprove ? 'Xác nhận duyệt' : isMoreInfo ? 'Gửi yêu cầu' : 'Xác nhận từ chối'}
                    </button>
                </div>
            </form>
        </div>
    );
}

function RequestDetailModal({ request, loading, onClose, onAction }) {
    const evidenceUrl = toBackendUrl(request?.evidence_file_url || request?.evidenceFileUrl);
    const profileUrl = request?.public_profile_url || request?.publicProfileUrl;
    const selectedInstitution = request?.selectedInstitution || {};
    const institutionName = request?.institutionNameSnapshot || request?.institution_name_snapshot || selectedInstitution.name || request?.institution;
    const institutionDomain = request?.institutionDomainSnapshot || request?.institution_domain_snapshot || selectedInstitution.emailDomain || selectedInstitution.email_domain;
    const emailDomain = request?.emailDomain || request?.institution_domain || (request?.work_email || request?.email || '').split('@')[1] || '';
    const breakdown = request?.verificationBreakdown || request?.verification_breakdown;

    const detailGroups = request ? [
        {
            title: 'Thông tin cá nhân',
            rows: [
                ['Họ và tên', request.full_name],
                ['Số điện thoại', request.phone || 'Chưa có'],
                ['Email công tác', request.work_email || request.email],
                ['Trạng thái xác minh email', request.email_verified ? 'Đã xác minh OTP' : 'Chưa xác minh'],
            ],
        },
        {
            title: 'Cơ sở giáo dục',
            rows: [
                ['Cơ sở đã chọn', institutionName || 'Chưa có'],
                ['Tên viết tắt', selectedInstitution.shortName || selectedInstitution.short_name || 'Chưa có'],
                ['Website trường', selectedInstitution.website ? (
                    <a href={selectedInstitution.website} target="_blank" rel="noreferrer">{selectedInstitution.website} <ExternalLink size={14} /></a>
                ) : 'Chưa có'],
                ['Domain cơ sở giáo dục', institutionDomain || 'Chưa có'],
                ['Domain email người đăng ký', emailDomain || 'Chưa xác định'],
                ['Đối chiếu domain', <DomainMatchBadge status={request.domainMatchStatus} />],
            ],
        },
        {
            title: 'Thông tin chuyên môn',
            rows: [
                ['Khoa / Bộ môn', request.department || 'Chưa có'],
                ['Mã giảng viên', request.teacher_code || 'Không cung cấp'],
                ['Trình độ chuyên môn', request.academic_degree || 'Chưa có'],
                ['Vị trí công tác', request.position || 'Chưa có'],
                ['Lĩnh vực giảng dạy', request.teaching_fields || 'Chưa có'],
            ],
        },
    ] : [];

    return (
        <div className="admin-modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
            <div className="admin-modal admin-modal--wide">
                <div className="admin-modal__head">
                    <h3>Chi tiết hồ sơ xác minh</h3>
                    <button type="button" className="admin-icon-btn" onClick={onClose} aria-label="Đóng">
                        <X size={17} />
                    </button>
                </div>
                {loading ? (
                    <div className="admin-modal__body">
                        <LoadingBlock label="Đang tải chi tiết hồ sơ..." />
                    </div>
                ) : request ? (
                    <>
                        <div className="admin-modal__body">
                            <div className="admin-detail-summary">
                                <div className="admin-request__identity">
                                    <div className="admin-avatar">{getInitial(request.full_name)}</div>
                                    <div>
                                        <strong>{request.full_name}</strong>
                                        <span>{request.work_email || request.email}</span>
                                    </div>
                                </div>
                                <div className="admin-detail-badges">
                                    <RequestStatusBadge status={request.status} />
                                </div>
                            </div>

                            <div className="admin-detail-grid">
                                {detailGroups.map((group) => (
                                    <section key={group.title} className="admin-detail-card">
                                        <h4>{group.title}</h4>
                                        {group.rows.map(([label, value]) => (
                                            <div key={label}>
                                                <span>{label}</span>
                                                <strong>{value}</strong>
                                            </div>
                                        ))}
                                    </section>
                                ))}
                            </div>

                            <VerificationBreakdownCard breakdown={breakdown} />

                            <section className="admin-detail-card admin-detail-card--full">
                                <h4>Minh chứng và lý do</h4>
                                <div>
                                    <span>File minh chứng</span>
                                    <strong>
                                        {evidenceUrl ? (
                                            <a href={evidenceUrl} target="_blank" rel="noreferrer">
                                                Xem hoặc tải tài liệu <ExternalLink size={14} />
                                            </a>
                                        ) : 'Không có file'}
                                    </strong>
                                </div>
                                <div>
                                    <span>Link hồ sơ công khai</span>
                                    <strong>
                                        {profileUrl ? (
                                            <a href={profileUrl} target="_blank" rel="noreferrer">
                                                Mở hồ sơ công khai <ExternalLink size={14} />
                                            </a>
                                        ) : 'Không cung cấp'}
                                    </strong>
                                </div>
                                <div>
                                    <span>Lý do yêu cầu tài khoản</span>
                                    <strong>{request.reason || 'Không có'}</strong>
                                </div>
                            </section>
                            <section className="admin-detail-card admin-detail-card--full admin-admin-note-card">
                                <h4>Xử lý của admin</h4>
                                <div>
                                    <span>Trạng thái hiện tại</span>
                                    <strong><RequestStatusBadge status={request.status} /></strong>
                                </div>
                                <div>
                                    <span>Ghi chú admin</span>
                                    <strong>{request.admin_note || request.review_note || 'Chưa có'}</strong>
                                </div>
                                <div>
                                    <span>Gợi ý xử lý</span>
                                    <strong>{breakdown?.recommendation || 'Kiểm tra minh chứng, domain email và thông tin chuyên môn trước khi xử lý.'}</strong>
                                </div>
                            </section>
                        </div>
                        {['pending', 'under_review', 'need_more_info'].includes(request.status) && (
                            <div className="admin-modal__footer">
                                <button className="admin-btn admin-btn--success" onClick={() => onAction('approve', request)}>
                                    <CheckCircle2 size={15} /> Duyệt
                                </button>
                                <button className="admin-btn admin-btn--warning" onClick={() => onAction('more_info', request)}>
                                    <Send size={15} /> Yêu cầu bổ sung
                                </button>
                                <button className="admin-btn admin-btn--danger" onClick={() => onAction('reject', request)}>
                                    <XCircle size={15} /> Từ chối
                                </button>
                            </div>
                        )}
                    </>
                ) : (
                    <div className="admin-modal__body">
                        <EmptyBlock icon={ClipboardCheck} title="Không tìm thấy hồ sơ" description="Hồ sơ có thể đã bị xóa hoặc không còn tồn tại." />
                    </div>
                )}
            </div>
        </div>
    );
}

function PaymentJsonBlock({ title, data }) {
    if (!data) return null;
    return (
        <details className="admin-payment-json">
            <summary>{title}</summary>
            <pre>{JSON.stringify(data, null, 2)}</pre>
        </details>
    );
}

function PaymentDetailModal({ detail, loading, onClose }) {
    const payment = detail?.payment;
    const teacher = detail?.teacher;
    const plan = detail?.plan;
    const subscription = detail?.subscriptionActivated;
    const creditGrants = detail?.creditGrants || [];

    const copyOrderId = async () => {
        if (!payment?.orderId) return;
        try {
            await navigator.clipboard?.writeText(payment.orderId);
            toast.success('Đã copy mã giao dịch.');
        } catch {
            toast.info(payment.orderId);
        }
    };

    return (
        <div className="admin-modal-backdrop" onClick={(event) => event.target === event.currentTarget && onClose()}>
            <div className="admin-modal admin-modal--wide admin-payment-modal">
                <div className="admin-modal__head">
                    <h3>Chi tiết giao dịch</h3>
                    <button className="admin-icon-btn" onClick={onClose} aria-label="Đóng">
                        <X size={17} />
                    </button>
                </div>
                {loading ? (
                    <div className="admin-modal__body">
                        <LoadingBlock label="Đang tải chi tiết giao dịch..." />
                    </div>
                ) : payment ? (
                    <div className="admin-modal__body">
                        <div className="admin-detail-summary">
                            <div>
                                <strong>{payment.orderId}</strong>
                                <span>{payment.providerTransactionId || 'Chưa có provider transaction id'}</span>
                            </div>
                            <div className="admin-detail-badges">
                                <PaymentStatusBadge status={payment.status} />
                                <button className="admin-btn admin-btn--secondary" onClick={copyOrderId}>
                                    <Copy size={14} />
                                    Copy order id
                                </button>
                            </div>
                        </div>

                        <div className="admin-detail-grid">
                            <section className="admin-detail-card">
                                <h4>Giao dịch</h4>
                                <div><span>Số tiền</span><strong>{formatMoney(payment.amount)}</strong></div>
                                <div><span>Provider</span><strong>{payment.provider}</strong></div>
                                <div><span>Ngày tạo</span><strong>{formatDate(payment.createdAt)}</strong></div>
                                <div><span>Ngày thanh toán</span><strong>{formatDate(payment.paidAt)}</strong></div>
                            </section>
                            <section className="admin-detail-card">
                                <h4>Giảng viên</h4>
                                <div><span>Họ tên</span><strong>{teacher?.name || 'Không có dữ liệu'}</strong></div>
                                <div><span>Email</span><strong>{teacher?.email || 'Không có dữ liệu'}</strong></div>
                                <div><span>Trạng thái</span><strong>{teacher?.status || 'Không có dữ liệu'}</strong></div>
                            </section>
                            <section className="admin-detail-card">
                                <h4>Gói dịch vụ</h4>
                                <div><span>Tên gói</span><strong>{plan?.name || 'Không có dữ liệu'}</strong></div>
                                <div><span>Mã gói</span><strong>{plan?.code || 'Không có dữ liệu'}</strong></div>
                                <div><span>AI Credits</span><strong>{formatNumber(plan?.aiCreditsPerMonth)}</strong></div>
                            </section>
                            <section className="admin-detail-card">
                                <h4>Subscription</h4>
                                <div><span>Trạng thái</span><strong>{subscription?.status || 'Không có dữ liệu'}</strong></div>
                                <div><span>Bắt đầu</span><strong>{formatDate(subscription?.startedAt)}</strong></div>
                                <div><span>Hết hạn</span><strong>{formatDate(subscription?.expiresAt)}</strong></div>
                            </section>
                            <section className="admin-detail-card">
                                <h4>Credit grant</h4>
                                {creditGrants.length ? creditGrants.map((grant) => (
                                    <div key={grant.id}>
                                        <span>{formatDate(grant.createdAt)}</span>
                                        <strong>+{formatNumber(grant.amount)} credits, còn lại {formatNumber(grant.balanceAfter)}</strong>
                                    </div>
                                )) : (
                                    <div><span>Dữ liệu</span><strong>Không có dữ liệu</strong></div>
                                )}
                            </section>
                            <section className="admin-detail-card admin-detail-card--full">
                                <h4>Provider raw data</h4>
                                <PaymentJsonBlock title="Raw request" data={payment.rawRequest} />
                                <PaymentJsonBlock title="Raw response" data={payment.rawResponse} />
                                <PaymentJsonBlock title="Raw callback" data={payment.rawCallback} />
                                {!payment.rawRequest && !payment.rawResponse && !payment.rawCallback && (
                                    <div><span>Dữ liệu</span><strong>Không có dữ liệu</strong></div>
                                )}
                            </section>
                        </div>
                    </div>
                ) : (
                    <div className="admin-modal__body">
                        <EmptyBlock icon={CreditCard} title="Không tìm thấy giao dịch" description="Giao dịch có thể đã bị xóa hoặc không còn tồn tại." />
                    </div>
                )}
            </div>
        </div>
    );
}

function PaymentsPanel() {
    const initialFilters = { keyword: '', status: 'all', provider: 'all', planCode: 'all', fromDate: '', toDate: '', sort: 'newest' };
    const [summary, setSummary] = useState(null);
    const [payments, setPayments] = useState([]);
    const [filters, setFilters] = useState(initialFilters);
    const [pagination, setPagination] = useState({ page: 1, limit: 12, total: 0, totalPages: 1 });
    const [loading, setLoading] = useState(true);
    const [summaryLoading, setSummaryLoading] = useState(true);
    const [error, setError] = useState('');
    const [detail, setDetail] = useState({ open: false, data: null, loading: false });

    const loadSummary = useCallback(async () => {
        setSummaryLoading(true);
        try {
            const result = await adminApi.getAdminPaymentSummary();
            setSummary(result.summary || null);
        } catch (err) {
            setSummary(null);
        } finally {
            setSummaryLoading(false);
        }
    }, []);

    const loadPayments = useCallback(async () => {
        setLoading(true);
        try {
            const result = await adminApi.getAdminPayments({
                ...filters,
                page: pagination.page,
                limit: pagination.limit,
            });
            setPayments(result.payments || []);
            setPagination((current) => ({
                ...current,
                ...(result.pagination || {}),
            }));
            setError('');
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, [filters, pagination.limit, pagination.page]);

    useEffect(() => {
        loadSummary();
    }, [loadSummary]);

    useEffect(() => {
        loadPayments();
    }, [loadPayments]);

    const updateFilter = (field, value) => {
        setFilters((current) => ({ ...current, [field]: value }));
        setPagination((current) => ({ ...current, page: 1 }));
    };

    const resetFilters = () => {
        setFilters(initialFilters);
        setPagination((current) => ({ ...current, page: 1 }));
    };

    const openDetail = async (payment) => {
        setDetail({ open: true, data: null, loading: true });
        try {
            const result = await adminApi.getAdminPaymentDetail(payment.id);
            setDetail({ open: true, data: result, loading: false });
        } catch (err) {
            toast.error(err.message);
            setDetail({ open: true, data: null, loading: false });
        }
    };

    const refreshAll = () => {
        loadSummary();
        loadPayments();
    };

    const summaryData = summary || {};
    const summaryCards = [
        { label: 'Thành công', value: formatNumber(summaryData.successTransactions), icon: CheckCircle2, tone: 'tone-green' },
        { label: 'Chờ xử lý', value: formatNumber(summaryData.pendingTransactions), icon: Clock3, tone: 'tone-amber' },
        { label: 'Thất bại', value: formatNumber(summaryData.failedTransactions), icon: XCircle, tone: 'tone-rose' },
        { label: 'Teacher Pro', value: formatNumber(summaryData.teacherProSubscriptions), icon: GraduationCap, tone: 'tone-violet' },
        { label: 'Organization', value: formatNumber(summaryData.organizationSubscriptions), icon: School, tone: 'tone-cyan' },
    ];

    return (
        <section className="admin-section">
            <div className="admin-stat-grid admin-payment-stat-grid">
                {summaryCards.map((card, index) => {
                    const Icon = card.icon;
                    return (
                        <div className="admin-stat" key={index}>
                            <div className="admin-stat__top">
                                <div>
                                    <div className="admin-stat__label">{card.label}</div>
                                    <div className="admin-stat__value">{summaryLoading ? '...' : card.value}</div>
                                </div>
                                <div className={`admin-stat__icon ${card.tone}`}>
                                    <Icon size={23} />
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>

            <div className="admin-toolbar admin-toolbar--payments">
                <div className="admin-toolbar__row">
                    <div className="admin-search">
                        <Search size={15} />
                        <input
                            value={filters.keyword}
                            onChange={(event) => updateFilter('keyword', event.target.value)}
                            placeholder="Tìm giảng viên, email, mã giao dịch..."
                        />
                    </div>
                </div>
                <div className="admin-toolbar__row admin-toolbar__filters">
                    <select className="admin-select" value={filters.status} onChange={(event) => updateFilter('status', event.target.value)}>
                        <option value="all">Tất cả trạng thái</option>
                        <option value="success">Thành công</option>
                        <option value="pending">Chờ xử lý</option>
                        <option value="failed">Thất bại</option>
                        <option value="cancelled">Đã hủy</option>
                    </select>
                    <select className="admin-select" value={filters.provider} onChange={(event) => updateFilter('provider', event.target.value)}>
                        <option value="all">Tất cả provider</option>
                        <option value="zalopay">ZaloPay</option>
                    </select>
                    <select className="admin-select" value={filters.planCode} onChange={(event) => updateFilter('planCode', event.target.value)}>
                        <option value="all">Tất cả gói</option>
                        <option value="teacher_pro">Teacher Pro</option>
                        <option value="organization">Organization</option>
                        <option value="free">Free</option>
                    </select>
                    <input className="admin-input admin-date-input" type="date" value={filters.fromDate} onChange={(event) => updateFilter('fromDate', event.target.value)} />
                    <input className="admin-input admin-date-input" type="date" value={filters.toDate} onChange={(event) => updateFilter('toDate', event.target.value)} />
                    <select className="admin-select" value={filters.sort} onChange={(event) => updateFilter('sort', event.target.value)}>
                        <option value="newest">Mới nhất</option>
                        <option value="oldest">Cũ nhất</option>
                        <option value="paid_newest">Thanh toán mới nhất</option>
                        <option value="amount_desc">Số tiền giảm dần</option>
                        <option value="amount_asc">Số tiền tăng dần</option>
                    </select>
                    <div className="admin-toolbar__actions">
                        <button className="admin-btn admin-btn--secondary" onClick={resetFilters}>Reset</button>
                        <button className="admin-btn admin-btn--secondary" onClick={refreshAll}>
                            <RefreshCw size={15} />
                            Làm mới
                        </button>
                    </div>
                </div>
            </div>

            {error ? (
                <ErrorBlock message={error} onRetry={loadPayments} />
            ) : loading ? (
                <LoadingBlock label="Đang tải danh sách giao dịch..." />
            ) : payments.length ? (
                <>
                    <div className="admin-table-wrap">
                        <table className="admin-table admin-payments-table">
                            <thead>
                                <tr>
                                    <th>Mã giao dịch</th>
                                    <th>Giảng viên</th>
                                    <th>Gói</th>
                                    <th>Số tiền</th>
                                    <th>Provider</th>
                                    <th>Trạng thái</th>
                                    <th>Ngày tạo</th>
                                    <th>Ngày thanh toán</th>
                                    <th>Hành động</th>
                                </tr>
                            </thead>
                            <tbody>
                                {payments.map((payment) => (
                                    <tr key={payment.id}>
                                        <td>
                                            <div className="admin-payment-id-cell" title={payment.providerTransactionId ? `Provider ID: ${payment.providerTransactionId}` : 'Chưa có Provider ID'}>
                                                <strong>{payment.orderId.substring(0, 20)}...</strong>
                                                <button className="admin-icon-btn admin-icon-btn--small" onClick={(e) => { e.stopPropagation(); navigator.clipboard.writeText(payment.orderId); toast.success('Đã copy Mã giao dịch') }} title="Copy mã giao dịch">
                                                    <Copy size={13} />
                                                </button>
                                            </div>
                                        </td>
                                        <td>
                                            <div className="admin-user">
                                                <div className="admin-avatar">
                                                    {getAvatarUrl(payment.teacherAvatar) ? <img src={getAvatarUrl(payment.teacherAvatar)} alt={payment.teacherName} /> : getInitial(payment.teacherName)}
                                                </div>
                                                <div>
                                                    <strong>{payment.teacherName}</strong>
                                                    <span>{payment.teacherEmail}</span>
                                                </div>
                                            </div>
                                        </td>
                                        <td>
                                            <strong>{payment.planName}</strong>
                                            <span className="admin-payment-sub">{payment.planCode}</span>
                                        </td>
                                        <td className="admin-payment-money">{formatMoney(payment.amount)}</td>
                                        <td>{payment.provider}</td>
                                        <td><PaymentStatusBadge status={payment.status} /></td>
                                        <td>{formatDate(payment.createdAt)}</td>
                                        <td>{formatDate(payment.paidAt)}</td>
                                        <td>
                                            <button className="admin-icon-btn" onClick={() => openDetail(payment)} title="Xem chi tiết" aria-label="Xem chi tiết giao dịch">
                                                <Eye size={15} />
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    <div className="admin-pagination">
                        <button
                            className="admin-btn admin-btn--secondary"
                            disabled={pagination.page <= 1}
                            onClick={() => setPagination((current) => ({ ...current, page: Math.max(1, current.page - 1) }))}
                        >
                            Trước
                        </button>
                        <span>Trang {formatNumber(pagination.page)} / {formatNumber(pagination.totalPages || 1)}</span>
                        <button
                            className="admin-btn admin-btn--secondary"
                            disabled={pagination.page >= (pagination.totalPages || 1)}
                            onClick={() => setPagination((current) => ({ ...current, page: current.page + 1 }))}
                        >
                            Sau
                        </button>
                    </div>
                </>
            ) : (
                <EmptyBlock icon={CreditCard} title="Chưa phát sinh giao dịch" description="Các giao dịch thanh toán của giảng viên sẽ hiển thị tại đây." />
            )}

            {detail.open && (
                <PaymentDetailModal
                    detail={detail.data}
                    loading={detail.loading}
                    onClose={() => setDetail({ open: false, data: null, loading: false })}
                />
            )}
        </section>
    );
}

function RequestsPanel({ onChanged }) {
    const [requests, setRequests] = useState([]);
    const [filters, setFilters] = useState({ status: 'pending', verificationLevel: 'all', keyword: '' });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [modal, setModal] = useState(null);
    const [detail, setDetail] = useState({ open: false, request: null, loading: false });
    const [saving, setSaving] = useState(false);

    const loadRequests = useCallback(async ({ silent = false } = {}) => {
        if (!silent) setLoading(true);
        try {
            const result = await adminApi.getAdminTeacherRequests(filters);
            setRequests(result || []);
            setError('');
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, [filters]);

    useEffect(() => {
        loadRequests();
    }, [loadRequests]);

    useEffect(() => {
        const unsubscribe = adminApi.subscribeTeacherRequestUpdates(
            () => {
                loadRequests({ silent: true });
                onChanged();
            },
            () => { }
        );
        const fallback = setInterval(() => {
            loadRequests({ silent: true });
        }, 15000);

        return () => {
            unsubscribe();
            clearInterval(fallback);
        };
    }, [loadRequests, onChanged]);

    const updateFilter = (field, value) => {
        setFilters((current) => ({ ...current, [field]: value }));
    };

    const openDetail = async (request) => {
        setDetail({ open: true, request, loading: true });
        try {
            const result = await adminApi.getAdminTeacherRequest(request.id);
            setDetail({ open: true, request: result.data || result, loading: false });
        } catch (err) {
            toast.error(err.message);
            setDetail({ open: true, request, loading: false });
        }
    };

    const openAction = (action, request) => {
        setDetail((current) => ({ ...current, open: false }));
        setModal({ action, request });
    };

    const confirmAction = async (note) => {
        setSaving(true);
        try {
            let result;
            if (modal.action === 'approve') {
                result = await adminApi.approveAdminTeacherRequest(modal.request.id, note);
            } else if (modal.action === 'more_info') {
                result = await adminApi.requestMoreInfoTeacherRequest(modal.request.id, note);
            } else {
                result = await adminApi.rejectAdminTeacherRequest(modal.request.id, note);
            }
            const emailText = result.emailSent === false ? ' Email chưa gửi được, có thể gửi lại sau.' : '';
            toast.success(`${result.message || 'Hoàn tất yêu cầu.'}${emailText}`);
            setModal(null);
            await loadRequests();
            onChanged();
        } catch (err) {
            toast.error(err.message);
        } finally {
            setSaving(false);
        }
    };

    return (
        <section className="admin-section">
            <div className="admin-toolbar admin-toolbar--single-line">
                <div className="admin-toolbar__filters">
                    <div className="admin-search">
                        <Search size={15} />
                        <input
                            value={filters.keyword}
                            onChange={(event) => updateFilter('keyword', event.target.value)}
                            placeholder="Tìm theo tên, email, đơn vị..."
                        />
                    </div>
                    <select className="admin-select" value={filters.status} onChange={(event) => updateFilter('status', event.target.value)}>
                        <option value="all">Tất cả trạng thái</option>
                        <option value="pending">Chờ xét duyệt</option>
                        <option value="under_review">Đang xem xét</option>
                        <option value="need_more_info">Cần bổ sung</option>
                        <option value="approved">Đã duyệt</option>
                        <option value="rejected">Đã từ chối</option>
                    </select>
                    <select className="admin-select" value={filters.verificationLevel} onChange={(event) => updateFilter('verificationLevel', event.target.value)}>
                        <option value="all">Tất cả mức tin cậy</option>
                        <option value="high">Cao</option>
                        <option value="medium">Trung bình</option>
                        <option value="low">Thấp</option>
                    </select>
                </div>
                <button className="admin-btn admin-btn--secondary" onClick={() => loadRequests()}>
                    <RefreshCw size={15} />
                    Làm mới
                </button>
            </div>

            {error ? (
                <ErrorBlock message={error} onRetry={loadRequests} />
            ) : loading ? (
                <LoadingBlock label="Đang tải hồ sơ xác minh giảng viên..." />
            ) : requests.length ? (
                <div className="admin-table-wrap">
                    <table className="admin-table admin-teacher-request-table">
                        <thead>
                            <tr>
                                <th>Họ tên</th>
                                <th>Email công tác</th>
                                <th>Trường / Đơn vị</th>
                                <th>Trình độ</th>
                                <th>Vị trí</th>
                                <th>Điểm xác thực</th>
                                <th>Mức độ tin cậy</th>
                                <th>Trạng thái</th>
                                <th>Ngày gửi</th>
                                <th>Hành động</th>
                            </tr>
                        </thead>
                        <tbody>
                            {requests.map((request) => (
                                <tr key={request.id}>
                                    <td>
                                        <div className="admin-request__identity">
                                            <div className="admin-avatar">
                                                {getAvatarUrl(request.teacherAvatar) ? <img src={getAvatarUrl(request.teacherAvatar)} alt={request.full_name} /> : getInitial(request.full_name)}
                                            </div>
                                            <div>
                                                <strong>{request.full_name}</strong>
                                                <span>{request.department || 'Chưa có khoa/bộ môn'}</span>
                                            </div>
                                        </div>
                                    </td>
                                    <td>{request.work_email || request.email}</td>
                                    <td>{request.institutionNameSnapshot || request.institution_name_snapshot || request.institution}</td>
                                    <td>{request.academic_degree || 'Chưa có'}</td>
                                    <td>{request.position || 'Chưa có'}</td>
                                    <td><strong>{formatNumber(request.verification_score)}/100</strong></td>
                                    <td><VerificationLevelBadge level={request.verification_level} /></td>
                                    <td><RequestStatusBadge status={request.status} /></td>
                                    <td>{formatDate(request.created_at || request.submitted_at)}</td>
                                    <td>
                                        <div className="admin-row-actions admin-row-actions--compact">
                                            <button className="admin-icon-btn" onClick={() => openDetail(request)} title="Xem chi tiết">
                                                <Eye size={15} />
                                            </button>
                                            {['pending', 'under_review', 'need_more_info'].includes(request.status) && (
                                                <>
                                                    <button className="admin-icon-btn admin-icon-btn--success" onClick={() => openAction('approve', request)} title="Duyệt">
                                                        <CheckCircle2 size={15} />
                                                    </button>
                                                    <button className="admin-icon-btn admin-icon-btn--warning" onClick={() => openAction('more_info', request)} title="Yêu cầu bổ sung">
                                                        <Send size={15} />
                                                    </button>
                                                    <button className="admin-icon-btn admin-icon-btn--danger" onClick={() => openAction('reject', request)} title="Từ chối">
                                                        <XCircle size={15} />
                                                    </button>
                                                </>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            ) : (
                <EmptyBlock icon={ClipboardCheck} title="Không có hồ sơ phù hợp" description="Các hồ sơ xác minh mới sẽ xuất hiện tại đây." />
            )}

            {detail.open && (
                <RequestDetailModal
                    request={detail.request}
                    loading={detail.loading}
                    onClose={() => setDetail({ open: false, request: null, loading: false })}
                    onAction={openAction}
                />
            )}

            {modal && (
                <RequestActionModal
                    request={modal.request}
                    action={modal.action}
                    saving={saving}
                    onClose={() => setModal(null)}
                    onConfirm={confirmAction}
                />
            )}
        </section>
    );
}

export default function AdminDashboard({ initialTab = 'overview' }) {
    const { user } = useAuth();
    const [searchParams, setSearchParams] = useSearchParams();
    const getValidTab = useCallback((tab) => TABS.some((item) => item.key === tab) ? tab : null, []);
    const [activeTab, setActiveTab] = useState(() => getValidTab(searchParams.get('tab')) || initialTab);
    const [dashboard, setDashboard] = useState(EMPTY_DASHBOARD);
    const [dashboardLoading, setDashboardLoading] = useState(true);
    const [dashboardError, setDashboardError] = useState('');

    const loadDashboard = useCallback(async () => {
        setDashboardLoading(true);
        try {
            const result = await adminApi.getAdminDashboard();
            setDashboard(normalizeDashboard(result));
            setDashboardError('');
        } catch (err) {
            setDashboardError(err.message);
        } finally {
            setDashboardLoading(false);
        }
    }, []);

    useEffect(() => {
        loadDashboard();
    }, [loadDashboard]);

    useEffect(() => {
        const tabFromUrl = getValidTab(searchParams.get('tab'));
        if (searchParams.get('tab') && !tabFromUrl) {
            const nextParams = new URLSearchParams(searchParams);
            nextParams.set('tab', 'overview');
            setSearchParams(nextParams, { replace: true });
            return;
        }
        if (tabFromUrl && tabFromUrl !== activeTab) {
            setActiveTab(tabFromUrl);
        }
    }, [activeTab, getValidTab, searchParams, setSearchParams]);

    const handleTabChange = useCallback((tab) => {
        const validTab = getValidTab(tab) || 'overview';
        setActiveTab(validTab);
        const nextParams = new URLSearchParams(searchParams);
        nextParams.set('tab', validTab);
        setSearchParams(nextParams, { replace: true });
    }, [getValidTab, searchParams, setSearchParams]);

    const currentTab = TABS.find((tab) => tab.key === activeTab) || TABS[0];
    const pendingCommunityContributions = dashboard.stats.pendingCommunityContributions || 0;

    return (
        <main className="admin-portal">
            <div className="admin-layout">
                <aside className="admin-sidebar">
                    <div className="admin-brand">
                        <div className="admin-brand__eyebrow">
                            <Shield size={14} />
                            Admin Portal
                        </div>
                        <h1>EZQuizzz Admin</h1>
                        <p>Quản trị người dùng, danh mục và luồng cấp quyền giảng viên.</p>
                    </div>
                    <nav className="admin-nav" aria-label="Admin portal">
                        {TABS.map((tab) => {
                            const Icon = tab.icon;
                            const badge = tab.key === 'community' ? pendingCommunityContributions : 0;
                            return (
                                <button
                                    key={tab.key}
                                    className={activeTab === tab.key ? 'is-active' : ''}
                                    onClick={() => handleTabChange(tab.key)}
                                >
                                    <span className="admin-nav__label">
                                        <Icon size={18} />
                                        {tab.label}
                                    </span>
                                    {badge > 0 && <span className="admin-nav__badge">{formatNumber(badge)}</span>}
                                </button>
                            );
                        })}
                    </nav>
                    <div className="admin-sidebar__foot">
                        <strong>{user?.name || 'Quản trị viên'}</strong>
                        <br />
                        Phiên quản trị đang dùng dữ liệu thật từ MySQL.
                    </div>
                </aside>

                <div className="admin-main">
                    <div className="admin-topbar">
                        <div>
                            <h2>{currentTab.label}</h2>
                            <p>
                                {activeTab === 'overview' && 'Theo dõi sức khỏe vận hành của hệ thống.'}
                                {activeTab === 'users' && 'Khóa hoặc mở tài khoản học viên và giảng viên.'}
                                {activeTab === 'categories' && 'Thêm, sửa, ẩn hoặc xóa danh mục hệ thống.'}
                                {activeTab === 'community' && 'Kiểm tra nội dung trước khi công khai quiz miễn phí cho cộng đồng.'}
                                {activeTab === 'payments' && 'Theo dõi doanh thu, trạng thái giao dịch và callback từ cổng thanh toán.'}
                            </p>
                        </div>
                        {activeTab !== 'payments' && activeTab !== 'community' && (
                            <div className="admin-topbar__actions">
                                <button className="admin-btn admin-btn--secondary" onClick={loadDashboard} disabled={dashboardLoading}>
                                    <RefreshCw size={15} />
                                    Cập nhật số liệu
                                </button>
                            </div>
                        )}
                    </div>

                    {activeTab === 'overview' && (
                        <OverviewPanel
                            dashboard={dashboard}
                            loading={dashboardLoading}
                            error={dashboardError}
                            onRefresh={loadDashboard}
                        />
                    )}
                    {activeTab === 'users' && <UsersPanel onChanged={loadDashboard} />}
                    {activeTab === 'categories' && <CategoriesPanel onChanged={loadDashboard} />}
                    {activeTab === 'community' && <CommunityContributionsPanel onChanged={loadDashboard} />}
                    {activeTab === 'payments' && <PaymentsPanel />}
                </div>
            </div>
        </main>
    );
}
