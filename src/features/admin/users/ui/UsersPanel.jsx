import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { toast } from 'react-toastify';
import {
    BookOpen,
    Building2,
    CheckCircle2,
    Clock,
    EllipsisVertical,
    FileSpreadsheet,
    GraduationCap,
    KeyRound,
    Layers,
    Lock,
    PenTool,
    RotateCcw,
    Search,
    ShieldCheck,
    SlidersHorizontal,
    Unlock,
    UserCheck,
    UserPlus,
    Users,
} from 'lucide-react';
import * as adminApi from '@/features/admin/api';
import { getZoomAdjustedRect, getZoomAdjustedViewport } from '@/shared/lib/viewportZoom';
import { formatNumber, formatDate, getInitial, getAvatarUrl } from '@/features/admin/shared/lib/format';
import { StatusBadge, RoleBadge } from '@/features/admin/shared/ui/badges';
import { LoadingBlock, ErrorBlock, EmptyBlock } from '@/features/admin/shared/ui/blocks';
import CreateUserModal from './CreateUserModal';
import ResetPasswordModal from './ResetPasswordModal';
import ImportTeachersModal from './ImportTeachersModal';

const ASSIGNMENT_ROLE_META = {
    author: { label: 'Biên soạn NH', tone: 'is-author', Icon: PenTool },
    reviewer: { label: 'Phản biện', tone: 'is-reviewer', Icon: ShieldCheck },
    instructor: { label: 'Giảng dạy', tone: 'is-instructor', Icon: BookOpen },
    lecturer: { label: 'Giảng dạy', tone: 'is-instructor', Icon: BookOpen },
    owner: { label: 'Chủ nhiệm HP', tone: 'is-author', Icon: GraduationCap },
};

function getNormalizedRoles(rawRoles) {
    const list = Array.isArray(rawRoles)
        ? rawRoles
        : typeof rawRoles === 'string' && rawRoles.trim()
            ? rawRoles.split(',').map((item) => item.trim()).filter(Boolean)
            : [];
    const seen = new Set();
    return list.filter((roleKey) => {
        const canonical = roleKey === 'lecturer' ? 'instructor' : roleKey;
        if (seen.has(canonical)) return false;
        seen.add(canonical);
        return Boolean(ASSIGNMENT_ROLE_META[roleKey]);
    });
}

function getDefaultFilters(userType) {
    return {
        search: '',
        cohort_class: '',
        role: userType === 'teacher' || userType === 'student' ? userType : 'all',
        status: 'all',
        activation_status: 'all',
        assignment_status: 'all',
        page: 1,
    };
}

export default function UsersPanel({
    userType = 'all',
    onChanged,
    cachedData = null,
    onCacheUpdate = null,
    initialSummary = null,
}) {
    const isTeacherView = userType === 'teacher';
    const isStudentView = userType === 'student';
    const isScopedView = isTeacherView || isStudentView;

    const [filters, setFilters] = useState(() => {
        const base = getDefaultFilters(userType);
        if (!cachedData?.filters) return base;
        return {
            ...base,
            ...cachedData.filters,
            role: isScopedView ? userType : (cachedData.filters.role || 'all'),
        };
    });
    const [users, setUsers] = useState(() => cachedData?.users || []);
    const [summary, setSummary] = useState(() => cachedData?.summary || initialSummary || {});
    const [roleSummary, setRoleSummary] = useState(() => cachedData?.roleSummary || {});
    const [cohorts, setCohorts] = useState(() => cachedData?.cohorts || []);
    const [pagination, setPagination] = useState(() => cachedData?.pagination || {
        page: 1,
        totalPages: 1,
        total: isTeacherView
            ? (initialSummary?.teacher || 0)
            : isStudentView
                ? (initialSummary?.student || 0)
                : (initialSummary?.all || 0),
    });
    const [loading, setLoading] = useState(() => !cachedData);
    const [error, setError] = useState('');
    const [actionId, setActionId] = useState(null);
    const [openActionMenu, setOpenActionMenu] = useState(null); // { user, top, left, openUp }
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [showTeacherImportModal, setShowTeacherImportModal] = useState(false);
    const [resetTargetUser, setResetTargetUser] = useState(null);
    const [detailTeacherUser, setDetailTeacherUser] = useState(null);
    const prevTextFilterRef = useRef({
        search: filters.search || '',
        cohort_class: filters.cohort_class || '',
    });

    const loadUsers = useCallback(async () => {
        setLoading(true);
        try {
            const queryParams = {
                search: filters.search,
                role: isScopedView ? userType : filters.role,
                status: filters.status,
                page: filters.page,
                limit: 12,
            };
            if (!isTeacherView && filters.cohort_class) {
                queryParams.cohort_class = filters.cohort_class;
            }
            if ((isStudentView || isTeacherView) && filters.activation_status !== 'all') {
                queryParams.activation_status = filters.activation_status;
            }
            if (isTeacherView && filters.assignment_status !== 'all') {
                queryParams.assignment_status = filters.assignment_status;
            }

            const result = await adminApi.getAdminUsers(queryParams);
            const nextUsers = result.data || [];
            const nextSummary = result.summary || {};
            const nextRoleSummary = result.roleSummary || {};
            const nextCohorts = Array.isArray(result.cohorts) ? result.cohorts : [];
            const nextPagination = result.pagination || { page: 1, totalPages: 1, total: 0 };

            setUsers(nextUsers);
            setSummary(nextSummary);
            setRoleSummary(nextRoleSummary);
            setCohorts(nextCohorts);
            setPagination(nextPagination);
            setError('');
            onCacheUpdate?.({
                filters,
                users: nextUsers,
                summary: nextSummary,
                roleSummary: nextRoleSummary,
                cohorts: nextCohorts,
                pagination: nextPagination,
            });
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, [filters, isScopedView, isStudentView, isTeacherView, onCacheUpdate, userType]);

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
        if (!openActionMenu) return undefined;
        const closeMenu = (event) => {
            if (
                !event.target.closest('[data-admin-user-actions]')
                && !event.target.closest('[data-admin-user-menu]')
            ) {
                setOpenActionMenu(null);
            }
        };
        const closeOnEscape = (event) => {
            if (event.key === 'Escape') setOpenActionMenu(null);
        };
        const closeOnViewportChange = () => setOpenActionMenu(null);

        document.addEventListener('pointerdown', closeMenu);
        document.addEventListener('keydown', closeOnEscape);
        window.addEventListener('scroll', closeOnViewportChange, true);
        window.addEventListener('resize', closeOnViewportChange);
        return () => {
            document.removeEventListener('pointerdown', closeMenu);
            document.removeEventListener('keydown', closeOnEscape);
            window.removeEventListener('scroll', closeOnViewportChange, true);
            window.removeEventListener('resize', closeOnViewportChange);
        };
    }, [openActionMenu]);

    const toggleActionMenu = (event, targetUser) => {
        if (openActionMenu?.user?.id === targetUser.id) {
            setOpenActionMenu(null);
            return;
        }
        const rect = getZoomAdjustedRect(event.currentTarget);
        const menuWidth = 232;
        const estimatedMenuHeight = 114;
        const viewportMargin = 12;
        const { width: viewportWidth, height: viewportHeight } = getZoomAdjustedViewport();

        const left = Math.max(
            viewportMargin,
            Math.min(viewportWidth - menuWidth - viewportMargin, rect.right - menuWidth)
        );
        const spaceBelow = viewportHeight - rect.bottom;
        const openUp = spaceBelow < estimatedMenuHeight + viewportMargin && rect.top > estimatedMenuHeight + viewportMargin;
        const top = openUp
            ? Math.max(viewportMargin, rect.top - estimatedMenuHeight - 6)
            : Math.min(viewportHeight - estimatedMenuHeight - viewportMargin, rect.bottom + 6);

        setOpenActionMenu({ user: targetUser, top, left, openUp });
    };

    const updateFilter = (field, value) => {
        setFilters((current) => ({ ...current, [field]: value, page: 1 }));
    };

    const resetFilters = () => {
        setFilters(getDefaultFilters(userType));
    };

    const changePage = (page) => {
        setFilters((current) => ({ ...current, page }));
    };

    const handleStatusChange = async (user, status) => {
        setOpenActionMenu(null);
        setActionId(user.id);
        try {
            const result = await adminApi.updateAdminUserStatus(user.id, status);
            toast.success(result.message || 'Đã cập nhật tài khoản.');
            await loadUsers();
            onChanged?.();
        } catch (err) {
            toast.error(err.message);
        } finally {
            setActionId(null);
        }
    };

    const hasActiveFilters = useMemo(() => {
        if (filters.search.trim()) return true;
        if (filters.status !== 'all') return true;
        if (!isTeacherView && filters.cohort_class.trim()) return true;
        if (!isScopedView && filters.role !== 'all') return true;
        if ((isStudentView || isTeacherView) && filters.activation_status !== 'all') return true;
        if (isTeacherView && filters.assignment_status !== 'all') return true;
        return false;
    }, [filters, isScopedView, isStudentView, isTeacherView]);

    const displaySummary = {
        all: summary.all ?? initialSummary?.all ?? 0,
        student: summary.student ?? initialSummary?.student ?? 0,
        teacher: summary.teacher ?? initialSummary?.teacher ?? 0,
        locked: summary.locked ?? initialSummary?.locked ?? 0,
    };

    const kpiCards = useMemo(() => {
        if (isTeacherView) {
            const totalTeachers = roleSummary.teacherTotal ?? displaySummary.teacher ?? 0;
            const activeTeachers = roleSummary.teacherActive ?? Math.max(0, totalTeachers - (roleSummary.teacherLocked ?? 0));
            const assignedTeachers = roleSummary.teacherAssigned ?? 0;
            const lockedTeachers = roleSummary.teacherLocked ?? 0;
            const assignedPct = totalTeachers > 0 ? Math.round((assignedTeachers / totalTeachers) * 100) : 0;

            return [
                {
                    label: 'Tổng Giảng viên',
                    value: totalTeachers,
                    hint: 'Đội ngũ giảng dạy & khảo thí',
                    icon: GraduationCap,
                    tone: 'tone-violet',
                    accent: 'indigo',
                },
                {
                    label: 'Đang hoạt động',
                    value: activeTeachers,
                    hint: 'Sẵn sàng truy cập hệ thống',
                    icon: CheckCircle2,
                    tone: 'tone-green',
                    accent: 'emerald',
                },
                {
                    label: 'Đã phân công HP',
                    value: assignedTeachers,
                    hint: `${assignedPct}% có nhiệm vụ học phần`,
                    icon: BookOpen,
                    tone: 'tone-blue',
                    accent: 'blue',
                },
                {
                    label: 'Tài khoản bị khóa',
                    value: lockedTeachers,
                    hint: 'Tạm dừng quyền truy cập',
                    icon: Lock,
                    tone: 'tone-rose',
                    accent: 'rose',
                },
            ];
        }

        if (isStudentView) {
            const totalStudents = roleSummary.studentTotal ?? displaySummary.student ?? 0;
            const activatedStudents = roleSummary.studentActivated ?? 0;
            const pendingStudents = roleSummary.studentPendingActivation ?? 0;
            const lockedStudents = roleSummary.studentLocked ?? 0;
            const activatedPct = totalStudents > 0 ? Math.round((activatedStudents / totalStudents) * 100) : 0;

            return [
                {
                    label: 'Tổng Sinh viên',
                    value: totalStudents,
                    hint: cohorts.length ? `${cohorts.length} lớp sinh hoạt đang mở` : 'Hồ sơ sinh viên toàn trường',
                    icon: Users,
                    tone: 'tone-blue',
                    accent: 'blue',
                },
                {
                    label: 'Đã kích hoạt TK',
                    value: activatedStudents,
                    hint: `${activatedPct}% đã đổi mật khẩu riêng`,
                    icon: CheckCircle2,
                    tone: 'tone-green',
                    accent: 'emerald',
                },
                {
                    label: 'Chưa đổi MK tạm',
                    value: pendingStudents,
                    hint: 'Cần kích hoạt trước ca thi',
                    icon: Clock,
                    tone: 'tone-amber',
                    accent: 'amber',
                },
                {
                    label: 'Tài khoản bị khóa',
                    value: lockedStudents,
                    hint: 'Bị tạm khóa đăng nhập',
                    icon: Lock,
                    tone: 'tone-rose',
                    accent: 'rose',
                },
            ];
        }

        return [
            { label: 'Tất cả', value: displaySummary.all, icon: Users, tone: 'tone-blue', accent: 'blue' },
            { label: 'Sinh viên', value: displaySummary.student, icon: UserCheck, tone: 'tone-green', accent: 'emerald' },
            { label: 'Giảng viên', value: displaySummary.teacher, icon: GraduationCap, tone: 'tone-violet', accent: 'indigo' },
            { label: 'Đã khóa', value: displaySummary.locked, icon: Lock, tone: 'tone-rose', accent: 'rose' },
        ];
    }, [cohorts.length, displaySummary.all, displaySummary.locked, displaySummary.student, displaySummary.teacher, isStudentView, isTeacherView, roleSummary]);

    const panelTitle = isTeacherView
        ? 'Danh sách Giảng viên'
        : isStudentView
            ? 'Danh sách Sinh viên'
            : 'Danh sách người dùng';

    const panelSubtitle = isTeacherView
        ? 'Theo dõi hồ sơ khoa/bộ môn, nhiệm vụ biên soạn – phản biện – giảng dạy và trạng thái tài khoản'
        : isStudentView
            ? 'Tài khoản sinh viên được tự động khởi tạo và đồng bộ khi thêm/nạp danh sách tại Lớp học phần'
            : 'Quản trị tài khoản, phân quyền vai trò và theo dõi trạng thái kích hoạt';

    const unitLabel = isTeacherView ? 'giảng viên' : isStudentView ? 'sinh viên' : 'người dùng';

    const renderActionMenu = (user) => {
        const canManage = user.role !== 'admin';
        const isOpen = openActionMenu?.user?.id === user.id;

        return (
            <div className="admin-row-actions admin-user-actions" data-admin-user-actions>
                {canManage ? (
                    <button
                        type="button"
                        className="admin-user-actions__trigger"
                        disabled={actionId === user.id}
                        onClick={(event) => toggleActionMenu(event, user)}
                        aria-label={`Mở thao tác cho ${user.name}`}
                        aria-haspopup="menu"
                        aria-expanded={isOpen}
                    >
                        <EllipsisVertical size={17} />
                    </button>
                ) : (
                    <span className="admin-badge admin-badge--protected" title="Tài khoản quản trị viên được bảo vệ hệ thống">
                        <ShieldCheck size={13} style={{ color: '#4f46e5' }} />
                        <span>Hệ thống</span>
                    </span>
                )}
            </div>
        );
    };

    const renderFloatingActionMenu = () => {
        if (!openActionMenu?.user || typeof document === 'undefined') return null;
        const targetUser = openActionMenu.user;
        const nextStatus = targetUser.status === 'locked' ? 'active' : 'locked';

        return createPortal(
            <div
                className={`admin-user-actions__menu admin-user-actions__menu--floating${openActionMenu.openUp ? ' is-open-up' : ''}`}
                style={{ top: openActionMenu.top, left: openActionMenu.left }}
                role="menu"
                data-admin-user-menu
            >
                <button
                    type="button"
                    onClick={() => {
                        setOpenActionMenu(null);
                        setResetTargetUser(targetUser);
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
                    onClick={() => handleStatusChange(targetUser, nextStatus)}
                    role="menuitem"
                >
                    {nextStatus === 'locked' ? <Lock size={15} /> : <Unlock size={15} />}
                    <span>
                        <strong>{nextStatus === 'locked' ? 'Khóa tài khoản' : 'Mở khóa tài khoản'}</strong>
                        <small>{nextStatus === 'locked' ? 'Ngăn người dùng đăng nhập' : 'Cho phép đăng nhập trở lại'}</small>
                    </span>
                </button>
            </div>,
            document.body
        );
    };

    return (
        <section className={`admin-section admin-users-panel${isScopedView ? ` admin-users-panel--${userType}` : ''}`}>
            <div className="admin-stat-grid">
                {kpiCards.map((item) => {
                    const Icon = item.icon;
                    return (
                        <article className={`admin-stat admin-stat--edu admin-stat--${item.accent}`} key={item.label}>
                            <div className="admin-stat__top">
                                <div className="admin-stat__copy">
                                    <div className="admin-stat__label">{item.label}</div>
                                    <div className="admin-stat__value">{formatNumber(item.value)}</div>
                                    {item.hint && <div className="admin-stat__hint">{item.hint}</div>}
                                </div>
                                <div className={`admin-stat__icon ${item.tone}`}>
                                    <Icon size={18} />
                                </div>
                            </div>
                        </article>
                    );
                })}
            </div>

            <section className="admin-users-workspace" aria-label={panelTitle}>
                <header className="admin-users-panel-header">
                    <div className="admin-users-panel-header__title">
                        <span className={`admin-users-panel-header__icon${isTeacherView ? ' is-teacher' : isStudentView ? ' is-student' : ''}`} aria-hidden="true">
                            {isTeacherView ? <GraduationCap size={17} /> : isStudentView ? <UserCheck size={17} /> : <SlidersHorizontal size={17} />}
                        </span>
                        <div>
                            <strong>{panelTitle}</strong>
                            <span>{panelSubtitle}</span>
                        </div>
                    </div>
                    <div className="admin-users-panel-header__actions">
                        {isTeacherView ? (
                            <>
                                <button
                                    type="button"
                                    onClick={() => setShowTeacherImportModal(true)}
                                    className="admin-btn admin-btn--excel"
                                    title="Nạp danh sách giảng viên hàng loạt từ file Excel và xuất phiếu cấp tài khoản"
                                >
                                    <FileSpreadsheet size={15} />
                                    <span>Nạp giảng viên từ Excel</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setShowCreateModal(true)}
                                    className="admin-btn admin-btn--primary"
                                >
                                    <UserPlus size={15} />
                                    <span>Thêm Giảng viên</span>
                                </button>
                            </>
                        ) : isStudentView ? (
                            <span
                                style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '6px',
                                    height: '32px',
                                    padding: '0 11px',
                                    borderRadius: '8px',
                                    background: '#eff6ff',
                                    border: '1px solid #bfdbfe',
                                    color: '#1e40af',
                                    fontSize: '11.5px',
                                    fontWeight: 600,
                                }}
                                title="Sinh viên được thêm hoặc nạp từ Excel trong từng Lớp học phần sẽ tự động được cấp tài khoản và đồng bộ vào danh sách này"
                            >
                                <CheckCircle2 size={13} style={{ color: '#2563eb' }} />
                                <span>Tự động đồng bộ từ Lớp học phần</span>
                            </span>
                        ) : (
                            <button
                                type="button"
                                onClick={() => setShowCreateModal(true)}
                                className="admin-btn admin-btn--primary"
                            >
                                <UserPlus size={15} />
                                <span>Thêm Giảng viên</span>
                            </button>
                        )}
                    </div>
                </header>

                {/* Quick Cohort Pills cho tab Sinh viên */}
                {isStudentView && cohorts.length > 0 && (
                    <div className="admin-cohort-ribbon" role="group" aria-label="Lọc nhanh theo lớp sinh hoạt">
                        <span className="admin-cohort-ribbon__label">
                            <Layers size={13} aria-hidden="true" />
                            <span>Lớp sinh hoạt:</span>
                        </span>
                        <div className="admin-cohort-ribbon__chips">
                            <button
                                type="button"
                                className={`admin-cohort-chip${!filters.cohort_class ? ' is-active' : ''}`}
                                onClick={() => updateFilter('cohort_class', '')}
                            >
                                Tất cả
                                <b>{formatNumber(roleSummary.studentTotal ?? displaySummary.student)}</b>
                            </button>
                            {cohorts.map((cohort) => {
                                const isActive = filters.cohort_class === cohort.code;
                                return (
                                    <button
                                        key={cohort.code}
                                        type="button"
                                        className={`admin-cohort-chip${isActive ? ' is-active' : ''}`}
                                        onClick={() => updateFilter('cohort_class', isActive ? '' : cohort.code)}
                                    >
                                        {cohort.code}
                                        <b>{formatNumber(cohort.count)}</b>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                )}

                <div className="admin-users-toolbar">
                    <div className={`admin-users-toolbar__controls${isTeacherView ? ' is-teacher-grid' : isStudentView ? ' is-student-grid' : ''}`}>
                        <label className="admin-users-filter admin-users-filter--search">
                            <span>Tìm kiếm</span>
                            <span className="admin-search">
                                <Search size={16} />
                                <input
                                    type="search"
                                    value={filters.search}
                                    onChange={(event) => updateFilter('search', event.target.value)}
                                    placeholder={
                                        isTeacherView
                                            ? 'Tìm tên giảng viên, email, khoa/bộ môn...'
                                            : isStudentView
                                                ? 'Tìm họ tên, MSSV, email, lớp SH...'
                                                : 'Tìm tên, email, MSSV...'
                                    }
                                />
                            </span>
                        </label>

                        {!isTeacherView && (
                            <label className="admin-users-filter">
                                <span>Lớp SH</span>
                                <input
                                    type="text"
                                    className="admin-input"
                                    value={filters.cohort_class || ''}
                                    onChange={(event) => updateFilter('cohort_class', event.target.value.toUpperCase())}
                                    placeholder="VD: 22CT1"
                                    style={{ textTransform: 'uppercase' }}
                                />
                            </label>
                        )}

                        {isTeacherView && (
                            <label className="admin-users-filter">
                                <span>Phân công chuyên môn</span>
                                <select
                                    className="admin-select"
                                    value={filters.assignment_status}
                                    onChange={(event) => updateFilter('assignment_status', event.target.value)}
                                >
                                    <option value="all">Tất cả giảng viên</option>
                                    <option value="assigned">Đã phân công học phần</option>
                                    <option value="unassigned">Chưa phân công</option>
                                </select>
                            </label>
                        )}

                        {(isStudentView || isTeacherView) && (
                            <label className="admin-users-filter">
                                <span>Kích hoạt mật khẩu</span>
                                <select
                                    className="admin-select"
                                    value={filters.activation_status}
                                    onChange={(event) => updateFilter('activation_status', event.target.value)}
                                >
                                    <option value="all">Tất cả</option>
                                    <option value="activated">Đã kích hoạt TK</option>
                                    <option value="pending">Chưa đổi MK tạm</option>
                                </select>
                            </label>
                        )}

                        {!isScopedView && (
                            <label className="admin-users-filter">
                                <span>Vai trò</span>
                                <select className="admin-select" value={filters.role} onChange={(event) => updateFilter('role', event.target.value)}>
                                    <option value="all">Tất cả vai trò</option>
                                    <option value="student">Sinh viên</option>
                                    <option value="teacher">Giảng viên</option>
                                    <option value="admin">Admin</option>
                                </select>
                            </label>
                        )}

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
                        <span>{formatNumber(pagination.total)} {unitLabel}</span>
                        {hasActiveFilters && (
                            <button
                                type="button"
                                className="admin-users-clear-btn"
                                onClick={resetFilters}
                                title="Đặt lại toàn bộ bộ lọc"
                            >
                                <RotateCcw size={13} />
                                <span>Xóa lọc</span>
                            </button>
                        )}
                    </div>
                </div>

                {error ? (
                    <ErrorBlock message={error} onRetry={loadUsers} />
                ) : loading && !users.length ? (
                    <LoadingBlock
                        label={`Đang tải danh sách ${unitLabel}...`}
                        subLabel="Đang đồng bộ hồ sơ tài khoản, trạng thái kích hoạt và dữ liệu học vụ..."
                    />
                ) : users.length ? (
                    <>
                        <div className="admin-table-wrap admin-users-table-wrap">
                            {isTeacherView ? (
                                <table className="admin-table admin-users-responsive-table" aria-label="Bảng danh sách Giảng viên">
                                    <thead>
                                        <tr>
                                            <th style={{ width: '48px', textAlign: 'center' }}>STT</th>
                                            <th>Giảng viên</th>
                                            <th>Kích hoạt TK</th>
                                            <th style={{ textAlign: 'center' }}>Hồ sơ phân công</th>
                                            <th className="admin-users-table__numeric">Đóng góp học liệu</th>
                                            <th>Trạng thái</th>
                                            <th className="admin-users-table__datetime">Đăng nhập cuối</th>
                                            <th className="admin-users-table__actions">Thao tác</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {users.map((user, index) => {
                                            const avatarUrl = getAvatarUrl(user.avatar);
                                            const isPending = Boolean(user.must_change_password);
                                            const courseDetails = Array.isArray(user.course_assignments_detail)
                                                ? user.course_assignments_detail
                                                : [];
                                            const classDetails = Array.isArray(user.teaching_classes_detail)
                                                ? user.teaching_classes_detail
                                                : [];
                                            const totalCoursesCount = Math.max(courseDetails.length, Number(user.assigned_courses_count || 0));
                                            const totalClassesCount = Math.max(classDetails.length, Number(user.classes_count || 0));
                                            const stt = (pagination.page - 1) * (pagination.limit || 12) + index + 1;

                                            return (
                                                <tr key={user.id}>
                                                    <td data-label="STT" style={{ textAlign: 'center', fontWeight: 650, color: '#64748b' }}>
                                                        {stt}
                                                    </td>
                                                    <td data-label="Giảng viên">
                                                        <div className="admin-user">
                                                            <div className="admin-avatar admin-avatar--teacher">
                                                                {avatarUrl ? <img src={avatarUrl} alt={user.name} /> : getInitial(user.name)}
                                                            </div>
                                                            <div className="admin-user__info">
                                                                <div className="admin-user__name-row">
                                                                    <strong>{user.name}</strong>
                                                                </div>
                                                                <span className="admin-user__email">{user.email}</span>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td data-label="Kích hoạt TK">
                                                        {isPending ? (
                                                            <span className="admin-activation-pill is-pending">
                                                                <Clock size={11} aria-hidden="true" />
                                                                <span>Chưa đổi MK tạm</span>
                                                            </span>
                                                        ) : (
                                                            <span className="admin-activation-pill is-activated">
                                                                <CheckCircle2 size={11} aria-hidden="true" />
                                                                <span>Đã kích hoạt</span>
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td data-label="Hồ sơ phân công" style={{ textAlign: 'center' }}>
                                                        <button
                                                            type="button"
                                                            onClick={() => setDetailTeacherUser(user)}
                                                            style={{
                                                                display: 'inline-flex',
                                                                alignItems: 'center',
                                                                gap: '6px',
                                                                height: '28px',
                                                                padding: '0 11px',
                                                                borderRadius: '999px',
                                                                border: totalCoursesCount > 0 || totalClassesCount > 0 ? '1px solid #bfdbfe' : '1px solid #e2e8f0',
                                                                background: totalCoursesCount > 0 || totalClassesCount > 0 ? '#eff6ff' : '#f8fafc',
                                                                color: totalCoursesCount > 0 || totalClassesCount > 0 ? '#1d4ed8' : '#64748b',
                                                                fontSize: '11.5px',
                                                                fontWeight: 700,
                                                                cursor: 'pointer',
                                                                whiteSpace: 'nowrap',
                                                            }}
                                                            title="Bấm để mở Hồ sơ phân công học phần, vai trò chuyên môn và lớp giảng dạy"
                                                        >
                                                            <span>
                                                                {formatNumber(totalCoursesCount)} học phần · {formatNumber(totalClassesCount)} lớp &raquo;
                                                            </span>
                                                        </button>
                                                    </td>
                                                    <td className="admin-users-table__numeric" data-label="Đóng góp học liệu">
                                                        <div className="admin-academic-load">
                                                            <strong>{formatNumber(user.question_count || 0)} câu hỏi</strong>
                                                            <small>{formatNumber(user.quiz_count || 0)} đề thi</small>
                                                        </div>
                                                    </td>
                                                    <td data-label="Trạng thái"><StatusBadge status={user.status} /></td>
                                                    <td className="admin-users-table__datetime" data-label="Đăng nhập cuối">
                                                        {formatDate(user.last_login_at)}
                                                    </td>
                                                    <td className="admin-users-table__actions" data-label="Thao tác">
                                                        {renderActionMenu(user)}
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            ) : isStudentView ? (
                                <table className="admin-table admin-users-responsive-table" aria-label="Bảng danh sách Sinh viên">
                                    <thead>
                                        <tr>
                                            <th>MSSV</th>
                                            <th>Sinh viên</th>
                                            <th>Lớp sinh hoạt</th>
                                            <th>Kích hoạt TK</th>
                                            <th className="admin-users-table__numeric">Học tập &amp; Thi</th>
                                            <th>Trạng thái</th>
                                            <th className="admin-users-table__actions">Thao tác</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {users.map((user) => {
                                            const avatarUrl = getAvatarUrl(user.avatar);
                                            const isPending = Boolean(user.must_change_password);
                                            return (
                                                <tr key={user.id}>
                                                    <td data-label="MSSV">
                                                        {user.student_code ? (
                                                            <span className="admin-student-code-badge">{user.student_code}</span>
                                                        ) : (
                                                            <span className="admin-muted-dash">—</span>
                                                        )}
                                                    </td>
                                                    <td data-label="Sinh viên">
                                                        <div className="admin-user">
                                                            <div className="admin-avatar admin-avatar--student">
                                                                {avatarUrl ? <img src={avatarUrl} alt={user.name} /> : getInitial(user.name)}
                                                            </div>
                                                            <div className="admin-user__info">
                                                                <strong>{user.name}</strong>
                                                                <span className="admin-user__email">{user.email}</span>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td data-label="Lớp SH">
                                                        {user.cohort_class ? (
                                                            <span className="admin-cohort-badge">{user.cohort_class}</span>
                                                        ) : (
                                                            <span className="admin-muted-dash">Chưa gán</span>
                                                        )}
                                                    </td>
                                                    <td data-label="Kích hoạt">
                                                        {isPending ? (
                                                            <span className="admin-activation-pill is-pending">
                                                                <Clock size={11} aria-hidden="true" />
                                                                <span>Chưa đổi MK tạm</span>
                                                            </span>
                                                        ) : (
                                                            <span className="admin-activation-pill is-activated">
                                                                <CheckCircle2 size={11} aria-hidden="true" />
                                                                <span>Đã kích hoạt</span>
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td className="admin-users-table__numeric" data-label="Học tập">
                                                        <div className="admin-academic-load">
                                                            <strong>{formatNumber(user.enrollment_count || 0)} lớp HP</strong>
                                                            <small>{formatNumber(user.attempt_count || 0)} lượt thi</small>
                                                        </div>
                                                    </td>
                                                    <td data-label="Trạng thái"><StatusBadge status={user.status} /></td>
                                                    <td className="admin-users-table__actions" data-label="Thao tác">
                                                        {renderActionMenu(user)}
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            ) : (
                                <table className="admin-table admin-users-responsive-table" aria-label="Danh sách người dùng">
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
                                            return (
                                                <tr key={user.id}>
                                                    <td data-label="Người dùng">
                                                        <div className="admin-user">
                                                            <div className="admin-avatar">
                                                                {avatarUrl ? <img src={avatarUrl} alt={user.name} /> : getInitial(user.name)}
                                                            </div>
                                                            <div className="admin-user__info">
                                                                <div className="admin-user__name-row">
                                                                    <strong>{user.name}</strong>
                                                                    {user.must_change_password && (
                                                                        <span className="admin-user__temp-pill">Mật khẩu tạm</span>
                                                                    )}
                                                                </div>
                                                                <span className="admin-user__email">{user.email}</span>
                                                                {user.student_code && (
                                                                    <span className="admin-user__meta-tag">
                                                                        MSSV: {user.student_code}{user.cohort_class ? ` · Lớp: ${user.cohort_class}` : ''}
                                                                    </span>
                                                                )}
                                                                {user.school && <span>{user.school}</span>}
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td data-label="Vai trò"><RoleBadge role={user.role} /></td>
                                                    <td data-label="Trạng thái"><StatusBadge status={user.status} /></td>
                                                    <td className="admin-users-table__numeric" data-label="Dữ liệu">
                                                        {user.role === 'teacher'
                                                            ? `${formatNumber(user.quiz_count)} bài thi`
                                                            : `${formatNumber(user.attempt_count)} lượt thi`}
                                                    </td>
                                                    <td className="admin-users-table__datetime" data-label="Đăng nhập cuối">{formatDate(user.last_login_at)}</td>
                                                    <td className="admin-users-table__actions" data-label="Thao tác">
                                                        {renderActionMenu(user)}
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            )}
                        </div>
                        <div className="admin-pagination">
                            <button
                                className="admin-btn admin-btn--secondary"
                                disabled={pagination.page <= 1}
                                onClick={() => changePage(pagination.page - 1)}
                            >
                                Trước
                            </button>
                            <span>Trang {pagination.page}/{pagination.totalPages} · {formatNumber(pagination.total)} {unitLabel}</span>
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
                    <EmptyBlock
                        icon={isTeacherView ? GraduationCap : isStudentView ? UserCheck : Users}
                        title={isTeacherView ? 'Chưa có giảng viên phù hợp' : isStudentView ? 'Chưa có sinh viên phù hợp' : 'Không có người dùng phù hợp'}
                        description="Thử thay đổi bộ lọc, lớp sinh hoạt hoặc từ khóa tìm kiếm."
                    />
                )}
            </section>

            <CreateUserModal
                isOpen={showCreateModal}
                defaultRole="teacher"
                lockRole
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

            <ImportTeachersModal
                isOpen={showTeacherImportModal}
                onClose={() => setShowTeacherImportModal(false)}
                onImportSuccess={() => {
                    loadUsers();
                    if (onChanged) onChanged();
                }}
            />

            {detailTeacherUser && (
                <div
                    className="gradebook-modal-backdrop"
                    role="dialog"
                    aria-modal="true"
                    aria-label={`Hồ sơ phân công giảng viên ${detailTeacherUser.name}`}
                    onMouseDown={(e) => e.target === e.currentTarget && setDetailTeacherUser(null)}
                    style={{
                        position: 'fixed',
                        inset: 0,
                        zIndex: 1300,
                        background: 'rgba(15, 23, 42, 0.48)',
                        backdropFilter: 'blur(3px)',
                        display: 'grid',
                        placeItems: 'center',
                        padding: '16px',
                    }}
                >
                    <div
                        style={{
                            width: 'min(760px, calc(100vw - 32px))',
                            maxHeight: '86vh',
                            background: '#ffffff',
                            borderRadius: '14px',
                            border: '1px solid #e2e8f0',
                            boxShadow: '0 24px 60px rgba(15, 23, 42, 0.22)',
                            display: 'flex',
                            flexDirection: 'column',
                            overflow: 'hidden',
                        }}
                    >
                        <div
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: '12px',
                                padding: '16px 20px',
                                borderBottom: '1px solid #e2e8f0',
                                background: '#f8fafc',
                            }}
                        >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                <div className="admin-avatar admin-avatar--teacher" style={{ width: 42, height: 42, fontSize: 16 }}>
                                    {getInitial(detailTeacherUser.name)}
                                </div>
                                <div>
                                    <h3 style={{ margin: 0, fontSize: '15.5px', fontWeight: 750, color: '#0f172a' }}>
                                        Hồ sơ Phân công Chuyên môn — {detailTeacherUser.name}
                                    </h3>
                                    <span style={{ fontSize: '12px', color: '#64748b' }}>
                                        {detailTeacherUser.email}
                                        {detailTeacherUser.department ? ` · ${detailTeacherUser.department}` : ''}
                                    </span>
                                </div>
                            </div>
                            <button
                                type="button"
                                className="admin-btn admin-btn--secondary"
                                onClick={() => setDetailTeacherUser(null)}
                                style={{ height: 32, padding: '0 12px', fontSize: 12 }}
                            >
                                Đóng
                            </button>
                        </div>

                        <div style={{ padding: '16px 20px', overflowY: 'auto', display: 'grid', gap: '18px' }}>
                            {/* Phần 1: Các học phần và vai trò chuyên môn */}
                            <div>
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                                    <strong style={{ fontSize: '13px', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                        <BookOpen size={15} style={{ color: '#2563eb' }} />
                                        1. Học phần &amp; Nhiệm vụ Chuyên môn ({(detailTeacherUser.course_assignments_detail || []).length} học phần)
                                    </strong>
                                </div>
                                {(detailTeacherUser.course_assignments_detail || []).length > 0 ? (
                                    <div style={{ border: '1px solid #e2e8f0', borderRadius: '9px', overflow: 'hidden' }}>
                                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
                                            <thead>
                                                <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#64748b', fontSize: '11px', textTransform: 'uppercase' }}>
                                                    <th style={{ padding: '9px 12px', textAlign: 'left', width: '105px' }}>Mã HP</th>
                                                    <th style={{ padding: '9px 12px', textAlign: 'left' }}>Tên học phần</th>
                                                    <th style={{ padding: '9px 12px', textAlign: 'left', width: '140px' }}>Học kỳ</th>
                                                    <th style={{ padding: '9px 12px', textAlign: 'left' }}>Vai trò đảm nhiệm</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {(detailTeacherUser.course_assignments_detail || []).map((cd) => {
                                                    const courseRoles = getNormalizedRoles(cd.roles);
                                                    return (
                                                        <tr key={cd.course_id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                                                            <td style={{ padding: '10px 12px', fontWeight: 800, fontFamily: 'monospace', color: '#1d4ed8' }}>
                                                                {cd.course_code}
                                                            </td>
                                                            <td style={{ padding: '10px 12px', fontWeight: 650, color: '#0f172a' }}>
                                                                {cd.course_name} ({cd.credits || 3} TC)
                                                            </td>
                                                            <td style={{ padding: '10px 12px', color: '#64748b' }}>
                                                                {cd.semester_name || 'Học kỳ hiện tại'}
                                                            </td>
                                                            <td style={{ padding: '10px 12px' }}>
                                                                <div className="admin-role-chips">
                                                                    {courseRoles.map((roleKey) => {
                                                                        const meta = ASSIGNMENT_ROLE_META[roleKey];
                                                                        const RoleIcon = meta.Icon;
                                                                        return (
                                                                            <span key={roleKey} className={`admin-role-chip ${meta.tone}`}>
                                                                                <RoleIcon size={11} />
                                                                                <span>{meta.label}</span>
                                                                            </span>
                                                                        );
                                                                    })}
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    );
                                                })}
                                            </tbody>
                                        </table>
                                    </div>
                                ) : (
                                    <div style={{ padding: '16px', borderRadius: '8px', background: '#f8fafc', border: '1px dashed #cbd5e1', color: '#64748b', fontSize: '12.5px', textAlign: 'center' }}>
                                        Giảng viên này hiện chưa được phân công nhiệm vụ trên học phần nào.
                                    </div>
                                )}
                            </div>

                            {/* Phần 2: Các lớp học phần trực tiếp giảng dạy */}
                            <div>
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                                    <strong style={{ fontSize: '13px', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                        <Layers size={15} style={{ color: '#059669' }} />
                                        2. Lớp học phần trực tiếp đứng lớp ({(detailTeacherUser.teaching_classes_detail || []).length} lớp)
                                    </strong>
                                </div>
                                {(detailTeacherUser.teaching_classes_detail || []).length > 0 ? (
                                    <div style={{ border: '1px solid #e2e8f0', borderRadius: '9px', overflow: 'hidden' }}>
                                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
                                            <thead>
                                                <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#64748b', fontSize: '11px', textTransform: 'uppercase' }}>
                                                    <th style={{ padding: '9px 12px', textAlign: 'left', width: '105px' }}>Mã lớp</th>
                                                    <th style={{ padding: '9px 12px', textAlign: 'left' }}>Tên lớp học phần</th>
                                                    <th style={{ padding: '9px 12px', textAlign: 'left' }}>Học phần</th>
                                                    <th style={{ padding: '9px 12px', textAlign: 'left', width: '140px' }}>Học kỳ</th>
                                                    <th style={{ padding: '9px 12px', textAlign: 'center', width: '90px' }}>Sĩ số</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {(detailTeacherUser.teaching_classes_detail || []).map((cls) => (
                                                    <tr key={cls.class_id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                                                        <td style={{ padding: '10px 12px', fontWeight: 800, color: '#047857' }}>
                                                            {cls.class_code}
                                                        </td>
                                                        <td style={{ padding: '10px 12px', fontWeight: 650, color: '#0f172a' }}>
                                                            {cls.class_name || cls.course_name}
                                                        </td>
                                                        <td style={{ padding: '10px 12px', color: '#334155' }}>
                                                            [{cls.course_code}] {cls.course_name}
                                                        </td>
                                                        <td style={{ padding: '10px 12px', color: '#64748b' }}>
                                                            {cls.semester_name || '—'}
                                                        </td>
                                                        <td style={{ padding: '10px 12px', textAlign: 'center', fontWeight: 700, color: '#0f172a' }}>
                                                            {cls.student_count || 0} SV
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                ) : (
                                    <div style={{ padding: '16px', borderRadius: '8px', background: '#f8fafc', border: '1px dashed #cbd5e1', color: '#64748b', fontSize: '12.5px', textAlign: 'center' }}>
                                        Giảng viên này hiện chỉ tham gia công tác học thuật (Biên soạn / Phản biện đề) và chưa trực tiếp đứng lớp học phần nào.
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {renderFloatingActionMenu()}
        </section>
    );
}
