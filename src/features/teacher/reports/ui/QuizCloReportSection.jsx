import { useCallback, useEffect, useState } from 'react';
import {
    AlertCircle,
    AlertTriangle,
    Calculator,
    CheckCircle2,
    GraduationCap,
    Loader2,
    RefreshCw,
    Search,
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
import { formatScoreScale10 } from '../lib/scoreFormat';
import '@/features/teacher/course-outcomes/ui/CourseOutcomes.css';

export default function QuizCloReportSection({ quizId }) {
    const [loading, setLoading] = useState(true);
    const [data, setData] = useState(null);
    const [error, setError] = useState('');
    const [searchQuery, setSearchQuery] = useState('');
    const [showMethodologyModal, setShowMethodologyModal] = useState(false);

    const loadData = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const res = await api.getQuizCloAttainment(quizId);
            setData(res.report || res.data || null);
        } catch (err) {
            console.error('Lỗi tải báo cáo CLO bài thi:', err);
            setError(err.message || 'Không thể tải báo cáo chuẩn đầu ra của bài thi.');
        } finally {
            setLoading(false);
        }
    }, [quizId]);

    useEffect(() => {
        if (quizId) {
            loadData();
        }
    }, [quizId, loadData]);

    if (loading) {
        return (
            <div className="teacher-state" style={{ minHeight: '260px' }}>
                <Loader2 size={26} className="teacher-spin" />
                <span>Đang phân tích mức đạt chuẩn đầu ra (CLO) của bài thi...</span>
            </div>
        );
    }

    if (error) {
        return (
            <div className="teacher-state is-error" style={{ margin: '20px' }}>
                <AlertCircle size={22} />
                <span>{error}</span>
                <button type="button" className="clo-btn-compact-secondary" onClick={loadData} style={{ marginTop: '8px' }}>
                    <RefreshCw size={13} /> Thử lại
                </button>
            </div>
        );
    }

    if (!data?.quiz?.courseId) {
        return (
            <div className="teacher-state" style={{ minHeight: '280px', padding: '40px 20px', textAlign: 'center' }}>
                <GraduationCap size={40} style={{ color: '#94a3b8', margin: '0 auto 12px' }} />
                <h4 style={{ margin: '0 0 6px', color: '#1e293b', fontSize: '1rem' }}>
                    Bài thi chưa liên kết Học phần & Chuẩn đầu ra (CLO)
                </h4>
                <p style={{ margin: '0 auto 16px', maxWidth: '480px', color: '#64748b', fontSize: '0.85rem' }}>
                    Bài thi này được tạo độc lập hoặc chưa được gắn vào Đề cương học phần. Bạn có thể chỉnh sửa thông tin bài thi (Bước 0) để liên kết với học phần và đo lường CLO.
                </p>
            </div>
        );
    }

    const clos = data?.clos || [];
    const students = data?.studentResults || [];
    const metClosCount = clos.filter((c) => c.isMet).length;
    const lowQuestionClos = clos.filter((c) => Number(c.questionCount || 0) < 3);
    const unmetClos = clos.filter((c) => !c.isMet);

    const filteredStudents = students.filter((s) => {
        if (!searchQuery.trim()) return true;
        const q = searchQuery.trim().toLowerCase();
        return (s.studentName && s.studentName.toLowerCase().includes(q)) ||
               (s.studentCode && s.studentCode.toLowerCase().includes(q)) ||
               (s.studentEmail && s.studentEmail.toLowerCase().includes(q));
    });

    return (
        <div className="clo-quiz-report-section">
            {/* Unified Top Ribbon: Context + Inline Metrics (No Card Overuse) */}
            <div className="clo-quiz-ribbon">
                <div className="clo-quiz-ribbon__context">
                    <span className="clo-code-pill">{data.quiz.courseCode}</span>
                    <div className="clo-quiz-ribbon__titles">
                        <strong>{data.quiz.componentName || 'Bài kiểm tra học phần'}</strong>
                        <span>
                            Trọng số đề cương: <b>{data.quiz.componentWeight || 0}%</b> • {data.quiz.courseName}
                        </span>
                    </div>
                </div>

                <div className="clo-quiz-ribbon__metrics">
                    <div className="clo-quiz-ribbon__stat">
                        <span>Sinh viên nộp bài</span>
                        <strong>{data.totalStudents} <small>SV</small></strong>
                    </div>
                    <div className="clo-quiz-ribbon__stat">
                        <span>CLO đạt chỉ tiêu (τ ≥ {data.target}%)</span>
                        <strong className={metClosCount === clos.length && clos.length > 0 ? 'is-emerald' : 'is-amber'}>
                            {metClosCount}/{clos.length}
                        </strong>
                    </div>
                    <div className="clo-quiz-ribbon__stat">
                        <span>Ngưỡng đạt cá nhân (θ)</span>
                        <strong className="is-indigo">≥ {data.threshold}%</strong>
                    </div>
                    <button
                        type="button"
                        className="clo-btn-compact-secondary clo-btn-methodology"
                        onClick={() => setShowMethodologyModal(true)}
                    >
                        <Calculator size={13} /> Công thức OBE
                    </button>
                    <button type="button" className="clo-btn-compact-secondary" onClick={loadData}>
                        <RefreshCw size={13} /> Làm mới
                    </button>
                </div>
            </div>

            {/* Compact Pedagogical Diagnostics Strip */}
            {(data.totalStudents < 30 || lowQuestionClos.length > 0 || unmetClos.length > 0) && (
                <div className="clo-quiz-diagnostics">
                    <span className="clo-quiz-diagnostics__label">
                        <AlertTriangle size={13} /> Chẩn đoán học thuật:
                    </span>
                    <div className="clo-quiz-diagnostics__tags">
                        {data.totalStudents < 30 && (
                            <span className="clo-diag-tag is-amber">
                                Cỡ mẫu {data.totalStudents}/30 SV (Tham khảo nội bộ)
                            </span>
                        )}
                        {lowQuestionClos.length > 0 && (
                            <span className="clo-diag-tag is-slate" title="Khuyến nghị tối thiểu 3 câu hỏi cho mỗi CLO để đảm bảo độ tin cậy">
                                Độ phủ &lt; 3 câu: <strong>{lowQuestionClos.map((c) => `${c.code} (${c.questionCount} câu)`).join(', ')}</strong>
                            </span>
                        )}
                        {unmetClos.length > 0 && (
                            <span className="clo-diag-tag is-rose">
                                Chưa đạt τ ({data.target}%): <strong>{unmetClos.map((c) => `${c.code} (${c.passRate}%)`).join(', ')}</strong>
                            </span>
                        )}
                    </div>
                </div>
            )}

            {/* Unified Split Board: Left Chart + Right CLO Table */}
            <div className="clo-quiz-split-board">
                <div className="clo-quiz-split-board__chart">
                    <div className="clo-quiz-split-board__head">
                        <h4>Phổ tỷ lệ đạt Chuẩn đầu ra (R vs τ)</h4>
                        <span>Đường đỏ: Chỉ tiêu lớp τ ({data.target}%) • Đường xanh: Ngưỡng cá nhân θ ({data.threshold}%)</span>
                    </div>

                    <div style={{ width: '100%', height: 220 }}>
                        <ResponsiveContainer>
                            <BarChart data={clos} margin={{ top: 18, right: 14, left: -16, bottom: 2 }}>
                                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                                <XAxis dataKey="code" tick={{ fill: '#334155', fontSize: 11.5, fontWeight: 700 }} />
                                <YAxis domain={[0, 100]} tick={{ fill: '#64748b', fontSize: 11 }} unit="%" />
                                <Tooltip
                                    cursor={false}
                                    formatter={(val) => [`${val}%`, 'Tỷ lệ đạt (R)']}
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
                        <h4>Chi tiết đo lường các CLO trong đề thi</h4>
                        <span>Đánh giá mức đạt theo tỷ lệ sinh viên vượt ngưỡng θ ≥ {data.threshold}%</span>
                    </div>

                    <div className="clo-table-wrapper" style={{ overflowX: 'auto' }}>
                        <table className="clo-table" style={{ width: '100%', fontSize: '0.8rem', borderCollapse: 'collapse' }}>
                            <thead>
                                <tr style={{ background: '#f8fafc', color: '#475569', textAlign: 'left', borderBottom: '1px solid #e2e8f0' }}>
                                    <th style={{ padding: '9px 12px' }}>Mã CLO</th>
                                    <th style={{ padding: '9px 12px' }}>Mô tả</th>
                                    <th style={{ padding: '9px 10px', textAlign: 'center' }}>Số câu</th>
                                    <th style={{ padding: '9px 10px', textAlign: 'center' }}>Điểm TB</th>
                                    <th style={{ padding: '9px 10px', textAlign: 'center' }}>SV đạt</th>
                                    <th style={{ padding: '9px 12px', textAlign: 'center' }}>Tỷ lệ đạt (R)</th>
                                    <th style={{ padding: '9px 12px', textAlign: 'center' }}>Kết luận</th>
                                </tr>
                            </thead>
                            <tbody>
                                {clos.map((c) => (
                                    <tr key={c.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                                        <td style={{ padding: '9px 12px', fontWeight: 700, color: '#4338ca', whiteSpace: 'nowrap' }}>{c.code}</td>
                                        <td style={{ padding: '9px 12px', maxWidth: '240px', color: '#334155' }}>{c.description}</td>
                                        <td style={{ padding: '9px 10px', textAlign: 'center', fontWeight: 600, whiteSpace: 'nowrap' }}>
                                            <span style={{ color: c.questionCount === 0 ? '#94a3b8' : '#1e293b' }}>{c.questionCount} câu</span>
                                        </td>
                                        <td style={{ padding: '9px 10px', textAlign: 'center', fontWeight: 700, color: '#1e293b' }}>{c.averageAttainment}%</td>
                                        <td style={{ padding: '9px 10px', textAlign: 'center', color: '#475569', whiteSpace: 'nowrap' }}>{c.passCount}/{c.totalStudents}</td>
                                        <td style={{ padding: '9px 12px', textAlign: 'center', fontWeight: 700, color: c.isMet ? '#059669' : '#dc2626' }}>{c.passRate}%</td>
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

            {/* Students table */}
            <div className="clo-card">
                <div className="clo-card-header" style={{ padding: '10px 14px', background: '#f8fafc', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                    <h4 style={{ margin: 0, fontSize: '0.88rem', fontWeight: 700, color: '#1e293b' }}>
                        Điểm đạt CLO của từng sinh viên trong bài thi
                    </h4>

                    <div style={{ position: 'relative' }}>
                        <Search size={13} style={{ position: 'absolute', left: '8px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                        <input
                            type="text"
                            placeholder="Tìm sinh viên, MSSV..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            style={{ padding: '4px 8px 4px 26px', fontSize: '0.75rem', borderRadius: '5px', border: '1px solid #cbd5e1' }}
                        />
                    </div>
                </div>

                <div className="clo-table-wrapper" style={{ overflowX: 'auto' }}>
                    <table className="clo-table" style={{ width: '100%', fontSize: '0.78rem', borderCollapse: 'collapse' }}>
                        <thead>
                            <tr style={{ background: '#f1f5f9', color: '#475569', textAlign: 'left', borderBottom: '1px solid #cbd5e1' }}>
                                <th style={{ padding: '8px 12px' }}>Sinh viên</th>
                                <th style={{ padding: '8px 12px', textAlign: 'center' }}>Điểm bài thi (Hệ 10)</th>
                                {clos.map((c) => (
                                    <th key={c.id} style={{ padding: '8px 12px', textAlign: 'center' }}>{c.code}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {filteredStudents.length === 0 ? (
                                <tr>
                                    <td colSpan={2 + clos.length} style={{ textAlign: 'center', padding: '24px', color: '#94a3b8' }}>
                                        Chưa có dữ liệu sinh viên.
                                    </td>
                                </tr>
                            ) : (
                                filteredStudents.map((s) => (
                                    <tr key={s.userId} style={{ borderBottom: '1px solid #f1f5f9' }}>
                                        <td style={{ padding: '8px 12px' }}>
                                            <strong style={{ color: '#1e293b', display: 'block' }}>{s.studentName}</strong>
                                            <small style={{ color: '#64748b' }}>
                                                {s.studentCode ? `MSSV: ${s.studentCode} • ` : ''}
                                                {s.studentEmail}
                                            </small>
                                        </td>
                                        <td style={{ padding: '8px 12px', textAlign: 'center', fontWeight: 700, color: '#4338ca' }}>
                                            {formatScoreScale10(s.quizPercentage, { decimals: 2 })} ({s.quizScore}đ)
                                        </td>
                                        {clos.map((c) => {
                                            const sc = s.clos ? s.clos[c.code] : null;
                                            if (!sc || sc.unassessed) {
                                                return <td key={c.id} style={{ padding: '8px 12px', textAlign: 'center', color: '#cbd5e1' }}>—</td>;
                                            }
                                            return (
                                                <td key={c.id} style={{ padding: '8px 12px', textAlign: 'center' }}>
                                                    <span
                                                        style={{
                                                            display: 'inline-block',
                                                            padding: '2px 6px',
                                                            borderRadius: '10px',
                                                            fontWeight: 700,
                                                            fontSize: '0.72rem',
                                                            background: sc.isPassed ? '#dcfce7' : '#fee2e2',
                                                            color: sc.isPassed ? '#15803d' : '#b91c1c',
                                                        }}
                                                    >
                                                        {sc.percent}% ({sc.earned}/{sc.max}đ)
                                                    </span>
                                                </td>
                                            );
                                        })}
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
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
