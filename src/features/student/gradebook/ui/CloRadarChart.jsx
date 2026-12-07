import {
    PolarAngleAxis,
    PolarGrid,
    PolarRadiusAxis,
    Radar,
    RadarChart,
    ResponsiveContainer,
    Tooltip,
} from 'recharts';
import { AlertCircle, Award, CheckCircle2, Info, Sparkles, TrendingUp } from 'lucide-react';

/**
 * Custom Tooltip cho Radar Chart — Đảm bảo KHÔNG có bóng mờ xám/xanh bao quanh khi hover.
 */
function CustomRadarTooltip({ active, payload }) {
    if (!active || !payload || !payload.length) return null;

    const data = payload[0]?.payload;
    if (!data) return null;

    const isPending = data.status === 'pending';
    const score = Number(data.studentScore || 0);
    const target = Number(data.targetScore ?? data.target ?? 70);
    const threshold = Number(data.thresholdScore ?? data.threshold ?? 50);

    const isExceeded = !isPending && score >= target;
    const isMet = !isPending && score >= threshold;

    return (
        <div className="clo-radar-custom-tooltip">
            <div className="clo-radar-tooltip__head">
                <span className="clo-radar-tooltip__code">{data.code}</span>
                <span className="clo-radar-tooltip__bloom">{data.bloomLevel || 'Nhận thức'}</span>
            </div>
            <p className="clo-radar-tooltip__desc">{data.fullDescription}</p>
            <div className="clo-radar-tooltip__scores">
                <div className="clo-radar-tooltip__row">
                    <span>Điểm năng lực của bạn:</span>
                    <strong style={{ color: isPending ? '#64748b' : isExceeded ? '#15803d' : isMet ? '#2563eb' : '#dc2626' }}>
                        {isPending ? 'Chưa đánh giá' : `${score}%`}
                    </strong>
                </div>
                <div className="clo-radar-tooltip__row">
                    <span>Mục tiêu lớp (τ):</span>
                    <strong>{target}%</strong>
                </div>
                <div className="clo-radar-tooltip__row">
                    <span>Ngưỡng đạt cá nhân (θ):</span>
                    <strong>{threshold}%</strong>
                </div>
            </div>
            <div className={`clo-radar-tooltip__status is-${data.status || 'met'}`}>
                {isPending ? (
                    <>
                        <Info size={12} /> Chưa có bài thi đo lường CLO này
                    </>
                ) : isExceeded ? (
                    <>
                        <Sparkles size={12} /> Vượt chỉ tiêu kỳ vọng
                    </>
                ) : isMet ? (
                    <>
                        <CheckCircle2 size={12} /> Đã đạt chuẩn yêu cầu
                    </>
                ) : (
                    <>
                        <AlertCircle size={12} /> Cần củng cố thêm
                    </>
                )}
            </div>
        </div>
    );
}

export default function CloRadarChart({ course, radarData = [], summary = {} }) {
    if (!radarData || radarData.length === 0) {
        return (
            <div className="clo-radar-empty">
                <Info size={28} />
                <p>Chưa có dữ liệu khảo thí chuẩn đầu ra cho học phần này.</p>
            </div>
        );
    }

    const targetVal = Number(course?.classTarget || 70);
    const thresholdVal = Number(course?.studentThreshold || 50);

    // Format data cho Radar Chart (tôn trọng ngưỡng riêng từng CLO nếu có)
    const chartData = radarData.map((item) => ({
        ...item,
        subject: item.code,
        studentScore: item.status === 'pending' ? 0 : Number(item.studentScore || 0),
        targetScore: Number(item.target ?? targetVal),
        thresholdScore: Number(item.threshold ?? thresholdVal),
    }));

    const pendingClos = radarData.filter((item) => item.status === 'pending');
    const evaluatedClosCount = radarData.length - pendingClos.length;
    const metCount = summary?.metCount ?? summary?.metClos ?? 0;
    const totalClosCount = summary?.totalClos || radarData.length;
    const isTriangle = chartData.length === 3;
    const chartHeight = isTriangle ? 225 : 240;

    return (
        <div className="clo-radar-wrapper">
            <div className="clo-radar-header">
                <div className="clo-radar-header__titles">
                    <h4>
                        <TrendingUp size={17} className="clo-radar-icon" />
                        Đa giác Năng lực Chuẩn đầu ra (CLO)
                    </h4>
                </div>
                {summary && (
                    <div className="clo-radar-metric-pill">
                        {evaluatedClosCount === 0 ? (
                            <span>Chưa có bài thi đo lường CLO</span>
                        ) : pendingClos.length > 0 ? (
                            <>
                                <span>Đã đo:</span>
                                <strong>{metCount}/{evaluatedClosCount} CLO</strong>
                                <span className="clo-radar-metric-pct">({summary.attainmentRate || 0}%)</span>
                                <span className="clo-radar-metric-pending">· {pendingClos.length} chưa đánh giá</span>
                            </>
                        ) : (
                            <>
                                <span>Mức đạt CLO:</span>
                                <strong>{metCount}/{totalClosCount} CLO</strong>
                                <span className="clo-radar-metric-pct">({summary.attainmentRate || 0}%)</span>
                            </>
                        )}
                    </div>
                )}
            </div>

            {/* Radar Chart Container (Tối ưu khoảng trống gọn gàng, căn tâm tam giác chuẩn) */}
            <div className="clo-radar-chart-container" style={{ width: '100%', height: chartHeight }}>
                <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={210}>
                    <RadarChart
                        cx="50%"
                        cy={isTriangle ? '60%' : '50%'}
                        outerRadius={isTriangle ? '84%' : '78%'}
                        margin={{ top: 4, right: 16, bottom: 4, left: 16 }}
                        data={chartData}
                    >
                        <PolarGrid stroke="#e2e8f0" strokeDasharray="3 3" />
                        <PolarAngleAxis
                            dataKey="subject"
                            tick={{ fill: '#1e293b', fontSize: 11.5, fontWeight: 700 }}
                        />
                        <PolarRadiusAxis
                            angle={30}
                            domain={[0, 100]}
                            tick={{ fill: '#94a3b8', fontSize: 9.5 }}
                            stroke="#cbd5e1"
                        />
                        {/* Radar Target (Class expectation) */}
                        <Radar
                            name="Mục tiêu lớp (τ)"
                            dataKey="targetScore"
                            stroke="#10b981"
                            strokeWidth={1.5}
                            strokeDasharray="4 4"
                            fill="#10b981"
                            fillOpacity={0.08}
                        />
                        {/* Radar Threshold (Student minimum passing θ) */}
                        <Radar
                            name="Ngưỡng đạt tối thiểu (θ)"
                            dataKey="thresholdScore"
                            stroke="#f59e0b"
                            strokeWidth={1.5}
                            strokeDasharray="2 3"
                            fill="none"
                        />
                        {/* Radar Student Attainment */}
                        <Radar
                            name="Điểm năng lực của bạn"
                            dataKey="studentScore"
                            stroke="#2563eb"
                            strokeWidth={2.5}
                            fill="#3b82f6"
                            fillOpacity={0.35}
                        />
                        <Tooltip
                            cursor={false}
                            content={<CustomRadarTooltip />}
                        />
                    </RadarChart>
                </ResponsiveContainer>
            </div>

            {/* Legend chú thích sạch sẽ */}
            <div className="clo-radar-legend">
                <div className="clo-radar-legend__item">
                    <span className="clo-radar-legend__badge" style={{ background: '#2563eb' }} />
                    <span>Năng lực thực tế của bạn</span>
                </div>
                <div className="clo-radar-legend__item">
                    <span className="clo-radar-legend__badge is-dashed" style={{ borderColor: '#10b981' }} />
                    <span>Mục tiêu kỳ vọng lớp (τ: {targetVal}%)</span>
                </div>
                <div className="clo-radar-legend__item">
                    <span className="clo-radar-legend__badge" style={{ background: '#f59e0b' }} />
                    <span>Ngưỡng đạt cá nhân tối thiểu (θ: {thresholdVal}%)</span>
                </div>
            </div>

            {pendingClos.length > 0 && (
                <div className="clo-radar-pending-note" role="note">
                    <Info size={13} style={{ flexShrink: 0, color: '#2563eb' }} />
                    <span>
                        <strong>{pendingClos.map((c) => c.code).join(', ')}</strong> chưa có bài thi đánh giá nên hiển thị ở trạng thái <em>Chưa đánh giá</em> (không tính là chưa đạt).
                    </span>
                </div>
            )}

            {/* Bảng phân tích chi tiết từng CLO */}
            <div className="clo-breakdown-list">
                <h5 className="clo-breakdown-title">
                    <Award size={15} />
                    Phân tích chi tiết Mức độ đạt từng Chuẩn đầu ra (CLO)
                </h5>
                <div className="clo-breakdown-grid">
                    {radarData.map((clo) => {
                        const score = Number(clo.studentScore || 0);
                        const cloThreshold = Number(clo.threshold ?? thresholdVal);
                        const cloTarget = Number(clo.target ?? targetVal);
                        const isExceeded = clo.status !== 'pending' && score >= cloTarget;
                        const isMet = clo.status !== 'pending' && score >= cloThreshold;

                        return (
                            <div key={clo.code} className={`clo-breakdown-card is-${clo.status || 'met'}`}>
                                <div className="clo-breakdown-card__top">
                                    <span className="clo-breakdown-pill">{clo.code}</span>
                                    <span className="clo-breakdown-bloom">{clo.bloomLevel}</span>
                                    <span className={`clo-breakdown-status is-${clo.status || 'met'}`}>
                                        {clo.status === 'pending' ? 'Chưa đánh giá' : isExceeded ? 'Vượt chỉ tiêu' : isMet ? 'Đạt chuẩn' : 'Cần cải thiện'}
                                    </span>
                                </div>

                                <p className="clo-breakdown-desc">{clo.fullDescription}</p>

                                <div className="clo-breakdown-progress-wrap">
                                    <div className="clo-breakdown-progress-labels">
                                        <span>Đạt: <strong>{clo.status === 'pending' ? '—' : `${score}%`}</strong></span>
                                        <small>Ngưỡng θ: {cloThreshold}% | Chỉ tiêu τ: {cloTarget}%</small>
                                    </div>
                                    <div className="clo-breakdown-progress-track">
                                        <div
                                            className={`clo-breakdown-progress-bar is-${clo.status || 'met'}`}
                                            style={{ width: `${clo.status === 'pending' ? 0 : Math.min(100, Math.max(8, score))}%` }}
                                        />
                                        <span
                                            className="clo-threshold-marker"
                                            style={{ left: `${cloThreshold}%` }}
                                            title={`Ngưỡng đạt ${cloThreshold}%`}
                                        />
                                    </div>
                                </div>

                                <div className="clo-breakdown-advice">
                                    {clo.status === 'pending' ? (
                                        <span>Chưa có dữ liệu bài thi được chấm cho chuẩn đầu ra này.</span>
                                    ) : isExceeded ? (
                                        <span>Bạn nắm vững kiến thức ở chuẩn đầu ra này. Tiếp tục duy trì phong độ cho các kỳ thi tiếp theo.</span>
                                    ) : isMet ? (
                                        <span>Năng lực đạt chuẩn yêu cầu. Nên luyện thêm các bài toán thực hành ở mức Bloom cao hơn.</span>
                                    ) : (
                                        <span>Chuẩn đầu ra này cần được củng cố thêm thông qua bài tập ôn luyện chuyên đề.</span>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}
