import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, CheckCircle2, Clock3, CreditCard, LayoutDashboard, Loader2, RefreshCw, XCircle } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import * as api from '@/features/teacher/api';
import './TeacherPaymentResult.css';

const STATUS_META = {
    pending: {
        title: 'Đang xác nhận thanh toán',
        description: 'Hệ thống đang đối soát giao dịch và sẽ cập nhật gói ngay khi thanh toán được xác nhận.',
        tone: 'processing',
        icon: Clock3,
    },
    success: {
        title: 'Thanh toán thành công',
        description: 'Gói dịch vụ đã được kích hoạt và AI Credits đã được cộng vào tài khoản giảng viên.',
        tone: 'success',
        icon: CheckCircle2,
    },
    failed: {
        title: 'Thanh toán thất bại',
        description: 'Giao dịch chưa hoàn tất. Bạn có thể quay lại trang gói dịch vụ để thực hiện lại.',
        tone: 'failed',
        icon: XCircle,
    },
    cancelled: {
        title: 'Giao dịch đã hủy',
        description: 'Gói dịch vụ chưa được kích hoạt. Bạn có thể chọn lại gói khi sẵn sàng thanh toán.',
        tone: 'warning',
        icon: AlertTriangle,
    },
};

const REDIRECT_SECONDS = 5;
const REDIRECT_TARGET = '/teacher/dashboard?tab=billing';

function formatNumber(value = 0) {
    return (Number(value) || 0).toLocaleString('vi-VN');
}

function formatVnd(value = 0) {
    return `${formatNumber(value)}đ`;
}

function formatDate(value) {
    if (!value) return 'Đang cập nhật';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return 'Đang cập nhật';
    return date.toLocaleDateString('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
    });
}

function getOrderId(searchParams) {
    return [
        'orderId',
        'order_id',
        'app_trans_id',
        'appTransId',
        'apptransid',
    ].map((key) => searchParams.get(key)).find(Boolean) || '';
}

export default function TeacherPaymentResult() {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const orderId = useMemo(() => getOrderId(searchParams), [searchParams]);
    const [payment, setPayment] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [pollCount, setPollCount] = useState(0);
    const [countdown, setCountdown] = useState(REDIRECT_SECONDS);

    const loadStatus = useCallback(async ({ silent = false } = {}) => {
        if (!orderId) {
            setError('Không tìm thấy mã giao dịch trong đường dẫn thanh toán.');
            setLoading(false);
            return;
        }

        if (!silent) setLoading(true);
        try {
            const result = await api.getPaymentStatus(orderId);
            setPayment(result.payment || null);
            setError('');
        } catch (requestError) {
            setError(requestError.message || 'Không thể tải trạng thái thanh toán.');
        } finally {
            if (!silent) setLoading(false);
        }
    }, [orderId]);

    useEffect(() => {
        loadStatus();
    }, [loadStatus]);

    // Poll ZaloPay khi trạng thái pending (mỗi 3s, tối đa 30 lần ~ 90s).
    useEffect(() => {
        if (!payment || payment.status !== 'pending' || pollCount >= 30) return undefined;

        const timer = window.setTimeout(() => {
            setPollCount((count) => count + 1);
            loadStatus({ silent: true });
        }, 3000);

        return () => window.clearTimeout(timer);
    }, [loadStatus, payment, pollCount]);

    // Auto-redirect countdown khi thanh toán thành công.
    useEffect(() => {
        if (payment?.status !== 'success') return undefined;
        if (countdown <= 0) {
            navigate(REDIRECT_TARGET);
            return undefined;
        }
        const timer = window.setTimeout(() => setCountdown((c) => c - 1), 1000);
        return () => window.clearTimeout(timer);
    }, [payment?.status, countdown, navigate]);

    // Tự động báo về tab chính và đóng tab/popup thanh toán khi thành công
    useEffect(() => {
        if (payment?.status === 'success') {
            if (window.opener && !window.opener.closed) {
                try {
                    window.opener.postMessage({ type: 'EZQUIZZZ_PAYMENT_SUCCESS', orderId }, '*');
                } catch {
                    // ignore
                }
            }
            try {
                if (window.zalopayCheckoutWindow && !window.zalopayCheckoutWindow.closed) {
                    window.zalopayCheckoutWindow.close();
                    window.zalopayCheckoutWindow = null;
                }
            } catch {
                window.zalopayCheckoutWindow = null;
            }
            // Nếu chính trang này nằm trong popup gateway do script mở, tự động đóng nó
            try {
                window.close();
            } catch {
                // ignore
            }
        }
    }, [payment?.status, orderId]);

    const status = payment?.status || (error ? 'failed' : 'pending');
    const meta = STATUS_META[status] || STATUS_META.pending;
    const Icon = meta.icon;
    const subscription = payment?.subscription || null;

    return (
        <main className="teacher-payment-result">
            <section className={`payment-result-card payment-result-card--${meta.tone}`}>
                <div className="payment-result-card__top">
                    <div className="payment-result-card__icon" aria-hidden="true">
                        {loading ? <Loader2 className="payment-result-spin" size={34} /> : <Icon size={34} />}
                    </div>
                    <div>
                        <span><CreditCard size={14} /> ZaloPay</span>
                        <h1>{loading ? 'Đang tải trạng thái thanh toán' : meta.title}</h1>
                        <p>{error || meta.description}</p>
                    </div>
                </div>

                {payment && (
                    <div className="payment-result-summary">
                        <div>
                            <span>Mã giao dịch</span>
                            <strong>{payment.orderId}</strong>
                        </div>
                        <div>
                            <span>Số tiền</span>
                            <strong className="payment-result-summary__amount">{formatVnd(payment.amount)}</strong>
                        </div>
                        <div>
                            <span>Gói dịch vụ</span>
                            <strong className="payment-result-summary__plan">{payment.planName}</strong>
                        </div>
                    </div>
                )}

                {payment?.status === 'success' && (
                    <div className="payment-result-success">
                        <div>
                            <span>Tên gói</span>
                            <strong>{payment.planName}</strong>
                        </div>
                        <div>
                            <span>AI Credits được cấp</span>
                            <strong>{formatNumber(payment.aiCreditsGranted)} credits</strong>
                        </div>
                        <div>
                            <span>Thời hạn gói</span>
                            <strong>{formatDate(subscription?.periodEnd)}</strong>
                        </div>
                        <p className="payment-result-redirect-note">
                            Tự động quay về Dashboard sau <strong>{countdown}</strong>s...
                        </p>
                    </div>
                )}

                {payment?.status === 'pending' && !error && (
                    <>
                        <div className="payment-result-processing">
                            <span />
                        </div>
                        <div className="payment-result-hint" style={{ textAlign: 'center', marginTop: '1.25rem', padding: '1.25rem', background: '#f8fafc', borderRadius: '12px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem' }}>
                            {payment?.qrCode && (
                                <div style={{ background: '#ffffff', padding: '12px', borderRadius: '8px', border: '1px solid #cbd5e1', boxShadow: '0 2px 4px rgba(0,0,0,0.05)', display: 'inline-flex' }}>
                                    <QRCodeSVG value={payment.qrCode} size={180} level="M" />
                                </div>
                            )}
                            <p style={{ margin: 0, fontSize: '0.875rem', color: '#334155', fontWeight: 500 }}>
                                {payment?.qrCode
                                    ? 'Quét mã QR bằng App ZaloPay hoặc App Ngân hàng để thanh toán'
                                    : 'Cổng thanh toán ZaloPay đã được mở trong tab mới. Hãy quét mã QR trên điện thoại để hoàn tất.'}
                            </p>
                            {payment?.paymentUrl && (
                                <a
                                    href={payment.paymentUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    style={{ display: 'inline-block', fontSize: '0.875rem', color: '#0284c7', fontWeight: 600, textDecoration: 'underline' }}
                                >
                                    Mở cổng thanh toán ZaloPay (tab mới) ↗
                                </a>
                            )}
                        </div>
                    </>
                )}

                <div className="payment-result-actions">
                    {window.opener ? (
                        <button
                            type="button"
                            className="payment-result-btn payment-result-btn--primary"
                            onClick={() => window.close()}
                        >
                            Đóng cửa sổ này
                        </button>
                    ) : (
                        <>
                            <Link to="/teacher/dashboard?tab=billing" className="payment-result-btn payment-result-btn--ghost">
                                <ArrowLeft size={17} />
                                Quay lại trang gói dịch vụ
                            </Link>
                            <Link to="/teacher/dashboard" className="payment-result-btn payment-result-btn--primary">
                                <LayoutDashboard size={17} />
                                Về Dashboard giảng viên
                            </Link>
                        </>
                    )}
                    {payment?.status === 'pending' && (
                        <button type="button" className="payment-result-btn payment-result-btn--refresh" onClick={() => loadStatus()}>
                            <RefreshCw size={17} />
                            Cập nhật trạng thái
                        </button>
                    )}
                </div>
            </section>
        </main>
    );
}

