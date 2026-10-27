import { useState, useEffect, useCallback, useMemo } from 'react';
import {
    Calendar,
    Layers,
    Plus,
    Trash2,
    Edit3,
    BookOpen,
    GraduationCap,
    SlidersHorizontal,
    Search,
    UserCheck,
    X,
    Target,
    RotateCcw,
} from 'lucide-react';
import { toast } from 'react-toastify';
import {
    getAdminSemesters,
    deleteAdminSemester,
    getCourseAssignments,
    removeCourseAssignment,
    getAdminClasses,
    deleteAdminClass,
    getAdminCourses,
    deleteAdminCourse,
    restoreAdminCourse,
    formatSemesterLabel,
} from '../api/adminAcademicApi';
// eslint-disable-next-line no-restricted-imports
import CourseDetailView from '@/features/teacher/course-outcomes/ui/CourseDetailView';
import AdminCourseModal from './AdminCourseModal';
import AdminClassModal from './AdminClassModal';
import SemesterModal from './SemesterModal';
import AssignTeacherModal from './AssignTeacherModal';
import ReassignTeacherModal from './ReassignTeacherModal';
import { formatNumber, formatDate, getInitial } from '@/features/admin/shared/lib/format';
import { LoadingBlock, EmptyBlock } from '@/features/admin/shared/ui/blocks';
import ConfirmModal from '@/shared/ui/ConfirmModal';
// eslint-disable-next-line no-restricted-imports
import '@/features/teacher/course-outcomes/ui/CourseOutcomes.css';
import './AdminAcademic.css';

export default function AdminAcademicPanel() {
    const [subTab, setSubTab] = useState('semesters'); // 'semesters' | 'courses' | 'classes' | 'assignments'
    const [selectedCourseId, setSelectedCourseId] = useState(null);
    const [courseModalOpen, setCourseModalOpen] = useState(false);
    const [editingCourse, setEditingCourse] = useState(null);

    const [classModal, setClassModal] = useState({ isOpen: false, editingClass: null });

    const [semesters, setSemesters] = useState([]);
    const [courses, setCourses] = useState([]);
    const [assignments, setAssignments] = useState([]);
    const [masterClasses, setMasterClasses] = useState([]);
    const [loading, setLoading] = useState(true);
    const [assignmentsLoading, setAssignmentsLoading] = useState(false);
    const [classesLoading, setClassesLoading] = useState(false);

    // Filter states for Courses
    const [searchCourse, setSearchCourse] = useState('');
    const [courseTermFilter, setCourseTermFilter] = useState('');
    const [courseStatusFilter, setCourseStatusFilter] = useState('all');

    // Filter states for Semesters
    const [searchSemester, setSearchSemester] = useState('');
    const [semesterStatusFilter, setSemesterStatusFilter] = useState('all');

    // Filter states for Master Classes
    const [selectedClassSemesterId, setSelectedClassSemesterId] = useState('');
    const [selectedClassCourseId, setSelectedClassCourseId] = useState('');
    const [searchClass, setSearchClass] = useState('');

    // Filter states for Assignments
    const [selectedAssignmentCourseId, setSelectedAssignmentCourseId] = useState('');
    const [selectedAssignmentSemesterId, setSelectedAssignmentSemesterId] = useState('');
    const [searchAssignment, setSearchAssignment] = useState('');

    // Modals
    const [semesterModal, setSemesterModal] = useState({ isOpen: false, editingSemester: null });
    const [assignModal, setAssignModal] = useState({ isOpen: false });
    const [reassignModal, setReassignModal] = useState({ isOpen: false, targetClass: null });

    // Confirm Delete Modals
    const [deleteTargetCourse, setDeleteTargetCourse] = useState(null);
    const [isForceCourseDelete, setIsForceCourseDelete] = useState(false);
    const [deleteTargetClass, setDeleteTargetClass] = useState(null);
    const [deleteTargetSemester, setDeleteTargetSemester] = useState(null);
    const [deleteTargetAssignment, setDeleteTargetAssignment] = useState(null);
    const [deleting, setDeleting] = useState(false);

    // Course management handlers for Admin
    const handleAddCourse = () => {
        setEditingCourse(null);
        setCourseModalOpen(true);
    };

    const handleEditCourse = (course) => {
        setEditingCourse(course);
        setCourseModalOpen(true);
    };

    // Fetch Semesters & Courses & Master Classes
    const loadCoreData = useCallback(async () => {
        setLoading(true);
        try {
            const [semRes, coursesRes, classesRes] = await Promise.all([
                getAdminSemesters(),
                getAdminCourses(),
                getAdminClasses(),
            ]);
            const semList = semRes.semesters || semRes || [];
            const courseList = coursesRes.courses || coursesRes.data || (Array.isArray(coursesRes) ? coursesRes : []);
            const classList = classesRes.classes || classesRes || [];
            setSemesters(semList);
            setCourses(courseList);
            setMasterClasses(classList);

            if (courseList.length > 0 && !selectedAssignmentCourseId) {
                setSelectedAssignmentCourseId(String(courseList[0].id));
            }
        } catch (err) {
            toast.error(err.message || 'Không thể tải dữ liệu đào tạo.');
        } finally {
            setLoading(false);
        }
    }, [selectedAssignmentCourseId]);

    useEffect(() => {
        loadCoreData();
    }, [loadCoreData]);

    // Load master classes
    const loadMasterClasses = useCallback(async () => {
        setClassesLoading(true);
        try {
            const res = await getAdminClasses({
                semester_id: selectedClassSemesterId || undefined,
                course_id: selectedClassCourseId || undefined,
                search: searchClass.trim() || undefined,
            });
            setMasterClasses(res.classes || res || []);
        } catch (err) {
            console.error('Failed to load master classes:', err);
        } finally {
            setClassesLoading(false);
        }
    }, [selectedClassSemesterId, selectedClassCourseId, searchClass]);

    useEffect(() => {
        if (subTab === 'classes') {
            loadMasterClasses();
        }
    }, [subTab, loadMasterClasses]);

    // Load assignments when course or semester filter changes
    const loadAssignments = useCallback(async () => {
        if (!selectedAssignmentCourseId) return;
        setAssignmentsLoading(true);
        try {
            const res = await getCourseAssignments(
                selectedAssignmentCourseId,
                selectedAssignmentSemesterId || null
            );
            setAssignments(res.assignments || res || []);
        } catch (err) {
            console.error('Failed to load assignments:', err);
        } finally {
            setAssignmentsLoading(false);
        }
    }, [selectedAssignmentCourseId, selectedAssignmentSemesterId]);

    useEffect(() => {
        if (subTab === 'assignments') {
            loadAssignments();
        }
    }, [subTab, loadAssignments]);

    // Confirmation delete course (handles soft-archive and permanent deletion)
    const handleConfirmDeleteCourse = async () => {
        if (!deleteTargetCourse) return;
        setDeleting(true);
        try {
            const res = await deleteAdminCourse(deleteTargetCourse.id, isForceCourseDelete);
            if (res?.archived) {
                toast.info(res.message || `Học phần [${deleteTargetCourse.code}] đã được chuyển sang trạng thái Đã khóa (Lưu trữ) để bảo vệ lịch sử đào tạo.`);
            } else {
                toast.success(res?.message || `Đã xóa học phần [${deleteTargetCourse.code}] thành công.`);
            }
            setDeleteTargetCourse(null);
            setIsForceCourseDelete(false);
            if (selectedCourseId === deleteTargetCourse.id) {
                setSelectedCourseId(null);
            }
            loadCoreData();
        } catch (err) {
            toast.error(err.message || 'Không thể xóa học phần này.');
        } finally {
            setDeleting(false);
        }
    };

    // Restore (unlock) an archived course
    const handleRestoreCourse = async (course) => {
        try {
            await restoreAdminCourse(course.id);
            toast.success(`Đã mở khóa học phần [${course.code}] thành công!`);
            loadCoreData();
        } catch (err) {
            toast.error(err.message || 'Không thể mở khóa học phần này.');
        }
    };

    // Confirmation delete class
    const handleConfirmDeleteClass = async () => {
        if (!deleteTargetClass) return;
        setDeleting(true);
        try {
            await deleteAdminClass(deleteTargetClass.id);
            toast.success(`Đã xóa lớp học phần ${deleteTargetClass.class_code} thành công.`);
            setDeleteTargetClass(null);
            loadMasterClasses();
            loadCoreData();
        } catch (err) {
            toast.error(err.message || 'Không thể xóa lớp học phần này.');
        } finally {
            setDeleting(false);
        }
    };

    // Confirmation delete semester
    const handleConfirmDeleteSemester = async () => {
        if (!deleteTargetSemester) return;
        setDeleting(true);
        try {
            await deleteAdminSemester(deleteTargetSemester.id);
            toast.success(`Đã xóa học kỳ ${deleteTargetSemester.code} thành công.`);
            setDeleteTargetSemester(null);
            loadCoreData();
        } catch (err) {
            toast.error(err.message || 'Không thể xóa học kỳ này.');
        } finally {
            setDeleting(false);
        }
    };

    // Confirmation remove assignment
    const handleConfirmRemoveAssignment = async () => {
        if (!deleteTargetAssignment) return;
        setDeleting(true);
        try {
            await removeCourseAssignment(deleteTargetAssignment.id);
            toast.success('Đã hủy phân công giảng viên thành công.');
            setDeleteTargetAssignment(null);
            loadAssignments();
            loadCoreData();
        } catch (err) {
            toast.error(err.message || 'Không thể hủy phân công này.');
        } finally {
            setDeleting(false);
        }
    };

    // Filtered data for Courses
    const filteredCourses = useMemo(() => {
        return courses.filter((c) => {
            const matchSearch =
                !searchCourse.trim() ||
                c.code.toLowerCase().includes(searchCourse.toLowerCase()) ||
                c.name.toLowerCase().includes(searchCourse.toLowerCase()) ||
                (c.name_en && c.name_en.toLowerCase().includes(searchCourse.toLowerCase()));

            const matchTerm =
                !courseTermFilter ||
                c.academic_term === courseTermFilter ||
                c.academic_term_name === courseTermFilter;

            const matchStatus =
                courseStatusFilter === 'all' ||
                (courseStatusFilter === 'active' && c.status === 'active') ||
                (courseStatusFilter === 'archived' && c.status === 'archived');

            return matchSearch && matchTerm && matchStatus;
        });
    }, [courses, searchCourse, courseTermFilter, courseStatusFilter]);

    // Available terms from courses
    const availableTerms = useMemo(() => {
        const terms = new Set();
        courses.forEach((c) => {
            const term = c.academic_term_name || c.academic_term;
            if (term) terms.add(term);
        });
        return Array.from(terms);
    }, [courses]);

    // Filtered data for Semesters
    const filteredSemesters = useMemo(() => {
        return semesters.filter((sem) => {
            const matchSearch =
                !searchSemester.trim() ||
                sem.code.toLowerCase().includes(searchSemester.toLowerCase()) ||
                sem.name.toLowerCase().includes(searchSemester.toLowerCase()) ||
                sem.academic_year.toLowerCase().includes(searchSemester.toLowerCase());

            const matchStatus =
                semesterStatusFilter === 'all' ||
                (semesterStatusFilter === 'active' && sem.is_active) ||
                (semesterStatusFilter === 'inactive' && !sem.is_active);

            return matchSearch && matchStatus;
        });
    }, [semesters, searchSemester, semesterStatusFilter]);

    // Filtered data for Assignments
    const filteredAssignments = useMemo(() => {
        if (!searchAssignment.trim()) return assignments;
        const q = searchAssignment.toLowerCase();
        return assignments.filter(
            (a) =>
                a.teacher_name.toLowerCase().includes(q) ||
                (a.teacher_email && a.teacher_email.toLowerCase().includes(q)) ||
                (a.semester_code && a.semester_code.toLowerCase().includes(q))
        );
    }, [assignments, searchAssignment]);

    // Filter active flags
    const hasCourseFilters = Boolean(searchCourse.trim() || courseTermFilter || courseStatusFilter !== 'all');
    const hasSemesterFilters = Boolean(searchSemester.trim() || semesterStatusFilter !== 'all');
    const hasClassFilters = Boolean(searchClass.trim() || selectedClassSemesterId || selectedClassCourseId);
    const hasAssignmentFilters = Boolean(searchAssignment.trim() || selectedAssignmentSemesterId);

    // Aggregated stats
    const totalClassesFromSemesters = semesters.reduce((sum, s) => sum + (Number(s.classes_count ?? s.class_count) || 0), 0);
    const totalClassesCount = masterClasses.length || totalClassesFromSemesters;
    const totalAssignmentsFromSemesters = semesters.reduce((sum, s) => sum + (Number(s.assignments_count ?? s.assignment_count) || 0), 0);
    const totalAssignmentsCount = totalAssignmentsFromSemesters || assignments.length;
    const totalClosCount = courses.reduce((sum, c) => sum + Number(c.clos_count ?? c.active_clo_count ?? 0), 0);

    return (
        <section className="admin-academic-panel" aria-label="Quản lý đào tạo và học phần">
            {/* Top Stat Grid: Compact, Balanced & Professional */}
            <div className="admin-academic-stat-grid">
                <div className="admin-academic-stat admin-academic-stat--violet">
                    <div className="admin-academic-stat__info">
                        <span className="admin-academic-stat__label">Học phần đào tạo</span>
                        <strong className="admin-academic-stat__value">{formatNumber(courses.length)}</strong>
                    </div>
                    <div className="admin-academic-stat__icon admin-academic-stat__icon--violet">
                        <BookOpen size={18} />
                    </div>
                </div>

                <div className="admin-academic-stat admin-academic-stat--amber">
                    <div className="admin-academic-stat__info">
                        <span className="admin-academic-stat__label">Chuẩn đầu ra CLO</span>
                        <strong className="admin-academic-stat__value">{formatNumber(totalClosCount)}</strong>
                    </div>
                    <div className="admin-academic-stat__icon admin-academic-stat__icon--amber">
                        <Target size={18} />
                    </div>
                </div>

                <div className="admin-academic-stat admin-academic-stat--blue">
                    <div className="admin-academic-stat__info">
                        <span className="admin-academic-stat__label">Học kỳ & Năm học</span>
                        <strong className="admin-academic-stat__value">{formatNumber(semesters.length)}</strong>
                    </div>
                    <div className="admin-academic-stat__icon admin-academic-stat__icon--blue">
                        <Calendar size={18} />
                    </div>
                </div>

                <div className="admin-academic-stat admin-academic-stat--green">
                    <div className="admin-academic-stat__info">
                        <span className="admin-academic-stat__label">Lớp học phần toàn trường</span>
                        <strong className="admin-academic-stat__value">{formatNumber(totalClassesCount || masterClasses.length)}</strong>
                    </div>
                    <div className="admin-academic-stat__icon admin-academic-stat__icon--green">
                        <Layers size={18} />
                    </div>
                </div>
            </div>

            {/* Segmented Sub-tabs Navigation */}
            <div className="admin-academic-tabs-wrapper">
                <nav className="admin-academic-tabs" role="tablist" aria-label="Các phân hệ quản lý đào tạo">
                    <button
                        type="button"
                        role="tab"
                        aria-selected={subTab === 'semesters'}
                        className={`admin-academic-tab ${subTab === 'semesters' ? 'is-active' : ''}`}
                        onClick={() => setSubTab('semesters')}
                    >
                        <Calendar size={14} />
                        <span>Học kỳ & Năm học</span>
                        <span className="admin-academic-tab__badge">{semesters.length}</span>
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={subTab === 'courses'}
                        className={`admin-academic-tab ${subTab === 'courses' ? 'is-active' : ''}`}
                        onClick={() => {
                            if (subTab !== 'courses') {
                                setSubTab('courses');
                                setSelectedCourseId(null);
                            }
                        }}
                    >
                        <BookOpen size={14} />
                        <span>Học phần & Chuẩn đầu ra (CLO)</span>
                        <span className="admin-academic-tab__badge">{courses.length}</span>
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={subTab === 'classes'}
                        className={`admin-academic-tab ${subTab === 'classes' ? 'is-active' : ''}`}
                        onClick={() => setSubTab('classes')}
                    >
                        <Layers size={14} />
                        <span>Lớp học phần & Điều chuyển</span>
                        <span className="admin-academic-tab__badge">{totalClassesCount || masterClasses.length}</span>
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={subTab === 'assignments'}
                        className={`admin-academic-tab ${subTab === 'assignments' ? 'is-active' : ''}`}
                        onClick={() => setSubTab('assignments')}
                    >
                        <GraduationCap size={14} />
                        <span>Phân công Giảng viên</span>
                        <span className="admin-academic-tab__badge">{totalAssignmentsCount || assignments.length}</span>
                    </button>
                </nav>
            </div>

            {/* SUBTAB 0: COURSES & CLO CATALOG */}
            {subTab === 'courses' && (
                selectedCourseId ? (
                    <div className="admin-academic-detail-box">
                        <CourseDetailView
                            courseId={selectedCourseId}
                            breadcrumbParent="Danh mục học phần"
                            onBack={() => {
                                setSelectedCourseId(null);
                                loadCoreData();
                            }}
                        />
                    </div>
                ) : (
                    <section className="admin-academic-workspace" aria-label="Danh mục học phần chuẩn của trường">
                        <header className="admin-academic-toolbar">
                            <div className="admin-academic-toolbar__intro">
                                <span className="admin-academic-toolbar__icon" aria-hidden="true">
                                    <BookOpen size={16} />
                                </span>
                                <div className="admin-academic-toolbar__title-wrap">
                                    <strong>Danh mục học phần</strong>
                                    <span className="admin-academic-count-pill">{formatNumber(filteredCourses.length)} học phần</span>
                                </div>
                            </div>

                            <div className="admin-academic-toolbar__controls">
                                <div className="admin-academic-search">
                                    <Search size={14} aria-hidden="true" />
                                    <input
                                        type="search"
                                        value={searchCourse}
                                        onChange={(e) => setSearchCourse(e.target.value)}
                                        placeholder="Tìm mã, tên học phần..."
                                        aria-label="Tìm kiếm học phần"
                                    />
                                </div>

                                <select
                                    className="admin-academic-select admin-academic-select--semester"
                                    value={courseTermFilter}
                                    onChange={(e) => setCourseTermFilter(e.target.value)}
                                    aria-label="Lọc theo học kỳ áp dụng"
                                >
                                    <option value="">Tất cả học kỳ</option>
                                    {availableTerms.map((term) => (
                                        <option key={term} value={term}>
                                            {term}
                                        </option>
                                    ))}
                                </select>

                                <select
                                    className="admin-academic-select admin-academic-select--status"
                                    value={courseStatusFilter}
                                    onChange={(e) => setCourseStatusFilter(e.target.value)}
                                    aria-label="Lọc theo trạng thái học phần"
                                >
                                    <option value="all">Tất cả trạng thái</option>
                                    <option value="active">Đang áp dụng</option>
                                    <option value="archived">Đã khóa</option>
                                </select>

                                {hasCourseFilters && (
                                    <button
                                        type="button"
                                        className="admin-academic-clear-btn"
                                        onClick={() => {
                                            setSearchCourse('');
                                            setCourseTermFilter('');
                                            setCourseStatusFilter('all');
                                        }}
                                        title="Xóa bộ lọc"
                                    >
                                        <X size={13} />
                                        <span>Xóa lọc</span>
                                    </button>
                                )}

                                <button
                                    type="button"
                                    className="admin-academic-btn-primary"
                                    onClick={handleAddCourse}
                                >
                                    <Plus size={15} />
                                    <span>Thêm học phần mới</span>
                                </button>
                            </div>
                        </header>

                        {loading ? (
                            <LoadingBlock
                                label="Đang tải danh mục học phần chuẩn..."
                                subLabel="Đang kiểm tra số tín chỉ, chuẩn đầu ra CLO và học kỳ áp dụng..."
                            />
                        ) : filteredCourses.length === 0 ? (
                            <EmptyBlock
                                icon={BookOpen}
                                title="Chưa có học phần nào"
                                description={searchCourse ? 'Không có học phần nào phù hợp với bộ lọc.' : 'Bấm nút "Thêm học phần mới" để thiết lập mã môn, tên môn và số tín chỉ.'}
                            />
                        ) : (
                            <div className="admin-academic-table-wrap">
                                <table className="admin-academic-table" aria-label="Bảng danh mục học phần">
                                    <thead>
                                        <tr>
                                            <th style={{ width: '130px' }}>Mã học phần</th>
                                            <th>Tên học phần</th>
                                            <th style={{ width: '100px', textAlign: 'center' }}>Số tín chỉ</th>
                                            <th style={{ width: '170px' }}>Học kỳ áp dụng</th>
                                            <th style={{ width: '140px', textAlign: 'center' }}>Chuẩn đầu ra</th>
                                            <th style={{ width: '120px', textAlign: 'center' }}>Trạng thái</th>
                                            <th style={{ width: '110px', textAlign: 'center' }}>Thao tác</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {filteredCourses.map((c) => (
                                            <tr key={c.id}>
                                                <td>
                                                    <span className="admin-academic-code-pill">{c.code}</span>
                                                </td>
                                                <td>
                                                    <strong style={{ color: '#0f172a', fontWeight: 650 }}>{c.name}</strong>
                                                    {c.name_en && (
                                                        <span style={{ display: 'block', fontSize: '11.5px', color: '#64748b' }}>
                                                            {c.name_en}
                                                        </span>
                                                    )}
                                                </td>
                                                <td style={{ textAlign: 'center' }}>
                                                    <span className="admin-academic-badge admin-academic-badge--neutral">
                                                        <strong>{c.credits || 3}</strong> tín chỉ
                                                    </span>
                                                </td>
                                                <td style={{ color: '#334155', fontSize: '12.5px' }}>
                                                    {c.academic_term_name || c.academic_term ? (
                                                        <div>
                                                            <span style={{ fontWeight: 550, color: '#1e293b' }}>
                                                                {c.academic_term_name || c.academic_term}
                                                            </span>
                                                            {c.academic_term && c.academic_term_name && c.academic_term !== c.academic_term_name && (
                                                                <span style={{ display: 'block', fontSize: '11px', color: '#64748b' }}>
                                                                    {c.academic_term}
                                                                </span>
                                                            )}
                                                        </div>
                                                    ) : (
                                                        <span style={{ color: '#94a3b8' }}>Chưa thiết lập</span>
                                                    )}
                                                </td>
                                                <td style={{ textAlign: 'center' }}>
                                                    <button
                                                        type="button"
                                                        className="admin-academic-badge admin-academic-badge--primary"
                                                        style={{ cursor: 'pointer', border: '1px solid #bfdbfe' }}
                                                        onClick={() => setSelectedCourseId(c.id)}
                                                        title="Bấm để xem và quản lý các chuẩn đầu ra CLO của học phần này"
                                                    >
                                                        <strong>{Number(c.clos_count ?? c.active_clo_count ?? 0)}</strong> CLO &raquo;
                                                    </button>
                                                </td>
                                                <td style={{ textAlign: 'center' }}>
                                                    <span className={`admin-academic-status ${c.status === 'active' ? 'admin-academic-status--active' : 'admin-academic-status--inactive'}`}>
                                                        {c.status === 'active' ? 'Đang áp dụng' : 'Đã khóa'}
                                                    </span>
                                                </td>
                                                <td style={{ textAlign: 'center' }}>
                                                    <div className="admin-academic-actions">
                                                        <button
                                                            type="button"
                                                            className="admin-academic-icon-btn"
                                                            title="Quản lý Chuẩn đầu ra CLO & Đánh giá"
                                                            onClick={() => setSelectedCourseId(c.id)}
                                                            aria-label={`Chuẩn đầu ra ${c.code}`}
                                                        >
                                                            <Target size={14} />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className="admin-academic-icon-btn"
                                                            title="Chỉnh sửa học phần"
                                                            onClick={() => handleEditCourse(c)}
                                                            aria-label={`Sửa học phần ${c.code}`}
                                                        >
                                                            <Edit3 size={14} />
                                                        </button>
                                                        {c.status === 'archived' ? (
                                                            <>
                                                                <button
                                                                    type="button"
                                                                    className="admin-academic-icon-btn admin-academic-icon-btn--restore"
                                                                    title="Mở khóa học phần (Kích hoạt lại)"
                                                                    onClick={() => handleRestoreCourse(c)}
                                                                    aria-label={`Mở khóa ${c.code}`}
                                                                >
                                                                    <RotateCcw size={14} />
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    className="admin-academic-icon-btn admin-academic-icon-btn--permanent-danger"
                                                                    title="Xóa vĩnh viễn khỏi hệ thống"
                                                                    onClick={() => {
                                                                        setIsForceCourseDelete(true);
                                                                        setDeleteTargetCourse(c);
                                                                    }}
                                                                    aria-label={`Xóa vĩnh viễn ${c.code}`}
                                                                >
                                                                    <Trash2 size={14} />
                                                                </button>
                                                            </>
                                                        ) : (
                                                            <button
                                                                type="button"
                                                                className="admin-academic-icon-btn admin-academic-icon-btn--danger"
                                                                title="Khóa hoặc xóa học phần"
                                                                onClick={() => {
                                                                    setIsForceCourseDelete(false);
                                                                    setDeleteTargetCourse(c);
                                                                }}
                                                                aria-label={`Khóa hoặc xóa ${c.code}`}
                                                            >
                                                                <Trash2 size={14} />
                                                            </button>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </section>
                )
            )}

            {/* SUBTAB 1: SEMESTERS */}
            {subTab === 'semesters' && (
                <section className="admin-academic-workspace" aria-label="Danh sách học kỳ và năm học">
                    <header className="admin-academic-toolbar">
                        <div className="admin-academic-toolbar__intro">
                            <span className="admin-academic-toolbar__icon" aria-hidden="true">
                                <SlidersHorizontal size={16} />
                            </span>
                            <div className="admin-academic-toolbar__title-wrap">
                                <strong>Danh mục học kỳ</strong>
                                <span className="admin-academic-count-pill">{formatNumber(filteredSemesters.length)} kết quả</span>
                            </div>
                        </div>

                        <div className="admin-academic-toolbar__controls">
                            <div className="admin-academic-search">
                                <Search size={14} aria-hidden="true" />
                                <input
                                    type="search"
                                    value={searchSemester}
                                    onChange={(e) => setSearchSemester(e.target.value)}
                                    placeholder="Tìm mã, tên học kỳ, năm học..."
                                    aria-label="Tìm kiếm học kỳ"
                                />
                            </div>

                            <select
                                className="admin-academic-select admin-academic-select--status"
                                value={semesterStatusFilter}
                                onChange={(e) => setSemesterStatusFilter(e.target.value)}
                                aria-label="Lọc theo trạng thái học kỳ"
                            >
                                <option value="all">Tất cả trạng thái</option>
                                <option value="active">Đang kích hoạt</option>
                                <option value="inactive">Đã khóa</option>
                            </select>

                            {hasSemesterFilters && (
                                <button
                                    type="button"
                                    className="admin-academic-clear-btn"
                                    onClick={() => {
                                        setSearchSemester('');
                                        setSemesterStatusFilter('all');
                                    }}
                                    title="Xóa bộ lọc"
                                >
                                    <X size={13} />
                                    <span>Xóa lọc</span>
                                </button>
                            )}

                            <button
                                type="button"
                                className="admin-academic-btn-primary"
                                onClick={() => setSemesterModal({ isOpen: true, editingSemester: null })}
                            >
                                <Plus size={15} />
                                <span>Thêm học kỳ mới</span>
                            </button>
                        </div>
                    </header>

                    {loading ? (
                        <LoadingBlock
                            label="Đang tải danh sách học kỳ & năm học..."
                            subLabel="Đang tổng hợp thông tin năm học và số lớp đào tạo..."
                        />
                    ) : filteredSemesters.length === 0 ? (
                        <EmptyBlock
                            icon={Calendar}
                            title="Chưa có học kỳ nào"
                            description={searchSemester ? 'Không có học kỳ nào phù hợp với bộ lọc.' : 'Bấm nút "Thêm học kỳ mới" để bắt đầu thiết lập niên khóa đào tạo.'}
                        />
                    ) : (
                        <div className="admin-academic-table-wrap">
                            <table className="admin-academic-table" aria-label="Bảng danh mục học kỳ">
                                <thead>
                                    <tr>
                                        <th style={{ width: '130px' }}>Mã học kỳ</th>
                                        <th>Tên học kỳ</th>
                                        <th style={{ width: '110px' }}>Năm học</th>
                                        <th style={{ width: '170px' }}>Thời gian áp dụng</th>
                                        <th style={{ width: '110px', textAlign: 'center' }}>Lớp học phần</th>
                                        <th style={{ width: '110px', textAlign: 'center' }}>Phân công GV</th>
                                        <th style={{ width: '130px', textAlign: 'center' }}>Trạng thái</th>
                                        <th style={{ width: '90px', textAlign: 'center' }}>Thao tác</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filteredSemesters.map((sem) => (
                                        <tr key={sem.id}>
                                            <td>
                                                <span className="admin-academic-code-pill">{sem.code}</span>
                                            </td>
                                            <td>
                                                <strong style={{ color: '#0f172a', fontWeight: 650 }}>{sem.name}</strong>
                                            </td>
                                            <td>
                                                <span className="admin-academic-badge admin-academic-badge--neutral">
                                                    {sem.academic_year}
                                                </span>
                                            </td>
                                            <td style={{ color: '#64748b', fontSize: '12px' }}>
                                                {sem.start_date || sem.end_date ? (
                                                    <span>
                                                        {sem.start_date ? formatDate(sem.start_date) : '—'}
                                                        {' → '}
                                                        {sem.end_date ? formatDate(sem.end_date) : '—'}
                                                    </span>
                                                ) : (
                                                    <span style={{ color: '#94a3b8' }}>Chưa thiết lập</span>
                                                )}
                                            </td>
                                            <td style={{ textAlign: 'center' }}>
                                                <span className="admin-academic-badge admin-academic-badge--neutral">
                                                    <strong>{formatNumber(sem.classes_count ?? sem.class_count ?? 0)}</strong> lớp
                                                </span>
                                            </td>
                                            <td style={{ textAlign: 'center' }}>
                                                <span className="admin-academic-badge admin-academic-badge--neutral">
                                                    <strong>{formatNumber(sem.assignments_count ?? sem.assignment_count ?? 0)}</strong> GV
                                                </span>
                                            </td>
                                            <td style={{ textAlign: 'center' }}>
                                                <span className={`admin-academic-status ${sem.is_active ? 'admin-academic-status--active' : 'admin-academic-status--inactive'}`}>
                                                    {sem.is_active ? 'Đang kích hoạt' : 'Đã khóa'}
                                                </span>
                                            </td>
                                            <td style={{ textAlign: 'center' }}>
                                                <div className="admin-academic-actions">
                                                    <button
                                                        type="button"
                                                        className="admin-academic-icon-btn"
                                                        title="Chỉnh sửa học kỳ"
                                                        onClick={() => setSemesterModal({ isOpen: true, editingSemester: sem })}
                                                        aria-label={`Sửa học kỳ ${sem.code}`}
                                                    >
                                                        <Edit3 size={14} />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="admin-academic-icon-btn admin-academic-icon-btn--danger"
                                                        title="Xóa học kỳ"
                                                        onClick={() => setDeleteTargetSemester(sem)}
                                                        aria-label={`Xóa học kỳ ${sem.code}`}
                                                    >
                                                        <Trash2 size={14} />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>
            )}

            {/* SUBTAB 2: CLASSES MANAGEMENT & TEACHER ASSIGNMENT */}
            {subTab === 'classes' && (
                <section className="admin-academic-workspace" aria-label="Quản lý lớp học phần và phân công giảng viên">
                    <header className="admin-academic-toolbar">
                        <div className="admin-academic-toolbar__intro">
                            <span className="admin-academic-toolbar__icon" aria-hidden="true">
                                <Layers size={16} />
                            </span>
                            <div className="admin-academic-toolbar__title-wrap">
                                <strong>Lớp học phần toàn trường</strong>
                                <span className="admin-academic-count-pill">{formatNumber(masterClasses.length)} lớp</span>
                            </div>
                        </div>

                        <div className="admin-academic-toolbar__controls">
                            <div className="admin-academic-search">
                                <Search size={14} aria-hidden="true" />
                                <input
                                    type="search"
                                    value={searchClass}
                                    onChange={(e) => setSearchClass(e.target.value)}
                                    placeholder="Tìm mã lớp, tên lớp..."
                                    aria-label="Tìm kiếm lớp học phần"
                                />
                            </div>

                            <select
                                className="admin-academic-select admin-academic-select--semester"
                                value={selectedClassSemesterId}
                                onChange={(e) => setSelectedClassSemesterId(e.target.value)}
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
                                className="admin-academic-select admin-academic-select--course"
                                value={selectedClassCourseId}
                                onChange={(e) => setSelectedClassCourseId(e.target.value)}
                                aria-label="Lọc theo học phần"
                            >
                                <option value="">Tất cả học phần</option>
                                {courses.map((c) => (
                                    <option key={c.id} value={c.id}>
                                        [{c.code}] {c.name}
                                    </option>
                                ))}
                            </select>

                            {hasClassFilters && (
                                <button
                                    type="button"
                                    className="admin-academic-clear-btn"
                                    onClick={() => {
                                        setSearchClass('');
                                        setSelectedClassSemesterId('');
                                        setSelectedClassCourseId('');
                                    }}
                                    title="Xóa bộ lọc"
                                >
                                    <X size={13} />
                                    <span>Xóa lọc</span>
                                </button>
                            )}

                            <button
                                type="button"
                                className="admin-academic-btn-primary"
                                onClick={() => setClassModal({ isOpen: true, editingClass: null })}
                            >
                                <Plus size={15} />
                                <span>Tạo lớp học phần mới</span>
                            </button>
                        </div>
                    </header>

                    {classesLoading ? (
                        <LoadingBlock
                            label="Đang tải danh sách lớp học phần..."
                            subLabel="Đang tổng hợp sĩ số sinh viên và giảng viên phụ trách..."
                        />
                    ) : masterClasses.length === 0 ? (
                        <EmptyBlock
                            icon={Layers}
                            title="Chưa có lớp học phần nào"
                            description={hasClassFilters ? 'Không tìm thấy lớp học phần phù hợp với bộ lọc.' : 'Bấm nút "Tạo lớp học phần mới" để mở lớp và phân công giảng viên phụ trách.'}
                        />
                    ) : (
                        <div className="admin-academic-table-wrap">
                            <table className="admin-academic-table" aria-label="Bảng quản lý lớp học phần">
                                <thead>
                                    <tr>
                                        <th style={{ width: '120px' }}>Mã lớp</th>
                                        <th>Tên lớp học phần</th>
                                        <th style={{ width: '220px' }}>Học phần</th>
                                        <th style={{ width: '150px' }}>Học kỳ</th>
                                        <th style={{ width: '220px' }}>Giảng viên phụ trách</th>
                                        <th style={{ width: '110px', textAlign: 'center' }}>Sĩ số SV</th>
                                        <th style={{ width: '100px', textAlign: 'center' }}>Trạng thái</th>
                                        <th style={{ width: '110px', textAlign: 'center' }}>Thao tác</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {masterClasses.map((c) => {
                                        const linkPercent =
                                            c.student_count > 0
                                                ? Math.round(((c.linked_students_count || 0) / c.student_count) * 100)
                                                : 0;
                                        return (
                                            <tr key={c.id}>
                                                <td>
                                                    <span className="admin-academic-code-pill">{c.class_code}</span>
                                                </td>
                                                <td>
                                                    <strong style={{ color: '#0f172a', fontWeight: 650 }}>{c.class_name}</strong>
                                                    {(c.room || c.schedule_desc) && (
                                                        <span style={{ display: 'block', fontSize: '11.5px', color: '#64748b' }}>
                                                            {c.room ? `Phòng: ${c.room}` : ''}
                                                            {c.room && c.schedule_desc ? ' • ' : ''}
                                                            {c.schedule_desc ? c.schedule_desc : ''}
                                                        </span>
                                                    )}
                                                </td>
                                                <td>
                                                    <span className="admin-academic-code-pill" style={{ marginRight: '5px' }}>
                                                        {c.course_code}
                                                    </span>
                                                    <span style={{ fontSize: '12.5px', color: '#334155' }}>
                                                        {c.course_name}
                                                    </span>
                                                </td>
                                                <td style={{ fontSize: '12.5px', color: '#475569' }}>
                                                    {c.semester_name}
                                                </td>
                                                <td>
                                                    {c.teacher_name ? (
                                                        <div className="admin-academic-user-cell">
                                                            <div className="admin-academic-avatar" style={{ width: '28px', height: '28px', fontSize: '11px' }}>
                                                                {getInitial(c.teacher_name)}
                                                            </div>
                                                            <div className="admin-academic-user-meta">
                                                                <strong className="admin-academic-user-name" style={{ fontSize: '12.5px' }}>
                                                                    {c.teacher_name}
                                                                </strong>
                                                                <span className="admin-academic-user-email">
                                                                    {c.teacher_email || '—'}
                                                                </span>
                                                            </div>
                                                        </div>
                                                    ) : (
                                                        <span style={{ color: '#94a3b8', fontStyle: 'italic', fontSize: '12px' }}>
                                                            Chưa phân công
                                                        </span>
                                                    )}
                                                </td>
                                                <td style={{ textAlign: 'center' }}>
                                                    <span className="admin-academic-badge admin-academic-badge--neutral">
                                                        <strong>{formatNumber(c.student_count || 0)}</strong> SV
                                                    </span>
                                                    {c.student_count > 0 && (
                                                        <span style={{ display: 'block', fontSize: '10.5px', color: '#64748b', marginTop: '2px' }}>
                                                            {linkPercent}% đã nối
                                                        </span>
                                                    )}
                                                </td>
                                                <td style={{ textAlign: 'center' }}>
                                                    <span className={`admin-academic-status ${c.status === 'active' ? 'admin-academic-status--active' : 'admin-academic-status--inactive'}`}>
                                                        {c.status === 'active' ? 'Đang mở' : 'Đã đóng'}
                                                    </span>
                                                </td>
                                                <td style={{ textAlign: 'center' }}>
                                                    <div className="admin-academic-actions">
                                                        <button
                                                            type="button"
                                                            className="admin-academic-icon-btn"
                                                            title="Điều chuyển giảng viên phụ trách lớp"
                                                            onClick={() => setReassignModal({ isOpen: true, targetClass: c })}
                                                            aria-label={`Điều chuyển giảng viên lớp ${c.class_code}`}
                                                        >
                                                            <UserCheck size={14} />
                                                        </button>

                                                        <button
                                                            type="button"
                                                            className="admin-academic-icon-btn"
                                                            title="Chỉnh sửa lớp học phần"
                                                            onClick={() => setClassModal({ isOpen: true, editingClass: c })}
                                                            aria-label={`Sửa lớp ${c.class_code}`}
                                                        >
                                                            <Edit3 size={14} />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className="admin-academic-icon-btn admin-academic-icon-btn--danger"
                                                            title="Xóa lớp học phần"
                                                            onClick={() => setDeleteTargetClass(c)}
                                                            aria-label={`Xóa lớp ${c.class_code}`}
                                                        >
                                                            <Trash2 size={14} />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>
            )}

            {/* SUBTAB 3: ASSIGNMENTS OVERVIEW */}
            {subTab === 'assignments' && (
                <section className="admin-academic-workspace" aria-label="Danh sách phân công giảng viên">
                    <header className="admin-academic-toolbar">
                        <div className="admin-academic-toolbar__intro">
                            <span className="admin-academic-toolbar__icon" aria-hidden="true">
                                <GraduationCap size={16} />
                            </span>
                            <div className="admin-academic-toolbar__title-wrap">
                                <strong>Phân công Giảng viên</strong>
                                <span className="admin-academic-count-pill">{formatNumber(filteredAssignments.length)} kết quả</span>
                            </div>
                        </div>

                        <div className="admin-academic-toolbar__controls">
                            <select
                                className="admin-academic-select admin-academic-select--course"
                                value={selectedAssignmentCourseId}
                                onChange={(e) => setSelectedAssignmentCourseId(e.target.value)}
                                aria-label="Chọn học phần"
                            >
                                {courses.map((c) => (
                                    <option key={c.id} value={c.id}>
                                        [{c.code}] {c.name}
                                    </option>
                                ))}
                            </select>

                            <select
                                className="admin-academic-select admin-academic-select--semester"
                                value={selectedAssignmentSemesterId}
                                onChange={(e) => setSelectedAssignmentSemesterId(e.target.value)}
                                aria-label="Chọn học kỳ"
                            >
                                <option value="">Tất cả học kỳ</option>
                                {semesters.map((s) => (
                                    <option key={s.id} value={s.id}>
                                        {formatSemesterLabel(s)}
                                    </option>
                                ))}
                            </select>

                            <div className="admin-academic-search">
                                <Search size={14} aria-hidden="true" />
                                <input
                                    type="search"
                                    value={searchAssignment}
                                    onChange={(e) => setSearchAssignment(e.target.value)}
                                    placeholder="Tìm giảng viên..."
                                    aria-label="Tìm kiếm giảng viên"
                                />
                            </div>

                            {hasAssignmentFilters && (
                                <button
                                    type="button"
                                    className="admin-academic-clear-btn"
                                    onClick={() => {
                                        setSearchAssignment('');
                                        setSelectedAssignmentSemesterId('');
                                    }}
                                    title="Xóa bộ lọc"
                                >
                                    <X size={13} />
                                    <span>Xóa lọc</span>
                                </button>
                            )}

                            <button
                                type="button"
                                className="admin-academic-btn-primary"
                                onClick={() => setAssignModal({ isOpen: true })}
                            >
                                <Plus size={15} />
                                <span>Phân công giảng viên</span>
                            </button>
                        </div>
                    </header>

                    {assignmentsLoading ? (
                        <LoadingBlock
                            label="Đang tải danh sách phân công giảng viên..."
                            subLabel="Đang tra cứu quyền trưởng môn và giảng viên phụ trách..."
                        />
                    ) : filteredAssignments.length === 0 ? (
                        <EmptyBlock
                            icon={UserCheck}
                            title="Chưa có phân công nào"
                            description="Chưa có giảng viên nào được phân công phụ trách học phần và học kỳ đã chọn. Bấm nút bên trên để tạo phân công mới."
                        />
                    ) : (
                        <div className="admin-academic-table-wrap">
                            <table className="admin-academic-table" aria-label="Bảng phân công giảng viên">
                                <thead>
                                    <tr>
                                        <th>Giảng viên</th>
                                        <th style={{ width: '220px' }}>Học kỳ áp dụng</th>
                                        <th style={{ width: '220px' }}>Vai trò phụ trách</th>
                                        <th style={{ width: '130px', textAlign: 'center' }}>Lớp đang dạy</th>
                                        <th style={{ width: '90px', textAlign: 'center' }}>Thao tác</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filteredAssignments.map((a) => (
                                        <tr key={a.id}>
                                            <td>
                                                <div className="admin-academic-user-cell">
                                                    <div className="admin-academic-avatar">
                                                        {getInitial(a.teacher_name)}
                                                    </div>
                                                    <div className="admin-academic-user-meta">
                                                        <strong className="admin-academic-user-name">{a.teacher_name}</strong>
                                                        <span className="admin-academic-user-email">{a.teacher_email}</span>
                                                        {a.school && (
                                                            <span style={{ fontSize: '11px', color: '#64748b' }}>
                                                                {a.school}
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            </td>
                                            <td>
                                                <span className="admin-academic-code-pill" style={{ marginRight: '6px' }}>
                                                    {a.semester_code}
                                                </span>
                                                <span style={{ fontSize: '12px', color: '#475569' }}>
                                                    {a.semester_name}
                                                </span>
                                            </td>
                                            <td>
                                                <span
                                                    className={`admin-academic-role ${a.role === 'course_lead' || a.role === 'primary_instructor'
                                                            ? 'admin-academic-role--primary'
                                                            : a.role === 'instructor' || a.role === 'lecturer'
                                                                ? 'admin-academic-role--lecturer'
                                                                : 'admin-academic-role--assistant'
                                                        }`}
                                                >
                                                    {a.role === 'course_lead' || a.role === 'primary_instructor'
                                                        ? '⭐ GV Soạn đề (Chủ nhiệm môn)'
                                                        : a.role === 'instructor' || a.role === 'lecturer'
                                                            ? '👨‍🏫 GV Giảng dạy'
                                                            : 'Trợ giảng'}
                                                </span>
                                            </td>
                                            <td style={{ textAlign: 'center' }}>
                                                <span className="admin-academic-badge admin-academic-badge--neutral">
                                                    <strong>{formatNumber(a.classes_count || 0)}</strong> lớp
                                                </span>
                                            </td>
                                            <td style={{ textAlign: 'center' }}>
                                                <button
                                                    type="button"
                                                    className="admin-academic-icon-btn admin-academic-icon-btn--danger"
                                                    title="Hủy phân công"
                                                    onClick={() => setDeleteTargetAssignment(a)}
                                                    aria-label={`Hủy phân công ${a.teacher_name}`}
                                                >
                                                    <Trash2 size={14} />
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>
            )}

            {/* Modal: Thêm / Sửa học phần */}
            <AdminCourseModal
                isOpen={courseModalOpen}
                editingCourse={editingCourse}
                semesters={semesters}
                onClose={() => {
                    setCourseModalOpen(false);
                    setEditingCourse(null);
                }}
                onSuccess={loadCoreData}
            />

            {/* Modal: Tạo / Sửa lớp học phần & Phân công */}
            <AdminClassModal
                isOpen={classModal.isOpen}
                editingClass={classModal.editingClass}
                courses={courses}
                semesters={semesters}
                defaultCourseId={selectedClassCourseId}
                defaultSemesterId={selectedClassSemesterId}
                onClose={() => setClassModal({ isOpen: false, editingClass: null })}
                onSuccess={() => {
                    loadMasterClasses();
                    loadCoreData();
                }}
            />

            {/* Modal: Thêm / Sửa học kỳ */}
            <SemesterModal
                isOpen={semesterModal.isOpen}
                editingSemester={semesterModal.editingSemester}
                onClose={() => setSemesterModal({ isOpen: false, editingSemester: null })}
                onSuccess={loadCoreData}
            />

            {/* Modal: Phân công giảng viên theo môn */}
            <AssignTeacherModal
                isOpen={assignModal.isOpen}
                onClose={() => setAssignModal({ isOpen: false })}
                courses={courses}
                semesters={semesters}
                defaultCourseId={selectedAssignmentCourseId}
                defaultSemesterId={selectedAssignmentSemesterId}
                onSuccess={() => {
                    loadAssignments();
                    loadCoreData();
                }}
            />

            {/* Modal: Điều chuyển giảng viên phụ trách lớp */}
            <ReassignTeacherModal
                isOpen={reassignModal.isOpen}
                targetClass={reassignModal.targetClass}
                onClose={() => setReassignModal({ isOpen: false, targetClass: null })}
                onSuccess={() => {
                    loadMasterClasses();
                    loadCoreData();
                }}
            />


            {/* Confirm Modal: Xóa học phần */}
            <ConfirmModal
                isOpen={Boolean(deleteTargetCourse)}
                title={
                    isForceCourseDelete
                        ? "Xác nhận xóa vĩnh viễn Học phần"
                        : "Xác nhận khóa / xóa Học phần"
                }
                message={
                    deleteTargetCourse && (
                        <div>
                            <p style={{ margin: 0, color: '#1e293b', fontSize: '13.5px', lineHeight: 1.5 }}>
                                Bạn có chắc chắn muốn {isForceCourseDelete ? 'xóa vĩnh viễn' : 'khóa hoặc xóa'} học phần{' '}
                                <strong style={{ color: '#0f172a', fontWeight: 700 }}>
                                    [{deleteTargetCourse.code}] {deleteTargetCourse.name}
                                </strong>?
                            </p>
                            {isForceCourseDelete ? (
                                <div
                                    style={{
                                        marginTop: '12px',
                                        padding: '10px 12px',
                                        borderRadius: '6px',
                                        background: '#fef2f2',
                                        border: '1px solid #fecaca',
                                        color: '#991b1b',
                                        fontSize: '12px',
                                        lineHeight: 1.45,
                                    }}
                                >
                                    <strong>CẢNH BÁO NGUY HIỂM:</strong> Học phần này đang ở trạng thái Đã khóa. Thao tác xóa vĩnh viễn sẽ xóa hoàn toàn học phần này cùng toàn bộ lớp học phần và chuẩn đầu ra CLO liên quan. Thao tác này <strong>KHÔNG THỂ HOÀN TÁC</strong>.
                                </div>
                            ) : (
                                <div
                                    style={{
                                        marginTop: '12px',
                                        padding: '10px 12px',
                                        borderRadius: '6px',
                                        background: '#eff6ff',
                                        border: '1px solid #bfdbfe',
                                        color: '#1e40af',
                                        fontSize: '12px',
                                        lineHeight: 1.45,
                                    }}
                                >
                                    <strong>Cơ chế bảo vệ dữ liệu:</strong> Nếu học phần đang có lớp học phần, câu hỏi ngân hàng hoặc bài thi, hệ thống sẽ tự động chuyển sang trạng thái <strong>Đã khóa (Lưu trữ)</strong> để bảo toàn lịch sử đào tạo. Bạn có thể mở khóa lại bất cứ lúc nào.
                                </div>
                            )}
                        </div>
                    )
                }
                confirmText={isForceCourseDelete ? "Xóa vĩnh viễn" : "Xác nhận xử lý"}
                cancelText="Hủy bỏ"
                variant="danger"
                loading={deleting}
                onConfirm={handleConfirmDeleteCourse}
                onClose={() => !deleting && setDeleteTargetCourse(null)}
            />

            {/* Confirm Modal: Xóa lớp học phần */}
            <ConfirmModal
                isOpen={Boolean(deleteTargetClass)}
                title="Xác nhận xóa Lớp học phần"
                message={
                    deleteTargetClass && (
                        <div>
                            <p style={{ margin: 0, color: '#1e293b', fontSize: '13.5px', lineHeight: 1.5 }}>
                                Bạn có chắc chắn muốn xóa lớp học phần{' '}
                                <strong style={{ color: '#0f172a', fontWeight: 700 }}>
                                    {deleteTargetClass.class_code} - {deleteTargetClass.class_name}
                                </strong>?
                            </p>
                            <div
                                style={{
                                    marginTop: '12px',
                                    padding: '10px 12px',
                                    borderRadius: '6px',
                                    background: '#f8fafc',
                                    border: '1px solid #e2e8f0',
                                    fontSize: '12px',
                                    color: '#475569',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '4px',
                                }}
                            >
                                <div>Môn: <strong>[{deleteTargetClass.course_code}] {deleteTargetClass.course_name}</strong></div>
                                <div>Giảng viên phụ trách: <strong>{deleteTargetClass.teacher_name || 'Chưa phân công'}</strong></div>
                                <div>Sĩ số sinh viên: <strong>{formatNumber(deleteTargetClass.student_count || 0)} sinh viên</strong></div>
                            </div>
                        </div>
                    )
                }
                confirmText="Xác nhận xóa lớp"
                cancelText="Hủy bỏ"
                variant="danger"
                loading={deleting}
                onConfirm={handleConfirmDeleteClass}
                onClose={() => !deleting && setDeleteTargetClass(null)}
            />

            {/* Custom Confirm Modal: Xóa học kỳ */}
            <ConfirmModal
                isOpen={Boolean(deleteTargetSemester)}
                title="Xác nhận xóa Học kỳ"
                message={
                    deleteTargetSemester && (
                        <div>
                            <p style={{ margin: 0, color: '#1e293b', fontSize: '13.5px', lineHeight: 1.5 }}>
                                Bạn có chắc chắn muốn xóa học kỳ{' '}
                                <strong style={{ color: '#0f172a', fontWeight: 700 }}>
                                    [{deleteTargetSemester.code}] {deleteTargetSemester.name}
                                </strong>?
                            </p>
                            <div
                                style={{
                                    marginTop: '12px',
                                    padding: '10px 12px',
                                    borderRadius: '6px',
                                    background: '#f8fafc',
                                    border: '1px solid #e2e8f0',
                                    fontSize: '12px',
                                    color: '#475569',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '4px',
                                }}
                            >
                                <div>Năm học: <strong>{deleteTargetSemester.academic_year}</strong></div>
                                <div>Số lớp học phần: <strong>{formatNumber(deleteTargetSemester.classes_count ?? deleteTargetSemester.class_count ?? 0)} lớp</strong></div>
                                <div>Số lượt phân công: <strong>{formatNumber(deleteTargetSemester.assignments_count ?? deleteTargetSemester.assignment_count ?? 0)} GV</strong></div>
                            </div>
                        </div>
                    )
                }
                confirmText="Xác nhận xóa học kỳ"
                cancelText="Hủy bỏ"
                variant="danger"
                loading={deleting}
                onConfirm={handleConfirmDeleteSemester}
                onClose={() => !deleting && setDeleteTargetSemester(null)}
            />

            {/* Custom Confirm Modal: Hủy phân công giảng viên */}
            <ConfirmModal
                isOpen={Boolean(deleteTargetAssignment)}
                title="Xác nhận hủy phân công Giảng viên"
                message={
                    deleteTargetAssignment && (
                        <div>
                            <p style={{ margin: 0, color: '#1e293b', fontSize: '13.5px', lineHeight: 1.5 }}>
                                Bạn có chắc chắn muốn hủy phân công giảng viên{' '}
                                <strong style={{ color: '#0f172a', fontWeight: 700 }}>
                                    {deleteTargetAssignment.teacher_name}
                                </strong>{' '}
                                cho học phần này?
                            </p>
                            <div
                                style={{
                                    marginTop: '12px',
                                    padding: '10px 12px',
                                    borderRadius: '6px',
                                    background: '#f8fafc',
                                    border: '1px solid #e2e8f0',
                                    fontSize: '12px',
                                    color: '#475569',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '4px',
                                }}
                            >
                                <div>Giảng viên: <strong>{deleteTargetAssignment.teacher_name} ({deleteTargetAssignment.teacher_email})</strong></div>
                                <div>Học kỳ: <strong>{deleteTargetAssignment.semester_code} - {deleteTargetAssignment.semester_name}</strong></div>
                            </div>
                        </div>
                    )
                }
                confirmText="Xác nhận hủy phân công"
                cancelText="Hủy bỏ"
                variant="danger"
                loading={deleting}
                onConfirm={handleConfirmRemoveAssignment}
                onClose={() => !deleting && setDeleteTargetAssignment(null)}
            />
        </section>
    );
}
