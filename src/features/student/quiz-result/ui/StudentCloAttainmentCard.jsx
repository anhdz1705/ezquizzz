import {
    CheckCircle2,
    GraduationCap,
    Layers,
    Sparkles,
} from 'lucide-react';
import { Link } from 'react-router-dom';

const RUBRIC_CRIT_TONES = {
    danger: { bg: '#fef2f2', color: '#b91c1c', border: '#fecaca' },
    warning: { bg: '#fffbeb', color: '#b45309', border: '#fde68a' },
    info: { bg: '#eff6ff', color: '#1d4ed8', border: '#bfdbfe' },
    success: { bg: '#ecfdf5', color: '#047857', border: '#a7f3d0' },
};

export default function StudentCloAttainmentCard({ cloAttainment }) {
    const rubricCriteriaEval = cloAttainment?.rubricCriteriaEvaluation || null;
    const criteriaList = Array.isArray(rubricCriteriaEval?.criteria) ? rubricCriteriaEval.criteria : [];
    const hasClos = Boolean(cloAttainment?.clos && cloAttainment.clos.length > 0);
    if (!cloAttainment || (!hasClos && criteriaList.length === 0)) {
        return null;
    }

    const { courseCode, courseName, threshold = 50, canShowClassComparison, clos = [] } = cloAttainment;

    const normalizedClos = clos.map((item) => {
        const pct = Number(item.percent || 0);
        const isStrength = pct >= 80;
        const isPassed = pct >= threshold;
        const proficiency = isStrength ? 'strength' : isPassed ? 'passed' : 'needs_improvement';
        const proficiencyLabel = isStrength ? 'Điểm mạnh' : isPassed ? 'Đạt chuẩn' : 'Cần cải thiện';
        return { ...item, percent: pct, isPassed, proficiency, proficiencyLabel };
    });

    const totalPassed = normalizedClos.filter((c) => c.isPassed).length;

    return (
        <section
            className="student-clo-card-section"
            style={{
                background: '#ffffff',
                borderRadius: '14px',
                border: '1px solid #dfe6ef',
                padding: '16px 18px',
                marginBottom: '4px',
                boxShadow: '0 4px 16px rgba(15, 23, 42, 0.035)',
            }}
        >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', minWidth: 0 }}>
                    <div
                        style={{
                            width: '32px',
                            height: '32px',
                            borderRadius: '9px',
                            background: '#eef2ff',
                            color: '#4338ca',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                        }}
                    >
                        <GraduationCap size={17} />
                    </div>
                    <div style={{ minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <h2 style={{ margin: 0, fontSize: '0.96rem', fontWeight: 750, color: '#0f172a' }}>
                                Mức đạt Chuẩn đầu ra (CLO)
                            </h2>
                            {courseCode && (
                                <span
                                    style={{
                                        padding: '2px 8px',
                                        borderRadius: '999px',
                                        background: '#f1f5f9',
                                        border: '1px solid #e2e8f0',
                                        color: '#334155',
                                        fontSize: '0.72rem',
                                        fontWeight: 700,
                                    }}
                                >
                                    {courseCode}
                                </span>
                            )}
                        </div>
                        {courseName && (
                            <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
                                Học phần: <strong>{courseName}</strong> • Ngưỡng đạt θ = {threshold}%
                            </span>
                        )}
                    </div>
                </div>

                <div
                    style={{
                        padding: '5px 12px',
                        borderRadius: '999px',
                        background: totalPassed === normalizedClos.length ? '#ecfdf5' : '#eff6ff',
                        border: `1px solid ${totalPassed === normalizedClos.length ? '#a7f3d0' : '#bfdbfe'}`,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                    }}
                >
                    <CheckCircle2 size={14} style={{ color: totalPassed === normalizedClos.length ? '#059669' : '#2563eb' }} />
                    <strong style={{ fontSize: '0.82rem', color: totalPassed === normalizedClos.length ? '#047857' : '#1d4ed8' }}>
                        Đạt {totalPassed}/{normalizedClos.length} CLO
                    </strong>
                </div>
            </div>

            {/* Chú giải 3 mức đánh giá cá nhân theo FR-SV-09 */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 14px', marginBottom: '12px', fontSize: '0.73rem', color: '#64748b' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                    <i style={{ width: 8, height: 8, borderRadius: '50%', background: '#10b981', display: 'inline-block' }} />
                    Điểm mạnh (≥ 80%)
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                    <i style={{ width: 8, height: 8, borderRadius: '50%', background: '#3b82f6', display: 'inline-block' }} />
                    Đạt chuẩn ({threshold}% – 79%)
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                    <i style={{ width: 8, height: 8, borderRadius: '50%', background: '#f59e0b', display: 'inline-block' }} />
                    Cần cải thiện (&lt; {threshold}%)
                </span>
            </div>

            {/* Grid of CLO progress items (responsive >= 240px so safe on 360px phone) */}
            <div
                style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                    gap: '12px',
                }}
            >
                {normalizedClos.map((item) => {
                    const isPassed = item.isPassed;
                    const isStrength = item.proficiency === 'strength';
                    const badgeBg = isStrength ? '#dcfce7' : isPassed ? '#eff6ff' : '#fffbeb';
                    const badgeColor = isStrength ? '#15803d' : isPassed ? '#1d4ed8' : '#b45309';
                    const barColor = isStrength ? '#10b981' : isPassed ? '#3b82f6' : '#f59e0b';

                    return (
                        <div
                            key={item.cloId || item.code}
                            style={{
                                border: '1px solid #e2e8f0',
                                borderRadius: '10px',
                                padding: '13px 14px',
                                background: '#fafafa',
                                display: 'flex',
                                flexDirection: 'column',
                                justifyContent: 'space-between',
                            }}
                        >
                            <div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px', marginBottom: '10px' }}>
                                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', flexWrap: 'wrap', minWidth: 0, flex: 1 }}>
                                        <span
                                            style={{
                                                fontWeight: 800,
                                                fontSize: '0.88rem',
                                                color: '#312e81',
                                                letterSpacing: '0.02em',
                                                whiteSpace: 'nowrap',
                                                flexShrink: 0,
                                            }}
                                        >
                                            {item.code}
                                        </span>
                                        <span
                                            style={{
                                                fontSize: '0.82rem',
                                                color: '#334155',
                                                lineHeight: 1.4,
                                                minWidth: 0,
                                                overflowWrap: 'anywhere',
                                            }}
                                        >
                                            {item.description || 'Chuẩn đầu ra của học phần'}
                                        </span>
                                    </div>

                                    <span
                                        style={{
                                            fontSize: '0.72rem',
                                            fontWeight: 700,
                                            padding: '2px 8px',
                                            borderRadius: '12px',
                                            background: badgeBg,
                                            color: badgeColor,
                                            whiteSpace: 'nowrap',
                                            flexShrink: 0,
                                        }}
                                    >
                                        {item.proficiencyLabel}
                                    </span>
                                </div>
                            </div>

                            <div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '6px' }}>
                                    <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
                                        {item.totalQuestions > 0 && !item.hasWeightedVariance ? (
                                            <>Trả lời đúng: <strong>{item.correctQuestions} / {item.totalQuestions} câu</strong></>
                                        ) : (
                                            <>Điểm trọng số CLO: <strong>{item.earnedPoints} / {item.maxPoints}</strong></>
                                        )}
                                    </span>
                                    <strong style={{ fontSize: '0.95rem', color: barColor }}>
                                        {item.percent}%
                                    </strong>
                                </div>

                                <div
                                    style={{
                                        height: '7px',
                                        background: '#e2e8f0',
                                        borderRadius: '4px',
                                        position: 'relative',
                                        overflow: 'hidden',
                                        marginBottom: '8px',
                                    }}
                                >
                                    <div
                                        style={{
                                            height: '100%',
                                            width: `${Math.min(100, Math.max(0, item.percent))}%`,
                                            background: barColor,
                                            borderRadius: '4px',
                                            transition: 'width 0.4s ease',
                                        }}
                                    />
                                    <div
                                        style={{
                                            position: 'absolute',
                                            left: `${threshold}%`,
                                            top: 0,
                                            bottom: 0,
                                            width: '2px',
                                            background: '#ef4444',
                                        }}
                                        title={`Ngưỡng đạt tối thiểu θ = ${threshold}%`}
                                    />
                                </div>

                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px', fontSize: '0.7rem', color: '#94a3b8' }}>
                                    <span>Ngưỡng đạt θ: {threshold}%</span>
                                    {!isPassed && (
                                        <Link
                                            to="/dashboard?tab=gradebook"
                                            style={{
                                                display: 'inline-flex',
                                                alignItems: 'center',
                                                gap: '3px',
                                                color: '#d97706',
                                                fontWeight: 700,
                                                textDecoration: 'none',
                                            }}
                                        >
                                            <Sparkles size={11} /> Cần củng cố · Xem bảng điểm
                                        </Link>
                                    )}
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Đánh giá Rubric theo từng Tiêu chí (Multi-Criteria Rubric) */}
            {criteriaList.length > 0 && (
                <div
                    style={{
                        marginTop: '14px',
                        paddingTop: '14px',
                        borderTop: '1px solid #e2e8f0',
                    }}
                    aria-label="Đánh giá Rubric theo từng tiêu chí"
                >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                            <Layers size={15} style={{ color: '#4f46e5' }} />
                            <h3 style={{ margin: 0, fontSize: '0.88rem', fontWeight: 750, color: '#0f172a' }}>
                                Đánh giá Rubric theo từng Tiêu chí ({criteriaList.length} tiêu chí)
                            </h3>
                        </div>
                        {rubricCriteriaEval?.overallLevel && (() => {
                            const oTone = RUBRIC_CRIT_TONES[rubricCriteriaEval.overallLevel.tone] || RUBRIC_CRIT_TONES.info;
                            return (
                                <span
                                    style={{
                                        padding: '3px 10px',
                                        borderRadius: 999,
                                        fontSize: '0.74rem',
                                        fontWeight: 700,
                                        background: oTone.bg,
                                        color: oTone.color,
                                        border: `1px solid ${oTone.border}`,
                                    }}
                                >
                                    Tổng hợp Rubric: {rubricCriteriaEval.overallLevel.label} ({rubricCriteriaEval.weightedPercent}%)
                                </span>
                            );
                        })()}
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        {criteriaList.map((crit, idx) => {
                            const lvl = crit.achievedLevel;
                            const tone = lvl ? (RUBRIC_CRIT_TONES[lvl.tone] || RUBRIC_CRIT_TONES.info) : null;
                            return (
                                <div
                                    key={crit.id || crit.code || idx}
                                    style={{
                                        padding: '10px 12px',
                                        borderRadius: 10,
                                        border: '1px solid #e2e8f0',
                                        background: '#f8fafc',
                                        display: 'flex',
                                        flexDirection: 'column',
                                        gap: 4,
                                    }}
                                >
                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                            <span style={{ fontSize: '0.73rem', fontWeight: 800, color: '#4338ca', background: '#eef2ff', padding: '2px 7px', borderRadius: 6 }}>
                                                {crit.code || `TC${idx + 1}`}
                                            </span>
                                            {crit.cloCode && (
                                                <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#047857', background: '#ecfdf5', padding: '2px 7px', borderRadius: 6 }}>
                                                    {crit.cloCode}
                                                </span>
                                            )}
                                            <strong style={{ fontSize: '0.82rem', color: '#0f172a' }}>{crit.title}</strong>
                                            <span style={{ fontSize: '0.72rem', color: '#64748b' }}>
                                                (Trọng số {Number(crit.weight || 0).toFixed(0)}%)
                                            </span>
                                        </div>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                                            <strong style={{ fontSize: '0.82rem', color: '#1e293b' }}>
                                                {crit.scorePercent != null ? `${Number(crit.scorePercent).toFixed(1)}%` : '—'}
                                            </strong>
                                            {lvl && tone ? (
                                                <span
                                                    style={{
                                                        padding: '2px 8px',
                                                        borderRadius: 999,
                                                        fontSize: '0.72rem',
                                                        fontWeight: 700,
                                                        background: tone.bg,
                                                        color: tone.color,
                                                        border: `1px solid ${tone.border}`,
                                                    }}
                                                >
                                                    {lvl.label}
                                                </span>
                                            ) : (
                                                <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>Chưa đánh giá</span>
                                            )}
                                        </div>
                                    </div>
                                    {lvl?.description && (
                                        <p style={{ margin: 0, fontSize: '0.75rem', color: '#475569', lineHeight: 1.45 }}>
                                            {lvl.description}
                                        </p>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {!canShowClassComparison && (
                <div style={{ marginTop: '10px', fontSize: '0.72rem', color: '#94a3b8' }}>
                    (Sĩ số lớp &lt; 10: Ẩn thống kê so sánh lớp để bảo vệ quyền riêng tư cá nhân)
                </div>
            )}
        </section>
    );
}
