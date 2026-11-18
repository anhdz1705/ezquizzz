import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import { EllipsisVertical, FileSpreadsheet, GraduationCap, KeyRound, Lock, Search, ShieldCheck, SlidersHorizontal, Unlock, UserCheck, UserPlus, Users } from 'lucide-react';
import * as adminApi from '@/features/admin/api';
import { formatNumber, formatDate, getInitial, getAvatarUrl } from '@/features/admin/shared/lib/format';
import { StatusBadge, RoleBadge } from '@/features/admin/shared/ui/badges';
import { LoadingBlock, ErrorBlock, EmptyBlock } from '@/features/admin/shared/ui/blocks';
import CreateUserModal from './CreateUserModal';
import ResetPasswordModal from './ResetPasswordModal';
import ImportStudentsModal from './ImportStudentsModal';

export default function UsersPanel({ onChanged, cachedData = null, onCacheUpdate = null, initialSummary = null }) {
    const [filters, setFilters] = useState(() => cachedData?.filters || { search: '', cohort_class: '', role: 'all', status: 'all', page: 1 });
    const [users, setUsers] = useState(() => cachedData?.users || []);
    const [summary, setSummary] = useState(() => cachedData?.summary || initialSummary || {});
    const [pagination, setPagination] = useState(() => cachedData?.pagination || { page: 1, totalPages: 1, total: initialSummary?.all || 0 });
    const [loading, setLoading] = useState(() => !cachedData);
    const [error, setError] = useState('');
    const [actionId, setActionId] = useState(null);
    const [openActionId, setOpenActionId] = useState(null);
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [showImportModal, setShowImportModal] = useState(false);
    const [resetTargetUser, setResetTargetUser] = useState(null);
    const prevTextFilterRef = useRef({
        search: filters.search || '',
        cohort_class: filters.cohort_class || '',
    });

    const loadUsers = useCallback(async () => {
        setLoading(true);
        try {
            const result = await adminApi.getAdminUsers({ ...filters, limit: 12 });
            const nextUsers = result.data || [];
            const nextSummary = result.summary || {};
            const nextPagination = result.pagination || { page: 1, totalPages: 1, total: 0 };
            setUsers(nextUsers);
            setSummary(nextSummary);
            setPagination(nextPagination);
            setError('');
            onCacheUpdate?.({
                filters,
                users: nextUsers,
                summary: nextSummary,
                pagination: nextPagination,
            });
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, [filters, onCacheUpdate]);

    useEffect(() => {
        const textChanged = (
            prevTextFilterRef.current.search !== (filters.search || '')
            || prevTextFilterRef.current.cohort_class !== (filters.cohort_class || '')
        );
        prevTextFilterRef.current = {
            search: filters.search || '',
            cohort_class: filters.cohort_class || '',
        };

        if (textChanged) {
            const timer = setTimeout(loadUsers, 200);
            return () => clearTimeout(timer);
        }
        loadUsers();
        return undefined;
    }, [filters.cohort_class, filters.search, loadUsers]);

    useEffect(() => {
        if (openActionId === null) return undefined;
        const closeMenu = (event) => {
            if (!event.target.closest('[data-admin-user-actions]')) setOpenActionId(null);
        };
        const closeOnEscape = (event) => {
            if (event.key === 'Escape') setOpenActionId(null);
        };
        document.addEventListener('pointerdown', closeMenu);
        document.addEventListener('keydown', closeOnEscape);
        return () => {
            document.removeEventListener('pointerdown', closeMenu);
            document.removeEventListener('keydown', closeOnEscape);
        };
    }, [openActionId]);

    const updateFilter = (field, value) => {
        setFilters((current) => ({ ...current, [field]: value, page: 1 }));
    };

    const changePage = (page) => {
        setFilters((current) => ({ ...current, page }));
    };

    const handleStatusChange = async (user, status) => {
        setOpenActionId(null);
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

    const displaySummary = {
        all: summary.all ?? initialSummary?.all ?? 0,
        student: summary.student ?? initialSummary?.student ?? 0,
        teacher: summary.teacher ?? initialSummary?.teacher ?? 0,
        locked: summary.locked ?? initialSummary?.locked ?? 0,
    };

    return (
        <section className="admin-section admin-users-panel">
            <div className="admin-stat-grid">
                {[
                    { label: 'Tất cả', value: displaySummary.all, icon: Users, tone: 'tone-blue' },
                    { label: 'Sinh viên', value: displaySummary.student, icon: UserCheck, tone: 'tone-green' },
                    { label: 'Giảng viên', value: displaySummary.teacher, icon: GraduationCap, tone: 'tone-violet' },
                    { label: 'Đã khóa', value: displaySummary.locked, icon: Lock, tone: 'tone-rose' },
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
                                    <Icon size={18} />
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>

            <section className="admin-users-workspace" aria-label="Danh sách và bộ lọc người dùng">
                <header className="admin-users-panel-header">
                    <div className="admin-users-panel-header__title">
                        <span className="admin-users-panel-header__icon" aria-hidden="true">
                            <SlidersHorizontal size={17} />
                        </span>
                        <div>
                            <strong>Danh sách người dùng</strong>
                            <span>Quản trị tài khoản, phân quyền vai trò và cấp phát tài khoản sinh viên</span>
                        </div>
                    </div>
                    <div className="admin-users-panel-header__actions">
                        <button
                            type="button"
                            onClick={() => setShowImportModal(true)}
                            className="admin-btn admin-btn--excel"
                            title="Nạp danh sách sinh viên hàng loạt từ file Excel và xuất phiếu cấp tài khoản"
                        >
                            <FileSpreadsheet size={15} />
                            <span>Nạp sinh viên từ Excel</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setShowCreateModal(true)}
                            className="admin-btn admin-btn--primary"
                        >
                            <UserPlus size={15} />
                            <span>Thêm tài khoản</span>
                        </button>
                    </div>
                </header>

                <div className="admin-users-toolbar">
                    <div className="admin-users-toolbar__controls">
                        <label className="admin-users-filter admin-users-filter--search">
                            <span>Tìm kiếm</span>
                            <span className="admin-search">
                                <Search size={16} />
                                <input
                                    type="search"
                                    value={filters.search}
                                    onChange={(event) => updateFilter('search', event.target.value)}
                                    placeholder="Tìm tên, email, MSSV..."
                                />
                            </span>
                        </label>
                        <label className="admin-users-filter">
                            <span>Lớp SH</span>
                            <input
                                type="text"
                                className="admin-input"
                                value={filters.cohort_class || ''}
                                onChange={(event) => updateFilter('cohort_class', event.target.value.toUpperCase())}
                                placeholder="Tất cả lớp (vd: 22DTH1)"
                                style={{ textTransform: 'uppercase' }}
                            />
                        </label>
                        <label className="admin-users-filter">
                            <span>Vai trò</span>
                            <select className="admin-select" value={filters.role} onChange={(event) => updateFilter('role', event.target.value)}>
                                <option value="all">Tất cả vai trò</option>
                                <option value="student">Sinh viên</option>
                                <option value="teacher">Giảng viên</option>
                                <option value="admin">Admin</option>
                            </select>
                        </label>
                        <label className="admin-users-filter">
                            <span>Trạng thái</span>
                            <select className="admin-select" value={filters.status} onChange={(event) => updateFilter('status', event.target.value)}>
                                <option value="all">Tất cả trạng thái</option>
                                <option value="active">Đang hoạt động</option>
                                <option value="locked">Đã khóa</option>
                                <option value="inactive">Tạm ngưng</option>
                            </select>
                        </label>
                    </div>
                    <div className="admin-users-toolbar__meta">
                        <span>{formatNumber(pagination.total)} kết quả</span>
                    </div>
                </div>

                {error ? (
                    <ErrorBlock message={error} onRetry={loadUsers} />
                ) : loading && !users.length ? (
                    <LoadingBlock
                        label="Đang tải danh sách người dùng..."
                        subLabel="Đang nạp thông tin tài khoản, vai trò và trạng thái hoạt động..."
                    />
                ) : users.length ? (
                    <>
                    <div className={`admin-table-wrap admin-users-table-wrap${openActionId !== null ? ' has-open-menu' : ''}`}>
                        <table className="admin-table">
                            <thead>
                                <tr>
                                    <th>Người dùng</th>
                                    <th>Vai trò</th>
                                    <th>Trạng thái</th>
                                    <th className="admin-users-table__numeric">Dữ liệu liên quan</th>
                                    <th className="admin-users-table__datetime">Đăng nhập cuối</th>
                                    <th className="admin-users-table__actions">Thao tác</th>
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
                                                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                                            <strong>{user.name}</strong>
                                                            {user.must_change_password && (
                                                                <span style={{
                                                                    fontSize: 10.5,
                                                                    padding: '1px 6px',
                                                                    borderRadius: 4,
                                                                    backgroundColor: '#fef3c7',
                                                                    color: '#92400e',
                                                                    fontWeight: 600,
                                                                    border: '1px solid #fde68a',
                                                                }}>
                                                                    Mật khẩu tạm
                                                                </span>
                                                            )}
                                                        </div>
                                                        <span>{user.email}</span>
                                                        {user.student_code && (
                                                            <span className="admin-user__meta-tag">
                                                                MSSV: {user.student_code}{user.cohort_class ? ` · Lớp: ${user.cohort_class}` : ''}
                                                            </span>
                                                        )}
                                                        {user.school && <span>{user.school}</span>}
                                                    </div>
                                                </div>
                                            </td>
                                            <td><RoleBadge role={user.role} /></td>
                                            <td><StatusBadge status={user.status} /></td>
                                            <td className="admin-users-table__numeric">
                                                {user.role === 'teacher'
                                                    ? `${formatNumber(user.quiz_count)} bài thi`
                                                    : `${formatNumber(user.attempt_count)} lượt thi`}
                                            </td>
                                            <td className="admin-users-table__datetime">{formatDate(user.last_login_at)}</td>
                                            <td className="admin-users-table__actions">
                                                <div className="admin-row-actions admin-user-actions" data-admin-user-actions>
                                                    {canManage ? (
                                                        <>
                                                            <button
                                                                type="button"
                                                                className="admin-user-actions__trigger"
                                                                disabled={actionId === user.id}
                                                                onClick={() => setOpenActionId((current) => current === user.id ? null : user.id)}
                                                                aria-label={`Mở thao tác cho ${user.name}`}
                                                                aria-haspopup="menu"
                                                                aria-expanded={openActionId === user.id}
                                                            >
                                                                <EllipsisVertical size={17} />
                                                            </button>
                                                            {openActionId === user.id && (
                                                                <div className="admin-user-actions__menu" role="menu">
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => {
                                                                            setOpenActionId(null);
                                                                            setResetTargetUser(user);
                                                                        }}
                                                                        role="menuitem"
                                                                        style={{ borderBottom: '1px solid #f1f5f9' }}
                                                                    >
                                                                        <KeyRound size={15} style={{ color: '#d97706' }} />
                                                                        <span>
                                                                            <strong>Đặt lại mật khẩu</strong>
                                                                            <small>Cấp mật khẩu tạm mới</small>
                                                                        </span>
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        className={nextStatus === 'locked' ? 'is-destructive' : 'is-restorative'}
                                                                        onClick={() => handleStatusChange(user, nextStatus)}
                                                                        role="menuitem"
                                                                    >
                                                                        {nextStatus === 'locked' ? <Lock size={15} /> : <Unlock size={15} />}
                                                                        <span>
                                                                            <strong>{nextStatus === 'locked' ? 'Khóa tài khoản' : 'Mở khóa tài khoản'}</strong>
                                                                            <small>{nextStatus === 'locked' ? 'Ngăn người dùng đăng nhập' : 'Cho phép đăng nhập trở lại'}</small>
                                                                        </span>
                                                                    </button>
                                                                </div>
                                                            )}
                                                        </>
                                                    ) : (
                                                        <span className="admin-badge admin-badge--protected" title="Tài khoản quản trị viên được bảo vệ hệ thống">
                                                            <ShieldCheck size={13} style={{ color: '#4f46e5' }} />
                                                            <span>Hệ thống</span>
                                                        </span>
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

            <CreateUserModal
                isOpen={showCreateModal}
                onClose={() => setShowCreateModal(false)}
                onCreated={() => {
                    loadUsers();
                    if (onChanged) onChanged();
                }}
            />

            <ResetPasswordModal
                user={resetTargetUser}
                isOpen={Boolean(resetTargetUser)}
                onClose={() => setResetTargetUser(null)}
                onResetCompleted={() => {
                    loadUsers();
                    if (onChanged) onChanged();
                }}
            />

            <ImportStudentsModal
                isOpen={showImportModal}
                onClose={() => setShowImportModal(false)}
                onImportSuccess={() => {
                    loadUsers();
                    if (onChanged) onChanged();
                }}
            />
        </section>
    );
}
