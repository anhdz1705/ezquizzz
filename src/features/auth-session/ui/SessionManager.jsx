import { useCallback, useEffect, useState } from 'react';
import { Clock, Globe, Laptop, Loader2, LogOut, MonitorCheck, RefreshCw, ShieldAlert, Smartphone } from 'lucide-react';
import { toast } from 'react-toastify';
import {
    getSessions,
    revokeOtherSessions,
    revokeSession,
} from '../api/sessionApi';
import './SessionManager.css';

function getDeviceLabel(userAgent = '') {
    if (!userAgent) return 'Thiết bị khảo thí';
    const mobile = /Android|iPhone|iPad/i.test(userAgent);
    const os = /Windows/i.test(userAgent)
        ? 'Windows'
        : /Mac OS X|Macintosh/i.test(userAgent)
            ? 'macOS'
            : /Android/i.test(userAgent)
                ? 'Android'
                : /iPhone|iPad/i.test(userAgent)
                    ? 'iOS'
                    : /Linux/i.test(userAgent)
                        ? 'Linux'
                        : '';
    const browser = /Edg\//.test(userAgent)
        ? 'Microsoft Edge'
        : /Chrome\//.test(userAgent)
            ? 'Google Chrome'
            : /Firefox\//.test(userAgent)
                ? 'Mozilla Firefox'
                : /Safari\//.test(userAgent)
                    ? 'Safari'
                    : 'Trình duyệt web';
    return `${mobile ? 'Di động' : 'Máy tính'}${os ? ` (${os})` : ''} · ${browser}`;
}

function getIpLabel(ipAddress = '') {
    const normalizedAddress = String(ipAddress || '').trim().toLowerCase();
    if (!normalizedAddress) return 'Mạng nội bộ';
    if (['::1', '0:0:0:0:0:0:0:1', '127.0.0.1', '::ffff:127.0.0.1'].includes(normalizedAddress)) {
        return 'Thiết bị cục bộ (Local)';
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
            setSessions(response.data || response.sessions || []);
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
                <div className="auth-session-manager__head-left">
                    <span className="auth-session-manager__head-icon" aria-hidden="true">
                        <MonitorCheck size={17} />
                    </span>
                    <div>
                        <div className="auth-session-manager__title-row">
                            <h3>Thiết bị đang đăng nhập</h3>
                            {!loading && (
                                <span className="auth-session-manager__count-pill">
                                    {sessions.length} phiên hoạt động
                                </span>
                            )}
                        </div>
                        <p>Kiểm soát các thiết bị đang truy cập tài khoản khảo thí của bạn.</p>
                    </div>
                </div>
                <button type="button" className="auth-session-manager__refresh" onClick={load} disabled={loading}>
                    <RefreshCw size={14} className={loading ? 'teacher-spin' : ''} /> Làm mới
                </button>
            </div>
            {loading ? (
                <div className="auth-session-manager__empty"><Loader2 size={18} className="teacher-spin" /> Đang tải danh sách thiết bị...</div>
            ) : (
                <div className="auth-session-manager__list">
                    {sessions.map((session) => {
                        const mobile = /Android|iPhone|iPad/i.test(session.userAgent || '');
                        const Icon = mobile ? Smartphone : Laptop;
                        const activeTime = session.lastUsedAt || session.createdAt;
                        return (
                            <div
                                className={`auth-session-manager__item${session.current ? ' is-current' : ''}`}
                                key={session.id}
                            >
                                <span className={`auth-session-manager__device-icon${session.current ? ' is-current' : ''}`} aria-hidden="true">
                                    <Icon size={18} />
                                </span>
                                <div className="auth-session-manager__device">
                                    <div className="auth-session-manager__device-title">
                                        <strong>{getDeviceLabel(session.userAgent)}</strong>
                                        {session.current && (
                                            <span className="auth-session-manager__current">
                                                <span className="auth-session-manager__pulse" aria-hidden="true" />
                                                Phiên hiện tại
                                            </span>
                                        )}
                                    </div>
                                    <div className="auth-session-manager__meta-row">
                                        <span className="auth-session-manager__meta-chip">
                                            <Globe size={11} />
                                            {getIpLabel(session.ipAddress)}
                                        </span>
                                        {activeTime && (
                                            <span className="auth-session-manager__meta-chip">
                                                <Clock size={11} />
                                                Hoạt động: {new Date(activeTime).toLocaleString('vi-VN')}
                                            </span>
                                        )}
                                    </div>
                                </div>
                                {!session.current && (
                                    <button type="button" className="auth-session-manager__revoke" onClick={() => revoke(session.id)} disabled={busy === session.id}>
                                        {busy === session.id ? <Loader2 size={14} className="teacher-spin" /> : <LogOut size={14} />}
                                        Thu hồi
                                    </button>
                                )}
                            </div>
                        );
                    })}
                    {sessions.length === 0 && (
                        <div className="auth-session-manager__empty">
                            Không có phiên đăng nhập nào đang hoạt động.
                        </div>
                    )}
                </div>
            )}
            <div className="auth-session-manager__foot">
                <div className="auth-session-manager__security-tip">
                    <ShieldAlert size={14} />
                    <span>Nên thu hồi các phiên đăng nhập trên thiết bị lạ hoặc không còn sử dụng. Khi dự thi có giám sát, hệ thống chỉ cho phép 1 thiết bị hoạt động duy nhất.</span>
                </div>
                {sessions.some((session) => !session.current) && (
                    <button type="button" className="auth-session-manager__revoke-all" onClick={revokeOthers} disabled={busy === 'others'}>
                        <LogOut size={14} />
                        Thu hồi tất cả thiết bị khác
                    </button>
                )}
            </div>
        </section>
    );
}
