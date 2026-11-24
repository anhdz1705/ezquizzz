import { useCallback, useEffect, useMemo, useState } from 'react';
import {
    Award,
    BookOpen,
    CheckCircle2,
    Eye,
    GraduationCap,
    RefreshCw,
    Search,
    SlidersHorizontal,
    TrendingUp,
    X,
} from 'lucide-react';
import { getStudentGradebook } from '../api/gradebookApi';
import CourseGradebookDetailModal from './CourseGradebookDetailModal';
import './Gradebook.css';

export default function GradebookPanel() {
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [gradebookData, setGradebookData] = useState(null);
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [selectedCourse, setSelectedCourse] = useState(null);

    const loadGradebook = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const res = await getStudentGradebook();
            setGradebookData(res?.data || null);
        } catch (err) {
            setError(err.message || 'Không thể tải bảng điểm học phần.');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadGradebook();
    }, [loadGradebook]);

    const summary = gradebookData?.summary || {};
    const courses = useMemo(() => gradebookData?.courses || [], [gradebookData]);

    const filteredCourses = useMemo(() => {
        return courses.filter((c) => {
            const matchesSearch =
                !search.trim() ||
                c.courseCode?.toLowerCase().includes(search.toLowerCase()) ||
                c.courseName?.toLowerCase().includes(search.toLowerCase());

            const matchesStatus =
                !statusFilter ||
                (statusFilter === 'passed' && c.isPassed) ||
                (statusFilter === 'in_progress' && c.finalScore10 === null) ||
                (statusFilter === 'failed' && c.finalScore10 !== null && !c.isPassed);

            return matchesSearch && matchesStatus;
        });
    }, [courses, search, statusFilter]);

    const clearFilters = () => {
        setSearch('');
        setStatusFilter('');
    };

    if (loading && !gradebookData) {
        return (
            <div style={{ textAlign: 'center', padding: '4rem 1rem', color: '#64748b' }}>
                <RefreshCw size={32} className="teacher-spin" style={{ margin: '0 auto 1rem' }} />
                <div>Đang nạp bảng điểm học phần & chuẩn đầu ra...</div>
            </div>
        );
    }

    return (
        <div className="student-view student-gradebook-view">
            {/* Page Header */}
            <header className="student-page-head">
                <div>
                    <h1>Bảng điểm Học phần & Chuẩn đầu ra (CLO)</h1>
                    <p>Theo dõi kết quả học tập chi tiết, các cột điểm thành phần có trọng số và đa giác năng lực chuẩn đầu ra của từng môn học.</p>
                </div>
            </header>

            {/* Error Message */}
            {error && (
                <div style={{ padding: '10px 14px', borderRadius: 8, background: '#fee2e2', border: '1px solid #fca5a5', color: '#991b1b', fontSize: 13 }}>
                    {error}
                </div>
            )}

            {/* KPI Metric Strip */}
            <div className="student-stat-strip student-gradebook-stats" aria-label="Tóm tắt bảng điểm và chuẩn đầu ra">
                <div className="student-stat-card student-stat-card--blue">
                    <div className="student-stat-card__main">
                        <span>Tín chỉ tích lũy</span>
                        <strong>{summary.accumulatedCredits ?? 0} / {summary.totalCredits ?? 0} TC</strong>
                        <small className="student-stat-card__hint">Đã tích lũy theo chương trình</small>
                    </div>
                    <span className="student-stat-card__icon"><GraduationCap size={18} /></span>
                </div>

                <div className="student-stat-card student-stat-card--green">
                    <div className="student-stat-card__main">
                        <span>Điểm TB (Hệ 10)</span>
                        <strong>{summary.gpa10 !== null ? `${summary.gpa10} đ` : '—'}</strong>
                        <small className="student-stat-card__hint">Thang điểm 10 tích lũy</small>
                    </div>
                    <span className="student-stat-card__icon"><Award size={18} /></span>
                </div>

                <div className="student-stat-card student-stat-card--amber student-stat-card--highlight">
                    <div className="student-stat-card__main">
                        <span>GPA (Hệ 4) & Xếp loại</span>
                        <strong>
                            {summary.gpa4 !== null ? `${summary.gpa4}` : '—'} ({summary.overallLetterGrade || '—'})
                        </strong>
                        <small className="student-stat-card__hint">Thang điểm 4 & xếp loại chữ</small>
                    </div>
                    <span className="student-stat-card__icon"><TrendingUp size={18} /></span>
                </div>

                <div className="student-stat-card student-stat-card--violet">
                    <div className="student-stat-card__main">
                        <span>Mức độ đạt chuẩn CLO</span>
                        <strong>{summary.overallAttainmentRate ?? 0}%</strong>
                        <small className="student-stat-card__hint">{summary.totalClosMet ?? 0}/{summary.totalClosAssessed ?? 0} chuẩn đầu ra đã đạt</small>
                    </div>
                    <span className="student-stat-card__icon"><CheckCircle2 size={18} /></span>
                </div>
            </div>

            {/* Workspace & Toolbar */}
            <div className="student-gradebook-workspace" aria-label="Danh sách học phần bảng điểm">
                <div className="student-gradebook-toolbar">
                    <div className="student-gradebook-toolbar__info">
                        <SlidersHorizontal size={16} className="student-gradebook-toolbar__icon" />
                        <div className="student-gradebook-toolbar__title">
                            <strong>Danh mục học phần đăng ký</strong>
                            <span className="student-gradebook-count-pill">{filteredCourses.length} môn</span>
                        </div>
                    </div>

                    <div className="student-gradebook-toolbar__filters">
                        <label className="student-gradebook-search-wrap">
                            <Search size={15} aria-hidden="true" />
                            <input
                                type="search"
                                placeholder="Tìm theo mã hoặc tên học phần..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                aria-label="Tìm kiếm theo mã hoặc tên học phần"
                            />
                        </label>

                        <select
                            className="student-gradebook-select"
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value)}
                            aria-label="Lọc theo kết quả"
                        >
                            <option value="">Tất cả kết quả</option>
                            <option value="passed">Đạt học phần</option>
                            <option value="in_progress">Đang học</option>
                            <option value="failed">Chưa đạt</option>
                        </select>

                        {(search || statusFilter) && (
                            <button
                                type="button"
                                className="student-gradebook-clear-btn"
                                onClick={clearFilters}
                                title="Xóa các bộ lọc"
                            >
                                <X size={14} />
                                <span>Xóa lọc</span>
                            </button>
                        )}
                    </div>
                </div>

                {filteredCourses.length === 0 ? (
                    <div className="student-gradebook-empty">
                        <BookOpen size={42} className="student-gradebook-empty__icon" />
                        <h4>Chưa tìm thấy học phần nào</h4>
                        <p>Thử đổi điều kiện tìm kiếm hoặc bạn chưa được ghi danh vào lớp học phần nào trong học kỳ này.</p>
                        {(search || statusFilter) && (
                            <button type="button" className="student-gradebook-btn-reset" onClick={clearFilters}>
                                Xóa bộ lọc
                            </button>
                        )}
                    </div>
                ) : (
                    <div className="student-gradebook-table-card">
                        <div className="student-gradebook-table-scroll">
                            <table className="student-gradebook-table" aria-label="Bảng điểm học phần">
                                <thead>
                                    <tr>
                                        <th style={{ width: '95px', textAlign: 'left' }}>Mã HP</th>
                                        <th style={{ textAlign: 'left' }}>Tên học phần</th>
                                        <th style={{ width: '75px', textAlign: 'center' }}>Số TC</th>
                                        <th style={{ width: '85px', textAlign: 'center' }}>Lớp HP</th>
                                        <th style={{ width: '115px', textAlign: 'center' }}>Điểm (Hệ 10)</th>
                                        <th style={{ width: '110px', textAlign: 'center' }}>Điểm chữ / 4</th>
                                        <th style={{ width: '115px', textAlign: 'center' }}>Đạt CLO</th>
                                        <th style={{ width: '105px', textAlign: 'center' }}>Kết quả</th>
                                        <th style={{ width: '110px', textAlign: 'center' }}>Thao tác</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filteredCourses.map((c) => (
                                        <tr key={c.courseId} className="student-gradebook-row">
                                            <td style={{ textAlign: 'left' }}>
                                                <span className="gradebook-code-pill">{c.courseCode}</span>
                                            </td>
                                            <td style={{ textAlign: 'left' }}>
                                                <div className="gradebook-course-cell">
                                                    <button
                                                        type="button"
                                                        className="gradebook-course-name"
                                                        onClick={() => setSelectedCourse(c)}
                                                        title="Mở xem bảng điểm chi tiết & CLO"
                                                    >
                                                        {c.courseName}
                                                    </button>
                                                    <span className="gradebook-course-sub">
                                                        GV: {c.teacherName} • {c.semesterName || c.semesterCode}
                                                    </span>
                                                </div>
                                            </td>
                                            <td style={{ textAlign: 'center' }}>
                                                <span className="gradebook-credits-pill">{c.credits} TC</span>
                                            </td>
                                            <td style={{ textAlign: 'center' }}>
                                                <span className="gradebook-class-pill">{c.classCode}</span>
                                            </td>
                                            <td style={{ textAlign: 'center' }}>
                                                {c.finalScore10 !== null ? (
                                                    <strong className={`gradebook-score-num ${c.finalScore10 >= 5 ? 'is-pass' : 'is-fail'}`}>
                                                        {c.finalScore10.toFixed(1)}
                                                    </strong>
                                                ) : (
                                                    <span className="gradebook-null">—</span>
                                                )}
                                            </td>
                                            <td style={{ textAlign: 'center' }}>
                                                {c.letterGrade && c.letterGrade !== '—' ? (
                                                    <div className="gradebook-grade-badge-wrap">
                                                        <span className="gradebook-letter-pill">{c.letterGrade}</span>
                                                        <span className="gradebook-gpa4-text">({c.gpa4})</span>
                                                    </div>
                                                ) : (
                                                    <span className="gradebook-null">—</span>
                                                )}
                                            </td>
                                            <td style={{ textAlign: 'center' }}>
                                                <span className="gradebook-clo-pill">
                                                    {c.cloSummary?.metClos || 0}/{c.cloSummary?.totalClos || 0} CLO
                                                </span>
                                            </td>
                                            <td style={{ textAlign: 'center' }}>
                                                <span className={`gradebook-status-tag is-${c.status || (c.isPassed ? 'passed' : c.finalScore10 === null ? 'in_progress' : 'failed')}`}>
                                                    {c.isPassed ? 'Đạt' : c.finalScore10 === null ? 'Đang học' : 'Chưa đạt'}
                                                </span>
                                            </td>
                                            <td style={{ textAlign: 'center' }}>
                                                <button
                                                    type="button"
                                                    className="gradebook-action-btn"
                                                    onClick={() => setSelectedCourse(c)}
                                                    title="Xem bảng điểm chi tiết & Radar CLO"
                                                >
                                                    <Eye size={13} />
                                                    <span>Chi tiết</span>
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}
            </div>

            {/* Modal Chi tiết Bảng điểm & Radar */}
            <CourseGradebookDetailModal
                course={selectedCourse}
                isOpen={Boolean(selectedCourse)}
                onClose={() => setSelectedCourse(null)}
            />
        </div>
    );
}
