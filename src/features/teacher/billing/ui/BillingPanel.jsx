import { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { AlertTriangle, ArrowDownRight, ArrowRight, ArrowUpRight, Building2, CalendarDays, Check, Copy, CreditCard, Loader2, RefreshCw, Sparkles, Zap } from 'lucide-react';
import * as api from '@/features/teacher/api';
import TeacherState from '@/features/teacher/shared/ui/TeacherState';
import { formatNumber, formatVnd } from '@/features/teacher/shared/lib/format';
import { getPlanTone } from '@/features/teacher/shared/lib/subscription';
import { FALLBACK_SUBSCRIPTION_PLANS, PLAN_FEATURE_DETAILS } from '../model/plans';
import { BILLING_TABS, formatBillingDate } from '../lib/billingMeta';
import { BillingStatusBadge, CreditTypeBadge } from './badges';

export default function BillingPanel({ plans, currentSubscription, loading, upgradingPlan, onUpgrade }) {
    const [mountedAt] = useState(() => Date.now());
    const [activeBillingTab, setActiveBillingTab] = useState('overview');
    const [creditFilter, setCreditFilter] = useState('all');
    const [billingLoading, setBillingLoading] = useState(true);
    const [billingError, setBillingError] = useState('');
    const [overview, setOverview] = useState(null);
    const [payments, setPayments] = useState([]);
    const [credits, setCredits] = useState([]);
    const [checkingOrderId, setCheckingOrderId] = useState('');
    const displayPlans = plans?.length ? plans : FALLBACK_SUBSCRIPTION_PLANS;
    const currentCode = overview?.currentPlan?.code || currentSubscription?.planCode || 'free';
    const isHighestPlan = currentCode === 'organization';

    const loadBillingData = useCallback(async () => {
        setBillingLoading(true);
        setBillingError('');
        try {
            const [overviewRes, paymentsRes, creditsRes] = await Promise.all([
                api.getTeacherBillingOverview(),
                api.getTeacherPaymentHistory({ limit: 8 }),
                api.getTeacherCreditHistory({ limit: 8 }),
            ]);
            setOverview(overviewRes.overview || null);
            setPayments(paymentsRes.payments || []);
            setCredits(creditsRes.credits || []);
        } catch (error) {
            setBillingError(error.message || 'Không tải được dữ liệu billing.');
        } finally {
            setBillingLoading(false);
        }
    }, []);

    const handleCheckPayment = async (orderId) => {
        if (!orderId || checkingOrderId) return;
        setCheckingOrderId(orderId);
        try {
            const res = await api.getPaymentStatus(orderId);
            const status = res.payment?.status;
            if (status === 'success') {
                toast.success('Thanh toán thành công! Gói dịch vụ đã được cập nhật.');
            } else if (status === 'failed') {
                toast.error('Giao dịch thanh toán không thành công.');
            } else {
                toast.info('Giao dịch vẫn đang chờ xử lý từ ZaloPay.');
            }
            await loadBillingData();
        } catch (err) {
            toast.error(err.message || 'Không thể kiểm tra trạng thái thanh toán.');
        } finally {
            setCheckingOrderId('');
        }
    };

    useEffect(() => {
        loadBillingData();
        const handleSubscriptionUpdated = () => {
            loadBillingData();
        };
        window.addEventListener('teacher-subscription-updated', handleSubscriptionUpdated);
        return () => window.removeEventListener('teacher-subscription-updated', handleSubscriptionUpdated);
    }, [loadBillingData]);

    const currentPlan = overview?.currentPlan || {
        code: currentSubscription?.planCode || 'free',
        name: currentSubscription?.planName || 'Free',
        priceMonthly: currentSubscription?.priceMonthly || 0,
        status: currentSubscription?.status || 'active',
        startedAt: currentSubscription?.periodStart || null,
        expiresAt: (currentSubscription?.planCode === 'free' || !currentSubscription?.planCode) ? null : (currentSubscription?.periodEnd || null),
    };
    const aiCredits = overview?.aiCredits || {
        monthlyQuota: currentSubscription?.aiCreditsPerMonth || 0,
        remainingCredits: currentSubscription?.remainingCredits || 0,
        bonusCredits: currentSubscription?.bonusCredits || 0,
        usedCredits: currentSubscription?.usedCredits || 0,
        periodStart: currentSubscription?.periodStart || null,
        periodEnd: currentSubscription?.periodEnd || null,
    };
    const quota = Number(aiCredits.monthlyQuota || 0);
    const remaining = Number(aiCredits.remainingCredits || 0);
    const bonusCredits = Number(aiCredits.bonusCredits || 0);
    const visibleCapacity = Math.max(
        quota + bonusCredits,
        remaining + Number(aiCredits.usedCredits || 0),
        remaining,
        1
    );
    const creditPercent = Math.min(100, Math.max(0, Math.round((remaining / visibleCapacity) * 100)));
    const usedCredits = Number(aiCredits.usedCredits || 0);
    const usedPercent = Math.min(100, Math.max(0, Math.round((usedCredits / visibleCapacity) * 100)));
    const progressClass = usedPercent > 90 ? 'billing-credit-progress--low' : usedPercent > 70 ? 'billing-credit-progress--warning' : '';

    const isExpiringSoon = (() => {
        if (currentPlan.code === 'free' || !currentPlan.expiresAt) return false;
        const diff = new Date(currentPlan.expiresAt).getTime() - mountedAt;
        return diff > 0 && diff <= 7 * 24 * 60 * 60 * 1000;
    })();

    const shortDate = (value) => {
        if (!value) return '—';
        const d = new Date(value);
        if (Number.isNaN(d.getTime())) return '—';
        return d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
    };

    return (
        <section className="billing-page">
            <div className="billing-page__surface billing-modal billing-modal--history">
                <div className="qform-modal__head billing-modal__head">
                    <div>
                        <h2>Gói dịch vụ giảng viên</h2>
                        <p>Theo dõi gói hiện tại, thanh toán ZaloPay và lịch sử AI Credits.</p>
                    </div>
                </div>

                <div className="billing-modal__tabs" role="tablist" aria-label="Billing tabs">
                    {BILLING_TABS.map((tab) => {
                        const Icon = tab.icon;
                        return (
                            <button
                                key={tab.id}
                                type="button"
                                className={activeBillingTab === tab.id ? 'is-active' : ''}
                                onClick={() => setActiveBillingTab(tab.id)}
                            >
                                <Icon size={15} />
                                {tab.label}
                            </button>
                        );
                    })}
                </div>

                <div className="billing-modal__body">
                    {billingError && activeBillingTab !== 'plans' ? (
                        <TeacherState icon={AlertTriangle} title="Không tải được dữ liệu billing" description={billingError} tone="danger" />
                    ) : activeBillingTab === 'overview' ? (
                        billingLoading ? (
                            <TeacherState icon={Loader2} title="Đang tải tổng quan billing..." spinning />
                        ) : (
                            <div className="billing-overview">
                                <section className={`billing-overview-card billing-overview-card--${getPlanTone(currentPlan.code)}`}>
                                    <div className="billing-overview-card__top">
                                        <div>
                                            <span>Gói hiện tại</span>
                                            <strong>{currentPlan.name || 'Free'}</strong>
                                            <small>{currentPlan.code === 'free' ? 'Thời hạn: Vô thời hạn (Gói mặc định)' : `Hết hạn: ${formatBillingDate(currentPlan.expiresAt, 'Không có thời hạn')}`}</small>
                                        </div>
                                        <span className={`billing-plan-status billing-plan-status--${isExpiringSoon ? 'expiring' : currentPlan.status === 'active' ? 'active' : 'inactive'}`}>
                                            {isExpiringSoon ? 'Sắp hết hạn' : currentPlan.status === 'active' ? 'Đang hoạt động' : 'Không hoạt động'}
                                        </span>
                                    </div>

                                    <div className="billing-overview-period-line">
                                        <CalendarDays size={14} />
                                        {currentPlan.code === 'free' ? (
                                            <>
                                                <div className="billing-period-grid">
                                                    <span>Thời hạn gói</span>
                                                    <strong>Vô thời hạn</strong>
                                                </div>
                                                <div className="billing-period-grid">
                                                    <span>Kỳ cấp AI Credits</span>
                                                    <span>Làm mới vào: <strong>{shortDate(aiCredits.periodEnd)}</strong></span>
                                                </div>
                                            </>
                                        ) : (
                                            <>
                                                <div className="billing-period-grid">
                                                    <span>Chu kỳ gói</span>
                                                    <span>Từ: <strong>{shortDate(currentPlan.startedAt)}</strong></span>
                                                    <span>Đến: <strong>{shortDate(currentPlan.expiresAt)}</strong></span>
                                                </div>
                                                <div className="billing-period-grid">
                                                    <span>Kỳ credits</span>
                                                    <span>Từ: <strong>{shortDate(aiCredits.periodStart)}</strong></span>
                                                    <span>Đến: <strong>{shortDate(aiCredits.periodEnd)}</strong></span>
                                                </div>
                                            </>
                                        )}
                                    </div>

                                    <div className="billing-overview-actions">
                                        {currentPlan.code === 'free' ? (
                                            <button type="button" className="billing-btn-primary" onClick={() => setActiveBillingTab('plans')}>
                                                <Zap size={14} />
                                                Nâng cấp gói ngay
                                            </button>
                                        ) : isHighestPlan ? (
                                            <button type="button" className="billing-btn-primary" onClick={() => onUpgrade('organization')}>
                                                <RefreshCw size={14} />
                                                Gia hạn gói Organization
                                            </button>
                                        ) : (
                                            <>
                                                <button type="button" className="billing-btn-primary" onClick={() => setActiveBillingTab('plans')}>
                                                    <RefreshCw size={14} />
                                                    Gia hạn gói
                                                </button>
                                                <button type="button" className="billing-btn-outline" onClick={() => setActiveBillingTab('plans')}>
                                                    Đổi gói khác
                                                </button>
                                            </>
                                        )}
                                    </div>
                                </section>

                                <section className="billing-credit-card">
                                    <div className="billing-credit-card__head">
                                        <div>
                                            <span>AI Credits còn lại</span>
                                            <div className="billing-credit-card__head-actions">
                                                <strong>{formatNumber(remaining)} credits</strong>
                                                {!isHighestPlan && (
                                                    <button type="button" className="billing-btn-outline billing-btn-sm" onClick={() => setActiveBillingTab('plans')}>
                                                        <Sparkles size={13} />
                                                        Mua thêm
                                                    </button>
                                                )}
                                            </div>
                                            <small>{formatNumber(quota)} theo gói{bonusCredits > 0 ? ` · ${formatNumber(bonusCredits)} thưởng còn lại` : ''}</small>
                                        </div>
                                        <Sparkles size={22} />
                                    </div>
                                    <div className={`billing-credit-progress ${progressClass}`} aria-label="AI Credits còn lại">
                                        <span style={{ width: `${creditPercent}%` }} />
                                    </div>
                                    <p>Còn lại {formatNumber(remaining)}/{formatNumber(visibleCapacity)} credits trong kỳ hiện tại.</p>
                                </section>
                            </div>
                        )
                    ) : activeBillingTab === 'plans' ? (
                        loading ? (
                            <TeacherState icon={Loader2} title="Đang tải danh sách gói..." spinning />
                        ) : (
                        <div className="billing-plan-grid">
                            {displayPlans.map((plan) => {
                                const isCurrent = currentCode === plan.code;
                                const isPopular = plan.popular || plan.code === 'teacher_pro';
                                const upgrading = upgradingPlan === plan.code;
                                const isFree = plan.code === 'free';
                                const isLower = isHighestPlan && plan.code === 'teacher_pro';
                                return (
                                    <article
                                        key={plan.code}
                                        className={`billing-plan-card billing-plan-card--${getPlanTone(plan.code)} ${isPopular ? 'is-popular' : ''} ${isCurrent ? 'is-current' : ''}`}
                                    >
                                        <div className="billing-plan-card__head">
                                            <div>
                                                <h3>
                                                    {plan.code === 'organization' && <Building2 size={18} className="billing-plan-card__title-icon" />}
                                                    {plan.name}
                                                </h3>
                                                <p>{plan.description}</p>
                                            </div>
                                        </div>

                                        <div className="billing-plan-card__price">
                                            <strong>{formatVnd(plan.priceMonthly)}</strong>
                                            <span>/tháng</span>
                                        </div>

                                        <ul>
                                            {(plan.features || PLAN_FEATURE_DETAILS[plan.code] || [
                                                `${formatNumber(plan.aiCreditsPerMonth)} AI Credits / tháng`,
                                                `Tối đa ${formatNumber(plan.maxAiQuestionsPerRequest)} câu / lần sinh`,
                                                'AI Credits được cộng vào tài khoản giảng viên',
                                            ]).map((feat, idx) => (
                                                <li key={idx}>
                                                    <Check size={16} /> {feat}
                                                </li>
                                            ))}
                                        </ul>

                                        <button
                                            type="button"
                                            className={`billing-plan-btn billing-plan-btn--${getPlanTone(plan.code)}${isCurrent ? ' billing-plan-btn--active' : ''}`}
                                            disabled={isCurrent || isFree || isLower || Boolean(upgradingPlan)}
                                            onClick={() => onUpgrade(plan.code)}
                                        >
                                            {upgrading ? <Loader2 size={16} className="teacher-spin" /> : isCurrent ? <Check size={16} /> : isFree ? <Zap size={16} /> : plan.code === 'organization' ? <Building2 size={16} /> : <CreditCard size={16} />}
                                            {isCurrent ? 'Gói hiện tại' : isFree ? 'Gói cơ bản' : isLower ? 'Gói thấp hơn' : upgrading ? 'Đang tạo thanh toán...' : 'Nâng cấp ngay'}
                                            {!isCurrent && !isFree && !isLower && !upgrading && <ArrowRight size={15} className="billing-btn-arrow" />}
                                        </button>
                                    </article>
                                );
                            })}
                        </div>
                        )
                    ) : activeBillingTab === 'payments' ? (
                        billingLoading ? (
                            <TeacherState icon={Loader2} title="Đang tải lịch sử thanh toán..." spinning />
                        ) : payments.length ? (
                            <div className="billing-table-wrap">
                                <table className="billing-table">
                                    <thead>
                                        <tr>
                                            <th>Mã giao dịch</th>
                                            <th>Gói</th>
                                            <th className="billing-table__money-head">Số tiền</th>
                                            <th>Trạng thái</th>
                                            <th>Ngày tạo</th>
                                            <th>Ngày thanh toán</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {payments.map((payment) => (
                                            <tr key={payment.id}>
                                                <td className="billing-table__id-cell">
                                                    <strong title={payment.orderId}>{payment.orderId?.length > 18 ? payment.orderId.slice(0, 8) + '...' + payment.orderId.slice(-6) : payment.orderId}</strong>
                                                    <button type="button" className="billing-copy-btn" title="Sao chép mã" onClick={() => { navigator.clipboard.writeText(payment.orderId); }}><Copy size={12} /></button>
                                                    {(payment.providerTransactionId || payment.provider) && <span title={payment.providerTransactionId || payment.provider}>{(payment.providerTransactionId || payment.provider)?.length > 20 ? (payment.providerTransactionId || payment.provider).slice(0, 10) + '...' + (payment.providerTransactionId || payment.provider).slice(-6) : (payment.providerTransactionId || payment.provider)}</span>}
                                                </td>
                                                <td>{payment.planName}</td>
                                                <td className="billing-table__money">{formatVnd(payment.amount)}</td>
                                                <td>
                                                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                                                        <BillingStatusBadge status={payment.status} />
                                                        {payment.status === 'pending' && (
                                                            <button
                                                                type="button"
                                                                className="billing-copy-btn"
                                                                title="Kiểm tra trạng thái từ ZaloPay"
                                                                disabled={checkingOrderId === payment.orderId}
                                                                onClick={() => handleCheckPayment(payment.orderId)}
                                                            >
                                                                <RefreshCw size={12} className={checkingOrderId === payment.orderId ? 'teacher-spin' : ''} />
                                                            </button>
                                                        )}
                                                    </div>
                                                </td>
                                                <td>{formatBillingDate(payment.createdAt)}</td>
                                                <td>{formatBillingDate(payment.paidAt)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        ) : (
                            <TeacherState icon={CreditCard} title="Chưa phát sinh giao dịch" description="Các thanh toán ZaloPay của bạn sẽ xuất hiện tại đây." />
                        )
                    ) : (
                        billingLoading ? (
                            <TeacherState icon={Loader2} title="Đang tải lịch sử AI Credits..." spinning />
                        ) : credits.length ? (
                            <div className="w-full flex flex-col items-start mt-4">
                                <div className="bg-gray-100 p-1 rounded-lg flex space-x-1 mb-4">
                                    <button
                                        type="button"
                                        className={creditFilter === 'all' ? 'bg-white text-gray-900 shadow-sm px-4 py-1.5 rounded-md text-sm font-medium' : 'text-gray-500 hover:text-gray-700 px-4 py-1.5 rounded-md text-sm font-medium'}
                                        onClick={() => setCreditFilter('all')}>
                                        Tất cả
                                    </button>
                                    <button
                                        type="button"
                                        className={creditFilter === 'grant' ? 'bg-white text-gray-900 shadow-sm px-4 py-1.5 rounded-md text-sm font-medium' : 'text-gray-500 hover:text-gray-700 px-4 py-1.5 rounded-md text-sm font-medium'}
                                        onClick={() => setCreditFilter('grant')}>
                                        Được cộng
                                    </button>
                                    <button
                                        type="button"
                                        className={creditFilter === 'consume' ? 'bg-white text-gray-900 shadow-sm px-4 py-1.5 rounded-md text-sm font-medium' : 'text-gray-500 hover:text-gray-700 px-4 py-1.5 rounded-md text-sm font-medium'}
                                        onClick={() => setCreditFilter('consume')}>
                                        Đã dùng
                                    </button>
                                </div>
                                <div className="w-full bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden flex flex-col">
                                    {credits.filter(c => creditFilter === 'all' ? true : creditFilter === 'consume' ? c.type === 'consume' : c.type !== 'consume').map((credit) => {
                                        const isConsume = credit.type === 'consume';
                                        const prefix = isConsume ? '-' : '+';
                                        const vietnamizeReason = (reason) => {
                                            if (!reason) return 'Giao dịch AI Credits';
                                            const map = {
                                                'AI question generation': 'Sinh câu hỏi bằng AI',
                                                'Monthly credit grant': 'Cộng credits hàng tháng',
                                                'Bonus credits': 'Credits thưởng',
                                                'Credit refund': 'Hoàn credits',
                                            };
                                            return map[reason] || reason;
                                        };
                                        return (
                                            <div key={credit.id} className="w-full flex items-center justify-between p-5 border-b border-gray-100 last:border-b-0 hover:bg-gray-50 transition-colors">
                                                <div className="flex items-center gap-4">
                                                    <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${isConsume ? 'bg-red-100 text-red-500' : 'bg-green-100 text-green-600'}`}>
                                                        {isConsume ? <ArrowDownRight size={20} /> : <ArrowUpRight size={20} />}
                                                    </div>
                                                    <div className="flex flex-col items-start">
                                                        <span className="text-sm font-semibold text-gray-900">{vietnamizeReason(credit.reason)}</span>
                                                        <span className="text-xs text-gray-500 mt-0.5">{formatBillingDate(credit.createdAt)}</span>
                                                    </div>
                                                </div>
                                                <div className="flex flex-col items-end text-right">
                                                    <span className={`text-base font-bold ${isConsume ? 'text-red-500' : 'text-green-600'}`}>
                                                        {prefix}{formatNumber(credit.amount)}
                                                    </span>
                                                    <span className="text-xs text-gray-500 mt-0.5">Số dư: {formatNumber(credit.balanceAfter)}</span>
                                                </div>
                                            </div>
                                        );
                                    })}
                                    {credits.filter(c => creditFilter === 'all' ? true : creditFilter === 'consume' ? c.type === 'consume' : c.type !== 'consume').length === 0 && (
                                        <div className="p-8 text-center text-sm font-medium text-gray-500 bg-gray-50">Không có giao dịch nào phù hợp.</div>
                                    )}
                                </div>
                            </div>
                        ) : (
                            <TeacherState icon={Sparkles} title="Chưa có lịch sử sử dụng credits" description="Các lần cộng hoặc dùng AI Credits sẽ hiển thị tại đây." />
                        )
                    )}
                </div>
            </div>
        </section>
    );
}
