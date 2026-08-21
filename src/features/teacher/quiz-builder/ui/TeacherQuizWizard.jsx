import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    ArrowLeft,
    ArrowRight,
    Check,
    CheckCircle2,
    Clock3,
    ClipboardList,
    Eye,
    HelpCircle,
    Loader2,
    Plus,
    Save,
    Search,
    ShieldAlert,
    Shuffle,
    Sparkles,
    Target,
    Timer,
    X,
} from 'lucide-react';
import { toast } from 'react-toastify';
import * as api from '@/features/teacher/api';
import { usePageLeaveGuard } from '@/shared/lib/useGuardedNavigate';

const DIRTY_WARNING = 'Bạn có thay đổi chưa lưu trong đề thi. Nếu rời đi, phần soạn thảo này sẽ bị mất. Bạn vẫn muốn rời đi?';

const steps = [
    {
        title: 'Thông tin đề',
        description: 'Tên, danh mục và thời lượng',
        detail: 'Hoàn thiện thông tin nền tảng để học viên nhận diện và hiểu rõ bài thi.',
    },
    {
        title: 'Câu hỏi',
        description: 'Chọn nội dung cho đề thi',
        detail: 'Xây dựng cấu trúc đề từ ngân hàng câu hỏi hoặc ma trận ngẫu nhiên.',
    },
    {
        title: 'Cài đặt',
        description: 'Chấm điểm và bảo mật',
        detail: 'Điều chỉnh cách chấm điểm, hiển thị kết quả và mức độ giám sát.',
    },
    {
        title: 'Preview',
        description: 'Kiểm tra trước khi lưu',
        detail: 'Xem lại trải nghiệm của học viên trước khi lưu hoặc mở bài thi.',
    },
];

const difficultyLabels = {
    easy: 'Dễ',
    medium: 'Trung bình',
    hard: 'Khó',
};

const statusLabels = {
    draft: 'Bản nháp',
    published: 'Đang mở',
    archived: 'Đã đóng',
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

function StudentPreview({ form, settings, selectedQuestions, categories }) {
    const previewQuestions = selectedQuestions;
    const progress = selectedQuestions.length > 0 ? Math.min(100, Math.round((1 / selectedQuestions.length) * 100)) : 0;

    return (
        <div className="twizard-preview">
            <div className="twizard-preview__top">
                <div>
                    <span>{getCategoryName(categories, form.category_id)}</span>
                    <h3>{form.title || 'Tên bài thi'}</h3>
                    <p>{form.description || 'Mô tả bài thi sẽ hiển thị tại đây.'}</p>
                </div>
                <div className="twizard-preview__timer">
                    <Timer size={18} />
                    <strong>{Number(form.duration) || 0}:00</strong>
                </div>
            </div>

            <div className="twizard-preview__meta">
                <span>{selectedQuestions.length} câu hỏi</span>
                <span>Điểm đạt {form.passing_score}%</span>
                <span>{settings.max_attempts > 0 ? `${settings.max_attempts} lượt làm` : 'Không giới hạn lượt'}</span>
            </div>

            <div className="twizard-preview__progress">
                <span style={{ width: `${progress}%` }} />
            </div>

            {previewQuestions.length === 0 ? (
                <div className="twizard-empty">
                    <HelpCircle size={28} />
                    <strong>Chưa có câu hỏi để preview</strong>
                    <span>Quay lại bước Câu hỏi để chọn nội dung cho đề thi.</span>
                </div>
            ) : (
                <div className="twizard-preview__questions">
                    {previewQuestions.map((question, index) => (
                        <div className="twizard-preview-question" key={question.id}>
                            <div className="twizard-preview-question__head">
                                <span>Câu {index + 1}</span>
                                <small>{difficultyLabels[question.difficulty] || question.difficulty}</small>
                            </div>
                            <p>{question.content}</p>
                            <div className="twizard-preview-options">
                                {(question.options?.length ? question.options : [{ text: 'Đáp án A' }, { text: 'Đáp án B' }, { text: 'Đáp án C' }, { text: 'Đáp án D' }]).slice(0, 4).map((option, optionIndex) => (
                                    <button type="button" key={`${question.id}-${optionIndex}`}>
                                        <span>{String.fromCharCode(65 + optionIndex)}</span>
                                        {option.text}
                                    </button>
                                ))}
                            </div>
                        </div>
                    ))}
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
        { difficulty: 'easy', topic: '', questionCount: 3, points: 1 },
        { difficulty: 'medium', topic: '', questionCount: 5, points: 1 },
        { difficulty: 'hard', topic: '', questionCount: 2, points: 1 },
    ]);
    const [poolFilters, setPoolFilters] = useState({ search: '', category: 'all', difficulty: 'all' });
    const [categoryOptions, setCategoryOptions] = useState(initialCategories);
    const [newCategoryName, setNewCategoryName] = useState('');
    const [creatingCategory, setCreatingCategory] = useState(false);

    const [form, setForm] = useState({
        title: editData?.title || '',
        description: editData?.description || '',
        category_id: editData?.category_id || initialCategories[0]?.id || '',
        difficulty: editData?.difficulty || 'medium',
        duration: editData?.duration || 20,
        passing_score: editData?.passing_score || 60,
        status: editData?.status || 'draft',
    });
    const [settings, setSettings] = useState(buildInitialSettings(editData?.settings || {}));
    const [baselineSnapshot, setBaselineSnapshot] = useState(null);

    const selectedIds = useMemo(() => new Set(selectedOrder), [selectedOrder]);
    const poolById = useMemo(() => new Map(questionPool.map((question) => [question.id, question])), [questionPool]);
    const selectedQuestions = useMemo(
        () => selectedOrder.map((id) => questionDetails[id] || poolById.get(id)).filter(Boolean).map(normalizeQuestion),
        [poolById, questionDetails, selectedOrder]
    );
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

    useEffect(() => {
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => {
            document.body.style.overflow = previousOverflow;
        };
    }, []);

    const requestClose = useCallback(() => {
        if (savingMode) return;
        if (isDirty && !window.confirm(DIRTY_WARNING)) return;
        onClose();
    }, [isDirty, onClose, savingMode]);

    useEffect(() => {
        const handleEscape = (event) => {
            if (event.key !== 'Escape' || event.defaultPrevented) return;
            event.preventDefault();
            requestClose();
        };

        document.addEventListener('keydown', handleEscape);
        return () => document.removeEventListener('keydown', handleEscape);
    }, [requestClose]);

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
                    topic: rule.topic || '',
                    questionCount: Number(rule.question_count),
                    points: Number(rule.points || 1),
                }));
                setForm({
                    title: quiz.title || '',
                    description: quiz.description || '',
                    category_id: quiz.category_id || (categories || [])[0]?.id || '',
                    difficulty: quiz.difficulty || 'medium',
                    duration: quiz.duration || 20,
                    passing_score: quiz.passing_score || 60,
                    status: quiz.status || 'draft',
                });
                setSettings(buildInitialSettings(quiz.settings || {}));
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
                const res = await api.getQuestions({ ...poolFilters, page: 1, limit: 50 });
                if (!ignore) setQuestionPool(res.data || []);
            } catch (error) {
                if (!ignore) setPoolError(error.message);
            } finally {
                if (!ignore) setPoolLoading(false);
            }
        }, 220);

        return () => {
            ignore = true;
            clearTimeout(timer);
        };
    }, [poolFilters]);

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
        const { name, value } = event.target;
        setForm((current) => ({ ...current, [name]: value }));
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

    const validateInfo = () => {
        if (!form.title.trim()) {
            toast.error('Vui lòng nhập tên bài thi.');
            setStep(0);
            return false;
        }
        if (!form.category_id) {
            toast.error('Vui lòng chọn danh mục.');
            setStep(0);
            return false;
        }
        return true;
    };

    const saveQuiz = async (statusOverride = form.status) => {
        const finalStatus = statusOverride || form.status;
        if (!validateInfo()) return;
        if (
            editData?.id
            && inProgressAttempts > 0
            && !window.confirm(
                `Bài thi đang có ${inProgressAttempts} lượt làm chưa nộp. `
                + 'Các lượt hiện tại vẫn dùng phiên bản cũ; thay đổi chỉ áp dụng cho lượt làm mới. Tiếp tục?'
            )
        ) return;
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
        const openAt = toApiDateTime(settings.open_at);
        const closeAt = toApiDateTime(settings.close_at);
        if (openAt && closeAt && new Date(openAt).getTime() >= new Date(closeAt).getTime()) {
            toast.error('Thời gian đóng bài phải sau thời gian mở bài.');
            setStep(2);
            return;
        }

        const mode = finalStatus === 'published' ? 'publish' : finalStatus === 'archived' ? 'archive' : 'draft';
        setSavingMode(mode);
        try {
            const payload = {
                ...form,
                status: finalStatus,
                category_id: Number(form.category_id),
                duration: Number(form.duration) || 20,
                passing_score: Number(form.passing_score) || 60,
                settings: {
                    ...settings,
                    show_result_after: normalizeResultVisibility(settings.show_result_after, settings.show_explanation),
                    max_attempts: Number(settings.max_attempts) || 0,
                    max_tab_switches: Number(settings.max_tab_switches) || 5,
                    open_at: openAt,
                    close_at: closeAt,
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
                    ...rule,
                    questionCount: Number(rule.questionCount),
                    points: Number(rule.points || 1),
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

    const canGoNext = () => {
        if (step === 0) return !!form.title.trim() && !!form.category_id;
        return true;
    };

    const blueprintQuestionCount = blueprintRules.reduce(
        (sum, rule) => sum + Number(rule.questionCount || 0),
        0,
    );
    const enabledSettingCount = [
        settings.shuffle_questions,
        settings.shuffle_options,
        settings.show_explanation,
        settings.anti_cheat_enabled,
        settings.fullscreen_mode,
    ].filter(Boolean).length;
    const stageMeta = [
        'Thiết lập nền tảng',
        `${useBlueprint ? blueprintQuestionCount : selectedOrder.length} câu trong đề`,
        `${enabledSettingCount} tùy chọn đang bật`,
        'Sẵn sàng kiểm tra',
    ][step];

    return (
        <div className="qform-overlay twizard-overlay">
            <div className="twizard-modal" role="dialog" aria-modal="true" aria-labelledby="twizard-title">
                <header className="twizard-head">
                    <div className="twizard-head__inner">
                        <div className="twizard-head__title">
                            <span>{isEdit ? 'Cập nhật bài thi' : 'Tạo bài thi mới'}</span>
                            <h2 id="twizard-title">{form.title || 'Quiz Builder'}</h2>
                        </div>
                        <div className="twizard-head__actions">
                            <span>Bước {step + 1}/{steps.length}</span>
                            <button type="button" onClick={requestClose} aria-label="Đóng trình tạo bài thi" title="Đóng">
                                <X size={20} />
                            </button>
                        </div>
                    </div>
                </header>

                <div className="twizard-workspace">
                    <nav className="twizard-steps" aria-label="Tiến trình tạo bài thi">
                        <div className="twizard-steps__intro">
                            <span>Quy trình thiết lập</span>
                            <strong>{isEdit ? 'Chỉnh sửa bài thi' : 'Tạo đề hoàn chỉnh'}</strong>
                        </div>
                        {steps.map((item, index) => (
                            <button
                                type="button"
                                key={item.title}
                                className={index === step ? 'is-active' : index < step ? 'is-done' : ''}
                                onClick={() => setStep(index)}
                                aria-current={index === step ? 'step' : undefined}
                            >
                                <span className="twizard-step-number">
                                    {index < step ? <Check size={14} strokeWidth={2.6} /> : index + 1}
                                </span>
                                <span className="twizard-step-copy">
                                    <strong className="twizard-step-label">{item.title}</strong>
                                    <small>{item.description}</small>
                                </span>
                            </button>
                        ))}
                    </nav>

                    {hydrating ? (
                        <div className="twizard-loading">
                            <Loader2 size={24} className="teacher-spin" />
                            <span>Đang chuẩn bị builder...</span>
                        </div>
                    ) : (
                    <main className="twizard-body">
                        {savingMode && (
                            <div className="twizard-saving">
                                <Loader2 size={16} className="teacher-spin" />
                                {getSavingText(savingMode)}
                            </div>
                        )}

                        <div className={`twizard-stage-head twizard-stage-head--step-${step + 1}`}>
                            <div>
                                <span>Bước {step + 1} / {steps.length}</span>
                                <h3>{steps[step].title}</h3>
                                <p>{steps[step].detail}</p>
                            </div>
                            <span className="twizard-stage-meta">{stageMeta}</span>
                        </div>

                        {step === 0 && (
                            <div className="twizard-grid twizard-info-grid">
                                <div className="twizard-section twizard-info-main-section">
                                    <div className="twizard-section__head">
                                        <Sparkles size={18} />
                                        <div>
                                            <h3>Thông tin chính</h3>
                                            <p>Thiết lập nền tảng cho trải nghiệm làm bài của học viên.</p>
                                        </div>
                                    </div>
                                    <div className="twizard-field">
                                        <label>Tên bài thi *</label>
                                        <input name="title" value={form.title} onChange={updateForm} placeholder="VD: Kiểm tra 15 phút - Hàm số bậc hai" />
                                    </div>
                                    <div className="twizard-field">
                                        <label>Mô tả</label>
                                        <textarea name="description" value={form.description} onChange={updateForm} rows="4" placeholder="Mục tiêu, phạm vi kiến thức hoặc lưu ý cho học viên..." />
                                    </div>
                                </div>

                                <div className="twizard-section twizard-info-meta-section">
                                    <div className="twizard-section__head">
                                        <Target size={18} />
                                        <div>
                                            <h3>Phân loại</h3>
                                            <p>Giúp kho đề và báo cáo dễ lọc hơn.</p>
                                        </div>
                                    </div>
                                    <div className="twizard-field">
                                        <label>Danh mục *</label>
                                        <select name="category_id" value={form.category_id} onChange={updateForm}>
                                            {categoryOptions.map((category) => (
                                                <option key={category.id} value={category.id}>{getCategoryOptionLabel(category)}</option>
                                            ))}
                                        </select>
                                        <div className="twizard-inline-create">
                                            <input
                                                value={newCategoryName}
                                                onChange={(event) => setNewCategoryName(event.target.value)}
                                                onKeyDown={(event) => {
                                                    if (event.key === 'Enter') {
                                                        event.preventDefault();
                                                        handleCreateCategory();
                                                    }
                                                }}
                                                placeholder="VD: Triết học Mác-Lênin"
                                            />
                                            <button type="button" onClick={handleCreateCategory} disabled={creatingCategory || !newCategoryName.trim()}>
                                                {creatingCategory ? <Loader2 size={15} className="teacher-spin" /> : <Plus size={15} />}
                                                Tạo danh mục cá nhân
                                            </button>
                                        </div>
                                        <small className="twizard-field-note">Danh mục hệ thống do admin tạo; danh mục cá nhân chỉ hiện với tài khoản giảng viên của bạn.</small>
                                    </div>
                                    <div className="twizard-two-cols">
                                        <div className="twizard-field">
                                            <label>Độ khó</label>
                                            <select name="difficulty" value={form.difficulty} onChange={updateForm}>
                                                <option value="easy">Dễ</option>
                                                <option value="medium">Trung bình</option>
                                                <option value="hard">Khó</option>
                                            </select>
                                        </div>
                                        <div className="twizard-field">
                                            <label>Trạng thái</label>
                                            <select name="status" value={form.status} onChange={updateForm}>
                                                <option value="draft">Bản nháp</option>
                                                <option value="published">Đang mở</option>
                                                <option value="archived">Đã đóng</option>
                                            </select>
                                        </div>
                                    </div>
                                    <div className="twizard-two-cols">
                                        <div className="twizard-field">
                                            <label>Thời gian</label>
                                            <input type="number" name="duration" min="1" max="180" value={form.duration} onChange={updateForm} />
                                        </div>
                                        <div className="twizard-field">
                                            <label>Điểm đạt (%)</label>
                                            <input type="number" name="passing_score" min="1" max="100" value={form.passing_score} onChange={updateForm} />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {step === 1 && (
                            <div className="twizard-question-layout">
                                <div className="twizard-section">
                                    <div className="twizard-section__head">
                                        <ClipboardList size={18} />
                                        <div>
                                            <h3>Ngân hàng câu hỏi</h3>
                                            <p>Chọn câu hỏi theo đúng thứ tự xuất hiện trong đề.</p>
                                        </div>
                                    </div>
                                    <label className="feat-blueprint-toggle">
                                        <input
                                            type="checkbox"
                                            checked={useBlueprint}
                                            onChange={(event) => setUseBlueprint(event.target.checked)}
                                        />
                                        <span>
                                            <strong>Sinh đề riêng theo ma trận</strong>
                                            <small>Rút ngẫu nhiên từ ngân hàng theo độ khó và chủ đề cho từng học viên.</small>
                                        </span>
                                    </label>
                                    {useBlueprint && (
                                        <div className="feat-blueprint-rules">
                                            {blueprintRules.map((rule, index) => (
                                                <div key={`${rule.difficulty}-${index}`}>
                                                    <select value={rule.difficulty} onChange={(event) => setBlueprintRules((items) => items.map((item, itemIndex) => itemIndex === index ? { ...item, difficulty: event.target.value } : item))}>
                                                        <option value="easy">Dễ</option>
                                                        <option value="medium">Trung bình</option>
                                                        <option value="hard">Khó</option>
                                                    </select>
                                                    <input value={rule.topic} onChange={(event) => setBlueprintRules((items) => items.map((item, itemIndex) => itemIndex === index ? { ...item, topic: event.target.value } : item))} placeholder="Chủ đề (để trống = tất cả)" />
                                                    <input type="number" min="1" max="500" value={rule.questionCount} onChange={(event) => setBlueprintRules((items) => items.map((item, itemIndex) => itemIndex === index ? { ...item, questionCount: event.target.value } : item))} title="Số câu" />
                                                    <input type="number" min="0.1" step="0.1" value={rule.points} onChange={(event) => setBlueprintRules((items) => items.map((item, itemIndex) => itemIndex === index ? { ...item, points: event.target.value } : item))} title="Điểm mỗi câu" />
                                                    <button type="button" onClick={() => setBlueprintRules((items) => items.filter((_, itemIndex) => itemIndex !== index))}>×</button>
                                                </div>
                                            ))}
                                            <button type="button" className="feat-button feat-button--quiet" onClick={() => setBlueprintRules((items) => [...items, { difficulty: 'medium', topic: '', questionCount: 1, points: 1 }])}>
                                                + Thêm dòng ma trận
                                            </button>
                                        </div>
                                    )}
                                    {!useBlueprint && (
                                        <>
                                    <div className="twizard-question-filters">
                                        <div className="twizard-search">
                                            <Search size={17} />
                                            <input
                                                value={poolFilters.search}
                                                onChange={(event) => setPoolFilters((current) => ({ ...current, search: event.target.value }))}
                                                placeholder="Tìm câu hỏi..."
                                            />
                                        </div>
                                        <select value={poolFilters.category} onChange={(event) => setPoolFilters((current) => ({ ...current, category: event.target.value }))}>
                                            <option value="all">Tất cả danh mục</option>
                                            {categoryOptions.map((category) => (
                                                <option key={category.id} value={category.id}>{getCategoryOptionLabel(category)}</option>
                                            ))}
                                        </select>
                                        <select value={poolFilters.difficulty} onChange={(event) => setPoolFilters((current) => ({ ...current, difficulty: event.target.value }))}>
                                            <option value="all">Tất cả độ khó</option>
                                            <option value="easy">Dễ</option>
                                            <option value="medium">Trung bình</option>
                                            <option value="hard">Khó</option>
                                        </select>
                                    </div>

                                    <div className="twizard-question-list">
                                        {poolLoading ? (
                                            <div className="twizard-state"><Loader2 size={22} className="teacher-spin" />Đang tải câu hỏi...</div>
                                        ) : poolError ? (
                                            <div className="twizard-state is-error">{poolError}</div>
                                        ) : questionPool.length === 0 ? (
                                            <div className="twizard-state">Không có câu hỏi phù hợp.</div>
                                        ) : questionPool.map((question) => (
                                            <button
                                                type="button"
                                                className={selectedIds.has(question.id) ? 'is-selected' : ''}
                                                key={question.id}
                                                onClick={() => toggleQuestion(question)}
                                            >
                                                <span className="twizard-check">{selectedIds.has(question.id) && <CheckCircle2 size={16} />}</span>
                                                <span>
                                                    <strong>{question.content}</strong>
                                                    <small>{question.categoryName} • {difficultyLabels[question.difficulty] || question.difficulty} • {question.optionCount || 0} đáp án</small>
                                                </span>
                                            </button>
                                        ))}
                                    </div>
                                        </>
                                    )}
                                </div>

                                <div className="twizard-section twizard-selected">
                                    <div className="twizard-section__head">
                                        <CheckCircle2 size={18} />
                                        <div>
                                            <h3>{useBlueprint ? 'Ma trận đề' : 'Đã chọn'}</h3>
                                            <p>{useBlueprint
                                                ? `${blueprintQuestionCount} câu được rút cho mỗi lượt`
                                                : `${selectedOrder.length} câu trong đề.`}</p>
                                        </div>
                                    </div>
                                    {useBlueprint ? (
                                        <div className="twizard-empty">
                                            <Shuffle size={26} />
                                            <strong>Mỗi học viên nhận một tập câu khác nhau</strong>
                                            <span>Hệ thống kiểm tra đủ câu trong ngân hàng ngay khi bắt đầu lượt thi.</span>
                                        </div>
                                    ) : selectedQuestions.length === 0 ? (
                                        <div className="twizard-empty">
                                            <ClipboardList size={26} />
                                            <strong>Chưa chọn câu hỏi</strong>
                                            <span>Chọn từ ngân hàng bên trái.</span>
                                        </div>
                                    ) : (
                                        <div className="twizard-selected-list">
                                            {selectedQuestions.map((question, index) => (
                                                <div key={question.id}>
                                                    <span>{index + 1}</span>
                                                    <p>{question.content}</p>
                                                    <div>
                                                        <input
                                                            className="feat-score-input"
                                                            type="number"
                                                            min="0.1"
                                                            step="0.1"
                                                            title="Trọng số câu hỏi"
                                                            value={questionScores[question.id] || 1}
                                                            onChange={(event) => setQuestionScores((current) => ({ ...current, [question.id]: event.target.value }))}
                                                        />
                                                        <button type="button" onClick={() => moveQuestion(question.id, -1)} disabled={index === 0}>↑</button>
                                                        <button type="button" onClick={() => moveQuestion(question.id, 1)} disabled={index === selectedQuestions.length - 1}>↓</button>
                                                        <button type="button" onClick={() => toggleQuestion(question)}>Bỏ</button>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}

                        {step === 2 && (
                            <div className="twizard-settings">
                                <div className="twizard-section feat-scoring-settings">
                                    <div className="twizard-section__head">
                                        <Target size={18} />
                                        <div>
                                            <h3>Chính sách chấm điểm</h3>
                                            <p>Dùng trọng số từng câu và tùy chọn trừ điểm khi trả lời sai.</p>
                                        </div>
                                    </div>
                                    <div className="twizard-two-cols">
                                        <div className="twizard-field">
                                            <label>Cách tính điểm</label>
                                            <select name="scoring_policy" value={settings.scoring_policy} onChange={updateSetting}>
                                                <option value="equal_weight_percent">Mỗi câu bằng nhau</option>
                                                <option value="weighted_percent">Theo trọng số câu hỏi</option>
                                            </select>
                                        </div>
                                        <div className="twizard-field">
                                            <label>Tỷ lệ điểm âm cho câu sai</label>
                                            <input type="number" name="negative_marking_rate" min="0" max="1" step="0.05" value={settings.negative_marking_rate} onChange={updateSetting} />
                                            <small className="twizard-field-note">0 = không trừ, 0.25 = trừ 25% trọng số câu.</small>
                                        </div>
                                    </div>
                                </div>
                                <div className="twizard-settings-groups">
                                    <section className="twizard-settings-group">
                                        <div className="twizard-settings-group__head">
                                            <span><Eye size={17} /></span>
                                            <div>
                                                <h3>Trải nghiệm & hiển thị</h3>
                                                <p>Quy định cách đề thi và kết quả xuất hiện với học viên.</p>
                                            </div>
                                        </div>

                                        <label className="twizard-setting-row">
                                            <span className="twizard-setting-row__copy">
                                                <strong>Trộn thứ tự câu hỏi</strong>
                                                <small>Giảm khả năng trao đổi đáp án giữa học viên.</small>
                                            </span>
                                            <input type="checkbox" name="shuffle_questions" checked={settings.shuffle_questions} onChange={updateSetting} />
                                            <span className="twizard-toggle" aria-hidden="true" />
                                        </label>

                                        <label className="twizard-setting-row">
                                            <span className="twizard-setting-row__copy">
                                                <strong>Trộn đáp án trong từng câu</strong>
                                                <small>Mỗi học viên nhìn thấy thứ tự đáp án khác nhau.</small>
                                            </span>
                                            <input type="checkbox" name="shuffle_options" checked={settings.shuffle_options} onChange={updateSetting} />
                                            <span className="twizard-toggle" aria-hidden="true" />
                                        </label>

                                        <label className="twizard-setting-row">
                                            <span className="twizard-setting-row__copy">
                                                <strong>Công bố điểm và đáp án ngay</strong>
                                                <small>Tắt để học viên chỉ thấy trạng thái chờ và nhận điểm sau.</small>
                                            </span>
                                            <input type="checkbox" name="show_explanation" checked={settings.show_explanation} onChange={updateSetting} />
                                            <span className="twizard-toggle" aria-hidden="true" />
                                        </label>
                                    </section>

                                    <section className="twizard-settings-group twizard-settings-group--security">
                                        <div className="twizard-settings-group__head">
                                            <span><ShieldAlert size={17} /></span>
                                            <div>
                                                <h3>Bảo mật phòng thi</h3>
                                                <p>Các lớp giám sát cần được thông báo rõ cho học viên.</p>
                                            </div>
                                        </div>

                                        <label className="twizard-setting-row">
                                            <span className="twizard-setting-row__copy">
                                                <strong>Bật giám sát anti-cheat</strong>
                                                <small>Ghi nhận rời tab, sao chép và nhật ký phiên thi.</small>
                                            </span>
                                            <input type="checkbox" name="anti_cheat_enabled" checked={settings.anti_cheat_enabled} onChange={updateSetting} />
                                            <span className="twizard-toggle" aria-hidden="true" />
                                        </label>

                                        <label className="twizard-setting-row">
                                            <span className="twizard-setting-row__copy">
                                                <strong>Yêu cầu toàn màn hình</strong>
                                                <small>Ghi nhận mỗi lần học viên thoát khỏi chế độ fullscreen.</small>
                                            </span>
                                            <input type="checkbox" name="fullscreen_mode" checked={settings.fullscreen_mode} onChange={updateSetting} />
                                            <span className="twizard-toggle" aria-hidden="true" />
                                        </label>
                                    </section>
                                </div>
                                <div className="twizard-section twizard-limit-section">
                                    <div className="twizard-section__head">
                                        <Clock3 size={18} />
                                        <div>
                                            <h3>Lịch mở và đóng đề</h3>
                                            <p>Để trống nếu bài thi không giới hạn theo lịch.</p>
                                        </div>
                                    </div>
                                    <div className="twizard-two-cols">
                                        <div className="twizard-field">
                                            <label>Mở bài lúc</label>
                                            <input type="datetime-local" name="open_at" value={settings.open_at} onChange={updateSetting} />
                                        </div>
                                        <div className="twizard-field">
                                            <label>Đóng bài lúc</label>
                                            <input type="datetime-local" name="close_at" value={settings.close_at} onChange={updateSetting} />
                                        </div>
                                    </div>
                                </div>
                                <div className="twizard-section twizard-limit-section">
                                    <div className="twizard-section__head">
                                        <Timer size={18} />
                                        <div>
                                            <h3>Giới hạn lượt thi</h3>
                                            <p>Đặt 0 nếu không muốn giới hạn số lần làm bài.</p>
                                        </div>
                                    </div>
                                    <div className="twizard-two-cols">
                                        <div className="twizard-field">
                                            <label>Số lượt tối đa</label>
                                            <input type="number" name="max_attempts" min="0" value={settings.max_attempts} onChange={updateSetting} />
                                        </div>
                                        <div className="twizard-field">
                                            <label>Ngưỡng rời tab</label>
                                            <input type="number" name="max_tab_switches" min="1" max="20" value={settings.max_tab_switches} onChange={updateSetting} />
                                        </div>
                                    </div>
                                    <div className="twizard-field">
                                        <label>Chế tài khi chạm ngưỡng</label>
                                        <select name="violation_action" value={settings.violation_action} onChange={updateSetting}>
                                            <option value="log">Chỉ ghi nhật ký</option>
                                            <option value="warn">Cảnh báo học viên</option>
                                            <option value="auto_submit">Tự động nộp bài</option>
                                            <option value="lock">Khóa lượt thi để xem xét</option>
                                        </select>
                                        <small className="twizard-field-note">Mặc định cảnh báo; chỉ chọn chế tài tự động khi quy chế thi đã thông báo rõ cho học viên.</small>
                                    </div>
                                </div>
                            </div>
                        )}

                        {step === 3 && (
                            <StudentPreview form={form} settings={settings} selectedQuestions={selectedQuestions} categories={categoryOptions} />
                        )}
                    </main>
                    )}
                </div>

                <footer className="twizard-footer">
                    <div className="twizard-footer__inner">
                        <div className="twizard-footer__status">
                            <span className={`teacher-status teacher-status--${form.status}`}>{statusLabels[form.status]}</span>
                            <small>{useBlueprint
                                ? blueprintQuestionCount
                                : selectedOrder.length} câu hỏi • {form.duration} phút</small>
                        </div>
                        <div className="twizard-footer__actions">
                            <button type="button" className="qform-btn qform-btn--cancel" onClick={requestClose}>Hủy</button>
                            {form.status !== 'draft' && (
                                <button type="button" className="qform-btn qform-btn--cancel" onClick={() => saveQuiz('draft')} disabled={!!savingMode || hydrating}>
                                    <Save size={16} />
                                    Lưu nháp
                                </button>
                            )}
                            {step > 0 && (
                                <button type="button" className="qform-btn qform-btn--cancel" onClick={() => setStep((current) => Math.max(current - 1, 0))}>
                                    <ArrowLeft size={16} />
                                    Trước
                                </button>
                            )}
                            {step < steps.length - 1 ? (
                                <button type="button" className="qform-btn qform-btn--save" onClick={() => canGoNext() && setStep((current) => current + 1)}>
                                    Tiếp
                                    <ArrowRight size={16} />
                                </button>
                            ) : (
                                <button type="button" className="qform-btn qform-btn--save" onClick={() => saveQuiz(form.status)} disabled={!!savingMode || hydrating}>
                                    <Sparkles size={16} />
                                    {getPrimarySaveLabel(form.status)}
                                </button>
                            )}
                        </div>
                    </div>
                </footer>
            </div>
        </div>
    );
}
