import { useCallback, useEffect, useState } from 'react';
import {
    AlertCircle,
    AlertTriangle,
    Award,
    CheckCircle2,
    GraduationCap,
    Layers,
    Loader2,
    RefreshCw,
    Shuffle,
    TrendingUp,
} from 'lucide-react';
import {
    Area,
    AreaChart,
    Bar,
    BarChart,
    CartesianGrid,
    Cell,
    LabelList,
    PolarAngleAxis,
    PolarGrid,
    PolarRadiusAxis,
    Radar,
    RadarChart,
    ReferenceLine,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from 'recharts';
import * as api from '@/features/teacher/api';
import '@/features/teacher/course-outcomes/ui/CourseOutcomes.css';

const RUBRIC_TONE_STYLES = {
    danger: { bg: '#fef2f2', border: '#fecaca', badgeBg: '#fee2e2', badgeColor: '#b91c1c', bar: '#ef4444' },
    warning: { bg: '#fffbeb', border: '#fde68a', badgeBg: '#fef3c7', badgeColor: '#b45309', bar: '#f59e0b' },
    info: { bg: '#eff6ff', border: '#bfdbfe', badgeBg: '#dbeafe', badgeColor: '#1d4ed8', bar: '#3b82f6' },
    success: { bg: '#ecfdf5', border: '#a7f3d0', badgeBg: '#d1fae5', badgeColor: '#047857', bar: '#10b981' },
};

export default function QuizCloReportSection({ quizId, onCloDataLoaded }) {
    const [loading, setLoading] = useState(true);
    const [data, setData] = useState(null);
    const [error, setError] = useState('');
    const [selectedRubricScope, setSelectedRubricScope] = useState('overall');

    const loadData = useCallback(async () => {
        setLoading(true);
        setError('');
        setSelectedRubricScope('overall');
        try {
            const res = await api.getQuizCloAttainment(quizId);
            const reportPayload = res.report || res.data || null;
            setData(reportPayload);
            onCloDataLoaded?.(reportPayload);
        } catch (err) {
            console.error('Lỗi tải báo cáo CLO bài thi:', err);
            setError(err.message || 'Không thể tải báo cáo chuẩn đầu ra của bài thi.');
        } finally {
            setLoading(false);
        }
    }, [quizId, onCloDataLoaded]);

    useEffect(() => {
        if (quizId) {
            loadData();
        }
    }, [quizId, loadData]);

    if (loading) {
        return (
            <div className="teacher-state" style={{ minHeight: '220px' }}>
                <Loader2 size={24} className="teacher-spin" />
                <span>Đang phân tích mức đạt chuẩn đầu ra (CLO) &amp; phổ Rubric...</span>
            </div>
        );
    }

    if (error) {
        return (
            <div className="teacher-state is-error" style={{ margin: '16px 0' }}>
                <AlertCircle size={20} />
                <span>{error}</span>
                <button type="button" className="clo-btn-compact-secondary" onClick={loadData} style={{ marginTop: '8px' }}>
                    <RefreshCw size={13} /> Thử lại
                </button>
            </div>
        );
    }

    if (!data?.quiz?.courseId) {
        return (
            <div className="teacher-state" style={{ minHeight: '220px', padding: '28px 20px', textAlign: 'center' }}>
                <GraduationCap size={36} style={{ color: '#94a3b8', margin: '0 auto 10px' }} />
                <h4 style={{ margin: '0 0 6px', color: '#1e293b', fontSize: '0.95rem' }}>
                    Bài thi chưa liên kết Học phần &amp; Chuẩn đầu ra (CLO)
                </h4>
                <p style={{ margin: '0 auto', maxWidth: '460px', color: '#64748b', fontSize: '0.82rem' }}>
                    Chỉnh sửa thông tin bài thi để gắn Học phần và câu hỏi theo CLO nhằm kích hoạt báo cáo đo lường chuẩn đầu ra tự động.
                </p>
            </div>
        );
    }

    const clos = (Array.isArray(data?.clos) ? data.clos : []).filter(
        (c) => Number(c.questionCount || 0) > 0
    );
    const rubricDistribution = Array.isArray(data?.rubricDistribution) ? data.rubricDistribution : [];
    const criteriaSummary = Array.isArray(data?.criteriaSummary) ? data.criteriaSummary : [];
    const sortedCriteriaSummary = [...criteriaSummary].sort((a, b) => {
        const aVal = a.averagePercent ?? 999;
        const bVal = b.averagePercent ?? 999;
        return aVal - bVal;
    });
    const hasMultiCriteriaRubric = criteriaSummary.length >= 2;
    const selectedCriterion = hasMultiCriteriaRubric && selectedRubricScope !== 'overall'
        ? criteriaSummary.find((c) => String(c.id || c.code) === String(selectedRubricScope)) || null
        : null;
    const activeRubricDistribution = selectedCriterion && Array.isArray(selectedCriterion.distribution) && selectedCriterion.distribution.length > 0
        ? selectedCriterion.distribution
        : rubricDistribution;
    const isCriterionView = Boolean(selectedCriterion);
    const examSetDistribution = Array.isArray(data?.examSetDistribution) ? data.examSetDistribution : [];
    const examSetEquivalence = data?.examSetEquivalence || null;
    const scoreStats = data?.scoreStats || null;
    const scoreHistogram = Array.isArray(data?.scoreHistogram) ? data.scoreHistogram : [];
    const hasScoreHistogramData = Number(data?.totalStudents || 0) > 0 && scoreHistogram.some((b) => Number(b.count || 0) > 0);
    const hasExamSetScores = examSetDistribution.length >= 2
        && examSetDistribution.some((item) => item.averageScore10 !== undefined && item.averageScore10 !== null);
    const warnings = Array.isArray(data?.warnings) ? data.warnings : [];
    const anomalies = Array.isArray(data?.anomalies) ? data.anomalies : [];

    return (
        <div className="clo-quiz-report-section">
            {/* Cảnh báo bất thường phân bố (UC94) & Lưu ý phương pháp luận */}
            {(anomalies.length > 0 || warnings.length > 0) && (
                <div className="clo-quiz-alerts-stack">
                    {anomalies.length > 0 && (
                        <div className="clo-quiz-alert-card clo-quiz-alert-card--anomaly" role="alert">
                            <div className="clo-quiz-alert-card__head">
                                <AlertTriangle size={15} aria-hidden="true" />
                                <strong>Phát hiện bất thường phân bố CLO</strong>
                            </div>
                            <ul>
                                {anomalies.map((msg, idx) => (
                                    <li key={`anom-${idx}`}>{msg}</li>
                                ))}
                            </ul>
                        </div>
                    )}
                    {warnings.length > 0 && (
                        <div className="clo-quiz-alert-card clo-quiz-alert-card--warning" role="status">
                            <div className="clo-quiz-alert-card__head">
                                <AlertCircle size={15} aria-hidden="true" />
                                <strong>Lưu ý phương pháp luận &amp; Chất lượng đo lường ({warnings.length})</strong>
                            </div>
                            <ul>
                                {warnings.map((msg, idx) => (
                                    <li key={`warn-${idx}`}>{msg}</li>
                                ))}
                            </ul>
                        </div>
                    )}
                </div>
            )}

            {/* Sleek Horizontal 4-Tier Exam Rubric Strip with Multi-Criteria Scope Switcher */}
            {activeRubricDistribution.length > 0 && (
                <div className="clo-rubric-strip-card">
                    <div className="clo-rubric-strip-card__head">
                        <div className="clo-rubric-strip-card__title">
                            <Award size={15} style={{ color: '#2563eb' }} />
                            <h4>
                                {isCriterionView
                                    ? `Phổ Rubric: ${selectedCriterion.code} — ${selectedCriterion.title}`
                                    : 'Phổ phân loại năng lực theo Thang Rubric Bài thi (4 mức)'}
                            </h4>
                            {isCriterionView && selectedCriterion.averagePercent != null && (
                                <span className="teacher-rubric-scope-avg">
                                    Đạt TB {Number(selectedCriterion.averagePercent).toFixed(1)}%
                                </span>
                            )}
                        </div>
                        <div className="clo-rubric-strip-card__right">
                            {hasMultiCriteriaRubric && (
                                <div className="teacher-rubric-scope-switch" role="tablist" aria-label="Chọn tiêu chí Rubric hiển thị">
                                    <button
                                        type="button"
                                        role="tab"
                                        aria-selected={!isCriterionView}
                                        className={!isCriterionView ? 'is-active' : ''}
                                        onClick={() => setSelectedRubricScope('overall')}
                                    >
                                        Tổng bài thi
                                    </button>
                                    {criteriaSummary.map((crit) => {
                                        const scopeKey = String(crit.id || crit.code);
                                        const isActive = String(selectedRubricScope) === scopeKey;
                                        return (
                                            <button
                                                key={`scope-${scopeKey}`}
                                                type="button"
                                                role="tab"
                                                aria-selected={isActive}
                                                className={isActive ? 'is-active' : ''}
                                                onClick={() => setSelectedRubricScope(scopeKey)}
                                                title={crit.title}
                                            >
                                                {crit.code}{crit.cloCode ? ` · ${crit.cloCode}` : ''} ({Number(crit.weight || 0).toFixed(0)}%)
                                            </button>
                                        );
                                    })}
                                </div>
                            )}
                            <div className="clo-rubric-stacked-bar" aria-label="Tỷ lệ phân bố 4 mức Rubric">
                                {activeRubricDistribution.map((lvl, idx) => {
                                    const toneKey = lvl.tone || ['danger', 'warning', 'info', 'success'][idx] || 'info';
                                    const tone = RUBRIC_TONE_STYLES[toneKey] || RUBRIC_TONE_STYLES.info;
                                    const rate = Number(lvl.rate_percent || 0);
                                    if (rate <= 0) return null;
                                    return (
                                        <span
                                            key={`stack-${lvl.level || idx}`}
                                            style={{ width: `${rate}%`, background: tone.bar }}
                                            title={`${lvl.label}: ${lvl.student_count} SV (${rate}%)`}
                                        />
                                    );
                                })}
                            </div>
                        </div>
                    </div>

                    <div className="clo-rubric-strip-grid">
                        {activeRubricDistribution.map((lvl, idx) => {
                            const toneKey = lvl.tone || ['danger', 'warning', 'info', 'success'][idx] || 'info';
                            const tone = RUBRIC_TONE_STYLES[toneKey] || RUBRIC_TONE_STYLES.info;
                            const minPct = Number(lvl.min_percent) || 0;
                            const maxPct = Number(lvl.max_percent) || 0;
                            const rangeLabel = isCriterionView
                                ? `${Math.round(minPct)}–${Math.round(maxPct)}%`
                                : `${(minPct / 10).toFixed(1)}–${(maxPct / 10).toFixed(1)}đ`;
                            const rate = Number(lvl.rate_percent || 0);
                            const count = Number(lvl.student_count || 0);

                            return (
                                <div
                                    key={lvl.level || idx}
                                    className="clo-rubric-tier-box"
                                    style={{
                                        background: tone.bg,
                                        borderColor: tone.border,
                                    }}
                                    title={lvl.description || ''}
                                >
                                    <div className="clo-rubric-tier-box__top">
                                        <span
                                            className="clo-rubric-tier-box__badge"
                                            style={{ background: tone.badgeBg, color: tone.badgeColor }}
                                        >
                                            {lvl.label || `Mức ${lvl.level}`}
                                        </span>
                                        <span className="clo-rubric-tier-box__range">{rangeLabel}</span>
                                    </div>

                                    <div className="clo-rubric-tier-box__stats">
                                        <strong>
                                            {count} <small>SV</small>
                                        </strong>
                                        <span style={{ color: tone.badgeColor }}>{rate}%</span>
                                    </div>

                                    <div className="clo-rubric-tier-box__track">
                                        <div
                                            style={{
                                                width: `${Math.min(100, Math.max(0, rate))}%`,
                                                background: tone.bar,
                                            }}
                                        />
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* Phổ điểm Đường cong Phân bố (AreaChart) & Thống kê mô tả (Mean, Median, SD, Q1-Q3, Min-Max) */}
            {hasScoreHistogramData && scoreStats && (
                <div className="clo-rubric-strip-card teacher-report-histogram-card" aria-label="Phổ điểm và thống kê mô tả bài thi">
                    <div className="clo-rubric-strip-card__head">
                        <div className="clo-rubric-strip-card__title">
                            <TrendingUp size={15} style={{ color: '#2563eb' }} />
                            <h4>Phổ điểm bài thi (10 khoảng · Hệ 10) &amp; Thống kê mô tả</h4>
                        </div>
                        <div className="teacher-descriptive-pills" aria-label="Chỉ số thống kê mô tả">
                            <span className="teacher-desc-pill">TB (Mean): <strong>{Number(scoreStats.mean10).toFixed(2)}</strong></span>
                            <span className="teacher-desc-pill">Trung vị: <strong>{Number(scoreStats.median10).toFixed(2)}</strong></span>
                            <span className="teacher-desc-pill">Độ lệch chuẩn (SD): <strong>{Number(scoreStats.sd10).toFixed(2)}</strong></span>
                            <span className="teacher-desc-pill">Q1–Q3: <strong>{Number(scoreStats.q1_10).toFixed(1)} – {Number(scoreStats.q3_10).toFixed(1)}đ</strong></span>
                            <span className="teacher-desc-pill">Min–Max: <strong>{Number(scoreStats.min10).toFixed(1)} – {Number(scoreStats.max10).toFixed(1)}đ</strong></span>
                        </div>
                    </div>

                    <div style={{ width: '100%', height: 195 }}>
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={scoreHistogram} margin={{ top: 20, right: 16, left: -16, bottom: 2 }}>
                                <defs>
                                    <linearGradient id="quizScoreDistFill" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#2563eb" stopOpacity={0.28} />
                                        <stop offset="95%" stopColor="#2563eb" stopOpacity={0.02} />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                                <XAxis dataKey="label" tick={{ fill: '#475569', fontSize: 11, fontWeight: 600 }} axisLine={false} tickLine={false} />
                                <YAxis allowDecimals={false} tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
                                <Tooltip
                                    cursor={{ stroke: '#93c5fd', strokeWidth: 1, strokeDasharray: '3 3' }}
                                    formatter={(val, _name, item) => [
                                        `${val} sinh viên (${item?.payload?.percent ?? 0}%)`,
                                        'Số lượng',
                                    ]}
                                    labelFormatter={(_lbl, payload) => `Khoảng điểm ${payload?.[0]?.payload?.rangeLabel || _lbl}`}
                                    contentStyle={{ borderRadius: 10, border: '1px solid #dbe3ee', boxShadow: '0 8px 20px rgba(15, 23, 42, 0.08)', fontSize: 12 }}
                                />
                                <Area
                                    type="monotone"
                                    dataKey="count"
                                    stroke="#2563eb"
                                    strokeWidth={2.5}
                                    fill="url(#quizScoreDistFill)"
                                    dot={{ r: 3.5, fill: '#ffffff', stroke: '#2563eb', strokeWidth: 2 }}
                                    activeDot={{ r: 5.5, fill: '#2563eb', stroke: '#ffffff', strokeWidth: 2 }}
                                >
                                    <LabelList
                                        dataKey="count"
                                        position="top"
                                        offset={8}
                                        fill="#1e3a8a"
                                        fontSize={11}
                                        fontWeight={700}
                                        formatter={(v) => (Number(v) > 0 ? v : '')}
                                    />
                                </Area>
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                </div>
            )}

            {/* Phân bổ mã đề thi thực tế (Gọn sạch: pill tóm tắt ngắn + biểu đồ đối sánh điểm TB) */}
            {examSetDistribution.length > 0 && (
                <div
                    className="clo-rubric-strip-card"
                    style={{ padding: '12px 14px', marginBottom: 12 }}
                    aria-label="Phân bổ mã đề thi"
                >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                            <Shuffle size={15} style={{ color: '#4f46e5' }} />
                            <h4 style={{ margin: 0, fontSize: '0.86rem', fontWeight: 700, color: '#0f172a' }}>
                                Phân bổ Mã đề thi thực tế ({examSetDistribution.length} mã đề)
                            </h4>
                            {examSetEquivalence?.hasDifficultyGap ? (
                                <span
                                    style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: 4,
                                        padding: '2px 8px',
                                        borderRadius: 999,
                                        fontSize: 11,
                                        fontWeight: 700,
                                        background: '#fffbeb',
                                        color: '#b45309',
                                        border: '1px solid #fde68a',
                                    }}
                                >
                                    <AlertTriangle size={11} />
                                    Lệch TB: {examSetEquivalence.maxScoreDiff10}đ (&gt; 1.0đ)
                                </span>
                            ) : hasExamSetScores && examSetEquivalence ? (
                                <span
                                    style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: 4,
                                        padding: '2px 8px',
                                        borderRadius: 999,
                                        fontSize: 11,
                                        fontWeight: 700,
                                        background: '#ecfdf5',
                                        color: '#047857',
                                        border: '1px solid #a7f3d0',
                                    }}
                                >
                                    <CheckCircle2 size={11} />
                                    Độ khó đồng đều (Lệch {examSetEquivalence.maxScoreDiff10}đ)
                                </span>
                            ) : null}
                        </div>

                        <div className="teacher-examset-compact-pills">
                            {examSetDistribution.map((setItem) => {
                                const code = setItem.setCode || setItem.code;
                                const count = setItem.count ?? setItem.studentCount ?? 0;
                                const rate = setItem.percent ?? setItem.ratePercent ?? 0;
                                return (
                                    <span
                                        key={code}
                                        className="teacher-examset-mini-pill"
                                        title={
                                            setItem.averageScore10 != null
                                                ? `${code}: ${count} SV (${rate}%) · Điểm TB ${Number(setItem.averageScore10).toFixed(2)}/10 · Đạt ${setItem.passRate ?? 0}%`
                                                : `${code}: ${count} SV (${rate}%)`
                                        }
                                    >
                                        <strong>{code}</strong>
                                        <span>{count} SV</span>
                                    </span>
                                );
                            })}
                        </div>
                    </div>

                    {hasExamSetScores && (
                        <div className="teacher-examset-chart-wrap" style={{ marginTop: 4 }}>
                            <div style={{ width: '100%', height: 155 }}>
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={examSetDistribution} margin={{ top: 18, right: 16, left: -18, bottom: 2 }}>
                                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                                        <XAxis dataKey="setCode" tick={{ fill: '#334155', fontSize: 11.5, fontWeight: 700 }} axisLine={false} tickLine={false} />
                                        <YAxis domain={[0, 10]} tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
                                        <Tooltip
                                            cursor={false}
                                            formatter={(val, _name, item) => [
                                                `${Number(val).toFixed(2)}/10 · SD ${Number(item?.payload?.sd10 || 0).toFixed(2)} · Đạt ${item?.payload?.passRate ?? 0}% (${item?.payload?.count ?? 0} SV)`,
                                                'Điểm trung bình',
                                            ]}
                                            labelFormatter={(lbl) => `Mã đề ${lbl}`}
                                            contentStyle={{ borderRadius: 10, border: '1px solid #dbe3ee', boxShadow: '0 8px 20px rgba(15, 23, 42, 0.08)', fontSize: 12 }}
                                        />
                                        {scoreStats && Number(scoreStats.mean10) > 0 && (
                                            <ReferenceLine
                                                y={Number(scoreStats.mean10)}
                                                stroke="#0f766e"
                                                strokeDasharray="4 4"
                                                label={{
                                                    value: `TB chung ${Number(scoreStats.mean10).toFixed(1)}đ`,
                                                    position: 'insideTopRight',
                                                    fill: '#0f766e',
                                                    fontSize: 10,
                                                    fontWeight: 700,
                                                }}
                                            />
                                        )}
                                        <Bar dataKey="averageScore10" fill="#4f46e5" radius={[6, 6, 0, 0]} maxBarSize={44}>
                                            <LabelList
                                                dataKey="averageScore10"
                                                position="top"
                                                fill="#312e81"
                                                fontSize={11}
                                                fontWeight={700}
                                                formatter={(v) => `${Number(v).toFixed(1)}đ`}
                                            />
                                        </Bar>
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* Phân tích Rubric theo từng Tiêu chí (Xếp từ thấp đến cao để thấy ngay lỗ hổng kiến thức) */}
            {sortedCriteriaSummary.length > 0 && (
                <div className="clo-rubric-strip-card" style={{ marginBottom: 12 }} aria-label="Phân tích Rubric theo từng tiêu chí">
                    <div className="clo-rubric-strip-card__head">
                        <div className="clo-rubric-strip-card__title">
                            <Layers size={15} style={{ color: '#4f46e5' }} />
                            <h4>Bản đồ Lỗ hổng &amp; Phân tích Rubric theo Tiêu chí ({sortedCriteriaSummary.length} tiêu chí · Chấm tự động theo CLO)</h4>
                        </div>
                        <span style={{ fontSize: 11.5, color: '#64748b' }}>
                            Sắp xếp từ mức đạt thấp nhất để ưu tiên củng cố kiến thức
                        </span>
                    </div>

                    <div className="clo-table-wrapper" style={{ overflowX: 'auto' }}>
                        <table className="clo-table" style={{ width: '100%', fontSize: '0.8rem', borderCollapse: 'collapse' }}>
                            <thead>
                                <tr style={{ background: '#f8fafc', color: '#475569', textAlign: 'left', borderBottom: '1px solid #e2e8f0' }}>
                                    <th style={{ padding: '8px 10px', width: 70 }}>Mã TC</th>
                                    <th style={{ padding: '8px 10px' }}>Tiêu chí đánh giá &amp; CLO</th>
                                    <th style={{ padding: '8px 10px', textAlign: 'center', width: 80 }}>Trọng số</th>
                                    <th style={{ padding: '8px 10px', textAlign: 'center', width: 100 }}>Đạt TB (%)</th>
                                    <th style={{ padding: '8px 10px', minWidth: 220 }}>Phân bố 4 mức (M1 / M2 / M3 / M4)</th>
                                </tr>
                            </thead>
                            <tbody>
                                {sortedCriteriaSummary.map((crit, critIdx) => {
                                    const dist = Array.isArray(crit.distribution) ? crit.distribution : [];
                                    const isWeakest = critIdx === 0 && sortedCriteriaSummary.length > 1 && crit.averagePercent != null && Number(crit.averagePercent) < 70;
                                    const critScopeKey = String(crit.id || crit.code);
                                    const isSelectedScope = hasMultiCriteriaRubric && String(selectedRubricScope) === critScopeKey;
                                    return (
                                        <tr
                                            key={crit.id || crit.code}
                                            onClick={() => hasMultiCriteriaRubric && setSelectedRubricScope(isSelectedScope ? 'overall' : critScopeKey)}
                                            style={{
                                                borderBottom: '1px solid #f1f5f9',
                                                background: isSelectedScope ? '#eff6ff' : (isWeakest ? '#fffbeb55' : undefined),
                                                cursor: hasMultiCriteriaRubric ? 'pointer' : undefined,
                                            }}
                                        >
                                            <td style={{ padding: '9px 10px', fontWeight: 800, color: '#4338ca' }}>{crit.code}</td>
                                            <td style={{ padding: '9px 10px' }}>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                                    <span style={{ fontWeight: 650, color: '#0f172a' }}>{crit.title}</span>
                                                    {isWeakest && (
                                                        <span style={{ fontSize: 10, fontWeight: 700, padding: '1px 6px', borderRadius: 999, background: '#fef3c7', color: '#b45309', border: '1px solid #fde68a' }}>
                                                            Cần củng cố nhất
                                                        </span>
                                                    )}
                                                </div>
                                                <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
                                                    {crit.cloCode ? `Gắn chuẩn đầu ra: ${crit.cloCode}` : 'Đánh giá tổng hợp toàn bài'}
                                                    {(crit.assessedCount ?? crit.evaluatedCount) != null
                                                        ? ` · ${crit.assessedCount ?? crit.evaluatedCount} bài được đánh giá`
                                                        : ''}
                                                </div>
                                            </td>
                                            <td style={{ padding: '9px 10px', textAlign: 'center', fontWeight: 700, color: '#1e40af' }}>
                                                {Number(crit.weight || 0).toFixed(0)}%
                                            </td>
                                            <td style={{ padding: '9px 10px', textAlign: 'center', fontWeight: 700, color: '#0f766e' }}>
                                                {crit.averagePercent != null ? `${Number(crit.averagePercent).toFixed(1)}%` : '—'}
                                            </td>
                                            <td style={{ padding: '9px 10px' }}>
                                                <div style={{ display: 'flex', height: 8, borderRadius: 999, overflow: 'hidden', background: '#e2e8f0', marginBottom: 5 }}>
                                                    {dist.map((lvl, idx) => {
                                                        const toneKey = lvl.tone || ['danger', 'warning', 'info', 'success'][idx] || 'info';
                                                        const tone = RUBRIC_TONE_STYLES[toneKey] || RUBRIC_TONE_STYLES.info;
                                                        const rate = Number(lvl.rate_percent || 0);
                                                        if (rate <= 0) return null;
                                                        return (
                                                            <span
                                                                key={`${crit.code}-bar-${lvl.level || idx}`}
                                                                style={{ width: `${rate}%`, background: tone.bar }}
                                                                title={`${lvl.label}: ${lvl.student_count} SV (${rate}%)`}
                                                            />
                                                        );
                                                    })}
                                                </div>
                                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, fontSize: 11 }}>
                                                    {dist.map((lvl, idx) => {
                                                        const toneKey = lvl.tone || ['danger', 'warning', 'info', 'success'][idx] || 'info';
                                                        const tone = RUBRIC_TONE_STYLES[toneKey] || RUBRIC_TONE_STYLES.info;
                                                        return (
                                                            <span
                                                                key={`${crit.code}-lbl-${lvl.level || idx}`}
                                                                style={{
                                                                    padding: '1px 6px',
                                                                    borderRadius: 5,
                                                                    background: tone.badgeBg,
                                                                    color: tone.badgeColor,
                                                                    fontWeight: 700,
                                                                }}
                                                                title={lvl.label}
                                                            >
                                                                M{lvl.level}: {lvl.student_count} SV
                                                            </span>
                                                        );
                                                    })}
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* Unified Split Board: Left Chart + Right CLO Table (chỉ hiển thị các CLO gắn với bài thi) */}
            {clos.length > 0 && (
            <div className="clo-quiz-split-board">
                <div className="clo-quiz-split-board__chart">
                    <div className="clo-quiz-split-board__head">
                        <h4>Biểu đồ Tỷ lệ đạt CLO (R vs τ)</h4>
                        <span>
                            {clos.length >= 3
                                ? `Vùng xanh: Tỷ lệ đạt thực tế (R%) • Viền đỏ đứt: Chỉ tiêu lớp τ (${data.target}%)`
                                : `Đường đỏ: Chỉ tiêu τ (${data.target}%) • Đường xanh: Ngưỡng θ (${data.threshold}%)`}
                        </span>
                    </div>

                    {clos.length >= 3 ? (
                        <>
                            <div style={{ width: '100%', height: 225 }}>
                                <ResponsiveContainer width="100%" height="100%">
                                    <RadarChart
                                        cx="50%"
                                        cy="50%"
                                        outerRadius="72%"
                                        data={clos.map((c) => ({
                                            code: c.code,
                                            passRate: Number(c.passRate || 0),
                                            target: Number(data.target || 70),
                                            passCount: c.passCount ?? 0,
                                            totalStudents: c.totalStudents ?? 0,
                                        }))}
                                    >
                                        <PolarGrid stroke="#e2e8f0" />
                                        <PolarAngleAxis dataKey="code" tick={{ fill: '#334155', fontSize: 11.5, fontWeight: 750 }} />
                                        <PolarRadiusAxis angle={30} domain={[0, 100]} tick={{ fill: '#94a3b8', fontSize: 9.5 }} stroke="#cbd5e1" />
                                        <Radar
                                            name={`Chỉ tiêu lớp (τ = ${data.target}%)`}
                                            dataKey="target"
                                            stroke="#ef4444"
                                            strokeDasharray="4 4"
                                            strokeWidth={1.6}
                                            fill="#ef4444"
                                            fillOpacity={0.05}
                                        />
                                        <Radar
                                            name="Tỷ lệ đạt thực tế (R)"
                                            dataKey="passRate"
                                            stroke="#2563eb"
                                            strokeWidth={2.2}
                                            fill="#3b82f6"
                                            fillOpacity={0.28}
                                            dot={{ r: 3.5, fill: '#2563eb', stroke: '#ffffff', strokeWidth: 1.5 }}
                                        />
                                        <Tooltip
                                            cursor={false}
                                            formatter={(val, name, item) => {
                                                if (item?.dataKey === 'passRate') {
                                                    return [`${val}% (${item?.payload?.passCount ?? 0}/${item?.payload?.totalStudents ?? 0} SV đạt)`, 'Tỷ lệ đạt (R)'];
                                                }
                                                return [`${val}%`, name];
                                            }}
                                            labelFormatter={(lbl) => `Chuẩn đầu ra ${lbl}`}
                                            contentStyle={{ borderRadius: 10, border: '1px solid #dbe3ee', boxShadow: '0 8px 20px rgba(15, 23, 42, 0.08)', fontSize: 12 }}
                                        />
                                    </RadarChart>
                                </ResponsiveContainer>
                            </div>
                            <div className="clo-radar-legend">
                                <span><i style={{ background: '#2563eb' }} /> Tỷ lệ đạt (R%)</span>
                                <span><i style={{ background: '#ef4444' }} /> Chỉ tiêu τ ({data.target}%)</span>
                            </div>
                        </>
                    ) : (
                        <div style={{ width: '100%', height: 215 }}>
                            <ResponsiveContainer>
                                <BarChart data={clos} margin={{ top: 16, right: 14, left: -16, bottom: 2 }}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                                    <XAxis dataKey="code" tick={{ fill: '#334155', fontSize: 11.5, fontWeight: 700 }} />
                                    <YAxis domain={[0, 100]} tick={{ fill: '#64748b', fontSize: 11 }} unit="%" />
                                    <Tooltip
                                        cursor={false}
                                        formatter={(val, _name, item) => [
                                            `${val}% (${item?.payload?.passCount ?? 0}/${item?.payload?.totalStudents ?? 0} SV đạt)`,
                                            'Tỷ lệ đạt (R)',
                                        ]}
                                        labelFormatter={(lbl) => `Chuẩn đầu ra ${lbl}`}
                                        contentStyle={{ borderRadius: '8px', fontSize: '0.8rem' }}
                                    />
                                    <ReferenceLine
                                        y={Number(data.target || 70)}
                                        stroke="#ef4444"
                                        strokeDasharray="4 4"
                                        label={{ value: `τ ${data.target}%`, fill: '#ef4444', position: 'top', fontSize: 10, fontWeight: 700 }}
                                    />
                                    <ReferenceLine
                                        y={Number(data.threshold || 50)}
                                        stroke="#3b82f6"
                                        strokeDasharray="3 3"
                                        label={{ value: `θ ${data.threshold}%`, fill: '#3b82f6', position: 'insideBottomRight', fontSize: 10 }}
                                    />
                                    <Bar dataKey="passRate" radius={[5, 5, 0, 0]} maxBarSize={42}>
                                        {clos.map((c, idx) => (
                                            <Cell key={`cell-${idx}`} fill={c.isMet ? '#10b981' : '#f59e0b'} />
                                        ))}
                                    </Bar>
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    )}
                </div>

                <div className="clo-quiz-split-board__table">
                    <div className="clo-quiz-split-board__head">
                        <h4>Bảng đo lường chi tiết từng CLO trong đề thi</h4>
                        <span>Đánh giá trực tiếp theo kết quả làm bài của {data.totalStudents} sinh viên</span>
                    </div>

                    <div className="clo-table-wrapper" style={{ overflowX: 'auto' }}>
                        <table className="clo-table" style={{ width: '100%', fontSize: '0.8rem', borderCollapse: 'collapse' }}>
                            <thead>
                                <tr style={{ background: '#f8fafc', color: '#475569', textAlign: 'left', borderBottom: '1px solid #e2e8f0' }}>
                                    <th style={{ padding: '9px 12px' }}>Mã CLO</th>
                                    <th style={{ padding: '9px 12px' }}>Mô tả chuẩn đầu ra</th>
                                    <th style={{ padding: '9px 10px', textAlign: 'center' }}>Số câu</th>
                                    <th style={{ padding: '9px 10px', textAlign: 'center' }}>Độ thành thạo TB</th>
                                    <th style={{ padding: '9px 10px', textAlign: 'center' }}>SV đạt (≥{data.threshold}%)</th>
                                    <th style={{ padding: '9px 12px', textAlign: 'center', minWidth: '130px' }}>Tỷ lệ đạt (R)</th>
                                    <th style={{ padding: '9px 12px', textAlign: 'center' }}>Kết luận</th>
                                </tr>
                            </thead>
                            <tbody>
                                {clos.map((c) => (
                                    <tr key={c.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                                        <td style={{ padding: '9px 12px', fontWeight: 800, color: '#4338ca', whiteSpace: 'nowrap' }}>{c.code}</td>
                                        <td style={{ padding: '9px 12px', maxWidth: '240px', color: '#334155' }}>{c.description}</td>
                                        <td style={{ padding: '9px 10px', textAlign: 'center', fontWeight: 600, whiteSpace: 'nowrap' }}>
                                            <span style={{ color: c.questionCount === 0 ? '#94a3b8' : '#1e293b' }}>{c.questionCount} câu</span>
                                        </td>
                                        <td style={{ padding: '9px 10px', textAlign: 'center', fontWeight: 700, color: '#1e293b' }}>{c.averageAttainment}%</td>
                                        <td style={{ padding: '9px 10px', textAlign: 'center', color: '#475569', whiteSpace: 'nowrap', fontWeight: 650 }}>
                                            {c.passCount}/{c.totalStudents}
                                        </td>
                                        <td style={{ padding: '9px 12px' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: 7, justifyContent: 'center' }}>
                                                <div style={{ width: 58, height: 6, borderRadius: 999, background: '#e2e8f0', overflow: 'hidden', flexShrink: 0 }}>
                                                    <div
                                                        style={{
                                                            width: `${Math.min(100, Math.max(0, Number(c.passRate || 0)))}%`,
                                                            height: '100%',
                                                            borderRadius: 999,
                                                            background: c.isMet ? '#10b981' : '#f59e0b',
                                                        }}
                                                    />
                                                </div>
                                                <strong style={{ color: c.isMet ? '#059669' : '#dc2626', minWidth: 36, textAlign: 'right' }}>
                                                    {c.passRate}%
                                                </strong>
                                            </div>
                                        </td>
                                        <td style={{ padding: '9px 12px', textAlign: 'center', whiteSpace: 'nowrap' }}>
                                            {c.questionCount === 0 ? (
                                                <span className="clo-status-badge" style={{ fontSize: '0.7rem', background: '#f1f5f9', color: '#64748b' }}>
                                                    Không gắn câu
                                                </span>
                                            ) : c.isMet ? (
                                                <span className="clo-status-badge is-active" style={{ fontSize: '0.7rem' }}>
                                                    <CheckCircle2 size={11} style={{ marginRight: 3, display: 'inline' }} /> Đạt chỉ tiêu
                                                </span>
                                            ) : (
                                                <span className="clo-status-badge" style={{ fontSize: '0.7rem', background: '#fee2e2', color: '#b91c1c' }}>
                                                    <AlertCircle size={11} style={{ marginRight: 3, display: 'inline' }} /> Chưa đạt
                                                </span>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
            )}

        </div>
    );
}
