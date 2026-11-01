import { useCallback, useEffect, useState } from 'react';
import {
    AlertCircle,
    AlertTriangle,
    Award,
    CheckCircle2,
    GraduationCap,
    Loader2,
    RefreshCw,
    Search,
    Target,
    Users,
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
import { formatScoreScale10 } from '../lib/scoreFormat';
import '@/features/teacher/course-outcomes/ui/CourseOutcomes.css';

export default function QuizCloReportSection({ quizId }) {
    const [loading, setLoading] = useState(true);
    const [data, setData] = useState(null);
    const [error, setError] = useState('');
    const [searchQuery, setSearchQuery] = useState('');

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

    const filteredStudents = students.filter((s) => {
        if (!searchQuery.trim()) return true;
        const q = searchQuery.trim().toLowerCase();
        return (s.studentName && s.studentName.toLowerCase().includes(q)) ||
               (s.studentCode && s.studentCode.toLowerCase().includes(q)) ||
               (s.studentEmail && s.studentEmail.toLowerCase().includes(q));
    });

    return (
        <div className="clo-quiz-report-section" style={{ padding: '4px 0' }}>
            {/* Header info */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
                <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span className="clo-code-pill">{data.quiz.courseCode}</span>
                        <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, color: '#1e293b' }}>
                            {data.quiz.courseName}
                        </h3>
                    </div>
                    <p style={{ margin: '3px 0 0', fontSize: '0.8rem', color: '#64748b' }}>
                        Thành phần: <strong>{data.quiz.componentName || 'Chưa phân thành phần'}</strong> (Trọng số đề cương: {data.quiz.componentWeight || 0}%)
                    </p>
                </div>

                <button type="button" className="clo-btn-compact-secondary" onClick={loadData}>
                    <RefreshCw size={13} /> Làm mới
                </button>
            </div>

            {/* Quick KPI stats */}
            <div className="clo-kpi-grid" style={{ marginBottom: '16px' }}>
                <div className="clo-kpi-card">
                    <div className="clo-kpi-card__icon" style={{ background: '#eff6ff', color: '#2563eb' }}>
                        <Users size={20} />
                    </div>
                    <div className="clo-kpi-card__info" style={{ display: 'flex', flexDirection: 'column', minWidth: 0, gap: '2px' }}>
                        <span className="clo-kpi-card__label" style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                            Sinh viên làm bài
                        </span>
                        <strong className="clo-kpi-card__value" style={{ display: 'block', fontSize: '22px', fontWeight: 800, color: '#0f172a', lineHeight: 1.2, margin: '2px 0' }}>
                            {data.totalStudents}
                        </strong>
                        <span className="clo-kpi-card__sub" style={{ display: 'block', fontSize: '11.5px', color: '#64748b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            Có lượt nộp bài hợp lệ
                        </span>
                    </div>
                </div>

                <div className="clo-kpi-card">
                    <div className="clo-kpi-card__icon" style={{ background: '#ecfdf5', color: '#059669' }}>
                        <Target size={20} />
                    </div>
                    <div className="clo-kpi-card__info" style={{ display: 'flex', flexDirection: 'column', minWidth: 0, gap: '2px' }}>
                        <span className="clo-kpi-card__label" style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                            CLO đạt chỉ tiêu đề thi
                        </span>
                        <strong className="clo-kpi-card__value" style={{ display: 'block', fontSize: '22px', fontWeight: 800, color: '#0f172a', lineHeight: 1.2, margin: '2px 0' }}>
                            {clos.filter((c) => c.isMet).length} / {clos.length}
                        </strong>
                        <span className="clo-kpi-card__sub" style={{ display: 'block', fontSize: '11.5px', color: '#64748b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            Chỉ tiêu τ: <strong style={{ color: '#334155' }}>{data.target}%</strong>
                        </span>
                    </div>
                </div>

                <div className="clo-kpi-card">
                    <div className="clo-kpi-card__icon" style={{ background: '#f5f3ff', color: '#7c3aed' }}>
                        <Award size={20} />
                    </div>
                    <div className="clo-kpi-card__info" style={{ display: 'flex', flexDirection: 'column', minWidth: 0, gap: '2px' }}>
                        <span className="clo-kpi-card__label" style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                            Ngưỡng đạt cá nhân
                        </span>
                        <strong className="clo-kpi-card__value" style={{ display: 'block', fontSize: '22px', fontWeight: 800, color: '#0f172a', lineHeight: 1.2, margin: '2px 0' }}>
                            {data.threshold}%
                        </strong>
                        <span className="clo-kpi-card__sub" style={{ display: 'block', fontSize: '11.5px', color: '#64748b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            Ngưỡng công nhận θ
                        </span>
                    </div>
                </div>
            </div>

            {/* Warnings */}
            {data?.warnings && data.warnings.length > 0 && (
                <div
                    className="clo-warnings-box"
                    style={{
                        margin: '0 0 14px',
                        padding: '8px 14px',
                        background: '#fffbeb',
                        border: '1px solid #fde68a',
                        borderRadius: '8px',
                        display: 'flex',
                        alignItems: data.warnings.length === 1 ? 'center' : 'flex-start',
                        gap: '9px',
                    }}
                >
                    <AlertTriangle size={15} style={{ color: '#d97706', flexShrink: 0, marginTop: data.warnings.length === 1 ? 0 : '2px' }} />
                    <div style={{ flex: 1, minWidth: 0, fontSize: '0.78rem', color: '#92400e', lineHeight: 1.4 }}>
                        <span style={{ fontWeight: 700, color: '#b45309', marginRight: '6px' }}>
                            Lưu ý sư phạm:
                        </span>
                        {data.warnings.length === 1 ? (
                            <span>{data.warnings[0]}</span>
                        ) : (
                            <span style={{ display: 'inline' }}>
                                {data.warnings.join(' • ')}
                            </span>
                        )}
                    </div>
                </div>
            )}

            {/* Bar Chart: Tỷ lệ đạt từng CLO của bài thi */}
            <div className="clo-chart-card" style={{ marginBottom: '18px' }}>
                <div className="clo-chart-card__head">
                    <h4 style={{ margin: 0, fontSize: '0.9rem', fontWeight: 700, color: '#1e293b' }}>
                        Tỷ lệ sinh viên đạt Chuẩn đầu ra trong bài thi này
                    </h4>
                </div>

                <div style={{ width: '100%', height: 240 }}>
                    <ResponsiveContainer>
                        <BarChart data={clos} margin={{ top: 20, right: 20, left: -10, bottom: 5 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                            <XAxis dataKey="code" tick={{ fill: '#475569', fontSize: 11, fontWeight: 600 }} />
                            <YAxis domain={[0, 100]} tick={{ fill: '#64748b', fontSize: 11 }} unit="%" />
                            <Tooltip
                                cursor={false}
                                formatter={(val) => [`${val}%`, 'Tỷ lệ đạt']}
                                labelFormatter={(lbl) => `Chuẩn đầu ra ${lbl}`}
                                contentStyle={{ borderRadius: '8px', fontSize: '0.8rem' }}
                            />
                            <ReferenceLine
                                y={Number(data.target || 70)}
                                stroke="#ef4444"
                                strokeDasharray="4 4"
                                label={{ value: `Chỉ tiêu τ (${data.target}%)`, fill: '#ef4444', position: 'top', fontSize: 10, fontWeight: 700 }}
                            />
                            <ReferenceLine
                                y={Number(data.threshold || 50)}
                                stroke="#3b82f6"
                                strokeDasharray="3 3"
                                label={{ value: `Ngưỡng θ (${data.threshold}%)`, fill: '#3b82f6', position: 'insideBottomRight', fontSize: 10 }}
                            />
                            <Bar dataKey="passRate" radius={[4, 4, 0, 0]} maxBarSize={44}>
                                {clos.map((c, idx) => (
                                    <Cell key={`cell-${idx}`} fill={c.isMet ? '#10b981' : '#f59e0b'} />
                                ))}
                            </Bar>
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            </div>

            {/* Table of CLO Summary in Quiz */}
            <div className="clo-card" style={{ marginBottom: '18px' }}>
                <div className="clo-card-header" style={{ padding: '10px 14px', background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                    <h4 style={{ margin: 0, fontSize: '0.88rem', fontWeight: 700, color: '#1e293b' }}>
                        Chi tiết đo lường các CLO trong bài thi
                    </h4>
                </div>

                <div className="clo-table-wrapper" style={{ overflowX: 'auto' }}>
                    <table className="clo-table" style={{ width: '100%', fontSize: '0.8rem', borderCollapse: 'collapse' }}>
                        <thead>
                            <tr style={{ background: '#f1f5f9', color: '#475569', textAlign: 'left', borderBottom: '1px solid #cbd5e1' }}>
                                <th style={{ padding: '8px 12px' }}>Mã CLO</th>
                                <th style={{ padding: '8px 12px' }}>Mô tả</th>
                                <th style={{ padding: '8px 12px', textAlign: 'center' }}>Số câu</th>
                                <th style={{ padding: '8px 12px', textAlign: 'center' }}>Điểm TB (A)</th>
                                <th style={{ padding: '8px 12px', textAlign: 'center' }}>Sinh viên đạt</th>
                                <th style={{ padding: '8px 12px', textAlign: 'center' }}>Tỷ lệ đạt (R)</th>
                                <th style={{ padding: '8px 12px', textAlign: 'center' }}>Đánh giá</th>
                            </tr>
                        </thead>
                        <tbody>
                            {clos.map((c) => (
                                <tr key={c.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                                    <td style={{ padding: '8px 12px', fontWeight: 700, color: '#4338ca' }}>{c.code}</td>
                                    <td style={{ padding: '8px 12px', maxWidth: '300px', color: '#334155' }}>{c.description}</td>
                                    <td style={{ padding: '8px 12px', textAlign: 'center', fontWeight: 600 }}>{c.questionCount} câu</td>
                                    <td style={{ padding: '8px 12px', textAlign: 'center', fontWeight: 700, color: '#1e293b' }}>{c.averageAttainment}%</td>
                                    <td style={{ padding: '8px 12px', textAlign: 'center', color: '#475569' }}>{c.passCount} / {c.totalStudents}</td>
                                    <td style={{ padding: '8px 12px', textAlign: 'center', fontWeight: 700, color: c.isMet ? '#059669' : '#dc2626' }}>{c.passRate}%</td>
                                    <td style={{ padding: '8px 12px', textAlign: 'center' }}>
                                        {c.isMet ? (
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
        </div>
    );
}
