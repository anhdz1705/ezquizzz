import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import { Database, FileSpreadsheet, Loader2, RotateCcw, ScrollText, Search } from 'lucide-react';
import { toast } from 'react-toastify';
import { EmptyBlock, ErrorBlock, LoadingBlock } from '@/features/admin/shared/ui/blocks';
import { formatNumber } from '@/features/admin/shared/lib/format';
import { downloadActivityLogsExcel, getActivityLogs } from '../api/securityApi';
import {
    formatAuditDateGroup,
    formatAuditTime,
    getAuditActionMeta,
    getAuditDateKey,
    getAuditIpDisplay,
    getAuditRoleMeta,
    getAuditTarget,
} from '../lib/auditDisplay';

export default function AuditLogPanel({ onRefreshDashboard, dashboardLoading = false, cachedData = null, onCacheUpdate = null }) {
    const [logs, setLogs] = useState(() => cachedData?.logs || []);
    const [actions, setActions] = useState(() => cachedData?.actions || []);
    const [filters, setFilters] = useState(() => cachedData?.filters || {
        search: '',
        action: '',
        startDate: '',
        endDate: '',
        page: 1,
    });
    const [pagination, setPagination] = useState(() => cachedData?.pagination || { page: 1, totalPages: 1, total: 0 });
    const [loading, setLoading] = useState(() => !cachedData);
    const [exportingExcel, setExportingExcel] = useState(false);
    const [error, setError] = useState('');
    const prevSearchRef = useRef(filters.search || '');

    const load = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const response = await getActivityLogs({ ...filters, limit: 30 });
            const nextLogs = response.data || [];
            const nextActions = response.actions || [];
            const nextPagination = response.pagination || { page: filters.page, totalPages: 1, total: nextLogs.length };
            setLogs(nextLogs);
            setActions(nextActions);
            setPagination(nextPagination);
            onCacheUpdate?.({
                logs: nextLogs,
                actions: nextActions,
                filters,
                pagination: nextPagination,
            });
        } catch (loadError) {
            setError(loadError.message);
            toast.error(loadError.message);
        } finally {
            setLoading(false);
        }
    }, [filters, onCacheUpdate]);

    useEffect(() => {
        const searchChanged = prevSearchRef.current !== (filters.search || '');
        prevSearchRef.current = filters.search || '';
        if (searchChanged) {
            const timer = window.setTimeout(load, 200);
            return () => window.clearTimeout(timer);
        }
        load();
        return undefined;
    }, [filters.search, load]);

    const refreshAll = async () => {
        await Promise.all([load(), onRefreshDashboard?.()]);
    };

    const hasActiveFilters = Boolean(
        (filters.search || '').trim() || filters.action || filters.startDate || filters.endDate
    );

    const resetFilters = () => {
        setFilters({ search: '', action: '', startDate: '', endDate: '', page: 1 });
    };

    const exportAuditExcel = async () => {
        if (!logs.length || exportingExcel) return;
        setExportingExcel(true);
        try {
            await downloadActivityLogsExcel(filters);
            toast.success('Đã xuất nhật ký kiểm toán ra tệp Excel (.xlsx).');
        } catch (exportError) {
            toast.error(exportError.message || 'Không thể xuất nhật ký kiểm toán Excel.');
        } finally {
            setExportingExcel(false);
        }
    };

    return (
        <section className="admin-section admin-audit-panel">
            <section className="admin-audit-workspace" aria-label="Nhật ký kiểm toán hệ thống">
                <header className="admin-audit-toolbar">
                    <div className="admin-audit-toolbar__top">
                        <div className="admin-audit-toolbar__intro">
                            <span className="admin-audit-toolbar__icon" aria-hidden="true"><ScrollText size={17} /></span>
                            <div>
                                <strong>Dòng sự kiện</strong>
                                <span>{formatNumber(pagination.total || logs.length)} sự kiện được ghi nhận</span>
                            </div>
                        </div>
                        <div className="admin-audit-toolbar__actions">
                            {hasActiveFilters && (
                                <button type="button" className="admin-btn admin-btn--secondary" onClick={resetFilters}>
                                    <RotateCcw size={14} /> Xóa lọc
                                </button>
                            )}
                            {logs.length > 0 && (
                                <button
                                    type="button"
                                    className="admin-btn admin-btn--secondary admin-audit-excel-btn"
                                    onClick={exportAuditExcel}
                                    disabled={exportingExcel}
                                >
                                    {exportingExcel ? <Loader2 size={15} className="teacher-spin" /> : <FileSpreadsheet size={15} />}
                                    <span>{exportingExcel ? 'Đang xuất...' : 'Xuất Excel (.xlsx)'}</span>
                                </button>
                            )}
                            <button type="button" className="admin-btn admin-btn--secondary" onClick={refreshAll} disabled={loading || dashboardLoading}>
                                <Database size={15} /> Cập nhật số liệu
                            </button>
                        </div>
                    </div>
                    <div className="admin-audit-toolbar__controls">
                        <label className="admin-filter-field admin-audit-filter--search">
                            <span>Tìm kiếm</span>
                            <span className="admin-search">
                                <Search size={16} />
                                <input
                                    type="search"
                                    value={filters.search}
                                    onChange={(event) => setFilters((current) => ({ ...current, search: event.target.value, page: 1 }))}
                                    placeholder="Tìm người thực hiện, đối tượng hoặc hành động..."
                                />
                            </span>
                        </label>
                        <label className="admin-filter-field">
                            <span>Hành động</span>
                            <select className="admin-select" value={filters.action} onChange={(event) => setFilters((current) => ({ ...current, action: event.target.value, page: 1 }))}>
                                <option value="">Tất cả hành động</option>
                                {actions.map((item) => (
                                    <option key={item.action} value={item.action}>
                                        {getAuditActionMeta(item.action).label} ({item.total})
                                    </option>
                                ))}
                            </select>
                        </label>
                        <label className="admin-filter-field admin-audit-filter--date">
                            <span>Từ ngày</span>
                            <input
                                type="date"
                                className="admin-select"
                                value={filters.startDate || ''}
                                max={filters.endDate || undefined}
                                onChange={(event) => setFilters((current) => ({ ...current, startDate: event.target.value, page: 1 }))}
                                aria-label="Lọc nhật ký từ ngày"
                            />
                        </label>
                        <label className="admin-filter-field admin-audit-filter--date">
                            <span>Đến ngày</span>
                            <input
                                type="date"
                                className="admin-select"
                                value={filters.endDate || ''}
                                min={filters.startDate || undefined}
                                onChange={(event) => setFilters((current) => ({ ...current, endDate: event.target.value, page: 1 }))}
                                aria-label="Lọc nhật ký đến ngày"
                            />
                        </label>
                    </div>
                </header>

                {error ? (
                    <ErrorBlock message={error} onRetry={load} />
                ) : loading && !logs.length ? (
                    <LoadingBlock
                        label="Đang tải nhật ký kiểm toán hệ thống..."
                        subLabel="Đang truy xuất các hoạt động bảo mật, đăng nhập và phân quyền..."
                    />
                ) : logs.length ? (
                    <>
                    <div className="admin-table-wrap admin-audit-table-wrap">
                        <table className="admin-table admin-audit-table">
                            <thead>
                                <tr>
                                    <th>Thời gian</th>
                                    <th>Người thực hiện</th>
                                    <th>Hành động</th>
                                    <th>Đối tượng</th>
                                    <th>IP</th>
                                </tr>
                            </thead>
                            <tbody>
                                {logs.map((log, index) => {
                                    const currentDateKey = getAuditDateKey(log.createdAt);
                                    const previousDateKey = index > 0 ? getAuditDateKey(logs[index - 1].createdAt) : null;
                                    const actionMeta = getAuditActionMeta(log.action);
                                    const target = getAuditTarget(log);
                                    const ipDisplay = getAuditIpDisplay(log.ipAddress);
                                    const roleMeta = getAuditRoleMeta(log.userRole);
                                    return (
                                        <Fragment key={log.id}>
                                            {currentDateKey !== previousDateKey && (
                                                <tr className="admin-audit-date-row">
                                                    <td colSpan="5">{formatAuditDateGroup(log.createdAt)}</td>
                                                </tr>
                                            )}
                                            <tr>
                                                <td className="admin-audit-time"><time dateTime={log.createdAt}>{formatAuditTime(log.createdAt)}</time></td>
                                                <td>
                                                    <div className="admin-audit-person">
                                                        <div className="admin-audit-person__identity">
                                                            <strong>{log.userName || 'Hệ thống'}</strong>
                                                            {roleMeta && (
                                                                <span className={`admin-audit-role admin-audit-role--${roleMeta.tone}`}>
                                                                    {roleMeta.label}
                                                                </span>
                                                            )}
                                                        </div>
                                                        {log.userEmail && <small>{log.userEmail}</small>}
                                                    </div>
                                                </td>
                                                <td>
                                                    <span className={`admin-audit-action admin-audit-action--${actionMeta.tone}`} title={log.action}>
                                                        {actionMeta.label}
                                                    </span>
                                                </td>
                                                <td>
                                                    <div className="admin-audit-target">
                                                        <strong>{target.label}</strong>
                                                        {target.description && <small>{target.description}</small>}
                                                    </div>
                                                </td>
                                                <td className="admin-audit-ip">
                                                    {ipDisplay.isLocal ? (
                                                        <span className="admin-audit-ip__local">{ipDisplay.label}</span>
                                                    ) : (
                                                        <code>{ipDisplay.label}</code>
                                                    )}
                                                </td>
                                            </tr>
                                        </Fragment>
                                    );
                                })}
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
                                    Trang trước
                                </button>
                                <span>Trang {pagination.page} / {pagination.totalPages} ({formatNumber(pagination.total)} sự kiện)</span>
                                <button
                                    type="button"
                                    className="admin-btn admin-btn--secondary"
                                    disabled={pagination.page >= pagination.totalPages}
                                    onClick={() => setFilters((current) => ({ ...current, page: current.page + 1 }))}
                                >
                                    Trang sau
                                </button>
                            </div>
                        )}
                    </>
                ) : (
                    <EmptyBlock icon={ScrollText} title="Chưa có nhật ký phù hợp" description="Thử thay đổi từ khóa hoặc bộ lọc hành động." />
                )}
            </section>
        </section>
    );
}
