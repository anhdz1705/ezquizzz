import { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { GraduationCap, Lock, RefreshCw, Search, Unlock, UserCheck, Users } from 'lucide-react';
import * as adminApi from '@/services/adminService';
import { formatNumber, formatDate, getInitial, getAvatarUrl } from '@/features/admin/shared/lib/format';
import { StatusBadge, RoleBadge } from '@/features/admin/shared/ui/badges';
import { LoadingBlock, ErrorBlock, EmptyBlock } from '@/features/admin/shared/ui/blocks';

export default function UsersPanel({ onChanged }) {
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
                                                        {user.school && <span>{user.school}</span>}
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
