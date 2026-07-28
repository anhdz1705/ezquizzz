import { useCallback, useEffect, useRef, useState } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import { toast } from 'react-toastify';
import { Check, Copy, Download, Link2, Loader2, Power, RefreshCw, Share2, X } from 'lucide-react';
import * as api from '@/features/teacher/api';
import TeacherState from '@/features/teacher/shared/ui/TeacherState';

export default function ShareQuizModal({ quiz, onClose, onChanged }) {
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [copied, setCopied] = useState('');
    const [expiresAt, setExpiresAt] = useState('');
    const [maxUses, setMaxUses] = useState(0);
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
            toast.success(`Đã copy ${label}.`);
        } catch {
            toast.error(`Không thể copy ${label}.`);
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
        link.download = `ezquizzz-quiz-${data.joinCode}-qr.png`;
        link.href = canvas.toDataURL('image/png');
        link.click();
    };

    const enableCode = async ({ rotate = false } = {}) => {
        if (rotate && !window.confirm('Xoay mã tham gia? Mã và link cũ sẽ ngừng hoạt động ngay.')) return;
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

    const disableCode = async () => {
        if (!window.confirm('Tắt mã tham gia? Học viên mới sẽ không thể join bằng mã/link này.')) return;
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
    };

    const hasCode = !!data?.joinCode;
    const joinDisabled = hasCode && !data?.joinEnabled;

    return (
        <div className="qform-overlay" onClick={(event) => event.target === event.currentTarget && onClose()}>
            <div className="teacher-share-modal">
                <div className="qform-modal__head">
                    <div>
                        <h2>Mã tham gia</h2>
                        <p>Học viên có thể nhập mã, mở link hoặc quét QR để tham gia: {quiz.title}</p>
                    </div>
                    <button type="button" onClick={onClose} aria-label="Đóng"><X size={19} /></button>
                </div>

                <div className="teacher-share-modal__body">
                    {loading ? (
                        <TeacherState icon={Loader2} title="Đang tải mã tham gia..." spinning />
                    ) : !hasCode ? (
                        <div className="teacher-share-empty">
                            <Share2 size={28} />
                            <strong>Chưa có mã tham gia</strong>
                            <span>Tạo mã để học viên có thể join bài kiểm tra bằng code hoặc link.</span>
                            <button type="button" onClick={enableCode} disabled={saving}>
                                {saving ? <Loader2 className="teacher-spin" size={15} /> : <Share2 size={15} />}
                                Tạo mã tham gia
                            </button>
                        </div>
                    ) : (
                        <>
                            <div className="teacher-share-topline">
                                <span className={`teacher-share-badge ${data.joinEnabled ? 'is-on' : 'is-off'}`}>
                                    {data.joinEnabled ? 'Mã đang bật' : 'Mã đã tắt'}
                                </span>
                                <span className="teacher-share-topline__hint">
                                    {data.joinEnabled ? 'Link và QR đang sẵn sàng cho học viên.' : 'Link và QR vẫn hiển thị nhưng học viên mới không thể tham gia.'}
                                </span>
                            </div>

                            <div className="teacher-share-layout">
                                <div className="teacher-share-left">
                                    <section className="teacher-share-code">
                                        <span>Mã tham gia</span>
                                        <strong>{data.joinCode}</strong>
                                        <button
                                            type="button"
                                            className={copied === 'code' ? 'is-copied' : ''}
                                            onClick={() => copyValue(data.joinCode, 'mã tham gia', 'code')}
                                        >
                                            {copied === 'code' ? <Check size={15} /> : <Copy size={15} />}
                                            {copied === 'code' ? 'Đã copy' : 'Copy mã'}
                                        </button>
                                    </section>

                                    <section className="teacher-share-link">
                                        <div>
                                            <span>Link tham gia</span>
                                            <small>{data.joinLink || 'Chưa có link tham gia'}</small>
                                        </div>
                                        <button
                                            type="button"
                                            className={copied === 'link' ? 'is-copied' : ''}
                                            onClick={() => copyValue(data.joinLink, 'link tham gia', 'link')}
                                            disabled={!data.joinLink}
                                        >
                                            {copied === 'link' ? <Check size={15} /> : <Link2 size={15} />}
                                            {copied === 'link' ? 'Đã copy' : 'Copy link'}
                                        </button>
                                    </section>

                                    <p className="teacher-share-note">
                                        QR chỉ chứa link tham gia. Không có dữ liệu nhạy cảm hoặc đáp án trong mã QR.
                                    </p>
                                    <section className="teacher-share-lifecycle">
                                        <strong>Vòng đời mã</strong>
                                        <div>
                                            <label>
                                                <span>Hết hạn lúc</span>
                                                <input
                                                    type="datetime-local"
                                                    value={expiresAt}
                                                    onChange={(event) => setExpiresAt(event.target.value)}
                                                />
                                            </label>
                                            <label>
                                                <span>Giới hạn lượt dùng</span>
                                                <input
                                                    type="number"
                                                    min="0"
                                                    max="100000"
                                                    value={maxUses}
                                                    onChange={(event) => setMaxUses(event.target.value)}
                                                />
                                            </label>
                                        </div>
                                        <small>
                                            Đã dùng {data.joinUseCount || 0}
                                            {data.joinMaxUses > 0 ? `/${data.joinMaxUses} lượt` : ' lượt · không giới hạn'}.
                                        </small>
                                    </section>
                                </div>

                                <aside className={`teacher-share-qr ${joinDisabled ? 'is-disabled' : ''}`}>
                                    <div className="teacher-share-qr__frame">
                                        {data.joinLink ? (
                                            <QRCodeCanvas
                                                id={`join-qr-${data.joinCode}`}
                                                value={data.joinLink}
                                                size={172}
                                                level="M"
                                                includeMargin
                                            />
                                        ) : (
                                            <div className="teacher-share-qr__empty">Chưa có link</div>
                                        )}
                                    </div>
                                    <strong>Quét QR để mở trang tham gia</strong>
                                    <p>Học viên có thể quét QR để mở trang tham gia bài kiểm tra.</p>
                                    <button type="button" onClick={downloadQr} disabled={!data.joinLink}>
                                        <Download size={15} />
                                        Tải QR
                                    </button>
                                    {joinDisabled && <span className="teacher-share-qr__disabled">Mã đã tắt</span>}
                                </aside>
                            </div>

                            <div className="teacher-share-actions">
                                <button type="button" onClick={() => enableCode()} disabled={saving}>
                                    {saving ? <Loader2 className="teacher-spin" size={15} /> : <Check size={15} />}
                                    Lưu vòng đời
                                </button>
                                <button type="button" onClick={() => enableCode({ rotate: true })} disabled={saving}>
                                    <RefreshCw size={15} />
                                    Xoay mã
                                </button>
                                {data.joinEnabled ? (
                                    <button type="button" className="is-danger" onClick={disableCode} disabled={saving}>
                                        {saving ? <Loader2 className="teacher-spin" size={15} /> : <Power size={15} />}
                                        Tắt mã
                                    </button>
                                ) : (
                                    <button type="button" onClick={enableCode} disabled={saving}>
                                        {saving ? <Loader2 className="teacher-spin" size={15} /> : <Share2 size={15} />}
                                        Bật lại mã
                                    </button>
                                )}
                            </div>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}
