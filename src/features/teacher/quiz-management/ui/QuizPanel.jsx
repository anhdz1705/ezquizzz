import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import {
    AlertTriangle, Archive, CalendarPlus, CheckCircle2, ClipboardList, Clock3, Copy,
    Edit3, GraduationCap, Link2, Loader2, Plus, School, Search, ShieldCheck, Trash2, SlidersHorizontal, Users, X,
} from 'lucide-react';
import * as api from '@/features/teacher/api';
import TeacherState from '@/features/teacher/shared/ui/TeacherState';
import TeacherQuizWizard from '@/features/teacher/quiz-builder/ui/TeacherQuizWizard';
import ShareQuizModal from './ShareQuizModal';
import ScheduleCommonQuizModal from './ScheduleCommonQuizModal';
import ConfirmModal from '@/shared/ui/ConfirmModal';

/* ════════════════ helpers ════════════════ */
const STATUS_OPTIONS = [
    { value: '', label: 'Tất cả trạng thái' },
    { value: 'published', label: 'Đang mở' },
    { value: 'draft', label: 'Nháp' },
    { value: 'archived', label: 'Đã đóng' },
];

const statusLabel = (s) =>
    s === 'published' ? 'Đang mở' : s === 'draft' ? 'Nháp' : 'Đã đóng';

const isQuizExpired = (quiz) => {
    const closeRef = quiz?.close_time || quiz?.close_at;
    if (!closeRef) return false;
    return new Date(closeRef).getTime() <= Date.now();
};

const getEffectiveQuizStatus = (quiz) => {
    if (!quiz) return 'draft';
    if (quiz.status === 'archived') return 'archived';
    if (quiz.status === 'draft') return 'draft';
    if (quiz.status === 'published' && isQuizExpired(quiz)) {
        return 'archived';
    }
    return quiz.status;
};

const getAttemptCount = (quiz) => Number(quiz?.attemptCount ?? quiz?.attempts ?? 0);

const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text).then(
        () => toast.success('Đã sao chép!'),
        () => toast.error('Không thể sao chép.'),
    );
};

const generateQuizCode = (quiz) => {
    if (quiz.join_code) return quiz.join_code;
    const id = quiz.id;
    const raw = typeof id === 'number' ? id.toString(36) : String(id).slice(0, 6);
    return raw.toUpperCase().padStart(4, '0');
};

/* ════════════════ QUIZ PANEL ════════════════ */
export default function QuizPanel({ initialQuizId = '', initialAction = '', onInitialActionHandled, isAdminView = false }) {
    const [quizzes, setQuizzes] = useState([]);
    const [categories, setCategories] = useState([]);
    const [courses, setCourses] = useState([]);
    const [classes, setClasses] = useState([]);
    const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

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
    const [shareQuiz, setShareQuiz] = useState(null);
    const [scheduleTargetQuiz, setScheduleTargetQuiz] = useState(null);
    const [deleteTargetQuiz, setDeleteTargetQuiz] = useState(null);
    const [deletingQuiz, setDeletingQuiz] = useState(false);
    const [forceArchiveOffer, setForceArchiveOffer] = useState(false);
    const handledInitialActionRef = useRef('');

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
                quiz.title?.toLowerCase().includes(q) ||
                generateQuizCode(quiz).toLowerCase().includes(q),
            );
        }
        return list;
    }, [quizzes, searchTerm, debouncedSearch]);

    const deleteTargetAttempts = getAttemptCount(deleteTargetQuiz);

    const quizMetrics = useMemo(() => {
        const total = Number(pagination.total || filteredQuizzes.length || 0);
        const activeOpen = filteredQuizzes.filter((q) => getEffectiveQuizStatus(q) === 'published').length;
        const commonCount = filteredQuizzes.filter((q) => q.scope === 'common').length;
        const totalAttempts = filteredQuizzes.reduce((sum, q) => sum + getAttemptCount(q), 0);
        const publishedRatio = filteredQuizzes.length
            ? Math.round((activeOpen / filteredQuizzes.length) * 100)
            : 0;
        return {
            total,
            activeOpen,
            commonCount,
            totalAttempts,
            publishedRatio,
        };
    }, [filteredQuizzes, pagination.total]);

    /* ════════════════ RENDER ════════════════ */
    return (
        <>
            <div className="qm-panel teacher-question-bank">
                {/* ── Section heading (ẩn khi nhúng trong Admin vì AdminDashboardShell đã có topbar Đề thi & Ca thi) ── */}
                {!isAdminView && (
                    <div className="teacher-heading teacher-heading--question-bank">
                        <div className="teacher-heading-text teacher-heading-text--portal-page">
                            <h2>Quản lý bài thi</h2>
                            <p>Tổ chức đề thi chung của học phần, bài kiểm tra theo lớp học phần và ca thi trực tuyến.</p>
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

                {/* ── Summary Metrics Strip ── */}
                <section className="qbank-summary" aria-label="Tóm tắt quản lý bài thi">
                    <article className="qbank-summary__metric qbank-summary__metric--blue">
                        <span className="qbank-summary__icon" aria-hidden="true"><ClipboardList size={18} /></span>
                        <div><span>Tổng bài thi</span><strong>{quizMetrics.total}</strong></div>
                    </article>
                    <article className="qbank-summary__metric qbank-summary__metric--green">
                        <span className="qbank-summary__icon" aria-hidden="true"><CheckCircle2 size={18} /></span>
                        <div><span>Đang mở thi</span><strong>{quizMetrics.activeOpen}</strong></div>
                    </article>
                    <article className="qbank-summary__metric qbank-summary__metric--amber">
                        <span className="qbank-summary__icon" aria-hidden="true"><GraduationCap size={18} /></span>
                        <div><span>Đề chung học phần</span><strong>{quizMetrics.commonCount}</strong></div>
                    </article>
                    <div className="qbank-summary__readiness">
                        <div>
                            <span><Users size={14} /> Tổng lượt nộp bài</span>
                            <strong>{quizMetrics.totalAttempts} lượt</strong>
                        </div>
                        <div
                            className="qbank-summary__track"
                            role="progressbar"
                            aria-label="Tỷ lệ bài thi đang mở"
                            aria-valuemin="0"
                            aria-valuemax="100"
                            aria-valuenow={quizMetrics.publishedRatio}
                        >
                            <span style={{ width: `${quizMetrics.publishedRatio}%` }} />
                        </div>
                        <small>{quizMetrics.activeOpen}/{filteredQuizzes.length || 0} bài thi trên trang đang mở</small>
                    </div>
                </section>

                {/* ── Workspace (Toolbar + Table + Pagination) ── */}
                <section className="qbank-workspace" aria-label="Danh sách và bộ lọc bài thi">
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
                                        placeholder="Tìm tên hoặc mã bài thi..."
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
                    </header>

                    {/* ── Data Table ── */}
                    <div className="qm-table-wrap">
                    <table className="qm-table">
                        <thead>
                            <tr>
                                <th>Tên bài thi</th>
                                <th style={{ textAlign: 'center' }}>Trạng thái</th>
                                <th style={{ textAlign: 'center' }}>Thời gian</th>
                                <th style={{ textAlign: 'center' }}>Câu hỏi</th>
                                <th style={{ textAlign: 'center' }}>Thao tác</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                <tr><td colSpan="5"><TeacherState icon={Loader2} title="Đang tải bài thi..." spinning /></td></tr>
                            ) : error ? (
                                <tr><td colSpan="5"><TeacherState icon={AlertTriangle} title="Không tải được danh sách bài thi" description={error} tone="danger" /></td></tr>
                            ) : filteredQuizzes.length === 0 ? (
                                <tr><td colSpan="5"><TeacherState icon={ClipboardList} title="Chưa có bài thi phù hợp" description="Thử đổi bộ lọc hoặc bấm Tạo bài thi mới để khởi tạo đề thi cho lớp học phần." /></td></tr>
                            ) : (
                                filteredQuizzes.map((q) => {
                                    const isCodeQuiz = q.access_type === 'code' || Boolean(q.join_code && q.join_enabled);
                                    const quizCode = generateQuizCode(q);
                                    const attemptCount = getAttemptCount(q);

                                    return (
                                        <tr key={q.id}>
                                            {/* ── Tên bài thi ── */}
                                            <td className="qm-cell-name">
                                                <div className="qm-cell-name__title">{q.title}</div>
                                                <div className="qm-cell-name__id">
                                                    <span>Mã: {quizCode}</span>
                                                    <button
                                                        className="qm-copy-id-btn"
                                                        onClick={() => copyToClipboard(quizCode)}
                                                        title="Sao chép mã"
                                                    >
                                                        <Copy size={10} />
                                                    </button>
                                                </div>
                                                <div className="qm-cell-name__tags">
                                                    {q.courseCode ? (
                                                        <span className="teacher-quiz-chip is-course" title={`Học phần: ${q.courseName || q.courseCode}`}>
                                                            <GraduationCap size={10} /> [{q.courseCode}] {q.courseName}
                                                        </span>
                                                    ) : q.categoryName ? (
                                                        <span className="qm-cell-name__category-tag">
                                                            {q.categoryName}
                                                        </span>
                                                    ) : null}
                                                    {q.scope === 'common' && (
                                                        <span className="teacher-quiz-chip" style={{ background: '#ede9fe', color: '#6d28d9', borderColor: '#ddd6fe', fontWeight: 650 }}>
                                                            ⭐ Đề chung của môn
                                                        </span>
                                                    )}
                                                    {q.parent_quiz_id && (
                                                        <span className="teacher-quiz-chip" style={{ background: '#f0fdf4', color: '#15803d', borderColor: '#bbf7d0' }}>
                                                            Ca thi từ đề chung
                                                        </span>
                                                    )}
                                                    {q.scope === 'common' && (
                                                        <span className="teacher-quiz-chip" style={{ background: '#f8fafc', color: '#475569', borderColor: '#e2e8f0', fontSize: '11px' }}>
                                                            {Number(q.scheduled_classes_count || 0) > 0
                                                                ? `${q.scheduled_classes_count} lớp đã xếp lịch`
                                                                : 'Chưa xếp lịch'}
                                                        </span>
                                                    )}
                                                    {q.classCode && (
                                                        <span className="teacher-quiz-chip is-academic" title={`Lớp: ${q.className || q.classCode}`}>
                                                            <School size={10} /> {q.classCode}
                                                        </span>
                                                    )}
                                                    {q.assessmentComponentName ? (
                                                        <span className="teacher-quiz-chip is-exam-type" title={`Thành phần đánh giá: ${q.assessmentComponentName}`}>
                                                            {q.assessmentComponentName}
                                                        </span>
                                                    ) : q.exam_type && q.exam_type !== 'quiz' ? (
                                                        <span className="teacher-quiz-chip is-exam-type">
                                                            {q.exam_type === 'midterm' ? 'Giữa kỳ' : q.exam_type === 'final' ? 'Cuối kỳ' : 'Ôn tập'}
                                                        </span>
                                                    ) : null}
                                                    {q.is_strict_roster && q.class_id && (
                                                        <span className="teacher-quiz-chip is-strict" title="Kiểm soát danh sách sinh viên lớp nghiêm ngặt">
                                                            <ShieldCheck size={10} /> Roster lớp
                                                        </span>
                                                    )}
                                                    {isCodeQuiz ? (
                                                        <span className="teacher-quiz-chip is-code">Thi bằng mã</span>
                                                    ) : q.quiz_type === 'practice' ? (
                                                        <span className="teacher-quiz-chip is-private">Ôn tập lớp</span>
                                                    ) : (
                                                        <span className="teacher-quiz-chip is-private">Bài kiểm tra</span>
                                                    )}
                                                    {q.join_code && (
                                                        <span className={`teacher-join-chip ${q.join_enabled ? 'is-on' : 'is-off'}`}>
                                                            {q.join_enabled ? 'Mã bật' : 'Mã tắt'} · {q.join_code}
                                                        </span>
                                                    )}
                                                </div>
                                            </td>

                                            {/* ── Trạng thái ── */}
                                            <td className="qm-cell-status">
                                                {(() => {
                                                    const effectiveStatus = getEffectiveQuizStatus(q);
                                                    const expired = isQuizExpired(q);
                                                    return (
                                                        <>
                                                            <span className={`qm-badge qm-badge--${effectiveStatus}`}>
                                                                {statusLabel(effectiveStatus)}
                                                            </span>
                                                            {expired && q.status === 'published' ? (
                                                                <small style={{ color: '#dc2626', fontWeight: 600 }}>Hết hạn ca thi</small>
                                                            ) : (
                                                                <small>{attemptCount} lượt nộp</small>
                                                            )}
                                                        </>
                                                    );
                                                })()}
                                            </td>

                                            {/* ── Thời gian ── */}
                                            <td className="qm-cell-info">
                                                <span><Clock3 size={14} /> {q.duration || 0} phút</span>
                                            </td>

                                            {/* ── Câu hỏi ── */}
                                            <td className="qm-cell-count">
                                                <span><ClipboardList size={15} /> {q.question_count || 0}</span>
                                                <small>câu hỏi</small>
                                            </td>

                                            {/* ── Thao tác (Icon Buttons) ── */}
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
                                                        className="qm-icon-btn qm-icon-btn--link"
                                                        onClick={() => setShareQuiz(q)}
                                                        title="Chia sẻ / Mã tham gia"
                                                    >
                                                        <Link2 size={14} />
                                                    </button>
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
                    onClose={() => setShowForm(false)}
                    onSaved={() => { setShowForm(false); setEditData(null); loadData(pagination.page); }}
                />
            )}

            {shareQuiz && (
                <ShareQuizModal
                    quiz={shareQuiz}
                    onClose={() => setShareQuiz(null)}
                    onChanged={() => loadData(pagination.page)}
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
