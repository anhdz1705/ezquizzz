import { useCallback, useEffect, useRef, useState } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import { toast } from 'react-toastify';
import { Check, CheckCircle, Copy, Download, Link2, Loader2, Power, RefreshCw, Share2, X } from 'lucide-react';
import * as api from '@/features/teacher/api';
import TeacherState from '@/features/teacher/shared/ui/TeacherState';
import ConfirmModal from '@/shared/ui/ConfirmModal';

export default function ShareQuizModal({ quiz, onClose, onChanged }) {
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [copied, setCopied] = useState('');
    const [expiresAt, setExpiresAt] = useState('');
    const [maxUses, setMaxUses] = useState(0);
    const [confirmAction, setConfirmAction] = useState(null);
    const copyTimerRef = useRef(null);

    const loadJoinCode = useCallback(() => {
        setLoading(true);
        api.getQuizJoinCode(quiz.id)
            .then((res) => {
                const nextData = res.data;
                setData(nextData);
                setMaxUses(Number(nextData?.joinMaxUses || 0));
                if (nextData?.joinExpiresAt) {
                    const date = new Date(nextData.joinExpiresAt);
                    const offsetMs = date.getTimezoneOffset() * 60 * 1000;
                    setExpiresAt(new Date(date.getTime() - offsetMs).toISOString().slice(0, 16));
                } else {
                    setExpiresAt('');
                }
            })
            .catch((error) => toast.error(error.message))
            .finally(() => setLoading(false));
    }, [quiz.id]);

    useEffect(() => {
        loadJoinCode();
    }, [loadJoinCode]);

    useEffect(() => () => {
        if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    }, []);

    const copyValue = async (value, label, key) => {
        if (!value) return;
        try {
            await navigator.clipboard.writeText(value);
            setCopied(key);
            if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
            copyTimerRef.current = setTimeout(() => setCopied(''), 1600);
            toast.success(`Đã sao chép ${label}.`);
        } catch {
            toast.error(`Không thể sao chép ${label}.`);
        }
    };

    const downloadQr = () => {
        if (!data?.joinCode) return;
        const canvas = document.getElementById(`join-qr-${data.joinCode}`);
        if (!canvas) {
            toast.error('Không thể tải QR lúc này.');
            return;
        }
        const link = document.createElement('a');
        link.download = `ma-ca-thi-${data.joinCode}-qr.png`;
        link.href = canvas.toDataURL('image/png');
        link.click();
    };

    const executeEnableCode = async (rotate) => {
        setSaving(true);
        try {
            const normalizedExpiry = expiresAt ? new Date(expiresAt).toISOString() : null;
            const res = await api.enableQuizJoinCode(quiz.id, {
                rotate,
                expiresAt: normalizedExpiry,
                maxUses: Number(maxUses) || 0,
            });
            setData(res.data);
            onChanged?.();
            toast.success(res.message || 'Đã bật mã tham gia.');
        } catch (error) {
            toast.error(error.message);
        } finally {
            setSaving(false);
        }
    };

    const enableCode = async ({ rotate = false } = {}) => {
        if (rotate) {
            setConfirmAction({
                title: 'Xoay mã tham gia bài thi',
                message: 'Bạn có chắc chắn muốn tạo mã tham gia mới? Mã và liên kết cũ sẽ ngừng hoạt động ngay lập tức đối với người mới.',
                confirmText: 'Xoay mã mới',
                confirmVariant: 'warning',
                onConfirm: async () => {
                    setConfirmAction(null);
                    await executeEnableCode(true);
                },
            });
            return;
        }
        await executeEnableCode(false);
    };

    const disableCode = () => {
        setConfirmAction({
            title: 'Tắt mã tham gia bài thi',
            message: 'Sinh viên sẽ không thể sử dụng mã hoặc liên kết này để vào thi nữa. Bạn có thể bật lại mã bất kỳ lúc nào.',
            confirmText: 'Tắt mã tham gia',
            confirmVariant: 'danger',
            onConfirm: async () => {
                setConfirmAction(null);
                setSaving(true);
                try {
                    const res = await api.disableQuizJoinCode(quiz.id);
                    setData(res.data);
                    onChanged?.();
                    toast.success(res.message || 'Đã tắt mã tham gia.');
                } catch (error) {
                    toast.error(error.message);
                } finally {
                    setSaving(false);
                }
            },
        });
    };

    const hasCode = !!data?.joinCode;
    const joinDisabled = hasCode && !data?.joinEnabled;

    return (
        <div className="qform-overlay" onClick={(event) => event.target === event.currentTarget && onClose()}>
            <div className="sqm-modal">
                {/* ── Header ── */}
                <div className="sqm-header">
                    <div>
                        <h2 className="sqm-header__title">Chia sẻ bài thi</h2>
                        <p className="sqm-header__subtitle">{quiz.title}</p>
                    </div>
                    <button type="button" className="sqm-header__close" onClick={onClose} aria-label="Đóng">
                        <X size={18} />
                    </button>
                </div>

                <div className="sqm-body">
                    {loading ? (
                        <TeacherState icon={Loader2} title="Đang tải mã tham gia..." spinning />
                    ) : !hasCode ? (
                        /* ── Empty state ── */
                        <div className="sqm-empty">
                            <Share2 size={28} />
                            <strong>Chưa có mã tham gia</strong>
                            <span>Tạo mã để sinh viên có thể vào bài kiểm tra nhanh bằng mã phòng thi hoặc liên kết.</span>
                            <button type="button" className="sqm-btn sqm-btn--primary" onClick={enableCode} disabled={saving}>
                                {saving ? <Loader2 className="teacher-spin" size={14} /> : <Share2 size={14} />}
                                Tạo mã tham gia
                            </button>
                        </div>
                    ) : (
                        <>
                            {/* ── Status banner ── */}
                            <div className={`sqm-banner ${data.joinEnabled ? 'sqm-banner--active' : 'sqm-banner--off'}`}>
                                {data.joinEnabled ? <CheckCircle size={16} /> : <Power size={16} />}
                                <span>
                                    {data.joinEnabled
                                        ? 'Bài thi đang mở. Sinh viên có thể tham gia ngay.'
                                        : 'Mã đã tắt. Sinh viên mới không thể tham gia.'}
                                </span>
                            </div>

                            {/* ── 2-column content: 3/5 left + 2/5 right ── */}
                            <div className="sqm-grid">
                                {/* LEFT: Code + Link */}
                                <div className="sqm-left">
                                    {/* Block 1: Join Code */}
                                    <div className="sqm-code-block">
                                        <div className="sqm-code-block__head">
                                            <span className="sqm-code-block__label">Mã tham gia</span>
                                            <button
                                                type="button"
                                                className={`sqm-copy-btn ${copied === 'code' ? 'is-copied' : ''}`}
                                                onClick={() => copyValue(data.joinCode, 'mã tham gia', 'code')}
                                            >
                                                {copied === 'code' ? <Check size={13} /> : <Copy size={13} />}
                                                {copied === 'code' ? 'Đã copy' : 'Copy mã'}
                                            </button>
                                        </div>
                                        <strong className="sqm-code-block__code">{data.joinCode}</strong>
                                    </div>

                                    {/* Block 2: Join Link */}
                                    <div className="sqm-link-block">
                                        <span className="sqm-link-block__label">Link tham gia</span>
                                        <div className="sqm-link-block__row">
                                            <input
                                                type="text"
                                                readOnly
                                                value={data.joinLink || 'Chưa có link'}
                                                className="sqm-link-block__input"
                                            />
                                            <button
                                                type="button"
                                                className={`sqm-copy-btn ${copied === 'link' ? 'is-copied' : ''}`}
                                                onClick={() => copyValue(data.joinLink, 'link tham gia', 'link')}
                                                disabled={!data.joinLink}
                                            >
                                                {copied === 'link' ? <Check size={13} /> : <Link2 size={13} />}
                                                {copied === 'link' ? 'Đã copy' : 'Copy link'}
                                            </button>
                                        </div>
                                    </div>
                                </div>

                                {/* RIGHT: QR Code */}
                                <div className={`sqm-qr ${joinDisabled ? 'is-disabled' : ''}`}>
                                    <div className="sqm-qr__frame">
                                        {data.joinLink ? (
                                            <QRCodeCanvas
                                                id={`join-qr-${data.joinCode}`}
                                                value={data.joinLink}
                                                size={140}
                                                level="M"
                                                includeMargin
                                            />
                                        ) : (
                                            <div className="sqm-qr__empty">Chưa có link</div>
                                        )}
                                    </div>
                                    <button
                                        type="button"
                                        className="sqm-btn sqm-btn--outline sqm-btn--full"
                                        onClick={downloadQr}
                                        disabled={!data.joinLink}
                                    >
                                        <Download size={14} />
                                        Tải QR
                                    </button>
                                </div>
                            </div>

                            {/* ── Footer: Settings + Actions ── */}
                            <div className="sqm-footer">
                                <div className="sqm-settings">
                                    <label className="sqm-settings__field">
                                        <span>Hết hạn lúc</span>
                                        <input
                                            type="datetime-local"
                                            value={expiresAt}
                                            onChange={(event) => setExpiresAt(event.target.value)}
                                        />
                                    </label>
                                    <label className="sqm-settings__field">
                                        <span>Giới hạn lượt dùng</span>
                                        <input
                                            type="number"
                                            min="0"
                                            max="100000"
                                            placeholder="0 = không giới hạn"
                                            value={maxUses}
                                            onChange={(event) => setMaxUses(event.target.value)}
                                        />
                                    </label>
                                </div>
                                <small className="sqm-settings__hint">
                                    Đã dùng {data.joinUseCount || 0}
                                    {data.joinMaxUses > 0 ? `/${data.joinMaxUses} lượt` : ' lượt · không giới hạn'}.
                                </small>
                                <div className="sqm-footer__actions">
                                    <button type="button" className="sqm-btn sqm-btn--primary" onClick={() => enableCode()} disabled={saving}>
                                        {saving ? <Loader2 className="teacher-spin" size={14} /> : <Check size={14} />}
                                        Lưu cài đặt
                                    </button>
                                    <button type="button" className="sqm-btn sqm-btn--outline" onClick={() => enableCode({ rotate: true })} disabled={saving}>
                                        <RefreshCw size={14} />
                                        Xoay mã
                                    </button>
                                    {data.joinEnabled ? (
                                        <button type="button" className="sqm-btn sqm-btn--danger" onClick={disableCode} disabled={saving}>
                                            {saving ? <Loader2 className="teacher-spin" size={14} /> : <Power size={14} />}
                                            Tắt mã
                                        </button>
                                    ) : (
                                        <button type="button" className="sqm-btn sqm-btn--primary" onClick={enableCode} disabled={saving}>
                                            {saving ? <Loader2 className="teacher-spin" size={14} /> : <Share2 size={14} />}
                                            Bật lại mã
                                        </button>
                                    )}
                                </div>
                            </div>
                        </>
                    )}
                </div>
            </div>

            <ConfirmModal
                isOpen={!!confirmAction}
                title={confirmAction?.title}
                message={confirmAction?.message}
                confirmText={confirmAction?.confirmText}
                confirmVariant={confirmAction?.confirmVariant}
                loading={confirmAction?.loading}
                onConfirm={confirmAction?.onConfirm}
                onClose={() => setConfirmAction(null)}
            />
        </div>
    );
}
