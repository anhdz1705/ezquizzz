import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Gift, ReceiptText } from 'lucide-react';
import PublicFooter from '../../components/PublicFooter';
import './PricingPage.css';

const durations = [
    { key: '3', label: '3 tháng', months: 3, discount: 0 },
    { key: '6', label: '6 tháng', months: 6, discount: 0.1, badge: '-10%' },
    { key: '12', label: '12 tháng', months: 12, discount: 0.25, badge: '-25%' },
];

const plans = [
    {
        name: 'Free',
        description: 'Gói mặc định cho giảng viên mới bắt đầu với AI credits cơ bản.',
        monthlyPrice: 0,
        limit: '10 AI Credits/tháng',
        maxPerRequest: 'Tối đa 5 câu/lần sinh AI',
        gift: '',
    },
    {
        name: 'Teacher Pro',
        description: 'Dành cho giảng viên tạo đề thường xuyên và cần quota AI rộng hơn.',
        monthlyPrice: 120000,
        limit: '300 AI Credits/tháng',
        maxPerRequest: 'Tối đa 20 câu/lần sinh AI',
        gift: 'Thanh toán an toàn qua ZaloPay và kích hoạt gói sau khi giao dịch thành công',
        popular: true,
    },
    {
        name: 'Organization',
        description: 'Dành cho trung tâm, tổ chức và nhóm giảng viên có nhu cầu sinh AI lớn.',
        monthlyPrice: 400000,
        limit: '2.000 AI Credits/tháng',
        maxPerRequest: 'Tối đa 50 câu/lần sinh AI',
        gift: 'Phù hợp cho đội ngũ giảng viên cần quota AI lớn và quản trị tập trung',
    },
];

const defaultSelectedPlanName = plans.find((plan) => plan.popular)?.name || plans[0].name;

const sharedFeatures = [
    'Student miễn phí để làm bài, join code/link/QR',
    'Public Practice Library miễn phí cho học viên',
    'Tạo quiz, quản lý câu hỏi và xem báo cáo cơ bản',
    'Thanh toán gói giảng viên qua ZaloPay',
];

function formatVnd(value) {
    return `${value.toLocaleString('vi-VN')} đ`;
}

function getPlanPrice(plan, selectedDuration) {
    if (plan.monthlyPrice === 0) {
        return { monthly: 0, originalMonthly: 0, total: 0 };
    }

    const monthly = Math.round(plan.monthlyPrice * (1 - selectedDuration.discount));
    return {
        monthly,
        originalMonthly: plan.monthlyPrice,
        total: monthly * selectedDuration.months,
    };
}

function PricingCard({ plan, selectedDuration, selected, onSelect }) {
    const price = getPlanPrice(plan, selectedDuration);
    const hasDiscount = selectedDuration.discount > 0 && plan.monthlyPrice > 0;
    const cardClassName = [
        'pricing-card',
        plan.popular ? 'is-popular' : '',
        plan.gift ? 'has-gift' : '',
        selected ? 'is-selected' : '',
    ].filter(Boolean).join(' ');

    return (
        <article className={cardClassName} onClick={onSelect}>
            {plan.popular && <span className="pricing-card__badge">Phổ biến nhất</span>}

            <div className="pricing-card__header">
                <h2>{plan.name}</h2>
                <p>{plan.description}</p>
            </div>

            <div className="pricing-card__price">
                {hasDiscount && <span className="pricing-card__old-price">{formatVnd(price.originalMonthly)}</span>}
                <div>
                    <strong>{formatVnd(price.monthly)}</strong>
                    <span>/tháng</span>
                </div>
                {hasDiscount && <small>Tiết kiệm {Math.round(selectedDuration.discount * 100)}%</small>}
            </div>

            <div className="pricing-card__total">
                <ReceiptText size={15} />
                <span>Chi phí dự kiến: <strong>{formatVnd(price.total)}</strong></span>
            </div>

            <ul className="pricing-card__features">
                {[plan.limit, plan.maxPerRequest, ...sharedFeatures].map((feature) => (
                    <li key={feature}>
                        <CheckCircle2 size={16} />
                        <span>{feature}</span>
                    </li>
                ))}
            </ul>

            {plan.gift && (
                <div className="pricing-card__gift">
                    <Gift size={16} />
                    <span>{plan.gift}</span>
                </div>
            )}

            <Link className="pricing-card__cta" to="/register" onFocus={onSelect} onClick={onSelect}>
                Bắt đầu dùng thử ngay
            </Link>
        </article>
    );
}

export default function PricingPage() {
    const [durationKey, setDurationKey] = useState('3');
    const [selectedPlanName, setSelectedPlanName] = useState(defaultSelectedPlanName);
    const selectedDuration = durations.find((duration) => duration.key === durationKey) || durations[0];

    return (
        <main className="pricing-page page-fade-in">
            <section className="pricing-hero">
                <h1>Gói dịch vụ giảng viên</h1>
                <p>Subscription chỉ áp dụng cho giảng viên. Học viên vẫn miễn phí để làm bài, xem kết quả và ôn tập public practice.</p>

                <div className="pricing-duration" role="tablist" aria-label="Chọn chu kỳ thanh toán">
                    {durations.map((duration) => (
                        <button
                            key={duration.key}
                            type="button"
                            className={duration.key === durationKey ? 'is-active' : ''}
                            onClick={() => setDurationKey(duration.key)}
                            role="tab"
                            aria-selected={duration.key === durationKey}
                        >
                            <span>{duration.label}</span>
                            {duration.badge && <small>{duration.badge}</small>}
                        </button>
                    ))}
                </div>
            </section>

            <section className="pricing-grid" aria-label="Danh sách gói dịch vụ">
                {plans.map((plan) => (
                    <PricingCard
                        key={plan.name}
                        plan={plan}
                        selectedDuration={selectedDuration}
                        selected={selectedPlanName === plan.name}
                        onSelect={() => setSelectedPlanName(plan.name)}
                    />
                ))}
            </section>

            <section className="pricing-note">
                <div>
                    <strong>Gói giảng viên linh hoạt cho lớp học số</strong>
                    <p>Teacher Pro và Organization giúp mở rộng AI Credits, tăng giới hạn sinh câu hỏi mỗi lần và kích hoạt quyền lợi sau khi thanh toán thành công.</p>
                </div>
                <Link to="/contact">Liên hệ tư vấn</Link>
            </section>

            <PublicFooter className="pricing-page__footer" />
        </main>
    );
}
