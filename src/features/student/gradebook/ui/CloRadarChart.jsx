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

const RUBRIC_TONE_STYLES = {
    danger: { bg: '#fef2f2', color: '#dc2626', border: '#fecaca' },
    warning: { bg: '#fffbeb', color: '#d97706', border: '#fde68a' },
    info: { bg: '#eff6ff', color: '#2563eb', border: '#bfdbfe' },
    success: { bg: '#ecfdf5', color: '#059669', border: '#a7f3d0' },
};

function getRubricTone(evalObj) {
    if (!evalObj) return RUBRIC_TONE_STYLES.info;
    if (evalObj.tone && RUBRIC_TONE_STYLES[evalObj.tone]) return RUBRIC_TONE_STYLES[evalObj.tone];
    const idx = Math.max(0, Math.min(3, Number(evalObj.level || 1) - 1));
    return Object.values(RUBRIC_TONE_STYLES)[idx];
}

/**
 * Custom Tooltip cho Radar Chart — Đảm bảo KHÔNG có bóng mờ xám/xanh bao quanh khi hover.
 */
function CustomRadarTooltip({ active, payload }) {
    if (!active || !payload || !payload.length) return null;

    const data = payload[0]?.payload;
    if (!data) return null;

    const score = Number(data.studentScore || 0);
    const target = Number(data.target || 70);
    const threshold = Number(data.threshold || 50);
    const rubricEval = data.rubricEvaluation || null;
    const rubricTone = rubricEval ? getRubricTone(rubricEval) : null;

    const isExceeded = score >= target;
    const isMet = score >= threshold;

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
                    <strong style={{ color: isExceeded ? '#15803d' : isMet ? '#2563eb' : '#dc2626' }}>
                        {score}%
                    </strong>
                </div>
                {rubricEval && rubricTone && (
                    <div className="clo-radar-tooltip__row">
                        <span>Xếp loại Rubric:</span>
                        <strong style={{ color: rubricTone.color }}>{rubricEval.label}</strong>
                    </div>
                )}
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
                {isExceeded ? (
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

    // Format data cho Radar Chart
    const chartData = radarData.map((item) => ({
        ...item,
        subject: item.code,
        studentScore: Number(item.studentScore || 0),
        targetScore: targetVal,
        thresholdScore: thresholdVal,
    }));

    return (
        <div className="clo-radar-wrapper">
            <div className="clo-radar-header">
                <div className="clo-radar-header__titles">
                    <h4>
                        <TrendingUp size={18} className="clo-radar-icon" />
                        Đa giác Năng lực Chuẩn đầu ra (CLO Radar)
                    </h4>
                    <p>
                        Trực quan hóa mức độ hấp thu kiến thức & kỹ năng của bạn đối với từng Chuẩn đầu ra của môn <strong>[{course?.code}] {course?.name}</strong>.
                    </p>
                </div>
                {summary && (
                    <div className="clo-radar-metric-pill">
                        <span>Mức đạt CLO:</span>
                        <strong>{summary.metCount ?? summary.metClos ?? 0}/{summary.totalClos || radarData.length} CLO</strong>
                        <span className="clo-radar-metric-pct">({summary.attainmentRate || 0}%)</span>
                    </div>
                )}
            </div>

            {/* Radar Chart Container */}
            <div className="clo-radar-chart-container" style={{ width: '100%', height: 320 }}>
                <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={320}>
                    <RadarChart cx="50%" cy="50%" outerRadius="75%" data={chartData}>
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

            {/* Bảng phân tích chi tiết từng CLO kèm Đánh giá Rubric 4 mức */}
            <div className="clo-breakdown-list">
                <h5 className="clo-breakdown-title">
                    <Award size={15} />
                    Đánh giá Năng lực từng Chuẩn đầu ra theo Thang Rubric (4 mức)
                </h5>
                <div className="clo-breakdown-grid">
                    {radarData.map((clo) => {
                        const score = Number(clo.studentScore || 0);
                        const isExceeded = score >= targetVal;
                        const isMet = score >= thresholdVal;
                        const rubricEval = clo.rubricEvaluation || null;
                        const rubricLevels = Array.isArray(clo.rubricLevels) ? clo.rubricLevels : [];
                        const rubricTone = rubricEval ? getRubricTone(rubricEval) : null;
                        const nextLevel = rubricEval && rubricLevels.length > 0
                            ? rubricLevels.find((lvl) => Number(lvl.level) === Number(rubricEval.level) + 1)
                            : null;

                        return (
                            <div key={clo.code} className={`clo-breakdown-card is-${clo.status || 'met'}`}>
                                <div className="clo-breakdown-card__top">
                                    <span className="clo-breakdown-pill">{clo.code}</span>
                                    <span className="clo-breakdown-bloom">{clo.bloomLevel}</span>
                                    {rubricEval && rubricTone ? (
                                        <span
                                            style={{
                                                marginLeft: 'auto',
                                                padding: '2px 8px',
                                                borderRadius: 999,
                                                fontSize: 11,
                                                fontWeight: 750,
                                                background: rubricTone.bg,
                                                color: rubricTone.color,
                                                border: `1px solid ${rubricTone.border}`,
                                            }}
                                        >
                                            {rubricEval.label}
                                        </span>
                                    ) : (
                                        <span className={`clo-breakdown-status is-${clo.status || 'met'}`}>
                                            {clo.status === 'pending' ? 'Chưa đánh giá' : isExceeded ? 'Vượt chỉ tiêu' : isMet ? 'Đạt chuẩn' : 'Cần cải thiện'}
                                        </span>
                                    )}
                                </div>

                                <p className="clo-breakdown-desc">{clo.fullDescription}</p>

                                <div className="clo-breakdown-progress-wrap">
                                    <div className="clo-breakdown-progress-labels">
                                        <span>Đạt: <strong>{clo.status === 'pending' ? '—' : `${score}%`}</strong></span>
                                        <small>Ngưỡng θ: {thresholdVal}% | Chỉ tiêu τ: {targetVal}%</small>
                                    </div>
                                    <div className="clo-breakdown-progress-track">
                                        <div
                                            className={`clo-breakdown-progress-bar is-${clo.status || 'met'}`}
                                            style={{ width: `${clo.status === 'pending' ? 0 : Math.min(100, Math.max(8, score))}%` }}
                                        />
                                        <span
                                            className="clo-threshold-marker"
                                            style={{ left: `${thresholdVal}%` }}
                                            title={`Ngưỡng đạt ${thresholdVal}%`}
                                        />
                                    </div>
                                </div>

                                {/* Thang 4 mức Rubric trực quan cho sinh viên */}
                                {rubricLevels.length > 0 && (
                                    <div
                                        style={{
                                            display: 'grid',
                                            gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                                            gap: 4,
                                            marginTop: 8,
                                            marginBottom: 8,
                                        }}
                                    >
                                        {rubricLevels.map((lvl) => {
                                            const isCurrent = rubricEval && Number(rubricEval.level) === Number(lvl.level);
                                            const tone = getRubricTone(lvl);
                                            return (
                                                <div
                                                    key={lvl.level}
                                                    title={`${lvl.label} (${lvl.min_percent}%–${Math.round(lvl.max_percent)}%): ${lvl.description}`}
                                                    style={{
                                                        padding: '4px 6px',
                                                        borderRadius: 6,
                                                        textAlign: 'center',
                                                        fontSize: 10.5,
                                                        fontWeight: isCurrent ? 800 : 600,
                                                        background: isCurrent ? tone.bg : '#f8fafc',
                                                        color: isCurrent ? tone.color : '#94a3b8',
                                                        border: `1.5px solid ${isCurrent ? tone.border : '#e2e8f0'}`,
                                                    }}
                                                >
                                                    Mức {lvl.level}
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}

                                <div
                                    className="clo-breakdown-advice"
                                    style={
                                        rubricEval && rubricTone
                                            ? {
                                                background: rubricTone.bg,
                                                borderColor: rubricTone.border,
                                                color: '#334155',
                                            }
                                            : undefined
                                    }
                                >
                                    {rubricEval ? (
                                        <div style={{ display: 'grid', gap: 4 }}>
                                            <div>
                                                <strong style={{ color: rubricTone?.color }}>Nhận định năng lực ({rubricEval.label}): </strong>
                                                <span>{rubricEval.description}</span>
                                            </div>
                                            {nextLevel && (
                                                <div style={{ fontSize: 11.5, color: '#475569' }}>
                                                    <strong>Mục tiêu nâng lên Mức {nextLevel.level}: </strong>
                                                    <span>{nextLevel.description}</span>
                                                </div>
                                            )}
                                        </div>
                                    ) : clo.status === 'pending' ? (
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
