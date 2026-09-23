import { useCallback, useEffect, useState } from 'react';
import { Laptop, Loader2, LogOut, RefreshCw, Smartphone } from 'lucide-react';
import { toast } from 'react-toastify';
import {
    getSessions,
    revokeOtherSessions,
    revokeSession,
} from '../api/sessionApi';
import './SessionManager.css';

function getDeviceLabel(userAgent = '') {
    if (!userAgent) return 'Thiết bị không xác định';
    const mobile = /Android|iPhone|iPad/i.test(userAgent);
    const browser = /Edg\//.test(userAgent)
        ? 'Edge'
        : /Chrome\//.test(userAgent)
            ? 'Chrome'
            : /Firefox\//.test(userAgent)
                ? 'Firefox'
                : /Safari\//.test(userAgent)
                    ? 'Safari'
                    : 'Trình duyệt';
    return `${mobile ? 'Di động' : 'Máy tính'} · ${browser}`;
}

function getIpLabel(ipAddress = '') {
    const normalizedAddress = String(ipAddress || '').trim().toLowerCase();
    if (!normalizedAddress) return 'Không rõ IP';
    if (['::1', '0:0:0:0:0:0:0:1', '127.0.0.1', '::ffff:127.0.0.1'].includes(normalizedAddress)) {
        return 'Thiết bị cục bộ';
    }
    return normalizedAddress.replace(/^::ffff:/, '');
}

export default function SessionManager() {
    const [sessions, setSessions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState('');

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const response = await getSessions();
            setSessions(response.data || []);
        } catch (error) {
            toast.error(error.message);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        load();
    }, [load]);

    const revoke = async (id) => {
        setBusy(id);
        try {
            await revokeSession(id);
            setSessions((items) => items.filter((item) => item.id !== id));
            toast.success('Đã thu hồi phiên đăng nhập.');
        } catch (error) {
            toast.error(error.message);
        } finally {
            setBusy('');
        }
    };

    const revokeOthers = async () => {
        setBusy('others');
        try {
            const response = await revokeOtherSessions();
            setSessions((items) => items.filter((item) => item.current));
            toast.success(`Đã thu hồi ${response.revokedCount || 0} phiên khác.`);
        } catch (error) {
            toast.error(error.message);
        } finally {
            setBusy('');
        }
    };

    return (
        <section className="auth-session-manager">
            <div className="auth-session-manager__head">
                <div>
                    <h3>Thiết bị đang đăng nhập</h3>
                    <p>Kiểm tra và thu hồi các phiên bạn không còn sử dụng.</p>
                </div>
                <button type="button" className="auth-session-manager__refresh" onClick={load} disabled={loading}>
                    <RefreshCw size={15} /> Làm mới
                </button>
            </div>
            {loading ? (
                <div className="auth-session-manager__empty"><Loader2 size={18} className="teacher-spin" /> Đang tải phiên...</div>
            ) : (
                <div className="auth-session-manager__list">
                    {sessions.map((session) => {
                        const mobile = /Android|iPhone|iPad/i.test(session.userAgent || '');
                        const Icon = mobile ? Smartphone : Laptop;
                        return (
                            <div className="auth-session-manager__item" key={session.id}>
                                <span className="auth-session-manager__device-icon" aria-hidden="true"><Icon size={18} /></span>
                                <div className="auth-session-manager__device">
                                    <div className="auth-session-manager__device-title">
                                        <strong>{getDeviceLabel(session.userAgent)}</strong>
                                        {session.current && <span className="auth-session-manager__current">Hiện tại</span>}
                                    </div>
                                    <small>
                                        {getIpLabel(session.ipAddress)} · hoạt động {new Date(session.lastUsedAt || session.createdAt).toLocaleString('vi-VN')}
                                    </small>
                                </div>
                                {!session.current && (
                                    <button type="button" className="auth-session-manager__revoke" onClick={() => revoke(session.id)} disabled={busy === session.id}>
                                        {busy === session.id ? <Loader2 size={15} className="teacher-spin" /> : <LogOut size={15} />}
                                        Thu hồi
                                    </button>
                                )}
                            </div>
                        );
                    })}
                    {sessions.length === 0 && <div className="auth-session-manager__empty">Không có phiên đang hoạt động.</div>}
                </div>
            )}
            {sessions.some((session) => !session.current) && (
                <button type="button" className="auth-session-manager__revoke-all" onClick={revokeOthers} disabled={busy === 'others'}>
                    Thu hồi tất cả phiên khác
                </button>
            )}
        </section>
    );
}
