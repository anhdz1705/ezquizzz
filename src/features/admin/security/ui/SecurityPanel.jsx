import { useEffect, useRef, useState } from 'react';
import { Loader2, QrCode, ShieldCheck } from 'lucide-react';
import { QRCodeCanvas } from 'qrcode.react';
import { toast } from 'react-toastify';
import SessionManager from '@/features/auth-session/ui/SessionManager';
import {
    disableTwoFactor,
    enableTwoFactor,
    getTwoFactorStatus,
    setupTwoFactor,
} from '../api/securityApi';

export default function SecurityPanel({ cachedData = null, onCacheUpdate = null }) {
    const [enabled, setEnabled] = useState(() => cachedData?.enabled ?? false);
    const [setup, setSetup] = useState(null);
    const [code, setCode] = useState('');
    const [loading, setLoading] = useState(() => cachedData === null);
    const [busy, setBusy] = useState(false);
    const actionInFlightRef = useRef(false);

    useEffect(() => {
        getTwoFactorStatus()
            .then((response) => {
                const nextEnabled = !!response.enabled;
                setEnabled(nextEnabled);
                onCacheUpdate?.({ enabled: nextEnabled });
            })
            .catch((error) => toast.error(error.message))
            .finally(() => setLoading(false));
    }, [onCacheUpdate]);

    const beginSetup = async () => {
        if (actionInFlightRef.current) return;
        actionInFlightRef.current = true;
        setBusy(true);
        try {
            setSetup(await setupTwoFactor());
            setCode('');
        } catch (error) {
            toast.error(error.message);
        } finally {
            actionInFlightRef.current = false;
            setBusy(false);
        }
    };

    const confirm = async () => {
        if (actionInFlightRef.current) return;
        actionInFlightRef.current = true;
        setBusy(true);
        try {
            if (enabled) {
                await disableTwoFactor(code);
                setEnabled(false);
                onCacheUpdate?.({ enabled: false });
                toast.success('Đã tắt xác thực hai lớp.');
            } else {
                await enableTwoFactor(code);
                setEnabled(true);
                onCacheUpdate?.({ enabled: true });
                setSetup(null);
                toast.success('Đã bật xác thực hai lớp.');
            }
            setCode('');
        } catch (error) {
            toast.error(error.message);
        } finally {
            actionInFlightRef.current = false;
            setBusy(false);
        }
    };

    return (
        <div className="feat-stack admin-security-panel">
            <section className="feat-card admin-security-two-factor">
                <div className="feat-card__head">
                    <div>
                        <h2><ShieldCheck size={22} /> Xác thực hai lớp cho Admin</h2>
                        <p>TOTP bảo vệ tài khoản có quyền toàn hệ thống.</p>
                    </div>
                    <span className={`feat-status ${loading ? 'is-loading' : enabled ? 'is-on' : 'is-off'}`}>
                        {loading ? 'Đang kiểm tra' : enabled ? 'Đang bật' : 'Chưa bật'}
                    </span>
                </div>
                {!enabled && !setup && (
                    <button type="button" className="feat-button admin-security-two-factor__setup" onClick={beginSetup} disabled={busy || loading}>
                        {busy ? <Loader2 size={16} className="teacher-spin" /> : <QrCode size={16} />}
                        Thiết lập ứng dụng TOTP
                    </button>
                )}
                {setup && !enabled && (
                    <div className="feat-two-factor">
                        <QRCodeCanvas value={setup.otpauthUri} size={168} />
                        <div>
                            <strong>Quét QR bằng Google Authenticator hoặc ứng dụng TOTP</strong>
                            <small>Khóa thủ công: <code>{setup.secret}</code></small>
                            <input value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="Mã 6 chữ số" />
                            <button type="button" className="feat-button" onClick={confirm} disabled={busy || code.length !== 6}>Xác nhận bật 2FA</button>
                        </div>
                    </div>
                )}
                {enabled && (
                    <div className="feat-inline-form">
                        <input value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="Nhập mã TOTP để tắt" />
                        <button type="button" className="feat-button feat-button--danger" onClick={confirm} disabled={busy || code.length !== 6}>Tắt 2FA</button>
                    </div>
                )}
            </section>
            <SessionManager />
        </div>
    );
}
