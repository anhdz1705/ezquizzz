import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, ArrowRight, Building2, Check, CreditCard, Crown, Loader2, Sparkles, Zap } from 'lucide-react';
import * as api from '@/services/teacherService';
import TeacherState from '@/features/teacher/shared/ui/TeacherState';
import { formatNumber, formatVnd } from '@/features/teacher/shared/lib/format';
import { getPlanTone } from '@/features/teacher/shared/lib/subscription';
import { FALLBACK_SUBSCRIPTION_PLANS } from '../model/plans';
import { BILLING_TABS, formatBillingDate } from '../lib/billingMeta';
import { BillingStatusBadge, CreditTypeBadge } from './badges';

export default function BillingPanel({ plans, currentSubscription, loading, upgradingPlan, onUpgrade }) {
    const [activeBillingTab, setActiveBillingTab] = useState('overview');
    const [billingLoading, setBillingLoading] = useState(true);
    const [billingError, setBillingError] = useState('');
    const [overview, setOverview] = useState(null);
    const [payments, setPayments] = useState([]);
    const [credits, setCredits] = useState([]);
    const displayPlans = plans?.length ? plans : FALLBACK_SUBSCRIPTION_PLANS;
    const currentCode = overview?.currentPlan?.code || currentSubscription?.planCode || 'free';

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

    useEffect(() => {
        loadBillingData();
    }, [loadBillingData]);

    const currentPlan = overview?.currentPlan || {
        code: currentSubscription?.planCode || 'free',
        name: currentSubscription?.planName || 'Free',
        priceMonthly: currentSubscription?.priceMonthly || 0,
        status: currentSubscription?.status || 'active',
        startedAt: currentSubscription?.periodStart || null,
        expiresAt: currentSubscription?.periodEnd || null,
    };
    const aiCredits = overview?.aiCredits || {
        monthlyQuota: currentSubscription?.aiCreditsPerMonth || 0,
        remainingCredits: currentSubscription?.remainingCredits || 0,
        bonusCredits: currentSubscription?.bonusCredits || 0,
        usedCredits: currentSubscription?.usedCredits || 0,
        periodStart: currentSubscription?.periodStart || null,
        periodEnd: currentSubscription?.periodEnd || null,
    };
    const paymentSummary = overview?.paymentSummary || {
        totalPaid: 0,
        successPayments: 0,
        pendingPayments: 0,
        failedPayments: 0,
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

    return (
        <section className="billing-page">
            <div className="billing-page__surface billing-modal billing-modal--history">
                <div className="qform-modal__head billing-modal__head">
                    <div>
                        <span><Crown size={15} /> Gói dịch vụ giảng viên</span>
                        <h2>Billing & Usage</h2>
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
                                    <div>
                                        <span>Gói hiện tại</span>
                                        <strong>{currentPlan.name || 'Free'}</strong>
                                        <small>Hết hạn: {formatBillingDate(currentPlan.expiresAt, 'Không có thời hạn')}</small>
                                    </div>
                                    <BillingStatusBadge status={currentPlan.status === 'active' ? 'success' : currentPlan.status} />
                                </section>

                                <section className="billing-credit-card">
                                    <div className="billing-credit-card__head">
                                        <div>
                                            <span>AI Credits còn lại</span>
                                            <strong>{formatNumber(remaining)} credits</strong>
                                            <small>{formatNumber(quota)} theo gói{bonusCredits > 0 ? ` · ${formatNumber(bonusCredits)} thưởng còn lại` : ''}</small>
                                        </div>
                                        <Sparkles size={22} />
                                    </div>
                                    <div className="billing-credit-progress" aria-label="AI Credits còn lại">
                                        <span style={{ width: `${creditPercent}%` }} />
                                    </div>
                                    <p>Đã dùng {formatNumber(aiCredits.usedCredits)} credits trong kỳ hiện tại.</p>
                                </section>

                                <div className="billing-summary-grid">
                                    <div>
                                        <span>Tổng đã thanh toán</span>
                                        <strong>{formatVnd(paymentSummary.totalPaid)}</strong>
                                    </div>
                                    <div>
                                        <span>Thành công</span>
                                        <strong>{formatNumber(paymentSummary.successPayments)}</strong>
                                    </div>
                                    <div>
                                        <span>Chờ xử lý</span>
                                        <strong>{formatNumber(paymentSummary.pendingPayments)}</strong>
                                    </div>
                                    <div>
                                        <span>Thất bại</span>
                                        <strong>{formatNumber(paymentSummary.failedPayments)}</strong>
                                    </div>
                                </div>

                                <div className="billing-period">
                                    <div>
                                        <span>Bắt đầu gói</span>
                                        <strong>{formatBillingDate(currentPlan.startedAt)}</strong>
                                    </div>
                                    <div>
                                        <span>Kỳ credits</span>
                                        <strong>{formatBillingDate(aiCredits.periodStart)} - {formatBillingDate(aiCredits.periodEnd)}</strong>
                                    </div>
                                </div>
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
                                            <li><Check size={16} /> {formatNumber(plan.aiCreditsPerMonth)} AI Credits/tháng</li>
                                            <li><Check size={16} /> Tối đa {formatNumber(plan.maxAiQuestionsPerRequest)} câu/lần sinh</li>
                                            <li><Check size={16} /> AI Credits được cộng vào tài khoản giảng viên</li>
                                        </ul>

                                        <button
                                            type="button"
                                            className={`billing-plan-btn billing-plan-btn--${getPlanTone(plan.code)}${isCurrent ? ' billing-plan-btn--active' : ''}`}
                                            disabled={isCurrent || isFree || Boolean(upgradingPlan)}
                                            onClick={() => onUpgrade(plan.code)}
                                        >
                                            {upgrading ? <Loader2 size={16} className="teacher-spin" /> : isCurrent ? <Check size={16} /> : isFree ? <Zap size={16} /> : <CreditCard size={16} />}
                                            {isCurrent ? 'Gói hiện tại' : isFree ? 'Gói cơ bản' : upgrading ? 'Đang tạo thanh toán...' : 'Thanh toán với ZaloPay'}
                                            {!isCurrent && !isFree && !upgrading && <ArrowRight size={15} className="billing-btn-arrow" />}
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
                                            <th>Số tiền</th>
                                            <th>Trạng thái</th>
                                            <th>Ngày tạo</th>
                                            <th>Ngày thanh toán</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {payments.map((payment) => (
                                            <tr key={payment.id}>
                                                <td>
                                                    <strong>{payment.orderId}</strong>
                                                    <span>{payment.providerTransactionId || payment.provider}</span>
                                                </td>
                                                <td>{payment.planName}</td>
                                                <td className="billing-table__money">{formatVnd(payment.amount)}</td>
                                                <td><BillingStatusBadge status={payment.status} /></td>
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
                            <div className="billing-credit-list">
                                {credits.map((credit) => {
                                    const isConsume = credit.type === 'consume';
                                    const prefix = isConsume ? '-' : '+';
                                    return (
                                        <article className={`billing-credit-row billing-credit-row--${credit.type}`} key={credit.id}>
                                            <div>
                                                <CreditTypeBadge type={credit.type} />
                                                <strong>{credit.reason || 'Giao dịch AI Credits'}</strong>
                                                <span>{formatBillingDate(credit.createdAt)}</span>
                                            </div>
                                            <div>
                                                <strong>{prefix}{formatNumber(credit.amount)}</strong>
                                                <span>Còn lại {formatNumber(credit.balanceAfter)}</span>
                                            </div>
                                        </article>
                                    );
                                })}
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
