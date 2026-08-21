import { toast } from 'react-toastify';
import { Copy, CreditCard, X } from 'lucide-react';
import { formatNumber, formatMoney, formatDate } from '@/features/admin/shared/lib/format';
import { PaymentStatusBadge } from '@/features/admin/shared/ui/badges';
import { LoadingBlock, EmptyBlock } from '@/features/admin/shared/ui/blocks';
import { formatPaymentProvider } from '../lib/paymentDisplay';
import PaymentJsonBlock from './PaymentJsonBlock';

export default function PaymentDetailModal({ detail, loading, onClose }) {
    const payment = detail?.payment;
    const teacher = detail?.teacher;
    const plan = detail?.plan;
    const subscription = detail?.subscriptionActivated;
    const creditGrants = detail?.creditGrants || [];

    const copyOrderId = async () => {
        if (!payment?.orderId) return;
        try {
            await navigator.clipboard?.writeText(payment.orderId);
            toast.success('Đã copy mã giao dịch.');
        } catch {
            toast.info(payment.orderId);
        }
    };

    return (
        <div className="admin-modal-backdrop" onClick={(event) => event.target === event.currentTarget && onClose()}>
            <div className="admin-modal admin-modal--wide admin-payment-modal">
                <div className="admin-modal__head">
                    <h3>Chi tiết giao dịch</h3>
                    <button className="admin-icon-btn" onClick={onClose} aria-label="Đóng">
                        <X size={17} />
                    </button>
                </div>
                {loading ? (
                    <div className="admin-modal__body">
                        <LoadingBlock label="Đang tải chi tiết giao dịch..." />
                    </div>
                ) : payment ? (
                    <div className="admin-modal__body">
                        <div className="admin-detail-summary">
                            <div>
                                <strong>{payment.orderId}</strong>
                                <span>{payment.providerTransactionId || 'Chưa có provider transaction id'}</span>
                            </div>
                            <div className="admin-detail-badges">
                                <PaymentStatusBadge status={payment.status} />
                                <button className="admin-btn admin-btn--secondary" onClick={copyOrderId}>
                                    <Copy size={14} />
                                    Copy order id
                                </button>
                            </div>
                        </div>

                        <div className="admin-detail-grid">
                            <section className="admin-detail-card">
                                <h4>Giao dịch</h4>
                                <div><span>Số tiền</span><strong>{formatMoney(payment.amount)}</strong></div>
                                <div><span>Provider</span><strong>{formatPaymentProvider(payment.provider)}</strong></div>
                                <div><span>Ngày tạo</span><strong>{formatDate(payment.createdAt)}</strong></div>
                                <div><span>Ngày thanh toán</span><strong>{formatDate(payment.paidAt)}</strong></div>
                            </section>
                            <section className="admin-detail-card">
                                <h4>Giảng viên</h4>
                                <div><span>Họ tên</span><strong>{teacher?.name || 'Không có dữ liệu'}</strong></div>
                                <div><span>Email</span><strong>{teacher?.email || 'Không có dữ liệu'}</strong></div>
                                <div><span>Trạng thái</span><strong>{teacher?.status || 'Không có dữ liệu'}</strong></div>
                            </section>
                            <section className="admin-detail-card">
                                <h4>Gói dịch vụ</h4>
                                <div><span>Tên gói</span><strong>{plan?.name || 'Không có dữ liệu'}</strong></div>
                                <div><span>Mã gói</span><strong>{plan?.code || 'Không có dữ liệu'}</strong></div>
                                <div><span>AI Credits</span><strong>{formatNumber(plan?.aiCreditsPerMonth)}</strong></div>
                            </section>
                            <section className="admin-detail-card">
                                <h4>Subscription</h4>
                                <div><span>Trạng thái</span><strong>{subscription?.status || 'Không có dữ liệu'}</strong></div>
                                <div><span>Bắt đầu</span><strong>{formatDate(subscription?.startedAt)}</strong></div>
                                <div><span>Hết hạn</span><strong>{formatDate(subscription?.expiresAt)}</strong></div>
                            </section>
                            <section className="admin-detail-card">
                                <h4>Credit grant</h4>
                                {creditGrants.length ? creditGrants.map((grant) => (
                                    <div key={grant.id}>
                                        <span>{formatDate(grant.createdAt)}</span>
                                        <strong>+{formatNumber(grant.amount)} credits, còn lại {formatNumber(grant.balanceAfter)}</strong>
                                    </div>
                                )) : (
                                    <div><span>Dữ liệu</span><strong>Không có dữ liệu</strong></div>
                                )}
                            </section>
                            <section className="admin-detail-card admin-detail-card--full">
                                <h4>Provider raw data</h4>
                                <PaymentJsonBlock title="Raw request" data={payment.rawRequest} />
                                <PaymentJsonBlock title="Raw response" data={payment.rawResponse} />
                                <PaymentJsonBlock title="Raw callback" data={payment.rawCallback} />
                                {!payment.rawRequest && !payment.rawResponse && !payment.rawCallback && (
                                    <div><span>Dữ liệu</span><strong>Không có dữ liệu</strong></div>
                                )}
                            </section>
                        </div>
                    </div>
                ) : (
                    <div className="admin-modal__body">
                        <EmptyBlock icon={CreditCard} title="Không tìm thấy giao dịch" description="Giao dịch có thể đã bị xóa hoặc không còn tồn tại." />
                    </div>
                )}
            </div>
        </div>
    );
}
