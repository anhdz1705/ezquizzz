import { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { CheckCircle2, Clock3, Copy, CreditCard, Eye, GraduationCap, RefreshCw, Search, School, XCircle } from 'lucide-react';
import * as adminApi from '@/features/admin/api';
import { formatNumber, formatMoney, formatDate, getInitial, getAvatarUrl } from '@/features/admin/shared/lib/format';
import { PaymentStatusBadge } from '@/features/admin/shared/ui/badges';
import { LoadingBlock, ErrorBlock, EmptyBlock } from '@/features/admin/shared/ui/blocks';
import { formatPaymentProvider } from '../lib/paymentDisplay';
import PaymentDetailModal from './PaymentDetailModal';

export default function PaymentsPanel() {
    const initialFilters = { keyword: '', status: 'all', provider: 'all', planCode: 'all', fromDate: '', toDate: '', sort: 'newest' };
    const [summary, setSummary] = useState(null);
    const [payments, setPayments] = useState([]);
    const [filters, setFilters] = useState(initialFilters);
    const [pagination, setPagination] = useState({ page: 1, limit: 12, total: 0, totalPages: 1 });
    const [loading, setLoading] = useState(true);
    const [summaryLoading, setSummaryLoading] = useState(true);
    const [error, setError] = useState('');
    const [detail, setDetail] = useState({ open: false, data: null, loading: false });

    const loadSummary = useCallback(async () => {
        setSummaryLoading(true);
        try {
            const result = await adminApi.getAdminPaymentSummary();
            setSummary(result.summary || null);
        } catch (_err) {
            setSummary(null);
        } finally {
            setSummaryLoading(false);
        }
    }, []);

    const loadPayments = useCallback(async () => {
        setLoading(true);
        try {
            const result = await adminApi.getAdminPayments({
                ...filters,
                page: pagination.page,
                limit: pagination.limit,
            });
            setPayments(result.payments || []);
            setPagination((current) => ({
                ...current,
                ...(result.pagination || {}),
            }));
            setError('');
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, [filters, pagination.limit, pagination.page]);

    useEffect(() => {
        loadSummary();
    }, [loadSummary]);

    useEffect(() => {
        loadPayments();
    }, [loadPayments]);

    const updateFilter = (field, value) => {
        setFilters((current) => ({ ...current, [field]: value }));
        setPagination((current) => ({ ...current, page: 1 }));
    };

    const resetFilters = () => {
        setFilters(initialFilters);
        setPagination((current) => ({ ...current, page: 1 }));
    };

    const openDetail = async (payment) => {
        setDetail({ open: true, data: null, loading: true });
        try {
            const result = await adminApi.getAdminPaymentDetail(payment.id);
            setDetail({ open: true, data: result, loading: false });
        } catch (err) {
            toast.error(err.message);
            setDetail({ open: true, data: null, loading: false });
        }
    };

    const refreshAll = () => {
        loadSummary();
        loadPayments();
    };

    const summaryData = summary || {};
    const summaryCards = [
        { label: 'Thành công', value: formatNumber(summaryData.successTransactions), icon: CheckCircle2, tone: 'tone-green' },
        { label: 'Chờ xử lý', value: formatNumber(summaryData.pendingTransactions), icon: Clock3, tone: 'tone-amber' },
        { label: 'Thất bại', value: formatNumber(summaryData.failedTransactions), icon: XCircle, tone: 'tone-rose' },
        { label: 'Teacher Pro', value: formatNumber(summaryData.teacherProSubscriptions), icon: GraduationCap, tone: 'tone-violet' },
        { label: 'Organization', value: formatNumber(summaryData.organizationSubscriptions), icon: School, tone: 'tone-cyan' },
    ];

    return (
        <section className="admin-section admin-payments-panel">
            <div className="admin-stat-grid admin-payment-stat-grid">
                {summaryCards.map((card) => {
                    const Icon = card.icon;
                    return (
                        <div className="admin-stat admin-payment-stat" key={card.label}>
                            <div className="admin-payment-stat__heading">
                                <div className={`admin-stat__icon ${card.tone}`}>
                                    <Icon size={23} />
                                </div>
                                <div className="admin-stat__label">{card.label}</div>
                            </div>
                            <div className="admin-stat__value">{summaryLoading ? '...' : card.value}</div>
                        </div>
                    );
                })}
            </div>

            <div className="admin-toolbar admin-toolbar--payments">
                <div className="admin-payments-search-row">
                    <label className="admin-filter-field admin-payments-search-field">
                        <span>Tìm kiếm</span>
                        <span className="admin-search">
                            <Search size={16} />
                            <input
                                type="search"
                                value={filters.keyword}
                                onChange={(event) => updateFilter('keyword', event.target.value)}
                                placeholder="Tìm giảng viên, email, mã giao dịch..."
                            />
                        </span>
                    </label>
                </div>
                <div className="admin-payments-filter-grid">
                    <label className="admin-filter-field">
                        <span>Trạng thái</span>
                        <select className="admin-select" value={filters.status} onChange={(event) => updateFilter('status', event.target.value)}>
                            <option value="all">Tất cả trạng thái</option>
                            <option value="success">Thành công</option>
                            <option value="pending">Chờ xử lý</option>
                            <option value="failed">Thất bại</option>
                            <option value="cancelled">Đã hủy</option>
                        </select>
                    </label>
                    <label className="admin-filter-field">
                        <span>Provider</span>
                        <select className="admin-select" value={filters.provider} onChange={(event) => updateFilter('provider', event.target.value)}>
                            <option value="all">Tất cả provider</option>
                            <option value="zalopay">ZaloPay</option>
                        </select>
                    </label>
                    <label className="admin-filter-field">
                        <span>Gói dịch vụ</span>
                        <select className="admin-select" value={filters.planCode} onChange={(event) => updateFilter('planCode', event.target.value)}>
                            <option value="all">Tất cả gói</option>
                            <option value="teacher_pro">Teacher Pro</option>
                            <option value="organization">Organization</option>
                            <option value="free">Free</option>
                        </select>
                    </label>
                    <label className="admin-filter-field">
                        <span>Từ ngày</span>
                        <input className="admin-input" type="date" value={filters.fromDate} onChange={(event) => updateFilter('fromDate', event.target.value)} />
                    </label>
                    <label className="admin-filter-field">
                        <span>Đến ngày</span>
                        <input className="admin-input" type="date" value={filters.toDate} onChange={(event) => updateFilter('toDate', event.target.value)} />
                    </label>
                    <label className="admin-filter-field">
                        <span>Sắp xếp</span>
                        <select className="admin-select" value={filters.sort} onChange={(event) => updateFilter('sort', event.target.value)}>
                            <option value="newest">Mới nhất</option>
                            <option value="oldest">Cũ nhất</option>
                            <option value="paid_newest">Thanh toán mới nhất</option>
                            <option value="amount_desc">Số tiền giảm dần</option>
                            <option value="amount_asc">Số tiền tăng dần</option>
                        </select>
                    </label>
                    <div className="admin-toolbar__actions">
                        <button type="button" className="admin-btn admin-btn--secondary" onClick={resetFilters}>Đặt lại</button>
                        <button type="button" className="admin-btn admin-btn--secondary" onClick={refreshAll}>
                            <RefreshCw size={15} />
                            Làm mới
                        </button>
                    </div>
                </div>
            </div>

            {error ? (
                <ErrorBlock message={error} onRetry={loadPayments} />
            ) : loading ? (
                <LoadingBlock
                    label="Đang tải danh sách giao dịch & thanh toán..."
                    subLabel="Đang đồng bộ trạng thái thanh toán và cổng thanh toán..."
                />
            ) : payments.length ? (
                <>
                    <div className="admin-table-wrap">
                        <table className="admin-table admin-payments-table">
                            <thead>
                                <tr>
                                    <th>Mã giao dịch</th>
                                    <th>Giảng viên</th>
                                    <th>Gói</th>
                                    <th className="admin-payment-money-column">Số tiền</th>
                                    <th>Provider</th>
                                    <th>Trạng thái</th>
                                    <th>Ngày tạo</th>
                                    <th>Ngày thanh toán</th>
                                    <th>Hành động</th>
                                </tr>
                            </thead>
                            <tbody>
                                {payments.map((payment) => (
                                    <tr key={payment.id}>
                                        <td>
                                            <div className="admin-payment-id-cell" title={payment.providerTransactionId ? `Provider ID: ${payment.providerTransactionId}` : 'Chưa có Provider ID'}>
                                                <strong>{payment.orderId.substring(0, 20)}...</strong>
                                                <button className="admin-icon-btn admin-icon-btn--small" onClick={(e) => { e.stopPropagation(); navigator.clipboard.writeText(payment.orderId); toast.success('Đã copy Mã giao dịch') }} title="Copy mã giao dịch">
                                                    <Copy size={13} />
                                                </button>
                                            </div>
                                        </td>
                                        <td>
                                            <div className="admin-user">
                                                <div className="admin-avatar">
                                                    {getAvatarUrl(payment.teacherAvatar) ? <img src={getAvatarUrl(payment.teacherAvatar)} alt={payment.teacherName} /> : getInitial(payment.teacherName)}
                                                </div>
                                                <div>
                                                    <strong>{payment.teacherName}</strong>
                                                    <span>{payment.teacherEmail}</span>
                                                </div>
                                            </div>
                                        </td>
                                        <td>
                                            <strong>{payment.planName}</strong>
                                            <span className="admin-payment-sub">{payment.planCode}</span>
                                        </td>
                                        <td className="admin-payment-money admin-payment-money-column">{formatMoney(payment.amount)}</td>
                                        <td>{formatPaymentProvider(payment.provider)}</td>
                                        <td><PaymentStatusBadge status={payment.status} /></td>
                                        <td>{formatDate(payment.createdAt)}</td>
                                        <td>{formatDate(payment.paidAt)}</td>
                                        <td>
                                            <button className="admin-icon-btn" onClick={() => openDetail(payment)} title="Xem chi tiết" aria-label="Xem chi tiết giao dịch">
                                                <Eye size={15} />
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    <div className="admin-pagination">
                        <button
                            className="admin-btn admin-btn--secondary"
                            disabled={pagination.page <= 1}
                            onClick={() => setPagination((current) => ({ ...current, page: Math.max(1, current.page - 1) }))}
                        >
                            Trước
                        </button>
                        <span>Trang {formatNumber(pagination.page)} / {formatNumber(pagination.totalPages || 1)}</span>
                        <button
                            className="admin-btn admin-btn--secondary"
                            disabled={pagination.page >= (pagination.totalPages || 1)}
                            onClick={() => setPagination((current) => ({ ...current, page: current.page + 1 }))}
                        >
                            Sau
                        </button>
                    </div>
                </>
            ) : (
                <EmptyBlock icon={CreditCard} title="Chưa phát sinh giao dịch" description="Các giao dịch thanh toán của giảng viên sẽ hiển thị tại đây." />
            )}

            {detail.open && (
                <PaymentDetailModal
                    detail={detail.data}
                    loading={detail.loading}
                    onClose={() => setDetail({ open: false, data: null, loading: false })}
                />
            )}
        </section>
    );
}
