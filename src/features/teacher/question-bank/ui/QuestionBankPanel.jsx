import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { toast } from 'react-toastify';
import {
    AlertTriangle,
    BookOpen,
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    CircleHelp,
    Copy,
    FileSpreadsheet,
    Layers,
    Loader2,
    Pencil,
    Plus,
    Search,
    SlidersHorizontal,
    Sparkles,
    Trash2,
    X,
} from 'lucide-react';
import * as api from '@/features/teacher/api';
import TeacherState from '@/features/teacher/shared/ui/TeacherState';
import { diffLabel, BLOOM_LEVELS, getBloomInfo, getBloomLabel } from '@/features/teacher/shared/lib/labels';
import QuestionFormModal from './QuestionFormModal';
import TeacherCategoryModal from './TeacherCategoryModal';
import AiQuestionModalV2 from './AiQuestionModalV2';
import ExcelImportModal from './ExcelImportModal';
import BulkAssignCloModal from './BulkAssignCloModal';
import MathRenderer from '@/shared/ui/MathRenderer';
import ConfirmModal from '@/shared/ui/ConfirmModal';

const questionTypeLabels = {
    single_choice: 'Một đáp án',
    multiple_choice: 'Nhiều đáp án',
    true_false: 'Đúng / Sai',
    fill_blank: 'Điền khuyết',
};

function questionNeedsCompletion(question) {
    const optionCount = Number(question.optionCount || 0);
    const correctCount = Number(question.correctCount || 0);

    if (question.question_type === 'fill_blank') return correctCount < 1;
    if (question.question_type === 'multiple_choice') return optionCount < 2 || correctCount < 2;
    return optionCount < 2 || correctCount !== 1;
}

export default function QuestionBankPanel() {
    const [questions, setQuestions] = useState([]);
    const [categories, setCategories] = useState([]);
    const [courses, setCourses] = useState([]);
    const [courseClos, setCourseClos] = useState([]);
    const [allClos, setAllClos] = useState([]);
    const [selectedIds, setSelectedIds] = useState([]);
    const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
    const [questionStats, setQuestionStats] = useState({ categoryCount: 0, needsCompletion: 0, draftCount: 0, myDraftCount: 0, courseRole: null });
    const [filters, setFilters] = useState({
        search: '',
        status: 'all',
        category: 'all',
        difficulty: 'all',
        course_id: 'all',
        clo_id: 'all',
        bloom_level: 'all',
    });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [cloningId, setCloningId] = useState(null);
    const [showForm, setShowForm] = useState(false);
    const [showAiForm, setShowAiForm] = useState(false);
    const [showImportForm, setShowImportForm] = useState(false);
    const [showCategoryForm, setShowCategoryForm] = useState(false);
    const [showBulkAssign, setShowBulkAssign] = useState(false);
    const [editData, setEditData] = useState(null);
    const [questionPreview, setQuestionPreview] = useState(null);
    const [deleteTargetQuestion, setDeleteTargetQuestion] = useState(null);
    const [deletingQuestion, setDeletingQuestion] = useState(false);

    const loadCategories = useCallback(async () => {
        try {
            const res = await api.getCategories();
            setCategories(res.data || []);
        } catch (e) {
            console.error(e);
        }
    }, []);

    const loadAllClos = useCallback(async (courseList) => {
        if (!courseList || courseList.length === 0) {
            setAllClos([]);
            return;
        }
        try {
            const promises = courseList.map((course) =>
                api.getCourseClos(course.id)
                    .then((res) => (res?.clos || res?.data || (Array.isArray(res) ? res : [])).map((clo) => ({
                        ...clo,
                        course_id: course.id,
                        course_code: course.code,
                        course_name: course.name,
                    })))
                    .catch(() => [])
            );
            const results = await Promise.all(promises);
            setAllClos(results.flat());
        } catch (err) {
            console.error('Lỗi nạp tất cả CLO:', err);
        }
    }, []);

    const loadCourses = useCallback(async () => {
        try {
            const res = await api.getCourses({ status: 'active' });
            const courseList = res?.courses || res?.data || (Array.isArray(res) ? res : []);
            setCourses(courseList);
            loadAllClos(courseList);
        } catch (e) {
            console.error(e);
        }
    }, [loadAllClos]);

    const loadQuestions = useCallback(async (page = 1) => {
        setLoading(true);
        setError('');
        try {
            const res = await api.getQuestions({ ...filters, page, limit: pagination.limit });
            setQuestions(res.data || []);
            setPagination(res.pagination || { page: 1, limit: 10, total: 0, totalPages: 1 });
            setQuestionStats({
                categoryCount: Number(res.stats?.categoryCount || 0),
                needsCompletion: Number(res.stats?.needsCompletion || 0),
                draftCount: Number(res.stats?.draftCount || 0),
                myDraftCount: Number(res.stats?.myDraftCount || 0),
                courseRole: res.stats?.courseRole || null,
            });
        } catch (e) {
            setError(e.message);
            toast.error(e.message);
        } finally {
            setLoading(false);
        }
    }, [filters, pagination.limit]);

    useEffect(() => {
        loadCategories();
        loadCourses();
    }, [loadCategories, loadCourses]);

    useEffect(() => {
        loadQuestions(1);
    }, [filters]); // eslint-disable-line

    useEffect(() => {
        if (!questionPreview) return undefined;
        const dismissPreview = () => setQuestionPreview(null);
        window.addEventListener('scroll', dismissPreview, true);
        window.addEventListener('resize', dismissPreview);
        return () => {
            window.removeEventListener('scroll', dismissPreview, true);
            window.removeEventListener('resize', dismissPreview);
        };
    }, [questionPreview]);

    const handleCourseFilterChange = async (e) => {
        const nextCourseId = e.target.value;
        setFilters((prev) => ({ ...prev, course_id: nextCourseId, clo_id: 'all' }));
        if (nextCourseId && nextCourseId !== 'all' && nextCourseId !== 'unassigned') {
            const cached = allClos.filter((c) => String(c.course_id) === String(nextCourseId));
            if (cached.length > 0) {
                setCourseClos(cached);
            } else {
                try {
                    const res = await api.getCourseClos(nextCourseId);
                    setCourseClos(res.data || []);
                } catch (err) {
                    console.error('Lỗi tải CLO:', err);
                    setCourseClos([]);
                }
            }
        } else {
            setCourseClos([]);
        }
    };

    const handleCloFilterChange = (e) => {
        const nextCloId = e.target.value;
        if (nextCloId === 'all' || nextCloId === 'unassigned') {
            setFilters((prev) => ({ ...prev, clo_id: nextCloId }));
            return;
        }

        const targetClo = allClos.find((c) => String(c.id) === String(nextCloId));
        if (targetClo && filters.course_id === 'all') {
            setFilters((prev) => ({
                ...prev,
                course_id: String(targetClo.course_id),
                clo_id: nextCloId,
            }));
            const relatedClos = allClos.filter((c) => String(c.course_id) === String(targetClo.course_id));
            setCourseClos(relatedClos);
        } else {
            setFilters((prev) => ({ ...prev, clo_id: nextCloId }));
        }
    };

    const handleEdit = async (id) => {
        try {
            const res = await api.getQuestion(id);
            setEditData(res.data);
            setShowForm(true);
        } catch (e) {
            toast.error(e.message);
        }
    };

    const handleDelete = (question) => {
        setDeleteTargetQuestion(question);
    };

    const handleConfirmDeleteQuestion = async () => {
        if (!deleteTargetQuestion) return;
        setDeletingQuestion(true);
        try {
            await api.deleteQuestion(deleteTargetQuestion.id);
            toast.success('Đã xóa câu hỏi khỏi ngân hàng.');
            setDeleteTargetQuestion(null);
            loadQuestions(pagination.page);
        } catch (e) {
            toast.error(e.message || 'Không thể xóa câu hỏi.');
        } finally {
            setDeletingQuestion(false);
        }
    };

    const handleFormSaved = () => {
        setShowForm(false);
        setEditData(null);
        loadQuestions(pagination.page);
    };

    const handleAiSaved = () => {
        setShowAiForm(false);
        loadQuestions(1);
    };

    const handleCategoryCreated = (category) => {
        setShowCategoryForm(false);
        if (category) setCategories((current) => [...current, category]);
        loadCategories();
    };

    const handleClone = async (id) => {
        setCloningId(id);
        try {
            const res = await api.getQuestion(id);
            const source = res.data;
            await api.createQuestion({
                content: `${source.content} (bản sao)`,
                category_id: source.category_id,
                topic: source.topic || '',
                difficulty: source.difficulty || 'medium',
                question_type: source.question_type || 'single_choice',
                explanation: source.explanation || '',
                course_id: source.course_id || null,
                bloom_level: source.bloom_level || null,
                clos: (source.clos || []).map((c) => ({
                    clo_id: c.clo_id || c.id,
                    weight: c.weight || 100,
                })),
                options: (source.options || []).map((option) => ({
                    option_text: option.option_text,
                    is_correct: !!option.is_correct,
                })),
            });
            toast.success('Đã nhân bản câu hỏi.');
            loadQuestions(pagination.page);
        } catch (e) {
            toast.error(e.message);
        } finally {
            setCloningId(null);
        }
    };

    const selectableQuestions = questions.filter((q) => q.can_edit !== false);
    const allOnPageSelected = selectableQuestions.length > 0 && selectableQuestions.every((q) => selectedIds.includes(q.id));

    const handleToggleSelectAll = () => {
        if (allOnPageSelected) {
            setSelectedIds((prev) => prev.filter((id) => !selectableQuestions.some((q) => q.id === id)));
        } else {
            const pageIds = selectableQuestions.map((q) => q.id);
            setSelectedIds((prev) => Array.from(new Set([...prev, ...pageIds])));
        }
    };

    const handleToggleSelect = (id) => {
        const question = questions.find((q) => q.id === id);
        if (question && question.can_edit === false) return;
        setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    };

    const handleBulkAssigned = () => {
        setShowBulkAssign(false);
        setSelectedIds([]);
        loadQuestions(pagination.page);
    };

    const hasActiveFilters =
        filters.search.trim() ||
        filters.category !== 'all' ||
        filters.difficulty !== 'all' ||
        filters.course_id !== 'all' ||
        filters.clo_id !== 'all' ||
        filters.bloom_level !== 'all';

    const handleClearFilters = () => {
        setFilters({
            search: '',
            category: 'all',
            difficulty: 'all',
            course_id: 'all',
            clo_id: 'all',
            bloom_level: 'all',
        });
        setCourseClos([]);
    };

    const readyQuestionCount = Math.max(0, pagination.total - questionStats.needsCompletion);
    const readyPercentage = pagination.total ? Math.round((readyQuestionCount / pagination.total) * 100) : 0;

    const showQuestionPreview = (event, question) => {
        const target = event.currentTarget;
        const hasMeasuredLayout = target.clientHeight > 0;
        const isTruncated = target.scrollHeight > target.clientHeight + 1;
        if (hasMeasuredLayout && !isTruncated) return;

        const rect = target.getBoundingClientRect();
        const viewportPadding = 12;
        const width = Math.min(520, Math.max(240, rect.width), window.innerWidth - (viewportPadding * 2));
        const left = Math.min(
            Math.max(viewportPadding, rect.left),
            Math.max(viewportPadding, window.innerWidth - width - viewportPadding)
        );
        const placeAbove = window.innerHeight - rect.bottom < 180 && rect.top > 180;

        setQuestionPreview({
            id: question.id,
            text: question.content,
            style: placeAbove
                ? { bottom: window.innerHeight - rect.top + 6, left, width }
                : { top: rect.bottom + 6, left, width },
        });
    };

    const selectedCourse = courses.find((c) => String(c.id) === String(filters.course_id));
    const selectedCourseCloCount = selectedCourse
        ? (courseClos.length > 0
            ? courseClos.length
            : allClos.filter((c) => String(c.course_id) === String(selectedCourse.id)).length)
        : 0;

    return (
        <section className="teacher-question-bank">
            <div className="teacher-heading teacher-heading--question-bank">
                <div className="teacher-heading-text teacher-heading-text--portal-page">
                    <h2>Ngân hàng câu hỏi</h2>
                    <p>Tổ chức, kiểm tra chất lượng, gắn chuẩn đầu ra CLO và tái sử dụng câu hỏi cho đề thi.</p>
                </div>
                <div className="teacher-question-actions">
                    <div className="teacher-question-actions__secondary">
                        <button type="button" className="teacher-btn-secondary" onClick={() => setShowAiForm(true)}>
                            <Sparkles size={16} />
                            AI sinh câu hỏi
                        </button>
                        <button
                            type="button"
                            className="teacher-btn-secondary"
                            onClick={() => setShowImportForm(true)}
                        >
                            <FileSpreadsheet size={16} />
                            Nhập từ Excel (.xlsx)
                        </button>
                    </div>
                    <button type="button" className="teacher-btn-primary" onClick={() => { setEditData(null); setShowForm(true); }}>
                        <Plus size={17} />
                        Thêm câu hỏi
                    </button>
                </div>
            </div>

            <section className="qbank-summary" aria-label="Tóm tắt ngân hàng câu hỏi">
                <article className="qbank-summary__metric qbank-summary__metric--blue">
                    <span className="qbank-summary__icon" aria-hidden="true"><CircleHelp size={18} /></span>
                    <div><span>Tổng câu hỏi</span><strong>{pagination.total}</strong></div>
                </article>
                <article className="qbank-summary__metric qbank-summary__metric--green">
                    <span className="qbank-summary__icon" aria-hidden="true"><BookOpen size={18} /></span>
                    <div><span>Học phần tham gia</span><strong>{courses.length}</strong></div>
                </article>
                <article className="qbank-summary__metric qbank-summary__metric--amber">
                    <span className="qbank-summary__icon" aria-hidden="true"><AlertTriangle size={18} /></span>
                    <div><span>Cần bổ sung đáp án</span><strong>{questionStats.needsCompletion}</strong></div>
                </article>
                <div className="qbank-summary__readiness">
                    <div>
                        <span><CheckCircle2 size={14} /> Sẵn sàng sử dụng</span>
                        <strong>{readyPercentage}%</strong>
                    </div>
                    <div className="qbank-summary__track" role="progressbar" aria-label="Tỷ lệ câu hỏi sẵn sàng sử dụng" aria-valuemin="0" aria-valuemax="100" aria-valuenow={readyPercentage}>
                        <span style={{ width: `${readyPercentage}%` }} />
                    </div>
                    <small>{readyQuestionCount}/{pagination.total} câu hỏi đạt yêu cầu</small>
                </div>
            </section>

            <section className="qbank-workspace" aria-label="Danh sách và bộ lọc câu hỏi">
                {selectedCourse && (
                    <div style={{
                        margin: '0 0 16px 0',
                        padding: '14px 18px',
                        background: 'linear-gradient(135deg, #f8fafc 0%, #eff6ff 100%)',
                        border: '1px solid #bfdbfe',
                        borderRadius: '12px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: '14px',
                        boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)',
                    }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: '1 1 320px' }}>
                            <span style={{
                                padding: '5px 12px',
                                borderRadius: '8px',
                                fontSize: '12.5px',
                                fontWeight: 700,
                                background: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)',
                                color: '#fff',
                                boxShadow: '0 2px 6px rgba(37, 99, 235, 0.25)',
                                whiteSpace: 'nowrap',
                            }}>
                                👨‍🏫 Giảng viên phụ trách
                            </span>
                            <div style={{ fontSize: '13px', color: '#334155', lineHeight: 1.4 }}>
                                <div style={{ fontWeight: 700, color: '#0f172a' }}>[{selectedCourse.code}] {selectedCourse.name}</div>
                                <div style={{ fontSize: '12px', color: '#64748b', marginTop: '1px' }}>
                                    Ngân hàng câu hỏi dùng chung của học phần • Toàn quyền biên soạn, gắn chuẩn CLO và trích xuất đề thi.
                                </div>
                            </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <span style={{
                                padding: '5px 11px',
                                borderRadius: '999px',
                                background: '#ffffff',
                                border: '1px solid #cbd5e1',
                                fontSize: '12px',
                                fontWeight: 600,
                                color: '#334155',
                            }}>
                                {selectedCourseCloCount} Chuẩn đầu ra (CLO)
                            </span>
                            <span style={{
                                padding: '5px 11px',
                                borderRadius: '999px',
                                background: '#eff6ff',
                                border: '1px solid #bfdbfe',
                                fontSize: '12px',
                                fontWeight: 700,
                                color: '#1d4ed8',
                            }}>
                                {pagination.total} câu hỏi trong môn
                            </span>
                        </div>
                    </div>
                )}
                <header className="qbank-toolbar">
                    <div className="qbank-toolbar__top">
                        <div className="qbank-toolbar__intro">
                            <span className="qbank-toolbar__icon" aria-hidden="true"><SlidersHorizontal size={17} /></span>
                            <div className="qbank-toolbar__title-wrap">
                                <strong>Danh sách câu hỏi</strong>
                                <span className="qbank-count-pill">{pagination.total} kết quả</span>
                            </div>
                        </div>
                        <div className="qbank-toolbar__actions">
                            <label className="qbank-search qbank-search--question">
                                <span className="sr-only">Tìm kiếm</span>
                                <Search size={16} aria-hidden="true" />
                                <input
                                    type="search"
                                    placeholder="Nhập nội dung câu hỏi..."
                                    aria-label="Tìm kiếm"
                                    value={filters.search}
                                    onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
                                />
                            </label>
                            {hasActiveFilters && (
                                <button
                                    type="button"
                                    className="qbank-clear-filters"
                                    onClick={handleClearFilters}
                                    title="Xóa tất cả bộ lọc đang áp dụng"
                                >
                                    <X size={14} />
                                    <span>Xóa lọc</span>
                                </button>
                            )}
                        </div>
                    </div>

                    <div className="qbank-toolbar__filters">
                        <label className="qbank-filter-field">
                            <span>Học phần</span>
                            <select className="qbank-select" value={filters.course_id} onChange={handleCourseFilterChange}>
                                <option value="all">Tất cả học phần</option>
                                {courses.map((c) => (
                                    <option key={c.id} value={c.id}>[{c.code}] {c.name}</option>
                                ))}
                            </select>
                        </label>
                        <label className="qbank-filter-field">
                            <span>Chuẩn đầu ra (CLO)</span>
                            <select
                                className="qbank-select"
                                value={filters.clo_id}
                                onChange={handleCloFilterChange}
                            >
                                <option value="all">
                                    {filters.course_id !== 'all' && filters.course_id !== 'unassigned'
                                        ? 'Tất cả CLO trong học phần'
                                        : 'Tất cả CLO'}
                                </option>
                                <option value="unassigned">Chưa gán CLO</option>
                                {filters.course_id === 'all' ? (
                                    courses.map((course) => {
                                        const closInCourse = allClos.filter((c) => String(c.course_id) === String(course.id));
                                        if (!closInCourse.length) return null;
                                        return (
                                            <optgroup key={course.id} label={`[${course.code}] ${course.name}`}>
                                                {closInCourse.map((c) => (
                                                    <option key={c.id} value={c.id}>
                                                        {c.code} {c.bloom_level ? `(${c.bloom_level})` : ''} - {c.description.slice(0, 32)}{c.description.length > 32 ? '...' : ''}
                                                    </option>
                                                ))}
                                            </optgroup>
                                        );
                                    })
                                ) : filters.course_id !== 'unassigned' ? (
                                    (courseClos.length > 0 ? courseClos : allClos.filter((c) => String(c.course_id) === String(filters.course_id))).map((c) => (
                                        <option key={c.id} value={c.id}>
                                            {c.code} {c.bloom_level ? `(${c.bloom_level})` : ''} - {c.description.slice(0, 32)}{c.description.length > 32 ? '...' : ''}
                                        </option>
                                    ))
                                ) : null}
                            </select>
                        </label>
                        <label className="qbank-filter-field">
                            <span>Thang đo Bloom</span>
                            <select className="qbank-select" value={filters.bloom_level} onChange={(e) => setFilters((f) => ({ ...f, bloom_level: e.target.value }))}>
                                <option value="all">Tất cả bậc Bloom</option>
                                {BLOOM_LEVELS.map((b) => (
                                    <option key={b.value} value={b.value}>
                                        {b.label}
                                    </option>
                                ))}
                            </select>
                        </label>

                        <label className="qbank-filter-field">
                            <span>Độ khó</span>
                            <select className="qbank-select" value={filters.difficulty} onChange={(e) => setFilters((f) => ({ ...f, difficulty: e.target.value }))}>
                                <option value="all">Tất cả độ khó</option>
                                <option value="easy">Dễ</option>
                                <option value="medium">Trung bình</option>
                                <option value="hard">Khó</option>
                            </select>
                        </label>
                    </div>
                </header>

                {selectedIds.length > 0 && (
                    <div className="qbank-bulk-bar">
                        <div className="qbank-bulk-bar__info">
                            <span className="qbank-bulk-badge">{selectedIds.length}</span>
                            <span>câu hỏi được chọn để thao tác</span>
                        </div>
                        <div className="qbank-bulk-bar__actions">
                            <button
                                type="button"
                                className="qbank-bulk-btn qbank-bulk-btn--assign"
                                onClick={() => setShowBulkAssign(true)}
                            >
                                <Layers size={15} />
                                Gán CLO & Học phần
                            </button>
                            <button
                                type="button"
                                className="qbank-bulk-btn qbank-bulk-btn--clear"
                                onClick={() => setSelectedIds([])}
                            >
                                Bỏ chọn
                            </button>
                        </div>
                    </div>
                )}

                <div className="qbank-table-container qbank-table-container--questions">
                    <table className="qbank-table qbank-table--questions" aria-label="Danh sách câu hỏi">
                    <thead>
                        <tr>
                            <th className="qbank-col-checkbox">
                                <input
                                    type="checkbox"
                                    aria-label="Chọn tất cả câu hỏi trên trang này"
                                    checked={allOnPageSelected}
                                    disabled={selectableQuestions.length === 0}
                                    onChange={handleToggleSelectAll}
                                />
                            </th>
                            <th className="qbank-col-question">Câu hỏi</th>
                            <th className="qbank-col-outcome">Học phần & CLO</th>
                            <th className="qbank-col-difficulty">Bloom & Độ khó</th>
                            <th className="qbank-actions-col">Thao tác</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            <tr><td colSpan="5"><TeacherState icon={Loader2} title="Đang tải câu hỏi..." spinning /></td></tr>
                        ) : error ? (
                            <tr><td colSpan="5"><TeacherState icon={AlertTriangle} title="Không tải được dữ liệu" description={error} tone="danger" /></td></tr>
                        ) : questions.length === 0 ? (
                            <tr><td colSpan="5"><TeacherState icon={FileSpreadsheet} title="Chưa có câu hỏi phù hợp" description="Thử đổi bộ lọc hoặc nhập nhanh từ file Excel (.xlsx)." /></td></tr>
                        ) : (
                            questions.map((q) => {
                                const needsCompletion = questionNeedsCompletion(q);
                                const questionId = `Q-${String(q.id).padStart(4, '0')}`;
                                const isSelected = selectedIds.includes(q.id);
                                return (
                                <tr key={q.id} className={`qbank-question-row ${isSelected ? 'is-selected' : ''}`}>
                                    <td className="qbank-col-checkbox" data-label="Chọn">
                                        <input
                                            type="checkbox"
                                            aria-label={`Chọn câu hỏi ${questionId}`}
                                            checked={isSelected}
                                            disabled={q.can_edit === false}
                                            title={q.can_edit === false ? "Bạn không có quyền chỉnh sửa/thao tác câu hỏi này" : undefined}
                                            onChange={() => handleToggleSelect(q.id)}
                                        />
                                    </td>
                                    <td className="qbank-col-question" data-label="Câu hỏi">
                                        <div className="qbank-question-main">
                                            <div
                                                className="qbank-question-main__title"
                                                tabIndex={0}
                                                aria-label={q.content}
                                                aria-describedby={questionPreview?.id === q.id ? `qbank-question-tooltip-${q.id}` : undefined}
                                                onMouseEnter={(event) => showQuestionPreview(event, q)}
                                                onMouseLeave={() => setQuestionPreview(null)}
                                                onFocus={(event) => showQuestionPreview(event, q)}
                                                onBlur={() => setQuestionPreview(null)}
                                            >
                                                <MathRenderer content={q.content} inline />
                                            </div>
                                            <div className="qbank-question-main__meta">
                                                <span>{questionId}</span>
                                                <span className="qbank-type-pill">{questionTypeLabels[q.question_type] || 'Trắc nghiệm'}</span>
                                                <span>{Number(q.optionCount || 0)} lựa chọn</span>
                                                {Number(q.publishedQuizCount || 0) > 0 && <span>{q.publishedQuizCount} bài thi đang dùng</span>}
                                                {needsCompletion && <span className="is-warning">Cần bổ sung</span>}
                                                {q.creatorName && <span>Bởi: {q.creatorName}</span>}
                                            </div>
                                        </div>
                                    </td>
                                    <td className="qbank-col-outcome" data-label="Học phần & CLO">
                                        <div className="qbank-outcome-cell">
                                            {q.courseCode ? (
                                                <>
                                                    <div className="qbank-course-tag" title={q.courseName}>
                                                        <span className="qbank-course-code">[{q.courseCode}]</span>
                                                        <span className="qbank-course-name">{q.courseName}</span>
                                                    </div>
                                                    {q.clos && q.clos.length > 0 ? (
                                                        <div className="qbank-clo-tags">
                                                            {q.clos.map((c) => (
                                                                <span
                                                                    key={c.clo_id}
                                                                    className="qbank-clo-tag"
                                                                    title={`${c.code}: ${c.description || ''}${c.bloom_level ? ` (${c.bloom_level})` : ''}`}
                                                                >
                                                                    {c.code}
                                                                    {c.weight && c.weight !== 100 ? ` (${c.weight}%)` : ''}
                                                                </span>
                                                            ))}
                                                        </div>
                                                    ) : (
                                                        <span className="qbank-unassigned-tag">Chưa gán CLO</span>
                                                    )}
                                                </>
                                            ) : (
                                                <span className="qbank-unassigned-tag">Chưa gán học phần</span>
                                            )}
                                        </div>
                                    </td>
                                    <td className="qbank-col-difficulty" data-label="Bloom & Độ khó">
                                        <div className="qbank-bloom-diff-cell">
                                            {q.bloom_level ? (
                                                <span
                                                    className="qbank-bloom-badge"
                                                    style={{ '--bloom-color': getBloomInfo(q.bloom_level)?.color || '#2563eb' }}
                                                    title={getBloomLabel(q.bloom_level)}
                                                >
                                                    {getBloomInfo(q.bloom_level)?.shortLabel || q.bloom_level}
                                                </span>
                                            ) : (
                                                <span className="qbank-bloom-badge qbank-bloom-badge--none">Chưa gán Bloom</span>
                                            )}
                                            <span className={`qbank-diff qbank-diff--${q.difficulty}`}>
                                                {diffLabel[q.difficulty] || q.difficulty}
                                            </span>
                                        </div>
                                    </td>
                                    <td className="qbank-actions-col" data-label="Thao tác">
                                        <div className="qbank-actions qbank-actions--questions">
                                            <button
                                                type="button"
                                                aria-label={`Sửa ${questionId}`}
                                                title="Sửa câu hỏi"
                                                onClick={() => handleEdit(q.id)}
                                            >
                                                <Pencil size={15} />
                                            </button>
                                            <button type="button" aria-label={`Nhân bản ${questionId}`} title="Nhân bản câu hỏi" onClick={() => handleClone(q.id)} disabled={cloningId === q.id}>
                                                {cloningId === q.id ? <Loader2 size={15} className="teacher-spin" /> : <Copy size={15} />}
                                            </button>
                                            <button
                                                type="button"
                                                className="is-danger"
                                                aria-label={`Xóa ${questionId}`}
                                                title="Xóa câu hỏi"
                                                onClick={() => handleDelete(q)}
                                            >
                                                <Trash2 size={15} />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                                );
                            })
                        )}
                    </tbody>
                </table>
                <div className="qbank-pagination">
                    <span>Hiển thị <strong>{questions.length}</strong> trên <strong>{pagination.total}</strong> câu hỏi</span>
                    <div>
                        <button type="button" disabled={pagination.page <= 1} onClick={() => loadQuestions(pagination.page - 1)}><ChevronLeft size={15} /> Trước</button>
                        <span className="qbank-pagination__page">Trang {pagination.page} / {pagination.totalPages}</span>
                        <button type="button" disabled={pagination.page >= pagination.totalPages} onClick={() => loadQuestions(pagination.page + 1)}>Sau <ChevronRight size={15} /></button>
                    </div>
                </div>
                </div>
            </section>

            {questionPreview && createPortal(
                <div
                    id={`qbank-question-tooltip-${questionPreview.id}`}
                    role="tooltip"
                    className="qbank-question-tooltip"
                    style={questionPreview.style}
                >
                    <MathRenderer content={questionPreview.text} />
                </div>,
                document.body
            )}

            {showForm && (
                <QuestionFormModal
                    editData={editData}
                    categories={categories}
                    courses={courses}
                    defaultCourseId={filters.course_id}
                    onClose={() => { setShowForm(false); setEditData(null); }}
                    onSaved={handleFormSaved}
                />
            )}
            {showAiForm && (
                <AiQuestionModalV2
                    categories={categories}
                    courses={courses}
                    defaultCourseId={filters.course_id}
                    onClose={() => setShowAiForm(false)}
                    onSaved={handleAiSaved}
                />
            )}
            {showCategoryForm && (
                <TeacherCategoryModal
                    onClose={() => setShowCategoryForm(false)}
                    onCreated={handleCategoryCreated}
                />
            )}
            {showImportForm && (
                <ExcelImportModal
                    courses={courses}
                    defaultCourseId={filters.course_id}
                    onClose={() => setShowImportForm(false)}
                    onImported={() => {
                        setShowImportForm(false);
                        loadQuestions(1);
                    }}
                />
            )}
            {showBulkAssign && (
                <BulkAssignCloModal
                    selectedIds={selectedIds}
                    selectedQuestions={questions.filter((q) => selectedIds.includes(q.id))}
                    onClose={() => setShowBulkAssign(false)}
                    onAssigned={handleBulkAssigned}
                />
            )}

            <ConfirmModal
                isOpen={Boolean(deleteTargetQuestion)}
                title="Xác nhận xóa câu hỏi"
                message={
                    deleteTargetQuestion && (
                        <div>
                            <p style={{ margin: 0, color: '#334155' }}>
                                Bạn có chắc chắn muốn xóa câu hỏi{' '}
                                <strong style={{ color: '#0f172a' }}>
                                    "{deleteTargetQuestion.plainText?.slice(0, 85) || 'này'}{deleteTargetQuestion.plainText?.length > 85 ? '...' : ''}"
                                </strong>{' '}
                                khỏi ngân hàng?
                            </p>
                            {Number(deleteTargetQuestion.publishedQuizCount || 0) > 0 && (
                                <div style={{ marginTop: '10px', padding: '9px 12px', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: '7px', fontSize: '12px', color: '#92400e', lineHeight: 1.45 }}>
                                    ⚠️ Câu hỏi đang được dùng trong <strong>{deleteTargetQuestion.publishedQuizCount}</strong> bài thi đã xuất bản. Xóa sẽ ngừng đưa câu này vào các bài thi mới, nhưng giữ nguyên kết quả các lượt thi đã bắt đầu.
                                </div>
                            )}
                        </div>
                    )
                }
                confirmText="Xóa câu hỏi"
                cancelText="Hủy bỏ"
                variant="danger"
                loading={deletingQuestion}
                onConfirm={handleConfirmDeleteQuestion}
                onClose={() => setDeleteTargetQuestion(null)}
            />
        </section>
    );
}

