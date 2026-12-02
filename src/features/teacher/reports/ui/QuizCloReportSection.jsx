import { useCallback, useEffect, useState } from 'react';
import {
    AlertCircle,
    AlertTriangle,
    Award,
    Calculator,
    CheckCircle2,
    GraduationCap,
    Loader2,
    RefreshCw,
    Target,
} from 'lucide-react';
import {
    Bar,
    BarChart,
    CartesianGrid,
    Cell,
    ReferenceLine,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from 'recharts';
import * as api from '@/features/teacher/api';
import ObeMethodologyModal from '@/features/teacher/course-outcomes/ui/ObeMethodologyModal';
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
    const [showMethodologyModal, setShowMethodologyModal] = useState(false);

    const loadData = useCallback(async () => {
        setLoading(true);
        setError('');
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

    const clos = data?.clos || [];
    const rubricDistribution = Array.isArray(data?.rubricDistribution) ? data.rubricDistribution : [];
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

            {/* Sleek Horizontal 4-Tier Exam Rubric Strip with Stacked Proportion Bar */}
            {rubricDistribution.length > 0 && (
                <div className="clo-rubric-strip-card">
                    <div className="clo-rubric-strip-card__head">
                        <div className="clo-rubric-strip-card__title">
                            <Award size={15} style={{ color: '#2563eb' }} />
                            <h4>Phổ phân loại năng lực theo Thang Rubric Bài thi (4 mức)</h4>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <div className="clo-rubric-stacked-bar" aria-label="Tỷ lệ phân bố 4 mức Rubric">
                                {rubricDistribution.map((lvl, idx) => {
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
                            <button
                                type="button"
                                className="clo-btn-compact-secondary clo-btn-methodology"
                                onClick={() => setShowMethodologyModal(true)}
                            >
                                <Calculator size={13} /> Công thức OBE
                            </button>
                        </div>
                    </div>

                    <div className="clo-rubric-strip-grid">
                        {rubricDistribution.map((lvl, idx) => {
                            const toneKey = lvl.tone || ['danger', 'warning', 'info', 'success'][idx] || 'info';
                            const tone = RUBRIC_TONE_STYLES[toneKey] || RUBRIC_TONE_STYLES.info;
                            const min10 = ((Number(lvl.min_percent) || 0) / 10).toFixed(1);
                            const max10 = ((Number(lvl.max_percent) || 0) / 10).toFixed(1);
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
                                        <span className="clo-rubric-tier-box__range">{min10}–{max10}đ</span>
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

            {/* Unified Split Board: Left Chart + Right CLO Table */}
            <div className="clo-quiz-split-board">
                <div className="clo-quiz-split-board__chart">
                    <div className="clo-quiz-split-board__head">
                        <h4>Biểu đồ Tỷ lệ đạt CLO (R vs τ)</h4>
                        <span>Đường đỏ: Chỉ tiêu τ ({data.target}%) • Đường xanh: Ngưỡng θ ({data.threshold}%)</span>
                    </div>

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

            <ObeMethodologyModal
                open={showMethodologyModal}
                onClose={() => setShowMethodologyModal(false)}
                course={{
                    code: data.quiz.courseCode,
                    name: data.quiz.courseName,
                    student_threshold: data.threshold,
                    class_target: data.target,
                }}
            />
        </div>
    );
}
