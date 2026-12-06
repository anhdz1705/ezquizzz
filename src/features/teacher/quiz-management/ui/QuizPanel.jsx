import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import {
    AlertTriangle, Archive, BookOpen, CalendarPlus, CheckCircle2, ChevronDown, ChevronRight, ClipboardList, Clock3,
    Edit3, FolderOpen, Layers, Loader2, Plus, School, Search, Trash2, SlidersHorizontal, Users, X,
} from 'lucide-react';
import * as api from '@/features/teacher/api';
import TeacherState from '@/features/teacher/shared/ui/TeacherState';
import TeacherQuizWizard from '@/features/teacher/quiz-builder/ui/TeacherQuizWizard';
import ScheduleCommonQuizModal from './ScheduleCommonQuizModal';
import ConfirmModal from '@/shared/ui/ConfirmModal';

/* ════════════════ helpers ════════════════ */
const STATUS_OPTIONS = [
    { value: '', label: 'Tất cả trạng thái' },
    { value: 'published', label: 'Đang mở' },
    { value: 'scheduled', label: 'Chờ mở thi' },
    { value: 'draft', label: 'Nháp' },
    { value: 'archived', label: 'Đã đóng' },
];

const statusLabel = (s) => (
    s === 'published'
        ? 'Đang mở'
        : s === 'scheduled'
            ? 'Chờ mở thi'
            : s === 'draft'
                ? 'Nháp'
                : 'Đã đóng'
);

const isQuizScheduled = (quiz, nowMs = Date.now()) => {
    const openRef = quiz?.open_time || quiz?.open_at;
    if (!openRef) return false;
    const ts = new Date(openRef).getTime();
    return Number.isFinite(ts) && ts > nowMs;
};

const isQuizExpired = (quiz, nowMs = Date.now()) => {
    const closeRef = quiz?.close_time || quiz?.close_at;
    if (!closeRef) return false;
    const ts = new Date(closeRef).getTime();
    return Number.isFinite(ts) && ts <= nowMs;
};

const getEffectiveQuizStatus = (quiz, nowMs = Date.now()) => {
    if (!quiz) return 'draft';
    if (quiz.status === 'archived') return 'archived';
    if (quiz.status === 'draft') return 'draft';
    if (quiz.status === 'published') {
        if (isQuizExpired(quiz, nowMs)) return 'archived';
        if (isQuizScheduled(quiz, nowMs)) return 'scheduled';
    }
    return quiz.status;
};

const formatCompactSchedule = (value) => {
    if (!value) return '';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleString('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
    });
};

const getAttemptCount = (quiz) => Number(quiz?.attemptCount ?? quiz?.attempts ?? 0);

/* ════════════════ QUIZ PANEL ════════════════ */
export default function QuizPanel({ initialQuizId = '', initialAction = '', onInitialActionHandled, isAdminView = false }) {
    const [quizzes, setQuizzes] = useState([]);
    const [categories, setCategories] = useState([]);
    const [courses, setCourses] = useState([]);
    const [classes, setClasses] = useState([]);
    const [pagination, setPagination] = useState({ page: 1, limit: 25, total: 0, totalPages: 1 });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [collapsedCourses, setCollapsedCourses] = useState({});

    /* ── Toolbar filters ── */
    const [searchTerm, setSearchTerm] = useState('');
    const [debouncedSearch, setDebouncedSearch] = useState('');
    const [filterStatus, setFilterStatus] = useState('');
    const [filterCourse, setFilterCourse] = useState('');
    const [filterClass, setFilterClass] = useState('');
    const [filterScope, setFilterScope] = useState('all');

    /* ── Modals state ── */
    const [showForm, setShowForm] = useState(false);
    const [editData, setEditData] = useState(null);
    const [wizardStep, setWizardStep] = useState(0);
    const [scheduleTargetQuiz, setScheduleTargetQuiz] = useState(null);
    const [deleteTargetQuiz, setDeleteTargetQuiz] = useState(null);
    const [deletingQuiz, setDeletingQuiz] = useState(false);
    const [forceArchiveOffer, setForceArchiveOffer] = useState(false);
    const [nowMs, setNowMs] = useState(() => Date.now());
    const handledInitialActionRef = useRef('');

    useEffect(() => {
        const hasScheduledWindow = quizzes.some((q) => (
            q.status === 'published' && (q.open_time || q.open_at || q.close_time || q.close_at)
        ));
        if (!hasScheduledWindow) return undefined;
        const timer = window.setInterval(() => setNowMs(Date.now()), 10000);
        return () => window.clearInterval(timer);
    }, [quizzes]);

    useEffect(() => {
        const timer = setTimeout(() => setDebouncedSearch(searchTerm.trim()), 250);
        return () => clearTimeout(timer);
    }, [searchTerm]);

    useEffect(() => {
        let mounted = true;
        Promise.all([
            api.getCategories().catch(() => ({ data: [] })),
            api.getCourses({ status: 'active' }).catch(() => ({ courses: [] })),
            api.getTeacherClasses().catch(() => ({ data: [] })),
        ]).then(([catRes, courseRes, classRes]) => {
            if (!mounted) return;
            setCategories(catRes?.data || []);
            setCourses(courseRes?.courses || courseRes?.data || (Array.isArray(courseRes) ? courseRes : []));
            setClasses(classRes?.classes || classRes?.data || (Array.isArray(classRes) ? classRes : []));
        });
        return () => { mounted = false; };
    }, []);

    /* ── Data loading ── */
    const loadData = useCallback(async (page = 1) => {
        setLoading(true);
        setError('');
        try {
            const params = {
                page,
                limit: pagination.limit,
            };
            if (debouncedSearch) params.search = debouncedSearch;
            if (filterStatus) params.status = filterStatus;
            if (filterCourse) params.course_id = filterCourse;
            if (filterClass) params.class_id = filterClass;
            if (filterScope !== 'all') params.scope = filterScope;

            const quizRes = await api.getQuizzes(params);
            setQuizzes(quizRes.data || []);
            setPagination(quizRes.pagination || { page: 1, limit: 10, total: 0, totalPages: 1 });
        } catch (e) {
            setError(e.message);
            toast.error(e.message);
        } finally {
            setLoading(false);
        }
    }, [pagination.limit, debouncedSearch, filterStatus, filterCourse, filterClass, filterScope]);

    useEffect(() => {
        loadData(1);
    }, [loadData]);

    useEffect(() => {
        if (loading || initialAction !== 'edit' || !initialQuizId) return;
        const actionKey = `${initialAction}:${initialQuizId}`;
        if (handledInitialActionRef.current === actionKey) return;
        handledInitialActionRef.current = actionKey;

        const openQuiz = (quiz) => {
            setEditData(quiz);
            setWizardStep(0);
            setShowForm(true);
            onInitialActionHandled?.();
        };
        const quizFromList = quizzes.find((quiz) => String(quiz.id) === String(initialQuizId));
        if (quizFromList) {
            openQuiz(quizFromList);
            return;
        }

        api.getQuiz(initialQuizId)
            .then((response) => openQuiz(response.data || response))
            .catch((err) => {
                toast.error(err.message || 'Không thể mở bài thi cần chỉnh sửa.');
                onInitialActionHandled?.();
            });
    }, [initialAction, initialQuizId, loading, onInitialActionHandled, quizzes]);

    /* ── Delete / archive ── */
    const handleDelete = (quiz) => {
        setForceArchiveOffer(false);
        setDeleteTargetQuiz(quiz);
    };

    const handleConfirmDeleteQuiz = async () => {
        if (!deleteTargetQuiz) return;
        const hasAttempts = getAttemptCount(deleteTargetQuiz) > 0 || forceArchiveOffer;
        setDeletingQuiz(true);
        try {
            if (hasAttempts) {
                if (deleteTargetQuiz.status === 'archived') {
                    toast.info('Bài thi này đã ở trạng thái Lưu trữ (Đã đóng). Lịch sử làm bài của sinh viên được bảo toàn.');
                } else {
                    await api.updateQuiz(deleteTargetQuiz.id, { status: 'archived' });
                    toast.success('Đã chuyển bài thi sang Lưu trữ (Đã đóng) và giữ nguyên lịch sử làm bài.');
                }
            } else {
                await api.deleteQuiz(deleteTargetQuiz.id);
                toast.success('Đã xóa bài thi thành công.');
            }
            setDeleteTargetQuiz(null);
            setForceArchiveOffer(false);
            loadData(pagination.page);
        } catch (e) {
            if (
                e?.status === 409
                || e?.code === 'QUIZ_HAS_ATTEMPTS'
                || /lượt làm|lưu trữ/i.test(String(e?.message || ''))
            ) {
                setForceArchiveOffer(true);
                toast.warning('Bài thi đã phát sinh lượt làm bài nên không thể xóa vĩnh viễn. Bạn có thể bấm "Chuyển sang Lưu trữ (Đóng đề)" ngay tại hộp thoại này.');
                return;
            }
            toast.error(e.message || 'Lỗi thao tác với bài thi.');
        } finally {
            setDeletingQuiz(false);
        }
    };

    const visibleClassOptions = useMemo(() => {
        if (!filterCourse) return classes;
        return classes.filter((cls) => String(cls.course_id) === String(filterCourse));
    }, [classes, filterCourse]);

    const handleCourseFilterChange = (e) => {
        const nextCourse = e.target.value;
        setFilterCourse(nextCourse);
        if (nextCourse && filterClass) {
            const matched = classes.find((cls) => String(cls.id) === String(filterClass));
            if (matched && String(matched.course_id) !== String(nextCourse)) {
                setFilterClass('');
            }
        }
    };

    const hasActiveFilters = Boolean(
        searchTerm.trim()
        || filterStatus
        || filterCourse
        || filterClass
        || filterScope !== 'all'
    );

    const handleClearFilters = () => {
        setSearchTerm('');
        setDebouncedSearch('');
        setFilterStatus('');
        setFilterCourse('');
        setFilterClass('');
        setFilterScope('all');
    };

    /* ── Instant local refinement on current page ── */
    const filteredQuizzes = useMemo(() => {
        let list = quizzes;
        if (searchTerm.trim() && searchTerm.trim() !== debouncedSearch) {
            const q = searchTerm.toLowerCase();
            list = list.filter((quiz) =>
                quiz.title?.toLowerCase().includes(q)
                || quiz.courseCode?.toLowerCase().includes(q)
                || quiz.classCode?.toLowerCase().includes(q),
            );
        }
        return list;
    }, [quizzes, searchTerm, debouncedSearch]);

    /* ── Phân tầng đề thi & ca thi theo từng Học phần ── */
    const groupedQuizzesByCourse = useMemo(() => {
        const groups = [];
        const map = new Map();
        filteredQuizzes.forEach((quiz) => {
            const courseKey = quiz.course_id
                ? String(quiz.course_id)
                : (quiz.courseCode || 'UNASSIGNED');
            if (!map.has(courseKey)) {
                const group = {
                    key: courseKey,
                    courseId: quiz.course_id ? String(quiz.course_id) : '',
                    courseCode: quiz.courseCode || 'CHUNG',
                    courseName: quiz.courseName || quiz.categoryName || 'Đề thi học phần',
                    items: [],
                    openCount: 0,
                    commonCount: 0,
                    totalAttempts: 0,
                    classesSet: new Set(),
                };
                map.set(courseKey, group);
                groups.push(group);
            }
            const g = map.get(courseKey);
            g.items.push(quiz);
            if (getEffectiveQuizStatus(quiz, nowMs) === 'published') g.openCount += 1;
            if (quiz.scope === 'common') g.commonCount += 1;
            g.totalAttempts += getAttemptCount(quiz);
            if (quiz.classCode) g.classesSet.add(quiz.classCode);
        });
        return groups;
    }, [filteredQuizzes, nowMs]);

    const toggleCourseCollapse = useCallback((courseKey) => {
        setCollapsedCourses((prev) => ({
            ...prev,
            [courseKey]: !prev[courseKey],
        }));
    }, []);

    const allCoursesCollapsed = useMemo(() => {
        if (!groupedQuizzesByCourse.length) return false;
        return groupedQuizzesByCourse.every((g) => Boolean(collapsedCourses[g.key]));
    }, [collapsedCourses, groupedQuizzesByCourse]);

    const toggleAllCoursesCollapse = useCallback(() => {
        if (allCoursesCollapsed) {
            setCollapsedCourses({});
            return;
        }
        const next = {};
        groupedQuizzesByCourse.forEach((g) => {
            next[g.key] = true;
        });
        setCollapsedCourses(next);
    }, [allCoursesCollapsed, groupedQuizzesByCourse]);

    const deleteTargetAttempts = getAttemptCount(deleteTargetQuiz);

    /* ════════════════ RENDER ════════════════ */
    return (
        <>
            <div className="qm-panel teacher-question-bank">
                {/* ── Section heading (ẩn khi nhúng trong Admin vì AdminDashboardShell đã có topbar Đề thi & Ca thi) ── */}
                {!isAdminView && (
                    <div className="teacher-heading teacher-heading--question-bank">
                        <div className="teacher-heading__intro">
                            <span className="teacher-heading__icon" aria-hidden="true">
                                <ClipboardList size={16} />
                            </span>
                            <div className="teacher-heading-text teacher-heading-text--portal-page">
                                <h2>Quản lý bài thi</h2>
                                <p>Tổ chức đề thi chung của học phần, bài kiểm tra theo lớp học phần và ca thi trực tuyến.</p>
                            </div>
                        </div>
                        <div className="teacher-question-actions">
                            <button
                                type="button"
                                className="teacher-btn-primary"
                                onClick={() => { setEditData(null); setWizardStep(0); setShowForm(true); }}
                                id="quiz-create-btn"
                            >
                                <Plus size={17} />
                                Tạo bài thi mới
                            </button>
                        </div>
                    </div>
                )}

                {/* ── Workspace (Toolbar + Table + Pagination) ── */}
                <section className="qbank-workspace qm-workspace--compact" aria-label="Danh sách và bộ lọc bài thi">
                    <header className="qbank-toolbar">
                        <div className="qbank-toolbar__top">
                            <div className="qbank-toolbar__intro">
                                <span className="qbank-toolbar__icon" aria-hidden="true"><SlidersHorizontal size={17} /></span>
                                <div className="qbank-toolbar__title-wrap">
                                    <strong>Danh sách bài thi</strong>
                                    <span className="qbank-count-pill">{pagination.total} kết quả</span>
                                </div>
                            </div>
                            <div className="qbank-toolbar__actions">
                                <label className="qbank-search qbank-search--question">
                                    <span className="sr-only">Tìm kiếm</span>
                                    <Search size={16} aria-hidden="true" />
                                    <input
                                        type="search"
                                        placeholder="Tìm tên bài thi, học phần hoặc lớp..."
                                        value={searchTerm}
                                        onChange={(e) => setSearchTerm(e.target.value)}
                                        id="quiz-search-input"
                                        aria-label="Tìm kiếm"
                                    />
                                </label>
                                {hasActiveFilters && (
                                    <button
                                        type="button"
                                        className="qbank-clear-filters"
                                        onClick={handleClearFilters}
                                        title="Xóa bộ lọc"
                                    >
                                        <X size={14} />
                                        <span>Xóa lọc</span>
                                    </button>
                                )}
                                {isAdminView && (
                                    <button
                                        type="button"
                                        className="teacher-btn-primary"
                                        onClick={() => { setEditData(null); setWizardStep(0); setShowForm(true); }}
                                        id="quiz-create-btn"
                                    >
                                        <Plus size={16} />
                                        <span>Tạo đề thi &amp; Ca thi mới</span>
                                    </button>
                                )}
                            </div>
                        </div>

                        <div className="qbank-toolbar__filters">
                            <label className="qbank-filter-field">
                                <span>Học phần</span>
                                <select
                                    className="qbank-select"
                                    value={filterCourse}
                                    onChange={handleCourseFilterChange}
                                    id="quiz-filter-course"
                                    aria-label="Học phần"
                                >
                                    <option value="">Tất cả học phần</option>
                                    {courses.map((course) => (
                                        <option key={course.id} value={String(course.id)}>
                                            [{course.code}] {course.name}
                                        </option>
                                    ))}
                                </select>
                            </label>

                            <label className="qbank-filter-field">
                                <span>Lớp học phần</span>
                                <select
                                    className="qbank-select"
                                    value={filterClass}
                                    onChange={(e) => setFilterClass(e.target.value)}
                                    id="quiz-filter-class"
                                    aria-label="Lớp học phần"
                                >
                                    <option value="">Tất cả lớp học phần</option>
                                    {visibleClassOptions.map((cls) => (
                                        <option key={cls.id} value={String(cls.id)}>
                                            [{cls.class_code}] {cls.class_name || cls.name}
                                        </option>
                                    ))}
                                </select>
                            </label>

                            <label className="qbank-filter-field">
                                <span>Phạm vi đề thi</span>
                                <select
                                    className="qbank-select"
                                    value={filterScope}
                                    onChange={(e) => setFilterScope(e.target.value)}
                                    id="quiz-filter-scope"
                                    aria-label="Phạm vi bài thi"
                                >
                                    <option value="all">Tất cả phạm vi</option>
                                    <option value="common">⭐ Đề thi chung của môn</option>
                                    <option value="class">Đề thi lớp học phần</option>
                                </select>
                            </label>

                            <label className="qbank-filter-field">
                                <span>Trạng thái</span>
                                <select
                                    className="qbank-select"
                                    value={filterStatus}
                                    onChange={(e) => setFilterStatus(e.target.value)}
                                    id="quiz-filter-status"
                                    aria-label="Trạng thái"
                                >
                                    {STATUS_OPTIONS.map((opt) => (
                                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                                    ))}
                                </select>
                            </label>
                        </div>

                        {/* Dải chọn nhanh Học phần & Đóng/Mở phân nhóm khi dữ liệu nhiều lớp/môn */}
                        {courses.length > 0 && (
                            <div className="qm-course-ribbon" role="group" aria-label="Điều hướng nhanh theo học phần">
                                <div className="qm-course-ribbon__pills">
                                    <span className="qm-course-ribbon__label">
                                        <FolderOpen size={13} />
                                        <span>Kho đề theo môn:</span>
                                    </span>
                                    <button
                                        type="button"
                                        className={`qm-course-pill ${!filterCourse ? 'is-active' : ''}`}
                                        onClick={() => {
                                            setFilterCourse('');
                                            setFilterClass('');
                                        }}
                                    >
                                        Tất cả môn ({courses.length})
                                    </button>
                                    {courses.slice(0, 8).map((c) => {
                                        const active = String(filterCourse) === String(c.id);
                                        return (
                                            <button
                                                key={c.id}
                                                type="button"
                                                className={`qm-course-pill ${active ? 'is-active' : ''}`}
                                                onClick={() => {
                                                    const next = active ? '' : String(c.id);
                                                    setFilterCourse(next);
                                                    setFilterClass('');
                                                }}
                                                title={c.name}
                                            >
                                                <strong>{c.code}</strong>
                                                <span>{c.name}</span>
                                            </button>
                                        );
                                    })}
                                </div>
                                {groupedQuizzesByCourse.length > 1 && (
                                    <button
                                        type="button"
                                        className="qm-collapse-all-btn"
                                        onClick={toggleAllCoursesCollapse}
                                    >
                                        <Layers size={13} />
                                        <span>{allCoursesCollapsed ? 'Mở rộng tất cả môn' : 'Thu gọn theo môn'}</span>
                                    </button>
                                )}
                            </div>
                        )}
                    </header>

                    {/* ── Hierarchical Data Table (Nhóm theo Học phần -> Lớp học phần) ── */}
                    <div className="qm-table-wrap">
                    <table className="qm-table qm-table--hierarchical">
                        <thead>
                            <tr>
                                <th style={{ width: '32%', minWidth: '210px' }}>Đề thi &amp; Ca thi</th>
                                <th style={{ width: '23%', minWidth: '175px' }}>Lớp học phần / Phạm vi</th>
                                <th style={{ width: '19%', minWidth: '160px', textAlign: 'center' }}>Cấu trúc &amp; Giờ</th>
                                <th style={{ width: '14%', minWidth: '125px', textAlign: 'center' }}>Trạng thái</th>
                                <th style={{ width: '12%', minWidth: '110px', textAlign: 'center' }}>Thao tác</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                <tr><td colSpan="5"><TeacherState icon={Loader2} title="Đang tải bài thi..." spinning /></td></tr>
                            ) : error ? (
                                <tr><td colSpan="5"><TeacherState icon={AlertTriangle} title="Không tải được danh sách bài thi" description={error} tone="danger" /></td></tr>
                            ) : groupedQuizzesByCourse.length === 0 ? (
                                <tr><td colSpan="5"><TeacherState icon={ClipboardList} title="Chưa có bài thi phù hợp" description="Thử đổi bộ lọc hoặc bấm Tạo bài thi mới để khởi tạo đề thi cho lớp học phần." /></td></tr>
                            ) : (
                                groupedQuizzesByCourse.map((group) => {
                                    const isCollapsed = Boolean(collapsedCourses[group.key]);
                                    return (
                                        <Fragment key={group.key}>
                                            <tr className="qm-course-group-row">
                                                <td colSpan="5">
                                                    <div className="qm-course-group-banner">
                                                        <button
                                                            type="button"
                                                            className="qm-course-group-banner__toggle"
                                                            onClick={() => toggleCourseCollapse(group.key)}
                                                            aria-expanded={!isCollapsed}
                                                        >
                                                            <span className="qm-course-group-banner__chevron">
                                                                {isCollapsed ? <ChevronRight size={15} /> : <ChevronDown size={15} />}
                                                            </span>
                                                            <span className="qm-course-group-banner__code">{group.courseCode}</span>
                                                            <strong className="qm-course-group-banner__name">{group.courseName}</strong>
                                                        </button>
                                                        <div className="qm-course-group-banner__meta">
                                                            <span className="qm-course-group-stat">
                                                                <BookOpen size={12} />
                                                                <b>{group.items.length}</b> đề thi
                                                            </span>
                                                            {group.classesSet.size > 0 && (
                                                                <span className="qm-course-group-stat">
                                                                    <School size={12} />
                                                                    <b>{group.classesSet.size}</b> lớp ({Array.from(group.classesSet).slice(0, 3).join(', ')})
                                                                </span>
                                                            )}
                                                            <span className={`qm-course-group-stat ${group.openCount > 0 ? 'is-live' : ''}`}>
                                                                <CheckCircle2 size={12} />
                                                                <b>{group.openCount}</b> đang mở
                                                            </span>
                                                            <span className="qm-course-group-stat">
                                                                <Users size={12} />
                                                                <b>{group.totalAttempts}</b> lượt nộp
                                                            </span>
                                                        </div>
                                                    </div>
                                                </td>
                                            </tr>

                                            {!isCollapsed && group.items.map((q) => {
                                                const attemptCount = getAttemptCount(q);
                                                const effectiveStatus = getEffectiveQuizStatus(q, nowMs);
                                                const expired = isQuizExpired(q, nowMs);
                                                const scheduled = effectiveStatus === 'scheduled';
                                                const openLabel = formatCompactSchedule(q.open_time || q.open_at);

                                                return (
                                                    <tr key={q.id} className="qm-exam-row">
                                                        {/* ── 1. Tên bài thi & Hình thức ── */}
                                                        <td className="qm-cell-name">
                                                            <div className="qm-cell-name__title">{q.title}</div>
                                                            <div className="qm-cell-name__subline">
                                                                {q.assessmentComponentName ? (
                                                                    <span
                                                                        className="qm-exam-kind-tag is-official"
                                                                        style={{
                                                                            background: q.assessmentComponentIsFinalExam ? '#eef2ff' : '#eff6ff',
                                                                            color: q.assessmentComponentIsFinalExam ? '#4338ca' : '#1d4ed8',
                                                                            borderColor: q.assessmentComponentIsFinalExam ? '#c7d2fe' : '#bfdbfe',
                                                                        }}
                                                                    >
                                                                        <Layers size={11} style={{ marginRight: 3, verticalAlign: 'middle' }} />
                                                                        {q.assessmentComponentName}
                                                                        {q.assessmentComponentWeight != null ? ` (${Number(q.assessmentComponentWeight).toFixed(0)}%)` : ''}
                                                                        {q.assessmentComponentIsFinalExam ? ' · Thi KTHP' : ''}
                                                                    </span>
                                                                ) : (
                                                                    <span className="qm-exam-kind-tag is-official">
                                                                        Ca thi / Kiểm tra chính thức
                                                                    </span>
                                                                )}
                                                                {q.parent_quiz_id && (
                                                                    <span className="qm-exam-kind-tag is-derived">
                                                                        Sinh từ đề chung
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </td>

                                                        {/* ── 2. Lớp học phần / Phạm vi ── */}
                                                        <td>
                                                            {q.scope === 'common' ? (
                                                                <div className="qm-scope-cell">
                                                                    <span className="qm-scope-badge is-common">
                                                                        ⭐ Đề chung học phần
                                                                    </span>
                                                                    <small>
                                                                        {Number(q.scheduled_classes_count || 0) > 0
                                                                            ? `${q.scheduled_classes_count} lớp đã xếp lịch`
                                                                            : 'Chưa xếp lịch lớp'}
                                                                    </small>
                                                                </div>
                                                            ) : q.classCode ? (
                                                                <div className="qm-scope-cell">
                                                                    <span className="qm-scope-badge is-class" title={q.className || q.classCode}>
                                                                        <School size={12} />
                                                                        Lớp {q.classCode}
                                                                    </span>
                                                                </div>
                                                            ) : (
                                                                <span className="qm-scope-badge is-neutral">Toàn học phần</span>
                                                            )}
                                                        </td>

                                                        {/* ── 3. Cấu trúc & Thời lượng ── */}
                                                        <td style={{ textAlign: 'center' }}>
                                                            <div className="qm-structure-cell">
                                                                <strong>
                                                                    <ClipboardList size={13} /> {q.question_count || 0} câu • {Number(q.exam_set_count || 1)} mã đề
                                                                </strong>
                                                                <span>
                                                                    <Clock3 size={12} /> {q.duration || 0} phút
                                                                </span>
                                                            </div>
                                                        </td>

                                                        {/* ── 5. Trạng thái & Lượt nộp ── */}
                                                        <td className="qm-cell-status">
                                                            <span className={`qm-badge qm-badge--${effectiveStatus}`}>
                                                                {statusLabel(effectiveStatus)}
                                                            </span>
                                                            {scheduled && openLabel ? (
                                                                <small style={{ color: '#2563eb', fontWeight: 600 }}>Mở: {openLabel}</small>
                                                            ) : expired && q.status === 'published' ? (
                                                                <small style={{ color: '#dc2626', fontWeight: 600 }}>
                                                                    Hết hạn ca thi{attemptCount > 0 ? ` · ${attemptCount} nộp` : ''}
                                                                </small>
                                                            ) : (
                                                                <small>{attemptCount} lượt nộp</small>
                                                            )}
                                                        </td>

                                                        {/* ── 6. Thao tác ── */}
                                                        <td className="qm-col-actions">
                                                            <div className="qm-actions">
                                                                {q.scope === 'common' && (
                                                                    <button
                                                                        className="qm-icon-btn"
                                                                        style={{ color: '#6d28d9', background: '#f5f3ff', borderColor: '#ddd6fe' }}
                                                                        onClick={() => setScheduleTargetQuiz(q)}
                                                                        title="Lên lịch thi cho Lớp học phần"
                                                                    >
                                                                        <CalendarPlus size={14} />
                                                                    </button>
                                                                )}
                                                                <button
                                                                    className="qm-icon-btn qm-icon-btn--edit"
                                                                    onClick={() => { setEditData(q); setWizardStep(0); setShowForm(true); }}
                                                                    title="Chỉnh sửa"
                                                                >
                                                                    <Edit3 size={14} />
                                                                </button>
                                                                <button
                                                                    className="qm-icon-btn qm-icon-btn--danger"
                                                                    onClick={() => handleDelete(q)}
                                                                    title={attemptCount > 0 ? 'Lưu trữ' : 'Xóa'}
                                                                >
                                                                    {attemptCount > 0 ? <Archive size={14} /> : <Trash2 size={14} />}
                                                                </button>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </Fragment>
                                    );
                                })
                            )}
                        </tbody>
                    </table>

                    {/* ── Pagination ── */}
                    <div className="qm-pagination">
                        <span>Đang hiển thị {filteredQuizzes.length} / {pagination.total} bài thi</span>
                        <div>
                            <button disabled={pagination.page <= 1} onClick={() => loadData(pagination.page - 1)}>Trước</button>
                            <span className="qm-pagination__current">{pagination.page} / {pagination.totalPages}</span>
                            <button disabled={pagination.page >= pagination.totalPages} onClick={() => loadData(pagination.page + 1)}>Sau</button>
                        </div>
                    </div>
                </div>
                </section>
            </div>

            {/* ── Modals ── */}
            {showForm && (
                <TeacherQuizWizard
                    editData={editData}
                    categories={categories}
                    courses={courses}
                    defaultCourseId={filterCourse}
                    initialStep={wizardStep}
                    onClose={() => { setShowForm(false); setEditData(null); }}
                    onSaved={() => { setShowForm(false); setEditData(null); loadData(pagination.page); }}
                />
            )}

            {scheduleTargetQuiz && (
                <ScheduleCommonQuizModal
                    quiz={scheduleTargetQuiz}
                    onClose={() => setScheduleTargetQuiz(null)}
                    onScheduled={() => loadData(pagination.page)}
                />
            )}

            <ConfirmModal
                isOpen={Boolean(deleteTargetQuiz)}
                title={(deleteTargetAttempts > 0 || forceArchiveOffer) ? 'Không thể xóa cứng — Gợi ý Lưu trữ bài thi' : 'Xác nhận xóa bài thi'}
                message={
                    deleteTargetQuiz && (
                        <div>
                            <p style={{ margin: 0, color: '#334155', lineHeight: 1.55 }}>
                                {(deleteTargetAttempts > 0 || forceArchiveOffer) ? (
                                    <>
                                        Bài thi <strong style={{ color: '#0f172a' }}>&quot;{deleteTargetQuiz.title}&quot;</strong> đã phát sinh <strong>{Math.max(1, deleteTargetAttempts)}</strong> lượt làm bài của sinh viên nên hệ thống <strong>chặn xóa vĩnh viễn</strong> để bảo vệ toàn vẹn dữ liệu điểm số &amp; chuẩn đầu ra (OBE).
                                    </>
                                ) : (
                                    <>
                                        Bạn có chắc muốn xóa vĩnh viễn bài thi <strong style={{ color: '#0f172a' }}>&quot;{deleteTargetQuiz.title}&quot;</strong>?
                                    </>
                                )}
                            </p>
                            <p style={{ margin: '8px 0 0', fontSize: '12.5px', color: '#475569', lineHeight: 1.5, background: (deleteTargetAttempts > 0 || forceArchiveOffer) ? '#fffbeb' : 'transparent', padding: (deleteTargetAttempts > 0 || forceArchiveOffer) ? '8px 10px' : 0, borderRadius: 6, border: (deleteTargetAttempts > 0 || forceArchiveOffer) ? '1px solid #fde68a' : 'none' }}>
                                {(deleteTargetAttempts > 0 || forceArchiveOffer)
                                    ? (deleteTargetQuiz.status === 'archived'
                                        ? '💡 Bài thi này hiện đã ở trạng thái "Đã đóng" (Lưu trữ). Toàn bộ kết quả thi của sinh viên được lưu trữ an toàn.'
                                        : '💡 Giải pháp khuyến nghị: Chuyển bài thi sang trạng thái "Đã đóng" (Lưu trữ) để ngừng nhận bài mới nhưng vẫn bảo toàn lịch sử làm bài và bảng điểm của sinh viên.')
                                    : 'Bài thi chưa có lượt làm bài nào nên sẽ được xóa hoàn toàn khỏi hệ thống.'}
                            </p>
                        </div>
                    )
                }
                confirmText={
                    (deleteTargetAttempts > 0 || forceArchiveOffer)
                        ? (deleteTargetQuiz?.status === 'archived' ? 'Đã hiểu (Đóng)' : 'Chuyển sang Lưu trữ (Đóng đề)')
                        : 'Xóa vĩnh viễn'
                }
                cancelText="Hủy bỏ"
                variant={(deleteTargetAttempts > 0 || forceArchiveOffer) ? 'warning' : 'danger'}
                loading={deletingQuiz}
                onConfirm={handleConfirmDeleteQuiz}
                onClose={() => {
                    if (!deletingQuiz) {
                        setDeleteTargetQuiz(null);
                        setForceArchiveOffer(false);
                    }
                }}
            />
        </>
    );
}
