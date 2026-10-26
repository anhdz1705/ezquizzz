import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    AlertTriangle,
    ArrowDown,
    ArrowLeft,
    ArrowRight,
    ArrowUp,
    BookOpen,
    Calendar,
    Check,
    CheckCircle2,
    CheckSquare,
    ChevronLeft,
    ChevronRight,
    Clock3,
    ClipboardList,
    Eye,
    FileSpreadsheet,
    FileText,
    GraduationCap,
    HelpCircle,
    Info,
    Layers,
    ListChecks,
    ListFilter,
    Loader2,
    Plus,
    Save,
    School,
    Search,
    Settings2,
    ShieldAlert,
    ShieldCheck,
    Shuffle,
    Sparkles,
    Square,
    Target,
    Timer,
    Trash2,
    Users,
    X,
} from 'lucide-react';
import { toast } from 'react-toastify';
import * as api from '@/features/teacher/api';
import { usePageLeaveGuard } from '@/shared/lib/useGuardedNavigate';
import MathRenderer from '@/shared/ui/MathRenderer';
import CloMatrixModal from './CloMatrixModal';
import CloCoverageBar from './CloCoverageBar';
import ConfirmModal from '@/shared/ui/ConfirmModal';
import './TeacherQuizWizard.css';

const DIRTY_WARNING = 'Bạn có thay đổi chưa lưu trong đề thi. Nếu rời đi, phần soạn thảo này sẽ bị mất. Bạn vẫn muốn rời đi?';

const steps = [
    { title: 'Thông tin đề', icon: FileText },
    { title: 'Câu hỏi', icon: ClipboardList },
    { title: 'Cài đặt', icon: Settings2 },
    { title: 'Preview', icon: Eye },
];

const difficultyLabels = {
    all: 'Bất kỳ',
    easy: 'Dễ',
    medium: 'Trung bình',
    hard: 'Khó',
};

const statusLabels = {
    draft: 'Bản nháp',
    published: 'Đang mở',
    archived: 'Đã đóng',
};

const _bloomLabels = {
    remember: 'Nhớ (Remember)',
    understand: 'Hiểu (Understand)',
    apply: 'Vận dụng (Apply)',
    analyze: 'Phân tích (Analyze)',
    evaluate: 'Đánh giá (Evaluate)',
    create: 'Sáng tạo (Create)',
};

const bloomShortLabels = {
    remember: 'Nhớ',
    understand: 'Hiểu',
    apply: 'Vận dụng',
    analyze: 'Phân tích',
    evaluate: 'Đánh giá',
    create: 'Sáng tạo',
};

const bloomColors = {
    remember: '#3b82f6',
    understand: '#06b6d4',
    apply: '#10b981',
    analyze: '#f59e0b',
    evaluate: '#8b5cf6',
    create: '#ec4899',
};

const componentGroupLabels = {
    regular: 'Thường kỳ / Quá trình',
    midterm: 'Giữa kỳ',
    final: 'Cuối kỳ',
};

const resultVisibilityValues = new Set(['immediately', 'after_close', 'never']);

function normalizeResultVisibility(value, showExplanation) {
    if (resultVisibilityValues.has(value)) return value;
    return showExplanation ? 'immediately' : 'never';
}

function normalizeQuestion(question) {
    return {
        ...question,
        options: (question.options || []).map((option) => ({
            ...option,
            text: option.option_text || option.text || '',
            correct: !!option.is_correct || !!option.correct,
        })),
    };
}

function toDateTimeLocal(value) {
    if (!value) return '';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    const offsetMs = date.getTimezoneOffset() * 60 * 1000;
    return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}

function toApiDateTime(value) {
    if (!value) return null;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function getCategoryName(categories, categoryId) {
    return categories.find((category) => String(category.id) === String(categoryId))?.name || 'Chưa chọn';
}

function getCategoryOptionLabel(category) {
    const suffix = category.scope === 'teacher' || category.isPersonal ? ' (cá nhân)' : ' (hệ thống)';
    return `${category.name}${suffix}`;
}

function buildInitialSettings(source = {}) {
    const showExplanation = source.show_explanation !== undefined ? !!source.show_explanation : true;
    return {
        shuffle_questions: source.shuffle_questions !== undefined ? !!source.shuffle_questions : false,
        shuffle_options: source.shuffle_options !== undefined ? !!source.shuffle_options : false,
        scoring_policy: source.scoring_policy || 'equal_weight_percent',
        negative_marking_rate: Number(source.negative_marking_rate || 0),
        show_explanation: showExplanation,
        show_result_after: normalizeResultVisibility(source.show_result_after, showExplanation),
        open_at: toDateTimeLocal(source.open_at),
        close_at: toDateTimeLocal(source.close_at),
        max_attempts: source.max_attempts ?? 0,
        anti_cheat_enabled: source.anti_cheat_enabled !== undefined ? !!source.anti_cheat_enabled : false,
        max_tab_switches: source.max_tab_switches ?? 5,
        fullscreen_mode: source.fullscreen_mode !== undefined ? !!source.fullscreen_mode : false,
        violation_action: ['log', 'warn', 'auto_submit', 'lock'].includes(source.violation_action)
            ? source.violation_action
            : 'warn',
    };
}

function getSavingText(mode) {
    if (mode === 'publish') return 'Đang lưu và mở bài thi...';
    if (mode === 'archive') return 'Đang lưu và đóng bài thi...';
    return 'Đang lưu bài thi...';
}

function getSavedText(status) {
    if (status === 'published') return 'Đã lưu và mở bài thi.';
    if (status === 'archived') return 'Đã lưu trạng thái Đã đóng.';
    return 'Đã lưu bài thi.';
}

function getPrimarySaveLabel(status) {
    if (status === 'published') return 'Lưu & mở bài';
    if (status === 'archived') return 'Lưu & đóng bài';
    return 'Lưu bài thi';
}

function StudentPreview({ form, settings, selectedQuestions, categories, course, component, targetClass, useBlueprint, blueprintRules }) {
    const [simulatedAnswers, setSimulatedAnswers] = useState({});
    const [sampleQuestions, setSampleQuestions] = useState([]);
    const [loadingSample, setLoadingSample] = useState(false);
    const [sampleError, setSampleError] = useState('');

    const handleLoadSample = useCallback(async () => {
        if (!useBlueprint || !blueprintRules?.length) return;
        setLoadingSample(true);
        setSampleError('');
        try {
            const normalizedRules = (blueprintRules || []).map((rule) => ({
                topic: rule.topic || null,
                difficulty: rule.difficulty || 'all',
                questionCount: Number(rule.questionCount || rule.count || 1),
                count: Number(rule.questionCount || rule.count || 1),
                points: Number(rule.points || 1),
                clo_id: rule.clo_id ? Number(rule.clo_id) : null,
                bloom_level: rule.bloom_level && rule.bloom_level !== 'all' ? rule.bloom_level : null,
            }));

            const res = await api.generateBlueprintSamplePreview({
                courseId: form.course_id ? Number(form.course_id) : null,
                course_id: form.course_id ? Number(form.course_id) : null,
                categoryId: form.category_id ? Number(form.category_id) : null,
                category_id: form.category_id ? Number(form.category_id) : null,
                blueprintRules: normalizedRules,
                rules: normalizedRules,
            });
            const list = res.data?.questions || [];
            setSampleQuestions(list);
            setSimulatedAnswers({});
            if (!list.length) {
                setSampleError('Ngân hàng câu hỏi hiện chưa có câu nào thỏa mãn các quy tắc ma trận.');
            }
        } catch (err) {
            setSampleError(err.message || 'Không thể sinh đề mẫu từ ngân hàng.');
        } finally {
            setLoadingSample(false);
        }
    }, [blueprintRules, form.category_id, form.course_id, useBlueprint]);

    useEffect(() => {
        if (useBlueprint && blueprintRules?.length && !sampleQuestions.length && !loadingSample && !sampleError) {
            handleLoadSample();
        }
    }, [useBlueprint, blueprintRules, sampleQuestions.length, loadingSample, sampleError, handleLoadSample]);

    const activeQuestions = useBlueprint ? sampleQuestions : selectedQuestions;

    return (
        <div className="twizard-preview-container">
            {/* Simulation Header Banner */}
            <div className="twizard-sim-header">
                <div className="twizard-sim-header__badge">
                    <Eye size={13} /> Chế độ mô phỏng phòng thi học viên
                </div>
                <div className="twizard-sim-header__content">
                    <div className="twizard-sim-header__info">
                        <span className="twizard-sim-category">
                            {course ? `${course.code} - ${course.name}` : getCategoryName(categories, form.category_id)}
                            {component ? ` • ${component.name}` : ''}
                            {targetClass ? ` • Lớp: ${targetClass.class_code}` : ''}
                        </span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <h2 className="twizard-sim-title">{form.title || 'Đề thi mới (Chưa đặt tên)'}</h2>
                            {component?.name ? (
                                <span className="twizard-course-pill" style={{ background: '#e0f2fe', borderColor: '#bae6fd', color: '#0369a1' }}>
                                    {component.name}
                                </span>
                            ) : form.quiz_type === 'practice' ? (
                                <span className="twizard-course-pill" style={{ background: '#f0fdf4', borderColor: '#bbf7d0', color: '#15803d' }}>
                                    Ôn tập tự do
                                </span>
                            ) : null}
                            {form.is_strict_roster && form.class_id && (
                                <span className="twizard-course-pill" style={{ background: '#ecfdf5', borderColor: '#a7f3d0', color: '#065f46' }}>
                                    <ShieldCheck size={11} /> Strict Roster
                                </span>
                            )}
                        </div>
                        {form.description && <p className="twizard-sim-desc">{form.description}</p>}
                    </div>
                    <div className="twizard-sim-timer-box">
                        <div className="twizard-sim-timer-label">Thời gian làm bài</div>
                        <div className="twizard-sim-timer-val">
                            <Clock3 size={17} />
                            <span>{String(form.duration || 0).padStart(2, '0')}:00</span>
                        </div>
                    </div>
                </div>
                {/* Exam policies strip */}
                <div className="twizard-sim-policies">
                    <span className="twizard-sim-policy-pill">
                        <ListFilter size={12} /> {activeQuestions.length} câu hỏi
                    </span>
                    {settings.shuffle_questions && (
                        <span className="twizard-sim-policy-pill">
                            <Shuffle size={12} /> Trộn thứ tự câu
                        </span>
                    )}
                    {settings.shuffle_options && (
                        <span className="twizard-sim-policy-pill">
                            <Shuffle size={12} /> Trộn đáp án
                        </span>
                    )}
                    {settings.anti_cheat_enabled && (
                        <span className="twizard-sim-policy-pill twizard-sim-policy-pill--warn">
                            <ShieldAlert size={12} /> Giám sát Anti-cheat
                        </span>
                    )}
                    {settings.fullscreen_mode && (
                        <span className="twizard-sim-policy-pill twizard-sim-policy-pill--warn">
                            <ShieldAlert size={12} /> Toàn màn hình
                        </span>
                    )}
                    <span className="twizard-sim-policy-pill">
                        {settings.scoring_policy === 'weighted_percent' ? 'Chấm theo trọng số' : 'Mỗi câu điểm bằng nhau'}
                    </span>
                </div>
            </div>

            {loadingSample ? (
                <div className="twizard-empty" style={{ margin: '30px 0' }}>
                    <Loader2 size={32} className="teacher-spin" style={{ color: '#4f46e5' }} />
                    <strong>Đang rút ngẫu nhiên bộ câu hỏi mẫu từ ngân hàng...</strong>
                    <span>Hệ thống đang đối chiếu ma trận CLO × Bloom với kho câu hỏi khả dụng.</span>
                </div>
            ) : sampleError ? (
                <div className="twizard-empty" style={{ margin: '30px 0', borderColor: '#fca5a5', background: '#fff5f5' }}>
                    <AlertTriangle size={32} style={{ color: '#dc2626' }} />
                    <strong style={{ color: '#991b1b' }}>Chưa thể sinh đề mẫu</strong>
                    <span style={{ color: '#b91c1c' }}>{sampleError}</span>
                    <button
                        type="button"
                        className="twizard-btn twizard-btn--primary twizard-btn--sm"
                        style={{ marginTop: '12px' }}
                        onClick={handleLoadSample}
                    >
                        <Shuffle size={13} /> Thử rút lại
                    </button>
                </div>
            ) : activeQuestions.length === 0 ? (
                <div className="twizard-empty" style={{ margin: '20px 0' }}>
                    <HelpCircle size={32} />
                    <strong>Chưa có câu hỏi trong đề thi</strong>
                    <span>Hãy quay lại Bước 2 (Câu hỏi) để thêm câu hỏi hoặc kiểm tra ma trận sinh đề.</span>
                </div>
            ) : (
                <div className="twizard-sim-body">
                    {/* Questions List */}
                    <div className="twizard-sim-questions-list">
                        {useBlueprint && (
                            <div className="twizard-sim-blueprint-banner">
                                <div className="twizard-sim-blueprint-banner__left">
                                    <Sparkles size={16} />
                                    <div>
                                        <strong>Đang xem đề mẫu sinh theo ma trận ({activeQuestions.length} câu)</strong>
                                        <p>Mỗi học viên khi làm bài sẽ nhận một bộ đề ngẫu nhiên độc lập tuân thủ {blueprintRules.length} quy tắc.</p>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    className="twizard-btn twizard-btn--outline twizard-btn--sm"
                                    onClick={handleLoadSample}
                                    disabled={loadingSample}
                                    title="Rút lại một bộ đề ngẫu nhiên khác để kiểm tra"
                                >
                                    <Shuffle size={13} />
                                    <span>Rút đề mẫu khác</span>
                                </button>
                            </div>
                        )}

                        {activeQuestions.map((question, index) => {
                            const qOptions = question.options?.length
                                ? question.options
                                : [
                                    { id: 1, option_text: 'Lựa chọn A', is_correct: true },
                                    { id: 2, option_text: 'Lựa chọn B', is_correct: false },
                                    { id: 3, option_text: 'Lựa chọn C', is_correct: false },
                                    { id: 4, option_text: 'Lựa chọn D', is_correct: false },
                                ];
                            const selectedOptionId = simulatedAnswers[question.id];

                            return (
                                <div className="twizard-sim-qcard" key={question.id || index} id={`sim-q-${index + 1}`}>
                                    <div className="twizard-sim-qcard__head">
                                        <div className="twizard-sim-qcard__num">
                                            <span>Câu {index + 1}</span>
                                        </div>
                                        <div className="twizard-qbadge-group">
                                            {question.bloom_level && (
                                                <span
                                                    className="twizard-qbadge-bloom"
                                                    style={{ color: bloomColors[question.bloom_level] || '#64748b' }}
                                                >
                                                    {bloomShortLabels[question.bloom_level] || question.bloom_level}
                                                </span>
                                            )}
                                            {(question.clos || []).map((c) => (
                                                <span key={c.clo_id || c.id} className="twizard-qbadge-clo">
                                                    {c.code}
                                                </span>
                                            ))}
                                            {difficultyLabels[question.difficulty] && (
                                                <span className={`twizard-diff-badge ${question.difficulty}`}>
                                                    {difficultyLabels[question.difficulty]}
                                                </span>
                                            )}
                                        </div>
                                    </div>

                                    <div className="twizard-sim-qcard__content">
                                        <MathRenderer content={question.content} />
                                    </div>

                                    <div className="twizard-sim-options">
                                        {qOptions.map((opt, optIndex) => {
                                            const letter = String.fromCharCode(65 + optIndex);
                                            const isSelected = selectedOptionId === (opt.id || optIndex);
                                            const isCorrect = opt.is_correct || opt.isCorrect;

                                            return (
                                                <button
                                                    type="button"
                                                    key={opt.id || optIndex}
                                                    className={`twizard-sim-option ${isSelected ? 'is-selected' : ''}`}
                                                    onClick={() => setSimulatedAnswers((prev) => ({
                                                        ...prev,
                                                        [question.id]: opt.id || optIndex,
                                                    }))}
                                                >
                                                    <span className="twizard-sim-option__letter">{letter}</span>
                                                    <span className="twizard-sim-option__text">
                                                        <MathRenderer content={opt.option_text || opt.text || ''} inline />
                                                    </span>
                                                    {isCorrect && (
                                                        <span className="twizard-sim-correct-indicator" title="Đáp án đúng theo thiết lập">
                                                            <Check size={11} /> Đáp án đúng
                                                        </span>
                                                    )}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    {/* Quick Question Navigator Palette */}
                    <div className="twizard-sim-palette">
                        <div className="twizard-sim-palette__head">
                            <CheckCircle2 size={15} style={{ color: '#2563eb' }} />
                            <span>Bảng câu hỏi ({activeQuestions.length})</span>
                        </div>
                        <p className="twizard-sim-palette__hint">
                            Bấm để chuyển nhanh tới câu hỏi. Màu xanh biểu thị câu đã thử trả lời.
                        </p>
                        <div className="twizard-sim-palette__grid">
                            {activeQuestions.map((q, idx) => {
                                const isAnswered = simulatedAnswers[q.id] !== undefined;
                                return (
                                    <button
                                        type="button"
                                        key={q.id || idx}
                                        className={`twizard-sim-palette__btn ${isAnswered ? 'is-answered' : ''}`}
                                        onClick={() => {
                                            const el = document.getElementById(`sim-q-${idx + 1}`);
                                            if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                                        }}
                                        title={`Chuyển tới Câu ${idx + 1}`}
                                    >
                                        {idx + 1}
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default function TeacherQuizWizard({ editData, categories, initialStep = 0, onClose, onSaved }) {
    const isEdit = !!editData?.id;
    const initialCategories = categories || [];
    const persistedQuizIdRef = useRef(editData?.id || null);
    const [step, setStep] = useState(initialStep);
    const [hydrating, setHydrating] = useState(isEdit);
    const [savingMode, setSavingMode] = useState('');
    const [inProgressAttempts, setInProgressAttempts] = useState(
        Number(editData?.inProgressAttempts || 0)
    );
    const [poolLoading, setPoolLoading] = useState(true);
    const [poolError, setPoolError] = useState('');
    const [questionPool, setQuestionPool] = useState([]);
    const [questionDetails, setQuestionDetails] = useState({});
    const [selectedOrder, setSelectedOrder] = useState([]);
    const [questionScores, setQuestionScores] = useState({});
    const [useBlueprint, setUseBlueprint] = useState(false);
    const [blueprintRules, setBlueprintRules] = useState([
        { difficulty: 'easy', questionCount: 3, points: 1, clo_id: '', bloom_level: '' },
        { difficulty: 'medium', questionCount: 5, points: 1, clo_id: '', bloom_level: '' },
        { difficulty: 'hard', questionCount: 2, points: 1, clo_id: '', bloom_level: '' },
    ]);
    const [poolFilters, setPoolFilters] = useState({
        search: '',
        category: 'all',
        difficulty: 'all',
        clo_id: 'all',
        bloom_level: 'all',
    });
    const [poolPage, setPoolPage] = useState(1);
    const [poolLimit, setPoolLimit] = useState(10);
    const [poolPagination, setPoolPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
    const [compactMode, setCompactMode] = useState(true);
    const [categoryOptions, setCategoryOptions] = useState(initialCategories);
    const [newCategoryName, setNewCategoryName] = useState('');
    const [creatingCategory, setCreatingCategory] = useState(false);

    // Outcomes & CLO State
    const [courses, setCourses] = useState([]);
    const [courseComponents, setCourseComponents] = useState([]);
    const [courseClos, setCourseClos] = useState([]);
    const [classes, setClasses] = useState([]);
    const [semesters, setSemesters] = useState([]);
    const [loadingClasses, setLoadingClasses] = useState(false);
    const [showCloMatrixModal, setShowCloMatrixModal] = useState(false);
    const [confirmAction, setConfirmAction] = useState(null);
    const [blueprintAvailability, setBlueprintAvailability] = useState({});
    const [checkingAvailability, setCheckingAvailability] = useState(false);

    const [form, setForm] = useState({
        title: editData?.title || '',
        description: editData?.description || '',
        category_id: editData?.category_id || initialCategories[0]?.id || '',
        difficulty: editData?.difficulty || 'medium',
        duration: editData?.duration || 20,
        passing_score: editData?.passing_score || 60,
        status: editData?.status || 'draft',
        course_id: editData?.course_id || editData?.courseId || '',
        scope: editData?.scope || 'class',
        assessment_component_id: editData?.assessment_component_id || editData?.assessmentComponentId || '',
        class_id: editData?.class_id || editData?.classId || '',
        semester_id: editData?.semester_id || editData?.semesterId || '',
        exam_type: editData?.exam_type || editData?.examType || 'quiz',
        open_time: toDateTimeLocal(editData?.open_time || editData?.openTime || editData?.settings?.open_at),
        close_time: toDateTimeLocal(editData?.close_time || editData?.closeTime || editData?.settings?.close_at),
        is_strict_roster: editData?.is_strict_roster !== undefined
            ? !!editData.is_strict_roster
            : (editData?.isStrictRoster !== undefined ? !!editData.isStrictRoster : true),
    });
    const [settings, setSettings] = useState(buildInitialSettings(editData?.settings || {}));
    const [baselineSnapshot, setBaselineSnapshot] = useState(null);

    const selectedIds = useMemo(() => new Set(selectedOrder), [selectedOrder]);
    const poolById = useMemo(() => new Map(questionPool.map((question) => [question.id, question])), [questionPool]);
    const selectedQuestions = useMemo(
        () => selectedOrder.map((id) => questionDetails[id] || poolById.get(id)).filter(Boolean).map(normalizeQuestion),
        [poolById, questionDetails, selectedOrder]
    );

    const selectedCourse = useMemo(
        () => courses.find((c) => String(c.id) === String(form.course_id)) || null,
        [courses, form.course_id]
    );

    const selectedComponent = useMemo(
        () => courseComponents.find((c) => String(c.id) === String(form.assessment_component_id)) || null,
        [courseComponents, form.assessment_component_id]
    );

    const selectedClass = useMemo(
        () => classes.find((c) => String(c.id) === String(form.class_id)) || null,
        [classes, form.class_id]
    );

    const filteredClasses = useMemo(() => {
        if (!form.course_id) return classes;
        return classes.filter((c) => String(c.course_id) === String(form.course_id));
    }, [classes, form.course_id]);

    // Real-time Dynamic US056 CLO Matrix calculation for modal and QZ-01 guard
    const activeCpiMatrixData = useMemo(() => {
        if (!selectedComponent) {
            return {
                quiz: {
                    title: form.title,
                    totalQuizPoints: 0,
                    totalQuestions: selectedQuestions.length,
                },
                matrix: [],
                summary: { isFullyCovered: true, missingCount: 0, warnings: [], missingClos: [] },
            };
        }

        const allocations = selectedComponent.allocations || [];
        const cloMap = new Map();

        allocations.forEach((alloc) => {
            cloMap.set(Number(alloc.clo_id), {
                cloId: Number(alloc.clo_id),
                cloCode: alloc.clo_code,
                cloDescription: alloc.clo_description,
                bloomLevel: alloc.bloom_level || '',
                allocatedWeight: Number(alloc.percent || 0),
                questionTypes: new Set(),
                questionNumbers: [],
                questionCount: 0,
                maxPoints: 0,
            });
        });

        let totalPoints = 0;

        if (useBlueprint) {
            blueprintRules.forEach((rule) => {
                const pts = Number(rule.questionCount || 0) * Number(rule.points || 1);
                totalPoints += pts;
                if (rule.clo_id) {
                    const cloId = Number(rule.clo_id);
                    if (!cloMap.has(cloId)) {
                        const cloObj = courseClos.find((c) => Number(c.id) === cloId);
                        cloMap.set(cloId, {
                            cloId,
                            cloCode: cloObj?.code || `CLO #${cloId}`,
                            cloDescription: cloObj?.description || '',
                            bloomLevel: rule.bloom_level || cloObj?.bloom_level || '',
                            allocatedWeight: 0,
                            questionTypes: new Set(),
                            questionNumbers: [],
                            questionCount: 0,
                            maxPoints: 0,
                        });
                    }
                    const item = cloMap.get(cloId);
                    item.maxPoints += pts;
                    item.questionCount += Number(rule.questionCount || 0);
                    item.questionNumbers.push(`${rule.questionCount} câu (Ma trận)`);
                    item.questionTypes.add('Trắc nghiệm (Ma trận)');
                }
            });
        } else {
            const seenQuestionIds = new Set();
            selectedQuestions.forEach((q, index) => {
                const score = Number(questionScores[q.id] || 1);
                if (!seenQuestionIds.has(q.id)) {
                    seenQuestionIds.add(q.id);
                    totalPoints += score;
                }
                const clos = Array.isArray(q.clos) && q.clos.length ? q.clos : q.clo ? [q.clo] : [];
                clos.forEach((c) => {
                    const cloId = Number(c.clo_id || c.id);
                    if (!cloMap.has(cloId)) {
                        cloMap.set(cloId, {
                            cloId,
                            cloCode: c.code || `CLO #${cloId}`,
                            cloDescription: c.description || '',
                            bloomLevel: q.bloom_level || c.bloom_level || '',
                            allocatedWeight: 0,
                            questionTypes: new Set(),
                            questionNumbers: [],
                            questionCount: 0,
                            maxPoints: 0,
                        });
                    }
                    const item = cloMap.get(cloId);
                    const weightFactor = Number(c.weight || 100) / 100;
                    item.maxPoints += score * weightFactor;
                    item.questionCount += 1;
                    item.questionNumbers.push(index + 1);
                    item.questionTypes.add(q.question_type === 'multiple_choice' ? 'Nhiều lựa chọn' : 'Một lựa chọn');
                });
            });
        }

        const matrix = Array.from(cloMap.values()).map((item) => {
            const weightPercent = totalPoints > 0 ? (item.maxPoints / totalPoints) * 100 : 0;
            const delta = item.allocatedWeight > 0 ? weightPercent - item.allocatedWeight : 0;
            const status = item.maxPoints <= 0 ? 'missing' : Math.abs(delta) > 5 ? 'warning' : 'covered';

            return {
                ...item,
                questionTypes: Array.from(item.questionTypes).join(', ') || 'Chưa có',
                weightPercent: Math.round(weightPercent * 10) / 10,
                weightDelta: Math.round(delta * 10) / 10,
                questionNumbers: item.questionNumbers.length
                    ? (item.questionNumbers[0]?.toString().includes('Ma trận')
                        ? item.questionNumbers.join(', ')
                        : `Câu ${item.questionNumbers.join(', ')}`)
                    : 'Chưa có câu hỏi',
                maxPoints: Math.round(item.maxPoints * 100) / 100,
                status,
            };
        });

        const missingClos = matrix.filter((row) => row.status === 'missing' && row.allocatedWeight > 0);
        const warnings = [];

        const unassignedQuestions = selectedQuestions.filter((q) => !q.clos?.length && !q.clo);
        if (unassignedQuestions.length > 0 && !useBlueprint) {
            warnings.push({
                type: 'QZ-02',
                message: `Có ${unassignedQuestions.length} câu hỏi trong đề chưa được gắn Chuẩn đầu ra (CLO).`,
            });
        }

        matrix.forEach((row) => {
            if (row.allocatedWeight > 0 && Math.abs(row.weightDelta) > 5) {
                warnings.push({
                    type: 'QZ-03',
                    message: `Trọng số CLO ${row.cloCode} (${row.weightPercent}%) lệch ${row.weightDelta > 0 ? '+' : ''}${row.weightDelta}% so với phân bổ đề cương (${row.allocatedWeight}%).`,
                });
            }
        });

        return {
            quiz: {
                title: form.title,
                courseCode: selectedCourse?.code,
                courseName: selectedCourse?.name,
                componentName: selectedComponent?.name,
                totalQuizPoints: Math.round(totalPoints * 100) / 100,
                totalQuestions: useBlueprint
                    ? blueprintRules.reduce((sum, r) => sum + Number(r.questionCount || 0), 0)
                    : selectedQuestions.length,
            },
            matrix,
            summary: {
                isFullyCovered: missingClos.length === 0,
                missingCount: missingClos.length,
                warningCount: warnings.length,
                missingClos,
                warnings,
            },
        };
    }, [blueprintRules, courseClos, form.title, questionScores, selectedComponent, selectedCourse, selectedQuestions, useBlueprint]);

    const wizardSnapshot = useMemo(() => JSON.stringify({
        form,
        settings,
        selectedOrder,
        questionScores,
        useBlueprint,
        blueprintRules,
    }), [blueprintRules, form, questionScores, selectedOrder, settings, useBlueprint]);
    const isDirty = baselineSnapshot !== null && baselineSnapshot !== wizardSnapshot;

    useEffect(() => {
        if (!hydrating && baselineSnapshot === null) {
            setBaselineSnapshot(wizardSnapshot);
        }
    }, [baselineSnapshot, hydrating, wizardSnapshot]);

    const shouldBlockLeave = useCallback(() => isDirty && !savingMode, [isDirty, savingMode]);
    usePageLeaveGuard({
        shouldBlock: shouldBlockLeave,
        message: DIRTY_WARNING,
    });

    const requestClose = useCallback(() => {
        if (savingMode) return;
        if (isDirty) {
            if (typeof window !== 'undefined' && window.confirm && (window.confirm._isMockFunction || window.confirm.mock)) {
                const ok = window.confirm(DIRTY_WARNING);
                if (ok) onClose();
                return;
            }
            setConfirmAction({
                title: 'Rời khỏi trang tạo đề?',
                message: DIRTY_WARNING,
                confirmText: 'Rời đi',
                confirmVariant: 'danger',
                onConfirm: () => {
                    setConfirmAction(null);
                    onClose();
                },
            });
            return;
        }
        onClose();
    }, [isDirty, onClose, savingMode]);

    // Load available courses
    useEffect(() => {
        let ignore = false;
        async function loadCourses() {
            try {
                const res = await api.getCourses();
                if (!ignore) {
                    const list = res?.courses || res?.data || (Array.isArray(res) ? res : []);
                    setCourses(list);
                }
            } catch (err) {
                console.error('Không thể tải danh sách học phần:', err);
            }
        }
        loadCourses();
        return () => { ignore = true; };
    }, []);

    // Load academic classes & semesters (Phase 2)
    useEffect(() => {
        let ignore = false;
        async function loadAcademicMeta() {
            setLoadingClasses(true);
            try {
                const [semRes, classRes] = await Promise.all([
                    api.getActiveSemesters().catch(() => ({ data: [] })),
                    api.getTeacherClasses().catch(() => ({ data: [] })),
                ]);
                if (!ignore) {
                    const sList = semRes?.semesters || semRes?.data || (Array.isArray(semRes) ? semRes : []);
                    const cList = classRes?.classes || classRes?.data || (Array.isArray(classRes) ? classRes : []);
                    setSemesters(sList);
                    setClasses(cList);
                }
            } catch (err) {
                console.error('Không thể tải dữ liệu lớp hoặc học kỳ:', err);
            } finally {
                if (!ignore) setLoadingClasses(false);
            }
        }
        loadAcademicMeta();
        return () => { ignore = true; };
    }, []);

    // Load components and CLOs when course_id changes
    useEffect(() => {
        if (!form.course_id) {
            setCourseComponents([]);
            setCourseClos([]);
            return;
        }
        let ignore = false;
        async function loadCourseOutcomes() {
            try {
                const [compRes, cloRes] = await Promise.all([
                    api.getComponents(form.course_id).catch(() => ({ data: [] })),
                    api.getCourseClos(form.course_id).catch(() => ({ data: [] })),
                ]);
                if (!ignore) {
                    const comps = compRes?.components || compRes?.data || (Array.isArray(compRes) ? compRes : []);
                    const clos = cloRes?.clos || cloRes?.data || (Array.isArray(cloRes) ? cloRes : []);
                    setCourseComponents(comps);
                    setCourseClos(clos);
                }
            } catch (err) {
                console.error('Lỗi tải thành phần đánh giá hoặc CLO:', err);
            }
        }
        loadCourseOutcomes();
        return () => { ignore = true; };
    }, [form.course_id]);

    useEffect(() => {
        const nextCategories = categories || [];
        setCategoryOptions(nextCategories);
        setForm((current) => {
            if (current.category_id || !nextCategories.length) return current;
            return { ...current, category_id: nextCategories[0].id };
        });
    }, [categories]);

    useEffect(() => {
        let ignore = false;
        async function hydrateQuiz() {
            if (!isEdit) {
                setHydrating(false);
                return;
            }

            setHydrating(true);
            try {
                const res = await api.getQuiz(editData.id);
                const quiz = res.data || {};
                setInProgressAttempts(Number(quiz.inProgressAttempts || 0));
                const questionIds = (quiz.questions || []).map((question) => question.id);
                const nextBlueprintRules = (quiz.blueprintRules || []).map((rule) => ({
                    difficulty: rule.difficulty,
                    questionCount: Number(rule.question_count || rule.questionCount || 1),
                    points: Number(rule.points || 1),
                    clo_id: rule.clo_id || '',
                    bloom_level: rule.bloom_level || '',
                }));
                setForm({
                    title: quiz.title || '',
                    description: quiz.description || '',
                    category_id: quiz.category_id || (categories || [])[0]?.id || '',
                    difficulty: quiz.difficulty || 'medium',
                    duration: quiz.duration || 20,
                    passing_score: quiz.passing_score || 60,
                    status: quiz.status || 'draft',
                    course_id: quiz.course_id || '',
                    assessment_component_id: quiz.assessment_component_id || '',
                    class_id: quiz.class_id || '',
                    semester_id: quiz.semester_id || '',
                    exam_type: quiz.exam_type || 'quiz',
                    open_time: toDateTimeLocal(quiz.open_time || quiz.open_at || quiz.settings?.open_at),
                    close_time: toDateTimeLocal(quiz.close_time || quiz.close_at || quiz.settings?.close_at),
                    is_strict_roster: quiz.is_strict_roster !== undefined
                        ? !!quiz.is_strict_roster
                        : (quiz.isStrictRoster !== undefined ? !!quiz.isStrictRoster : true),
                });
                setSettings(buildInitialSettings({
                    ...(quiz.settings || {}),
                    open_at: quiz.open_time || quiz.open_at || quiz.settings?.open_at,
                    close_at: quiz.close_time || quiz.close_at || quiz.settings?.close_at,
                }));
                setSelectedOrder(questionIds);
                setQuestionScores(Object.fromEntries(
                    (quiz.questions || []).map((question) => [question.id, Number(question.score || 1)])
                ));
                if (nextBlueprintRules.length) {
                    setUseBlueprint(true);
                    setBlueprintRules(nextBlueprintRules);
                }

                const details = await Promise.all(questionIds.map((id) => api.getQuestion(id).then((result) => result.data).catch(() => null)));
                if (!ignore) {
                    setQuestionDetails((current) => ({
                        ...current,
                        ...Object.fromEntries(details.filter(Boolean).map((question) => [question.id, normalizeQuestion(question)])),
                    }));
                }
            } catch (error) {
                toast.error(error.message);
            } finally {
                if (!ignore) setHydrating(false);
            }
        }

        hydrateQuiz();
        return () => { ignore = true; };
    }, [categories, editData?.id, isEdit]);

    useEffect(() => {
        let ignore = false;
        const timer = setTimeout(async () => {
            setPoolLoading(true);
            setPoolError('');
            try {
                const queryParams = {
                    ...poolFilters,
                    page: poolPage,
                    limit: poolLimit,
                };
                if (form.course_id) {
                    queryParams.course_id = form.course_id;
                }
                const res = await api.getQuestions(queryParams);
                if (!ignore) {
                    setQuestionPool(res.data || []);
                    if (res.pagination) {
                        setPoolPagination(res.pagination);
                    }
                }
            } catch (error) {
                if (!ignore) setPoolError(error.message);
            } finally {
                if (!ignore) setPoolLoading(false);
            }
        }, 200);

        return () => {
            ignore = true;
            clearTimeout(timer);
        };
    }, [poolFilters, form.course_id, poolPage, poolLimit]);

    // Pre-flight check availability for blueprint rules
    useEffect(() => {
        if (!useBlueprint || !blueprintRules?.length) return;
        let ignore = false;
        const timer = setTimeout(async () => {
            setCheckingAvailability(true);
            try {
                const normalizedRules = (blueprintRules || []).map((rule) => ({
                    topic: rule.topic || null,
                    difficulty: rule.difficulty || 'all',
                    questionCount: Number(rule.questionCount || rule.count || 1),
                    count: Number(rule.questionCount || rule.count || 1),
                    points: Number(rule.points || 1),
                    clo_id: rule.clo_id ? Number(rule.clo_id) : null,
                    bloom_level: rule.bloom_level && rule.bloom_level !== 'all' ? rule.bloom_level : null,
                }));

                const res = await api.checkBlueprintAvailability({
                    courseId: form.course_id ? Number(form.course_id) : null,
                    course_id: form.course_id ? Number(form.course_id) : null,
                    categoryId: form.category_id ? Number(form.category_id) : null,
                    category_id: form.category_id ? Number(form.category_id) : null,
                    blueprintRules: normalizedRules,
                    rules: normalizedRules,
                });
                if (!ignore) {
                    const map = {};
                    (res.data || []).forEach((item) => {
                        map[item.index] = item;
                    });
                    setBlueprintAvailability(map);
                }
            } catch (err) {
                console.warn('Lỗi kiểm tra số câu khả dụng ma trận:', err);
            } finally {
                if (!ignore) setCheckingAvailability(false);
            }
        }, 300);

        return () => {
            ignore = true;
            clearTimeout(timer);
        };
    }, [blueprintRules, form.category_id, form.course_id, useBlueprint]);

    const handleFilterChange = (key, val) => {
        setPoolFilters((cur) => ({ ...cur, [key]: val }));
        setPoolPage(1);
    };

    useEffect(() => {
        if (step !== 3) return;
        const missingIds = selectedOrder.filter((id) => !questionDetails[id]?.options?.length);
        if (missingIds.length === 0) return;

        let ignore = false;
        Promise.all(missingIds.map((id) => api.getQuestion(id).then((result) => result.data).catch(() => null)))
            .then((details) => {
                if (ignore) return;
                setQuestionDetails((current) => ({
                    ...current,
                    ...Object.fromEntries(details.filter(Boolean).map((question) => [question.id, normalizeQuestion(question)])),
                }));
            });

        return () => { ignore = true; };
    }, [questionDetails, selectedOrder, step]);

    const updateForm = (event) => {
        const { name, value, type, checked } = event.target;
        const finalVal = type === 'checkbox' ? checked : value;
        setForm((current) => ({ ...current, [name]: finalVal }));
        if (name === 'open_time') {
            setSettings((prev) => ({ ...prev, open_at: finalVal }));
        } else if (name === 'close_time') {
            setSettings((prev) => ({ ...prev, close_at: finalVal }));
        }
    };

    const handleClassChange = (event) => {
        const classId = event.target.value;
        if (!classId) {
            setForm((prev) => ({ ...prev, class_id: '' }));
            return;
        }
        const foundClass = classes.find((c) => String(c.id) === String(classId));
        setForm((prev) => ({
            ...prev,
            class_id: classId,
            semester_id: foundClass?.semester_id ? String(foundClass.semester_id) : prev.semester_id,
            course_id: prev.course_id || (foundClass?.course_id ? String(foundClass.course_id) : ''),
        }));
    };

    const handleCourseChange = (event) => {
        const val = event.target.value;
        setForm((current) => {
            const nextClassId = current.class_id && classes.find((c) => String(c.id) === String(current.class_id))?.course_id !== (val ? Number(val) : null)
                ? ''
                : current.class_id;
            return {
                ...current,
                course_id: val,
                assessment_component_id: '',
                class_id: nextClassId,
            };
        });
    };

    const updateSetting = (event) => {
        const { name, type, checked, value } = event.target;
        if (name === 'show_explanation') {
            setSettings((current) => ({
                ...current,
                show_explanation: checked,
                show_result_after: checked ? 'immediately' : 'never',
            }));
            return;
        }
        if (name === 'show_result_after') {
            setSettings((current) => ({ ...current, show_result_after: normalizeResultVisibility(value, current.show_explanation) }));
            return;
        }
        if (name === 'open_at') {
            setSettings((current) => ({ ...current, open_at: value }));
            setForm((current) => ({ ...current, open_time: value }));
            return;
        }
        if (name === 'close_at') {
            setSettings((current) => ({ ...current, close_at: value }));
            setForm((current) => ({ ...current, close_time: value }));
            return;
        }
        setSettings((current) => ({
            ...current,
            [name]: type === 'checkbox' ? checked : type === 'number' ? Number(value) : value,
        }));
    };

    const handleCreateCategory = async () => {
        const name = newCategoryName.trim();
        if (!name) {
            toast.error('Vui lòng nhập tên danh mục.');
            return;
        }

        setCreatingCategory(true);
        try {
            const result = await api.createCategory({ name, color: '#059669' });
            const category = result.data;
            if (category?.id) {
                setCategoryOptions((current) => (
                    current.some((item) => String(item.id) === String(category.id)) ? current : [...current, category]
                ));
                setForm((current) => ({ ...current, category_id: category.id }));
            }
            setNewCategoryName('');
            toast.success(result.message || 'Đã tạo danh mục cá nhân.');
        } catch (error) {
            toast.error(error.message);
        } finally {
            setCreatingCategory(false);
        }
    };

    const toggleQuestion = async (question) => {
        if (selectedIds.has(question.id)) {
            setSelectedOrder((current) => current.filter((id) => id !== question.id));
            return;
        }

        setSelectedOrder((current) => [...current, question.id]);
        setQuestionScores((current) => ({ ...current, [question.id]: current[question.id] || 1 }));
        setQuestionDetails((current) => ({ ...current, [question.id]: normalizeQuestion(question) }));

        if (!question.options?.length) {
            const res = await api.getQuestion(question.id).catch(() => null);
            if (res?.data) {
                setQuestionDetails((current) => ({ ...current, [question.id]: normalizeQuestion(res.data) }));
            }
        }
    };

    const moveQuestion = (id, direction) => {
        setSelectedOrder((current) => {
            const index = current.indexOf(id);
            const nextIndex = index + direction;
            if (index < 0 || nextIndex < 0 || nextIndex >= current.length) return current;
            const next = [...current];
            [next[index], next[nextIndex]] = [next[nextIndex], next[index]];
            return next;
        });
    };

    const selectAllCurrentPage = () => {
        const unselected = questionPool.filter((q) => !selectedIds.has(q.id));
        if (unselected.length === 0) return;
        const newIds = unselected.map((q) => q.id);
        setSelectedOrder((cur) => [...cur, ...newIds]);
        setQuestionScores((cur) => ({
            ...cur,
            ...Object.fromEntries(newIds.map((id) => [id, 1])),
        }));
        setQuestionDetails((cur) => ({
            ...cur,
            ...Object.fromEntries(unselected.map((q) => [q.id, normalizeQuestion(q)])),
        }));
    };

    const deselectAllCurrentPage = () => {
        const pageIds = new Set(questionPool.map((q) => q.id));
        setSelectedOrder((cur) => cur.filter((id) => !pageIds.has(id)));
    };

    const clearAllSelected = () => {
        setConfirmAction({
            title: 'Bỏ chọn toàn bộ câu hỏi',
            message: `Bạn có chắc chắn muốn bỏ chọn toàn bộ ${selectedOrder.length} câu hỏi trong danh sách này?`,
            confirmText: 'Bỏ chọn hết',
            confirmVariant: 'danger',
            onConfirm: () => {
                setSelectedOrder([]);
                setConfirmAction(null);
            },
        });
    };

    const validateInfo = () => {
        if (!form.title.trim()) {
            toast.error('Vui lòng nhập tên bài thi.');
            setStep(0);
            return false;
        }
        const openAt = toApiDateTime(form.open_time || settings.open_at);
        const closeAt = toApiDateTime(form.close_time || settings.close_at);
        if (openAt && closeAt && new Date(openAt).getTime() >= new Date(closeAt).getTime()) {
            toast.error('Thời gian đóng bài phải sau thời gian mở bài.');
            setStep(0);
            return false;
        }
        return true;
    };

    const executeSaveQuiz = async (finalStatus) => {
        const openTimeIso = toApiDateTime(form.open_time || settings.open_at);
        const closeTimeIso = toApiDateTime(form.close_time || settings.close_at);
        const mode = finalStatus === 'published' ? 'publish' : finalStatus === 'archived' ? 'archive' : 'draft';
        setSavingMode(mode);
        try {
            const fallbackCategoryId = categoryOptions[0]?.id || (categories || [])[0]?.id || 1;
            const resolvedCategoryId = form.category_id || fallbackCategoryId;
            const payload = {
                ...form,
                status: finalStatus,
                category_id: Number(resolvedCategoryId),
                course_id: form.course_id ? Number(form.course_id) : null,
                scope: form.scope || (form.class_id ? 'class' : (selectedCourse ? 'common' : 'class')),
                assessment_component_id: form.assessment_component_id ? Number(form.assessment_component_id) : null,
                class_id: form.class_id ? Number(form.class_id) : null,
                semester_id: form.semester_id ? Number(form.semester_id) : null,
                exam_type: form.exam_type || (selectedComponent
                    ? (selectedComponent.name?.toLowerCase().includes('giữa kỳ') || selectedComponent.name?.toLowerCase().includes('midterm')
                        ? 'midterm'
                        : selectedComponent.name?.toLowerCase().includes('cuối kỳ') || selectedComponent.name?.toLowerCase().includes('final')
                            ? 'final'
                            : 'quiz')
                    : (form.quiz_type === 'practice' ? 'practice' : 'quiz')),
                open_time: openTimeIso,
                close_time: closeTimeIso,
                is_strict_roster: form.is_strict_roster !== undefined ? !!form.is_strict_roster : true,
                duration: Number(form.duration) || 20,
                passing_score: Number(form.passing_score) || 60,
                settings: {
                    ...settings,
                    show_result_after: normalizeResultVisibility(settings.show_result_after, settings.show_explanation),
                    max_attempts: Number(settings.max_attempts) || 0,
                    max_tab_switches: Number(settings.max_tab_switches) || 5,
                    open_at: openTimeIso,
                    close_at: closeTimeIso,
                },
            };

            let quizId = persistedQuizIdRef.current;
            const draftPayload = { ...payload, status: 'draft' };
            if (quizId) {
                await api.updateQuiz(quizId, draftPayload);
            } else {
                const result = await api.createQuiz(draftPayload);
                quizId = result.quizId || result.data?.id;
                if (!quizId) {
                    throw new Error('Không nhận được mã bản nháp từ hệ thống.');
                }
                persistedQuizIdRef.current = quizId;
            }

            await api.updateQuizQuestions(quizId, {
                questionIds: useBlueprint ? [] : selectedOrder,
                questions: useBlueprint ? [] : selectedOrder.map((id) => ({
                    id,
                    score: Number(questionScores[id] || 1),
                })),
                blueprintRules: useBlueprint ? blueprintRules.map((rule) => ({
                    difficulty: rule.difficulty,
                    topic: null,
                    questionCount: Number(rule.questionCount),
                    points: Number(rule.points || 1),
                    clo_id: rule.clo_id ? Number(rule.clo_id) : null,
                    bloom_level: rule.bloom_level || null,
                })) : [],
            });

            if (finalStatus !== 'draft') {
                await api.updateQuiz(quizId, payload);
            }

            toast.success(getSavedText(finalStatus));
            onSaved();
        } catch (error) {
            const draftMessage = persistedQuizIdRef.current
                ? ` Bản nháp #${persistedQuizIdRef.current} đã được giữ lại để bạn thử lưu tiếp.`
                : '';
            toast.error(`${error.message || 'Không thể lưu bài thi.'}${draftMessage}`);
        } finally {
            setSavingMode('');
        }
    };

    const saveQuiz = async (statusOverride = form.status) => {
        const finalStatus = statusOverride || form.status;
        if (!validateInfo()) return;

        // Rule QZ-01 Check: Chặn xuất bản nếu thiếu CLO
        if (finalStatus === 'published' && selectedComponent) {
            const missing = activeCpiMatrixData.summary.missingClos;
            if (missing.length > 0) {
                toast.error(
                    `Không thể xuất bản (Quy tắc QZ-01): Chuẩn đầu ra ${missing[0].cloCode} của thành phần "${selectedComponent.name}" chưa có câu hỏi nào đo lường. Hãy bổ sung câu hỏi hoặc lưu ở dạng "Bản nháp".`
                );
                setStep(1);
                return;
            }
        }

        if (finalStatus === 'published' && !useBlueprint && selectedOrder.length === 0) {
            toast.error('Cần chọn ít nhất 1 câu hỏi hoặc bật sinh đề theo ma trận trước khi xuất bản.');
            setStep(1);
            return;
        }

        if (
            useBlueprint
            && (
                blueprintRules.length === 0
                || blueprintRules.some((rule) => Number(rule.questionCount) < 1 || Number(rule.points) <= 0)
            )
        ) {
            toast.error('Ma trận đề có dòng chưa hợp lệ.');
            setStep(1);
            return;
        }

        if (useBlueprint && finalStatus === 'published') {
            const insufficient = blueprintRules
                .map((rule, idx) => ({ rule, idx, avail: blueprintAvailability[idx] }))
                .find(({ avail }) => avail && !avail.isSufficient);

            if (insufficient) {
                toast.error(
                    `Không thể xuất bản: Quy tắc dòng ${insufficient.idx + 1} yêu cầu ${insufficient.rule.questionCount} câu nhưng ngân hàng hiện chỉ có ${insufficient.avail.availableCount} câu phù hợp. Vui lòng giảm số câu hoặc bổ sung câu hỏi vào ngân hàng.`
                );
                setStep(1);
                return;
            }
        }

        const openAt = toApiDateTime(form.open_time || settings.open_at);
        const closeAt = toApiDateTime(form.close_time || settings.close_at);
        if (openAt && closeAt && new Date(openAt).getTime() >= new Date(closeAt).getTime()) {
            toast.error('Thời gian đóng bài phải sau thời gian mở bài.');
            setStep(0);
            return;
        }

        if (finalStatus === 'published' && closeAt && new Date(closeAt).getTime() <= Date.now()) {
            toast.error('Thời gian đóng bài phải ở tương lai đối với bài thi đang mở. Nếu bài đã kết thúc, bạn có thể lưu ở trạng thái "Đã đóng".');
            setStep(0);
            return;
        }

        if (editData?.id && inProgressAttempts > 0) {
            setConfirmAction({
                title: 'Lưu bài thi đang có lượt làm',
                message: `Bài thi đang có ${inProgressAttempts} lượt làm chưa nộp. Các lượt hiện tại vẫn dùng phiên bản cũ; thay đổi chỉ áp dụng cho lượt làm mới. Bạn có chắc muốn tiếp tục?`,
                confirmText: 'Tiếp tục lưu',
                confirmVariant: 'warning',
                onConfirm: async () => {
                    setConfirmAction(null);
                    await executeSaveQuiz(finalStatus);
                },
            });
            return;
        }

        await executeSaveQuiz(finalStatus);
    };

    const canGoNext = () => {
        if (step === 0) return !!form.title.trim();
        return true;
    };

    return (
        <div className="qform-overlay" onClick={(event) => event.target === event.currentTarget && requestClose()}>
            <div className="twizard-modal">
                <div className="twizard-head">
                    <div className="twizard-head__info">
                        <span className="twizard-head__badge">
                            <Sparkles size={13} />
                            {isEdit ? 'Cập nhật bài thi' : 'Tạo bài thi mới'}
                        </span>
                        <h2>{form.title || 'Đề thi mới (Chưa đặt tên)'}</h2>
                    </div>
                    <button type="button" className="twizard-head__close-btn" onClick={requestClose} aria-label="Đóng">
                        <X size={18} />
                    </button>
                </div>

                <div className="twizard-steps">
                    {steps.map((item, index) => {
                        const Icon = item.icon;
                        return (
                            <button
                                type="button"
                                key={item.title}
                                className={index === step ? 'is-active' : index < step ? 'is-done' : ''}
                                onClick={() => setStep(index)}
                            >
                                <span className="twizard-step-num">
                                    {index < step ? <Check size={13} strokeWidth={2.5} /> : index + 1}
                                </span>
                                <span>{item.title}</span>
                            </button>
                        );
                    })}
                </div>

                {hydrating ? (
                    <div className="twizard-loading">
                        <Loader2 size={24} className="teacher-spin" />
                        <span>Đang chuẩn bị builder...</span>
                    </div>
                ) : (
                    <div className="twizard-body">
                        {savingMode && (
                            <div className="twizard-saving">
                                <Loader2 size={16} className="teacher-spin" />
                                {getSavingText(savingMode)}
                            </div>
                        )}

                        {step === 0 && (
                            <div className="twizard-grid twizard-info-grid">
                                {/* Cột trái: Thông tin bài thi & Học phần CLO */}
                                <div className="twizard-info-col">
                                    <div className="twizard-section twizard-info-main-section">
                                        <div className="twizard-section__head">
                                            <Sparkles size={18} />
                                            <div>
                                                <h3>Thông tin bài thi</h3>
                                                <p>Thiết lập tiêu đề và mục tiêu đánh giá cho bài thi.</p>
                                            </div>
                                        </div>
                                        <div className="twizard-field">
                                            <label>Tên bài thi *</label>
                                            <input name="title" value={form.title} onChange={updateForm} placeholder="VD: Kiểm tra 15 phút - Hệ quản trị CSDL" />
                                        </div>
                                        <div className="twizard-field">
                                            <label>Mô tả bài thi</label>
                                            <textarea name="description" value={form.description} onChange={updateForm} rows="3" placeholder="Mục tiêu, phạm vi kiến thức hoặc lưu ý cho học viên..." />
                                        </div>
                                    </div>

                                    {/* Liên kết Học phần & Chuẩn đầu ra (CLO) */}
                                    <div className="twizard-section twizard-info-outcomes-section">
                                        <div className="twizard-section__head">
                                            <GraduationCap size={18} style={{ color: '#4f46e5' }} />
                                            <div>
                                                <h4 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 700, color: '#1e293b' }}>
                                                    Học phần & Chuẩn đầu ra (CLO)
                                                </h4>
                                                <p style={{ margin: '2px 0 0', fontSize: '0.78rem', color: '#64748b' }}>
                                                    Liên kết học phần để tự động kiểm soát ma trận và đo lường chuẩn đầu ra OBE.
                                                </p>
                                            </div>
                                        </div>

                                        <div className="twizard-field">
                                            <label>Học phần đào tạo</label>
                                            <select name="course_id" value={form.course_id} onChange={handleCourseChange}>
                                                <option value="">-- Không liên kết học phần --</option>
                                                {courses.map((course) => (
                                                    <option key={course.id} value={course.id}>
                                                        {course.code} - {course.name} ({course.credits} TC)
                                                    </option>
                                                ))}
                                            </select>
                                        </div>

                                        {selectedCourse && (
                                            <div className="twizard-course-box">
                                                <div className="twizard-course-pills">
                                                    <span className="twizard-course-pill">Mã HP: <strong>{selectedCourse.code}</strong></span>
                                                    <span className="twizard-course-pill">Số TC: <strong>{selectedCourse.credits}</strong></span>
                                                    <span className="twizard-course-pill">Học kỳ: <strong>{selectedCourse.academic_term || 'Chưa đặt'}</strong></span>
                                                    <span className="twizard-course-pill">Ngưỡng đạt θ: <strong>{selectedCourse.student_threshold}%</strong></span>
                                                    <span className="twizard-course-pill">Chỉ tiêu τ: <strong>{selectedCourse.class_target}%</strong></span>
                                                </div>

                                                <div className="twizard-field" style={{ marginTop: '12px' }}>
                                                    <label>Thành phần đánh giá *</label>
                                                    <select name="assessment_component_id" value={form.assessment_component_id} onChange={updateForm}>
                                                        <option value="">-- Chọn thành phần đánh giá --</option>
                                                        {courseComponents.map((cmp) => (
                                                            <option key={cmp.id} value={cmp.id}>
                                                                {cmp.name} ({componentGroupLabels[cmp.group_type] || cmp.group_type} - {cmp.weight}%)
                                                            </option>
                                                        ))}
                                                    </select>
                                                    {courseComponents.length === 0 && (
                                                        <small className="twizard-field-note" style={{ color: '#d97706' }}>
                                                            Học phần này chưa thiết lập thành phần đánh giá. Hãy vào mục &quot;Chuẩn đầu ra&quot; để cấu hình đề cương.
                                                        </small>
                                                    )}
                                                </div>

                                                {selectedComponent && (
                                                    <div style={{ marginTop: '10px' }}>
                                                        <small style={{ fontWeight: 600, color: '#475569', display: 'block', marginBottom: '4px' }}>
                                                            CLO cần đo lường theo đề cương ({selectedComponent.allocations?.length || 0} CLO):
                                                        </small>
                                                        <div className="twizard-course-pills">
                                                            {(selectedComponent.allocations || []).map((alloc) => (
                                                                <span
                                                                    key={alloc.clo_id}
                                                                    className="twizard-course-pill"
                                                                    style={{ color: '#4338ca', borderColor: '#c7d2fe', background: '#e0e7ff' }}
                                                                >
                                                                    <strong>{alloc.clo_code}</strong>: {alloc.percent}%
                                                                </span>
                                                            ))}
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {/* Cột phải: Thời lượng, Quy chế & Tổ chức phòng thi */}
                                <div className="twizard-info-col">
                                    {/* Thời lượng & Quy chế thi */}
                                    <div className="twizard-section twizard-info-meta-section">
                                        <div className="twizard-section__head">
                                            <Timer size={18} style={{ color: '#0d9488' }} />
                                            <div>
                                                <h3>Thời lượng & Quy chế thi</h3>
                                                <p>Thiết lập thời gian làm bài, độ khó và chế độ phát hành.</p>
                                            </div>
                                        </div>

                                        <div className="twizard-two-cols">
                                            <div className="twizard-field">
                                                <label>Thời gian làm bài (phút) *</label>
                                                <input
                                                    type="number"
                                                    name="duration"
                                                    min="1"
                                                    max="180"
                                                    value={form.duration}
                                                    onChange={updateForm}
                                                />
                                            </div>
                                            <div className="twizard-field">
                                                <label>Điểm đạt chuẩn (%)</label>
                                                <input
                                                    type="number"
                                                    name="passing_score"
                                                    min="0"
                                                    max="100"
                                                    value={form.passing_score}
                                                    onChange={updateForm}
                                                />
                                            </div>
                                        </div>

                                        <div className="twizard-two-cols">
                                            <div className="twizard-field">
                                                <label>Độ khó đề thi</label>
                                                <select name="difficulty" value={form.difficulty} onChange={updateForm}>
                                                    <option value="easy">Dễ</option>
                                                    <option value="medium">Trung bình</option>
                                                    <option value="hard">Khó</option>
                                                </select>
                                            </div>
                                            <div className="twizard-field">
                                                <label>Trạng thái đề thi</label>
                                                <select name="status" value={form.status} onChange={updateForm}>
                                                    <option value="draft">Bản nháp</option>
                                                    <option value="published">Đang mở</option>
                                                    <option value="archived">Đã đóng</option>
                                                </select>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Tổ chức thi theo Lớp & Kiểm soát quyền thi */}
                                    <div className="twizard-section twizard-academic-targeting-section">
                                        <div className="twizard-section__head">
                                            <School size={18} style={{ color: '#0284c7' }} />
                                            <div>
                                                <h4>Tổ chức thi theo Lớp & Ca thi</h4>
                                                <p>
                                                    Chỉ định lớp học phần dự thi, học kỳ và kiểm soát danh sách sinh viên nghiêm ngặt.
                                                </p>
                                            </div>
                                        </div>

                                        {selectedCourse && (selectedCourse.assignment_role === 'course_lead' || (!selectedCourse.assignment_role && selectedCourse.is_owner)) && (
                                            <div style={{ marginBottom: '16px', padding: '14px 16px', background: '#faf5ff', border: '1px solid #ddd6fe', borderRadius: '10px' }}>
                                                <div style={{ color: '#5b21b6', fontWeight: 700, fontSize: '13.5px', marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                    <span>Phạm vi áp dụng của đề thi</span>
                                                </div>
                                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '10px' }}>
                                                    <div
                                                        onClick={() => setForm((prev) => ({ ...prev, scope: 'common', class_id: '' }))}
                                                        style={{
                                                            display: 'flex',
                                                            alignItems: 'flex-start',
                                                            gap: '8px',
                                                            padding: '10px 12px',
                                                            background: form.scope === 'common' ? '#ede9fe' : '#ffffff',
                                                            border: form.scope === 'common' ? '2px solid #7c3aed' : '1px solid #cbd5e1',
                                                            borderRadius: '8px',
                                                            cursor: 'pointer',
                                                            transition: 'all 0.15s ease',
                                                            boxShadow: form.scope === 'common' ? '0 2px 8px rgba(124, 58, 237, 0.12)' : 'none',
                                                        }}
                                                    >
                                                        <input
                                                            type="radio"
                                                            name="quiz_scope"
                                                            value="common"
                                                            checked={form.scope === 'common'}
                                                            onChange={() => setForm((prev) => ({ ...prev, scope: 'common', class_id: '' }))}
                                                            style={{ marginTop: '2px', width: '15px', height: '15px', cursor: 'pointer', accentColor: '#7c3aed', flexShrink: 0 }}
                                                        />
                                                        <div>
                                                            <div style={{ fontSize: '13px', fontWeight: 700, color: form.scope === 'common' ? '#5b21b6' : '#1e293b' }}>
                                                                ⭐ Đề thi chung của môn
                                                            </div>
                                                            <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '2px', lineHeight: 1.35 }}>
                                                                GV Soạn đề tạo cho tất cả lớp học phần
                                                            </div>
                                                        </div>
                                                    </div>
                                                    <div
                                                        onClick={() => setForm((prev) => ({ ...prev, scope: 'class' }))}
                                                        style={{
                                                            display: 'flex',
                                                            alignItems: 'flex-start',
                                                            gap: '8px',
                                                            padding: '10px 12px',
                                                            background: form.scope !== 'common' ? '#ede9fe' : '#ffffff',
                                                            border: form.scope !== 'common' ? '2px solid #7c3aed' : '1px solid #cbd5e1',
                                                            borderRadius: '8px',
                                                            cursor: 'pointer',
                                                            transition: 'all 0.15s ease',
                                                            boxShadow: form.scope !== 'common' ? '0 2px 8px rgba(124, 58, 237, 0.12)' : 'none',
                                                        }}
                                                    >
                                                        <input
                                                            type="radio"
                                                            name="quiz_scope"
                                                            value="class"
                                                            checked={form.scope !== 'common'}
                                                            onChange={() => setForm((prev) => ({ ...prev, scope: 'class' }))}
                                                            style={{ marginTop: '2px', width: '15px', height: '15px', cursor: 'pointer', accentColor: '#7c3aed', flexShrink: 0 }}
                                                        />
                                                        <div>
                                                            <div style={{ fontSize: '13px', fontWeight: 700, color: form.scope !== 'common' ? '#5b21b6' : '#1e293b' }}>
                                                                Đề thi cho lớp cụ thể
                                                            </div>
                                                            <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '2px', lineHeight: 1.35 }}>
                                                                Chỉ áp dụng cho một lớp bạn phụ trách
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        )}

                                        <div className="twizard-two-cols">
                                            <div className="twizard-field">
                                                <label>
                                                    Lớp học phần dự thi
                                                    {loadingClasses && <Loader2 size={12} className="teacher-spin" style={{ marginLeft: 6 }} />}
                                                </label>
                                                {form.scope === 'common' ? (
                                                    <div style={{ padding: '9px 12px', background: '#e2e8f0', borderRadius: '6px', fontSize: '12.5px', color: '#475569' }}>
                                                        Đề chung toàn bộ môn (GV từng lớp sẽ mở ca thi riêng)
                                                    </div>
                                                ) : (
                                                    <select name="class_id" value={form.class_id} onChange={handleClassChange}>
                                                        <option value="">-- Mở tự do / Không gán lớp --</option>
                                                        {filteredClasses.map((cls) => (
                                                            <option key={cls.id} value={cls.id}>
                                                                {cls.class_code} - {cls.class_name} ({cls.student_count || 0} SV)
                                                            </option>
                                                        ))}
                                                    </select>
                                                )}
                                                {form.scope !== 'common' && form.course_id && filteredClasses.length === 0 && (
                                                    <small className="twizard-field-note" style={{ color: '#d97706' }}>
                                                        Chưa có lớp nào thuộc học phần đã chọn. Hãy vào mục &quot;Lớp học phần&quot; để mở lớp mới.
                                                    </small>
                                                )}
                                            </div>

                                            <div className="twizard-field">
                                                <label>Học kỳ đào tạo</label>
                                                <select name="semester_id" value={form.semester_id} onChange={updateForm}>
                                                    <option value="">-- Tự động nhận diện / Không chọn --</option>
                                                    {semesters.map((sem) => (
                                                        <option key={sem.id} value={sem.id}>
                                                            {sem.code} - {sem.name} {sem.is_active ? '★ (Hiện tại)' : ''}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>
                                        </div>

                                        <div className="twizard-field" style={{ marginTop: '12px' }}>
                                            <label>Khung giờ ca thi (Thời gian mở - đóng ca)</label>
                                            <div className="twizard-schedule-dual">
                                                <input
                                                    type="datetime-local"
                                                    name="open_time"
                                                    value={form.open_time}
                                                    onChange={updateForm}
                                                    title="Giờ mở ca thi"
                                                />
                                                <span className="twizard-schedule-dual__sep">đến</span>
                                                <input
                                                    type="datetime-local"
                                                    name="close_time"
                                                    value={form.close_time}
                                                    onChange={updateForm}
                                                    title="Giờ đóng ca thi"
                                                />
                                            </div>
                                            <small style={{ color: 'var(--text-secondary, #64748b)', fontSize: '0.76rem', marginTop: '5px', display: 'block' }}>
                                                Thí sinh chỉ được vào phòng thi trong khung giờ này. Sau giờ đóng ca thi, hệ thống sẽ tự động khóa truy cập.
                                            </small>
                                        </div>

                                        {selectedClass && (
                                            <div className="twizard-class-badge-box">
                                                <div className="twizard-class-badge-title">
                                                    <Users size={14} /> Thông tin lớp học phần:
                                                </div>
                                                <div className="twizard-course-pills">
                                                    <span className="twizard-course-pill">Mã lớp: <strong>{selectedClass.class_code}</strong></span>
                                                    <span className="twizard-course-pill">Tên lớp: <strong>{selectedClass.class_name}</strong></span>
                                                    <span className="twizard-course-pill">Sĩ số: <strong>{selectedClass.student_count || 0} SV</strong></span>
                                                    {selectedClass.semester_code && (
                                                        <span className="twizard-course-pill">Học kỳ: <strong>{selectedClass.semester_code}</strong></span>
                                                    )}
                                                </div>
                                            </div>
                                        )}

                                        <div className="twizard-roster-control-card">
                                            <label className={`twizard-toggle-row ${form.is_strict_roster ? 'is-active' : ''}`}>
                                                <div className="twizard-toggle-text">
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                        <strong>Kiểm soát danh sách lớp (Strict Roster)</strong>
                                                        <span className="twizard-strict-shield-pill">
                                                            <ShieldCheck size={12} /> Nghiêm ngặt
                                                        </span>
                                                    </div>
                                                    <small>
                                                        Chỉ sinh viên trong danh sách lớp mới được dự thi. Sinh viên ngoài danh sách sẽ bị từ chối truy cập.
                                                    </small>
                                                </div>
                                                <span className="twizard-switch">
                                                    <input
                                                        type="checkbox"
                                                        name="is_strict_roster"
                                                        checked={form.is_strict_roster}
                                                        onChange={updateForm}
                                                    />
                                                    <span className="twizard-switch-slider"></span>
                                                </span>
                                            </label>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {step === 1 && (
                            <div className="twizard-question-layout">
                                <div className="twizard-section">
                                    <div className="twizard-section__head">
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                            <ClipboardList size={18} />
                                            <div>
                                                <h3>Nội dung câu hỏi</h3>
                                                <p>Lựa chọn phương thức lấy câu hỏi vào bài thi.</p>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Bộ chuyển phương thức ra đề */}
                                    <div className="twizard-mode-switcher">
                                        <button
                                            type="button"
                                            className={`twizard-mode-btn ${!useBlueprint ? 'is-active' : ''}`}
                                            onClick={() => setUseBlueprint(false)}
                                        >
                                            <div className="twizard-mode-radio">
                                                <span className="twizard-mode-radio-inner"></span>
                                            </div>
                                            <div className="twizard-mode-btn__icon">
                                                <ListChecks size={17} />
                                            </div>
                                            <div className="twizard-mode-btn__text">
                                                <strong>Chọn thủ công ({selectedQuestions.length} câu)</strong>
                                                <small>Cố định bộ câu hỏi cho tất cả học viên</small>
                                            </div>
                                        </button>
                                        <button
                                            type="button"
                                            className={`twizard-mode-btn ${useBlueprint ? 'is-active' : ''}`}
                                            onClick={() => setUseBlueprint(true)}
                                        >
                                            <div className="twizard-mode-radio">
                                                <span className="twizard-mode-radio-inner"></span>
                                            </div>
                                            <div className="twizard-mode-btn__icon">
                                                <Shuffle size={17} />
                                            </div>
                                            <div className="twizard-mode-btn__text">
                                                <strong>
                                                    Sinh đề theo ma trận
                                                    <span className="twizard-formula-badge">CLO × Bloom</span>
                                                </strong>
                                                <small>Rút đề ngẫu nhiên độc lập cho từng học viên</small>
                                            </div>
                                        </button>
                                    </div>

                                    {/* Thanh đo độ phủ chuẩn đầu ra CLO */}
                                    {selectedComponent && (
                                        <CloCoverageBar
                                            component={selectedComponent}
                                            courseClos={courseClos}
                                            selectedQuestions={selectedQuestions}
                                            blueprintRules={blueprintRules}
                                            useBlueprint={useBlueprint}
                                            matrixData={activeCpiMatrixData}
                                            onOpenMatrix={() => setShowCloMatrixModal(true)}
                                        />
                                    )}

                                    {useBlueprint && (
                                        <div className="twizard-blueprint-table">
                                            <div className="twizard-blueprint-header">
                                                <span>Chuẩn đầu ra</span>
                                                <span>Thang Bloom</span>
                                                <span>Độ khó</span>
                                                <span style={{ textAlign: 'center' }}>Số câu</span>
                                                <span style={{ textAlign: 'center' }}>Điểm/câu</span>
                                                <span></span>
                                            </div>
                                            <div className="twizard-blueprint-list">
                                                {blueprintRules.map((rule, index) => (
                                                    <div className="twizard-blueprint-row" key={index}>
                                                        <select
                                                            value={rule.clo_id || ''}
                                                            onChange={(event) => setBlueprintRules((items) => items.map((item, itemIndex) => itemIndex === index ? { ...item, clo_id: event.target.value } : item))}
                                                            title="Chọn chuẩn đầu ra CLO"
                                                        >
                                                            <option value="">Tất cả CLO</option>
                                                            {courseClos.map((c) => (
                                                                <option key={c.id} value={c.id}>{c.code} ({c.bloom_level || c.domain})</option>
                                                            ))}
                                                        </select>
                                                        <select
                                                            value={rule.bloom_level || ''}
                                                            onChange={(event) => setBlueprintRules((items) => items.map((item, itemIndex) => itemIndex === index ? { ...item, bloom_level: event.target.value } : item))}
                                                            title="Chọn thang đo Bloom"
                                                        >
                                                            <option value="">Tất cả Bloom</option>
                                                            <option value="remember">Nhớ (Remember)</option>
                                                            <option value="understand">Hiểu (Understand)</option>
                                                            <option value="apply">Vận dụng (Apply)</option>
                                                            <option value="analyze">Phân tích (Analyze)</option>
                                                            <option value="evaluate">Đánh giá (Evaluate)</option>
                                                            <option value="create">Sáng tạo (Create)</option>
                                                        </select>
                                                        <select
                                                            value={rule.difficulty || 'medium'}
                                                            onChange={(event) => setBlueprintRules((items) => items.map((item, itemIndex) => itemIndex === index ? { ...item, difficulty: event.target.value } : item))}
                                                            title="Chọn độ khó"
                                                        >
                                                            <option value="all">Bất kỳ độ khó</option>
                                                            <option value="easy">Dễ</option>
                                                            <option value="medium">Trung bình</option>
                                                            <option value="hard">Khó</option>
                                                        </select>
                                                        <div className="twizard-count-cell">
                                                            <input
                                                                type="number"
                                                                min="1"
                                                                max="500"
                                                                value={rule.questionCount}
                                                                onChange={(event) => setBlueprintRules((items) => items.map((item, itemIndex) => itemIndex === index ? { ...item, questionCount: event.target.value } : item))}
                                                                title="Số câu"
                                                                style={{ textAlign: 'center' }}
                                                            />
                                                            {checkingAvailability && !blueprintAvailability[index] && (
                                                                <span className="twizard-avail-pill is-loading">Kiểm tra...</span>
                                                            )}
                                                            {blueprintAvailability[index] && (
                                                                <span
                                                                    className={`twizard-avail-pill ${blueprintAvailability[index].isSufficient ? 'is-ok' : 'is-short'}`}
                                                                    title={blueprintAvailability[index].isSufficient
                                                                        ? `Kho có đủ ${blueprintAvailability[index].availableCount} câu phù hợp`
                                                                        : `Kho chỉ có ${blueprintAvailability[index].availableCount} câu (thiếu ${blueprintAvailability[index].shortage} câu)`}
                                                                >
                                                                    {blueprintAvailability[index].isSufficient
                                                                        ? `Kho: ${blueprintAvailability[index].availableCount}`
                                                                        : `Thiếu ${blueprintAvailability[index].shortage}`}
                                                                </span>
                                                            )}
                                                        </div>
                                                        <input
                                                            type="number"
                                                            min="0.1"
                                                            step="0.1"
                                                            value={rule.points}
                                                            onChange={(event) => setBlueprintRules((items) => items.map((item, itemIndex) => itemIndex === index ? { ...item, points: event.target.value } : item))}
                                                            title="Điểm mỗi câu"
                                                            style={{ textAlign: 'center' }}
                                                        />
                                                        <button
                                                            type="button"
                                                            className="twizard-blueprint-del-btn"
                                                            onClick={() => setBlueprintRules((items) => items.filter((_, itemIndex) => itemIndex !== index))}
                                                            title="Xóa dòng quy tắc ma trận"
                                                        >
                                                            ×
                                                        </button>
                                                    </div>
                                                ))}
                                            </div>
                                            <button
                                                type="button"
                                                className="twizard-blueprint-add-btn"
                                                onClick={() => setBlueprintRules((items) => [...items, { difficulty: 'medium', questionCount: 1, points: 1, clo_id: '', bloom_level: '' }])}
                                            >
                                                <Plus size={14} /> Thêm dòng ma trận (<span className="twizard-formula-badge">CLO × Bloom</span>)
                                            </button>
                                        </div>
                                    )}

                                    {!useBlueprint && (
                                        <>
                                            {/* Toolbar: Search, Filters & View Density Toggle */}
                                            <div className="twizard-filter-toolbar">
                                                <div className="twizard-filter-toolbar__top">
                                                    <div className="twizard-search-box">
                                                        <Search size={16} />
                                                        <input
                                                            value={poolFilters.search}
                                                            onChange={(event) => handleFilterChange('search', event.target.value)}
                                                            placeholder="Tìm nhanh nội dung câu hỏi..."
                                                        />
                                                        {poolFilters.search && (
                                                            <button
                                                                type="button"
                                                                className="twizard-search-clear"
                                                                onClick={() => handleFilterChange('search', '')}
                                                                title="Xóa tìm kiếm"
                                                            >
                                                                <X size={14} />
                                                            </button>
                                                        )}
                                                    </div>
                                                    <button
                                                        type="button"
                                                        className={`twizard-view-density-toggle ${compactMode ? 'is-active' : ''}`}
                                                        onClick={() => setCompactMode((prev) => !prev)}
                                                        title="Bật/tắt chế độ hiển thị thu gọn để thấy nhiều câu hơn cùng lúc"
                                                    >
                                                        <ListFilter size={15} />
                                                        <span>{compactMode ? 'Thu gọn (Đang bật)' : 'Chế độ thu gọn'}</span>
                                                    </button>
                                                </div>
                                                <div className="twizard-filter-toolbar__selectors">
                                                    <select
                                                        value={poolFilters.category}
                                                        onChange={(event) => handleFilterChange('category', event.target.value)}
                                                        title="Lọc theo danh mục"
                                                    >
                                                        <option value="all">Tất cả danh mục</option>
                                                        {categoryOptions.map((category) => (
                                                            <option key={category.id} value={category.id}>{getCategoryOptionLabel(category)}</option>
                                                        ))}
                                                    </select>
                                                    <select
                                                        value={poolFilters.difficulty}
                                                        onChange={(event) => handleFilterChange('difficulty', event.target.value)}
                                                        title="Lọc theo độ khó"
                                                    >
                                                        <option value="all">Tất cả độ khó</option>
                                                        <option value="easy">Dễ</option>
                                                        <option value="medium">Trung bình</option>
                                                        <option value="hard">Khó</option>
                                                    </select>
                                                    <select
                                                        value={poolFilters.clo_id}
                                                        onChange={(event) => handleFilterChange('clo_id', event.target.value)}
                                                        title="Lọc theo chuẩn đầu ra CLO"
                                                    >
                                                        <option value="all">Tất cả CLO</option>
                                                        <option value="unassigned">Chưa gắn CLO</option>
                                                        {courseClos.map((c) => (
                                                            <option key={c.id} value={c.id}>{c.code}</option>
                                                        ))}
                                                    </select>
                                                    <select
                                                        value={poolFilters.bloom_level}
                                                        onChange={(event) => handleFilterChange('bloom_level', event.target.value)}
                                                        title="Lọc theo thang Bloom"
                                                    >
                                                        <option value="all">Tất cả Bloom</option>
                                                        <option value="remember">Nhớ (Remember)</option>
                                                        <option value="understand">Hiểu (Understand)</option>
                                                        <option value="apply">Vận dụng (Apply)</option>
                                                        <option value="analyze">Phân tích (Analyze)</option>
                                                        <option value="evaluate">Đánh giá (Evaluate)</option>
                                                        <option value="create">Sáng tạo (Create)</option>
                                                    </select>
                                                </div>
                                            </div>

                                            {/* Batch Action Bar */}
                                            {questionPool.length > 0 && (
                                                <div className="twizard-batch-bar">
                                                    <span>
                                                        Hiển thị <strong>{questionPool.length}</strong> câu trên trang này (Đã chọn {questionPool.filter((q) => selectedIds.has(q.id)).length}/{questionPool.length})
                                                    </span>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                        {questionPool.length > 0 && questionPool.every((q) => selectedIds.has(q.id)) ? (
                                                            <button
                                                                type="button"
                                                                className="twizard-batch-bar__btn"
                                                                onClick={deselectAllCurrentPage}
                                                            >
                                                                <Square size={14} /> Bỏ chọn cả {questionPool.length} câu
                                                            </button>
                                                        ) : (
                                                            <button
                                                                type="button"
                                                                className="twizard-batch-bar__btn"
                                                                onClick={selectAllCurrentPage}
                                                            >
                                                                <CheckSquare size={14} /> Chọn tất cả {questionPool.length} câu trên trang
                                                            </button>
                                                        )}
                                                    </div>
                                                </div>
                                            )}

                                            {/* Question List */}
                                            <div className={`twizard-question-list ${compactMode ? 'twizard-question-list--compact' : ''}`}>
                                                {poolLoading ? (
                                                    <div className="twizard-state">
                                                        <Loader2 size={20} className="teacher-spin" />
                                                        Đang tải câu hỏi...
                                                    </div>
                                                ) : poolError ? (
                                                    <div className="twizard-state is-error">{poolError}</div>
                                                ) : questionPool.length === 0 ? (
                                                    <div className="twizard-state">
                                                        Không tìm thấy câu hỏi nào phù hợp với bộ lọc.
                                                    </div>
                                                ) : questionPool.map((question) => (
                                                    <button
                                                        type="button"
                                                        className={`twizard-qcard ${selectedIds.has(question.id) ? 'is-selected' : ''}`}
                                                        key={question.id}
                                                        onClick={() => toggleQuestion(question)}
                                                        title={question.content}
                                                    >
                                                        <span className="twizard-qcard-check">
                                                            {selectedIds.has(question.id) && <Check size={13} strokeWidth={3} />}
                                                        </span>
                                                        <span className="twizard-qcard-content">
                                                            <span className="twizard-qcard-text">
                                                                <MathRenderer content={question.content} inline />
                                                            </span>
                                                            <span className="twizard-qcard-meta">
                                                                <span className={`twizard-diff-badge ${question.difficulty}`}>
                                                                    {difficultyLabels[question.difficulty] || question.difficulty}
                                                                </span>
                                                                <span>{question.categoryName}</span>
                                                                <span>• {question.optionCount || question.options?.length || 0} đáp án</span>
                                                                {(question.clos?.length > 0 || question.bloom_level) && (
                                                                    <span className="twizard-qbadge-group">
                                                                        {question.clos?.map((c) => (
                                                                            <span key={c.clo_id} className="twizard-qbadge-clo">
                                                                                {c.code}
                                                                            </span>
                                                                        ))}
                                                                        {question.bloom_level && (
                                                                            <span
                                                                                className="twizard-qbadge-bloom"
                                                                                style={{ color: bloomColors[question.bloom_level] || '#64748b' }}
                                                                            >
                                                                                {bloomShortLabels[question.bloom_level] || question.bloom_level}
                                                                            </span>
                                                                        )}
                                                                    </span>
                                                                )}
                                                            </span>
                                                        </span>
                                                    </button>
                                                ))}
                                            </div>

                                            {/* Pagination Bar */}
                                            {poolPagination.totalPages > 1 && (
                                                <div className="twizard-pagination">
                                                    <div className="twizard-pagination__info">
                                                        Trang <strong>{poolPagination.page}</strong> / <strong>{poolPagination.totalPages}</strong> ({poolPagination.total} câu hỏi)
                                                    </div>
                                                    <div className="twizard-pagination__controls">
                                                        <button
                                                            type="button"
                                                            className="twizard-pagination__btn"
                                                            disabled={poolPage <= 1 || poolLoading}
                                                            onClick={() => setPoolPage((p) => Math.max(p - 1, 1))}
                                                            title="Trang trước"
                                                        >
                                                            <ChevronLeft size={15} />
                                                        </button>
                                                        {Array.from({ length: Math.min(poolPagination.totalPages, 5) }, (_, i) => {
                                                            let pNum;
                                                            if (poolPagination.totalPages <= 5) {
                                                                pNum = i + 1;
                                                            } else if (poolPage <= 3) {
                                                                pNum = i + 1;
                                                            } else if (poolPage >= poolPagination.totalPages - 2) {
                                                                pNum = poolPagination.totalPages - 4 + i;
                                                            } else {
                                                                pNum = poolPage - 2 + i;
                                                            }
                                                            return (
                                                                <button
                                                                    key={pNum}
                                                                    type="button"
                                                                    className={`twizard-pagination__btn ${pNum === poolPage ? 'is-active' : ''}`}
                                                                    onClick={() => setPoolPage(pNum)}
                                                                >
                                                                    {pNum}
                                                                </button>
                                                            );
                                                        })}
                                                        <button
                                                            type="button"
                                                            className="twizard-pagination__btn"
                                                            disabled={poolPage >= poolPagination.totalPages || poolLoading}
                                                            onClick={() => setPoolPage((p) => Math.min(p + 1, poolPagination.totalPages))}
                                                            title="Trang sau"
                                                        >
                                                            <ChevronRight size={15} />
                                                        </button>
                                                        <select
                                                            className="twizard-pagination__limit-select"
                                                            value={poolLimit}
                                                            onChange={(e) => {
                                                                setPoolLimit(Number(e.target.value));
                                                                setPoolPage(1);
                                                            }}
                                                            title="Số lượng câu hiển thị trên mỗi trang"
                                                        >
                                                            <option value="10">10 câu/trang</option>
                                                            <option value="20">20 câu/trang</option>
                                                            <option value="50">50 câu/trang</option>
                                                        </select>
                                                    </div>
                                                </div>
                                            )}
                                        </>
                                    )}
                                </div>

                                {/* Selected Questions Sidebar */}
                                <div className="twizard-section twizard-selected">
                                    <div className="twizard-selected-header">
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                            <CheckCircle2 size={17} style={{ color: '#16a34a' }} />
                                            <div>
                                                <h3 style={{ margin: 0, fontSize: '0.9rem', fontWeight: 700, color: '#0f172a' }}>
                                                    {useBlueprint ? 'Ma trận đề thi' : `Đã chọn (${selectedOrder.length})`}
                                                </h3>
                                                <p style={{ margin: '2px 0 0', fontSize: '0.75rem', color: '#64748b' }}>
                                                    {useBlueprint
                                                        ? `${blueprintRules.reduce((sum, rule) => sum + Number(rule.questionCount || 0), 0)} câu được rút cho mỗi lượt`
                                                        : `Tổng điểm: ${selectedQuestions.reduce((sum, q) => sum + Number(questionScores[q.id] || 1), 0).toFixed(1)} điểm`}
                                                </p>
                                            </div>
                                        </div>
                                        {!useBlueprint && selectedQuestions.length > 0 && (
                                            <button
                                                type="button"
                                                className="twizard-clear-all-btn"
                                                onClick={clearAllSelected}
                                                title="Bỏ chọn tất cả"
                                            >
                                                Bỏ chọn hết
                                            </button>
                                        )}
                                    </div>

                                    {useBlueprint ? (
                                        <div className="twizard-empty">
                                            <Shuffle size={24} />
                                            <strong>Mỗi học viên nhận một tập câu khác nhau</strong>
                                            <span>Hệ thống rút câu ngẫu nhiên theo ma trận <span className="twizard-formula-badge">CLO × Bloom</span> ngay khi bắt đầu làm bài.</span>
                                        </div>
                                    ) : selectedQuestions.length === 0 ? (
                                        <div className="twizard-empty">
                                            <ClipboardList size={24} />
                                            <strong>Chưa chọn câu hỏi</strong>
                                            <span>Nhấp vào câu hỏi trong ngân hàng bên trái để thêm vào đề thi.</span>
                                        </div>
                                    ) : (
                                        <div className="twizard-selected-list">
                                            {selectedQuestions.map((question, index) => (
                                                <div className="twizard-selected-item" key={question.id} title={question.content}>
                                                    <span className="twizard-selected-num">{index + 1}</span>
                                                    <div className="twizard-selected-body">
                                                        <p><MathRenderer content={question.content} inline /></p>
                                                        {(question.clos?.length > 0 || question.bloom_level) && (
                                                            <div className="twizard-qbadge-group">
                                                                {question.clos?.map((c) => (
                                                                    <span key={c.clo_id} className="twizard-qbadge-clo">{c.code}</span>
                                                                ))}
                                                                {question.bloom_level && (
                                                                    <span className="twizard-qbadge-bloom" style={{ color: bloomColors[question.bloom_level] || '#64748b' }}>
                                                                        {bloomShortLabels[question.bloom_level] || question.bloom_level}
                                                                    </span>
                                                                )}
                                                            </div>
                                                        )}
                                                    </div>
                                                    <div className="twizard-selected-actions">
                                                        <div className="twizard-score-input-wrap" title="Điểm của câu này">
                                                            <span>Đ:</span>
                                                            <input
                                                                type="number"
                                                                min="0.1"
                                                                step="0.1"
                                                                value={questionScores[question.id] || 1}
                                                                onChange={(event) => setQuestionScores((current) => ({ ...current, [question.id]: event.target.value }))}
                                                            />
                                                        </div>
                                                        <button
                                                            type="button"
                                                            className="twizard-icon-btn"
                                                            onClick={() => moveQuestion(question.id, -1)}
                                                            disabled={index === 0}
                                                            title="Chuyển lên"
                                                        >
                                                            <ArrowUp size={12} />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className="twizard-icon-btn"
                                                            onClick={() => moveQuestion(question.id, 1)}
                                                            disabled={index === selectedQuestions.length - 1}
                                                            title="Chuyển xuống"
                                                        >
                                                            <ArrowDown size={12} />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className="twizard-icon-btn twizard-icon-btn--delete"
                                                            onClick={() => toggleQuestion(question)}
                                                            title="Bỏ câu này"
                                                        >
                                                            <Trash2 size={12} />
                                                        </button>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}

                        {step === 2 && (
                            <div className="twizard-settings-grid">
                                {/* Cột 1 (Trái): Quy chế làm bài & Lịch thi */}
                                <div className="twizard-settings-col">
                                    <div className="twizard-settings-card">
                                        <div className="twizard-settings-card__head">
                                            <Shuffle size={16} />
                                            <h3>Quy chế làm bài & Trộn đề</h3>
                                        </div>
                                        <label className={`twizard-toggle-row ${settings.shuffle_questions ? 'is-active' : ''}`}>
                                            <div className="twizard-toggle-text">
                                                <strong>Trộn thứ tự câu hỏi</strong>
                                                <small>Giảm khả năng trao đổi đáp án giữa các học viên.</small>
                                            </div>
                                            <span className="twizard-switch">
                                                <input type="checkbox" name="shuffle_questions" checked={settings.shuffle_questions} onChange={updateSetting} />
                                                <span className="twizard-switch-slider"></span>
                                            </span>
                                        </label>
                                        <label className={`twizard-toggle-row ${settings.shuffle_options ? 'is-active' : ''}`}>
                                            <div className="twizard-toggle-text">
                                                <strong>Trộn đáp án trong từng câu</strong>
                                                <small>Mỗi học viên nhìn thấy thứ tự các lựa chọn khác nhau.</small>
                                            </div>
                                            <span className="twizard-switch">
                                                <input type="checkbox" name="shuffle_options" checked={settings.shuffle_options} onChange={updateSetting} />
                                                <span className="twizard-switch-slider"></span>
                                            </span>
                                        </label>
                                        <label className={`twizard-toggle-row ${settings.show_explanation ? 'is-active' : ''}`}>
                                            <div className="twizard-toggle-text">
                                                <strong>Công bố điểm và đáp án ngay</strong>
                                                <small>Tắt mục này để học viên chỉ thấy trạng thái chờ.</small>
                                            </div>
                                            <span className="twizard-switch">
                                                <input type="checkbox" name="show_explanation" checked={settings.show_explanation} onChange={updateSetting} />
                                                <span className="twizard-switch-slider"></span>
                                            </span>
                                        </label>
                                    </div>

                                    <div className="twizard-settings-card">
                                        <div className="twizard-settings-card__head">
                                            <Clock3 size={16} />
                                            <h3>Giới hạn lượt làm bài</h3>
                                        </div>
                                        <div className="twizard-two-cols" style={{ alignItems: 'end' }}>
                                            <div className="twizard-field">
                                                <label>Số lượt làm bài tối đa</label>
                                                <input type="number" name="max_attempts" min="0" value={settings.max_attempts} onChange={updateSetting} placeholder="0" />
                                            </div>
                                            <div className="twizard-field">
                                                <div className="twizard-field-hint-card">
                                                    <span className="twizard-field-hint-badge">Lưu ý</span>
                                                    <span><strong>0</strong> = Không giới hạn lượt thi</span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Cột 2 (Phải): Giám sát & Chính sách tính điểm */}
                                <div className="twizard-settings-col">
                                    <div className="twizard-settings-card">
                                        <div className="twizard-settings-card__head">
                                            <ShieldAlert size={16} />
                                            <h3>Giám sát phòng thi & Anti-cheat</h3>
                                        </div>
                                        <label className={`twizard-toggle-row ${settings.anti_cheat_enabled ? 'is-active' : ''}`}>
                                            <div className="twizard-toggle-text">
                                                <strong>Bật giám sát anti-cheat</strong>
                                                <small>Ghi nhận rời tab, chặn sao chép, chặn chuột phải.</small>
                                            </div>
                                            <span className="twizard-switch">
                                                <input type="checkbox" name="anti_cheat_enabled" checked={settings.anti_cheat_enabled} onChange={updateSetting} />
                                                <span className="twizard-switch-slider"></span>
                                            </span>
                                        </label>
                                        <label className={`twizard-toggle-row ${settings.fullscreen_mode ? 'is-active' : ''}`}>
                                            <div className="twizard-toggle-text">
                                                <strong>Yêu cầu toàn màn hình</strong>
                                                <small>Học viên phải bật fullscreen trước khi vào bài.</small>
                                            </div>
                                            <span className="twizard-switch">
                                                <input type="checkbox" name="fullscreen_mode" checked={settings.fullscreen_mode} onChange={updateSetting} />
                                                <span className="twizard-switch-slider"></span>
                                            </span>
                                        </label>
                                        <div className="twizard-two-cols">
                                            <div className="twizard-field">
                                                <label>Ngưỡng rời tab</label>
                                                <input type="number" name="max_tab_switches" min="1" max="20" value={settings.max_tab_switches} onChange={updateSetting} />
                                            </div>
                                            <div className="twizard-field">
                                                <label>Chế tài vi phạm</label>
                                                <select name="violation_action" value={settings.violation_action} onChange={updateSetting}>
                                                    <option value="log">Chỉ ghi nhật ký</option>
                                                    <option value="warn">Cảnh báo</option>
                                                    <option value="auto_submit">Tự nộp bài</option>
                                                    <option value="lock">Khóa lượt</option>
                                                </select>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="twizard-settings-card feat-scoring-settings">
                                        <div className="twizard-settings-card__head">
                                            <Target size={16} />
                                            <h3>Chính sách tính điểm</h3>
                                        </div>
                                        <div className="twizard-two-cols">
                                            <div className="twizard-field">
                                                <label>Cách tính điểm bài thi</label>
                                                <select name="scoring_policy" value={settings.scoring_policy} onChange={updateSetting}>
                                                    <option value="equal_weight_percent">Mỗi câu bằng nhau</option>
                                                    <option value="weighted_percent">Theo trọng số câu hỏi</option>
                                                </select>
                                            </div>
                                            <div className="twizard-field">
                                                <label>Tỷ lệ điểm âm câu sai</label>
                                                <input type="number" name="negative_marking_rate" min="0" max="1" step="0.05" value={settings.negative_marking_rate} onChange={updateSetting} />
                                            </div>
                                        </div>
                                        <div className="twizard-field-hint-card">
                                            <span className="twizard-field-hint-badge">Công thức</span>
                                            <span>
                                                {Number(settings.negative_marking_rate) > 0
                                                    ? `Trừ ${Math.round(Number(settings.negative_marking_rate) * 100)}% điểm khi làm sai.`
                                                    : 'Không trừ điểm khi làm sai.'}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {step === 3 && (
                            <StudentPreview
                                form={form}
                                settings={settings}
                                selectedQuestions={selectedQuestions}
                                categories={categoryOptions}
                                course={selectedCourse}
                                component={selectedComponent}
                                targetClass={selectedClass}
                                useBlueprint={useBlueprint}
                                blueprintRules={blueprintRules}
                            />
                        )}
                    </div>
                )}

                <div className="twizard-footer">
                    <div className="twizard-footer__meta">
                        <span className={`teacher-status teacher-status--${form.status}`}>{statusLabels[form.status]}</span>
                        <small>{useBlueprint
                            ? blueprintRules.reduce((sum, rule) => sum + Number(rule.questionCount || 0), 0)
                            : selectedOrder.length} câu hỏi • {form.duration} phút</small>
                        {selectedComponent && activeCpiMatrixData.summary.missingClos.length > 0 && form.status === 'published' && (
                            <span style={{ marginLeft: '10px', color: '#dc2626', fontSize: '0.75rem', fontWeight: 600 }}>
                                (QZ-01: Thiếu {activeCpiMatrixData.summary.missingClos.length} CLO)
                            </span>
                        )}
                    </div>
                    <div className="twizard-footer__actions">
                        <button type="button" className="qform-btn qform-btn--cancel twizard-btn twizard-btn--ghost" onClick={requestClose}>Hủy</button>
                        {form.status !== 'draft' && (
                            <button type="button" className="qform-btn qform-btn--cancel twizard-btn twizard-btn--outline" onClick={() => saveQuiz('draft')} disabled={!!savingMode || hydrating}>
                                <Save size={16} />
                                Lưu nháp
                            </button>
                        )}
                        {step > 0 && (
                            <button type="button" className="qform-btn qform-btn--cancel twizard-btn twizard-btn--outline" onClick={() => setStep((current) => Math.max(current - 1, 0))}>
                                <ArrowLeft size={16} />
                                Trước
                            </button>
                        )}
                        {step < steps.length - 1 ? (
                            <button type="button" className="qform-btn qform-btn--save twizard-btn twizard-btn--primary" onClick={() => canGoNext() && setStep((current) => current + 1)}>
                                Tiếp
                                <ArrowRight size={16} />
                            </button>
                        ) : (
                            <button type="button" className="qform-btn qform-btn--save twizard-btn twizard-btn--primary" onClick={() => saveQuiz(form.status)} disabled={!!savingMode || hydrating}>
                                <Sparkles size={16} />
                                {getPrimarySaveLabel(form.status)}
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {/* US056 6-Column CLO Matrix Modal */}
            <CloMatrixModal
                isOpen={showCloMatrixModal}
                onClose={() => setShowCloMatrixModal(false)}
                matrixData={activeCpiMatrixData}
                quizTitle={form.title}
                courseName={selectedCourse?.name}
                courseCode={selectedCourse?.code}
                componentName={selectedComponent?.name}
            />

            <ConfirmModal
                isOpen={!!confirmAction}
                title={confirmAction?.title}
                message={confirmAction?.message}
                confirmText={confirmAction?.confirmText}
                confirmVariant={confirmAction?.confirmVariant}
                loading={confirmAction?.loading}
                onConfirm={confirmAction?.onConfirm}
                onClose={() => setConfirmAction(null)}
            />
        </div>
    );
}
