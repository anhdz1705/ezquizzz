import { useCallback, useEffect, useMemo, useState } from 'react';
import {
    AlertCircle,
    AlertTriangle,
    ArrowDownRight,
    ArrowUpRight,
    Award,
    BarChart3,
    CheckCircle2,
    Download,
    FileSpreadsheet,
    Grid,
    HelpCircle,
    Info,
    Layers,
    Loader2,
    RefreshCw,
    Search,
    Sliders,
    Target,
    UserCheck,
    UserX,
    Users,
    X,
} from 'lucide-react';
import {
    Bar,
    BarChart,
    CartesianGrid,
    Cell,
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
import { toast } from 'react-toastify';
import * as api from '@/features/teacher/api';
import './CourseOutcomes.css';

export default function CourseAttainmentTab({ course, courseId }) {
    const [loading, setLoading] = useState(true);
    const [data, setData] = useState(null);
    const [error, setError] = useState('');
    const [searchQuery, setSearchQuery] = useState('');
    const [studentFilter, setStudentFilter] = useState('all'); // 'all', 'passed_all', 'failed_any'
    const [selectedStudentCloDetail, setSelectedStudentCloDetail] = useState(null);
    const [exporting, setExporting] = useState(false);
    const [mobileStudentView, setMobileStudentView] = useState('cards'); // 'cards' | 'table'

    const loadAttainmentData = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const res = await api.getCourseAttainment(courseId);
            setData(res.attainment || res.data || null);
        } catch (err) {
            console.error('Lỗi tải dữ liệu đo lường CLO:', err);
            setError(err.message || 'Không thể tải báo cáo mức đạt chuẩn đầu ra.');
        } finally {
            setLoading(false);
        }
    }, [courseId]);

    useEffect(() => {
        if (courseId) {
            loadAttainmentData();
        }
    }, [courseId, loadAttainmentData]);

    // Lọc danh sách sinh viên
    const filteredStudents = useMemo(() => {
        if (!data || !data.students) return [];
        let list = data.students;

        if (searchQuery.trim()) {
            const query = searchQuery.trim().toLowerCase();
            list = list.filter((s) =>
                (s.name && s.name.toLowerCase().includes(query)) ||
                (s.email && s.email.toLowerCase().includes(query))
            );
        }

        if (studentFilter === 'passed_all') {
            list = list.filter((s) => {
                const clos = Object.values(s.clos || {});
                return clos.length > 0 && clos.every((c) => !c.assessed || c.isPassed);
            });
        } else if (studentFilter === 'failed_any') {
            list = list.filter((s) => {
                const clos = Object.values(s.clos || {});
                return clos.some((c) => c.assessed && !c.isPassed);
            });
        }

        return list;
    }, [data, searchQuery, studentFilter]);

    // Thống kê tóm tắt
    const summaryMetrics = useMemo(() => {
        if (!data) return { totalClos: 0, metClos: 0, avgScore: 0, totalStudents: 0 };
        const clos = data.clos || [];
        const metClos = clos.filter((c) => c.isMet).length;
        const totalScore = clos.reduce((acc, c) => acc + (c.averageAttainment || 0), 0);
        const avgScore = clos.length > 0 ? Math.round((totalScore / clos.length) * 10) / 10 : 0;

        return {
            totalClos: clos.length,
            metClos,
            avgScore,
            totalStudents: data.totalStudents || 0,
        };
    }, [data]);

    // Xuất báo cáo kiểm định chất lượng AUN-QA (.xlsx)
    const handleExport = async () => {
        setExporting(true);
        try {
            await api.downloadCourseAttainmentExcel(courseId, course.code);
            toast.success('Xuất Báo cáo Kiểm định chất lượng (.XLSX) thành công!');
        } catch (err) {
            console.error('Lỗi xuất báo cáo Excel, chuyển sang tạo CSV dự phòng:', err);
            try {
                const res = await api.exportCourseAttainment(courseId);
                const exp = res.exportData || res.data || null;
                if (!exp) throw new Error('Dữ liệu xuất báo cáo rỗng.');

                let csvContent = '\uFEFF';
                csvContent += `BÁO CÁO ĐÁNH GIÁ MỨC ĐỘ ĐẠT CHUẨN ĐẦU RA (CLO ATTAINMENT REPORT)\n`;
                csvContent += `Học phần:,"${exp.metadata.courseCode} - ${exp.metadata.courseName}"\n`;
                csvContent += `Số tín chỉ:,${exp.metadata.credits}\n`;
                csvContent += `Ngưỡng đạt cá nhân (theta):,${exp.metadata.studentThreshold}\n`;
                csvContent += `Chỉ tiêu lớp (tau):,${exp.metadata.classTarget}\n`;
                csvContent += `Tổng sinh viên tham gia đánh giá:,${exp.metadata.totalStudents}\n`;
                csvContent += `Ngày trích xuất:,${new Date().toLocaleDateString('vi-VN')}\n\n`;

                csvContent += `--- BẢNG 1: TỔNG HỢP MỨC ĐẠT CLO CẤP LỚP ---\n`;
                csvContent += `Mã CLO,Mô tả chuẩn đầu ra,Miền nhận thức,Bậc Bloom,Chỉ tiêu lớp (tau),Tỷ lệ đạt lớp (R),Điểm trung bình (A),Kết luận kiểm định\n`;
                (exp.cloSummaryTable || []).forEach((c) => {
                    csvContent += `"${c.code}","${(c.description || '').replace(/"/g, '""')}","${c.domain || ''}","${c.bloomLevel || ''}","${c.target}","${c.passRate}","${c.averageScore}","${c.status}"\n`;
                });

                csvContent += `\n--- BẢNG 2: MA TRẬN MỨC ĐẠT TỪNG SINH VIÊN ---\n`;
                const clos = data?.clos || [];
                csvContent += `STT,Họ và tên,Email,Điểm TB toàn môn,${clos.map((c) => `"${c.code} (%)"`).join(',')}\n`;

                (exp.studentsMatrixTable || []).forEach((s) => {
                    const cloVals = clos.map((c) => `"${s[c.code] || 'N/A'}"`).join(',');
                    csvContent += `${s.stt},"${s.name}","${s.email}","${s.averageAttainment}",${cloVals}\n`;
                });

                const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
                const url = URL.createObjectURL(blob);
                const link = document.createElement('a');
                link.setAttribute('href', url);
                link.setAttribute('download', `CLO_Attainment_${course.code}_${new Date().toISOString().slice(0, 10)}.csv`);
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
                URL.revokeObjectURL(url);
                toast.success('Xuất file báo cáo thành công!');
            } catch (fallbackErr) {
                toast.error(fallbackErr.message || 'Không thể xuất file báo cáo.');
            }
        } finally {
            setExporting(false);
        }
    };

    if (loading) {
        return (
            <div className="portal-empty-state clo-empty-state" style={{ minHeight: '340px' }}>
                <Loader2 size={32} className="teacher-spin clo-empty-icon" />
                <h4>Đang tính toán mức độ đạt chuẩn đầu ra...</h4>
                <p>Hệ thống đang tổng hợp dữ liệu bài thi, snapshot và trọng số hiệu dụng theo chuẩn OBE.</p>
            </div>
        );
    }

    if (error) {
        return (
            <div className="clo-alert clo-alert--danger" style={{ margin: '16px 0' }}>
                <AlertCircle size={18} />
                <div>
                    <strong>Lỗi tải dữ liệu:</strong> {error}
                    <div style={{ marginTop: '8px' }}>
                        <button type="button" className="clo-btn-compact-secondary" onClick={loadAttainmentData}>
                            <RefreshCw size={13} /> Thử lại
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    const clos = data?.clos || [];
    const students = data?.students || [];

    return (
        <div className="clo-attainment-container">
            {/* Top Toolbar & Summary Highlights */}
            <div className="clo-attainment-toolbar">
                <div>
                    <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, color: '#1e293b' }}>
                        Đo lường Mức đạt Chuẩn đầu ra (CLO Attainment Engine)
                    </h3>
                    <p style={{ margin: '3px 0 0', fontSize: '0.8rem', color: '#64748b' }}>
                        Theo chuẩn đánh giá năng lực Outcome-Based Education (OBE) & Tiêu chuẩn kiểm định AUN-QA/MOET.
                    </p>
                </div>

                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <button
                        type="button"
                        className="clo-btn-compact-secondary"
                        onClick={loadAttainmentData}
                        title="Tải lại số liệu"
                    >
                        <RefreshCw size={13} />
                        Làm mới
                    </button>

                    <button
                        type="button"
                        className="clo-btn-compact-primary"
                        onClick={handleExport}
                        disabled={exporting || students.length === 0}
                        style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
                    >
                        {exporting ? <Loader2 size={14} className="teacher-spin" /> : <FileSpreadsheet size={14} />}
                        Xuất Báo cáo Kiểm định (.XLSX)
                    </button>
                </div>
            </div>

            {/* KPI Metrics Cards */}
            <div className="clo-kpi-grid">
                <div className="clo-kpi-card">
                    <div className="clo-kpi-card__icon" style={{ background: '#eff6ff', color: '#2563eb' }}>
                        <Users size={20} />
                    </div>
                    <div className="clo-kpi-card__info" style={{ display: 'flex', flexDirection: 'column', minWidth: 0, gap: '2px' }}>
                        <span className="clo-kpi-card__label" style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                            Tổng sinh viên đánh giá
                        </span>
                        <strong className="clo-kpi-card__value" style={{ display: 'block', fontSize: '22px', fontWeight: 800, color: '#0f172a', lineHeight: 1.2, margin: '2px 0' }}>
                            {summaryMetrics.totalStudents}
                        </strong>
                        <span className="clo-kpi-card__sub" style={{ display: 'block', fontSize: '11.5px', color: '#64748b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            Có lượt nộp bài hợp lệ
                        </span>
                    </div>
                </div>

                <div className="clo-kpi-card">
                    <div className="clo-kpi-card__icon" style={{ background: summaryMetrics.metClos === summaryMetrics.totalClos && summaryMetrics.totalClos > 0 ? '#ecfdf5' : '#fffbeb', color: summaryMetrics.metClos === summaryMetrics.totalClos && summaryMetrics.totalClos > 0 ? '#059669' : '#d97706' }}>
                        <Target size={20} />
                    </div>
                    <div className="clo-kpi-card__info" style={{ display: 'flex', flexDirection: 'column', minWidth: 0, gap: '2px' }}>
                        <span className="clo-kpi-card__label" style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                            CLO đạt chỉ tiêu lớp
                        </span>
                        <strong className="clo-kpi-card__value" style={{ display: 'block', fontSize: '22px', fontWeight: 800, color: '#0f172a', lineHeight: 1.2, margin: '2px 0' }}>
                            {summaryMetrics.metClos} / {summaryMetrics.totalClos}
                        </strong>
                        <span className="clo-kpi-card__sub" style={{ display: 'block', fontSize: '11.5px', color: '#64748b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            Chỉ tiêu τ: <strong style={{ color: '#334155' }}>{course.class_target ?? 70}%</strong>
                        </span>
                    </div>
                </div>

                <div className="clo-kpi-card">
                    <div className="clo-kpi-card__icon" style={{ background: '#f5f3ff', color: '#7c3aed' }}>
                        <Award size={20} />
                    </div>
                    <div className="clo-kpi-card__info" style={{ display: 'flex', flexDirection: 'column', minWidth: 0, gap: '2px' }}>
                        <span className="clo-kpi-card__label" style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                            Điểm trung bình toàn khóa
                        </span>
                        <strong className="clo-kpi-card__value" style={{ display: 'block', fontSize: '22px', fontWeight: 800, color: '#0f172a', lineHeight: 1.2, margin: '2px 0' }}>
                            {summaryMetrics.avgScore}%
                        </strong>
                        <span className="clo-kpi-card__sub" style={{ display: 'block', fontSize: '11.5px', color: '#64748b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            Ngưỡng cá nhân θ: <strong style={{ color: '#334155' }}>{course.student_threshold ?? 50}%</strong>
                        </span>
                    </div>
                </div>

                <div className="clo-kpi-card">
                    <div className="clo-kpi-card__icon" style={{ background: '#f1f5f9', color: '#475569' }}>
                        <Layers size={20} />
                    </div>
                    <div className="clo-kpi-card__info" style={{ display: 'flex', flexDirection: 'column', minWidth: 0, gap: '2px' }}>
                        <span className="clo-kpi-card__label" style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                            Số thành phần đo lường
                        </span>
                        <strong className="clo-kpi-card__value" style={{ display: 'block', fontSize: '22px', fontWeight: 800, color: '#0f172a', lineHeight: 1.2, margin: '2px 0' }}>
                            {data?.components?.length || 0}
                        </strong>
                        <span className="clo-kpi-card__sub" style={{ display: 'block', fontSize: '11.5px', color: '#64748b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            Kế hoạch đánh giá đề cương
                        </span>
                    </div>
                </div>
            </div>

            {/* Methodology Warnings Banner */}
            {data?.warnings && data.warnings.length > 0 && (
                <div
                    className="clo-warnings-box"
                    style={{
                        margin: 0,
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
                            Lưu ý phương pháp luận & độ tin cậy:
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

            {/* Visual Charts Layout: 2 Columns (BarChart vs RadarChart) */}
            <div className="clo-charts-grid" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.4fr) minmax(0, 1fr)', gap: '14px', margin: 0 }}>
                {/* 1. Bar Chart: Tỷ lệ đạt từng CLO so với chỉ tiêu tau */}
                <div className="clo-chart-card">
                    <div className="clo-chart-card__head">
                        <div>
                            <h4 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 700, color: '#1e293b' }}>
                                Tỷ lệ sinh viên đạt Chuẩn đầu ra (R)
                            </h4>
                            <p style={{ margin: '2px 0 0', fontSize: '0.75rem', color: '#64748b' }}>
                                So sánh tỷ lệ đạt thực tế với chỉ tiêu lớp τ = {course.class_target ?? 70}%.
                            </p>
                        </div>
                    </div>

                    <div style={{ width: '100%', height: 260 }}>
                        <ResponsiveContainer>
                            <BarChart data={clos} margin={{ top: 20, right: 20, left: -10, bottom: 10 }}>
                                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                                <XAxis dataKey="code" tick={{ fill: '#475569', fontSize: 11, fontWeight: 600 }} />
                                <YAxis domain={[0, 100]} tick={{ fill: '#64748b', fontSize: 11 }} unit="%" />
                                <Tooltip
                                    cursor={false}
                                    formatter={(value, name) => [`${value}%`, name === 'passRate' ? 'Tỷ lệ đạt (R)' : 'Điểm TB (A)']}
                                    labelFormatter={(label) => `Chuẩn đầu ra ${label}`}
                                    contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', boxShadow: '0 4px 12px rgba(0,0,0,0.08)', fontSize: '0.8rem' }}
                                />
                                <ReferenceLine
                                    y={Number(course.class_target ?? 70)}
                                    stroke="#ef4444"
                                    strokeDasharray="4 4"
                                    strokeWidth={1.5}
                                    label={{ value: `Chỉ tiêu τ (${course.class_target ?? 70}%)`, fill: '#ef4444', position: 'top', fontSize: 10, fontWeight: 700 }}
                                />
                                <ReferenceLine
                                    y={Number(course.student_threshold ?? 50)}
                                    stroke="#3b82f6"
                                    strokeDasharray="3 3"
                                    strokeWidth={1}
                                    label={{ value: `Ngưỡng θ (${course.student_threshold ?? 50}%)`, fill: '#3b82f6', position: 'insideBottomRight', fontSize: 10 }}
                                />
                                <Bar dataKey="passRate" name="passRate" radius={[4, 4, 0, 0]} maxBarSize={48}>
                                    {clos.map((entry, index) => (
                                        <Cell
                                            key={`cell-${index}`}
                                            fill={entry.isMet ? '#10b981' : entry.passRate >= (course.student_threshold ?? 50) ? '#f59e0b' : '#ef4444'}
                                        />
                                    ))}
                                </Bar>
                            </BarChart>
                        </ResponsiveContainer>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'center', gap: '16px', fontSize: '0.74rem', color: '#64748b', marginTop: '6px' }}>
                        <span style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                            <span style={{ width: 10, height: 10, background: '#10b981', borderRadius: 2 }} /> Đạt chỉ tiêu (≥ τ)
                        </span>
                        <span style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                            <span style={{ width: 10, height: 10, background: '#f59e0b', borderRadius: 2 }} /> Dưới chỉ tiêu (&lt; τ)
                        </span>
                        <span style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                            <span style={{ width: 10, height: 10, background: '#ef4444', borderRadius: 2 }} /> Dưới ngưỡng (&lt; θ)
                        </span>
                    </div>
                </div>

                {/* 2. Radar Chart: Đa giác năng lực lớp */}
                <div className="clo-chart-card">
                    <div className="clo-chart-card__head">
                        <div>
                            <h4 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 700, color: '#1e293b' }}>
                                Đa giác Năng lực Toàn lớp (Radar Chart)
                            </h4>
                            <p style={{ margin: '2px 0 0', fontSize: '0.75rem', color: '#64748b' }}>
                                Nhận diện trực quan các góc năng lực mạnh/yếu của sinh viên.
                            </p>
                        </div>
                    </div>

                    <div style={{ width: '100%', height: 260 }}>
                        <ResponsiveContainer>
                            <RadarChart cx="50%" cy="50%" outerRadius="70%" data={data?.radarData || []}>
                                <PolarGrid stroke="#e2e8f0" />
                                <PolarAngleAxis dataKey="subject" tick={{ fill: '#334155', fontSize: 11, fontWeight: 700 }} />
                                <PolarRadiusAxis angle={30} domain={[0, 100]} tick={{ fill: '#94a3b8', fontSize: 9 }} stroke="#cbd5e1" />
                                <Radar
                                    name="Điểm đạt TB (%)"
                                    dataKey="attainment"
                                    stroke="#6366f1"
                                    fill="#6366f1"
                                    fillOpacity={0.35}
                                    strokeWidth={2}
                                />
                                <Radar
                                    name="Tỷ lệ đạt lớp (%)"
                                    dataKey="passRate"
                                    stroke="#10b981"
                                    fill="#10b981"
                                    fillOpacity={0.15}
                                    strokeWidth={1.5}
                                />
                                <Tooltip
                                    formatter={(value) => [`${value}%`]}
                                    contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '0.8rem' }}
                                />
                            </RadarChart>
                        </ResponsiveContainer>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'center', gap: '16px', fontSize: '0.74rem', color: '#64748b', marginTop: '6px' }}>
                        <span style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                            <span style={{ width: 10, height: 10, background: '#6366f1', borderRadius: '50%' }} /> Điểm đạt TB (A%)
                        </span>
                        <span style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                            <span style={{ width: 10, height: 10, background: '#10b981', borderRadius: '50%' }} /> Tỷ lệ đạt (R%)
                        </span>
                    </div>
                </div>
            </div>

            {/* CLO Assessment Summary Table */}
            <div className="clo-card" style={{ marginBottom: '20px' }}>
                <div className="clo-card-header" style={{ padding: '12px 16px', background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                    <h4 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 700, color: '#1e293b' }}>
                        Bảng Kết quả Đánh giá Chuẩn đầu ra Cấp lớp (OBE Summary)
                    </h4>
                </div>

                {/* Desktop Table View */}
                <div className="clo-table-wrapper clo-desktop-only" style={{ overflowX: 'auto' }}>
                    <table className="clo-table" style={{ width: '100%', fontSize: '0.82rem', borderCollapse: 'collapse' }}>
                        <thead>
                            <tr style={{ background: '#f1f5f9', color: '#475569', textAlign: 'left', borderBottom: '1px solid #cbd5e1' }}>
                                <th style={{ padding: '10px 12px' }}>Mã CLO</th>
                                <th style={{ padding: '10px 12px' }}>Nội dung Chuẩn đầu ra</th>
                                <th style={{ padding: '10px 12px' }}>Bậc Bloom</th>
                                <th style={{ padding: '10px 12px', textAlign: 'center' }}>Trọng số gộp</th>
                                <th style={{ padding: '10px 12px', textAlign: 'center' }}>Ngưỡng θ</th>
                                <th style={{ padding: '10px 12px', textAlign: 'center' }}>Chỉ tiêu τ</th>
                                <th style={{ padding: '10px 12px', textAlign: 'center' }}>Điểm TB (A)</th>
                                <th style={{ padding: '10px 12px', textAlign: 'center' }}>SV Đạt / Tổng</th>
                                <th style={{ padding: '10px 12px', textAlign: 'center' }}>Tỷ lệ đạt (R)</th>
                                <th style={{ padding: '10px 12px', textAlign: 'center' }}>Kết luận</th>
                            </tr>
                        </thead>
                        <tbody>
                            {clos.map((c) => (
                                <tr key={c.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                                    <td style={{ padding: '10px 12px', fontWeight: 700, color: '#4338ca' }}>
                                        {c.code}
                                        {c.isCore && <span className="clo-badge clo-badge--core" style={{ marginLeft: 4, fontSize: '0.68rem' }}>Cốt lõi</span>}
                                    </td>
                                    <td style={{ padding: '10px 12px', maxWidth: '280px', color: '#334155' }}>
                                        {c.description}
                                    </td>
                                    <td style={{ padding: '10px 12px' }}>
                                        <span className="clo-badge clo-badge--bloom" style={{ textTransform: 'capitalize', fontSize: '0.72rem' }}>
                                            {c.bloomLevel || 'Chưa đặt'}
                                        </span>
                                    </td>
                                    <td style={{ padding: '10px 12px', textAlign: 'center', fontWeight: 600 }}>
                                        {c.effectiveWeight}%
                                    </td>
                                    <td style={{ padding: '10px 12px', textAlign: 'center', color: '#64748b' }}>
                                        {c.threshold}%
                                    </td>
                                    <td style={{ padding: '10px 12px', textAlign: 'center', color: '#64748b' }}>
                                        {c.target}%
                                    </td>
                                    <td style={{ padding: '10px 12px', textAlign: 'center', fontWeight: 700, color: '#1e293b' }}>
                                        {c.averageAttainment}%
                                    </td>
                                    <td style={{ padding: '10px 12px', textAlign: 'center', color: '#475569' }}>
                                        {c.passCount} / {c.totalStudents}
                                    </td>
                                    <td style={{ padding: '10px 12px', textAlign: 'center', fontWeight: 700 }}>
                                        <span style={{ color: c.isMet ? '#059669' : '#dc2626' }}>
                                            {c.passRate}%
                                        </span>
                                    </td>
                                    <td style={{ padding: '10px 12px', textAlign: 'center' }}>
                                        {c.status === 'unassessed' ? (
                                            <span className="clo-status-badge is-archived" style={{ fontSize: '0.72rem' }}>Chưa đo lường</span>
                                        ) : c.isMet ? (
                                            <span className="clo-status-badge is-active" style={{ fontSize: '0.72rem', background: '#dcfce7', color: '#15803d' }}>
                                                <CheckCircle2 size={12} style={{ marginRight: 3, display: 'inline' }} /> ĐẠT CHỈ TIÊU
                                            </span>
                                        ) : (
                                            <span className="clo-status-badge" style={{ fontSize: '0.72rem', background: '#fee2e2', color: '#b91c1c' }}>
                                                <AlertCircle size={12} style={{ marginRight: 3, display: 'inline' }} /> CHƯA ĐẠT
                                            </span>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                {/* Mobile Cards View for OBE Summary */}
                <div className="clo-mobile-attainment-summary-cards clo-mobile-only">
                    {clos.map((c) => (
                        <div key={c.id} className="clo-mobile-attainment-card">
                            <div className="clo-mobile-attainment-card__head">
                                <div className="clo-code-wrapper">
                                    <span className="clo-code-pill clo-code-pill--lg">{c.code}</span>
                                    {c.isCore && <span className="clo-core-badge">Cốt lõi</span>}
                                    <span className="clo-badge clo-badge--bloom" style={{ textTransform: 'capitalize', fontSize: '0.7rem' }}>
                                        {c.bloomLevel || 'Chưa đặt'}
                                    </span>
                                </div>
                                <div>
                                    {c.status === 'unassessed' ? (
                                        <span className="clo-status-badge is-archived" style={{ fontSize: '0.72rem' }}>Chưa đo</span>
                                    ) : c.isMet ? (
                                        <span className="clo-status-badge is-active" style={{ fontSize: '0.72rem', background: '#dcfce7', color: '#15803d' }}>
                                            <CheckCircle2 size={12} style={{ marginRight: 3, display: 'inline' }} /> ĐẠT
                                        </span>
                                    ) : (
                                        <span className="clo-status-badge" style={{ fontSize: '0.72rem', background: '#fee2e2', color: '#b91c1c' }}>
                                            <AlertCircle size={12} style={{ marginRight: 3, display: 'inline' }} /> CHƯA ĐẠT
                                        </span>
                                    )}
                                </div>
                            </div>

                            <p className="clo-mobile-attainment-card__desc">
                                {c.description}
                            </p>

                            <div className="clo-mobile-attainment-grid">
                                <div className="clo-mobile-attainment-stat">
                                    <span className="stat-label">Trọng số W_j</span>
                                    <span className="stat-val">{c.effectiveWeight}%</span>
                                </div>
                                <div className="clo-mobile-attainment-stat">
                                    <span className="stat-label">Chỉ tiêu τ</span>
                                    <span className="stat-val">{c.target}%</span>
                                </div>
                                <div className="clo-mobile-attainment-stat">
                                    <span className="stat-label">Điểm TB (A)</span>
                                    <span className="stat-val stat-val--highlight">{c.averageAttainment}%</span>
                                </div>
                                <div className="clo-mobile-attainment-stat">
                                    <span className="stat-label">Tỷ lệ đạt (R)</span>
                                    <span className={`stat-val ${c.isMet ? 'stat-val--success' : 'stat-val--danger'}`}>
                                        {c.passRate}%
                                    </span>
                                </div>
                                <div className="clo-mobile-attainment-stat" style={{ gridColumn: 'span 2' }}>
                                    <span className="stat-label">SV Đạt / Tổng số</span>
                                    <span className="stat-val" style={{ fontSize: '0.78rem' }}>
                                        {c.passCount} / {c.totalStudents} sinh viên (Ngưỡng θ: {c.threshold}%)
                                    </span>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* Student Attainment Matrix Section */}
            <div className="clo-card">
                <div className="clo-card-header clo-student-matrix-header" style={{ padding: '12px 16px', background: '#f8fafc', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                    <div>
                        <h4 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 700, color: '#1e293b' }}>
                            Ma trận Mức đạt Chuẩn đầu ra từng Sinh viên (Sinh viên × CLO)
                        </h4>
                        <p style={{ margin: '2px 0 0', fontSize: '0.75rem', color: '#64748b' }}>
                            Click vào ô điểm của sinh viên để xem chi tiết đóng góp từ các bài thi & thành phần đánh giá.
                        </p>
                    </div>

                    <div className="clo-student-matrix-controls">
                        <div style={{ position: 'relative' }}>
                            <Search size={14} style={{ position: 'absolute', left: '9px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                            <input
                                type="text"
                                placeholder="Tìm sinh viên..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                style={{ padding: '5px 10px 5px 28px', fontSize: '0.78rem', borderRadius: '6px', border: '1px solid #cbd5e1', outline: 'none', width: '160px' }}
                            />
                        </div>

                        <select
                            value={studentFilter}
                            onChange={(e) => setStudentFilter(e.target.value)}
                            style={{ padding: '5px 10px', fontSize: '0.78rem', borderRadius: '6px', border: '1px solid #cbd5e1', outline: 'none', background: '#fff' }}
                        >
                            <option value="all">Tất cả sinh viên ({students.length})</option>
                            <option value="passed_all">Đạt tất cả CLO</option>
                            <option value="failed_any">Chưa đạt ít nhất 1 CLO</option>
                        </select>
                    </div>

                    {/* Switcher hiển thị trên mobile */}
                    <div className="clo-matrix-mobile-switcher clo-mobile-only" style={{ width: '100%', marginTop: '6px' }}>
                        <button
                            type="button"
                            className={`clo-tab-compact-btn ${mobileStudentView === 'cards' ? 'is-active' : ''}`}
                            onClick={() => setMobileStudentView('cards')}
                        >
                            <Layers size={13} /> Thẻ sinh viên
                        </button>
                        <button
                            type="button"
                            className={`clo-tab-compact-btn ${mobileStudentView === 'table' ? 'is-active' : ''}`}
                            onClick={() => setMobileStudentView('table')}
                        >
                            <Grid size={13} /> Bảng ma trận
                        </button>
                    </div>
                </div>

                {/* Mobile Cards View cho Sinh viên */}
                {mobileStudentView === 'cards' && (
                    <div className="clo-mobile-student-list clo-mobile-only">
                        {filteredStudents.length === 0 ? (
                            <div style={{ textAlign: 'center', padding: '24px', color: '#94a3b8', fontSize: '0.82rem' }}>
                                Không tìm thấy sinh viên nào phù hợp bộ lọc.
                            </div>
                        ) : (
                            filteredStudents.map((s, idx) => (
                                <div key={s.userId} className="clo-mobile-student-item">
                                    <div className="clo-mobile-student-item__head">
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                                            <span className="clo-student-idx">#{idx + 1}</span>
                                            <div style={{ minWidth: 0 }}>
                                                <div className="clo-student-name">{s.name}</div>
                                                <div className="clo-student-email">{s.email}</div>
                                            </div>
                                        </div>
                                        <div className="clo-student-avg">
                                            <span className="clo-student-avg__label">TB Môn</span>
                                            <span className="clo-student-avg__val">{s.averageAttainment}%</span>
                                        </div>
                                    </div>

                                    <div className="clo-mobile-student-pills">
                                        {clos.map((c) => {
                                            const sClo = s.clos ? s.clos[c.code] : null;
                                            const assessed = sClo && sClo.assessed;
                                            const passed = sClo && sClo.isPassed;

                                            return (
                                                <button
                                                    key={c.id}
                                                    type="button"
                                                    className={`clo-student-pill-btn ${assessed ? (passed ? 'is-passed' : 'is-failed') : 'is-none'}`}
                                                    disabled={!assessed}
                                                    onClick={() => assessed && setSelectedStudentCloDetail({ student: s, clo: c, scoreData: sClo })}
                                                    title={assessed ? `Click xem chi tiết ${c.code}` : 'Chưa có bài thi'}
                                                >
                                                    <span className="pill-code">{c.code}</span>
                                                    <span className="pill-score">{assessed ? `${sClo.percent}%` : '—'}</span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                )}

                {/* Table View (Hiển thị mặc định trên Desktop, hoặc trên Mobile khi chọn Bảng ma trận) */}
                <div className={`clo-table-wrapper ${mobileStudentView === 'cards' ? 'clo-desktop-only' : ''}`} style={{ overflowX: 'auto' }}>
                    <table className="clo-table" style={{ width: '100%', fontSize: '0.8rem', borderCollapse: 'collapse' }}>
                        <thead>
                            <tr style={{ background: '#f1f5f9', color: '#475569', textAlign: 'left', borderBottom: '1px solid #cbd5e1' }}>
                                <th style={{ padding: '8px 12px', width: '40px' }}>STT</th>
                                <th style={{ padding: '8px 12px' }}>Họ và tên</th>
                                <th style={{ padding: '8px 12px' }}>Email</th>
                                <th style={{ padding: '8px 12px', textAlign: 'center' }}>Điểm TB gộp</th>
                                {clos.map((c) => (
                                    <th key={c.id} style={{ padding: '8px 12px', textAlign: 'center' }}>
                                        {c.code}
                                        <div style={{ fontSize: '0.68rem', fontWeight: 400, color: '#94a3b8' }}>
                                            θ = {c.threshold}%
                                        </div>
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {filteredStudents.length === 0 ? (
                                <tr>
                                    <td colSpan={4 + clos.length} style={{ textAlign: 'center', padding: '30px', color: '#94a3b8' }}>
                                        Không tìm thấy sinh viên nào phù hợp bộ lọc.
                                    </td>
                                </tr>
                            ) : (
                                filteredStudents.map((s, idx) => (
                                    <tr key={s.userId} style={{ borderBottom: '1px solid #f1f5f9' }}>
                                        <td style={{ padding: '8px 12px', color: '#94a3b8' }}>{idx + 1}</td>
                                        <td style={{ padding: '8px 12px', fontWeight: 600, color: '#1e293b' }}>
                                            {s.name}
                                        </td>
                                        <td style={{ padding: '8px 12px', color: '#64748b' }}>
                                            {s.email}
                                        </td>
                                        <td style={{ padding: '8px 12px', textAlign: 'center', fontWeight: 700, color: '#4338ca' }}>
                                            {s.averageAttainment}%
                                        </td>
                                        {clos.map((c) => {
                                            const sClo = s.clos ? s.clos[c.code] : null;
                                            if (!sClo || !sClo.assessed) {
                                                return (
                                                    <td key={c.id} style={{ padding: '8px 12px', textAlign: 'center' }}>
                                                        <span style={{ color: '#cbd5e1', fontSize: '0.74rem' }}>—</span>
                                                    </td>
                                                );
                                            }

                                            return (
                                                <td
                                                    key={c.id}
                                                    style={{ padding: '8px 12px', textAlign: 'center', cursor: 'pointer' }}
                                                    onClick={() => setSelectedStudentCloDetail({ student: s, clo: c, scoreData: sClo })}
                                                    title={`Xem chi tiết bài thi của ${s.name} cho ${c.code}`}
                                                >
                                                    <span
                                                        style={{
                                                            display: 'inline-block',
                                                            padding: '2px 8px',
                                                            borderRadius: '12px',
                                                            fontWeight: 700,
                                                            fontSize: '0.75rem',
                                                            background: sClo.isPassed ? '#dcfce7' : '#fee2e2',
                                                            color: sClo.isPassed ? '#15803d' : '#b91c1c',
                                                            border: `1px solid ${sClo.isPassed ? '#bbf7d0' : '#fecaca'}`,
                                                            transition: 'transform 0.1s ease',
                                                        }}
                                                    >
                                                        {sClo.percent}%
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

            {/* Modal Drawer: Student Component & Quiz Breakdown for a specific CLO */}
            {selectedStudentCloDetail && (
                <div className="teacher-modal-overlay clo-modal-overlay-attainment">
                    <div className="teacher-modal-card clo-student-detail-modal">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #e2e8f0', paddingBottom: '12px' }}>
                            <div>
                                <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 700, color: '#1e293b' }}>
                                    Chi tiết Đánh giá CLO: {selectedStudentCloDetail.clo.code}
                                </h3>
                                <p style={{ margin: '2px 0 0', fontSize: '0.78rem', color: '#64748b' }}>
                                    Sinh viên: <strong>{selectedStudentCloDetail.student.name}</strong> ({selectedStudentCloDetail.student.email})
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setSelectedStudentCloDetail(null)}
                                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <div style={{ margin: '14px 0', padding: '10px 14px', background: '#f8fafc', borderRadius: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <div>
                                <span style={{ fontSize: '0.78rem', color: '#64748b', display: 'block' }}>Điểm đạt gộp toàn môn:</span>
                                <strong style={{ fontSize: '1.2rem', color: selectedStudentCloDetail.scoreData.isPassed ? '#059669' : '#dc2626' }}>
                                    {selectedStudentCloDetail.scoreData.percent}%
                                </strong>
                            </div>
                            <div>
                                <span style={{ fontSize: '0.78rem', color: '#64748b', display: 'block' }}>Ngưỡng công nhận θ:</span>
                                <strong style={{ fontSize: '1rem', color: '#334155' }}>
                                    {selectedStudentCloDetail.scoreData.threshold}%
                                </strong>
                            </div>
                            <div>
                                <span className={`clo-status-badge ${selectedStudentCloDetail.scoreData.isPassed ? 'is-active' : 'is-archived'}`} style={{ padding: '4px 10px', fontSize: '0.78rem' }}>
                                    {selectedStudentCloDetail.scoreData.isPassed ? 'ĐẠT CHUẨN' : 'CHƯA ĐẠT'}
                                </span>
                            </div>
                        </div>

                        <h4 style={{ margin: '14px 0 8px', fontSize: '0.85rem', fontWeight: 700, color: '#334155' }}>
                            Đóng góp từ các Thành phần Đánh giá:
                        </h4>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                            {(selectedStudentCloDetail.scoreData.components || []).map((cmp) => (
                                <div
                                    key={cmp.componentId}
                                    style={{
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        alignItems: 'center',
                                        padding: '10px 12px',
                                        background: '#fff',
                                        border: '1px solid #e2e8f0',
                                        borderRadius: '6px',
                                        fontSize: '0.8rem',
                                    }}
                                >
                                    <div>
                                        <strong>{cmp.componentName}</strong>
                                        <span style={{ marginLeft: 6, fontSize: '0.74rem', color: '#64748b' }}>
                                            (Trọng số môn: {cmp.componentWeight}%, Hiệu dụng: {cmp.effectiveWeight}%)
                                        </span>
                                    </div>
                                    <div style={{ textAlign: 'right' }}>
                                        {cmp.evaluated ? (
                                            <div>
                                                <strong style={{ color: cmp.attainment >= selectedStudentCloDetail.scoreData.threshold ? '#059669' : '#dc2626' }}>
                                                    {cmp.attainment}%
                                                </strong>
                                                <small style={{ display: 'block', fontSize: '0.7rem', color: '#94a3b8' }}>
                                                    {cmp.earnedPoints} / {cmp.maxPoints} điểm
                                                </small>
                                            </div>
                                        ) : (
                                            <span style={{ color: '#94a3b8', fontSize: '0.74rem' }}>Chưa làm bài</span>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>

                        <div style={{ marginTop: '18px', textAlign: 'right' }}>
                            <button
                                type="button"
                                className="clo-btn-compact-secondary"
                                onClick={() => setSelectedStudentCloDetail(null)}
                            >
                                Đóng
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
