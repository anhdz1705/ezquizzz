import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import {
    Activity,
    AlertTriangle,
    BarChart3,
    BookOpenCheck,
    CheckCircle2,
    ChevronRight,
    ClipboardCheck,
    Clock3,
    Edit3,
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
    Shield,
    Trash2,
    Unlock,
    UserCheck,
    Users,
    X,
    XCircle,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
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
        submittedAttempts: 0,
        attemptsToday: 0,
        attemptsYesterday: 0,
        attemptsTodayDelta: 0,
        avgScore: 0,
    },
    roleDistribution: [],
    statusDistribution: [],
    categoryStats: [],
    requestStats: { pending: 0, approved: 0, rejected: 0 },
    attemptTrend: [],
    recentActivities: [],
};

const TABS = [
    { key: 'overview', label: 'Tổng quan', icon: LayoutDashboard },
    { key: 'users', label: 'Người dùng', icon: Users },
    { key: 'categories', label: 'Danh mục', icon: FolderTree },
    { key: 'requests', label: 'Duyệt giảng viên', icon: ClipboardCheck },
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
    pending: { label: 'Chờ duyệt', icon: Clock3, className: 'admin-badge--pending' },
    approved: { label: 'Đã duyệt', icon: CheckCircle2, className: 'admin-badge--approved' },
    rejected: { label: 'Đã từ chối', icon: XCircle, className: 'admin-badge--rejected' },
};

const numberFormatter = new Intl.NumberFormat('vi-VN');

function formatNumber(value) {
    return numberFormatter.format(Number(value || 0));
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

function getInitial(name = '?') {
    return name.trim().charAt(0).toUpperCase() || '?';
}

function getAvatarUrl(avatar) {
    if (!avatar) return null;
    return avatar.startsWith('/uploads') ? `http://localhost:5000${avatar}` : avatar;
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

function buildTrend(rows = []) {
    const mapped = new Map(
        rows.map((row) => {
            const date = new Date(row.date);
            return [date.toISOString().slice(0, 10), Number(row.total || 0)];
        })
    );

    return Array.from({ length: 7 }, (_, index) => {
        const date = new Date();
        date.setDate(date.getDate() - (6 - index));
        const key = date.toISOString().slice(0, 10);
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

function EmptyBlock({ icon: Icon = Activity, title, description }) {
    return (
        <div className="admin-empty">
            <div>
                <Icon size={32} />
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

function OverviewPanel({ dashboard, loading, error, onRefresh, onNavigate }) {
    const stats = dashboard.stats;
    const trend = useMemo(() => buildTrend(dashboard.attemptTrend), [dashboard.attemptTrend]);
    const maxTrend = Math.max(1, ...trend.map((item) => item.total));
    const totalUsers = Math.max(1, Number(stats.totalUsers || 0));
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
            detail: `${formatNumber(stats.activeUsers)} đang hoạt động`,
            icon: Users,
            tone: 'tone-blue',
        },
        {
            label: 'Tổng bài thi',
            value: stats.totalQuizzes,
            detail: `${formatNumber(stats.publishedQuizzes)} bài đã công khai`,
            icon: BookOpenCheck,
            tone: 'tone-green',
        },
        {
            label: 'Lượt thi hôm nay',
            value: stats.attemptsToday,
            detail: `${stats.attemptsTodayDelta >= 0 ? '+' : ''}${formatNumber(stats.attemptsTodayDelta)} so với hôm qua`,
            icon: BarChart3,
            tone: 'tone-amber',
        },
        {
            label: 'Chờ duyệt GV',
            value: stats.pendingTeacherRequests,
            detail: 'Yêu cầu cấp quyền giảng viên',
            icon: GraduationCap,
            tone: 'tone-violet',
        },
    ];

    return (
        <section className="admin-section">
            {stats.pendingTeacherRequests > 0 && (
                <div className="admin-alert">
                    <div>
                        <strong>{formatNumber(stats.pendingTeacherRequests)} yêu cầu giảng viên đang chờ xử lý</strong>
                        <span>Duyệt đúng lúc giúp giảng viên bắt đầu tạo câu hỏi và bài thi nhanh hơn.</span>
                    </div>
                    <button className="admin-btn admin-btn--warning" onClick={() => onNavigate('requests')}>
                        Xem yêu cầu
                        <ChevronRight size={16} />
                    </button>
                </div>
            )}

            <div className="admin-stat-grid">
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
                            <div className="admin-stat__detail">{card.detail}</div>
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
                        <span>{formatNumber(stats.submittedAttempts)} lượt đã nộp</span>
                    </div>
                    <div className="admin-panel__body">
                        <div className="admin-chart" aria-label="Biểu đồ lượt thi 7 ngày">
                            {trend.map((item) => (
                                <div className="admin-chart__bar" key={item.key}>
                                    <span>{formatNumber(item.total)}</span>
                                    <div
                                        className="admin-chart__bar-fill"
                                        style={{ height: `${18 + (item.total / maxTrend) * 108}px` }}
                                    />
                                    <span>{item.label}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                <div className="admin-panel">
                    <div className="admin-panel__head">
                        <h3>
                            <Users size={18} />
                            Cơ cấu người dùng
                        </h3>
                        <span>{formatNumber(stats.lockedUsers)} tài khoản bị khóa</span>
                    </div>
                    <div className="admin-panel__body">
                        <div className="admin-progress-list">
                            {dashboard.roleDistribution.map((role) => (
                                <div className="admin-progress-row" key={role.role}>
                                    <div className="admin-progress-row__meta">
                                        <span>{ROLE_LABELS[role.role] || role.role}</span>
                                        <span>{formatNumber(role.total)}</span>
                                    </div>
                                    <div className="admin-progress-track">
                                        <div
                                            className="admin-progress-fill"
                                            style={{ width: `${Math.max(4, (role.total / totalUsers) * 100)}%` }}
                                        />
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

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
                        <span>Cập nhật theo database</span>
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
                            <div className="admin-stat__detail">Theo bảng users</div>
                        </div>
                    );
                })}
            </div>

            <div className="admin-toolbar">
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
                    <strong>Danh mục môn học</strong>
                    <p style={{ margin: '4px 0 0', color: '#64748b', fontSize: 13 }}>
                        Dữ liệu từ bảng quiz_categories, dùng chung cho bài thi và ngân hàng câu hỏi.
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

function RequestActionModal({ request, action, saving, onClose, onConfirm }) {
    const [note, setNote] = useState('');
    const isApprove = action === 'approve';

    const submit = (event) => {
        event.preventDefault();
        if (!isApprove && !note.trim()) {
            toast.error('Vui lòng nhập lý do từ chối.');
            return;
        }
        onConfirm(note);
    };

    return (
        <div className="admin-modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
            <form className="admin-modal" onSubmit={submit}>
                <div className="admin-modal__head">
                    <h3>{isApprove ? 'Duyệt giảng viên' : 'Từ chối yêu cầu'}</h3>
                    <button type="button" className="admin-icon-btn" onClick={onClose} aria-label="Đóng">
                        <X size={17} />
                    </button>
                </div>
                <div className="admin-modal__body">
                    <div className="admin-request__identity">
                        <div className="admin-avatar">{getInitial(request.full_name)}</div>
                        <div>
                            <strong>{request.full_name}</strong>
                            <span>{request.email}</span>
                        </div>
                    </div>
                    <div className="admin-field">
                        <label>{isApprove ? 'Ghi chú duyệt' : 'Lý do từ chối'}</label>
                        <textarea
                            className="admin-textarea"
                            value={note}
                            onChange={(event) => setNote(event.target.value)}
                            placeholder={isApprove ? 'Đã xác minh thông tin giảng viên.' : 'Thông tin chưa đầy đủ hoặc chưa phù hợp.'}
                        />
                    </div>
                    {isApprove && (
                        <div className="admin-alert">
                            <div>
                                <strong>Tài khoản sẽ được tạo nếu email chưa tồn tại</strong>
                                <span>Hệ thống sẽ gửi email thông báo duyệt và hướng dẫn đăng nhập cho giảng viên.</span>
                            </div>
                        </div>
                    )}
                </div>
                <div className="admin-modal__footer">
                    <button type="button" className="admin-btn admin-btn--secondary" onClick={onClose}>Hủy</button>
                    <button type="submit" className={`admin-btn ${isApprove ? 'admin-btn--success' : 'admin-btn--danger'}`} disabled={saving}>
                        {isApprove ? <CheckCircle2 size={15} /> : <XCircle size={15} />}
                        {saving ? 'Đang xử lý...' : isApprove ? 'Xác nhận duyệt' : 'Xác nhận từ chối'}
                    </button>
                </div>
            </form>
        </div>
    );
}

function RequestsPanel({ onChanged }) {
    const [requests, setRequests] = useState([]);
    const [filter, setFilter] = useState('pending');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [modal, setModal] = useState(null);
    const [saving, setSaving] = useState(false);

    const loadRequests = useCallback(async ({ silent = false } = {}) => {
        if (!silent) setLoading(true);
        try {
            const result = await adminApi.getAdminTeacherRequests();
            setRequests(result || []);
            setError('');
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadRequests();
    }, [loadRequests]);

    useEffect(() => {
        const unsubscribe = adminApi.subscribeTeacherRequestUpdates(
            () => {
                loadRequests({ silent: true });
                onChanged();
            },
            () => {}
        );
        const fallback = setInterval(() => {
            loadRequests({ silent: true });
        }, 15000);

        return () => {
            unsubscribe();
            clearInterval(fallback);
        };
    }, [loadRequests, onChanged]);

    const counts = useMemo(() => requests.reduce((acc, request) => {
        acc.all += 1;
        acc[request.status] = (acc[request.status] || 0) + 1;
        return acc;
    }, { all: 0, pending: 0, approved: 0, rejected: 0 }), [requests]);

    const filtered = filter === 'all' ? requests : requests.filter((request) => request.status === filter);

    const confirmAction = async (note) => {
        setSaving(true);
        try {
            const result = modal.action === 'approve'
                ? await adminApi.approveAdminTeacherRequest(modal.request.id, note)
                : await adminApi.rejectAdminTeacherRequest(modal.request.id, note);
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
            <div className="admin-toolbar">
                <div className="admin-tabs">
                    {[
                        { key: 'pending', label: 'Chờ duyệt' },
                        { key: 'all', label: 'Tất cả' },
                        { key: 'approved', label: 'Đã duyệt' },
                        { key: 'rejected', label: 'Từ chối' },
                    ].map((tab) => (
                        <button key={tab.key} className={filter === tab.key ? 'is-active' : ''} onClick={() => setFilter(tab.key)}>
                            {tab.label} ({formatNumber(counts[tab.key])})
                        </button>
                    ))}
                </div>
                <button className="admin-btn admin-btn--secondary" onClick={loadRequests}>
                    <RefreshCw size={15} />
                    Làm mới
                </button>
            </div>

            {error ? (
                <ErrorBlock message={error} onRetry={loadRequests} />
            ) : loading ? (
                <LoadingBlock label="Đang tải yêu cầu giảng viên..." />
            ) : filtered.length ? (
                <div className="admin-request-list">
                    {filtered.map((request) => (
                        <div className="admin-request" key={request.id}>
                            <div className="admin-request__main">
                                <div className="admin-request__head">
                                    <div className="admin-request__identity">
                                        <div className="admin-avatar">{getInitial(request.full_name)}</div>
                                        <div>
                                            <strong>{request.full_name}</strong>
                                            <span>{request.email} · gửi lúc {formatDate(request.submitted_at)}</span>
                                        </div>
                                    </div>
                                    <RequestStatusBadge status={request.status} />
                                </div>
                                <div className="admin-request__meta">
                                    <div>
                                        <span>Đơn vị</span>
                                        <strong>{request.institution}</strong>
                                    </div>
                                    <div>
                                        <span>Khoa/Bộ môn</span>
                                        <strong>{request.department}</strong>
                                    </div>
                                    <div>
                                        <span>Chức danh</span>
                                        <strong>{request.title}</strong>
                                    </div>
                                    <div>
                                        <span>Liên hệ</span>
                                        <strong>{request.phone || 'Chưa có'}</strong>
                                    </div>
                                </div>
                                <div className="admin-request__reason">
                                    <strong>Lý do: </strong>{request.reason || 'Không có ghi chú thêm.'}
                                </div>
                                {request.review_note && (
                                    <div className="admin-request__note">
                                        <strong>Ghi chú xử lý: </strong>{request.review_note}
                                        {request.reviewed_by_name && ` · ${request.reviewed_by_name}`}
                                        {request.reviewed_at && ` · ${formatDate(request.reviewed_at)}`}
                                    </div>
                                )}
                            </div>
                            {request.status === 'pending' && (
                                <div className="admin-request__actions">
                                    <button className="admin-btn admin-btn--success" onClick={() => setModal({ action: 'approve', request })}>
                                        <CheckCircle2 size={15} />
                                        Duyệt
                                    </button>
                                    <button className="admin-btn admin-btn--danger" onClick={() => setModal({ action: 'reject', request })}>
                                        <XCircle size={15} />
                                        Từ chối
                                    </button>
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            ) : (
                <EmptyBlock icon={ClipboardCheck} title="Không có yêu cầu phù hợp" description="Các yêu cầu mới sẽ xuất hiện tại đây." />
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
        if (tabFromUrl && tabFromUrl !== activeTab) {
            setActiveTab(tabFromUrl);
        }
    }, [activeTab, getValidTab, searchParams]);

    const handleTabChange = useCallback((tab) => {
        const validTab = getValidTab(tab) || 'overview';
        setActiveTab(validTab);
        const nextParams = new URLSearchParams(searchParams);
        nextParams.set('tab', validTab);
        setSearchParams(nextParams, { replace: true });
    }, [getValidTab, searchParams, setSearchParams]);

    const currentTab = TABS.find((tab) => tab.key === activeTab) || TABS[0];
    const pendingRequests = dashboard.stats.pendingTeacherRequests || 0;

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
                            const badge = tab.key === 'requests' ? pendingRequests : 0;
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
                                {activeTab === 'categories' && 'Thêm, sửa, ẩn hoặc xóa danh mục môn học.'}
                                {activeTab === 'requests' && 'Xem xét yêu cầu cấp quyền giảng viên.'}
                            </p>
                        </div>
                        <div className="admin-topbar__actions">
                            <button className="admin-btn admin-btn--secondary" onClick={loadDashboard} disabled={dashboardLoading}>
                                <RefreshCw size={15} />
                                Cập nhật số liệu
                            </button>
                        </div>
                    </div>

                    {activeTab === 'overview' && (
                        <OverviewPanel
                            dashboard={dashboard}
                            loading={dashboardLoading}
                            error={dashboardError}
                            onRefresh={loadDashboard}
                            onNavigate={handleTabChange}
                        />
                    )}
                    {activeTab === 'users' && <UsersPanel onChanged={loadDashboard} />}
                    {activeTab === 'categories' && <CategoriesPanel onChanged={loadDashboard} />}
                    {activeTab === 'requests' && <RequestsPanel onChanged={loadDashboard} />}
                </div>
            </div>
        </main>
    );
}
