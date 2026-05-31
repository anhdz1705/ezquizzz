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
        name: 'Gói Free',
        description: 'Phù hợp cho cá nhân mới bắt đầu. Quản lý học viên cơ bản với chi phí 0đ.',
        monthlyPrice: 0,
        limit: 'Số lượng học viên tối đa 30',
        gift: '',
    },
    {
        name: 'Gói VIP',
        description: 'Phù hợp cho gia sư và giáo viên cá nhân. Quản lý học viên dễ dàng, chi phí hợp lý.',
        monthlyPrice: 120000,
        limit: 'Số lượng học viên tối đa 100',
        gift: 'Tặng 250.000 EduToken tạo đề thi bằng AI',
        popular: true,
    },
    {
        name: 'Gói PRO',
        description: 'Phù hợp cho trung tâm và trường học với quy mô quản lý học viên lớn.',
        monthlyPrice: 400000,
        limit: 'Số lượng học viên tối đa 500',
        gift: 'Tặng 500.000 EduToken tạo đề thi bằng AI',
    },
];

const defaultSelectedPlanName = plans.find((plan) => plan.popular)?.name || plans[0].name;

const sharedFeatures = [
    'Không giới hạn số lượng lớp học',
    'Không giới hạn thiết bị truy cập',
    'Không giới hạn số lượng đề thi và bài tập',
    'Không giới hạn lượt ôn thi và kiểm tra',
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
                <span>Tổng thanh toán: <strong>{formatVnd(price.total)}</strong></span>
            </div>

            <ul className="pricing-card__features">
                {[plan.limit, ...sharedFeatures].map((feature) => (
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
                <h1>Gói dịch vụ và bảng giá</h1>
                <p>Tạo đề thi nhanh và giao bài tập kiểm tra online hiệu quả với giải pháp của chúng tôi.</p>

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
                    <strong>Cần gói riêng cho trung tâm hoặc trường học?</strong>
                    <p>Đội ngũ EzQuizzz có thể tư vấn cấu hình phù hợp theo quy mô học viên, giáo viên và nhu cầu kiểm tra.</p>
                </div>
                <Link to="/contact">Liên hệ tư vấn</Link>
            </section>

            <PublicFooter className="pricing-page__footer" />
        </main>
    );
}
