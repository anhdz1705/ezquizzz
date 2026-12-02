import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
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
    Users,
    CheckCircle2,
    X,
    Target,
    RotateCcw,
} from 'lucide-react';
import { toast } from 'react-toastify';
import {
    getAdminSemesters,
    deleteAdminSemester,
    getCourseAssignments,
    getCourseCloBanks,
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
// eslint-disable-next-line no-restricted-imports
import ClassDetailModal from '@/features/teacher/classes/ui/ClassDetailModal';
import AdminCourseModal from './AdminCourseModal';
import AdminClassModal from './AdminClassModal';
import SemesterModal from './SemesterModal';
import AssignTeacherModal from './AssignTeacherModal';
import ReassignTeacherModal from './ReassignTeacherModal';
import { formatNumber, formatDateOnly, getInitial } from '@/features/admin/shared/lib/format';
import { LoadingBlock, EmptyBlock } from '@/features/admin/shared/ui/blocks';
import ConfirmModal from '@/shared/ui/ConfirmModal';
// eslint-disable-next-line no-restricted-imports
import '@/features/teacher/course-outcomes/ui/CourseOutcomes.css';
// eslint-disable-next-line no-restricted-imports
import '@/features/teacher/classes/ui/ClassManagement.css';
import './AdminAcademic.css';

export default function AdminAcademicPanel({ mode = 'semesters', cachedData = null, onCacheUpdate = null, dashboardStats = null }) {
    const subTab = mode; // 'semesters' | 'courses' | 'classes' | 'assignments'
    const [selectedCourseId, setSelectedCourseId] = useState(null);
    const [courseModalOpen, setCourseModalOpen] = useState(false);
    const [editingCourse, setEditingCourse] = useState(null);

    useEffect(() => {
        if (mode !== 'courses') {
            setSelectedCourseId(null);
        }
    }, [mode]);


    const [semesters, setSemesters] = useState(() => cachedData?.semesters || []);
    const [courses, setCourses] = useState(() => cachedData?.courses || []);
    const [assignments, setAssignments] = useState(() => cachedData?.assignments || []);
    const [courseCloBanks, setCourseCloBanks] = useState([]);
    const [masterClasses, setMasterClasses] = useState(() => cachedData?.masterClasses || []);
    const [loading, setLoading] = useState(() => !cachedData);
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
    const [selectedAssignmentCourseId, setSelectedAssignmentCourseId] = useState(
        () => cachedData?.selectedAssignmentCourseId || (cachedData?.courses?.[0]?.id ? String(cachedData.courses[0].id) : '')
    );
    const [selectedAssignmentSemesterId, setSelectedAssignmentSemesterId] = useState('');
    const [assignmentRoleFilter, setAssignmentRoleFilter] = useState('all');
    const [searchAssignment, setSearchAssignment] = useState('');

    // Modals
    const [semesterModal, setSemesterModal] = useState({ isOpen: false, editingSemester: null });
    const [classModal, setClassModal] = useState({ isOpen: false, editingClass: null });
    const [classDetailModal, setClassDetailModal] = useState({ isOpen: false, classId: null });
    const [assignModal, setAssignModal] = useState({ isOpen: false });
    const [reassignModal, setReassignModal] = useState({ isOpen: false, targetClass: null });
    const [facultyModalCourse, setFacultyModalCourse] = useState(null);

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

    const selectedAssignmentCourseIdRef = useRef(selectedAssignmentCourseId);
    const hasActiveClassFiltersRef = useRef(false);
    useEffect(() => {
        selectedAssignmentCourseIdRef.current = selectedAssignmentCourseId;
    }, [selectedAssignmentCourseId]);
    useEffect(() => {
        hasActiveClassFiltersRef.current = Boolean(
            selectedClassSemesterId || selectedClassCourseId || searchClass.trim()
        );
    }, [selectedClassSemesterId, selectedClassCourseId, searchClass]);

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
            if (!hasActiveClassFiltersRef.current) {
                setMasterClasses(classList);
            }

            const currentCourseId = selectedAssignmentCourseIdRef.current;
            const nextAssignmentCourseId = currentCourseId || (courseList.length > 0 ? String(courseList[0].id) : '');
            if (courseList.length > 0 && !currentCourseId) {
                setSelectedAssignmentCourseId(nextAssignmentCourseId);
            }
            onCacheUpdate?.({
                semesters: semList,
                courses: courseList,
                ...(hasActiveClassFiltersRef.current ? {} : { masterClasses: classList }),
                selectedAssignmentCourseId: nextAssignmentCourseId,
            });
        } catch (err) {
            toast.error(err.message || 'Không thể tải dữ liệu đào tạo.');
        } finally {
            setLoading(false);
        }
    }, [onCacheUpdate]);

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
            const nextClasses = res.classes || res || [];
            setMasterClasses(nextClasses);
            onCacheUpdate?.({ masterClasses: nextClasses });
        } catch (err) {
            console.error('Failed to load master classes:', err);
        } finally {
            setClassesLoading(false);
        }
    }, [onCacheUpdate, selectedClassSemesterId, selectedClassCourseId, searchClass]);

    useEffect(() => {
        if (subTab === 'classes') {
            loadMasterClasses();
        }
    }, [subTab, loadMasterClasses]);

    // Load assignments when course changes (1 Course = 1 Unified Question Bank Council)
    const loadAssignments = useCallback(async () => {
        if (!selectedAssignmentCourseId) return;
        setAssignmentsLoading(true);
        try {
            const [res, cloBanksRes] = await Promise.all([
                getCourseAssignments(selectedAssignmentCourseId),
                getCourseCloBanks(selectedAssignmentCourseId).catch(() => null),
            ]);
            const nextAssignments = res.assignments || res || [];
            const nextCloBanks = cloBanksRes?.data?.cloBanks || cloBanksRes?.cloBanks || [];
            setAssignments(nextAssignments);
            setCourseCloBanks(Array.isArray(nextCloBanks) ? nextCloBanks : []);
            onCacheUpdate?.({
                assignments: nextAssignments,
                selectedAssignmentCourseId,
            });
        } catch (err) {
            console.error('Failed to load assignments:', err);
        } finally {
            setAssignmentsLoading(false);
        }
    }, [onCacheUpdate, selectedAssignmentCourseId]);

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

    // Filtered data for Assignments (Cấp Học phần chỉ gồm Biên soạn & Phản biện Ngân hàng Đề)
    const filteredAssignments = useMemo(() => {
        return assignments.filter((a) => {
            if (a.role !== 'author' && a.role !== 'reviewer') return false;
            const matchRole =
                assignmentRoleFilter === 'all' ||
                a.role === assignmentRoleFilter;
            if (!matchRole) return false;
            if (!searchAssignment.trim()) return true;
            const q = searchAssignment.toLowerCase();
            return (
                a.teacher_name.toLowerCase().includes(q) ||
                (a.teacher_email && a.teacher_email.toLowerCase().includes(q)) ||
                (a.semester_code && a.semester_code.toLowerCase().includes(q))
            );
        });
    }, [assignments, searchAssignment, assignmentRoleFilter]);

    // Danh sách Lớp học phần của môn đang chọn trong tab Phân công (Mỗi lớp 01 Giảng viên giảng dạy)
    const courseClassesForAssignment = useMemo(() => {
        return masterClasses.filter((cls) => {
            if (selectedAssignmentCourseId && String(cls.course_id) !== String(selectedAssignmentCourseId)) {
                return false;
            }
            if (selectedAssignmentSemesterId && String(cls.semester_id) !== String(selectedAssignmentSemesterId)) {
                return false;
            }
            if (!searchAssignment.trim()) return true;
            const q = searchAssignment.toLowerCase();
            return (
                (cls.class_code && cls.class_code.toLowerCase().includes(q)) ||
                (cls.class_name && cls.class_name.toLowerCase().includes(q)) ||
                (cls.teacher_name && cls.teacher_name.toLowerCase().includes(q)) ||
                (cls.teacher_email && cls.teacher_email.toLowerCase().includes(q))
            );
        });
    }, [masterClasses, selectedAssignmentCourseId, selectedAssignmentSemesterId, searchAssignment]);

    const authorTeachersCount = useMemo(
        () => new Set(assignments.filter((a) => a.role === 'author').map((a) => a.teacher_id)).size,
        [assignments]
    );
    const reviewerTeachersCount = useMemo(
        () => new Set(assignments.filter((a) => a.role === 'reviewer').map((a) => a.teacher_id)).size,
        [assignments]
    );

    // Filter active flags
    const hasCourseFilters = Boolean(searchCourse.trim() || courseTermFilter || courseStatusFilter !== 'all');
    const hasSemesterFilters = Boolean(searchSemester.trim() || semesterStatusFilter !== 'all');
    const hasClassFilters = Boolean(searchClass.trim() || selectedClassSemesterId || selectedClassCourseId);
    const hasAssignmentFilters = Boolean(
        searchAssignment.trim() || selectedAssignmentSemesterId || assignmentRoleFilter !== 'all'
    );

    // Aggregated stats per tab
    const totalClassesFromSemesters = semesters.reduce((sum, s) => sum + (Number(s.classes_count ?? s.class_count) || 0), 0);
    const totalClassesCount = (hasClassFilters || subTab === 'classes') ? masterClasses.length : (totalClassesFromSemesters || masterClasses.length);
    const totalAssignmentsFromSemesters = semesters.reduce((sum, s) => sum + (Number(s.assignments_count ?? s.assignment_count) || 0), 0);
    const totalClosCount = courses.reduce((sum, c) => sum + Number(c.clos_count ?? c.active_clo_count ?? 0), 0);

    const activeSemestersCount = semesters.filter((s) => s.is_active).length;
    const activeCoursesCount = courses.filter((c) => c.status === 'active').length;
    const coursesWithCloCount = courses.filter((c) => Number(c.clos_count ?? c.active_clo_count ?? 0) > 0).length;
    const activeClassesCount = masterClasses.filter((c) => c.status === 'active').length;
    const totalEnrolledStudentsCount = masterClasses.reduce((sum, c) => sum + Number(c.student_count || 0), 0);
    const classesWithTeacherCount = masterClasses.filter((c) => Boolean(c.teacher_name)).length;

    const kpiCards = useMemo(() => {
        const displayTotalCourses = courses.length || dashboardStats?.totalCourses || 0;
        const displayActiveCourses = courses.length ? activeCoursesCount : (dashboardStats?.activeCourses || 0);
        const displayCoursesWithClo = courses.length ? coursesWithCloCount : (dashboardStats?.coursesWithClos || 0);
        const displayTotalClasses = (totalClassesCount || masterClasses.length) || dashboardStats?.totalClasses || 0;
        const displayActiveClasses = masterClasses.length ? activeClassesCount : (dashboardStats?.activeClasses || 0);
        const displayEnrolledStudents = masterClasses.length ? totalEnrolledStudentsCount : (dashboardStats?.totalEnrollments || 0);
        const displayClassesWithTeacher = masterClasses.length ? classesWithTeacherCount : (dashboardStats?.classesWithTeacher || 0);

        if (subTab === 'semesters') {
            return [
                { label: 'Tổng số học kỳ', value: formatNumber(semesters.length), icon: Calendar, tone: 'blue' },
                { label: 'Học kỳ đang mở', value: formatNumber(activeSemestersCount), icon: CheckCircle2, tone: 'green' },
                { label: 'Lớp học phần các kỳ', value: formatNumber(totalClassesFromSemesters || displayTotalClasses), icon: Layers, tone: 'violet' },
                { label: 'Lượt phân công GV', value: formatNumber(totalAssignmentsFromSemesters), icon: UserCheck, tone: 'amber' },
            ];
        }
        if (subTab === 'courses') {
            return [
                { label: 'Tổng học phần', value: formatNumber(displayTotalCourses), icon: BookOpen, tone: 'violet' },
                { label: 'Học phần đang mở', value: formatNumber(displayActiveCourses), icon: CheckCircle2, tone: 'green' },
                { label: 'Chuẩn đầu ra CLO', value: formatNumber(totalClosCount), icon: Target, tone: 'amber' },
                { label: 'Môn đã có CLO', value: `${formatNumber(displayCoursesWithClo)} / ${formatNumber(displayTotalCourses)}`, icon: GraduationCap, tone: 'blue' },
            ];
        }
        if (subTab === 'assignments') {
            return [
                { label: 'GV Biên soạn ngân hàng đề', value: formatNumber(authorTeachersCount), icon: Edit3, tone: 'blue' },
                { label: 'GV Phản biện ngân hàng đề', value: formatNumber(reviewerTeachersCount), icon: UserCheck, tone: 'amber' },
                { label: 'Lớp học phần của môn', value: formatNumber(courseClassesForAssignment.length), icon: Layers, tone: 'green' },
                { label: 'Tổng học phần toàn trường', value: formatNumber(displayTotalCourses), icon: BookOpen, tone: 'violet' },
            ];
        }
        return [
            { label: 'Tổng lớp học phần', value: formatNumber(displayTotalClasses), icon: Layers, tone: 'blue' },
            { label: 'Lớp đang vận hành', value: formatNumber(displayActiveClasses), icon: CheckCircle2, tone: 'green' },
            { label: 'Tổng SV ghi danh', value: formatNumber(displayEnrolledStudents), icon: Users, tone: 'violet' },
            { label: 'Lớp đã có GV', value: `${formatNumber(displayClassesWithTeacher)} / ${formatNumber(displayTotalClasses)}`, icon: UserCheck, tone: 'amber' },
        ];
    }, [
        subTab,
        semesters.length,
        activeSemestersCount,
        totalClassesFromSemesters,
        masterClasses.length,
        totalAssignmentsFromSemesters,
        courses.length,
        activeCoursesCount,
        totalClosCount,
        coursesWithCloCount,
        authorTeachersCount,
        reviewerTeachersCount,
        courseClassesForAssignment.length,
        totalClassesCount,
        activeClassesCount,
        totalEnrolledStudentsCount,
        classesWithTeacherCount,
        dashboardStats,
    ]);

    return (
        <section className="admin-academic-panel" aria-label="Quản lý đào tạo và học phần">
            {/* Contextual KPI Strip per Tab (ẩn khi đang mở chi tiết CLO của 1 môn để rộng không gian) */}
            {!(subTab === 'courses' && selectedCourseId) && (
                <div className="admin-academic-stat-grid">
                    {kpiCards.map((card) => {
                        const Icon = card.icon;
                        return (
                            <div key={card.label} className={`admin-academic-stat admin-academic-stat--${card.tone}`}>
                                <div className="admin-academic-stat__info">
                                    <span className="admin-academic-stat__label">{card.label}</span>
                                    <strong className="admin-academic-stat__value">{card.value}</strong>
                                </div>
                                <div className={`admin-academic-stat__icon admin-academic-stat__icon--${card.tone}`}>
                                    <Icon size={18} />
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* SUBTAB 0: COURSES & CLO CATALOG */}
            {subTab === 'courses' && (
                selectedCourseId ? (
                    <div className="admin-academic-detail-box">
                        <CourseDetailView
                            courseId={selectedCourseId}
                            isAdminView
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

                        {loading && !courses.length ? (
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
                                            <th style={{ width: '125px' }}>Mã học phần</th>
                                            <th>Tên học phần</th>
                                            <th style={{ width: '92px', textAlign: 'center' }}>Số tín chỉ</th>
                                            <th style={{ width: '155px' }}>Học kỳ áp dụng</th>
                                            <th style={{ width: '250px' }}>Đội ngũ Giảng viên &amp; Vai trò</th>
                                            <th style={{ width: '130px', textAlign: 'center' }}>Đề cương &amp; CLO</th>
                                            <th style={{ width: '115px', textAlign: 'center' }}>Trạng thái</th>
                                            <th style={{ width: '90px', textAlign: 'center' }}>Thao tác</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {filteredCourses.map((c) => {
                                            const teacherList = Array.isArray(c.teachers_summary) ? c.teachers_summary : [];
                                            return (
                                            <tr key={c.id}>
                                                <td>
                                                    <button
                                                        type="button"
                                                        className="admin-academic-code-pill"
                                                        style={{ cursor: 'pointer', border: '1px solid #bfdbfe' }}
                                                        onClick={() => setSelectedCourseId(c.id)}
                                                        title="Mở chi tiết học phần, CLO và đội ngũ giảng viên"
                                                    >
                                                        {c.code}
                                                    </button>
                                                </td>
                                                <td>
                                                    <button
                                                        type="button"
                                                        onClick={() => setSelectedCourseId(c.id)}
                                                        style={{
                                                            border: 0,
                                                            background: 'none',
                                                            padding: 0,
                                                            textAlign: 'left',
                                                            cursor: 'pointer',
                                                        }}
                                                        title="Bấm để xem chi tiết chuẩn đầu ra, ma trận điểm và giảng viên phụ trách"
                                                    >
                                                        <strong style={{ color: '#0f172a', fontWeight: 650 }}>{c.name}</strong>
                                                        {c.name_en && (
                                                            <span style={{ display: 'block', fontSize: '11.5px', color: '#64748b' }}>
                                                                {c.name_en}
                                                            </span>
                                                        )}
                                                    </button>
                                                </td>
                                                <td style={{ textAlign: 'center' }}>
                                                    <span className="admin-academic-badge admin-academic-badge--neutral">
                                                        <strong>{c.credits || 3}</strong> tín chỉ
                                                    </span>
                                                </td>
                                                <td style={{ color: '#334155', fontSize: '12.5px' }}>
                                                    {c.academic_term_name || c.academic_term ? (
                                                        <span style={{ fontWeight: 550, color: '#1e293b' }}>
                                                            {c.academic_term_name || semesters.find((s) => s.code === c.academic_term)?.name || c.academic_term}
                                                        </span>
                                                    ) : (
                                                        <span style={{ color: '#94a3b8' }}>Chưa thiết lập</span>
                                                    )}
                                                </td>
                                                <td>
                                                    {teacherList.length > 0 ? (
                                                        <button
                                                            type="button"
                                                            onClick={() => setFacultyModalCourse(c)}
                                                            title="Bấm để xem chi tiết Hội đồng Giảng viên, Email định danh và Vai trò chuyên môn của học phần này"
                                                            style={{
                                                                display: 'inline-flex',
                                                                alignItems: 'center',
                                                                gap: '8px',
                                                                height: '32px',
                                                                padding: '0 11px 0 6px',
                                                                borderRadius: '999px',
                                                                border: '1px solid #cbd5e1',
                                                                background: '#f8fafc',
                                                                color: '#0f172a',
                                                                cursor: 'pointer',
                                                                transition: 'all 0.16s ease',
                                                                whiteSpace: 'nowrap',
                                                            }}
                                                            onMouseEnter={(e) => {
                                                                e.currentTarget.style.borderColor = '#93c5fd';
                                                                e.currentTarget.style.background = '#eff6ff';
                                                            }}
                                                            onMouseLeave={(e) => {
                                                                e.currentTarget.style.borderColor = '#cbd5e1';
                                                                e.currentTarget.style.background = '#f8fafc';
                                                            }}
                                                        >
                                                            <span style={{ display: 'inline-flex', alignItems: 'center' }}>
                                                                {teacherList.slice(0, 3).map((t, idx) => {
                                                                    const palette = [
                                                                        { bg: '#dbeafe', fg: '#1d4ed8' },
                                                                        { bg: '#e0e7ff', fg: '#4338ca' },
                                                                        { bg: '#d1fae5', fg: '#047857' },
                                                                    ][idx % 3];
                                                                    return (
                                                                        <span
                                                                            key={t.teacher_id}
                                                                            style={{
                                                                                width: '22px',
                                                                                height: '22px',
                                                                                borderRadius: '50%',
                                                                                background: palette.bg,
                                                                                color: palette.fg,
                                                                                border: '2px solid #ffffff',
                                                                                marginLeft: idx === 0 ? 0 : '-6px',
                                                                                display: 'inline-flex',
                                                                                alignItems: 'center',
                                                                                justifyContent: 'center',
                                                                                fontSize: '10px',
                                                                                fontWeight: 800,
                                                                                boxShadow: '0 1px 2px rgba(15,23,42,0.08)',
                                                                            }}
                                                                        >
                                                                            {getInitial(t.teacher_name)}
                                                                        </span>
                                                                    );
                                                                })}
                                                            </span>
                                                            <span style={{ fontSize: '12px', fontWeight: 700, color: '#1e293b' }}>
                                                                {teacherList.length} giảng viên
                                                            </span>
                                                            <span
                                                                style={{
                                                                    fontSize: '11px',
                                                                    fontWeight: 700,
                                                                    color: '#2563eb',
                                                                    paddingLeft: '6px',
                                                                    borderLeft: '1px solid #cbd5e1',
                                                                }}
                                                            >
                                                                Vai trò &raquo;
                                                            </span>
                                                        </button>
                                                    ) : (
                                                        <span
                                                            style={{
                                                                display: 'inline-flex',
                                                                alignItems: 'center',
                                                                height: '26px',
                                                                padding: '0 10px',
                                                                borderRadius: '999px',
                                                                background: '#f8fafc',
                                                                border: '1px dashed #cbd5e1',
                                                                color: '#94a3b8',
                                                                fontSize: '11.5px',
                                                                fontWeight: 600,
                                                            }}
                                                        >
                                                            Chưa phân công GV
                                                        </span>
                                                    )}
                                                </td>
                                                <td style={{ textAlign: 'center' }}>
                                                    <button
                                                        type="button"
                                                        className="admin-academic-badge admin-academic-badge--primary"
                                                        style={{ cursor: 'pointer', border: '1px solid #bfdbfe' }}
                                                        onClick={() => setSelectedCourseId(c.id)}
                                                        title="Bấm để xem Chuẩn đầu ra CLO và Đội ngũ Giảng viên của học phần này"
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
                                                            title="Chỉnh sửa thông tin học phần"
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
                                            );
                                        })}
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

                    {loading && !semesters.length ? (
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
                                                        {sem.start_date ? formatDateOnly(sem.start_date) : '—'}
                                                        {' → '}
                                                        {sem.end_date ? formatDateOnly(sem.end_date) : '—'}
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
                                <strong>Giám sát Lớp học phần toàn trường</strong>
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
                                <span>Tạo lớp học phần</span>
                            </button>
                        </div>
                    </header>

                    {(classesLoading || loading) && !masterClasses.length ? (
                        <LoadingBlock
                            label="Đang tải danh sách lớp học phần..."
                            subLabel="Đang tổng hợp sĩ số sinh viên và giảng viên phụ trách..."
                        />
                    ) : masterClasses.length === 0 ? (
                        <EmptyBlock
                            icon={Layers}
                            title="Chưa có lớp học phần nào"
                            description={hasClassFilters ? 'Không tìm thấy lớp học phần phù hợp với bộ lọc.' : 'Bấm nút "Tạo lớp học phần" để khởi tạo lớp mới và nạp danh sách sinh viên từ Excel.'}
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
                                        <th style={{ width: '120px', textAlign: 'center' }}>Sĩ số SV</th>
                                        <th style={{ width: '100px', textAlign: 'center' }}>Trạng thái</th>
                                        <th style={{ width: '150px', textAlign: 'center' }}>Thao tác</th>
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
                                                    <button
                                                        type="button"
                                                        className="admin-academic-badge admin-academic-badge--primary"
                                                        style={{ cursor: 'pointer', border: '1px solid #bfdbfe' }}
                                                        onClick={() => setClassDetailModal({ isOpen: true, classId: c.id })}
                                                        title="Bấm để quản lý danh sách sinh viên và nạp từ Excel"
                                                    >
                                                        <strong>{formatNumber(c.student_count || 0)}</strong> SV &raquo;
                                                    </button>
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
                                                            title="Danh sách sinh viên & Nạp Excel"
                                                            onClick={() => setClassDetailModal({ isOpen: true, classId: c.id })}
                                                            aria-label={`Quản lý sinh viên lớp ${c.class_code}`}
                                                        >
                                                            <Users size={14} />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className="admin-academic-icon-btn"
                                                            title="Chỉnh sửa thông tin lớp học phần"
                                                            onClick={() => setClassModal({ isOpen: true, editingClass: c })}
                                                            aria-label={`Sửa lớp ${c.class_code}`}
                                                        >
                                                            <Edit3 size={14} />
                                                        </button>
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
                <section className="admin-academic-workspace" aria-label="Danh sách phân công giảng viên ngân hàng đề học phần">
                    <header className="admin-academic-toolbar">
                        <div className="admin-academic-toolbar__intro">
                            <span className="admin-academic-toolbar__icon" aria-hidden="true">
                                <GraduationCap size={16} />
                            </span>
                            <div className="admin-academic-toolbar__title-wrap">
                                <strong>Phân công ngân hàng đề</strong>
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
                                className="admin-academic-select admin-academic-select--status"
                                value={assignmentRoleFilter}
                                onChange={(e) => setAssignmentRoleFilter(e.target.value)}
                                aria-label="Lọc theo vai trò ngân hàng đề"
                            >
                                <option value="all">Tất cả vai trò</option>
                                <option value="author">Tạo ngân hàng đề</option>
                                <option value="reviewer">Phản biện đề</option>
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
                                        setAssignmentRoleFilter('all');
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
                                <span>Phân công ngân hàng đề</span>
                            </button>
                        </div>
                    </header>

                    {courseCloBanks.length > 0 && (
                        <div className="admin-academic-clo-quota-bar">
                            <span className="admin-academic-clo-quota-bar__label">
                                <Target size={14} style={{ color: '#2563eb' }} />
                                Định mức Ngân hàng CLO:
                            </span>
                            <div className="admin-academic-clo-quota-bar__list">
                                {courseCloBanks.map((bank) => {
                                    const qE = Number(bank.quota_easy || 0);
                                    const qM = Number(bank.quota_medium || 0);
                                    const qH = Number(bank.quota_hard || 0);
                                    const qTotal = qE + qM + qH;
                                    const aE = Number(bank.approved_difficulty_breakdown?.easy ?? 0);
                                    const aM = Number(bank.approved_difficulty_breakdown?.medium ?? 0);
                                    const aH = Number(bank.approved_difficulty_breakdown?.hard ?? 0);
                                    const metCount = Math.min(aE, qE) + Math.min(aM, qM) + Math.min(aH, qH);
                                    const isMet = qTotal > 0
                                        ? (qE >= 1 && qM >= 1 && qH >= 1 && aE >= qE && aM >= qM && aH >= qH)
                                        : bank.approved_count > 0;
                                    return (
                                        <div
                                            key={bank.id}
                                            className={`admin-academic-clo-quota-item ${isMet ? 'is-met' : 'is-pending'}`}
                                            title={bank.description}
                                        >
                                            <strong>
                                                {isMet ? '✓' : '•'} {bank.code} {qTotal > 0 ? `(${metCount}/${qTotal})` : `(${bank.approved_count})`}:
                                            </strong>
                                            {qTotal > 0 ? (
                                                <span>
                                                    Dễ <strong>{aE}/{qE}</strong> · TB <strong>{aM}/{qM}</strong> · Khó <strong>{aH}/{qH}</strong>
                                                </span>
                                            ) : (
                                                <span>Chưa đặt định mức</span>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    {(assignmentsLoading || loading) && !assignments.length ? (
                        <LoadingBlock
                            label="Đang tải danh sách phân công giảng viên..."
                            subLabel="Đang tra cứu giảng viên biên soạn và phản biện ngân hàng đề..."
                        />
                    ) : filteredAssignments.length === 0 ? (
                        <EmptyBlock
                            icon={UserCheck}
                            title="Chưa có phân công nào"
                            description="Chưa có giảng viên nào được phân công tạo hoặc phản biện ngân hàng đề cho học phần đã chọn."
                        />
                    ) : (
                        <div className="admin-academic-table-wrap">
                            <table className="admin-academic-table" aria-label="Bảng phân công giảng viên">
                                <thead>
                                    <tr>
                                        <th>Giảng viên</th>
                                        <th style={{ width: '250px' }}>Vai trò phụ trách</th>
                                        <th style={{ width: '210px', textAlign: 'center' }}>Đóng góp câu hỏi</th>
                                        <th style={{ width: '100px', textAlign: 'center' }}>Thao tác</th>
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
                                                        <span className="admin-academic-user-email">
                                                            {a.teacher_email}
                                                            {a.teacher_department ? ` · ${a.teacher_department}` : ''}
                                                        </span>
                                                    </div>
                                                </div>
                                            </td>
                                            <td>
                                                {a.role === 'author' ? (
                                                    <span
                                                        className="admin-academic-role"
                                                        style={{
                                                            background: '#eff6ff',
                                                            color: '#1d4ed8',
                                                            border: '1px solid #bfdbfe',
                                                        }}
                                                    >
                                                        ✍️ Người tạo ngân hàng đề
                                                    </span>
                                                ) : (
                                                    <span
                                                        className="admin-academic-role"
                                                        style={{
                                                            background: '#fffbeb',
                                                            color: '#b45309',
                                                            border: '1px solid #fde68a',
                                                        }}
                                                    >
                                                        🔍 Người phản biện ngân hàng
                                                    </span>
                                                )}
                                            </td>
                                            <td style={{ textAlign: 'center' }}>
                                                {a.role === 'author' ? (
                                                    <span className="admin-academic-badge admin-academic-badge--neutral">
                                                        <strong>{formatNumber(a.authored_questions_count || 0)}</strong> câu đã soạn
                                                    </span>
                                                ) : (
                                                    <span className="admin-academic-badge admin-academic-badge--neutral">
                                                        <strong>{formatNumber(a.reviewed_questions_count || 0)}</strong> câu đã duyệt
                                                    </span>
                                                )}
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
                existingAssignments={assignments}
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

            {/* Modal: Tạo / Chỉnh sửa lớp học phần (Admin) */}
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

            {/* Modal: Chi tiết lớp học phần, Quản lý Sinh viên & Nạp Excel (Admin) */}
            <ClassDetailModal
                isOpen={classDetailModal.isOpen}
                classId={classDetailModal.classId}
                canManageRoster
                onClose={() => setClassDetailModal({ isOpen: false, classId: null })}
                onClassUpdated={() => {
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
                                <div>
                                    Vai trò hủy:{' '}
                                    <strong>
                                        {deleteTargetAssignment.role === 'author'
                                            ? 'Người tạo ngân hàng câu hỏi'
                                            : deleteTargetAssignment.role === 'reviewer'
                                                ? 'Người phản biện ngân hàng'
                                                : 'Giảng viên phụ trách giảng dạy'}
                                    </strong>
                                </div>
                                <div>Học kỳ: <strong>{deleteTargetAssignment.semester_name || deleteTargetAssignment.semester_code}</strong></div>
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

            {/* Modal: Hội đồng Giảng viên & Vai trò chuyên môn của Học phần */}
            {facultyModalCourse && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-label={`Đội ngũ giảng viên học phần ${facultyModalCourse.name}`}
                    onMouseDown={(e) => e.target === e.currentTarget && setFacultyModalCourse(null)}
                    style={{
                        position: 'fixed',
                        inset: 0,
                        zIndex: 1350,
                        background: 'rgba(15, 23, 42, 0.48)',
                        backdropFilter: 'blur(3px)',
                        display: 'grid',
                        placeItems: 'center',
                        padding: '16px',
                    }}
                >
                    <div
                        style={{
                            width: 'min(720px, calc(100vw - 32px))',
                            maxHeight: '84vh',
                            background: '#ffffff',
                            borderRadius: '14px',
                            border: '1px solid #e2e8f0',
                            boxShadow: '0 24px 60px rgba(15, 23, 42, 0.22)',
                            display: 'flex',
                            flexDirection: 'column',
                            overflow: 'hidden',
                        }}
                    >
                        <div
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: '12px',
                                padding: '16px 20px',
                                borderBottom: '1px solid #e2e8f0',
                                background: '#f8fafc',
                            }}
                        >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                <span
                                    style={{
                                        padding: '4px 10px',
                                        borderRadius: '8px',
                                        background: '#dbeafe',
                                        color: '#1d4ed8',
                                        fontWeight: 800,
                                        fontSize: '12.5px',
                                        fontFamily: 'monospace',
                                    }}
                                >
                                    {facultyModalCourse.code}
                                </span>
                                <div>
                                    <h3 style={{ margin: 0, fontSize: '15.5px', fontWeight: 750, color: '#0f172a' }}>
                                        Đội ngũ Giảng viên &amp; Vai trò — {facultyModalCourse.name}
                                    </h3>
                                    <span style={{ fontSize: '12px', color: '#64748b' }}>
                                        {facultyModalCourse.credits || 3} tín chỉ · {facultyModalCourse.academic_term_name || facultyModalCourse.academic_term || 'Học kỳ hiện tại'} · {(facultyModalCourse.teachers_summary || []).length} giảng viên tham gia
                                    </span>
                                </div>
                            </div>
                            <button
                                type="button"
                                className="admin-academic-icon-btn"
                                onClick={() => setFacultyModalCourse(null)}
                                aria-label="Đóng cửa sổ"
                            >
                                <X size={16} />
                            </button>
                        </div>

                        <div style={{ padding: '16px 20px', overflowY: 'auto' }}>
                            {(facultyModalCourse.teachers_summary || []).length > 0 ? (
                                <div style={{ border: '1px solid #e2e8f0', borderRadius: '10px', overflow: 'hidden' }}>
                                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
                                        <thead>
                                            <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#64748b', fontSize: '11px', textTransform: 'uppercase' }}>
                                                <th style={{ padding: '10px 12px', textAlign: 'left', width: '44px' }}>STT</th>
                                                <th style={{ padding: '10px 12px', textAlign: 'left' }}>Giảng viên &amp; Định danh</th>
                                                <th style={{ padding: '10px 12px', textAlign: 'left' }}>Vai trò chuyên môn</th>
                                                <th style={{ padding: '10px 12px', textAlign: 'left' }}>Lớp phụ trách</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {(facultyModalCourse.teachers_summary || []).map((t, index) => {
                                                const rolesArr = Array.isArray(t.roles) ? t.roles : [];
                                                const uniqueRoles = Array.from(new Set(rolesArr));
                                                const teacherClassCodes = Array.isArray(t.class_codes) && t.class_codes.length > 0
                                                    ? t.class_codes
                                                    : masterClasses
                                                        .filter(
                                                            (cls) =>
                                                                String(cls.course_id) === String(facultyModalCourse.id) &&
                                                                String(cls.teacher_id) === String(t.teacher_id)
                                                        )
                                                        .map((cls) => cls.class_code);
                                                return (
                                                    <tr key={t.teacher_id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                                                        <td style={{ padding: '11px 12px', fontWeight: 700, color: '#64748b' }}>
                                                            {index + 1}
                                                        </td>
                                                        <td style={{ padding: '11px 12px' }}>
                                                            <div className="admin-academic-user-cell">
                                                                <div className="admin-academic-avatar" style={{ width: 32, height: 32, fontSize: 12 }}>
                                                                    {getInitial(t.teacher_name)}
                                                                </div>
                                                                <div className="admin-academic-user-meta">
                                                                    <strong className="admin-academic-user-name">{t.teacher_name}</strong>
                                                                    <span className="admin-academic-user-email">
                                                                        {t.teacher_email || '—'}
                                                                        {t.teacher_department ? ` · ${t.teacher_department}` : ''}
                                                                    </span>
                                                                </div>
                                                            </div>
                                                        </td>
                                                        <td style={{ padding: '11px 12px' }}>
                                                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                                                                {uniqueRoles.map((roleKey) => {
                                                                    const isAuthor = roleKey === 'author';
                                                                    const isReviewer = roleKey === 'reviewer';
                                                                    const label = isAuthor
                                                                        ? '✍️ Biên soạn đề (Cấp HP)'
                                                                        : isReviewer
                                                                            ? '🔍 Phản biện đề (Cấp HP)'
                                                                            : '🏫 Giảng dạy (Theo Lớp HP)';
                                                                    return (
                                                                        <span
                                                                            key={roleKey}
                                                                            style={{
                                                                                padding: '3px 8px',
                                                                                borderRadius: '999px',
                                                                                fontSize: '11px',
                                                                                fontWeight: 700,
                                                                                background: isAuthor ? '#eef2ff' : isReviewer ? '#fffbeb' : '#ecfdf5',
                                                                                color: isAuthor ? '#4338ca' : isReviewer ? '#b45309' : '#047857',
                                                                                border: `1px solid ${isAuthor ? '#c7d2fe' : isReviewer ? '#fde68a' : '#a7f3d0'}`,
                                                                            }}
                                                                        >
                                                                            {label}
                                                                        </span>
                                                                    );
                                                                })}
                                                            </div>
                                                        </td>
                                                        <td style={{ padding: '11px 12px' }}>
                                                            {teacherClassCodes.length > 0 ? (
                                                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                                                                    {teacherClassCodes.map((code) => (
                                                                        <span key={code} className="admin-academic-code-pill" style={{ fontSize: '11px' }}>
                                                                            {code}
                                                                        </span>
                                                                    ))}
                                                                </div>
                                                            ) : (
                                                                <span style={{ color: '#94a3b8', fontSize: '11.5px' }}>Hội đồng Ngân hàng Đề</span>
                                                            )}
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            ) : (
                                <div style={{ padding: '20px', textAlign: 'center', color: '#64748b' }}>
                                    Học phần này chưa có giảng viên nào được phân công.
                                </div>
                            )}
                        </div>

                        <div
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                padding: '12px 20px',
                                borderTop: '1px solid #e2e8f0',
                                background: '#f8fafc',
                            }}
                        >
                            <button
                                type="button"
                                className="admin-academic-btn-primary"
                                onClick={() => {
                                    const targetId = facultyModalCourse.id;
                                    setFacultyModalCourse(null);
                                    setSelectedCourseId(targetId);
                                }}
                            >
                                <BookOpen size={14} />
                                <span>Mở chi tiết Đề cương &amp; Lớp học phần</span>
                            </button>
                            <button
                                type="button"
                                className="admin-academic-clear-btn"
                                onClick={() => setFacultyModalCourse(null)}
                            >
                                <span>Đóng</span>
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </section>
    );
}
