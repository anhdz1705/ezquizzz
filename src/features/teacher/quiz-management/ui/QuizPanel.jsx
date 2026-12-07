import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import {
    AlertTriangle, Archive, BarChart3, CalendarPlus, ChevronDown, ChevronRight, ChevronsUpDown,
    ClipboardList, Edit3, Eye, MoreHorizontal, Plus, Search, Trash2, X,
} from 'lucide-react';
import * as api from '@/features/teacher/api';
import TeacherState from '@/features/teacher/shared/ui/TeacherState';
import TeacherQuizWizard from '@/features/teacher/quiz-builder/ui/TeacherQuizWizard';
import ScheduleCommonQuizModal from './ScheduleCommonQuizModal';
import ConfirmModal from '@/shared/ui/ConfirmModal';

/* ════════════════ helpers ════════════════ */
const statusLabel = (s) => (
    s === 'published'
        ? 'Đang mở'
        : s === 'scheduled'
            ? 'Sắp diễn ra'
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

const pad2 = (n) => String(n).padStart(2, '0');

const formatDayMonth = (d) => `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}`;
const formatHourMin = (d) => `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;

const formatScheduleWindow = (quiz) => {
    const openRaw = quiz?.open_time || quiz?.open_at;
    const closeRaw = quiz?.close_time || quiz?.close_at;
    const openDate = openRaw ? new Date(openRaw) : null;
    const closeDate = closeRaw ? new Date(closeRaw) : null;
    const hasOpen = openDate && !Number.isNaN(openDate.getTime());
    const hasClose = closeDate && !Number.isNaN(closeDate.getTime());

    if (hasOpen && hasClose) {
        const sameDay = (
            openDate.getFullYear() === closeDate.getFullYear()
            && openDate.getMonth() === closeDate.getMonth()
            && openDate.getDate() === closeDate.getDate()
        );
        if (sameDay) {
            return `${formatDayMonth(openDate)} · ${formatHourMin(openDate)}–${formatHourMin(closeDate)}`;
        }
        return `${formatDayMonth(openDate)} ${formatHourMin(openDate)} – ${formatDayMonth(closeDate)} ${formatHourMin(closeDate)}`;
    }
    if (hasOpen) return `Mở ${formatDayMonth(openDate)} · ${formatHourMin(openDate)}`;
    if (hasClose) return `Đóng ${formatDayMonth(closeDate)} · ${formatHourMin(closeDate)}`;
    return 'Mở linh hoạt';
};

const getAttemptCount = (quiz) => Number(quiz?.attemptCount ?? quiz?.attempts ?? 0);
const getSubmittedStudents = (quiz) => Number(quiz?.submittedStudents ?? quiz?.attempts ?? quiz?.attemptCount ?? 0);
const getEnrolledCount = (quiz) => Number(quiz?.enrolledCount ?? 0);

const buildExamSubline = (q) => {
    const parts = [];
    if (q.assessmentComponentName) {
        const weightSuffix = q.assessmentComponentWeight != null ? ` (${Number(q.assessmentComponentWeight).toFixed(0)}%)` : '';
        parts.push(`${q.assessmentComponentName}${weightSuffix}`);
    } else if (q.parent_quiz_id) {
        parts.push('Sinh từ đề chung');
    }

    if (q.scope === 'common') {
        const scheduledCount = Number(q.scheduled_classes_count || 0);
        parts.push(scheduledCount > 0 ? `Đề chung · ${scheduledCount} lớp đã xếp lịch` : 'Đề chung học phần');
    } else if (q.classCode) {
        parts.push(`Lớp ${q.classCode}`);
    } else {
        parts.push('Toàn học phần');
    }

    return parts.join(' · ');
};

/* ════════════════ QUIZ PANEL ════════════════ */
export default function QuizPanel({
    initialQuizId = '',
    initialAction = '',
    onInitialActionHandled,
    isAdminView = false,
    onOpenMonitor,
    onOpenResults,
}) {
    const [quizzes, setQuizzes] = useState([]);
    const [statusCounts, setStatusCounts] = useState({ all: 0, published: 0, scheduled: 0, archived: 0, draft: 0 });
    const [categories, setCategories] = useState([]);
    const [courses, setCourses] = useState([]);
    const [classes, setClasses] = useState([]);
    const [pagination, setPagination] = useState({ page: 1, limit: 25, total: 0, totalPages: 1 });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [collapsedCourses, setCollapsedCourses] = useState({});
    const [openMenuQuizId, setOpenMenuQuizId] = useState(null);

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
        if (!openMenuQuizId) return undefined;
        const handleClickOutside = (e) => {
            if (!e.target.closest?.('.qm-row-menu')) {
                setOpenMenuQuizId(null);
            }
        };
        const handleEscape = (e) => {
            if (e.key === 'Escape') setOpenMenuQuizId(null);
        };
        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('keydown', handleEscape);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('keydown', handleEscape);
        };
    }, [openMenuQuizId]);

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
            const rows = quizRes.data || [];
            setQuizzes(rows);
            setPagination(quizRes.pagination || { page: 1, limit: 25, total: rows.length, totalPages: 1 });
            if (quizRes.statusCounts) {
                setStatusCounts(quizRes.statusCounts);
            } else {
                const counts = { all: quizRes.pagination?.total ?? rows.length, published: 0, scheduled: 0, archived: 0, draft: 0 };
                rows.forEach((q) => {
                    const st = getEffectiveQuizStatus(q, Date.now());
                    if (counts[st] != null) counts[st] += 1;
                });
                setStatusCounts(counts);
            }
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
        setOpenMenuQuizId(null);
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
                || quiz.courseName?.toLowerCase().includes(q)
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
                    totalSubmitted: 0,
                    totalEnrolled: 0,
                    classesSet: new Set(),
                };
                map.set(courseKey, group);
                groups.push(group);
            }
            const g = map.get(courseKey);
            g.items.push(quiz);
            if (getEffectiveQuizStatus(quiz, nowMs) === 'published') g.openCount += 1;
            g.totalSubmitted += getSubmittedStudents(quiz);
            g.totalEnrolled += getEnrolledCount(quiz);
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

    const statusTabs = useMemo(() => {
        const tabs = [
            { value: '', label: 'Tất cả', count: statusCounts.all, tone: 'neutral' },
            { value: 'published', label: 'Đang mở', count: statusCounts.published, tone: 'live' },
            { value: 'scheduled', label: 'Sắp diễn ra', count: statusCounts.scheduled, tone: 'scheduled' },
            { value: 'archived', label: 'Đã đóng', count: statusCounts.archived, tone: 'closed' },
        ];
        if (statusCounts.draft > 0 || filterStatus === 'draft') {
            tabs.push({ value: 'draft', label: 'Nháp', count: statusCounts.draft, tone: 'closed' });
        }
        return tabs;
    }, [statusCounts, filterStatus]);

    const deleteTargetAttempts = getAttemptCount(deleteTargetQuiz);

    const openEditModal = (quiz) => {
        setOpenMenuQuizId(null);
        setEditData(quiz);
        setWizardStep(0);
        setShowForm(true);
    };

    const renderPrimaryAction = (q, effectiveStatus) => {
        if (q.scope === 'common') {
            return (
                <button
                    type="button"
                    className="qm-action-pill"
                    onClick={() => setScheduleTargetQuiz(q)}
                    title="Lên lịch thi cho lớp học phần"
                >
                    Xếp lịch
                </button>
            );
        }
        if (effectiveStatus === 'published' && onOpenMonitor) {
            return (
                <button
                    type="button"
                    className="qm-action-pill"
                    onClick={() => onOpenMonitor(q)}
                    title="Mở phòng giám sát trực tuyến"
                >
                    Giám sát
                </button>
            );
        }
        if (effectiveStatus === 'archived' && onOpenResults) {
            return (
                <button
                    type="button"
                    className="qm-action-pill"
                    onClick={() => onOpenResults(q)}
                    title="Xem báo cáo & kết quả bài thi"
                >
                    Kết quả
                </button>
            );
        }
        return (
            <button
                type="button"
                className="qm-action-pill"
                onClick={() => openEditModal(q)}
                title="Chỉnh sửa đề thi & lịch ca thi"
            >
                Chỉnh sửa
            </button>
        );
    };

    /* ════════════════ RENDER ════════════════ */
    return (
        <>
            <div className="qm-panel qm-panel--clean teacher-question-bank">
                {/* ── Section heading (Teacher portal) ── */}
                {!isAdminView && (
                    <div className="teacher-heading teacher-heading--question-bank">
                        <div className="teacher-heading__intro">
                            <span className="teacher-heading__icon" aria-hidden="true">
                                <ClipboardList size={16} />
                            </span>
                            <div className="teacher-heading-text teacher-heading-text--portal-page">
                                <h2>Quản lý Đề thi &amp; Ca thi</h2>
                                <p>Điều phối ca thi tập trung, theo dõi tiến độ nộp bài và quản lý đề thi từ ngân hàng CLO.</p>
                            </div>
                        </div>
                        <div className="teacher-question-actions">
                            <button
                                type="button"
                                className="teacher-btn-primary"
                                onClick={() => { setEditData(null); setWizardStep(0); setShowForm(true); }}
                                id="quiz-create-btn"
                            >
                                <Plus size={16} />
                                Tạo bài thi mới
                            </button>
                        </div>
                    </div>
                )}

                {/* ── Unified Clean Workspace Card ── */}
                <section className="qm-clean-card" aria-label="Danh sách và bộ lọc bài thi">
                    {/* Row 1: Segmented Status Tabs + Collapse Toggle + Create CTA (Admin) */}
                    <div className="qm-clean-top">
                        <div className="qm-status-tabs" role="tablist" aria-label="Lọc theo trạng thái bài thi">
                            {statusTabs.map((tab) => {
                                const active = filterStatus === tab.value;
                                return (
                                    <button
                                        key={tab.value || 'all'}
                                        type="button"
                                        role="tab"
                                        aria-selected={active}
                                        className={`qm-status-tab ${active ? 'is-active' : ''}`}
                                        onClick={() => setFilterStatus(tab.value)}
                                    >
                                        <span>{tab.label}</span>
                                        <span className={`qm-status-tab__count is-${tab.tone}`}>{tab.count}</span>
                                    </button>
                                );
                            })}
                        </div>

                        <div className="qm-clean-top__actions">
                            {groupedQuizzesByCourse.length > 1 && (
                                <button
                                    type="button"
                                    className="qm-clean-outline-btn"
                                    onClick={toggleAllCoursesCollapse}
                                >
                                    <ChevronsUpDown size={14} />
                                    <span>{allCoursesCollapsed ? 'Mở rộng theo môn' : 'Thu gọn theo môn'}</span>
                                </button>
                            )}
                            {isAdminView && (
                                <button
                                    type="button"
                                    className="teacher-btn-primary qm-clean-primary-btn"
                                    onClick={() => { setEditData(null); setWizardStep(0); setShowForm(true); }}
                                    id="quiz-create-btn"
                                >
                                    <Plus size={16} />
                                    <span>Tạo đề thi &amp; Ca thi mới</span>
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Row 2: Single-line Search + Compact Inline Dropdowns */}
                    <div className="qm-clean-filters">
                        <label className="qm-clean-search">
                            <span className="sr-only">Tìm kiếm</span>
                            <Search size={15} aria-hidden="true" />
                            <input
                                type="search"
                                placeholder="Tìm tên bài thi, mã học phần hoặc lớp..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                id="quiz-search-input"
                                aria-label="Tìm kiếm"
                            />
                        </label>

                        <select
                            className="qm-clean-select"
                            value={filterCourse}
                            onChange={handleCourseFilterChange}
                            id="quiz-filter-course"
                            aria-label="Học phần"
                        >
                            <option value="">Học phần: Tất cả ({courses.length} môn)</option>
                            {courses.map((course) => (
                                <option key={course.id} value={String(course.id)}>
                                    {course.code} — {course.name}
                                </option>
                            ))}
                        </select>

                        <select
                            className="qm-clean-select"
                            value={filterClass}
                            onChange={(e) => setFilterClass(e.target.value)}
                            id="quiz-filter-class"
                            aria-label="Lớp học phần"
                        >
                            <option value="">Lớp: Tất cả</option>
                            {visibleClassOptions.map((cls) => (
                                <option key={cls.id} value={String(cls.id)}>
                                    {cls.class_code}{cls.class_name ? ` — ${cls.class_name}` : ''}
                                </option>
                            ))}
                        </select>

                        <select
                            className="qm-clean-select qm-clean-select--narrow"
                            value={filterScope}
                            onChange={(e) => setFilterScope(e.target.value)}
                            id="quiz-filter-scope"
                            aria-label="Phạm vi bài thi"
                        >
                            <option value="all">Phạm vi: Tất cả</option>
                            <option value="common">Đề thi chung của môn</option>
                            <option value="class">Đề thi lớp học phần</option>
                        </select>

                        {hasActiveFilters && (
                            <button
                                type="button"
                                className="qm-clean-clear-btn"
                                onClick={handleClearFilters}
                                title="Xóa bộ lọc"
                            >
                                <X size={14} />
                                <span>Xóa lọc</span>
                            </button>
                        )}
                    </div>

                    {/* ── Clean Hierarchical Table ── */}
                    <div className="qm-clean-table-wrap">
                        <table className="qm-clean-table">
                            <thead>
                                <tr>
                                    <th style={{ width: '34%', minWidth: '230px' }}>Đề thi &amp; Lớp học phần</th>
                                    <th style={{ width: '22%', minWidth: '175px' }}>Lịch ca thi &amp; Cấu trúc</th>
                                    <th style={{ width: '18%', minWidth: '150px' }}>Tiến độ nộp bài</th>
                                    <th style={{ width: '12%', minWidth: '115px' }}>Trạng thái</th>
                                    <th style={{ width: '14%', minWidth: '130px', textAlign: 'right' }}>Thao tác</th>
                                </tr>
                            </thead>
                            <tbody>
                                {loading && quizzes.length === 0 ? (
                                    [0, 1, 2, 3].map((idx) => (
                                        <tr key={`skeleton-${idx}`} className="qm-clean-skeleton-row">
                                            <td colSpan="5">
                                                <div className="teacher-overview-skeleton" style={{ minHeight: idx === 0 ? '36px' : '54px', borderRadius: '8px' }} />
                                            </td>
                                        </tr>
                                    ))
                                ) : error ? (
                                    <tr>
                                        <td colSpan="5">
                                            <TeacherState icon={AlertTriangle} title="Không tải được danh sách bài thi" description={error} tone="danger" />
                                        </td>
                                    </tr>
                                ) : groupedQuizzesByCourse.length === 0 ? (
                                    <tr>
                                        <td colSpan="5">
                                            <TeacherState
                                                icon={ClipboardList}
                                                title="Chưa có bài thi phù hợp"
                                                description="Thử đổi bộ lọc hoặc bấm Tạo đề thi mới để khởi tạo ca thi cho lớp học phần."
                                            />
                                        </td>
                                    </tr>
                                ) : (
                                    groupedQuizzesByCourse.map((group, groupIdx) => {
                                        const isCollapsed = Boolean(collapsedCourses[group.key]);
                                        const isLastGroup = groupIdx === groupedQuizzesByCourse.length - 1;
                                        const classListText = Array.from(group.classesSet).slice(0, 3).join(', ');
                                        const summaryParts = [
                                            `${group.items.length} đề thi`,
                                            group.classesSet.size > 0
                                                ? `${group.classesSet.size} lớp (${classListText}${group.classesSet.size > 3 ? ', …' : ''})`
                                                : null,
                                            group.totalEnrolled > 0
                                                ? `${group.totalSubmitted}/${group.totalEnrolled} SV đã nộp`
                                                : `${group.totalSubmitted} lượt nộp`,
                                        ].filter(Boolean).join(' · ');

                                        return (
                                            <Fragment key={group.key}>
                                                <tr className="qm-clean-group-row">
                                                    <td colSpan="5">
                                                        <div className="qm-clean-group-bar">
                                                            <button
                                                                type="button"
                                                                className="qm-clean-group-bar__toggle"
                                                                onClick={() => toggleCourseCollapse(group.key)}
                                                                aria-expanded={!isCollapsed}
                                                            >
                                                                <span className="qm-clean-group-bar__chevron">
                                                                    {isCollapsed ? <ChevronRight size={15} /> : <ChevronDown size={15} />}
                                                                </span>
                                                                <span className="qm-clean-group-bar__code">{group.courseCode}</span>
                                                                <strong className="qm-clean-group-bar__name">{group.courseName}</strong>
                                                            </button>
                                                            <span className="qm-clean-group-bar__summary">{summaryParts}</span>
                                                        </div>
                                                    </td>
                                                </tr>

                                                {!isCollapsed && group.items.map((q, itemIdx) => {
                                                    const openMenuUpward = isLastGroup && filteredQuizzes.length >= 3 && itemIdx >= group.items.length - 2;
                                                    const attemptCount = getAttemptCount(q);
                                                    const submittedCount = getSubmittedStudents(q);
                                                    const enrolledCount = getEnrolledCount(q);
                                                    const progressPct = enrolledCount > 0
                                                        ? Math.min(100, Math.round((submittedCount / enrolledCount) * 100))
                                                        : 0;
                                                    const effectiveStatus = getEffectiveQuizStatus(q, nowMs);
                                                    const scheduleLabel = formatScheduleWindow(q);
                                                    const subline = buildExamSubline(q);
                                                    const menuOpen = openMenuQuizId === q.id;
                                                    const progressTone = progressPct >= 80 ? 'is-high' : progressPct > 0 ? 'is-mid' : 'is-zero';

                                                    return (
                                                        <tr key={q.id} className="qm-clean-row">
                                                            {/* 1. Đề thi & Lớp học phần */}
                                                            <td>
                                                                <div className="qm-clean-title">{q.title}</div>
                                                                <div className="qm-clean-sub">{subline}</div>
                                                            </td>

                                                            {/* 2. Lịch ca thi & Cấu trúc */}
                                                            <td>
                                                                <div className="qm-clean-schedule">{scheduleLabel}</div>
                                                                <div className="qm-clean-sub">
                                                                    {q.duration || 0} phút · {q.question_count || 0} câu · {Number(q.exam_set_count || 1)} mã đề
                                                                </div>
                                                            </td>

                                                            {/* 3. Tiến độ nộp bài */}
                                                            <td>
                                                                {enrolledCount > 0 ? (
                                                                    <div className="qm-progress">
                                                                        <div className="qm-progress__top">
                                                                            <strong>{submittedCount}/{enrolledCount} SV</strong>
                                                                            <span>{progressPct}%</span>
                                                                        </div>
                                                                        <div className="qm-progress__track" aria-hidden="true">
                                                                            <div
                                                                                className={`qm-progress__fill ${progressTone}`}
                                                                                style={{ width: `${progressPct}%` }}
                                                                            />
                                                                        </div>
                                                                    </div>
                                                                ) : (
                                                                    <div className="qm-progress qm-progress--plain">
                                                                        <strong>{attemptCount} lượt nộp</strong>
                                                                        <span>{q.scope === 'common' ? 'Đề gốc học phần' : 'Chưa gắn sĩ số lớp'}</span>
                                                                    </div>
                                                                )}
                                                            </td>

                                                            {/* 4. Trạng thái (duy nhất 1 badge màu trên dòng) */}
                                                            <td>
                                                                <span className={`qm-clean-status is-${effectiveStatus}`}>
                                                                    {(effectiveStatus === 'published' || effectiveStatus === 'scheduled') && (
                                                                        <span className="qm-clean-status__dot" aria-hidden="true" />
                                                                    )}
                                                                    {statusLabel(effectiveStatus)}
                                                                </span>
                                                            </td>

                                                            {/* 5. Thao tác */}
                                                            <td className="qm-clean-actions-cell">
                                                                <div className="qm-clean-actions">
                                                                    {renderPrimaryAction(q, effectiveStatus)}
                                                                    <div className="qm-row-menu">
                                                                        <button
                                                                            type="button"
                                                                            className={`qm-row-menu__trigger ${menuOpen ? 'is-open' : ''}`}
                                                                            onClick={() => setOpenMenuQuizId(menuOpen ? null : q.id)}
                                                                            aria-label="Thao tác khác"
                                                                            aria-expanded={menuOpen}
                                                                            title="Thao tác khác"
                                                                        >
                                                                            <MoreHorizontal size={15} />
                                                                        </button>
                                                                        {menuOpen && (
                                                                            <div className={`qm-row-menu__popover ${openMenuUpward ? 'is-upward' : ''}`} role="menu">
                                                                                <button
                                                                                    type="button"
                                                                                    role="menuitem"
                                                                                    onClick={() => openEditModal(q)}
                                                                                >
                                                                                    <Edit3 size={14} />
                                                                                    <span>Chỉnh sửa đề thi</span>
                                                                                </button>
                                                                                {q.scope === 'common' && (
                                                                                    <button
                                                                                        type="button"
                                                                                        role="menuitem"
                                                                                        onClick={() => {
                                                                                            setOpenMenuQuizId(null);
                                                                                            setScheduleTargetQuiz(q);
                                                                                        }}
                                                                                    >
                                                                                        <CalendarPlus size={14} />
                                                                                        <span>Xếp lịch cho lớp</span>
                                                                                    </button>
                                                                                )}
                                                                                {onOpenMonitor && effectiveStatus !== 'draft' && q.scope !== 'common' && (
                                                                                    <button
                                                                                        type="button"
                                                                                        role="menuitem"
                                                                                        onClick={() => {
                                                                                            setOpenMenuQuizId(null);
                                                                                            onOpenMonitor(q);
                                                                                        }}
                                                                                    >
                                                                                        <Eye size={14} />
                                                                                        <span>Giám sát phòng thi</span>
                                                                                    </button>
                                                                                )}
                                                                                {onOpenResults && effectiveStatus !== 'draft' && q.scope !== 'common' && (
                                                                                    <button
                                                                                        type="button"
                                                                                        role="menuitem"
                                                                                        onClick={() => {
                                                                                            setOpenMenuQuizId(null);
                                                                                            onOpenResults(q);
                                                                                        }}
                                                                                    >
                                                                                        <BarChart3 size={14} />
                                                                                        <span>Xem báo cáo kết quả</span>
                                                                                    </button>
                                                                                )}
                                                                                <div className="qm-row-menu__divider" />
                                                                                <button
                                                                                    type="button"
                                                                                    role="menuitem"
                                                                                    className="is-danger"
                                                                                    onClick={() => handleDelete(q)}
                                                                                >
                                                                                    {attemptCount > 0 ? <Archive size={14} /> : <Trash2 size={14} />}
                                                                                    <span>{attemptCount > 0 ? 'Lưu trữ (Đóng đề)' : 'Xóa bài thi'}</span>
                                                                                </button>
                                                                            </div>
                                                                        )}
                                                                    </div>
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
                                        ? 'Bài thi này hiện đã ở trạng thái "Đã đóng" (Lưu trữ). Toàn bộ kết quả thi của sinh viên được lưu trữ an toàn.'
                                        : 'Giải pháp khuyến nghị: Chuyển bài thi sang trạng thái "Đã đóng" (Lưu trữ) để ngừng nhận bài mới nhưng vẫn bảo toàn lịch sử làm bài và bảng điểm của sinh viên.')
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
