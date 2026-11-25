import { useState, useEffect, useCallback } from 'react';
import {
    Search,
    BookOpen,
    Users,
    CheckCircle2,
    SlidersHorizontal,
    X,
    GraduationCap,
    Loader2,
    AlertTriangle,
    LayoutList,
    LayoutGrid,
    ArrowRight,
    Calendar,
    MapPin,
} from 'lucide-react';
import { toast } from 'react-toastify';
import { getTeacherClasses, getActiveSemesters, formatSemesterLabel } from '../api/classesApi';
import { getCourses } from '@/features/teacher/course-outcomes/api/outcomesApi';
import TeacherState from '@/features/teacher/shared/ui/TeacherState';
import ClassDetailModal from './ClassDetailModal';
import './ClassManagement.css';

export default function ClassManagementPanel() {
    const [classes, setClasses] = useState([]);
    const [semesters, setSemesters] = useState([]);
    const [courses, setCourses] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [selectedSemester, setSelectedSemester] = useState('');
    const [selectedCourse, setSelectedCourse] = useState('');
    const [selectedStatus, setSelectedStatus] = useState('');
    const [searchQuery, setSearchQuery] = useState('');
    const [viewMode, setViewMode] = useState('table'); // 'table' | 'cards'

    // Modals
    const [detailModal, setDetailModal] = useState({ isOpen: false, classId: null });

    // Initial load: Semesters & Courses
    useEffect(() => {
        const fetchInitialData = async () => {
            try {
                const [semestersRes, coursesRes] = await Promise.all([
                    getActiveSemesters(),
                    getCourses(),
                ]);
                const semList = semestersRes.semesters || semestersRes || [];
                setSemesters(semList);
                if (semList.length > 0) {
                    setSelectedSemester(String(semList[0].id));
                }
                setCourses(coursesRes.courses || coursesRes || []);
            } catch (err) {
                console.error('Initial data load error:', err);
            }
        };
        fetchInitialData();
    }, []);

    // Load classes based on filters
    const loadClasses = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const data = await getTeacherClasses({
                semester_id: selectedSemester || undefined,
                course_id: selectedCourse || undefined,
                status: selectedStatus || undefined,
                search: searchQuery.trim() || undefined,
            });
            setClasses(data.classes || data || []);
        } catch (err) {
            setError(err.message || 'Không thể tải danh sách lớp học phần.');
            toast.error(err.message || 'Không thể tải danh sách lớp học phần.');
        } finally {
            setLoading(false);
        }
    }, [selectedSemester, selectedCourse, selectedStatus, searchQuery]);

    useEffect(() => {
        loadClasses();
    }, [loadClasses]);

    const hasActiveFilters = Boolean(
        searchQuery.trim() ||
        selectedCourse ||
        selectedStatus ||
        (selectedSemester && semesters.length > 0 && selectedSemester !== String(semesters[0]?.id))
    );

    const handleClearFilters = () => {
        setSearchQuery('');
        setSelectedCourse('');
        setSelectedStatus('');
        if (semesters.length > 0) {
            setSelectedSemester(String(semesters[0].id));
        } else {
            setSelectedSemester('');
        }
    };

    // Calculate aggregated KPIs
    const totalClasses = classes.length;
    const totalStudents = classes.reduce((sum, c) => sum + (Number(c.student_count) || 0), 0);
    const totalLinked = classes.reduce((sum, c) => sum + (Number(c.linked_students_count) || 0), 0);
    const activeCount = classes.filter((c) => c.status === 'active').length;
    const activePercent = totalClasses > 0 ? Math.round((activeCount / totalClasses) * 100) : 0;

    return (
        <section className="teacher-question-bank clo-section">
            {/* Header matching Course List tab */}
            <div className="teacher-heading teacher-heading--question-bank">
                <div className="teacher-heading__intro">
                    <span className="teacher-heading__icon" aria-hidden="true">
                        <Users size={16} />
                    </span>
                    <div className="teacher-heading-text teacher-heading-text--portal-page">
                        <h2>Lớp học phần phụ trách &amp; Theo dõi sinh viên</h2>
                        <p>Tra cứu danh sách sinh viên các lớp học phần được phân công giảng dạy, theo dõi bảng điểm quá trình và mức đạt chuẩn đầu ra CLO.</p>
                    </div>
                </div>
            </div>

            {/* KPI Summary Strip */}
            <section className="qbank-summary" aria-label="Tóm tắt lớp học phần">
                <article className="qbank-summary__metric qbank-summary__metric--blue">
                    <span className="qbank-summary__icon" aria-hidden="true">
                        <BookOpen size={18} />
                    </span>
                    <div>
                        <span>Lớp học phần phụ trách</span>
                        <strong>{totalClasses}</strong>
                    </div>
                </article>

                <article className="qbank-summary__metric qbank-summary__metric--green">
                    <span className="qbank-summary__icon" aria-hidden="true">
                        <Users size={18} />
                    </span>
                    <div>
                        <span>Tổng số sinh viên</span>
                        <strong>{totalStudents}</strong>
                    </div>
                </article>

                <article className="qbank-summary__metric qbank-summary__metric--amber">
                    <span className="qbank-summary__icon" aria-hidden="true">
                        <CheckCircle2 size={18} />
                    </span>
                    <div>
                        <span>Tài khoản thi kích hoạt</span>
                        <strong>{totalLinked}</strong>
                    </div>
                </article>

                <div className="qbank-summary__readiness">
                    <div>
                        <span>
                            <CheckCircle2 size={14} /> Lớp đang hoạt động
                        </span>
                        <strong>{activePercent}%</strong>
                    </div>
                    <div
                        className="qbank-summary__track"
                        role="progressbar"
                        aria-valuenow={activePercent}
                        aria-valuemin="0"
                        aria-valuemax="100"
                    >
                        <span style={{ width: `${activePercent}%` }} />
                    </div>
                    <small>{activeCount}/{totalClasses} lớp đang mở dự thi</small>
                </div>
            </section>

            {/* Workspace: Inline Toolbar & Filter matching Course List CLO tab */}
            <section className="qbank-workspace" aria-label="Danh sách lớp học phần">
                <header className="qbank-toolbar qbank-toolbar--inline class-toolbar">
                    <div className="qbank-toolbar__intro">
                        <span className="qbank-toolbar__icon" aria-hidden="true">
                            <SlidersHorizontal size={17} />
                        </span>
                        <div className="qbank-toolbar__title-wrap">
                            <strong>Danh sách lớp học phần</strong>
                            <span className="qbank-count-pill">{classes.length} kết quả</span>
                        </div>
                    </div>

                    <div className="qbank-toolbar__controls class-toolbar__controls">
                        <label className="qbank-search class-filter-search" style={{ width: '220px' }}>
                            <span className="sr-only">Tìm kiếm</span>
                            <Search size={15} aria-hidden="true" />
                            <input
                                type="search"
                                placeholder="Tìm mã lớp, tên lớp, phòng..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                            />
                        </label>

                        <select
                            className="qbank-select class-filter-select class-filter-select--semester"
                            style={{ width: '150px' }}
                            value={selectedSemester}
                            onChange={(e) => setSelectedSemester(e.target.value)}
                            aria-label="Lọc theo học kỳ"
                        >
                            <option value="">Tất cả học kỳ</option>
                            {semesters.map((s) => (
                                <option key={s.id} value={s.id}>
                                    {formatSemesterLabel(s)}
                                </option>
                            ))}
                        </select>

                        <select
                            className="qbank-select class-filter-select class-filter-select--course"
                            style={{ width: '160px' }}
                            value={selectedCourse}
                            onChange={(e) => setSelectedCourse(e.target.value)}
                            aria-label="Lọc theo học phần"
                        >
                            <option value="">Tất cả học phần</option>
                            {courses.map((c) => (
                                <option key={c.id} value={c.id}>
                                    [{c.code}] {c.name}
                                </option>
                            ))}
                        </select>

                        <select
                            className="qbank-select class-filter-select class-filter-select--status"
                            style={{ width: '130px' }}
                            value={selectedStatus}
                            onChange={(e) => setSelectedStatus(e.target.value)}
                            aria-label="Lọc theo trạng thái"
                        >
                            <option value="">Tất cả trạng thái</option>
                            <option value="active">Đang mở</option>
                            <option value="completed">Đã kết thúc</option>
                        </select>

                        {hasActiveFilters && (
                            <button
                                type="button"
                                className="qbank-clear-filters class-filter-clear"
                                onClick={handleClearFilters}
                                title="Xóa các bộ lọc đang áp dụng"
                            >
                                <X size={14} />
                                <span>Xóa lọc</span>
                            </button>
                        )}

                        <div className="clo-view-switcher" role="group" aria-label="Kiểu hiển thị">
                            <button
                                type="button"
                                className={`clo-view-btn ${viewMode === 'table' ? 'is-active' : ''}`}
                                onClick={() => setViewMode('table')}
                                title="Chế độ bảng (tối ưu mật độ)"
                                aria-pressed={viewMode === 'table'}
                            >
                                <LayoutList size={16} />
                            </button>
                            <button
                                type="button"
                                className={`clo-view-btn ${viewMode === 'cards' ? 'is-active' : ''}`}
                                onClick={() => setViewMode('cards')}
                                title="Chế độ lưới thẻ"
                                aria-pressed={viewMode === 'cards'}
                            >
                                <LayoutGrid size={16} />
                            </button>
                        </div>
                    </div>
                </header>

                {loading ? (
                    <div style={{ padding: '48px 16px' }}>
                        <TeacherState icon={Loader2} title="Đang tải danh sách lớp học phần..." spinning />
                    </div>
                ) : error ? (
                    <div style={{ padding: '32px 16px' }}>
                        <TeacherState icon={AlertTriangle} title="Không tải được dữ liệu" description={error} tone="danger" />
                    </div>
                ) : classes.length === 0 ? (
                    <div className="portal-empty-state clo-empty-state">
                        <GraduationCap size={40} className="clo-empty-icon" />
                        <h4>{hasActiveFilters ? 'Không tìm thấy lớp học phần phù hợp' : 'Chưa được phân công lớp học phần giảng dạy'}</h4>
                        <p>
                            {hasActiveFilters
                                ? 'Thử xóa các điều kiện tìm kiếm hoặc đổi học kỳ / học phần đang lọc.'
                                : 'Tài khoản của bạn hiện chưa được Phòng Đào tạo & Khảo thí phân công phụ trách giảng dạy lớp học phần nào trong học kỳ này.'}
                        </p>
                        {hasActiveFilters && (
                            <button type="button" className="teacher-btn-secondary" onClick={handleClearFilters}>
                                <X size={14} />
                                <span>Xóa các bộ lọc</span>
                            </button>
                        )}
                    </div>
                ) : viewMode === 'table' ? (
                    /* Table View: Maximum density matching CLO / QBank table */
                    <div className="clo-table-container">
                        <table className="clo-clos-table" aria-label="Danh sách lớp học phần">
                            <thead>
                                <tr>
                                    <th style={{ width: '110px', textAlign: 'left' }}>Mã lớp</th>
                                    <th style={{ textAlign: 'left' }}>Tên lớp học phần</th>
                                    <th style={{ width: '220px', textAlign: 'left' }}>Học phần trực thuộc</th>
                                    <th style={{ width: '160px', textAlign: 'left' }}>Học kỳ & Phòng</th>
                                    <th style={{ width: '90px', textAlign: 'center' }}>Sĩ số</th>
                                    <th style={{ width: '130px', textAlign: 'center' }}>Tài khoản thi</th>
                                    <th style={{ width: '100px', textAlign: 'center' }}>Trạng thái</th>
                                    <th className="qbank-actions-col" style={{ width: '170px', textAlign: 'right' }}>Thao tác</th>
                                </tr>
                            </thead>
                            <tbody>
                                {classes.map((cls) => {
                                    const linkPercent =
                                        cls.student_count > 0
                                            ? Math.round(((cls.linked_students_count || 0) / cls.student_count) * 100)
                                            : 0;

                                    return (
                                        <tr key={cls.id} className="qbank-question-row clo-row-interactive">
                                            <td style={{ textAlign: 'left' }}>
                                                <span className="clo-code-pill">{cls.class_code}</span>
                                            </td>
                                            <td style={{ textAlign: 'left' }}>
                                                <div className="clo-course-main-cell">
                                                    <button
                                                        type="button"
                                                        className="clo-table-course-title"
                                                        onClick={() => setDetailModal({ isOpen: true, classId: cls.id })}
                                                        title="Mở chi tiết lớp học phần và danh sách sinh viên"
                                                    >
                                                        {cls.class_name}
                                                    </button>
                                                    {cls.schedule_desc && (
                                                        <span className="clo-table-course-subtitle">{cls.schedule_desc}</span>
                                                    )}
                                                </div>
                                            </td>
                                            <td style={{ textAlign: 'left' }}>
                                                <div className="qbank-course-tag" title={cls.course_name}>
                                                    <span className="qbank-course-code">[{cls.course_code}]</span>
                                                    <span className="qbank-course-name">{cls.course_name}</span>
                                                </div>
                                            </td>
                                            <td style={{ textAlign: 'left' }}>
                                                <div style={{ fontWeight: 600, color: '#1e293b', fontSize: '12.5px' }}>{cls.semester_name}</div>
                                                <span className="class-subtitle" style={{ fontSize: '11px', color: '#64748b' }}>
                                                    {cls.room ? `Phòng ${cls.room}` : 'Chưa xếp phòng'}
                                                </span>
                                            </td>
                                            <td style={{ textAlign: 'center' }}>
                                                <span className="clo-count-badge clo-count-badge--clos">
                                                    <strong>{cls.student_count || 0}</strong> SV
                                                </span>
                                            </td>
                                            <td style={{ textAlign: 'center' }}>
                                                <span className={`class-count-badge ${linkPercent >= 80 ? 'class-count-badge--linked' : 'class-count-badge--unlinked'}`}>
                                                    {cls.linked_students_count || 0} ({linkPercent}%)
                                                </span>
                                            </td>
                                            <td style={{ textAlign: 'center' }}>
                                                <span className={`clo-status-tag ${cls.status === 'active' ? 'is-active' : 'is-archived'}`}>
                                                    {cls.status === 'active' ? 'Đang mở' : 'Đã kết thúc'}
                                                </span>
                                            </td>
                                            <td style={{ textAlign: 'right' }}>
                                                <div className="qbank-actions clo-table-actions">
                                                    <button
                                                        type="button"
                                                        className="clo-btn-detail"
                                                        onClick={() => setDetailModal({ isOpen: true, classId: cls.id })}
                                                        title="Xem danh sách sinh viên và bảng điểm CLO"
                                                    >
                                                        DS Sinh viên &amp; Điểm
                                                        <ArrowRight size={13} />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                ) : (
                    /* Cards Grid View: Matches CLO Cards layout */
                    <div className="clo-course-grid-compact">
                        {classes.map((cls) => {
                            const linkPercent =
                                cls.student_count > 0
                                    ? Math.round(((cls.linked_students_count || 0) / cls.student_count) * 100)
                                    : 0;

                            return (
                                <div key={cls.id} className="clo-card-compact">
                                    <div className="clo-card-compact__head">
                                        <span className="clo-code-pill">{cls.class_code}</span>
                                        <span className={`clo-status-tag ${cls.status === 'active' ? 'is-active' : 'is-archived'}`}>
                                            {cls.status === 'active' ? 'Đang mở' : 'Đã kết thúc'}
                                        </span>
                                    </div>

                                    <div className="clo-card-compact__body">
                                        <h3
                                            className="clo-card-compact__title"
                                            onClick={() => setDetailModal({ isOpen: true, classId: cls.id })}
                                            title="Mở chi tiết lớp học phần"
                                        >
                                            {cls.class_name}
                                        </h3>
                                        <p className="clo-card-compact__sub">
                                            [{cls.course_code}] {cls.course_name}
                                        </p>

                                        <div className="clo-card-compact__meta-row">
                                            <span className="clo-meta-tag">
                                                <Calendar size={13} /> {cls.semester_name}
                                            </span>
                                            {cls.room && (
                                                <span className="clo-meta-tag">
                                                    <MapPin size={13} /> {cls.room}
                                                </span>
                                            )}
                                            <span className="clo-meta-tag clo-meta-tag--clo">
                                                <Users size={13} /> {cls.student_count || 0} SV
                                            </span>
                                            <span className="clo-meta-tag clo-meta-tag--comp">
                                                <CheckCircle2 size={13} /> {cls.linked_students_count || 0} Đã liên kết ({linkPercent}%)
                                            </span>
                                        </div>
                                    </div>

                                    <div className="clo-card-compact__footer">
                                        <span style={{ fontSize: 11.5, color: '#64748b', fontWeight: 500 }}>
                                            Giảng viên phụ trách
                                        </span>

                                        <button
                                            type="button"
                                            className="clo-btn-detail"
                                            onClick={() => setDetailModal({ isOpen: true, classId: cls.id })}
                                        >
                                            DS Sinh viên &amp; Điểm
                                            <ArrowRight size={13} />
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </section>

            <ClassDetailModal
                isOpen={detailModal.isOpen}
                classId={detailModal.classId}
                canManageRoster={false}
                onClose={() => setDetailModal({ isOpen: false, classId: null })}
                onClassUpdated={loadClasses}
            />
        </section>
    );
}
