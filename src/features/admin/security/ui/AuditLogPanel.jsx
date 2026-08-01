import { useCallback, useEffect, useState } from 'react';
import { Loader2, RefreshCw, Search } from 'lucide-react';
import { toast } from 'react-toastify';
import { getActivityLogs } from '../api/securityApi';

export default function AuditLogPanel() {
    const [logs, setLogs] = useState([]);
    const [actions, setActions] = useState([]);
    const [filters, setFilters] = useState({ search: '', action: '' });
    const [loading, setLoading] = useState(true);

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const response = await getActivityLogs({ ...filters, limit: 50 });
            setLogs(response.data || []);
            setActions(response.actions || []);
        } catch (error) {
            toast.error(error.message);
        } finally {
            setLoading(false);
        }
    }, [filters]);

    useEffect(() => {
        const timer = window.setTimeout(load, 250);
        return () => window.clearTimeout(timer);
    }, [load]);

    return (
        <section className="feat-card">
            <div className="feat-card__head">
                <div>
                    <h2>Nhật ký kiểm toán</h2>
                    <p>Theo dõi hành động quản trị, đối tượng tác động và nguồn truy cập.</p>
                </div>
                <button type="button" className="feat-button feat-button--quiet" onClick={load}><RefreshCw size={15} /> Làm mới</button>
            </div>
            <div className="feat-filters">
                <label><Search size={16} /><input value={filters.search} onChange={(event) => setFilters((current) => ({ ...current, search: event.target.value }))} placeholder="Tìm người dùng hoặc hành động" /></label>
                <select value={filters.action} onChange={(event) => setFilters((current) => ({ ...current, action: event.target.value }))}>
                    <option value="">Tất cả hành động</option>
                    {actions.map((item) => <option key={item.action} value={item.action}>{item.action} ({item.total})</option>)}
                </select>
            </div>
            {loading ? (
                <div className="feat-empty"><Loader2 size={18} className="teacher-spin" /> Đang tải nhật ký...</div>
            ) : (
                <div className="feat-table-wrap">
                    <table className="feat-table">
                        <thead><tr><th>Thời gian</th><th>Người thực hiện</th><th>Hành động</th><th>Đối tượng</th><th>IP</th></tr></thead>
                        <tbody>
                            {logs.map((log) => (
                                <tr key={log.id}>
                                    <td>{new Date(log.createdAt).toLocaleString('vi-VN')}</td>
                                    <td><strong>{log.userName || 'Hệ thống'}</strong><small>{log.userEmail}</small></td>
                                    <td><code>{log.action}</code></td>
                                    <td>{log.targetType || '—'} {log.targetId ? `#${log.targetId}` : ''}</td>
                                    <td>{log.ipAddress || '—'}</td>
                                </tr>
                            ))}
                            {!logs.length && <tr><td colSpan="5">Chưa có nhật ký phù hợp.</td></tr>}
                        </tbody>
                    </table>
                </div>
            )}
        </section>
    );
}
