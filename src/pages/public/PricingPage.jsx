import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Gift, ReceiptText } from 'lucide-react';
import PublicFooter from '@/shared/ui/PublicFooter';
import './PricingPage.css';

const durations = [
    { key: '3', label: '3 tháng', months: 3, discount: 0 },
    { key: '6', label: '6 tháng', months: 6, discount: 0.1, badge: '-10%' },
    { key: '12', label: '12 tháng', months: 12, discount: 0.25, badge: '-25%' },
];

const plans = [
    {
        name: 'Free',
        description: 'Dành cho giảng viên trải nghiệm',
        monthlyPrice: 0,
        features: [
            '10 AI Credits / tháng',
            'Tối đa 5 câu AI / lần',
            '10 đề thi & 100 câu hỏi',
            'Chia sẻ đề qua Link, PIN, QR',
            'Học viên làm bài miễn phí',
            'Hỗ trợ cơ bản',
        ],
        gift: '',
    },
    {
        name: 'Teacher Pro',
        description: 'Dành cho giảng viên cá nhân',
        monthlyPrice: 120000,
        features: [
            '300 AI Credits / tháng',
            'Tối đa 20 câu AI / lần',
            '100 đề thi & 1.000 câu hỏi',
            'Chuẩn đầu ra (CLO) & ma trận đề',
            'Xuất báo cáo Excel & chống gian lận',
            'Ưu tiên hỗ trợ kỹ thuật',
        ],
        gift: 'Kích hoạt ngay qua ZaloPay',
        popular: true,
    },
    {
        name: 'Organization',
        description: 'Dành cho bộ môn & nhà trường',
        monthlyPrice: 400000,
        features: [
            '2.000 AI Credits / tháng',
            'Tối đa 40 câu AI / lần',
            'Không giới hạn đề & câu hỏi',
            'Đầy đủ tính năng CLO & báo cáo',
            'Quản trị tổ chức & chia sẻ ngân hàng',
            'Hỗ trợ kỹ thuật ưu tiên 24/7',
        ],
        gift: 'Tối ưu cho khoa & bộ môn',
    },
];

const defaultSelectedPlanName = plans.find((plan) => plan.popular)?.name || plans[0].name;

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
                {plan.features.map((feature, idx) => (
                    <li key={idx}>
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
