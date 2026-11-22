import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
    AlertCircle,
    AlertTriangle,
    Award,
    BarChart3,
    Building2,
    Calculator,
    CheckCircle2,
    Clock,
    Eye,
    EyeOff,
    FileSpreadsheet,
    GitCompare,
    Grid,
    Info,
    Layers,
    Loader2,
    RefreshCw,
    Search,
    Target,
    Users,
    X,
} from 'lucide-react';
import {
    Bar,
    BarChart,
    CartesianGrid,
    Cell,
    Legend,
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
import MathRenderer from '@/shared/ui/MathRenderer';
import ObeMethodologyModal from './ObeMethodologyModal';
import './CourseOutcomes.css';

const CLASS_PALETTE = ['#2563eb', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4', '#14b8a6', '#6366f1'];

const RUBRIC_TONE_MAP = {
    danger: { bg: '#fef2f2', color: '#dc2626', border: '#fecaca', bar: '#ef4444' },
    warning: { bg: '#fffbeb', color: '#d97706', border: '#fde68a', bar: '#f59e0b' },
    info: { bg: '#eff6ff', color: '#2563eb', border: '#bfdbfe', bar: '#3b82f6' },
    success: { bg: '#ecfdf5', color: '#059669', border: '#a7f3d0', bar: '#10b981' },
};

function getRubricToneStyle(levelObj) {
    if (!levelObj) return RUBRIC_TONE_MAP.info;
    if (levelObj.tone && RUBRIC_TONE_MAP[levelObj.tone]) return RUBRIC_TONE_MAP[levelObj.tone];
    const idx = Math.max(0, Math.min(3, Number(levelObj.level || 1) - 1));
    return Object.values(RUBRIC_TONE_MAP)[idx];
}

function RubricDistributionCell({ distribution = [], averageEval = null, totalStudents = 0 }) {
    if (!Array.isArray(distribution) || distribution.length === 0 || totalStudents === 0) {
        return <span style={{ color: '#94a3b8', fontSize: '0.74rem' }}>Chưa có dữ liệu</span>;
    }

    const avgTone = averageEval ? getRubricToneStyle(averageEval) : null;

    return (
        <div style={{ minWidth: '170px', display: 'flex', flexDirection: 'column', gap: '5px' }}>
            {/* Thanh phổ phân bố 4 mức Rubric */}
            <div
                style={{
                    display: 'flex',
                    width: '100%',
                    height: '8px',
                    borderRadius: '999px',
                    overflow: 'hidden',
                    background: '#e2e8f0',
                }}
                aria-label="Phân bố sinh viên theo 4 mức Rubric"
            >
                {distribution.map((lvl) => {
                    const pct = Number(lvl.rate_percent || 0);
                    if (pct <= 0) return null;
                    const style = getRubricToneStyle(lvl);
                    return (
                        <div
                            key={lvl.level}
                            style={{ width: `${pct}%`, background: style.bar }}
                            title={`${lvl.label}: ${lvl.student_count} SV (${pct}%) — ${lvl.description}`}
                        />
                    );
                })}
            </div>

            {/* Chỉ số phân bố L1..L4 & mức trung bình lớp */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '4px', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', gap: '4px', fontSize: '0.68rem', fontWeight: 700 }}>
                    {distribution.map((lvl) => {
                        const style = getRubricToneStyle(lvl);
                        return (
                            <span
                                key={lvl.level}
                                title={`${lvl.label} (${lvl.min_percent}%–${Math.round(lvl.max_percent)}%): ${lvl.student_count} SV (${lvl.rate_percent}%)`}
                                style={{
                                    color: style.color,
                                    background: style.bg,
                                    border: `1px solid ${style.border}`,
                                    borderRadius: '4px',
                                    padding: '0 4px',
                                }}
                            >
                                {lvl.code || `L${lvl.level}`}:{lvl.student_count}
                            </span>
                        );
                    })}
                </div>
                {averageEval && avgTone && (
                    <span
                        title={`Mức năng lực trung bình lớp: ${averageEval.label} — ${averageEval.description}`}
                        style={{
                            fontSize: '0.68rem',
                            fontWeight: 700,
                            color: avgTone.color,
                            whiteSpace: 'nowrap',
                        }}
                    >
                        TB: {averageEval.code || `L${averageEval.level}`}
                    </span>
                )}
            </div>
        </div>
    );
}

export default function CourseAttainmentTab({
    course,
    courseId,
    closList = [],
    componentsList = [],
    onSwitchTab,
}) {
    const [loading, setLoading] = useState(true);
    const [data, setData] = useState(null);
    const [error, setError] = useState('');
    const [searchQuery, setSearchQuery] = useState('');
    const [studentFilter, setStudentFilter] = useState('all'); // 'all', 'passed_all', 'failed_any'
    const [selectedStudentCloDetail, setSelectedStudentCloDetail] = useState(null);
    const [exporting, setExporting] = useState(false);
    const [mobileStudentView, setMobileStudentView] = useState('cards'); // 'cards' | 'table'
    const [previewEmptyLayout, setPreviewEmptyLayout] = useState(false);
    const [showMethodologyModal, setShowMethodologyModal] = useState(false);

    // Classes & Comparison View
    const [classes, setClasses] = useState([]);
    const [selectedClassId, setSelectedClassId] = useState('');
    const [activeSubView, setActiveSubView] = useState('attainment'); // 'attainment' | 'comparison'
    const [comparisonData, setComparisonData] = useState(null);
    const [comparisonLoading, setComparisonLoading] = useState(false);

    const loadAttainmentData = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const params = selectedClassId ? { classId: selectedClassId } : {};
            const res = await api.getCourseAttainment(courseId, params);
            setData(res.attainment || res.data || null);
        } catch (err) {
            console.error('Lỗi tải dữ liệu đo lường CLO:', err);
            setError(err.message || 'Không thể tải báo cáo mức đạt chuẩn đầu ra.');
        } finally {
            setLoading(false);
        }
    }, [courseId, selectedClassId]);

    const loadComparisonData = useCallback(async () => {
        setComparisonLoading(true);
        try {
            const res = await api.getCourseClassesComparison(courseId);
            setComparisonData(res.comparison || res.data || null);
        } catch (err) {
            console.error('Lỗi tải đối sánh lớp học phần:', err);
        } finally {
            setComparisonLoading(false);
        }
    }, [courseId]);

    useEffect(() => {
        if (courseId) {
            loadAttainmentData();
            loadComparisonData();
            api.getTeacherClasses({ course_id: courseId })
                .then((res) => {
                    setClasses(res.classes || res.data || []);
                })
                .catch(() => {});
        }
    }, [courseId, loadAttainmentData, loadComparisonData]);

    // Đồng bộ danh sách lớp cho cả Admin lẫn Giảng viên (tránh lỗi hiện 0 lớp khi Admin xem)
    const effectiveClasses = useMemo(() => {
        if (classes && classes.length > 0) {
            return classes.map((cls) => ({
                id: cls.id,
                code: cls.class_code || cls.code,
                name: cls.name || cls.class_name,
            }));
        }
        if (comparisonData?.classes && comparisonData.classes.length > 0) {
            return comparisonData.classes.map((cls) => ({
                id: cls.classId,
                code: cls.classCode,
                name: cls.className,
            }));
        }
        return [];
    }, [classes, comparisonData]);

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

    // Dữ liệu biểu đồ đối sánh giữa các lớp
    const comparisonChartData = useMemo(() => {
        if (!comparisonData || !comparisonData.classes || comparisonData.classes.length === 0) return [];

        const cloMap = new Map();
        for (const cls of comparisonData.classes) {
            for (const clo of cls.clos || []) {
                if (!cloMap.has(clo.code)) {
                    cloMap.set(clo.code, { cloCode: clo.code, target: clo.target });
                }
            }
        }

        return Array.from(cloMap.values()).map((item) => {
            const point = { cloCode: item.cloCode, target: item.target };
            for (const cls of comparisonData.classes) {
                const foundClo = (cls.clos || []).find((c) => c.code === item.cloCode);
                point[cls.classCode] = foundClo ? foundClo.passRate : 0;
            }
            return point;
        });
    }, [comparisonData]);

    const comparisonSummary = useMemo(() => {
        if (!comparisonData || !comparisonData.classes || comparisonData.classes.length === 0) {
            return {
                totalClasses: 0,
                totalEnrolled: 0,
                totalAssessed: 0,
                avgScore: 0,
                avgPassRate: 0,
                maxScoreClass: null,
                minScoreClass: null,
            };
        }
        const clsList = comparisonData.classes;
        const totalEnrolled = clsList.reduce((acc, c) => acc + (c.totalEnrolled || 0), 0);
        const totalAssessed = clsList.reduce((acc, c) => acc + (c.totalAssessed || 0), 0);
        const totalScore = clsList.reduce((acc, c) => acc + (c.averageScore10 || 0), 0);
        const totalPassRate = clsList.reduce((acc, c) => acc + (c.coursePassRate || 0), 0);

        const sortedByScore = [...clsList].sort((a, b) => (b.averageScore10 || 0) - (a.averageScore10 || 0));

        return {
            totalClasses: clsList.length,
            totalEnrolled,
            totalAssessed,
            avgScore: Math.round((totalScore / clsList.length) * 10) / 10,
            avgPassRate: Math.round((totalPassRate / clsList.length) * 10) / 10,
            maxScoreClass: sortedByScore[0],
            minScoreClass: sortedByScore[sortedByScore.length - 1],
        };
    }, [comparisonData]);

    const handleRefreshAll = () => {
        loadAttainmentData();
        loadComparisonData();
    };

    // Xuất báo cáo kiểm định chất lượng (.xlsx)
    const handleExport = async () => {
        setExporting(true);
        try {
            await api.downloadCourseAttainmentExcel(courseId, course.code);
            toast.success('Xuất báo cáo OBE (.xlsx) thành công!');
        } catch (err) {
            toast.error(err.message || 'Không thể xuất file Excel (.xlsx) lúc này.');
        } finally {
            setExporting(false);
        }
    };

    if (loading) {
        return (
            <div className="portal-empty-state clo-empty-state" style={{ minHeight: '300px' }}>
                <Loader2 size={30} className="teacher-spin clo-empty-icon" />
                <h4>Đang tổng hợp kết quả OBE...</h4>
                <p>Hệ thống đang tính toán tỷ lệ đạt chuẩn đầu ra từ kết quả bài thi.</p>
            </div>
        );
    }

    if (error) {
        return (
            <div className="clo-alert clo-alert--danger" style={{ margin: '12px 0' }}>
                <AlertCircle size={18} />
                <div>
                    <strong>Lỗi tải dữ liệu:</strong> {error}
                    <div style={{ marginTop: '8px' }}>
                        <button type="button" className="clo-btn-compact-secondary" onClick={handleRefreshAll}>
                            <RefreshCw size={13} /> Thử lại
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    const clos = data?.clos || [];
    const students = data?.students || [];
    const effectiveComponents = data?.components?.length ? data.components : componentsList;
    const totalClosCount = clos.length || closList.length;
    const totalCompWeight = (componentsList || []).reduce((acc, c) => acc + Number(c.weight || 0), 0);
    const isWeight100 = Math.abs(totalCompWeight - 100) < 0.01;

    const hasExamData =
        activeSubView === 'attainment'
            ? summaryMetrics.totalStudents > 0
            : comparisonSummary.totalAssessed > 0;

    return (
        <div className="clo-attainment-container">
            {/* Thanh công cụ cố định trên 1 hàng duy nhất — không nhảy nút khi đổi chế độ */}
            <div className="clo-slim-toolbar">
                <div className="clo-slim-toolbar__left">
                    <div className="clo-subview-tabs">
                        <button
                            type="button"
                            className={`clo-subview-btn ${activeSubView === 'attainment' ? 'clo-subview-btn--active' : ''}`}
                            onClick={() => setActiveSubView('attainment')}
                        >
                            <BarChart3 size={13} /> Tổng hợp toàn khóa
                        </button>
                        <button
                            type="button"
                            className={`clo-subview-btn ${activeSubView === 'comparison' ? 'clo-subview-btn--active' : ''}`}
                            onClick={() => {
                                setActiveSubView('comparison');
                                if (!comparisonData) loadComparisonData();
                            }}
                        >
                            <GitCompare size={13} /> So sánh các lớp ({effectiveClasses.length})
                        </button>
                    </div>

                    {activeSubView === 'attainment' && effectiveClasses.length > 0 && (
                        <div className="clo-scope-selector" title="Lọc kết quả theo lớp học phần">
                            <Building2 size={14} className="clo-scope-icon" />
                            <select
                                value={selectedClassId}
                                onChange={(e) => setSelectedClassId(e.target.value)}
                                className="clo-scope-select"
                            >
                                <option value="">Tất cả các lớp ({effectiveClasses.length})</option>
                                {effectiveClasses.map((cls) => (
                                    <option key={cls.id} value={cls.id}>
                                        {cls.code} — {cls.name}
                                    </option>
                                ))}
                            </select>
                        </div>
                    )}
                </div>

                <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                    <button
                        type="button"
                        className="clo-btn-compact-secondary clo-btn-methodology"
                        onClick={() => setShowMethodologyModal(true)}
                        title="Xem quy trình 4 bước và công thức toán học tính chuẩn đầu ra OBE"
                    >
                        <Calculator size={13} />
                        <span>Phương pháp &amp; Công thức OBE</span>
                    </button>

                    {!hasExamData && (
                        <button
                            type="button"
                            className="clo-btn-compact-secondary"
                            onClick={() => setPreviewEmptyLayout((prev) => !prev)}
                            title="Xem trước bố cục biểu đồ và bảng báo cáo"
                        >
                            {previewEmptyLayout ? <EyeOff size={13} /> : <Eye size={13} />}
                            <span>{previewEmptyLayout ? 'Ẩn bố cục mẫu' : 'Xem bố cục mẫu'}</span>
                        </button>
                    )}

                    <button
                        type="button"
                        className="clo-btn-compact-secondary"
                        onClick={handleRefreshAll}
                        disabled={comparisonLoading}
                        title="Tải lại số liệu mới nhất"
                    >
                        <RefreshCw size={13} className={comparisonLoading ? 'teacher-spin' : ''} />
                        <span>Làm mới</span>
                    </button>

                    <button
                        type="button"
                        className="clo-btn-compact-primary"
                        onClick={handleExport}
                        disabled={exporting || students.length === 0}
                        title={students.length === 0 ? 'Cần có dữ liệu sinh viên làm bài để xuất báo cáo Excel' : 'Xuất báo cáo kiểm định Excel (.xlsx)'}
                        style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
                    >
                        {exporting ? <Loader2 size={14} className="teacher-spin" /> : <FileSpreadsheet size={14} />}
                        <span>Xuất Excel</span>
                    </button>
                </div>
            </div>

            {/* Màn hình Empty State thông minh kèm Checklist 3 bước khi chưa có sinh viên làm bài */}
            {!hasExamData && !previewEmptyLayout ? (
                <div className="clo-obe-readiness-card">
                    <div className="clo-obe-readiness-card__hero">
                        <div className="clo-obe-readiness-card__icon">
                            <BarChart3 size={24} />
                        </div>
                        <div>
                            <h4 className="clo-obe-readiness-card__title">
                                Chưa có dữ liệu bài thi để thống kê mức đạt chuẩn đầu ra
                            </h4>
                            <p className="clo-obe-readiness-card__desc">
                                Hệ thống sẽ tự động tổng hợp biểu đồ năng lực, tỷ lệ đạt chuẩn và đối sánh các lớp ngay khi có sinh viên nộp bài thi.
                            </p>
                        </div>
                    </div>

                    <div className="clo-obe-steps-grid">
                        {/* Bước 1: CLO */}
                        <div className={`clo-obe-step-item ${totalClosCount > 0 ? 'is-done' : 'is-pending'}`}>
                            <div className="clo-obe-step-item__top">
                                <span className="clo-obe-step-num">Bước 1</span>
                                {totalClosCount > 0 ? (
                                    <span className="clo-obe-step-badge is-done">
                                        <CheckCircle2 size={12} /> Đã tạo {totalClosCount} CLO
                                    </span>
                                ) : (
                                    <span className="clo-obe-step-badge is-warn">
                                        <AlertTriangle size={12} /> Chưa có CLO
                                    </span>
                                )}
                            </div>
                            <strong className="clo-obe-step-item__title">Thiết lập Chuẩn đầu ra</strong>
                            <p className="clo-obe-step-item__sub">
                                Đạt cá nhân ≥ {course.student_threshold ?? 50}% • Mục tiêu lớp ≥ {course.class_target ?? 70}%
                            </p>
                            {onSwitchTab && (
                                <button
                                    type="button"
                                    className="clo-obe-step-link"
                                    onClick={() => onSwitchTab('clos')}
                                >
                                    {totalClosCount > 0 ? 'Xem danh sách CLO →' : 'Tạo CLO ngay →'}
                                </button>
                            )}
                        </div>

                        {/* Bước 2: Thành phần đánh giá */}
                        <div className={`clo-obe-step-item ${isWeight100 ? 'is-done' : 'is-pending'}`}>
                            <div className="clo-obe-step-item__top">
                                <span className="clo-obe-step-num">Bước 2</span>
                                {isWeight100 ? (
                                    <span className="clo-obe-step-badge is-done">
                                        <CheckCircle2 size={12} /> Đủ 100% trọng số
                                    </span>
                                ) : (
                                    <span className="clo-obe-step-badge is-warn">
                                        <AlertTriangle size={12} /> Mới đạt {totalCompWeight.toFixed(0)}% / 100%
                                    </span>
                                )}
                            </div>
                            <strong className="clo-obe-step-item__title">Phân bổ Thành phần điểm</strong>
                            <p className="clo-obe-step-item__sub">
                                Đã cấu hình {effectiveComponents.length} đầu điểm đánh giá trong học phần
                            </p>
                            {onSwitchTab && (
                                <button
                                    type="button"
                                    className="clo-obe-step-link"
                                    onClick={() => onSwitchTab('components')}
                                >
                                    {isWeight100 ? 'Xem thành phần điểm →' : 'Hoàn thiện trọng số 100% →'}
                                </button>
                            )}
                        </div>

                        {/* Bước 3: Tổ chức thi */}
                        <div className="clo-obe-step-item is-waiting">
                            <div className="clo-obe-step-item__top">
                                <span className="clo-obe-step-num">Bước 3</span>
                                <span className="clo-obe-step-badge is-info">
                                    <Clock size={12} /> Chờ bài làm
                                </span>
                            </div>
                            <strong className="clo-obe-step-item__title">Tổ chức thi &amp; Ghi nhận điểm</strong>
                            <p className="clo-obe-step-item__sub">
                                Hiện có {effectiveClasses.length} lớp học phần ({comparisonSummary.totalEnrolled} SV) • 0 bài nộp
                            </p>
                            <button
                                type="button"
                                className="clo-obe-step-link"
                                onClick={() => setPreviewEmptyLayout(true)}
                            >
                                Xem trước bố cục biểu đồ →
                            </button>
                        </div>
                    </div>
                </div>
            ) : (
                <>
                    {/* Thanh nhắc nhỏ khi đang bật chế độ xem trước bố cục mẫu */}
                    {!hasExamData && previewEmptyLayout && (
                        <div className="clo-alert clo-alert--compact-row" style={{ background: '#eff6ff', border: '1px solid #bfdbfe', color: '#1e40af' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <Info size={15} style={{ color: '#2563eb', flexShrink: 0 }} />
                                <span>
                                    <strong>Chế độ xem trước bố cục:</strong> Học phần chưa có sinh viên nộp bài thi nên các chỉ số hiện bằng 0.
                                </span>
                            </div>
                            <button
                                type="button"
                                className="clo-inline-link-btn"
                                style={{ color: '#1d4ed8' }}
                                onClick={() => setPreviewEmptyLayout(false)}
                            >
                                Thu gọn bố cục mẫu
                            </button>
                        </div>
                    )}

                    {activeSubView === 'comparison' ? (
                        /* ─── Phân tích So sánh giữa các Lớp Học Phần ─── */
                        comparisonLoading ? (
                            <div className="portal-empty-state clo-empty-state" style={{ minHeight: '300px' }}>
                                <Loader2 size={30} className="teacher-spin clo-empty-icon" />
                                <h4>Đang tải dữ liệu so sánh các lớp...</h4>
                            </div>
                        ) : !comparisonData || !comparisonData.classes || comparisonData.classes.length === 0 ? (
                            <div className="portal-empty-state clo-empty-state" style={{ minHeight: '280px' }}>
                                <GitCompare size={36} className="clo-empty-icon" style={{ color: '#94a3b8' }} />
                                <h4>Chưa có lớp học phần nào</h4>
                                <p>Hãy mở lớp học phần và tổ chức thi để so sánh tỷ lệ đạt chuẩn giữa các lớp.</p>
                            </div>
                        ) : (
                            <div className="clo-comparison-container">
                                {/* 4 Thẻ KPI gọn gàng */}
                                <div className="clo-kpi-grid">
                                    <div className="clo-kpi-card">
                                        <div className="clo-kpi-card__icon" style={{ background: '#eff6ff', color: '#2563eb' }}>
                                            <Building2 size={20} />
                                        </div>
                                        <div className="clo-kpi-card__info">
                                            <span className="clo-kpi-card__label">Số lớp học phần</span>
                                            <strong className="clo-kpi-card__value">{comparisonSummary.totalClasses} lớp</strong>
                                            <span className="clo-kpi-card__sub">Mã môn: {course.code}</span>
                                        </div>
                                    </div>

                                    <div className="clo-kpi-card">
                                        <div className="clo-kpi-card__icon" style={{ background: '#f0fdf4', color: '#16a34a' }}>
                                            <Users size={20} />
                                        </div>
                                        <div className="clo-kpi-card__info">
                                            <span className="clo-kpi-card__label">Sinh viên đã dự thi</span>
                                            <strong className="clo-kpi-card__value">
                                                {comparisonSummary.totalAssessed} / {comparisonSummary.totalEnrolled}
                                            </strong>
                                            <span className="clo-kpi-card__sub">
                                                Tham gia: {comparisonSummary.totalEnrolled > 0 ? Math.round((comparisonSummary.totalAssessed / comparisonSummary.totalEnrolled) * 100) : 0}%
                                            </span>
                                        </div>
                                    </div>

                                    <div className="clo-kpi-card">
                                        <div className="clo-kpi-card__icon" style={{ background: '#fef3c7', color: '#d97706' }}>
                                            <Award size={20} />
                                        </div>
                                        <div className="clo-kpi-card__info">
                                            <span className="clo-kpi-card__label">Điểm trung bình</span>
                                            <strong className="clo-kpi-card__value">{comparisonSummary.avgScore} / 10</strong>
                                            <span className="clo-kpi-card__sub">
                                                Cao nhất: {comparisonSummary.maxScoreClass?.classCode || '—'} ({comparisonSummary.maxScoreClass?.averageScore10 || 0})
                                            </span>
                                        </div>
                                    </div>

                                    <div className="clo-kpi-card">
                                        <div className="clo-kpi-card__icon" style={{ background: '#f5f3ff', color: '#7c3aed' }}>
                                            <Target size={20} />
                                        </div>
                                        <div className="clo-kpi-card__info">
                                            <span className="clo-kpi-card__label">Tỷ lệ đạt trung bình</span>
                                            <strong className="clo-kpi-card__value">{comparisonSummary.avgPassRate}%</strong>
                                            <span className="clo-kpi-card__sub">Mục tiêu lớp: ≥ {course.class_target ?? 70}%</span>
                                        </div>
                                    </div>
                                </div>

                                {/* Biểu đồ so sánh các lớp */}
                                <div className="clo-comparison-card">
                                    <div className="clo-comparison-card__header">
                                        <div>
                                            <h4 className="clo-comparison-card__title">
                                                So sánh tỷ lệ đạt từng Chuẩn đầu ra giữa các Lớp
                                            </h4>
                                            <p className="clo-comparison-card__subtitle">
                                                Đường nét đứt màu đỏ thể hiện mục tiêu chung của học phần (≥ {course.class_target ?? 70}%).
                                            </p>
                                        </div>
                                    </div>

                                    <div style={{ width: '100%', height: 280 }}>
                                        <ResponsiveContainer>
                                            <BarChart data={comparisonChartData} margin={{ top: 20, right: 20, left: -10, bottom: 10 }}>
                                                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                                                <XAxis dataKey="cloCode" tick={{ fill: '#475569', fontSize: 11, fontWeight: 700 }} />
                                                <YAxis domain={[0, 100]} tick={{ fill: '#64748b', fontSize: 11 }} unit="%" />
                                                <Tooltip
                                                    cursor={false}
                                                    formatter={(value, name) => [`${value}%`, `Lớp ${name}`]}
                                                    labelFormatter={(label) => `Chuẩn đầu ra ${label}`}
                                                    contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', boxShadow: '0 4px 12px rgba(0,0,0,0.08)', fontSize: '0.8rem' }}
                                                />
                                                <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
                                                <ReferenceLine
                                                    y={Number(course.class_target ?? 70)}
                                                    stroke="#ef4444"
                                                    strokeDasharray="4 4"
                                                    strokeWidth={1.5}
                                                    label={{ value: `Mục tiêu (${course.class_target ?? 70}%)`, fill: '#ef4444', position: 'top', fontSize: 10, fontWeight: 700 }}
                                                />
                                                {comparisonData.classes.map((cls, idx) => (
                                                    <Bar
                                                        key={cls.classId}
                                                        dataKey={cls.classCode}
                                                        name={cls.classCode}
                                                        fill={CLASS_PALETTE[idx % CLASS_PALETTE.length]}
                                                        radius={[3, 3, 0, 0]}
                                                        maxBarSize={40}
                                                    />
                                                ))}
                                            </BarChart>
                                        </ResponsiveContainer>
                                    </div>
                                </div>

                                {/* Bảng đối sánh các lớp */}
                                <div className="clo-card">
                                    <div className="clo-card-header" style={{ padding: '12px 16px', background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                                        <h4 style={{ margin: 0, fontSize: '0.9rem', fontWeight: 700, color: '#1e293b' }}>
                                            Bảng tổng hợp kết quả theo Lớp học phần
                                        </h4>
                                    </div>

                                    <div className="clo-table-wrapper" style={{ overflowX: 'auto' }}>
                                        <table className="clo-table" style={{ width: '100%', fontSize: '0.8rem', borderCollapse: 'collapse' }}>
                                            <thead>
                                                <tr style={{ background: '#f1f5f9', color: '#475569', textAlign: 'left', borderBottom: '1px solid #cbd5e1' }}>
                                                    <th style={{ padding: '10px 12px', width: '40px' }}>STT</th>
                                                    <th style={{ padding: '10px 12px' }}>Mã lớp</th>
                                                    <th style={{ padding: '10px 12px' }}>Tên lớp</th>
                                                    <th style={{ padding: '10px 12px' }}>Giảng viên</th>
                                                    <th style={{ padding: '10px 12px', textAlign: 'center' }}>Đã thi / Sĩ số</th>
                                                    <th style={{ padding: '10px 12px', textAlign: 'center' }}>Điểm TB</th>
                                                    <th style={{ padding: '10px 12px', textAlign: 'center' }}>Qua môn</th>
                                                    <th style={{ padding: '10px 12px', textAlign: 'center' }}>CLO đạt</th>
                                                    {(comparisonChartData || []).map((c) => (
                                                        <th key={c.cloCode} style={{ padding: '10px 12px', textAlign: 'center', background: '#f8fafc' }}>
                                                            {c.cloCode}
                                                        </th>
                                                    ))}
                                                    <th style={{ padding: '10px 12px', textAlign: 'center' }}>Phổ điểm (A–F)</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {comparisonData.classes.map((cls, idx) => (
                                                    <tr key={cls.classId} style={{ borderBottom: '1px solid #f1f5f9' }}>
                                                        <td style={{ padding: '10px 12px', color: '#94a3b8' }}>{idx + 1}</td>
                                                        <td style={{ padding: '10px 12px', fontWeight: 700, color: '#1d4ed8' }}>
                                                            {cls.classCode}
                                                        </td>
                                                        <td style={{ padding: '10px 12px', fontWeight: 600, color: '#1e293b' }}>
                                                            {cls.className}
                                                        </td>
                                                        <td style={{ padding: '10px 12px', color: '#475569' }}>
                                                            {cls.teacherName || '—'}
                                                        </td>
                                                        <td style={{ padding: '10px 12px', textAlign: 'center', color: '#334155' }}>
                                                            {cls.totalAssessed} / {cls.totalEnrolled}
                                                        </td>
                                                        <td style={{ padding: '10px 12px', textAlign: 'center', fontWeight: 700, color: cls.averageScore10 >= 7 ? '#15803d' : cls.averageScore10 >= 5 ? '#b45309' : '#b91c1c' }}>
                                                            {cls.averageScore10}
                                                        </td>
                                                        <td style={{ padding: '10px 12px', textAlign: 'center', fontWeight: 700, color: cls.coursePassRate >= 70 ? '#15803d' : '#b91c1c' }}>
                                                            {cls.coursePassRate}%
                                                        </td>
                                                        <td style={{ padding: '10px 12px', textAlign: 'center', fontWeight: 700 }}>
                                                            <span style={{ color: cls.metClosCount === cls.totalClosCount && cls.totalClosCount > 0 ? '#15803d' : '#d97706' }}>
                                                                {cls.metClosCount} / {cls.totalClosCount}
                                                            </span>
                                                        </td>
                                                        {(comparisonChartData || []).map((c) => {
                                                            const cloItem = (cls.clos || []).find((x) => x.code === c.cloCode);
                                                            if (!cloItem) {
                                                                return (
                                                                    <td key={c.cloCode} style={{ padding: '10px 12px', textAlign: 'center', color: '#cbd5e1' }}>
                                                                        —
                                                                    </td>
                                                                );
                                                            }
                                                            return (
                                                                <td key={c.cloCode} style={{ padding: '10px 12px', textAlign: 'center' }}>
                                                                    <span
                                                                        style={{
                                                                            display: 'inline-block',
                                                                            padding: '2px 7px',
                                                                            borderRadius: '10px',
                                                                            fontWeight: 700,
                                                                            fontSize: '0.74rem',
                                                                            background: cloItem.isMet ? '#dcfce7' : cloItem.passRate >= 50 ? '#fef3c7' : '#fee2e2',
                                                                            color: cloItem.isMet ? '#15803d' : cloItem.passRate >= 50 ? '#b45309' : '#b91c1c',
                                                                        }}
                                                                    >
                                                                        {cloItem.passRate}%
                                                                    </span>
                                                                </td>
                                                            );
                                                        })}
                                                        <td style={{ padding: '10px 12px', textAlign: 'center' }}>
                                                            <div className="clo-grade-dist-mini" style={{ justifyContent: 'center' }}>
                                                                <span className="clo-grade-chip clo-grade-chip--A" title="Điểm A">A:{cls.gradeDistribution?.A ?? 0}</span>
                                                                <span className="clo-grade-chip clo-grade-chip--B" title="Điểm B">B:{cls.gradeDistribution?.B ?? 0}</span>
                                                                <span className="clo-grade-chip clo-grade-chip--C" title="Điểm C">C:{cls.gradeDistribution?.C ?? 0}</span>
                                                                <span className="clo-grade-chip clo-grade-chip--D" title="Điểm D">D:{cls.gradeDistribution?.D ?? 0}</span>
                                                                <span className="clo-grade-chip clo-grade-chip--F" title="Điểm F">F:{cls.gradeDistribution?.F ?? 0}</span>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            </div>
                        )
                    ) : (
                        /* ─── Tổng hợp Mức đạt CLO Toàn khóa (Mặc định) ─── */
                        <>
                            {/* 4 Thẻ KPI gọn gàng, ngôn ngữ tự nhiên */}
                            <div className="clo-kpi-grid">
                                <div className="clo-kpi-card">
                                    <div className="clo-kpi-card__icon" style={{ background: '#eff6ff', color: '#2563eb' }}>
                                        <Users size={20} />
                                    </div>
                                    <div className="clo-kpi-card__info">
                                        <span className="clo-kpi-card__label">Sinh viên đã dự thi</span>
                                        <strong className="clo-kpi-card__value">{summaryMetrics.totalStudents}</strong>
                                        <span className="clo-kpi-card__sub">Có kết quả làm bài hợp lệ</span>
                                    </div>
                                </div>

                                <div className="clo-kpi-card">
                                    <div className="clo-kpi-card__icon" style={{ background: summaryMetrics.metClos === summaryMetrics.totalClos && summaryMetrics.totalClos > 0 ? '#ecfdf5' : '#fffbeb', color: summaryMetrics.metClos === summaryMetrics.totalClos && summaryMetrics.totalClos > 0 ? '#059669' : '#d97706' }}>
                                        <Target size={20} />
                                    </div>
                                    <div className="clo-kpi-card__info">
                                        <span className="clo-kpi-card__label">CLO đạt mục tiêu</span>
                                        <strong className="clo-kpi-card__value">
                                            {summaryMetrics.metClos} / {summaryMetrics.totalClos}
                                        </strong>
                                        <span className="clo-kpi-card__sub">
                                            Mục tiêu lớp: ≥ <strong style={{ color: '#334155' }}>{course.class_target ?? 70}%</strong>
                                        </span>
                                    </div>
                                </div>

                                <div className="clo-kpi-card">
                                    <div className="clo-kpi-card__icon" style={{ background: '#f5f3ff', color: '#7c3aed' }}>
                                        <Award size={20} />
                                    </div>
                                    <div className="clo-kpi-card__info">
                                        <span className="clo-kpi-card__label">Mức đạt trung bình</span>
                                        <strong className="clo-kpi-card__value">{summaryMetrics.avgScore}%</strong>
                                        <span className="clo-kpi-card__sub">
                                            Ngưỡng đạt SV: ≥ <strong style={{ color: '#334155' }}>{course.student_threshold ?? 50}%</strong>
                                        </span>
                                    </div>
                                </div>

                                <div className="clo-kpi-card">
                                    <div className="clo-kpi-card__icon" style={{ background: '#f1f5f9', color: '#475569' }}>
                                        <Layers size={20} />
                                    </div>
                                    <div className="clo-kpi-card__info">
                                        <span className="clo-kpi-card__label">Thành phần đánh giá</span>
                                        <strong className="clo-kpi-card__value">{effectiveComponents.length}</strong>
                                        <span className="clo-kpi-card__sub">Tổng trọng số: {totalCompWeight.toFixed(0)}%</span>
                                    </div>
                                </div>
                            </div>

                            {/* 2 Biểu đồ trực quan */}
                            <div className="clo-charts-grid" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.4fr) minmax(0, 1fr)', gap: '14px', margin: 0 }}>
                                {/* 1. Bar Chart */}
                                <div className="clo-chart-card">
                                    <div className="clo-chart-card__head">
                                        <div>
                                            <h4 style={{ margin: 0, fontSize: '0.9rem', fontWeight: 700, color: '#1e293b' }}>
                                                Tỷ lệ sinh viên đạt từng Chuẩn đầu ra
                                            </h4>
                                            <p style={{ margin: '2px 0 0', fontSize: '0.75rem', color: '#64748b' }}>
                                                So sánh với mục tiêu lớp ≥ {course.class_target ?? 70}%.
                                            </p>
                                        </div>
                                    </div>

                                    <div style={{ width: '100%', height: 245 }}>
                                        <ResponsiveContainer>
                                            <BarChart data={clos} margin={{ top: 20, right: 20, left: -10, bottom: 10 }}>
                                                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                                                <XAxis dataKey="code" tick={{ fill: '#475569', fontSize: 11, fontWeight: 600 }} />
                                                <YAxis domain={[0, 100]} tick={{ fill: '#64748b', fontSize: 11 }} unit="%" />
                                                <Tooltip
                                                    cursor={false}
                                                    formatter={(value, name) => [`${value}%`, name === 'passRate' ? 'Tỷ lệ SV đạt' : 'Điểm TB']}
                                                    labelFormatter={(label) => `Chuẩn đầu ra ${label}`}
                                                    contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', boxShadow: '0 4px 12px rgba(0,0,0,0.08)', fontSize: '0.8rem' }}
                                                />
                                                <ReferenceLine
                                                    y={Number(course.class_target ?? 70)}
                                                    stroke="#ef4444"
                                                    strokeDasharray="4 4"
                                                    strokeWidth={1.5}
                                                    label={{ value: `Mục tiêu (${course.class_target ?? 70}%)`, fill: '#ef4444', position: 'top', fontSize: 10, fontWeight: 700 }}
                                                />
                                                <ReferenceLine
                                                    y={Number(course.student_threshold ?? 50)}
                                                    stroke="#3b82f6"
                                                    strokeDasharray="3 3"
                                                    strokeWidth={1}
                                                    label={{ value: `Ngưỡng SV (${course.student_threshold ?? 50}%)`, fill: '#3b82f6', position: 'insideBottomRight', fontSize: 10 }}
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
                                            <span style={{ width: 10, height: 10, background: '#10b981', borderRadius: 2 }} /> Đạt mục tiêu (≥ {course.class_target ?? 70}%)
                                        </span>
                                        <span style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                                            <span style={{ width: 10, height: 10, background: '#f59e0b', borderRadius: 2 }} /> Chưa đạt mục tiêu lớp
                                        </span>
                                        <span style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                                            <span style={{ width: 10, height: 10, background: '#ef4444', borderRadius: 2 }} /> Dưới ngưỡng cá nhân
                                        </span>
                                    </div>
                                </div>

                                {/* 2. Radar Chart */}
                                <div className="clo-chart-card">
                                    <div className="clo-chart-card__head">
                                        <div>
                                            <h4 style={{ margin: 0, fontSize: '0.9rem', fontWeight: 700, color: '#1e293b' }}>
                                                Biểu đồ Năng lực Chuẩn đầu ra
                                            </h4>
                                            <p style={{ margin: '2px 0 0', fontSize: '0.75rem', color: '#64748b' }}>
                                                Đối chiếu điểm trung bình và tỷ lệ đạt giữa các CLO.
                                            </p>
                                        </div>
                                    </div>

                                    <div style={{ width: '100%', height: 245 }}>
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
                                                    name="Tỷ lệ SV đạt (%)"
                                                    dataKey="passRate"
                                                    stroke="#10b981"
                                                    fill="#10b981"
                                                    fillOpacity={0.15}
                                                    strokeWidth={1.5}
                                                />
                                                <Tooltip
                                                    cursor={false}
                                                    formatter={(value) => [`${value}%`]}
                                                    contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', boxShadow: '0 4px 12px rgba(0,0,0,0.08)', fontSize: '0.8rem' }}
                                                />
                                            </RadarChart>
                                        </ResponsiveContainer>
                                    </div>

                                    <div style={{ display: 'flex', justifyContent: 'center', gap: '16px', fontSize: '0.74rem', color: '#64748b', marginTop: '6px' }}>
                                        <span style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                                            <span style={{ width: 10, height: 10, background: '#6366f1', borderRadius: '50%' }} /> Điểm đạt TB (%)
                                        </span>
                                        <span style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                                            <span style={{ width: 10, height: 10, background: '#10b981', borderRadius: '50%' }} /> Tỷ lệ SV đạt (%)
                                        </span>
                                    </div>
                                </div>
                            </div>

                            {/* Bảng Tổng hợp kết quả từng CLO */}
                            <div className="clo-card">
                                <div className="clo-card-header" style={{ padding: '12px 16px', background: '#f8fafc', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                                    <h4 style={{ margin: 0, fontSize: '0.9rem', fontWeight: 700, color: '#1e293b' }}>
                                        Tổng hợp kết quả &amp; Phổ phân bố Rubric từng Chuẩn đầu ra
                                    </h4>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.72rem', color: '#475569', flexWrap: 'wrap' }}>
                                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                            <span style={{ width: 8, height: 8, borderRadius: 2, background: '#ef4444' }} /> L1: Chưa đạt
                                        </span>
                                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                            <span style={{ width: 8, height: 8, borderRadius: 2, background: '#f59e0b' }} /> L2: Tối thiểu
                                        </span>
                                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                            <span style={{ width: 8, height: 8, borderRadius: 2, background: '#3b82f6' }} /> L3: Đạt chuẩn
                                        </span>
                                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                            <span style={{ width: 8, height: 8, borderRadius: 2, background: '#10b981' }} /> L4: Xuất sắc
                                        </span>
                                    </div>
                                </div>

                                {/* Desktop Table View */}
                                <div className="clo-table-wrapper clo-desktop-only" style={{ overflowX: 'auto' }}>
                                    <table className="clo-table" style={{ width: '100%', fontSize: '0.82rem', borderCollapse: 'collapse' }}>
                                        <thead>
                                            <tr style={{ background: '#f1f5f9', color: '#475569', textAlign: 'left', borderBottom: '1px solid #cbd5e1' }}>
                                                <th style={{ padding: '10px 12px' }}>Mã CLO</th>
                                                <th style={{ padding: '10px 12px' }}>Mô tả Chuẩn đầu ra</th>
                                                <th style={{ padding: '10px 12px' }}>Bậc Bloom</th>
                                                <th style={{ padding: '10px 12px', textAlign: 'center' }}>Tỷ trọng HP</th>
                                                <th style={{ padding: '10px 12px', textAlign: 'center' }}>Điểm TB</th>
                                                <th style={{ padding: '10px 12px', textAlign: 'center' }}>SV Đạt / Tỷ lệ</th>
                                                <th style={{ padding: '10px 12px', minWidth: '185px' }}>Phân bố Rubric (L1–L4)</th>
                                                <th style={{ padding: '10px 12px', textAlign: 'center' }}>Đánh giá</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {clos.map((c) => (
                                                <tr key={c.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                                                    <td style={{ padding: '10px 12px', fontWeight: 700, color: '#4338ca', whiteSpace: 'nowrap' }}>
                                                        {c.code}
                                                        {c.isCore && <span className="clo-badge clo-badge--core" style={{ marginLeft: 4, fontSize: '0.68rem' }}>Cốt lõi</span>}
                                                    </td>
                                                    <td style={{ padding: '10px 12px', maxWidth: '260px', color: '#334155' }}>
                                                        {c.description}
                                                    </td>
                                                    <td style={{ padding: '10px 12px' }}>
                                                        <span className="clo-badge clo-badge--bloom" style={{ textTransform: 'capitalize', fontSize: '0.72rem' }}>
                                                            {c.bloomLevel || '—'}
                                                        </span>
                                                    </td>
                                                    <td style={{ padding: '10px 12px', textAlign: 'center', fontWeight: 600 }}>
                                                        {c.effectiveWeight}%
                                                    </td>
                                                    <td style={{ padding: '10px 12px', textAlign: 'center', fontWeight: 700, color: '#1e293b' }}>
                                                        {c.averageAttainment}%
                                                    </td>
                                                    <td style={{ padding: '10px 12px', textAlign: 'center', whiteSpace: 'nowrap' }}>
                                                        <div style={{ fontWeight: 700, color: c.isMet ? '#059669' : '#dc2626' }}>
                                                            {c.passRate}%
                                                        </div>
                                                        <div style={{ fontSize: '0.7rem', color: '#64748b' }}>
                                                            {c.passCount}/{c.totalStudents} SV (≥ {c.threshold}%)
                                                        </div>
                                                    </td>
                                                    <td style={{ padding: '10px 12px' }}>
                                                        <RubricDistributionCell
                                                            distribution={c.rubricDistribution}
                                                            averageEval={c.averageRubricEvaluation}
                                                            totalStudents={c.totalStudents}
                                                        />
                                                    </td>
                                                    <td style={{ padding: '10px 12px', textAlign: 'center', whiteSpace: 'nowrap' }}>
                                                        {c.status === 'unassessed' ? (
                                                            <span className="clo-status-badge is-archived" style={{ fontSize: '0.72rem' }}>Chưa có điểm</span>
                                                        ) : c.isMet ? (
                                                            <span className="clo-status-badge is-active" style={{ fontSize: '0.72rem', background: '#dcfce7', color: '#15803d' }}>
                                                                <CheckCircle2 size={12} style={{ marginRight: 3, display: 'inline' }} /> Đạt mục tiêu
                                                            </span>
                                                        ) : (
                                                            <span className="clo-status-badge" style={{ fontSize: '0.72rem', background: '#fee2e2', color: '#b91c1c' }}>
                                                                <AlertCircle size={12} style={{ marginRight: 3, display: 'inline' }} /> Chưa đạt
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
                                                        {c.bloomLevel || '—'}
                                                    </span>
                                                </div>
                                                <div>
                                                    {c.status === 'unassessed' ? (
                                                        <span className="clo-status-badge is-archived" style={{ fontSize: '0.72rem' }}>Chưa có điểm</span>
                                                    ) : c.isMet ? (
                                                        <span className="clo-status-badge is-active" style={{ fontSize: '0.72rem', background: '#dcfce7', color: '#15803d' }}>
                                                            <CheckCircle2 size={12} style={{ marginRight: 3, display: 'inline' }} /> Đạt
                                                        </span>
                                                    ) : (
                                                        <span className="clo-status-badge" style={{ fontSize: '0.72rem', background: '#fee2e2', color: '#b91c1c' }}>
                                                            <AlertCircle size={12} style={{ marginRight: 3, display: 'inline' }} /> Chưa đạt
                                                        </span>
                                                    )}
                                                </div>
                                            </div>

                                            <p className="clo-mobile-attainment-card__desc">
                                                {c.description}
                                            </p>

                                            <div className="clo-mobile-attainment-grid">
                                                <div className="clo-mobile-attainment-stat">
                                                    <span className="stat-label">Tỷ trọng HP</span>
                                                    <span className="stat-val">{c.effectiveWeight}%</span>
                                                </div>
                                                <div className="clo-mobile-attainment-stat">
                                                    <span className="stat-label">Mục tiêu lớp</span>
                                                    <span className="stat-val">≥ {c.target}%</span>
                                                </div>
                                                <div className="clo-mobile-attainment-stat">
                                                    <span className="stat-label">Điểm TB</span>
                                                    <span className="stat-val stat-val--highlight">{c.averageAttainment}%</span>
                                                </div>
                                                <div className="clo-mobile-attainment-stat">
                                                    <span className="stat-label">Tỷ lệ đạt</span>
                                                    <span className={`stat-val ${c.isMet ? 'stat-val--success' : 'stat-val--danger'}`}>
                                                        {c.passRate}%
                                                    </span>
                                                </div>
                                                <div className="clo-mobile-attainment-stat" style={{ gridColumn: 'span 2' }}>
                                                    <span className="stat-label">SV Đạt / Tổng số</span>
                                                    <span className="stat-val" style={{ fontSize: '0.78rem' }}>
                                                        {c.passCount} / {c.totalStudents} sinh viên (Ngưỡng đạt ≥ {c.threshold}%)
                                                    </span>
                                                </div>
                                                <div className="clo-mobile-attainment-stat" style={{ gridColumn: 'span 2', paddingTop: '6px' }}>
                                                    <span className="stat-label" style={{ marginBottom: '4px' }}>Phân bố Rubric (L1–L4)</span>
                                                    <RubricDistributionCell
                                                        distribution={c.rubricDistribution}
                                                        averageEval={c.averageRubricEvaluation}
                                                        totalStudents={c.totalStudents}
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            {/* Bảng Kết quả chi tiết theo Sinh viên */}
                            <div className="clo-card">
                                <div className="clo-card-header clo-student-matrix-header" style={{ padding: '12px 16px', background: '#f8fafc', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                                    <div>
                                        <h4 style={{ margin: 0, fontSize: '0.9rem', fontWeight: 700, color: '#1e293b' }}>
                                            Kết quả chi tiết theo Sinh viên
                                        </h4>
                                        <p style={{ margin: '2px 0 0', fontSize: '0.75rem', color: '#64748b' }}>
                                            Bấm vào điểm từng CLO để xem chi tiết các bài thi đóng góp.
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
                                                Chưa có dữ liệu sinh viên.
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

                                {/* Table View */}
                                <div className={`clo-table-wrapper ${mobileStudentView === 'cards' ? 'clo-desktop-only' : ''}`} style={{ overflowX: 'auto' }}>
                                    <table className="clo-table" style={{ width: '100%', fontSize: '0.8rem', borderCollapse: 'collapse' }}>
                                        <thead>
                                            <tr style={{ background: '#f1f5f9', color: '#475569', textAlign: 'left', borderBottom: '1px solid #cbd5e1' }}>
                                                <th style={{ padding: '8px 12px', width: '40px' }}>STT</th>
                                                <th style={{ padding: '8px 12px' }}>Họ và tên</th>
                                                <th style={{ padding: '8px 12px' }}>Email</th>
                                                <th style={{ padding: '8px 12px', textAlign: 'center' }}>Điểm TB</th>
                                                {clos.map((c) => (
                                                    <th key={c.id} style={{ padding: '8px 12px', textAlign: 'center' }}>
                                                        {c.code}
                                                        <div style={{ fontSize: '0.68rem', fontWeight: 400, color: '#94a3b8' }}>
                                                            Đạt ≥ {c.threshold}%
                                                        </div>
                                                    </th>
                                                ))}
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {filteredStudents.length === 0 ? (
                                                <tr>
                                                    <td colSpan={4 + clos.length} style={{ textAlign: 'center', padding: '26px', color: '#94a3b8' }}>
                                                        Chưa có dữ liệu sinh viên phù hợp.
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

                                                            const rEval = sClo.rubricEvaluation;
                                                            const rTone = rEval ? getRubricToneStyle(rEval) : null;
                                                            return (
                                                                <td
                                                                    key={c.id}
                                                                    style={{ padding: '8px 12px', textAlign: 'center', cursor: 'pointer' }}
                                                                    onClick={() => setSelectedStudentCloDetail({ student: s, clo: c, scoreData: sClo })}
                                                                    title={
                                                                        rEval
                                                                            ? `${c.code}: ${sClo.percent}% • ${rEval.label} — ${rEval.description}`
                                                                            : `Xem chi tiết bài thi của ${s.name} cho ${c.code}`
                                                                    }
                                                                >
                                                                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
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
                                                                            }}
                                                                        >
                                                                            {sClo.percent}%
                                                                        </span>
                                                                        {rEval && rTone && (
                                                                            <span
                                                                                style={{
                                                                                    fontSize: '0.68rem',
                                                                                    fontWeight: 800,
                                                                                    padding: '1px 5px',
                                                                                    borderRadius: '5px',
                                                                                    background: rTone.bg,
                                                                                    color: rTone.color,
                                                                                    border: `1px solid ${rTone.border}`,
                                                                                }}
                                                                            >
                                                                                {rEval.code || `L${rEval.level}`}
                                                                            </span>
                                                                        )}
                                                                    </div>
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
                        </>
                    )}
                </>
            )}

            {/* Modal Drawer: Student Component & Quiz Breakdown for a specific CLO */}
            {selectedStudentCloDetail &&
                createPortal(
                    <div
                        className="teacher-modal-overlay clo-modal-overlay-attainment"
                        onClick={() => setSelectedStudentCloDetail(null)}
                    >
                        <div
                            className="teacher-modal-card clo-student-detail-modal"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #e2e8f0', paddingBottom: '12px' }}>
                                <div>
                                    <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 700, color: '#1e293b' }}>
                                        Chi tiết kết quả {selectedStudentCloDetail.clo.code}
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
                                    <span style={{ fontSize: '0.78rem', color: '#64748b', display: 'block' }}>Mức đạt tổng hợp:</span>
                                    <strong style={{ fontSize: '1.2rem', color: selectedStudentCloDetail.scoreData.isPassed ? '#059669' : '#dc2626' }}>
                                        {selectedStudentCloDetail.scoreData.percent}%
                                    </strong>
                                </div>
                                <div>
                                    <span style={{ fontSize: '0.78rem', color: '#64748b', display: 'block' }}>Ngưỡng đạt:</span>
                                    <strong style={{ fontSize: '1rem', color: '#334155' }}>
                                        ≥ {selectedStudentCloDetail.scoreData.threshold}%
                                    </strong>
                                </div>
                                <div>
                                    <span className={`clo-status-badge ${selectedStudentCloDetail.scoreData.isPassed ? 'is-active' : 'is-archived'}`} style={{ padding: '4px 10px', fontSize: '0.78rem' }}>
                                        {selectedStudentCloDetail.scoreData.isPassed ? 'ĐẠT CHUẨN' : 'CHƯA ĐẠT'}
                                    </span>
                                </div>
                            </div>

                            {/* Xếp loại năng lực định tính theo Thang Rubric 4 mức */}
                            {selectedStudentCloDetail.scoreData.rubricEvaluation && (() => {
                                const rEval = selectedStudentCloDetail.scoreData.rubricEvaluation;
                                const rTone = getRubricToneStyle(rEval);
                                return (
                                    <div
                                        style={{
                                            margin: '0 0 14px',
                                            padding: '11px 14px',
                                            borderRadius: '8px',
                                            background: rTone.bg,
                                            border: `1px solid ${rTone.border}`,
                                        }}
                                    >
                                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 4 }}>
                                            <strong style={{ fontSize: '0.82rem', color: rTone.color }}>
                                                Đánh giá năng lực Rubric: {rEval.label}
                                            </strong>
                                            <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#475569' }}>
                                                Khung điểm: {rEval.min_percent}% – {Math.round(rEval.max_percent)}%
                                            </span>
                                        </div>
                                        <p style={{ margin: 0, fontSize: '0.79rem', color: '#334155', lineHeight: 1.45 }}>
                                            {rEval.description}
                                        </p>
                                    </div>
                                );
                            })()}

                            {/* Minh chứng công thức toán học trực tiếp cho sinh viên */}
                            {(() => {
                                const evaluatedCmps = (selectedStudentCloDetail.scoreData.components || []).filter(
                                    (cmp) => cmp.evaluated && Number(cmp.effectiveWeight) > 0
                                );
                                if (evaluatedCmps.length === 0) return null;
                                const numStr = evaluatedCmps
                                    .map((cmp) => `${cmp.effectiveWeight} \\times ${cmp.attainment}\\%`)
                                    .join(' + ');
                                const denStr = evaluatedCmps.map((cmp) => `${cmp.effectiveWeight}`).join(' + ');
                                const pct = selectedStudentCloDetail.scoreData.percent;
                                const thr = selectedStudentCloDetail.scoreData.threshold;
                                const cmpOp = selectedStudentCloDetail.scoreData.isPassed ? '\\ge' : '<';
                                const traceLatex = `$$A_{s,c} = \\frac{${numStr}}{${denStr}} = \\mathbf{${pct}\\%} ${cmpOp} \\theta_c (${thr}\\%)$$`;
                                return (
                                    <div className="obe-student-formula-trace">
                                        <div className="obe-student-formula-trace__label">
                                            <span>Truy vết công thức tính điểm chuẩn đầu ra (OBE):</span>
                                            <button
                                                type="button"
                                                className="clo-inline-link-btn"
                                                onClick={() => {
                                                    setSelectedStudentCloDetail(null);
                                                    setShowMethodologyModal(true);
                                                }}
                                            >
                                                Xem đầy đủ 4 bước →
                                            </button>
                                        </div>
                                        <div className="obe-student-formula-trace__math">
                                            <MathRenderer text={traceLatex} />
                                        </div>
                                    </div>
                                );
                            })()}

                            <h4 style={{ margin: '14px 0 8px', fontSize: '0.85rem', fontWeight: 700, color: '#334155' }}>
                                Đóng góp từ các thành phần điểm:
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
                                                (Trọng số: {cmp.componentWeight}%, Đóng góp HP: {cmp.effectiveWeight}%)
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
                    </div>,
                    document.body
                )}

            <ObeMethodologyModal
                open={showMethodologyModal}
                onClose={() => setShowMethodologyModal(false)}
                course={course}
                attainmentData={data}
            />
        </div>
    );
}
