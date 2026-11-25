import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { toast } from 'react-toastify';
import {
    AlertTriangle,
    ArrowLeft,
    ArrowRight,
    Check,
    CheckCircle2,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    ClipboardCheck,
    Clock,
    Copy,
    Database,
    FileEdit,
    FileSpreadsheet,
    Layers,
    Loader2,
    MessageSquareWarning,
    Pencil,
    Plus,
    Search,
    Sparkles,
    Target,
    Trash2,
    XCircle,
} from 'lucide-react';
import { useAuth } from '@/features/auth';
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

const REVIEW_STATUS_META = {
    approved: {
        label: 'Đã phê duyệt',
        bg: '#ecfdf5',
        color: '#047857',
        border: '#a7f3d0',
        Icon: CheckCircle2,
    },
    pending_review: {
        label: 'Chờ thẩm định',
        bg: '#fffbeb',
        color: '#b45309',
        border: '#fde68a',
        Icon: Clock,
    },
    needs_revision: {
        label: 'Yêu cầu chỉnh sửa',
        bg: '#fff7ed',
        color: '#c2410c',
        border: '#fed7aa',
        Icon: MessageSquareWarning,
    },
    rejected: {
        label: 'Từ chối',
        bg: '#fef2f2',
        color: '#b91c1c',
        border: '#fecaca',
        Icon: XCircle,
    },
    draft: {
        label: 'Bản nháp',
        bg: '#f1f5f9',
        color: '#475569',
        border: '#cbd5e1',
        Icon: FileEdit,
    },
};

const RUBRIC_TONE_STYLES = [
    { color: '#dc2626', bg: '#fef2f2', border: '#fecaca' },
    { color: '#d97706', bg: '#fffbeb', border: '#fde68a' },
    { color: '#2563eb', bg: '#eff6ff', border: '#bfdbfe' },
    { color: '#059669', bg: '#ecfdf5', border: '#a7f3d0' },
];

function ReviewStatusBadge({ status = 'approved' }) {
    const meta = REVIEW_STATUS_META[status] || REVIEW_STATUS_META.approved;
    const Icon = meta.Icon;
    return (
        <span
            style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                padding: '2px 9px',
                borderRadius: 999,
                fontSize: 11.5,
                fontWeight: 700,
                background: meta.bg,
                color: meta.color,
                border: `1px solid ${meta.border}`,
                whiteSpace: 'nowrap',
            }}
        >
            <Icon size={12} />
            <span>{meta.label}</span>
        </span>
    );
}

function questionNeedsCompletion(question) {
    const optionCount = Number(question.optionCount || question.options?.length || 0);
    const correctCount = Number(
        question.correctCount ?? (question.options ? question.options.filter((o) => o.is_correct).length : 0)
    );

    if (question.question_type === 'fill_blank') return correctCount < 1;
    if (question.question_type === 'multiple_choice') return optionCount < 2 || correctCount < 2;
    return optionCount < 2 || correctCount !== 1;
}

export default function QuestionBankPanel({ mode = 'author' }) {
    const { user } = useAuth();
    const isReviewMode = mode === 'review';
    const isAdmin = user?.role === 'admin';

    const [courses, setCourses] = useState([]);
    const [coursesLoading, setCoursesLoading] = useState(true);
    const [categories, setCategories] = useState([]);

    const [selectedCourseId, setSelectedCourseId] = useState('');
    const [cloBanksData, setCloBanksData] = useState({ cloBanks: [], unassignedCount: 0, permissions: null });
    const [cloBanksLoading, setCloBanksLoading] = useState(false);

    // Mặc định thu gọn bảng đối chiếu Rubric khi vào ngân hàng câu hỏi của một CLO
    const [activeCloId, setActiveCloId] = useState(() => (isReviewMode ? 'all' : null));
    const [expandedCardRubricId, setExpandedCardRubricId] = useState(null);
    const [showPinnedRubric, setShowPinnedRubric] = useState(false);

    const [questions, setQuestions] = useState([]);
    const [questionsLoading, setQuestionsLoading] = useState(false);
    const [error, setError] = useState('');
    const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });

    const [filters, setFilters] = useState({
        search: '',
        difficulty: 'all',
        bloom_level: 'all',
        review_status: isReviewMode ? 'pending_review' : 'all',
    });

    const [reviewDecisionBox, setReviewDecisionBox] = useState({
        questionId: null,
        action: null, // 'request_revision' | 'reject'
        comment: '',
        submitting: false,
    });
    const [approvingId, setApprovingId] = useState(null);
    const [bulkApproving, setBulkApproving] = useState(false);

    const [selectedIds, setSelectedIds] = useState([]);
    const [cloningId, setCloningId] = useState(null);
    const [showForm, setShowForm] = useState(false);
    const [showAiForm, setShowAiForm] = useState(false);
    const [showImportForm, setShowImportForm] = useState(false);
    const [showCategoryForm, setShowCategoryForm] = useState(false);
    const [showBulkAssign, setShowBulkAssign] = useState(false);
    const [modalTargetClo, setModalTargetClo] = useState(null);
    const [editData, setEditData] = useState(null);
    const [questionPreview, setQuestionPreview] = useState(null);
    const [deleteTargetQuestion, setDeleteTargetQuestion] = useState(null);
    const [deletingQuestion, setDeletingQuestion] = useState(false);

    useEffect(() => {
        setActiveCloId(isReviewMode ? 'all' : null);
        setShowPinnedRubric(false);
        setSelectedIds([]);
        setFilters({
            search: '',
            difficulty: 'all',
            bloom_level: 'all',
            review_status: isReviewMode ? 'pending_review' : 'all',
        });
        setReviewDecisionBox({ questionId: null, action: null, comment: '', submitting: false });
    }, [isReviewMode]);

    const loadCategories = useCallback(async () => {
        try {
            const res = await api.getCategories();
            setCategories(res.data || []);
        } catch (e) {
            console.error(e);
        }
    }, []);

    const loadCourses = useCallback(async () => {
        setCoursesLoading(true);
        try {
            const res = await api.getCourses({ status: 'active' });
            const list = res?.courses || res?.data || (Array.isArray(res) ? res : []);
            setCourses(list);
        } catch (e) {
            console.error(e);
        } finally {
            setCoursesLoading(false);
        }
    }, []);

    useEffect(() => {
        loadCategories();
        loadCourses();
    }, [loadCategories, loadCourses]);

    const eligibleCourses = useMemo(() => {
        if (isAdmin) return courses;
        if (isReviewMode) {
            return courses.filter(
                (c) => Boolean(c.can_review_questions) || (Array.isArray(c.assigned_roles) && c.assigned_roles.includes('reviewer'))
            );
        }
        return courses.filter(
            (c) => c.can_author_questions !== false && (
                Boolean(c.can_author_questions) ||
                (Array.isArray(c.assigned_roles) && c.assigned_roles.includes('author'))
            )
        );
    }, [courses, isAdmin, isReviewMode]);

    useEffect(() => {
        if (eligibleCourses.length > 0) {
            const stillValid = eligibleCourses.some((c) => String(c.id) === String(selectedCourseId));
            if (!stillValid) {
                setSelectedCourseId(String(eligibleCourses[0].id));
                setActiveCloId(isReviewMode ? 'all' : null);
                setShowPinnedRubric(false);
            }
        } else {
            setSelectedCourseId('');
        }
    }, [eligibleCourses, selectedCourseId, isReviewMode]);

    const selectedCourse = useMemo(
        () => eligibleCourses.find((c) => String(c.id) === String(selectedCourseId)) || null,
        [eligibleCourses, selectedCourseId]
    );

    const loadCloBanks = useCallback(async (courseIdToLoad) => {
        const targetId = courseIdToLoad || selectedCourseId;
        if (!targetId) {
            setCloBanksData({ cloBanks: [], unassignedCount: 0, permissions: null });
            return;
        }
        setCloBanksLoading(true);
        try {
            const res = await api.getCourseCloBanks(targetId);
            const payload = res?.data || res || {};
            setCloBanksData({
                cloBanks: Array.isArray(payload.cloBanks) ? payload.cloBanks : [],
                unassignedCount: Number(payload.unassignedCount || 0),
                permissions: payload.permissions || null,
            });
        } catch (err) {
            console.error('Lỗi tải danh mục ngân hàng CLO:', err);
        } finally {
            setCloBanksLoading(false);
        }
    }, [selectedCourseId]);

    useEffect(() => {
        if (selectedCourseId) {
            loadCloBanks(selectedCourseId);
        }
    }, [selectedCourseId, loadCloBanks]);

    const currentCloBank = useMemo(() => {
        if (!activeCloId || activeCloId === 'all' || activeCloId === 'unassigned') return null;
        return cloBanksData.cloBanks.find((b) => String(b.id) === String(activeCloId)) || null;
    }, [activeCloId, cloBanksData.cloBanks]);

    const shouldLoadQuestions = Boolean(
        selectedCourseId && (isReviewMode || activeCloId !== null)
    );

    const loadQuestions = useCallback(async (page = 1) => {
        if (!shouldLoadQuestions) return;
        setQuestionsLoading(true);
        setError('');
        try {
            const queryParams = {
                course_id: selectedCourseId,
                clo_id: activeCloId && activeCloId !== 'all' ? activeCloId : 'all',
                search: filters.search,
                difficulty: filters.difficulty,
                bloom_level: filters.bloom_level,
                review_status: filters.review_status,
                page,
                limit: pagination.limit,
            };
            const res = await api.getQuestions(queryParams);
            setQuestions(res.data || []);
            setPagination(res.pagination || { page: 1, limit: 10, total: 0, totalPages: 1 });
        } catch (e) {
            setError(e.message);
            toast.error(e.message);
        } finally {
            setQuestionsLoading(false);
        }
    }, [shouldLoadQuestions, selectedCourseId, activeCloId, filters, pagination.limit]);

    useEffect(() => {
        if (shouldLoadQuestions) {
            loadQuestions(1);
        }
    }, [shouldLoadQuestions, selectedCourseId, activeCloId, filters, loadQuestions]);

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

    const refreshAllCurrentData = useCallback((page = 1) => {
        loadCloBanks(selectedCourseId);
        if (shouldLoadQuestions) {
            loadQuestions(page);
        }
    }, [loadCloBanks, selectedCourseId, shouldLoadQuestions, loadQuestions]);

    const handleSelectCloBank = (nextCloId) => {
        setActiveCloId(nextCloId);
        setShowPinnedRubric(false);
        setSelectedIds([]);
    };

    const handleOpenCreateForClo = (cloBank = null) => {
        setEditData(null);
        setModalTargetClo(cloBank || currentCloBank || null);
        setShowForm(true);
    };

    const handleOpenAiForClo = (cloBank = null) => {
        setModalTargetClo(cloBank || currentCloBank || null);
        setShowAiForm(true);
    };

    const handleOpenImportForClo = (cloBank = null) => {
        setModalTargetClo(cloBank || currentCloBank || null);
        setShowImportForm(true);
    };

    const handleEdit = async (id) => {
        try {
            const res = await api.getQuestion(id);
            setEditData(res.data);
            setModalTargetClo(currentCloBank);
            setShowForm(true);
        } catch (e) {
            toast.error(e.message);
        }
    };

    const handleConfirmDeleteQuestion = async () => {
        if (!deleteTargetQuestion) return;
        setDeletingQuestion(true);
        try {
            await api.deleteQuestion(deleteTargetQuestion.id);
            toast.success('Đã xóa câu hỏi khỏi ngân hàng.');
            setDeleteTargetQuestion(null);
            refreshAllCurrentData(pagination.page);
        } catch (e) {
            toast.error(e.message || 'Không thể xóa câu hỏi.');
        } finally {
            setDeletingQuestion(false);
        }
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
                course_id: source.course_id || Number(selectedCourseId) || null,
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
            toast.success('Đã nhân bản câu hỏi thành công.');
            refreshAllCurrentData(pagination.page);
        } catch (e) {
            toast.error(e.message);
        } finally {
            setCloningId(null);
        }
    };

    const handleApproveQuestion = async (questionId) => {
        setApprovingId(questionId);
        try {
            await api.reviewQuestion(questionId, { action: 'approve' });
            toast.success('Đã phê duyệt câu hỏi đưa vào ngân hàng đề thi.');
            setSelectedIds((prev) => prev.filter((id) => id !== questionId));
            refreshAllCurrentData(pagination.page);
        } catch (err) {
            toast.error(err.message || 'Không thể phê duyệt câu hỏi.');
        } finally {
            setApprovingId(null);
        }
    };

    const handleSubmitReviewDecision = async (e) => {
        e.preventDefault();
        const { questionId, action, comment } = reviewDecisionBox;
        if (!questionId || !action) return;
        if (!comment.trim()) {
            toast.error(
                action === 'request_revision'
                    ? 'Vui lòng nhập nội dung yêu cầu chỉnh sửa.'
                    : 'Vui lòng nhập lý do từ chối câu hỏi.'
            );
            return;
        }
        setReviewDecisionBox((prev) => ({ ...prev, submitting: true }));
        try {
            await api.reviewQuestion(questionId, {
                action,
                review_comment: comment.trim(),
            });
            toast.success(
                action === 'request_revision'
                    ? 'Đã gửi yêu cầu chỉnh sửa cho giảng viên biên soạn.'
                    : 'Đã từ chối câu hỏi.'
            );
            setReviewDecisionBox({ questionId: null, action: null, comment: '', submitting: false });
            refreshAllCurrentData(pagination.page);
        } catch (err) {
            toast.error(err.message || 'Không thể lưu kết quả thẩm định.');
            setReviewDecisionBox((prev) => ({ ...prev, submitting: false }));
        }
    };

    const handleBulkApprove = async () => {
        if (selectedIds.length === 0) return;
        setBulkApproving(true);
        try {
            const res = await api.bulkReviewQuestions({
                question_ids: selectedIds,
                action: 'approve',
            });
            toast.success(res.message || `Đã phê duyệt ${selectedIds.length} câu hỏi.`);
            setSelectedIds([]);
            refreshAllCurrentData(pagination.page);
        } catch (err) {
            toast.error(err.message || 'Không thể phê duyệt hàng loạt.');
        } finally {
            setBulkApproving(false);
        }
    };

    const selectableQuestions = useMemo(() => {
        if (isReviewMode) {
            return questions.filter((q) => (isAdmin || !q.is_own) && q.review_status !== 'approved');
        }
        return questions.filter((q) => q.can_edit !== false);
    }, [questions, isReviewMode, isAdmin]);

    const allOnPageSelected =
        selectableQuestions.length > 0 && selectableQuestions.every((q) => selectedIds.includes(q.id));

    const handleToggleSelectAll = () => {
        if (allOnPageSelected) {
            setSelectedIds((prev) => prev.filter((id) => !selectableQuestions.some((q) => q.id === id)));
        } else {
            const pageIds = selectableQuestions.map((q) => q.id);
            setSelectedIds((prev) => Array.from(new Set([...prev, ...pageIds])));
        }
    };

    const handleToggleSelect = (id) => {
        setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    };

    const courseBankTotals = useMemo(() => {
        return cloBanksData.cloBanks.reduce(
            (acc, bank) => {
                acc.total += Number(bank.total_questions || 0);
                acc.approved += Number(bank.approved_count || 0);
                acc.pending += Number(bank.pending_review_count || 0);
                acc.revision += Number(bank.needs_revision_count || 0);
                acc.rejected += Number(bank.rejected_count || 0);
                return acc;
            },
            { total: 0, approved: 0, pending: 0, revision: 0, rejected: 0 }
        );
    }, [cloBanksData.cloBanks]);

    if (coursesLoading) {
        return (
            <section className="teacher-question-bank">
                <div style={{ padding: '56px 16px' }}>
                    <TeacherState
                        icon={Loader2}
                        title={
                            isReviewMode
                                ? 'Đang tải dữ liệu thẩm định ngân hàng câu hỏi...'
                                : 'Đang tải cấu trúc ngân hàng câu hỏi theo chuẩn đầu ra (CLO)...'
                        }
                        spinning
                    />
                </div>
            </section>
        );
    }

    // ─── TRẠNG THÁI CHƯA CÓ HỌC PHẦN ĐƯỢC PHÂN CÔNG (GỌN, LỊCH SỰ, CHUẨN HỆ THỐNG) ───
    if (eligibleCourses.length === 0) {
        return (
            <section className="teacher-question-bank">
                <div className="teacher-heading teacher-heading--question-bank">
                    <div className="teacher-heading__intro">
                        <span className="teacher-heading__icon" aria-hidden="true">
                            {isReviewMode ? <ClipboardCheck size={16} /> : <FileEdit size={16} />}
                        </span>
                        <div className="teacher-heading-text teacher-heading-text--portal-page">
                            <h2>{isReviewMode ? 'Thẩm định & Phản biện Ngân hàng Câu hỏi' : 'Ngân hàng Câu hỏi Học phần theo Chuẩn đầu ra (CLO)'}</h2>
                            <p>
                                {isReviewMode
                                    ? 'Rà soát nội dung chuyên môn, đối chiếu mức độ đáp ứng chuẩn đầu ra (CLO) và phê duyệt câu hỏi đưa vào ngân hàng đề thi.'
                                    : 'Quản lý và biên soạn hệ thống câu hỏi đánh giá năng lực người học tương ứng với từng chuẩn đầu ra học phần.'}
                            </p>
                        </div>
                    </div>
                </div>

                <div className="portal-empty-state clo-empty-state" style={{ marginTop: 12 }}>
                    {isReviewMode ? (
                        <ClipboardCheck size={40} className="clo-empty-icon" />
                    ) : (
                        <Database size={40} className="clo-empty-icon" />
                    )}
                    <h4>
                        {isReviewMode
                            ? 'Chưa có học phần được phân công phản biện câu hỏi'
                            : 'Chưa có học phần được phân công biên soạn ngân hàng câu hỏi'}
                    </h4>
                    <p>
                        {isReviewMode
                            ? 'Tài khoản của bạn hiện chưa được giao nhiệm vụ thẩm định ngân hàng câu hỏi trong học kỳ này.'
                            : 'Tài khoản của bạn hiện chưa được giao nhiệm vụ biên soạn câu hỏi cho học phần nào trong học kỳ này.'}
                    </p>
                </div>
            </section>
        );
    }

    // ─── RENDER CHÍNH KHI ĐÃ CÓ HỌC PHẦN PHÂN CÔNG ───────────────────────────
    return (
        <section className="teacher-question-bank">
            <div className="teacher-heading teacher-heading--question-bank">
                <div className="teacher-heading__intro">
                    <span className="teacher-heading__icon" aria-hidden="true">
                        {isReviewMode ? <ClipboardCheck size={16} /> : <FileEdit size={16} />}
                    </span>
                    <div className="teacher-heading-text teacher-heading-text--portal-page">
                        <h2>
                            {isReviewMode
                                ? 'Thẩm định & Phản biện Ngân hàng Câu hỏi'
                                : activeCloId && currentCloBank
                                    ? `Ngân hàng Câu hỏi ${currentCloBank.code} — [${selectedCourse?.code}] ${selectedCourse?.name}`
                                    : 'Ngân hàng Câu hỏi Học phần theo Chuẩn đầu ra (CLO)'}
                        </h2>
                        <p>
                            {isReviewMode
                                ? 'Rà soát nội dung chuyên môn, đối chiếu mức độ đáp ứng chuẩn đầu ra (CLO) và phê duyệt câu hỏi đưa vào ngân hàng đề thi.'
                                : activeCloId && currentCloBank
                                    ? 'Biên soạn, chuẩn hóa câu hỏi trắc nghiệm theo thang năng lực Rubric và cập nhật nội dung theo kết quả thẩm định chuyên môn.'
                                    : 'Quản lý và biên soạn hệ thống câu hỏi đánh giá năng lực người học tương ứng với từng chuẩn đầu ra học phần.'}
                        </p>
                    </div>
                </div>

                {!isReviewMode && activeCloId !== null && (
                    <div className="teacher-question-actions">
                        <div className="teacher-question-actions__secondary">
                            <button
                                type="button"
                                className="teacher-btn-secondary"
                                onClick={() => handleOpenAiForClo(currentCloBank)}
                            >
                                <Sparkles size={16} />
                                AI sinh câu hỏi {currentCloBank ? currentCloBank.code : ''}
                            </button>
                            <button
                                type="button"
                                className="teacher-btn-secondary"
                                onClick={() => handleOpenImportForClo(currentCloBank)}
                            >
                                <FileSpreadsheet size={16} />
                                Nhập từ Excel
                            </button>
                        </div>
                        <button
                            type="button"
                            className="teacher-btn-primary"
                            onClick={() => handleOpenCreateForClo(currentCloBank)}
                        >
                            <Plus size={17} />
                            Thêm câu hỏi {currentCloBank ? currentCloBank.code : ''}
                        </button>
                    </div>
                )}
            </div>

            {/* Thanh chọn Học phần & Thống kê tổng quan học phần */}
            <div
                style={{
                    background: '#ffffff',
                    border: '1px solid #e2e8f0',
                    borderRadius: 12,
                    padding: '11px 16px',
                    marginBottom: 14,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: 12,
                    boxShadow: '0 1px 2px rgba(15, 23, 42, 0.03)',
                }}
            >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <label htmlFor="qbank-assigned-course-select" style={{ fontSize: 13, fontWeight: 700, color: '#334155' }}>
                        Học phần:
                    </label>
                    <select
                        id="qbank-assigned-course-select"
                        className="qbank-select"
                        style={{ minWidth: 280, fontWeight: 700, color: '#0f172a' }}
                        value={selectedCourseId}
                        onChange={(e) => {
                            setSelectedCourseId(e.target.value);
                            setActiveCloId(isReviewMode ? 'all' : null);
                            setShowPinnedRubric(false);
                            setSelectedIds([]);
                        }}
                    >
                        {eligibleCourses.map((course) => (
                            <option key={course.id} value={course.id}>
                                [{course.code}] {course.name} ({course.credits || 3} tín chỉ)
                            </option>
                        ))}
                    </select>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span
                        style={{
                            padding: '4px 10px',
                            borderRadius: 999,
                            fontSize: 12,
                            fontWeight: 700,
                            background: '#f8fafc',
                            border: '1px solid #cbd5e1',
                            color: '#334155',
                        }}
                    >
                        {cloBanksData.cloBanks.length} Chuẩn đầu ra (CLO)
                    </span>
                    <span
                        style={{
                            padding: '4px 10px',
                            borderRadius: 999,
                            fontSize: 12,
                            fontWeight: 700,
                            background: '#ecfdf5',
                            border: '1px solid #a7f3d0',
                            color: '#047857',
                        }}
                    >
                        Đã phê duyệt: {courseBankTotals.approved}
                    </span>
                    <span
                        style={{
                            padding: '4px 10px',
                            borderRadius: 999,
                            fontSize: 12,
                            fontWeight: 700,
                            background: '#fffbeb',
                            border: '1px solid #fde68a',
                            color: '#b45309',
                        }}
                    >
                        Chờ thẩm định: {courseBankTotals.pending}
                    </span>
                    {courseBankTotals.revision > 0 && (
                        <span
                            style={{
                                padding: '4px 10px',
                                borderRadius: 999,
                                fontSize: 12,
                                fontWeight: 700,
                                background: '#fff7ed',
                                border: '1px solid #fed7aa',
                                color: '#c2410c',
                            }}
                        >
                            Yêu cầu sửa: {courseBankTotals.revision}
                        </span>
                    )}
                </div>
            </div>

            {/* ═══════════════════════════════════════════════════════════════════════
                TẦNG 1 (MODE AUTHOR KHI CHƯA CHỌN CLO): DANH MỤC NGÂN HÀNG THEO TỪNG CLO
               ═══════════════════════════════════════════════════════════════════════ */}
            {!isReviewMode && activeCloId === null && (
                <div>
                    {cloBanksLoading ? (
                        <div style={{ padding: '48px 16px', background: '#fff', borderRadius: 12, border: '1px solid #e2e8f0' }}>
                            <TeacherState icon={Loader2} title="Đang tải danh mục ngân hàng câu hỏi theo chuẩn đầu ra..." spinning />
                        </div>
                    ) : cloBanksData.cloBanks.length === 0 ? (
                        <div
                            style={{
                                padding: '40px 24px',
                                background: '#ffffff',
                                border: '1px solid #e2e8f0',
                                borderRadius: 12,
                                textAlign: 'center',
                            }}
                        >
                            <Target size={38} style={{ color: '#94a3b8', margin: '0 auto 12px' }} />
                            <h3 style={{ margin: '0 0 6px', fontSize: 16, fontWeight: 700, color: '#0f172a' }}>
                                Học phần chưa ban hành danh mục Chuẩn đầu ra (CLO)
                            </h3>
                            <p style={{ margin: 0, fontSize: 13, color: '#64748b' }}>
                                Vui lòng liên hệ Phòng Đào tạo & Khảo thí để cập nhật danh mục chuẩn đầu ra cho học phần [{selectedCourse?.code}].
                            </p>
                        </div>
                    ) : (
                        <>
                            <div
                                style={{
                                    display: 'grid',
                                    gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 340px), 1fr))',
                                    gap: 14,
                                }}
                            >
                                {cloBanksData.cloBanks.map((bank) => {
                                    const bloomMeta = getBloomInfo(bank.bloom_level);
                                    const isRubricOpen = expandedCardRubricId === bank.id;
                                    const rubricList = Array.isArray(bank.rubric_levels) ? bank.rubric_levels : [];

                                    return (
                                        <article
                                            key={bank.id}
                                            style={{
                                                background: '#ffffff',
                                                border: '1px solid #dbe3ef',
                                                borderRadius: 12,
                                                display: 'flex',
                                                flexDirection: 'column',
                                                justifyContent: 'space-between',
                                                overflow: 'hidden',
                                                boxShadow: '0 2px 8px rgba(15, 23, 42, 0.04)',
                                            }}
                                        >
                                            <div>
                                                <div
                                                    style={{
                                                        padding: '13px 16px 11px',
                                                        borderBottom: '1px solid #f1f5f9',
                                                        background: 'linear-gradient(135deg, #f8fafc 0%, #eff6ff 100%)',
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'space-between',
                                                        gap: 8,
                                                    }}
                                                >
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                                                        <span
                                                            style={{
                                                                display: 'inline-flex',
                                                                alignItems: 'center',
                                                                gap: 5,
                                                                padding: '4px 10px',
                                                                borderRadius: 7,
                                                                background: '#1d4ed8',
                                                                color: '#ffffff',
                                                                fontSize: 12.5,
                                                                fontWeight: 800,
                                                            }}
                                                        >
                                                            <Target size={13} />
                                                            <span>{bank.code}</span>
                                                        </span>

                                                        {bloomMeta && (
                                                            <span
                                                                style={{
                                                                    padding: '3px 8px',
                                                                    borderRadius: 6,
                                                                    fontSize: 11.5,
                                                                    fontWeight: 700,
                                                                    background: '#ffffff',
                                                                    color: bloomMeta.color || '#2563eb',
                                                                    border: `1px solid ${bloomMeta.color || '#93c5fd'}44`,
                                                                }}
                                                            >
                                                                {bank.level_text || bloomMeta.shortCode} • {bloomMeta.shortLabel}
                                                            </span>
                                                        )}

                                                        {bank.is_core && (
                                                            <span
                                                                style={{
                                                                    padding: '2px 7px',
                                                                    borderRadius: 999,
                                                                    fontSize: 11,
                                                                    fontWeight: 700,
                                                                    background: '#fef3c7',
                                                                    color: '#92400e',
                                                                }}
                                                            >
                                                                Cốt lõi
                                                            </span>
                                                        )}
                                                    </div>

                                                    <span
                                                        style={{
                                                            padding: '3px 10px',
                                                            borderRadius: 999,
                                                            fontSize: 12,
                                                            fontWeight: 800,
                                                            background: '#ffffff',
                                                            border: '1px solid #cbd5e1',
                                                            color: '#0f172a',
                                                        }}
                                                    >
                                                        {bank.total_questions} câu hỏi
                                                    </span>
                                                </div>

                                                <div style={{ padding: '14px 16px' }}>
                                                    <div
                                                        style={{
                                                            fontSize: 14,
                                                            fontWeight: 700,
                                                            color: '#0f172a',
                                                            lineHeight: 1.45,
                                                            marginBottom: 10,
                                                        }}
                                                    >
                                                        {bank.description}
                                                    </div>

                                                    <button
                                                        type="button"
                                                        onClick={() => setExpandedCardRubricId(isRubricOpen ? null : bank.id)}
                                                        style={{
                                                            display: 'inline-flex',
                                                            alignItems: 'center',
                                                            gap: 5,
                                                            padding: '4px 10px',
                                                            borderRadius: 6,
                                                            border: '1px solid #cbd5e1',
                                                            background: isRubricOpen ? '#eff6ff' : '#f8fafc',
                                                            color: isRubricOpen ? '#1d4ed8' : '#334155',
                                                            fontSize: 11.5,
                                                            fontWeight: 650,
                                                            cursor: 'pointer',
                                                            marginBottom: isRubricOpen ? 10 : 12,
                                                        }}
                                                    >
                                                        <Sparkles size={12} />
                                                        <span>
                                                            {isRubricOpen
                                                                ? 'Thu gọn tiêu chí Rubric'
                                                                : 'Xem tiêu chí đánh giá Rubric (4 mức)'}
                                                        </span>
                                                    </button>

                                                    {isRubricOpen && rubricList.length > 0 && (
                                                        <div
                                                            style={{
                                                                marginBottom: 12,
                                                                padding: '10px 12px',
                                                                borderRadius: 8,
                                                                background: '#f8fafc',
                                                                border: '1px solid #e2e8f0',
                                                                display: 'grid',
                                                                gap: 6,
                                                            }}
                                                        >
                                                            {rubricList.map((lvl, idx) => {
                                                                const tone = RUBRIC_TONE_STYLES[Math.min(idx, 3)];
                                                                return (
                                                                    <div
                                                                        key={lvl.level || idx}
                                                                        style={{
                                                                            fontSize: 11.5,
                                                                            lineHeight: 1.4,
                                                                            paddingBottom: idx < rubricList.length - 1 ? 6 : 0,
                                                                            borderBottom: idx < rubricList.length - 1 ? '1px dashed #e2e8f0' : 'none',
                                                                        }}
                                                                    >
                                                                        <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
                                                                            <span style={{ color: tone.color }}>{lvl.label}</span>
                                                                            <span style={{ color: '#475569' }}>
                                                                                {lvl.min_percent}% – {Math.round(lvl.max_percent)}%
                                                                            </span>
                                                                        </div>
                                                                        <div style={{ color: '#475569', marginTop: 2 }}>{lvl.description}</div>
                                                                    </div>
                                                                );
                                                            })}
                                                        </div>
                                                    )}

                                                    <div
                                                        style={{
                                                            display: 'grid',
                                                            gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                                                            gap: 6,
                                                        }}
                                                    >
                                                        <div
                                                            style={{
                                                                padding: '7px 8px',
                                                                borderRadius: 8,
                                                                background: '#ecfdf5',
                                                                border: '1px solid #a7f3d0',
                                                                textAlign: 'center',
                                                            }}
                                                        >
                                                            <div style={{ fontSize: 10.5, color: '#047857', fontWeight: 600 }}>Đã duyệt</div>
                                                            <strong style={{ fontSize: 15, color: '#065f46' }}>{bank.approved_count}</strong>
                                                        </div>
                                                        <div
                                                            style={{
                                                                padding: '7px 8px',
                                                                borderRadius: 8,
                                                                background: '#fffbeb',
                                                                border: '1px solid #fde68a',
                                                                textAlign: 'center',
                                                            }}
                                                        >
                                                            <div style={{ fontSize: 10.5, color: '#b45309', fontWeight: 600 }}>Chờ duyệt</div>
                                                            <strong style={{ fontSize: 15, color: '#92400e' }}>{bank.pending_review_count}</strong>
                                                        </div>
                                                        <div
                                                            style={{
                                                                padding: '7px 8px',
                                                                borderRadius: 8,
                                                                background: bank.needs_revision_count > 0 ? '#fff7ed' : '#f8fafc',
                                                                border: `1px solid ${bank.needs_revision_count > 0 ? '#fdba74' : '#e2e8f0'}`,
                                                                textAlign: 'center',
                                                            }}
                                                        >
                                                            <div style={{ fontSize: 10.5, color: bank.needs_revision_count > 0 ? '#c2410c' : '#64748b', fontWeight: 600 }}>
                                                                Cần sửa
                                                            </div>
                                                            <strong style={{ fontSize: 15, color: bank.needs_revision_count > 0 ? '#9a3412' : '#475569' }}>
                                                                {bank.needs_revision_count}
                                                            </strong>
                                                        </div>
                                                        <div
                                                            style={{
                                                                padding: '7px 8px',
                                                                borderRadius: 8,
                                                                background: '#f8fafc',
                                                                border: '1px solid #e2e8f0',
                                                                textAlign: 'center',
                                                            }}
                                                        >
                                                            <div style={{ fontSize: 10.5, color: '#64748b', fontWeight: 600 }}>Dễ/TB/Khó</div>
                                                            <strong style={{ fontSize: 13, color: '#334155' }}>
                                                                {bank.difficulty_breakdown?.easy || 0}/
                                                                {bank.difficulty_breakdown?.medium || 0}/
                                                                {bank.difficulty_breakdown?.hard || 0}
                                                            </strong>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>

                                            <div
                                                style={{
                                                    padding: '10px 16px',
                                                    borderTop: '1px solid #f1f5f9',
                                                    background: '#f8fafc',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'space-between',
                                                    gap: 8,
                                                }}
                                            >
                                                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleOpenCreateForClo(bank)}
                                                        style={{
                                                            display: 'inline-flex',
                                                            alignItems: 'center',
                                                            gap: 4,
                                                            padding: '5px 10px',
                                                            borderRadius: 7,
                                                            border: '1px solid #cbd5e1',
                                                            background: '#ffffff',
                                                            color: '#1e293b',
                                                            fontSize: 12,
                                                            fontWeight: 650,
                                                            cursor: 'pointer',
                                                        }}
                                                        title={`Thêm câu hỏi mới cho ${bank.code}`}
                                                    >
                                                        <Plus size={13} />
                                                        <span>Thêm câu hỏi</span>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleOpenAiForClo(bank)}
                                                        style={{
                                                            display: 'inline-flex',
                                                            alignItems: 'center',
                                                            gap: 4,
                                                            padding: '5px 9px',
                                                            borderRadius: 7,
                                                            border: '1px solid #c7d2fe',
                                                            background: '#eef2ff',
                                                            color: '#4338ca',
                                                            fontSize: 12,
                                                            fontWeight: 650,
                                                            cursor: 'pointer',
                                                        }}
                                                        title={`AI sinh câu hỏi theo ${bank.code}`}
                                                    >
                                                        <Sparkles size={13} />
                                                        <span>AI</span>
                                                    </button>
                                                </div>

                                                <button
                                                    type="button"
                                                    onClick={() => handleSelectCloBank(String(bank.id))}
                                                    style={{
                                                        display: 'inline-flex',
                                                        alignItems: 'center',
                                                        gap: 6,
                                                        padding: '6px 13px',
                                                        borderRadius: 8,
                                                        border: 'none',
                                                        background: '#2563eb',
                                                        color: '#ffffff',
                                                        fontSize: 12.5,
                                                        fontWeight: 700,
                                                        cursor: 'pointer',
                                                    }}
                                                >
                                                    <span>Ngân hàng {bank.code}</span>
                                                    <ArrowRight size={14} />
                                                </button>
                                            </div>
                                        </article>
                                    );
                                })}
                            </div>

                            {cloBanksData.unassignedCount > 0 && (
                                <div
                                    style={{
                                        marginTop: 14,
                                        padding: '12px 16px',
                                        borderRadius: 10,
                                        background: '#fffbeb',
                                        border: '1px solid #fde68a',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                        flexWrap: 'wrap',
                                        gap: 10,
                                    }}
                                >
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, color: '#92400e' }}>
                                        <AlertTriangle size={17} />
                                        <span>
                                            Học phần đang có <strong>{cloBanksData.unassignedCount} câu hỏi</strong> chưa được gắn chuẩn đầu ra (CLO).
                                        </span>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => handleSelectCloBank('unassigned')}
                                        style={{
                                            padding: '6px 12px',
                                            borderRadius: 7,
                                            border: '1px solid #f59e0b',
                                            background: '#ffffff',
                                            color: '#b45309',
                                            fontSize: 12.5,
                                            fontWeight: 700,
                                            cursor: 'pointer',
                                        }}
                                    >
                                        Phân loại vào CLO &raquo;
                                    </button>
                                </div>
                            )}
                        </>
                    )}
                </div>
            )}

            {/* ═══════════════════════════════════════════════════════════════════════
                TẦNG 2 (CHI TIẾT NGÂN HÀNG 1 CLO Ở MODE AUTHOR HOẶC BÀN LÀM VIỆC REVIEW)
               ═══════════════════════════════════════════════════════════════════════ */}
            {(isReviewMode || activeCloId !== null) && (
                <section className="qbank-workspace" aria-label="Không gian quản lý câu hỏi theo CLO">
                    <div
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            flexWrap: 'wrap',
                            gap: 10,
                            paddingBottom: 12,
                            marginBottom: 12,
                            borderBottom: '1px solid #e2e8f0',
                        }}
                    >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            {!isReviewMode && (
                                <button
                                    type="button"
                                    onClick={() => handleSelectCloBank(null)}
                                    style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: 5,
                                        padding: '6px 11px',
                                        borderRadius: 8,
                                        border: '1px solid #cbd5e1',
                                        background: '#f8fafc',
                                        color: '#0f172a',
                                        fontSize: 12.5,
                                        fontWeight: 700,
                                        cursor: 'pointer',
                                        marginRight: 4,
                                    }}
                                >
                                    <ArrowLeft size={14} />
                                    <span>Danh mục CLO</span>
                                </button>
                            )}

                            {isReviewMode && (
                                <button
                                    type="button"
                                    onClick={() => handleSelectCloBank('all')}
                                    style={{
                                        padding: '6px 12px',
                                        borderRadius: 8,
                                        border: `1px solid ${activeCloId === 'all' ? '#2563eb' : '#cbd5e1'}`,
                                        background: activeCloId === 'all' ? '#eff6ff' : '#ffffff',
                                        color: activeCloId === 'all' ? '#1d4ed8' : '#475569',
                                        fontSize: 12.5,
                                        fontWeight: 700,
                                        cursor: 'pointer',
                                    }}
                                >
                                    Tất cả CLO ({courseBankTotals.total})
                                </button>
                            )}

                            {cloBanksData.cloBanks.map((bank) => {
                                const isActive = String(activeCloId) === String(bank.id);
                                const badgeCount = isReviewMode ? bank.pending_review_count : bank.total_questions;
                                return (
                                    <button
                                        key={bank.id}
                                        type="button"
                                        onClick={() => handleSelectCloBank(String(bank.id))}
                                        style={{
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: 6,
                                            padding: '6px 12px',
                                            borderRadius: 8,
                                            border: `1px solid ${isActive ? '#2563eb' : '#cbd5e1'}`,
                                            background: isActive ? '#2563eb' : '#ffffff',
                                            color: isActive ? '#ffffff' : '#334155',
                                            fontSize: 12.5,
                                            fontWeight: 700,
                                            cursor: 'pointer',
                                        }}
                                        title={bank.description}
                                    >
                                        <span>{bank.code}</span>
                                        <span
                                            style={{
                                                padding: '1px 6px',
                                                borderRadius: 999,
                                                fontSize: 11,
                                                background: isActive ? 'rgba(255,255,255,0.22)' : '#f1f5f9',
                                                color: isActive ? '#ffffff' : '#475569',
                                            }}
                                        >
                                            {isReviewMode ? `${badgeCount} chờ` : badgeCount}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>

                        {currentCloBank && (
                            <button
                                type="button"
                                onClick={() => setShowPinnedRubric((prev) => !prev)}
                                style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 5,
                                    padding: '5px 11px',
                                    borderRadius: 7,
                                    border: '1px solid #bfdbfe',
                                    background: showPinnedRubric ? '#eff6ff' : '#f8fafc',
                                    color: '#1d4ed8',
                                    fontSize: 12,
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                }}
                            >
                                <Sparkles size={13} />
                                <span>
                                    {showPinnedRubric
                                        ? 'Thu gọn bảng đối chiếu Rubric'
                                        : `Xem bảng đối chiếu ${currentCloBank.code} & Rubric`}
                                </span>
                                <ChevronDown
                                    size={14}
                                    style={{
                                        transform: showPinnedRubric ? 'rotate(180deg)' : 'none',
                                        transition: 'transform 0.18s ease',
                                    }}
                                />
                            </button>
                        )}
                    </div>

                    {/* Khung đối chiếu CLO & Thang tiêu chí Rubric 4 mức (Mặc định thu gọn) */}
                    {currentCloBank && showPinnedRubric && (
                        <div
                            style={{
                                marginBottom: 14,
                                padding: '14px 16px',
                                borderRadius: 12,
                                background: 'linear-gradient(135deg, #f8fafc 0%, #eff6ff 100%)',
                                border: '1px solid #bfdbfe',
                            }}
                        >
                            <div
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    flexWrap: 'wrap',
                                    gap: 10,
                                    marginBottom: 10,
                                }}
                            >
                                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                                    <span
                                        style={{
                                            padding: '4px 10px',
                                            borderRadius: 7,
                                            background: '#1d4ed8',
                                            color: '#ffffff',
                                            fontSize: 12.5,
                                            fontWeight: 800,
                                        }}
                                    >
                                        {currentCloBank.code}
                                    </span>
                                    <strong style={{ fontSize: 14, color: '#0f172a' }}>
                                        {currentCloBank.description}
                                    </strong>
                                </div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, fontWeight: 650, color: '#334155' }}>
                                    {currentCloBank.bloom_level && (
                                        <span style={{ padding: '2px 8px', borderRadius: 6, background: '#ffffff', border: '1px solid #cbd5e1' }}>
                                            Bậc Bloom: {getBloomLabel(currentCloBank.bloom_level)}
                                        </span>
                                    )}
                                    <span style={{ padding: '2px 8px', borderRadius: 6, background: '#ffffff', border: '1px solid #cbd5e1' }}>
                                        Ngưỡng đạt: ≥ {currentCloBank.threshold}%
                                    </span>
                                </div>
                            </div>

                            <div
                                style={{
                                    display: 'grid',
                                    gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
                                    gap: 8,
                                }}
                            >
                                {(currentCloBank.rubric_levels || []).map((lvl, idx) => {
                                    const tone = RUBRIC_TONE_STYLES[Math.min(idx, 3)];
                                    return (
                                        <div
                                            key={lvl.level || idx}
                                            style={{
                                                padding: '8px 10px',
                                                borderRadius: 8,
                                                background: '#ffffff',
                                                border: `1px solid ${tone.border}`,
                                                fontSize: 11.5,
                                                lineHeight: 1.4,
                                            }}
                                        >
                                            <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 750, marginBottom: 3 }}>
                                                <span style={{ color: tone.color }}>{lvl.label}</span>
                                                <span style={{ color: '#475569' }}>
                                                    {lvl.min_percent}%–{Math.round(lvl.max_percent)}%
                                                </span>
                                            </div>
                                            <div style={{ color: '#334155' }}>{lvl.description}</div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    {/* Thanh lọc Trạng thái thẩm định + Tìm kiếm + Độ khó */}
                    <header className="qbank-toolbar">
                        <div className="qbank-toolbar__top" style={{ flexWrap: 'wrap', gap: 10 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                {[
                                    { key: 'all', label: 'Tất cả' },
                                    { key: 'pending_review', label: 'Chờ thẩm định' },
                                    { key: 'needs_revision', label: 'Yêu cầu chỉnh sửa' },
                                    { key: 'approved', label: 'Đã phê duyệt' },
                                    { key: 'rejected', label: 'Từ chối' },
                                ].map((tabItem) => {
                                    const isActive = filters.review_status === tabItem.key;
                                    return (
                                        <button
                                            key={tabItem.key}
                                            type="button"
                                            onClick={() => setFilters((f) => ({ ...f, review_status: tabItem.key }))}
                                            style={{
                                                padding: '5px 11px',
                                                borderRadius: 7,
                                                border: `1px solid ${isActive ? '#2563eb' : '#cbd5e1'}`,
                                                background: isActive ? '#eff6ff' : '#ffffff',
                                                color: isActive ? '#1d4ed8' : '#475569',
                                                fontSize: 12,
                                                fontWeight: 700,
                                                cursor: 'pointer',
                                            }}
                                        >
                                            {tabItem.label}
                                        </button>
                                    );
                                })}
                            </div>

                            <div className="qbank-toolbar__actions" style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                                <label className="qbank-search qbank-search--question">
                                    <span className="sr-only">Tìm kiếm câu hỏi</span>
                                    <Search size={15} aria-hidden="true" />
                                    <input
                                        type="search"
                                        placeholder="Tìm nội dung câu hỏi..."
                                        value={filters.search}
                                        onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
                                    />
                                </label>

                                <select
                                    className="qbank-select"
                                    style={{ width: 135 }}
                                    value={filters.difficulty}
                                    onChange={(e) => setFilters((f) => ({ ...f, difficulty: e.target.value }))}
                                    aria-label="Lọc theo độ khó"
                                >
                                    <option value="all">Tất cả độ khó</option>
                                    <option value="easy">Dễ</option>
                                    <option value="medium">Trung bình</option>
                                    <option value="hard">Khó</option>
                                </select>

                                <select
                                    className="qbank-select"
                                    style={{ width: 150 }}
                                    value={filters.bloom_level}
                                    onChange={(e) => setFilters((f) => ({ ...f, bloom_level: e.target.value }))}
                                    aria-label="Lọc theo bậc Bloom"
                                >
                                    <option value="all">Tất cả bậc Bloom</option>
                                    {BLOOM_LEVELS.map((b) => (
                                        <option key={b.value} value={b.value}>
                                            {b.label}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>
                    </header>

                    {/* Thanh thao tác hàng loạt */}
                    {selectedIds.length > 0 && (
                        <div className="qbank-bulk-bar">
                            <div className="qbank-bulk-bar__info">
                                <span className="qbank-bulk-badge">{selectedIds.length}</span>
                                <span>câu hỏi đã chọn</span>
                            </div>
                            <div className="qbank-bulk-bar__actions">
                                {isReviewMode ? (
                                    <button
                                        type="button"
                                        className="qbank-bulk-btn qbank-bulk-btn--assign"
                                        style={{ background: '#059669', color: '#fff', border: 'none' }}
                                        disabled={bulkApproving}
                                        onClick={handleBulkApprove}
                                    >
                                        {bulkApproving ? <Loader2 size={15} className="teacher-spin" /> : <CheckCircle2 size={15} />}
                                        <span>Phê duyệt {selectedIds.length} câu hỏi đã chọn</span>
                                    </button>
                                ) : (
                                    <button
                                        type="button"
                                        className="qbank-bulk-btn qbank-bulk-btn--assign"
                                        onClick={() => setShowBulkAssign(true)}
                                    >
                                        <Layers size={15} />
                                        <span>Gán chuẩn CLO</span>
                                    </button>
                                )}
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

                    {/* ─── HIỂN THỊ DANH SÁCH CÂU HỎI ───────────────────────────────────── */}
                    {questionsLoading ? (
                        <div style={{ padding: '44px 16px' }}>
                            <TeacherState icon={Loader2} title="Đang tải danh sách câu hỏi..." spinning />
                        </div>
                    ) : error ? (
                        <div style={{ padding: '32px 16px' }}>
                            <TeacherState icon={AlertTriangle} title="Không tải được dữ liệu" description={error} tone="danger" />
                        </div>
                    ) : questions.length === 0 ? (
                        <div style={{ padding: '40px 16px' }}>
                            <TeacherState
                                icon={isReviewMode ? ClipboardCheck : FileSpreadsheet}
                                title={
                                    isReviewMode
                                        ? 'Chưa có câu hỏi thuộc trạng thái lọc này'
                                        : `Chưa có câu hỏi trong ngân hàng ${currentCloBank ? currentCloBank.code : ''}`
                                }
                                description={
                                    isReviewMode
                                        ? 'Bạn có thể chuyển sang trạng thái thẩm định khác hoặc chọn chuẩn đầu ra (CLO) khác.'
                                        : 'Sử dụng chức năng "Thêm câu hỏi", "AI sinh câu hỏi" hoặc "Nhập từ Excel" để bổ sung câu hỏi.'
                                }
                            />
                        </div>
                    ) : isReviewMode ? (
                        /* ─── GIAO DIỆN THẨM ĐỊNH & PHẢN BIỆN CÂU HỎI (GỌN, CHUYÊN NGHIỆP) ─── */
                        <div style={{ display: 'grid', gap: 10, padding: '6px 0' }}>
                            {questions.map((q) => {
                                const questionId = `Q-${String(q.id).padStart(4, '0')}`;
                                const isSelected = selectedIds.includes(q.id);
                                const isSelfAuthored = q.is_own && !isAdmin;
                                const isDecisionOpen = reviewDecisionBox.questionId === q.id;
                                const bloomMeta = getBloomInfo(q.bloom_level);

                                return (
                                    <article
                                        key={q.id}
                                        style={{
                                            background: '#ffffff',
                                            border: `1px solid ${isSelected ? '#2563eb' : '#e2e8f0'}`,
                                            borderRadius: 10,
                                            overflow: 'hidden',
                                            boxShadow: '0 1px 2px rgba(15, 23, 42, 0.03)',
                                        }}
                                    >
                                        {/* Thanh tiêu đề thẻ: Định danh + Trạng thái + Các nút thẩm định trên cùng 1 hàng */}
                                        <div
                                            style={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'space-between',
                                                flexWrap: 'wrap',
                                                gap: 8,
                                                padding: '9px 14px',
                                                background: '#f8fafc',
                                                borderBottom: '1px solid #e2e8f0',
                                            }}
                                        >
                                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                                                <input
                                                    type="checkbox"
                                                    checked={isSelected}
                                                    disabled={isSelfAuthored || q.review_status === 'approved'}
                                                    onChange={() => handleToggleSelect(q.id)}
                                                    aria-label={`Chọn ${questionId}`}
                                                />
                                                <span style={{ fontWeight: 800, fontSize: 12, color: '#334155' }}>{questionId}</span>

                                                {(q.clos || []).map((c) => (
                                                    <span
                                                        key={c.clo_id}
                                                        title={c.description}
                                                        style={{
                                                            padding: '2px 8px',
                                                            borderRadius: 6,
                                                            background: '#eff6ff',
                                                            border: '1px solid #bfdbfe',
                                                            color: '#1d4ed8',
                                                            fontSize: 11.5,
                                                            fontWeight: 750,
                                                        }}
                                                    >
                                                        {c.code}
                                                    </span>
                                                ))}

                                                {bloomMeta && (
                                                    <span
                                                        className="qbank-bloom-badge"
                                                        style={{ '--bloom-color': bloomMeta.color || '#2563eb' }}
                                                    >
                                                        {bloomMeta.shortLabel}
                                                    </span>
                                                )}

                                                <span className={`qbank-diff qbank-diff--${q.difficulty}`}>
                                                    {diffLabel[q.difficulty] || q.difficulty}
                                                </span>

                                                <span className="qbank-type-pill">
                                                    {questionTypeLabels[q.question_type] || 'Trắc nghiệm'}
                                                </span>

                                                {q.creatorName && (
                                                    <span style={{ fontSize: 12, color: '#64748b' }}>
                                                        • GV soạn: <strong style={{ color: '#334155' }}>{q.creatorName}</strong>
                                                    </span>
                                                )}
                                            </div>

                                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                                <ReviewStatusBadge status={q.review_status} />

                                                {!isSelfAuthored && (
                                                    <>
                                                        {q.review_status !== 'approved' && (
                                                            <button
                                                                type="button"
                                                                disabled={approvingId === q.id}
                                                                onClick={() => handleApproveQuestion(q.id)}
                                                                style={{
                                                                    display: 'inline-flex',
                                                                    alignItems: 'center',
                                                                    gap: 4,
                                                                    padding: '4px 11px',
                                                                    borderRadius: 6,
                                                                    border: 'none',
                                                                    background: '#059669',
                                                                    color: '#ffffff',
                                                                    fontSize: 12,
                                                                    fontWeight: 700,
                                                                    cursor: 'pointer',
                                                                }}
                                                            >
                                                                {approvingId === q.id ? <Loader2 size={13} className="teacher-spin" /> : <Check size={13} />}
                                                                <span>Phê duyệt</span>
                                                            </button>
                                                        )}

                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                setReviewDecisionBox({
                                                                    questionId: q.id,
                                                                    action: 'request_revision',
                                                                    comment: q.review_comment || '',
                                                                    submitting: false,
                                                                })
                                                            }
                                                            style={{
                                                                display: 'inline-flex',
                                                                alignItems: 'center',
                                                                gap: 4,
                                                                padding: '4px 10px',
                                                                borderRadius: 6,
                                                                border: '1px solid #fdba74',
                                                                background: '#ffffff',
                                                                color: '#c2410c',
                                                                fontSize: 12,
                                                                fontWeight: 650,
                                                                cursor: 'pointer',
                                                            }}
                                                        >
                                                            <MessageSquareWarning size={13} />
                                                            <span>Yêu cầu sửa</span>
                                                        </button>

                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                setReviewDecisionBox({
                                                                    questionId: q.id,
                                                                    action: 'reject',
                                                                    comment: q.review_comment || '',
                                                                    submitting: false,
                                                                })
                                                            }
                                                            style={{
                                                                display: 'inline-flex',
                                                                alignItems: 'center',
                                                                gap: 4,
                                                                padding: '4px 10px',
                                                                borderRadius: 6,
                                                                border: '1px solid #fecaca',
                                                                background: '#ffffff',
                                                                color: '#b91c1c',
                                                                fontSize: 12,
                                                                fontWeight: 650,
                                                                cursor: 'pointer',
                                                            }}
                                                        >
                                                            <XCircle size={13} />
                                                            <span>Từ chối</span>
                                                        </button>
                                                    </>
                                                )}
                                            </div>
                                        </div>

                                        {/* Phần nội dung câu hỏi & các phương án */}
                                        <div style={{ padding: '12px 14px' }}>
                                            <div
                                                style={{
                                                    fontSize: 13.5,
                                                    fontWeight: 650,
                                                    color: '#0f172a',
                                                    lineHeight: 1.5,
                                                    marginBottom: 10,
                                                }}
                                            >
                                                <MathRenderer content={q.content} />
                                            </div>

                                            {Array.isArray(q.options) && q.options.length > 0 && (
                                                <div
                                                    style={{
                                                        display: 'grid',
                                                        gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
                                                        gap: 6,
                                                    }}
                                                >
                                                    {q.options.map((opt, idx) => {
                                                        const letter = String.fromCharCode(65 + idx);
                                                        const isCorrect = Boolean(opt.is_correct);
                                                        return (
                                                            <div
                                                                key={opt.id || idx}
                                                                style={{
                                                                    display: 'flex',
                                                                    alignItems: 'center',
                                                                    gap: 8,
                                                                    padding: '6px 10px',
                                                                    borderRadius: 7,
                                                                    background: isCorrect ? '#ecfdf5' : '#f8fafc',
                                                                    border: `1px solid ${isCorrect ? '#6ee7b7' : '#e2e8f0'}`,
                                                                    fontSize: 12.5,
                                                                    color: isCorrect ? '#065f46' : '#334155',
                                                                }}
                                                            >
                                                                <span
                                                                    style={{
                                                                        width: 20,
                                                                        height: 20,
                                                                        borderRadius: 5,
                                                                        background: isCorrect ? '#059669' : '#e2e8f0',
                                                                        color: isCorrect ? '#ffffff' : '#475569',
                                                                        display: 'grid',
                                                                        placeItems: 'center',
                                                                        fontSize: 11,
                                                                        fontWeight: 800,
                                                                        flexShrink: 0,
                                                                    }}
                                                                >
                                                                    {letter}
                                                                </span>
                                                                <div style={{ flex: 1 }}>
                                                                    <MathRenderer content={opt.option_text} inline />
                                                                </div>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            )}

                                            {q.explanation && (
                                                <div
                                                    style={{
                                                        marginTop: 8,
                                                        padding: '7px 10px',
                                                        borderRadius: 7,
                                                        background: '#f8fafc',
                                                        border: '1px solid #e2e8f0',
                                                        fontSize: 12,
                                                        color: '#475569',
                                                    }}
                                                >
                                                    <strong style={{ color: '#334155' }}>Lời giải: </strong>
                                                    <MathRenderer content={q.explanation} inline />
                                                </div>
                                            )}

                                            {q.review_comment && !isDecisionOpen && (
                                                <div
                                                    style={{
                                                        marginTop: 8,
                                                        padding: '7px 10px',
                                                        borderRadius: 7,
                                                        background: '#fff7ed',
                                                        border: '1px solid #fed7aa',
                                                        fontSize: 12,
                                                        color: '#9a3412',
                                                    }}
                                                >
                                                    <strong>Ý kiến thẩm định ({q.reviewerName || 'Giảng viên phản biện'}): </strong>
                                                    <span>{q.review_comment}</span>
                                                </div>
                                            )}

                                            {isDecisionOpen && (
                                                <form
                                                    onSubmit={handleSubmitReviewDecision}
                                                    style={{
                                                        marginTop: 10,
                                                        padding: '10px 12px',
                                                        borderRadius: 8,
                                                        background: reviewDecisionBox.action === 'request_revision' ? '#fff7ed' : '#fef2f2',
                                                        border: `1px solid ${reviewDecisionBox.action === 'request_revision' ? '#fdba74' : '#fecaca'}`,
                                                    }}
                                                >
                                                    <label
                                                        style={{
                                                            display: 'block',
                                                            fontSize: 12,
                                                            fontWeight: 700,
                                                            color: reviewDecisionBox.action === 'request_revision' ? '#9a3412' : '#991b1b',
                                                            marginBottom: 6,
                                                        }}
                                                    >
                                                        {reviewDecisionBox.action === 'request_revision'
                                                            ? 'Nội dung góp ý chỉnh sửa:'
                                                            : 'Lý do từ chối câu hỏi:'}
                                                    </label>
                                                    <textarea
                                                        rows={2}
                                                        value={reviewDecisionBox.comment}
                                                        onChange={(e) =>
                                                            setReviewDecisionBox((prev) => ({ ...prev, comment: e.target.value }))
                                                        }
                                                        placeholder="Nhập nhận xét chuyên môn đối với câu hỏi này..."
                                                        style={{
                                                            width: '100%',
                                                            padding: '7px 10px',
                                                            borderRadius: 6,
                                                            border: '1px solid #cbd5e1',
                                                            fontSize: 12.5,
                                                            background: '#ffffff',
                                                        }}
                                                        autoFocus
                                                        required
                                                    />
                                                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 8 }}>
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                setReviewDecisionBox({ questionId: null, action: null, comment: '', submitting: false })
                                                            }
                                                            style={{
                                                                padding: '4px 11px',
                                                                borderRadius: 6,
                                                                border: '1px solid #cbd5e1',
                                                                background: '#ffffff',
                                                                fontSize: 12,
                                                                fontWeight: 650,
                                                                cursor: 'pointer',
                                                            }}
                                                        >
                                                            Hủy
                                                        </button>
                                                        <button
                                                            type="submit"
                                                            disabled={reviewDecisionBox.submitting}
                                                            style={{
                                                                padding: '4px 13px',
                                                                borderRadius: 6,
                                                                border: 'none',
                                                                background: reviewDecisionBox.action === 'request_revision' ? '#ea580c' : '#dc2626',
                                                                color: '#ffffff',
                                                                fontSize: 12,
                                                                fontWeight: 700,
                                                                cursor: 'pointer',
                                                            }}
                                                        >
                                                            {reviewDecisionBox.submitting
                                                                ? 'Đang lưu...'
                                                                : reviewDecisionBox.action === 'request_revision'
                                                                    ? 'Gửi yêu cầu sửa'
                                                                    : 'Xác nhận từ chối'}
                                                        </button>
                                                    </div>
                                                </form>
                                            )}
                                        </div>
                                    </article>
                                );
                            })}
                        </div>
                    ) : (
                        /* ─── BẢNG CÂU HỎI BÊN TRONG NGÂN HÀNG 1 CLO (MODE AUTHOR) ─── */
                        <div className="qbank-table-container qbank-table-container--questions">
                            <table className="qbank-table qbank-table--questions" aria-label="Danh sách câu hỏi theo CLO">
                                <thead>
                                    <tr>
                                        <th className="qbank-col-checkbox">
                                            <input
                                                type="checkbox"
                                                aria-label="Chọn tất cả câu hỏi trên trang"
                                                checked={allOnPageSelected}
                                                disabled={selectableQuestions.length === 0}
                                                onChange={handleToggleSelectAll}
                                            />
                                        </th>
                                        <th className="qbank-col-question">Nội dung câu hỏi &amp; Ý kiến thẩm định</th>
                                        <th style={{ width: '150px' }}>Trạng thái</th>
                                        <th className="qbank-col-difficulty" style={{ width: '160px' }}>Bloom &amp; Độ khó</th>
                                        <th className="qbank-actions-col" style={{ width: '120px' }}>Thao tác</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {questions.map((q) => {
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
                                                        onChange={() => handleToggleSelect(q.id)}
                                                    />
                                                </td>
                                                <td className="qbank-col-question" data-label="Câu hỏi">
                                                    <div className="qbank-question-main">
                                                        <div className="qbank-question-main__title">
                                                            <MathRenderer content={q.content} inline />
                                                        </div>
                                                        <div className="qbank-question-main__meta">
                                                            <span>{questionId}</span>
                                                            <span className="qbank-type-pill">
                                                                {questionTypeLabels[q.question_type] || 'Trắc nghiệm'}
                                                            </span>
                                                            <span>{Number(q.optionCount || q.options?.length || 0)} lựa chọn</span>
                                                            {needsCompletion && <span className="is-warning">Cần bổ sung đáp án</span>}
                                                            {q.creatorName && <span>GV soạn: {q.creatorName}</span>}
                                                        </div>

                                                        {q.review_comment && (
                                                            <div
                                                                style={{
                                                                    marginTop: 8,
                                                                    padding: '8px 11px',
                                                                    borderRadius: 8,
                                                                    background: q.review_status === 'rejected' ? '#fef2f2' : '#fff7ed',
                                                                    border: `1px solid ${q.review_status === 'rejected' ? '#fecaca' : '#fdba74'}`,
                                                                    color: q.review_status === 'rejected' ? '#991b1b' : '#9a3412',
                                                                    fontSize: 12,
                                                                    display: 'flex',
                                                                    alignItems: 'center',
                                                                    justifyContent: 'space-between',
                                                                    flexWrap: 'wrap',
                                                                    gap: 8,
                                                                }}
                                                            >
                                                                <div>
                                                                    <strong>
                                                                        Ý kiến thẩm định ({q.reviewerName || 'Giảng viên phản biện'}):{' '}
                                                                    </strong>
                                                                    <span>{q.review_comment}</span>
                                                                </div>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleEdit(q.id)}
                                                                    style={{
                                                                        padding: '3px 9px',
                                                                        borderRadius: 6,
                                                                        border: '1px solid #ea580c',
                                                                        background: '#ffffff',
                                                                        color: '#c2410c',
                                                                        fontSize: 11.5,
                                                                        fontWeight: 700,
                                                                        cursor: 'pointer',
                                                                    }}
                                                                >
                                                                    Cập nhật &amp; Gửi thẩm định lại
                                                                </button>
                                                            </div>
                                                        )}
                                                    </div>
                                                </td>
                                                <td data-label="Trạng thái">
                                                    <ReviewStatusBadge status={q.review_status} />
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
                                                            title="Chỉnh sửa câu hỏi"
                                                            onClick={() => handleEdit(q.id)}
                                                        >
                                                            <Pencil size={15} />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            aria-label={`Nhân bản ${questionId}`}
                                                            title="Nhân bản câu hỏi"
                                                            onClick={() => handleClone(q.id)}
                                                            disabled={cloningId === q.id}
                                                        >
                                                            {cloningId === q.id ? <Loader2 size={15} className="teacher-spin" /> : <Copy size={15} />}
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className="is-danger"
                                                            aria-label={`Xóa ${questionId}`}
                                                            title="Xóa câu hỏi"
                                                            onClick={() => setDeleteTargetQuestion(q)}
                                                        >
                                                            <Trash2 size={15} />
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

                    {questions.length > 0 && (
                        <div className="qbank-pagination">
                            <span>
                                Hiển thị <strong>{questions.length}</strong> trên <strong>{pagination.total}</strong> câu hỏi
                            </span>
                            <div>
                                <button
                                    type="button"
                                    disabled={pagination.page <= 1}
                                    onClick={() => loadQuestions(pagination.page - 1)}
                                >
                                    <ChevronLeft size={15} /> Trước
                                </button>
                                <span className="qbank-pagination__page">
                                    Trang {pagination.page} / {pagination.totalPages}
                                </span>
                                <button
                                    type="button"
                                    disabled={pagination.page >= pagination.totalPages}
                                    onClick={() => loadQuestions(pagination.page + 1)}
                                >
                                    Sau <ChevronRight size={15} />
                                </button>
                            </div>
                        </div>
                    )}
                </section>
            )}

            {questionPreview &&
                createPortal(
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
                    courses={eligibleCourses}
                    defaultCourseId={selectedCourseId}
                    defaultCloId={modalTargetClo?.id || (activeCloId && activeCloId !== 'all' && activeCloId !== 'unassigned' ? activeCloId : '')}
                    defaultClo={modalTargetClo || currentCloBank}
                    onClose={() => {
                        setShowForm(false);
                        setEditData(null);
                    }}
                    onSaved={() => {
                        setShowForm(false);
                        setEditData(null);
                        refreshAllCurrentData(pagination.page);
                    }}
                />
            )}

            {showAiForm && (
                <AiQuestionModalV2
                    categories={categories}
                    courses={eligibleCourses}
                    defaultCourseId={selectedCourseId}
                    defaultCloId={modalTargetClo?.id || (activeCloId && activeCloId !== 'all' && activeCloId !== 'unassigned' ? activeCloId : '')}
                    defaultClo={modalTargetClo || currentCloBank}
                    onClose={() => setShowAiForm(false)}
                    onSaved={() => {
                        setShowAiForm(false);
                        refreshAllCurrentData(1);
                    }}
                />
            )}

            {showCategoryForm && (
                <TeacherCategoryModal
                    onClose={() => setShowCategoryForm(false)}
                    onCreated={(category) => {
                        setShowCategoryForm(false);
                        if (category) setCategories((current) => [...current, category]);
                        loadCategories();
                    }}
                />
            )}

            {showImportForm && (
                <ExcelImportModal
                    courses={eligibleCourses}
                    defaultCourseId={selectedCourseId}
                    onClose={() => setShowImportForm(false)}
                    onImported={() => {
                        setShowImportForm(false);
                        refreshAllCurrentData(1);
                    }}
                />
            )}

            {showBulkAssign && (
                <BulkAssignCloModal
                    selectedIds={selectedIds}
                    selectedQuestions={questions.filter((q) => selectedIds.includes(q.id))}
                    onClose={() => setShowBulkAssign(false)}
                    onAssigned={() => {
                        setShowBulkAssign(false);
                        setSelectedIds([]);
                        refreshAllCurrentData(pagination.page);
                    }}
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
                                    "{(() => {
                                        const text = String(deleteTargetQuestion.plainText || deleteTargetQuestion.content || '').replace(/<[^>]+>/g, '').trim();
                                        if (!text) return 'này';
                                        return text.length > 85 ? `${text.slice(0, 85)}...` : text;
                                    })()}"
                                </strong>{' '}
                                khỏi ngân hàng câu hỏi?
                            </p>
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
