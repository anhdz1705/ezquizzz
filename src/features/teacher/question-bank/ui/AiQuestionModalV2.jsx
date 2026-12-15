import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { toast } from 'react-toastify';
import {
    AlertTriangle,
    BookOpen,
    Check,
    CheckSquare,
    ChevronLeft,
    ChevronRight,
    CloudUpload,
    Code,
    FileText,
    Image as ImageIcon,
    Info,
    Link as LinkIcon,
    Loader2,
    Plus,
    PlusCircle,
    RefreshCw,
    Sigma,
    Sparkles,
    Trash2,
    Upload,
    X,
} from 'lucide-react';
import * as api from '@/features/teacher/api';
import MathRenderer from '@/shared/ui/MathRenderer';
import { getZoomAdjustedRect, getZoomAdjustedViewport } from '@/shared/lib/viewportZoom';
import SvgRenderer from '@/shared/ui/SvgRenderer';
import { hasRichContent } from '@/shared/lib/mathParser';
import { getBloomInfo } from '@/features/teacher/shared/lib/labels';
import { formatNumber } from '@/features/teacher/shared/lib/format';
import {
    AI_CONTENT_LIMIT,
    AI_QUESTION_MAX,
    QUESTION_TYPE_LABELS,
    loadSavedAiDrafts,
    saveAiDraftsToStorage,
    clearSavedAiDrafts,
    normalizeAIDraft,
    validateAIDraft
} from '../lib/aiDrafts';
import { DOCUMENT_ACCEPT, countMarkdownTables, extractTextFromDocument, validateDocumentFile } from '../lib/documentText';

function computeMixedDistribution(count) {
    const safe = Math.max(1, Number(count) || 1);
    if (safe === 1) return { easy: 0, medium: 1, hard: 0 };
    if (safe === 2) return { easy: 1, medium: 1, hard: 0 };
    const easy = Math.max(1, Math.round(safe * 0.3));
    const hard = Math.max(1, Math.round(safe * 0.2));
    const medium = Math.max(0, safe - easy - hard);
    return { easy, medium, hard };
}

export default function AiQuestionModalV2({
    categories = [],
    courses: initialCourses = [],
    defaultCourseId = '',
    defaultCloId = '',
    defaultClo = null,
    onClose,
    onSaved,
}) {
    const resolvedDefaultCourseId = (
        defaultCourseId && defaultCourseId !== 'all' && defaultCourseId !== 'unassigned'
            ? String(defaultCourseId)
            : (initialCourses[0]?.id ? String(initialCourses[0].id) : '')
    );
    const resolvedDefaultCloId = (
        defaultClo?.id
            ? String(defaultClo.id)
            : (defaultCloId && defaultCloId !== 'all' && defaultCloId !== 'unassigned' ? String(defaultCloId) : '')
    );

    const initialSaved = useMemo(() => {
        const saved = loadSavedAiDrafts();
        if (!saved) return null;
        if (
            resolvedDefaultCourseId &&
            saved.form?.course_id &&
            String(saved.form.course_id) !== String(resolvedDefaultCourseId)
        ) {
            return null;
        }
        if (
            resolvedDefaultCloId &&
            String(saved.form?.clo_id || '') !== String(resolvedDefaultCloId)
        ) {
            return null;
        }
        return saved;
    }, [resolvedDefaultCourseId, resolvedDefaultCloId]);

    const [form, setForm] = useState(() => {
        if (initialSaved?.form) {
            return {
                ...initialSaved.form,
                category_id: initialSaved.form.category_id || categories[0]?.id || '',
                course_id: initialSaved.form.course_id || resolvedDefaultCourseId,
                clo_id: resolvedDefaultCloId || initialSaved.form.clo_id || '',
                topic: initialSaved.form.topic || (defaultClo ? `${defaultClo.code}: ${defaultClo.description}` : ''),
            };
        }
        return {
            category_id: categories[0]?.id || '',
            course_id: resolvedDefaultCourseId,
            clo_id: resolvedDefaultCloId,
            topic: defaultClo ? `${defaultClo.code}: ${defaultClo.description}` : '',
            difficulty: resolvedDefaultCloId ? 'mixed' : 'medium',
            questionType: 'auto',
            language: 'auto',
            count: 5,
            distribution: { easy: 2, medium: 2, hard: 1 },
            sourceText: '',
        };
    });

    const [courses, setCourses] = useState(initialCourses);
    const [clos, setClos] = useState(() => (defaultClo?.id ? [defaultClo] : []));

    useEffect(() => {
        if (initialCourses.length > 0) {
            setCourses(initialCourses);
            setForm((prev) => (prev.course_id ? prev : { ...prev, course_id: String(initialCourses[0].id) }));
            return undefined;
        }
        let mounted = true;
        api.getCourses({ status: 'active' })
            .then((res) => {
                if (!mounted) return;
                const list = res?.courses || res?.data || (Array.isArray(res) ? res : []);
                setCourses(list);
                if (list[0]?.id) {
                    setForm((prev) => (prev.course_id ? prev : { ...prev, course_id: String(list[0].id) }));
                }
            })
            .catch((err) => console.error('Lỗi tải học phần trong AI modal:', err));
        return () => { mounted = false; };
    }, [initialCourses]);

    useEffect(() => {
        if (!form.course_id) {
            setClos([]);
            return undefined;
        }
        let mounted = true;
        if (typeof api.getCourseClos === 'function') {
            api.getCourseClos(form.course_id)
                .then((res) => {
                    if (!mounted) return;
                    const list = res?.clos || res?.data || (Array.isArray(res) ? res : []);
                    const activeList = list.filter((c) => c.is_active !== false);
                    if (activeList.length > 0) {
                        setClos(activeList);
                    } else if (defaultClo?.id && String(defaultClo.course_id || form.course_id) === String(form.course_id)) {
                        setClos([defaultClo]);
                    } else {
                        setClos([]);
                    }
                })
                .catch(() => {
                    if (mounted && defaultClo?.id) {
                        setClos([defaultClo]);
                    }
                });
        }
        return () => { mounted = false; };
    }, [form.course_id, defaultClo]);

    const selectedClo = useMemo(() => {
        if (!form.clo_id) return null;
        return (
            clos.find((c) => String(c.id) === String(form.clo_id))
            || (defaultClo && String(defaultClo.id) === String(form.clo_id) ? defaultClo : null)
        );
    }, [clos, form.clo_id, defaultClo]);

    const [drafts, setDrafts] = useState(() => initialSaved?.drafts || []);
    const [activeStep, setActiveStep] = useState(() => (initialSaved?.drafts?.length ? 'review' : 'source'));
    const [providerInfo, setProviderInfo] = useState(() => initialSaved?.providerInfo || null);
    const [restoredFromCache, setRestoredFromCache] = useState(() => Boolean(initialSaved?.drafts?.length));
    const [showCloseConfirm, setShowCloseConfirm] = useState(false);
    const [sourceFile, setSourceFile] = useState(null);
    const [dragActive, setDragActive] = useState(false);
    const [extracting, setExtracting] = useState(false);
    const [extractProgress, setExtractProgress] = useState(null);
    const [generating, setGenerating] = useState(false);
    const [genPhase, setGenPhase] = useState('idle');
    const [genElapsedSec, setGenElapsedSec] = useState(0);
    const [regeneratingTempId, setRegeneratingTempId] = useState(null);
    const [saving, setSaving] = useState(false);
    const [mediaEditors, setMediaEditors] = useState({});
    const documentInputRef = useRef(null);
    const generateAbortRef = useRef(null);
    const extractCancelRef = useRef(false);

    useEffect(() => {
        return () => {
            if (generateAbortRef.current) {
                generateAbortRef.current.abort();
            }
            extractCancelRef.current = true;
        };
    }, []);

    useEffect(() => {
        if (!generating) {
            setGenElapsedSec(0);
            setGenPhase('idle');
            return undefined;
        }
        setGenElapsedSec(0);
        setGenPhase('context');
        const elapsedTimer = setInterval(() => {
            setGenElapsedSec((sec) => sec + 1);
        }, 1000);
        const toGeneratingTimer = setTimeout(() => {
            setGenPhase((phase) => (phase === 'context' ? 'generating' : phase));
        }, 400);
        const toVerifyingTimer = setTimeout(() => {
            setGenPhase((phase) => (phase === 'generating' ? 'verifying' : phase));
        }, 3500);
        return () => {
            clearInterval(elapsedTimer);
            clearTimeout(toGeneratingTimer);
            clearTimeout(toVerifyingTimer);
        };
    }, [generating]);

    // Tự động lưu bản nháp vào localStorage khi có thay đổi trong drafts
    useEffect(() => {
        if (drafts.length > 0) {
            saveAiDraftsToStorage(drafts, form, providerInfo);
        }
    }, [drafts, form, providerInfo]);

    useEffect(() => {
        if (!form.category_id && categories[0]?.id) {
            setForm((current) => ({ ...current, category_id: categories[0].id }));
        }
    }, [categories, form.category_id]);

    const [optionPreview, setOptionPreview] = useState(null);

    useEffect(() => {
        if (!optionPreview) return undefined;
        const dismissPreview = () => setOptionPreview(null);
        window.addEventListener('scroll', dismissPreview, true);
        window.addEventListener('resize', dismissPreview);
        return () => {
            window.removeEventListener('scroll', dismissPreview, true);
            window.removeEventListener('resize', dismissPreview);
        };
    }, [optionPreview]);

    const showOptionPreview = (event, text, id) => {
        const cleanText = String(text || '').trim();
        if (!cleanText) return;

        const target = event.currentTarget;
        const inputEl = target.tagName === 'INPUT' ? target : target.querySelector('input[type="text"]');
        if (inputEl && document.activeElement === inputEl) return;

        const hasMeasuredLayout = target.clientHeight > 0;
        const isTruncated = inputEl
            ? (inputEl.scrollWidth > inputEl.clientWidth + 1 || cleanText.length > 20)
            : cleanText.length > 20;

        if (hasMeasuredLayout && !isTruncated) return;

        const rect = getZoomAdjustedRect(target);
        const { width: viewportWidth, height: viewportHeight } = getZoomAdjustedViewport();
        const viewportPadding = 12;
        const width = Math.min(520, Math.max(260, rect.width), viewportWidth - (viewportPadding * 2));
        const left = Math.min(
            Math.max(viewportPadding, rect.left),
            Math.max(viewportPadding, viewportWidth - width - viewportPadding)
        );
        const placeAbove = viewportHeight - rect.bottom < 150 && rect.top > 130;

        setOptionPreview({
            id,
            text: cleanText,
            style: placeAbove
                ? { bottom: viewportHeight - rect.top + 6, left, width }
                : { top: rect.bottom + 6, left, width },
        });
    };

    const hasDrafts = drafts.length > 0;
    const reviewStep = activeStep === 'review' && hasDrafts;
    const selectedCount = drafts.filter((draft) => draft.selected).length;
    const duplicateCount = useMemo(() => drafts.filter((draft) => draft.similarity?.status === 'duplicate').length, [drafts]);
    const similarCount = useMemo(() => drafts.filter((draft) => draft.similarity?.status === 'similar').length, [drafts]);
    const verifiedCount = useMemo(() => drafts.filter((draft) => draft.grounding?.status === 'verified').length, [drafts]);
    const partialGroundingCount = useMemo(() => drafts.filter((draft) => draft.grounding?.status === 'partial').length, [drafts]);
    const unverifiedCount = useMemo(() => drafts.filter((draft) => draft.grounding?.status === 'unverified').length, [drafts]);
    const allSelected = drafts.length > 0 && selectedCount === drafts.length;
    const draftErrors = useMemo(() => {
        const errors = {};
        drafts.forEach((draft) => {
            const error = validateAIDraft(draft);
            if (error) errors[draft.tempId] = error;
        });
        return errors;
    }, [drafts]);

    const allowedMaxPerRequest = Math.min(AI_QUESTION_MAX || 10, 10);

    useEffect(() => {
        if (allowedMaxPerRequest > 0 && form.count > allowedMaxPerRequest) {
            setForm((current) => ({
                ...current,
                count: allowedMaxPerRequest,
                distribution: current.difficulty === 'mixed'
                    ? computeMixedDistribution(allowedMaxPerRequest)
                    : current.distribution,
            }));
        }
    }, [allowedMaxPerRequest, form.count]);

    const canGenerate = Boolean(
        form.course_id
        && form.sourceText.trim().length >= 50
        && !extracting
        && !generating
    );

    const update = (field, value) => {
        setForm((current) => {
            if (field === 'count') {
                const raw = parseInt(value, 10);
                const count = Math.max(1, Math.min(Number.isNaN(raw) ? 1 : raw, allowedMaxPerRequest));
                if (current.difficulty === 'mixed') {
                    return {
                        ...current,
                        count,
                        distribution: computeMixedDistribution(count),
                    };
                }
                return { ...current, count };
            }
            if (field === 'difficulty' && value === 'mixed') {
                const count = Math.max(1, Math.min(current.count || 5, allowedMaxPerRequest));
                return {
                    ...current,
                    difficulty: value,
                    distribution: computeMixedDistribution(count),
                };
            }
            if (field === 'course_id') {
                if (String(value) !== String(current.course_id)) {
                    setDrafts((prevDrafts) => prevDrafts.map((item) => ({
                        ...item,
                        courseId: value ? Number(value) : null,
                        cloId: null,
                        cloCode: null,
                    })));
                }
                return {
                    ...current,
                    course_id: value,
                    clo_id: String(value) === String(resolvedDefaultCourseId) ? resolvedDefaultCloId : '',
                };
            }
            if (field === 'clo_id') {
                const nextClo = clos.find((c) => String(c.id) === String(value));
                return {
                    ...current,
                    clo_id: value,
                    topic: nextClo && (!current.topic || current.topic.startsWith('CLO'))
                        ? `${nextClo.code}: ${nextClo.description}`
                        : current.topic,
                };
            }
            return {
                ...current,
                [field]: value,
            };
        });
    };

    const updateDistribution = (level, value) => {
        const rawNum = Math.max(0, parseInt(value, 10) || 0);
        setForm((current) => {
            const curDist = current.distribution || { easy: 0, medium: 0, hard: 0 };
            const otherSum = Object.entries(curDist)
                .filter(([k]) => k !== level)
                .reduce((acc, [, v]) => acc + (Number(v) || 0), 0);
            const maxForThisLevel = Math.max(0, allowedMaxPerRequest - otherSum);
            const clampedNum = Math.min(rawNum, maxForThisLevel);
            const newDist = {
                ...curDist,
                [level]: clampedNum,
            };
            const newTotal = (newDist.easy || 0) + (newDist.medium || 0) + (newDist.hard || 0);
            return {
                ...current,
                distribution: newDist,
                count: Math.max(1, Math.min(newTotal, allowedMaxPerRequest)),
            };
        });
    };

    const handleCancelGenerate = () => {
        if (generateAbortRef.current) {
            generateAbortRef.current.abort();
            generateAbortRef.current = null;
        }
        setGenerating(false);
        toast.info('Đã dừng tiến trình tạo câu hỏi AI.');
    };

    const handleCancelExtract = (event) => {
        event?.stopPropagation();
        extractCancelRef.current = true;
        setExtracting(false);
        setExtractProgress(null);
        if (documentInputRef.current) documentInputRef.current.value = '';
        toast.info('Đã hủy trích xuất tệp tài liệu.');
    };

    const handleOverlayClick = (event) => {
        if (event.target !== event.currentTarget) return;
        if (generating) {
            return;
        }
        if (hasDrafts) {
            setShowCloseConfirm(true);
            return;
        }
        onClose();
    };

    const handleCloseButton = () => {
        if (generating) {
            handleCancelGenerate();
            return;
        }
        if (extracting) {
            handleCancelExtract();
            return;
        }
        if (hasDrafts) {
            setShowCloseConfirm(true);
            return;
        }
        onClose();
    };

    useEffect(() => {
        const handleKeyDown = (event) => {
            if (event.key === 'Escape') {
                if (showCloseConfirm) {
                    setShowCloseConfirm(false);
                } else if (hasDrafts) {
                    setShowCloseConfirm(true);
                } else if (!generating) {
                    onClose();
                }
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [hasDrafts, showCloseConfirm, generating, onClose]);

    const updateDraft = (tempId, patch) => setDrafts((current) => current.map((draft) => (
        draft.tempId === tempId ? { ...draft, ...patch } : draft
    )));

    const toggleMediaEditor = (tempId, mode) => {
        setMediaEditors((current) => ({
            ...current,
            [tempId]: current[tempId] === mode ? null : mode,
        }));
    };

    const handleUploadImage = (tempId, file) => {
        if (!file.type.startsWith('image/')) {
            toast.error('Vui lòng chọn tệp định dạng hình ảnh hợp lệ (PNG, JPG, SVG, WebP).');
            return;
        }
        if (file.size > 2 * 1024 * 1024) {
            toast.error('Dung lượng ảnh vượt quá giới hạn 2MB.');
            return;
        }

        const reader = new FileReader();
        reader.onload = (event) => {
            const dataUrl = event.target.result;
            const caption = file.name.replace(/\.[^/.]+$/, '');
            updateDraft(tempId, {
                imageUrl: dataUrl,
                visualHint: {
                    hasImage: true,
                    description: 'Hình ảnh tải lên từ máy tính',
                    suggestedCaption: caption,
                },
            });
            toast.success(`Đã đính kèm ảnh "${file.name}".`);
        };
        reader.onerror = () => {
            toast.error('Không thể đọc file ảnh. Vui lòng thử lại.');
        };
        reader.readAsDataURL(file);
    };

    const handleAddDefaultSvg = (tempId) => {
        const defaultSvg = `<svg viewBox="0 0 400 200" xmlns="http://www.w3.org/2000/svg">
  <rect x="5" y="5" width="390" height="190" rx="8" fill="#f8fafc" stroke="#cbd5e1" stroke-width="2"/>
  <circle cx="200" cy="100" r="45" fill="#3b82f6" fill-opacity="0.15" stroke="#2563eb" stroke-width="2"/>
  <text x="200" y="105" text-anchor="middle" font-size="14" fill="#1e293b" font-weight="600">Sơ đồ minh họa</text>
</svg>`;
        updateDraft(tempId, {
            svgDiagram: defaultSvg,
            visualHint: {
                hasImage: true,
                description: 'Sơ đồ vector SVG',
                suggestedCaption: 'Sơ đồ minh họa',
            },
        });
        setMediaEditors((current) => ({ ...current, [tempId]: 'svg' }));
    };

    const handleRemoveMedia = (tempId) => {
        updateDraft(tempId, {
            svgDiagram: null,
            imageUrl: null,
            visualHint: null,
        });
        setMediaEditors((current) => ({ ...current, [tempId]: null }));
    };
    const updateDraftOption = (tempId, optionIndex, optionText) => {
        setDrafts((current) => current.map((draft) => {
            if (draft.tempId !== tempId) return draft;
            return {
                ...draft,
                options: draft.options.map((option, index) => (
                    index === optionIndex ? { ...option, optionText } : option
                )),
            };
        }));
    };
    const setCorrectOption = (tempId, optionIndex) => {
        setDrafts((current) => current.map((draft) => {
            if (draft.tempId !== tempId) return draft;
            return {
                ...draft,
                options: draft.options.map((option, index) => ({
                    ...option,
                    isCorrect: index === optionIndex,
                })),
            };
        }));
    };

    const toggleCorrectOption = (tempId, optionIndex) => {
        setDrafts((current) => current.map((draft) => {
            if (draft.tempId !== tempId) return draft;
            return {
                ...draft,
                options: draft.options.map((option, index) => (
                    index === optionIndex ? { ...option, isCorrect: !option.isCorrect } : option
                )),
            };
        }));
    };

    const addDraftOption = (tempId) => {
        setDrafts((current) => current.map((draft) => {
            if (draft.tempId !== tempId || draft.options.length >= 6) return draft;
            return {
                ...draft,
                options: [...draft.options, { optionText: '', isCorrect: false }],
            };
        }));
    };

    const removeDraftOption = (tempId, optionIndex) => {
        setDrafts((current) => current.map((draft) => {
            if (draft.tempId !== tempId || draft.options.length <= 3) return draft;
            return {
                ...draft,
                options: draft.options.filter((_, idx) => idx !== optionIndex),
            };
        }));
    };

    const handleDocument = async (file) => {
        const validationError = validateDocumentFile(file);
        if (validationError) {
            toast.error(validationError);
            return;
        }

        extractCancelRef.current = false;
        setExtracting(true);
        setExtractProgress(null);
        try {
            const extractedText = await extractTextFromDocument(file, {
                maxChars: AI_CONTENT_LIMIT,
                onProgress: (progress) => {
                    if (!extractCancelRef.current) {
                        setExtractProgress(progress);
                    }
                },
                isCancelled: () => extractCancelRef.current,
            });
            if (extractCancelRef.current) return;
            if (extractedText.length < 50) {
                throw new Error('Không trích xuất đủ nội dung (tối thiểu 50 ký tự). PDF dạng ảnh cần OCR trước khi tải lên.');
            }
            const limitedText = extractedText.slice(0, AI_CONTENT_LIMIT);
            const tableCount = countMarkdownTables(limitedText);
            setSourceFile({ name: file.name, size: file.size, characters: limitedText.length, tableCount });
            update('sourceText', limitedText);
            const tableSuffix = tableCount > 0 ? ` (${tableCount} bảng biểu)` : '';
            if (extractedText.length > AI_CONTENT_LIMIT) {
                toast.warning(`Tài liệu dài hơn giới hạn ${formatNumber(AI_CONTENT_LIMIT)} ký tự; hệ thống đã giữ phần đầu${tableSuffix}.`);
            } else {
                toast.success(`Đã trích xuất ${formatNumber(limitedText.length)} ký tự${tableSuffix} từ ${file.name}.`);
            }
        } catch (error) {
            if (extractCancelRef.current) return;
            setSourceFile(null);
            toast.error(error.message || 'Không thể đọc tài liệu này.');
        } finally {
            if (!extractCancelRef.current) {
                setExtracting(false);
                setExtractProgress(null);
            }
            if (documentInputRef.current) documentInputRef.current.value = '';
        }
    };

    const handleGenerate = async (event) => {
        event?.preventDefault();
        if (!form.course_id) {
            toast.error('Vui lòng chọn học phần đào tạo trước khi sinh câu hỏi.');
            return;
        }
        if (form.sourceText.trim().length < 50) {
            toast.error('Nội dung tài liệu cần tối thiểu 50 ký tự để AI tạo câu hỏi.');
            return;
        }

        if (generateAbortRef.current) {
            generateAbortRef.current.abort();
        }
        const controller = new AbortController();
        generateAbortRef.current = controller;

        setGenerating(true);
        setProviderInfo(null);
        try {
            const safeCount = Math.max(1, Math.min(Number(form.count) || 5, allowedMaxPerRequest));
            const targetCloId = form.clo_id ? Number(form.clo_id) : undefined;
            const result = await api.generateQuestionsWithAI(
                {
                    categoryId: form.category_id ? Number(form.category_id) : undefined,
                    courseId: Number(form.course_id),
                    cloId: targetCloId,
                    topic: form.topic.trim(),
                    difficulty: form.difficulty,
                    distribution: form.difficulty === 'mixed' ? form.distribution : undefined,
                    questionType: form.questionType || 'auto',
                    language: form.language || 'auto',
                    questionCount: safeCount,
                    content: form.sourceText.trim(),
                },
                { signal: controller.signal }
            );
            if (controller.signal.aborted) return;
            const generated = result.questions || result.data || [];
            if (!generated.length) {
                toast.error('AI chưa trả về câu hỏi hợp lệ. Vui lòng thử lại với nội dung cụ thể hơn.');
                return;
            }
            const newDrafts = generated.map((question, index) => {
                const normalizedDraft = normalizeAIDraft(
                    question,
                    index,
                    form.difficulty === 'mixed' ? 'medium' : form.difficulty
                );
                if (selectedClo) {
                    return {
                        ...normalizedDraft,
                        cloId: Number(selectedClo.id),
                        cloCode: selectedClo.code,
                        bloomLevel: selectedClo.bloom_level || normalizedDraft.bloomLevel || 'understand',
                    };
                }
                if (targetCloId) {
                    return {
                        ...normalizedDraft,
                        cloId: targetCloId,
                    };
                }
                return normalizedDraft;
            });
            setGenPhase('done');
            await new Promise((resolve) => setTimeout(resolve, 260));
            if (controller.signal.aborted) return;
            setDrafts(newDrafts);
            setActiveStep('review');
            const newProvider = {
                provider: result.provider || result.meta?.provider,
                detectedLanguage: result.detectedLanguage,
                warning: result.warning,
            };
            setProviderInfo(newProvider);
            setRestoredFromCache(false);
            saveAiDraftsToStorage(newDrafts, form, newProvider);
            if (result.warning) {
                toast.warning(result.warning);
            } else {
                const duplicatesFound = generated.filter((q) => q.similarity?.status === 'duplicate').length;
                if (duplicatesFound > 0) {
                    toast.info(`Phát hiện ${duplicatesFound} câu có độ tương đồng cao với ngân hàng, bạn có thể kiểm tra kỹ trước khi lưu.`);
                }
                toast.success(result.message || `Đã sinh ${generated.length} câu hỏi AI thành công từ tài liệu.`);
            }
        } catch (error) {
            if (error?.name === 'AbortError' || controller.signal.aborted) {
                return;
            }
            toast.error(error.message || 'Không thể sinh câu hỏi bằng AI lúc này. Vui lòng thử lại sau.');
        } finally {
            if (generateAbortRef.current === controller) {
                generateAbortRef.current = null;
                setGenerating(false);
            }
        }
    };

    const handleRegenerateSingle = async (targetDraft, index) => {
        if (regeneratingTempId || saving) return;
        if (!form.course_id) {
            toast.error('Vui lòng chọn học phần đào tạo trước khi tạo lại câu hỏi.');
            return;
        }
        if (form.sourceText.trim().length < 50) {
            toast.error('Cần có nội dung tài liệu nguồn (tối thiểu 50 ký tự) để tạo lại câu hỏi. Hãy bấm "Quay lại nguồn" để nhập tài liệu.');
            return;
        }

        setRegeneratingTempId(targetDraft.tempId);
        try {
            const targetCloId = targetDraft.cloId
                ? Number(targetDraft.cloId)
                : (form.clo_id ? Number(form.clo_id) : undefined);
            const result = await api.generateQuestionsWithAI({
                categoryId: form.category_id ? Number(form.category_id) : undefined,
                courseId: Number(form.course_id),
                cloId: targetCloId,
                topic: form.topic.trim(),
                difficulty: targetDraft.difficulty || 'medium',
                questionType: targetDraft.questionType || 'auto',
                language: providerInfo?.detectedLanguage || form.language || 'auto',
                questionCount: 1,
                content: form.sourceText.trim(),
                excludeQuestions: drafts
                    .map((d) => String(d.questionText || '').trim())
                    .filter(Boolean)
                    .slice(0, 30),
            });
            const generated = result.questions || result.data || [];
            if (!generated.length) {
                toast.error('AI chưa tạo được câu thay thế phù hợp. Vui lòng thử lại.');
                return;
            }
            const matchedCloObj = targetCloId
                ? (clos.find((c) => Number(c.id) === Number(targetCloId)) || selectedClo)
                : selectedClo;
            let replacement = normalizeAIDraft(
                generated[0],
                index,
                targetDraft.difficulty || 'medium'
            );
            if (matchedCloObj) {
                replacement = {
                    ...replacement,
                    cloId: Number(matchedCloObj.id),
                    cloCode: matchedCloObj.code,
                    bloomLevel: matchedCloObj.bloom_level || replacement.bloomLevel || 'understand',
                };
            } else if (targetCloId) {
                replacement = {
                    ...replacement,
                    cloId: targetCloId,
                };
            }
            setDrafts((current) => current.map((item) => (
                item.tempId === targetDraft.tempId ? replacement : item
            )));
            toast.success(`Đã thay mới Câu ${index + 1} thành công.`);
        } catch (error) {
            toast.error(error.message || 'Không thể tạo lại câu hỏi lúc này.');
        } finally {
            setRegeneratingTempId(null);
        }
    };

    const handleSaveDrafts = async () => {
        if (!form.course_id) {
            toast.error('Vui lòng chọn học phần đào tạo trước khi lưu câu hỏi vào ngân hàng.');
            return;
        }
        const selectedDrafts = drafts.filter((draft) => draft.selected);
        if (!selectedDrafts.length) {
            toast.error('Vui lòng chọn ít nhất 1 câu hỏi để lưu.');
            return;
        }

        const firstInvalid = selectedDrafts.find((draft) => validateAIDraft(draft));
        if (firstInvalid) {
            toast.error(validateAIDraft(firstInvalid));
            return;
        }

        setSaving(true);
        try {
            const result = await api.bulkCreateQuestions({
                categoryId: form.category_id ? Number(form.category_id) : undefined,
                courseId: Number(form.course_id),
                topic: form.topic.trim(),
                questions: selectedDrafts.map((draft) => {
                    let questionText = draft.questionText.trim();
                    if (draft.svgDiagram && !questionText.includes('<svg') && !questionText.includes('```svg')) {
                        questionText = `${questionText}\n\n${draft.svgDiagram}`;
                    } else if (draft.imageUrl && !questionText.includes(draft.imageUrl)) {
                        const caption = draft.visualHint?.suggestedCaption || 'Hình minh họa';
                        questionText = `${questionText}\n\n![${caption}](${draft.imageUrl})`;
                    }

                    return {
                        questionType: draft.questionType || 'single_choice',
                        question_type: draft.questionType || 'single_choice',
                        questionText,
                        difficulty: draft.difficulty,
                        explanation: draft.explanation ? draft.explanation.trim() : '',
                        citation: draft.citation ? draft.citation.trim() : null,
                        visualHint: draft.visualHint || null,
                        svgDiagram: draft.svgDiagram || null,
                        imageUrl: draft.imageUrl || null,
                        courseId: draft.courseId || Number(form.course_id),
                        cloId: draft.cloId
                            ? Number(draft.cloId)
                            : (form.clo_id
                                ? Number(form.clo_id)
                                : (defaultCloId && defaultCloId !== 'all' && String(form.course_id) === String(resolvedDefaultCourseId)
                                    ? Number(defaultCloId)
                                    : undefined)),
                        bloomLevel: draft.bloomLevel || selectedClo?.bloom_level || defaultClo?.bloom_level || undefined,
                        options: draft.options.map((option) => ({
                            optionText: option.optionText.trim(),
                            isCorrect: !!option.isCorrect,
                        })),
                    };
                }),
            });
            toast.success(result.message || `Đã lưu ${selectedDrafts.length} câu hỏi vào ngân hàng.`);
            clearSavedAiDrafts();
            setDrafts([]);
            setActiveStep('source');
            setRestoredFromCache(false);
            onSaved();
        } catch (error) {
            toast.error(error.message);
        } finally {
            setSaving(false);
        }
    };


    return (
        <div className="qform-overlay" onClick={handleOverlayClick}>
            <div className="qform-modal aiq-modal aiq-modal--v3" role="dialog" aria-modal="true" aria-labelledby="aiq-modal-title">
                <div className="qform-modal__head aiq-head aiq-head--v3">
                    <div className="aiq-head__copy">
                        <div className="aiq-title-row">
                            <h2 id="aiq-modal-title">AI sinh câu hỏi</h2>
                            <span style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '5px',
                                padding: '3px 10px',
                                borderRadius: '999px',
                                background: '#f5f3ff',
                                color: '#6d28d9',
                                fontSize: '12px',
                                fontWeight: 700,
                                border: '1px solid #ddd6fe',
                            }}>
                                <Sparkles size={12} style={{ color: '#7c3aed' }} />
                                <span>Trợ lý học thuật</span>
                            </span>
                        </div>
                        <p>{reviewStep ? 'Kiểm tra, chỉnh sửa và chọn những câu muốn lưu vào ngân hàng.' : 'Tự động trích xuất và tạo câu hỏi trắc nghiệm từ văn bản hoặc tài liệu bài giảng của bạn.'}</p>
                    </div>
                    <div className="aiq-head__right">
                        <ol className="aiq-steps" aria-label="Tiến trình tạo câu hỏi">
                            <li
                                className={!reviewStep ? 'is-active' : 'is-complete'}
                                onClick={() => {
                                    if (!reviewStep) return;
                                    setOptionPreview(null);
                                    saveAiDraftsToStorage(drafts, form, providerInfo);
                                    setActiveStep('source');
                                }}
                                style={reviewStep ? { cursor: 'pointer' } : undefined}
                                title={reviewStep ? 'Quay lại bước Nguồn (giữ nguyên các câu nháp đã tạo)' : undefined}
                            >
                                <span>{reviewStep ? <Check size={12} /> : '1'}</span>Nguồn
                            </li>
                            <li
                                className={reviewStep ? 'is-active' : (hasDrafts ? 'is-complete' : '')}
                                onClick={() => {
                                    if (hasDrafts && !reviewStep) {
                                        setActiveStep('review');
                                    }
                                }}
                                style={hasDrafts && !reviewStep ? { cursor: 'pointer' } : undefined}
                                title={hasDrafts && !reviewStep ? `Mở lại ${drafts.length} câu hỏi nháp đã tạo` : undefined}
                            >
                                <span>2</span>{hasDrafts && !reviewStep ? `Kiểm tra (${drafts.length})` : 'Kiểm tra'}
                            </li>
                        </ol>
                        <button type="button" className="aiq-close" onClick={handleCloseButton} aria-label="Đóng">
                            <X size={19} />
                        </button>
                    </div>
                </div>

                {!reviewStep ? (
                    <form id="aiq-generate-form" className="qform-modal__body aiq-body aiq-body--generate" onSubmit={handleGenerate}>
                        {hasDrafts && (
                            <div
                                role="status"
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    gap: 10,
                                    flexWrap: 'wrap',
                                    padding: '10px 14px',
                                    marginBottom: 12,
                                    borderRadius: 10,
                                    background: '#eff6ff',
                                    border: '1px solid #bfdbfe',
                                    color: '#1e3a8a',
                                    fontSize: 13,
                                }}
                            >
                                <span>
                                    Đang lưu cục bộ <strong>{drafts.length} câu hỏi nháp</strong> vừa tạo. Bạn có thể xem/chỉnh lại tài liệu nguồn hoặc quay sang Bước 2 để tiếp tục kiểm tra &amp; lưu.
                                </span>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                                    <button
                                        type="button"
                                        onClick={() => setActiveStep('review')}
                                        style={{
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: 5,
                                            padding: '5px 11px',
                                            borderRadius: 7,
                                            border: '1px solid #2563eb',
                                            background: '#2563eb',
                                            color: '#ffffff',
                                            fontSize: 12,
                                            fontWeight: 700,
                                            cursor: 'pointer',
                                        }}
                                    >
                                        <span>Quay lại kiểm tra ({drafts.length} câu)</span>
                                        <ChevronRight size={14} />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            clearSavedAiDrafts();
                                            setDrafts([]);
                                            setProviderInfo(null);
                                            setRestoredFromCache(false);
                                        }}
                                        style={{
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: 4,
                                            padding: '5px 10px',
                                            borderRadius: 7,
                                            border: '1px solid #fecaca',
                                            background: '#ffffff',
                                            color: '#dc2626',
                                            fontSize: 12,
                                            fontWeight: 600,
                                            cursor: 'pointer',
                                        }}
                                    >
                                        <Trash2 size={13} />
                                        <span>Xóa nháp</span>
                                    </button>
                                </div>
                            </div>
                        )}
                        <div className="aiq-form-grid aiq-form-grid--v3">
                            <div className="aiq-form-row aiq-form-row--top">
                                <div className="qform-field">
                                    <label htmlFor="aiq-course">Học phần đào tạo *</label>
                                    <select
                                        id="aiq-course"
                                        value={form.course_id}
                                        onChange={(event) => update('course_id', event.target.value)}
                                        required
                                    >
                                        <option value="">-- Chọn học phần đào tạo --</option>
                                        {courses.map((course) => (
                                            <option key={course.id} value={course.id}>[{course.code}] {course.name}</option>
                                        ))}
                                    </select>
                                </div>
                                <div className="qform-field">
                                    <label htmlFor="aiq-clo">Chuẩn đầu ra (CLO) mục tiêu</label>
                                    <select
                                        id="aiq-clo"
                                        value={form.clo_id || ''}
                                        onChange={(event) => update('clo_id', event.target.value)}
                                        disabled={!form.course_id}
                                    >
                                        <option value="">-- Tất cả CLO học phần --</option>
                                        {clos.map((c) => (
                                            <option key={c.id} value={c.id}>
                                                {c.code} — {c.description}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div className="qform-field">
                                    <label htmlFor="aiq-question-type">Loại câu hỏi *</label>
                                    <select id="aiq-question-type" value={form.questionType || 'auto'} onChange={(event) => update('questionType', event.target.value)}>
                                        <option value="auto">Tự động (Đa dạng)</option>
                                        <option value="single_choice">Một đáp án</option>
                                        <option value="multiple_choice">Nhiều đáp án</option>
                                        <option value="true_false">Đúng / Sai</option>
                                        <option value="fill_blank">Điền từ khuyết</option>
                                    </select>
                                </div>
                            </div>

                            <div className="aiq-form-row aiq-form-row--bottom">
                                <div className="qform-field">
                                    <label htmlFor="aiq-difficulty">Độ khó *</label>
                                    <select id="aiq-difficulty" value={form.difficulty} onChange={(event) => update('difficulty', event.target.value)}>
                                        <option value="mixed">Đủ 3 mức độ trong CLO (Dễ / Trung bình / Khó)</option>
                                        <option value="easy">Dễ (100% câu dễ)</option>
                                        <option value="medium">Trung bình (100% câu vừa)</option>
                                        <option value="hard">Khó (100% câu nâng cao)</option>
                                    </select>
                                </div>
                                <div className="qform-field">
                                    <label htmlFor="aiq-language">Ngôn ngữ</label>
                                    <select id="aiq-language" value={form.language || 'auto'} onChange={(event) => update('language', event.target.value)}>
                                        <option value="auto">Tự động nhận diện</option>
                                        <option value="vi">Tiếng Việt</option>
                                        <option value="en">Tiếng Anh (English)</option>
                                    </select>
                                </div>
                                <div className="qform-field">
                                    <label htmlFor="aiq-count">Số câu *</label>
                                    <input id="aiq-count" type="number" min="1" max={allowedMaxPerRequest} value={form.count} onChange={(event) => update('count', event.target.value)} />
                                </div>
                            </div>
                        </div>

                        {form.difficulty === 'mixed' && (
                            <div className="aiq-distribution-card aiq-distribution-card--compact">
                                <span className="aiq-distribution-card__title">
                                    <Sparkles size={13} style={{ color: '#6366f1', flexShrink: 0 }} />
                                    <span>Ma trận độ khó{selectedClo ? ` (${selectedClo.code})` : ''} · {form.count} câu:</span>
                                </span>
                                <div className="aiq-distribution-inputs">
                                    <label className="aiq-dist-pill is-easy">
                                        <span className="aiq-dist-dot" />
                                        <span>Dễ</span>
                                        <input
                                            type="number"
                                            min="0"
                                            max={allowedMaxPerRequest}
                                            aria-label="Số câu Dễ"
                                            value={form.distribution?.easy ?? 0}
                                            onChange={(e) => updateDistribution('easy', e.target.value)}
                                        />
                                    </label>
                                    <label className="aiq-dist-pill is-medium">
                                        <span className="aiq-dist-dot" />
                                        <span>Trung bình</span>
                                        <input
                                            type="number"
                                            min="0"
                                            max={allowedMaxPerRequest}
                                            aria-label="Số câu Trung bình"
                                            value={form.distribution?.medium ?? 0}
                                            onChange={(e) => updateDistribution('medium', e.target.value)}
                                        />
                                    </label>
                                    <label className="aiq-dist-pill is-hard">
                                        <span className="aiq-dist-dot" />
                                        <span>Khó</span>
                                        <input
                                            type="number"
                                            min="0"
                                            max={allowedMaxPerRequest}
                                            aria-label="Số câu Khó"
                                            value={form.distribution?.hard ?? 0}
                                            onChange={(e) => updateDistribution('hard', e.target.value)}
                                        />
                                    </label>
                                </div>
                            </div>
                        )}

                        <div className="aiq-source-layout">
                            <div className="qform-field aiq-source-field">
                                <div className="aiq-label-row">
                                    <label htmlFor="aiq-source">Nội dung tài liệu / bài giảng *</label>
                                    <span>{formatNumber(form.sourceText.length)}/{formatNumber(AI_CONTENT_LIMIT)}</span>
                                </div>
                                <textarea
                                    id="aiq-source"
                                    value={form.sourceText}
                                    onChange={(event) => update('sourceText', event.target.value.slice(0, AI_CONTENT_LIMIT))}
                                    rows="4"
                                    placeholder="Dán giáo trình, ghi chú bài giảng hoặc nội dung cần tạo câu hỏi..."
                                />
                            </div>

                            <div className="aiq-document-panel">
                                <div>
                                    <strong>Tải tài liệu</strong>
                                    <span>Trích xuất ngay trên thiết bị</span>
                                </div>
                                <input
                                    ref={documentInputRef}
                                    type="file"
                                    accept={DOCUMENT_ACCEPT}
                                    hidden
                                    onChange={(event) => handleDocument(event.target.files?.[0])}
                                />
                                <div
                                    className={`aiq-document-drop ${dragActive ? 'is-dragging' : ''} ${sourceFile ? 'has-file' : ''}`}
                                    role="button"
                                    tabIndex={0}
                                    onClick={() => documentInputRef.current?.click()}
                                    onKeyDown={(event) => {
                                        if (event.key === 'Enter' || event.key === ' ') documentInputRef.current?.click();
                                    }}
                                    onDragEnter={(event) => { event.preventDefault(); setDragActive(true); }}
                                    onDragOver={(event) => event.preventDefault()}
                                    onDragLeave={(event) => { event.preventDefault(); setDragActive(false); }}
                                    onDrop={(event) => {
                                        event.preventDefault();
                                        setDragActive(false);
                                        handleDocument(event.dataTransfer.files?.[0]);
                                    }}
                                    aria-label="Tải tài liệu TXT, PDF hoặc DOCX"
                                >
                                    {extracting ? (
                                        <>
                                            <Loader2 size={24} className="teacher-spin" />
                                            <strong>Đang trích xuất tài liệu...</strong>
                                            <span>
                                                {extractProgress?.totalPages
                                                    ? `Đang đọc trang ${extractProgress.currentPage}/${extractProgress.totalPages} (${formatNumber(extractProgress.extractedChars || 0)} ký tự)`
                                                    : 'Đang tách văn bản từ tệp đã chọn'}
                                            </span>
                                            <button
                                                type="button"
                                                onClick={handleCancelExtract}
                                                style={{
                                                    marginTop: 6,
                                                    padding: '4px 12px',
                                                    borderRadius: 6,
                                                    border: '1px solid #fecaca',
                                                    background: '#fef2f2',
                                                    color: '#dc2626',
                                                    fontSize: 12,
                                                    fontWeight: 700,
                                                    cursor: 'pointer',
                                                }}
                                            >
                                                Dừng trích xuất
                                            </button>
                                        </>
                                    ) : sourceFile ? (
                                        <>
                                            <FileText size={24} />
                                            <strong>{sourceFile.name}</strong>
                                            <span>
                                                {formatNumber(sourceFile.characters)} ký tự đã đọc
                                                {sourceFile.tableCount > 0 ? ` · ${sourceFile.tableCount} bảng` : ''}
                                            </span>
                                            <button
                                                type="button"
                                                onClick={(event) => {
                                                    event.stopPropagation();
                                                    setSourceFile(null);
                                                    update('sourceText', '');
                                                    if (documentInputRef.current) documentInputRef.current.value = '';
                                                }}
                                            >
                                                Bỏ tệp
                                            </button>
                                        </>
                                    ) : (
                                        <>
                                            <CloudUpload size={26} />
                                            <strong>Kéo thả hoặc chọn tệp</strong>
                                            <span>TXT, PDF văn bản, DOCX · tối đa 10MB</span>
                                        </>
                                    )}
                                </div>
                            </div>
                        </div>

                        {generating && (
                            <div
                                role="status"
                                aria-live="polite"
                                style={{
                                    marginTop: 2,
                                    padding: '8px 12px',
                                    borderRadius: 10,
                                    background: genPhase === 'done'
                                        ? 'linear-gradient(90deg, #ecfdf5 0%, #f0fdf4 100%)'
                                        : 'linear-gradient(90deg, #eef2ff 0%, #f5f3ff 100%)',
                                    border: `1px solid ${genPhase === 'done' ? '#86efac' : '#c7d2fe'}`,
                                    display: 'grid',
                                    gap: 6,
                                }}
                            >
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 13, fontWeight: 700, color: genPhase === 'done' ? '#15803d' : '#3730a3' }}>
                                        {genPhase === 'done'
                                            ? <Check size={15} />
                                            : <Loader2 size={15} className="teacher-spin" />}
                                        {genPhase === 'context'
                                            ? 'Bước 1/3: Đang trích xuất & phân đoạn ngữ cảnh tài liệu...'
                                            : genPhase === 'generating'
                                                ? 'Bước 2/3: Gemini AI đang biên soạn câu hỏi theo chuẩn CLO...'
                                                : genPhase === 'verifying'
                                                    ? 'Bước 3/3: Đang kiểm định học thuật, đối chiếu căn cứ & rà trùng...'
                                                    : 'Hoàn tất 3/3 bước kiểm định! Đang mở danh sách câu hỏi...'}
                                    </span>
                                    <span style={{ fontSize: 12, fontWeight: 600, color: genPhase === 'done' ? '#15803d' : '#4f46e5' }}>
                                        {genPhase === 'done' ? 'Hoàn tất' : `Đã xử lý ${genElapsedSec}s`}
                                    </span>
                                </div>
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
                                    {[
                                        {
                                            label: '1. Ngữ cảnh',
                                            active: true,
                                            done: genPhase === 'generating' || genPhase === 'verifying' || genPhase === 'done',
                                        },
                                        {
                                            label: '2. Sinh câu hỏi',
                                            active: genPhase === 'generating' || genPhase === 'verifying' || genPhase === 'done',
                                            done: genPhase === 'verifying' || genPhase === 'done',
                                        },
                                        {
                                            label: '3. Kiểm định & Rà trùng',
                                            active: genPhase === 'verifying' || genPhase === 'done',
                                            done: genPhase === 'done',
                                        },
                                    ].map((stage) => (
                                        <div
                                            key={stage.label}
                                            style={{
                                                padding: '4px 8px',
                                                borderRadius: 8,
                                                fontSize: 11.5,
                                                fontWeight: stage.active ? 700 : 500,
                                                background: stage.done ? '#dcfce7' : stage.active ? '#ffffff' : 'rgba(255,255,255,0.55)',
                                                color: stage.done ? '#15803d' : stage.active ? '#4338ca' : '#64748b',
                                                border: `1px solid ${stage.done ? '#86efac' : stage.active ? '#a5b4fc' : '#e2e8f0'}`,
                                                textAlign: 'center',
                                                transition: 'all 0.2s ease',
                                            }}
                                        >
                                            {stage.done ? '✓ ' : ''}{stage.label}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </form>
                ) : (
                    <div className="qform-modal__body aiq-body aiq-body--review">
                        <div className="aiq-review-summary">
                            <div>
                                <div className="aiq-review-summary__title-row">
                                    <strong>{drafts.length} câu hỏi nháp</strong>
                                    {duplicateCount > 0 && (
                                        <span className="aiq-summary-pill aiq-summary-pill--duplicate" title="Có câu hỏi trùng lặp cao với ngân hàng">
                                            <AlertTriangle size={12} /> {duplicateCount} câu trùng
                                        </span>
                                    )}
                                    {similarCount > 0 && (
                                        <span className="aiq-summary-pill aiq-summary-pill--similar" title="Có câu hỏi tương tự với ngân hàng">
                                            <Info size={12} /> {similarCount} câu tương tự
                                        </span>
                                    )}
                                    {verifiedCount > 0 && (
                                        <span
                                            className="aiq-summary-pill"
                                            style={{ background: '#ecfdf5', color: '#047857', border: '1px solid #a7f3d0', fontWeight: 650 }}
                                            title="Số câu hỏi đã được đối chiếu bám sát nội dung tài liệu nguồn"
                                        >
                                            <Check size={12} /> {verifiedCount}/{drafts.length} bám tài liệu
                                        </span>
                                    )}
                                    {partialGroundingCount > 0 && (
                                        <span
                                            className="aiq-summary-pill"
                                            style={{ background: '#f0f9ff', color: '#0369a1', border: '1px solid #bae6fd', fontWeight: 650 }}
                                            title="Các câu khớp một phần ngữ cảnh tài liệu — xem thẻ có nhãn Bám một phần bên dưới"
                                        >
                                            <Info size={12} /> {partialGroundingCount} bám một phần
                                        </span>
                                    )}
                                    {unverifiedCount > 0 && (
                                        <span
                                            className="aiq-summary-pill"
                                            style={{ background: '#fffbeb', color: '#b45309', border: '1px solid #fde68a', fontWeight: 650 }}
                                            title="Các câu chưa khớp trực tiếp căn cứ trong tài liệu nguồn — nên đối chiếu lại"
                                        >
                                            <AlertTriangle size={12} /> {unverifiedCount} cần soi căn cứ
                                        </span>
                                    )}
                                </div>
                                <span>Đã chọn {selectedCount} câu để lưu</span>
                            </div>
                            <div className="aiq-review-summary__meta">
                                {providerInfo?.provider && (
                                    <span className="aiq-provider aiq-provider--gemini">
                                        Gemini AI
                                    </span>
                                )}
                                {providerInfo?.detectedLanguage === 'en' && (
                                    <span className="aiq-summary-pill" style={{ background: '#e0e7ff', color: '#3730a3', border: '1px solid #c7d2fe' }}>
                                        🇬🇧 Tiếng Anh
                                    </span>
                                )}
                                <label className="aiq-select-all">
                                    <input
                                        type="checkbox"
                                        checked={allSelected}
                                        onChange={(event) => setDrafts((current) => current.map((draft) => ({ ...draft, selected: event.target.checked })))}
                                    />
                                    Chọn tất cả
                                </label>
                            </div>
                        </div>

                        {providerInfo?.warning && (
                            <div className="aiq-warning">{providerInfo.warning} Vui lòng kiểm tra lại nội dung trước khi lưu.</div>
                        )}

                        {restoredFromCache && (
                            <div className="aiq-restored-banner" role="status">
                                <div className="aiq-restored-banner__content">
                                    <Sparkles size={15} className="aiq-restored-banner__icon" />
                                    <span>
                                        <strong>Đã tự động khôi phục {drafts.length} câu hỏi AI</strong> từ phiên soạn trước để bạn tiếp tục biên tập.
                                    </span>
                                </div>
                                <button
                                    type="button"
                                    className="aiq-restored-banner__discard-btn"
                                    onClick={() => {
                                        clearSavedAiDrafts();
                                        setDrafts([]);
                                        setProviderInfo(null);
                                        setRestoredFromCache(false);
                                    }}
                                    title="Hủy các câu hỏi nháp này để quay lại tạo mới"
                                >
                                    <Trash2 size={13} />
                                    <span>Hủy bản nháp</span>
                                </button>
                            </div>
                        )}

                        <div className="aiq-draft-list aiq-draft-list--editable">
                            {drafts.map((draft, index) => (
                                <article className={`aiq-draft-card aiq-draft-card--edit ${!draft.selected ? 'is-muted' : ''}`} key={draft.tempId}>
                                    <div className="aiq-draft-card__head">
                                        <div className="aiq-draft-card__head-left">
                                            <label className="aiq-check">
                                                <input
                                                    type="checkbox"
                                                    checked={draft.selected}
                                                    onChange={(event) => updateDraft(draft.tempId, { selected: event.target.checked })}
                                                />
                                                <span>Câu {index + 1}</span>
                                            </label>
                                            <span className={`aiq-type-badge aiq-type-badge--${draft.questionType || 'single_choice'}`} title={`Định dạng: ${QUESTION_TYPE_LABELS[draft.questionType] || 'Một đáp án'}`}>
                                                {QUESTION_TYPE_LABELS[draft.questionType] || 'Một đáp án'}
                                            </span>
                                            {draft.similarity?.status === 'duplicate' && (
                                                <span className="aiq-similarity-tag aiq-similarity-tag--duplicate" title={`Trùng lặp ${Math.round(draft.similarity.score * 100)}%`}>
                                                    <AlertTriangle size={11} strokeWidth={2.5} /> Trùng {Math.round(draft.similarity.score * 100)}%
                                                </span>
                                            )}
                                            {draft.similarity?.status === 'similar' && (
                                                <span className="aiq-similarity-tag aiq-similarity-tag--similar" title={`Tương tự ${Math.round(draft.similarity.score * 100)}%`}>
                                                    <Info size={11} strokeWidth={2.5} /> Tương tự {Math.round(draft.similarity.score * 100)}%
                                                </span>
                                            )}
                                            {draft.grounding?.status === 'partial' && (
                                                <span
                                                    className="aiq-summary-pill"
                                                    style={{ background: '#f0f9ff', color: '#0369a1', border: '1px solid #bae6fd', fontWeight: 650 }}
                                                    title={`Khớp một phần với tài liệu nguồn (${Math.round((draft.grounding.score || 0) * 100)}%) — nên đối chiếu nhanh trích dẫn`}
                                                >
                                                    <Info size={11} strokeWidth={2.5} /> Bám một phần
                                                </span>
                                            )}
                                            {draft.grounding?.status === 'unverified' && (
                                                <span
                                                    className="aiq-summary-pill"
                                                    style={{ background: '#fffbeb', color: '#b45309', border: '1px solid #fde68a', fontWeight: 650 }}
                                                    title={`Độ khớp căn cứ thấp (${Math.round((draft.grounding.score || 0) * 100)}%) — giảng viên nên đối chiếu lại với tài liệu gốc`}
                                                >
                                                    <AlertTriangle size={11} strokeWidth={2.5} /> Cần soi căn cứ
                                                </span>
                                            )}
                                        </div>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                            {clos.length > 0 && (
                                                <select
                                                    aria-label={`Chuẩn đầu ra CLO câu ${index + 1}`}
                                                    value={draft.cloId || form.clo_id || ''}
                                                    onChange={(event) => {
                                                        const nextCloId = event.target.value ? Number(event.target.value) : null;
                                                        const matchedClo = clos.find((c) => Number(c.id) === Number(nextCloId));
                                                        updateDraft(draft.tempId, {
                                                            cloId: nextCloId,
                                                            cloCode: matchedClo?.code || null,
                                                            bloomLevel: matchedClo?.bloom_level || '',
                                                        });
                                                    }}
                                                    title="Chuẩn đầu ra (CLO) — bậc Bloom tự động kế thừa"
                                                    style={{ fontSize: '12px', padding: '4px 8px', borderRadius: '6px', border: '1px solid #cbd5e1', fontWeight: 600 }}
                                                >
                                                    <option value="">-- CLO --</option>
                                                    {clos.map((c) => {
                                                        const bInfo = c.bloom_level ? getBloomInfo(c.bloom_level) : null;
                                                        return (
                                                            <option key={c.id} value={c.id}>
                                                                {c.code}{bInfo ? ` (${bInfo.shortLabel || bInfo.label})` : ''}
                                                            </option>
                                                        );
                                                    })}
                                                </select>
                                            )}
                                            <select aria-label={`Độ khó câu ${index + 1}`} value={draft.difficulty} onChange={(event) => updateDraft(draft.tempId, { difficulty: event.target.value })}>
                                                <option value="easy">Dễ</option>
                                                <option value="medium">Trung bình</option>
                                                <option value="hard">Khó</option>
                                            </select>
                                            <button
                                                type="button"
                                                className={`aiq-regen-btn ${regeneratingTempId === draft.tempId ? 'is-loading' : ''}`}
                                                onClick={() => handleRegenerateSingle(draft, index)}
                                                disabled={Boolean(regeneratingTempId) || saving}
                                                aria-label={`Tạo lại câu ${index + 1}`}
                                                title="Tạo lại riêng câu hỏi này bằng AI (giữ nguyên các câu khác)"
                                            >
                                                <RefreshCw size={13} className={regeneratingTempId === draft.tempId ? 'teacher-spin' : ''} />
                                                <span>{regeneratingTempId === draft.tempId ? 'Đang tạo...' : 'Tạo lại'}</span>
                                            </button>
                                            <button
                                                type="button"
                                                className="aiq-remove-btn"
                                                onClick={() => {
                                                    setDrafts((current) => {
                                                        const next = current.filter((item) => item.tempId !== draft.tempId);
                                                        if (next.length === 0) {
                                                            clearSavedAiDrafts();
                                                            setProviderInfo(null);
                                                            setRestoredFromCache(false);
                                                            setActiveStep('source');
                                                        }
                                                        return next;
                                                    });
                                                }}
                                                aria-label={`Xóa câu ${index + 1}`}
                                            >
                                                <X size={15} />
                                            </button>
                                        </div>
                                    </div>

                                    {draft.similarity?.status === 'duplicate' && (
                                        <div className="aiq-similarity-banner aiq-similarity-banner--duplicate" role="alert">
                                            <AlertTriangle size={15} className="aiq-similarity-banner__icon" />
                                            <div className="aiq-similarity-banner__body">
                                                <div className="aiq-similarity-banner__title">
                                                    Phát hiện trùng lặp {Math.round(draft.similarity.score * 100)}%{' '}
                                                    {draft.similarity.matchType === 'answer'
                                                        ? '(trùng đáp án đúng) '
                                                        : draft.similarity.matchType === 'stem_and_answer'
                                                            ? '(trùng cả câu hỏi & đáp án) '
                                                            : ''}
                                                    {draft.similarity.matchSource === 'batch' ? 'với câu hỏi khác trong cùng đợt' : 'với câu hỏi trong ngân hàng'}
                                                </div>
                                                {draft.similarity.matchedContent && (
                                                    <div className="aiq-similarity-banner__match">
                                                        <strong>Câu gốc:</strong> "{draft.similarity.matchedContent}"
                                                    </div>
                                                )}
                                                {draft.similarity.matchedAnswer && (
                                                    <div className="aiq-similarity-banner__match">
                                                        <strong>Đáp án trùng:</strong> "{draft.similarity.matchedAnswer}"
                                                    </div>
                                                )}
                                                <div className="aiq-similarity-banner__hint">
                                                    Đã tự động bỏ chọn câu này. Bạn có thể tích chọn lại nếu vẫn muốn lưu.
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    {draft.similarity?.status === 'similar' && (
                                        <div className="aiq-similarity-banner aiq-similarity-banner--similar">
                                            <Info size={15} className="aiq-similarity-banner__icon" />
                                            <div className="aiq-similarity-banner__body">
                                                <div className="aiq-similarity-banner__title">
                                                    Tương tự {Math.round(draft.similarity.score * 100)}%{' '}
                                                    {draft.similarity.matchType === 'answer'
                                                        ? '(trùng đáp án đúng) '
                                                        : draft.similarity.matchType === 'stem_and_answer'
                                                            ? '(tương đồng câu hỏi & đáp án) '
                                                            : ''}
                                                    {draft.similarity.matchSource === 'batch' ? 'với câu hỏi khác trong cùng đợt' : 'với câu hỏi trong ngân hàng'}
                                                </div>
                                                {draft.similarity.matchedContent && (
                                                    <div className="aiq-similarity-banner__match">
                                                        <strong>Câu gốc:</strong> "{draft.similarity.matchedContent}"
                                                    </div>
                                                )}
                                                {draft.similarity.matchedAnswer && (
                                                    <div className="aiq-similarity-banner__match">
                                                        <strong>Đáp án trùng:</strong> "{draft.similarity.matchedAnswer}"
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    )}

                                    <textarea
                                        className="aiq-question-input"
                                        aria-label={`Nội dung câu ${index + 1}`}
                                        value={draft.questionText}
                                        onChange={(event) => updateDraft(draft.tempId, { questionText: event.target.value })}
                                        rows={draft.questionText.includes('\n') ? Math.min(8, Math.max(3, draft.questionText.split('\n').length + 1)) : 2}
                                    />

                                    {hasRichContent(draft.questionText) && (
                                        <div className="aiq-math-preview">
                                            <span className="aiq-math-preview__label">
                                                <Sigma size={13} />
                                                <span>Xem trước công thức & nội dung:</span>
                                            </span>
                                            <div className="aiq-math-preview__body">
                                                <MathRenderer content={draft.questionText} />
                                            </div>
                                        </div>
                                    )}

                                    {/* Khối Minh họa & Sơ đồ SVG (Pha 4) */}
                                    {(draft.visualHint?.hasImage || draft.svgDiagram || draft.imageUrl) ? (
                                        <div className="aiq-visual-box">
                                            <div className="aiq-visual-box__head">
                                                <div className="aiq-visual-box__title">
                                                    <ImageIcon size={14} className="aiq-visual-icon" />
                                                    <strong>Minh họa & Sơ đồ</strong>
                                                    {draft.svgDiagram ? (
                                                        <span className="aiq-visual-badge aiq-visual-badge--svg">Vector SVG</span>
                                                    ) : draft.imageUrl ? (
                                                        <span className="aiq-visual-badge aiq-visual-badge--img">Hình ảnh</span>
                                                    ) : (
                                                        <span className="aiq-visual-badge aiq-visual-badge--hint">Gợi ý AI</span>
                                                    )}
                                                </div>
                                                <div className="aiq-visual-box__actions">
                                                    <button
                                                        type="button"
                                                        className={`aiq-visual-btn ${mediaEditors[draft.tempId] === 'svg' ? 'is-active' : ''}`}
                                                        onClick={() => toggleMediaEditor(draft.tempId, 'svg')}
                                                        title="Chỉnh sửa mã SVG"
                                                    >
                                                        <Code size={13} />
                                                        <span>{draft.svgDiagram ? 'Sửa mã SVG' : 'Thêm sơ đồ SVG'}</span>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className={`aiq-visual-btn ${mediaEditors[draft.tempId] === 'image' ? 'is-active' : ''}`}
                                                        onClick={() => toggleMediaEditor(draft.tempId, 'image')}
                                                        title="Đổi URL hoặc chú thích ảnh"
                                                    >
                                                        <LinkIcon size={13} />
                                                        <span>{draft.imageUrl ? 'Sửa ảnh / URL' : 'Dán URL ảnh'}</span>
                                                    </button>
                                                    <label className="aiq-visual-btn aiq-visual-btn--upload" title="Tải ảnh minh họa từ máy tính (tối đa 2MB)">
                                                        <Upload size={13} />
                                                        <span>Tải ảnh lên</span>
                                                        <input
                                                            type="file"
                                                            accept="image/*"
                                                            className="sr-only"
                                                            onChange={(e) => {
                                                                const file = e.target.files?.[0];
                                                                if (file) handleUploadImage(draft.tempId, file);
                                                                e.target.value = '';
                                                            }}
                                                        />
                                                    </label>
                                                    <button
                                                        type="button"
                                                        className="aiq-visual-btn aiq-visual-btn--danger"
                                                        onClick={() => handleRemoveMedia(draft.tempId)}
                                                        title="Xóa minh họa này"
                                                    >
                                                        <Trash2 size={13} />
                                                        <span>Xóa</span>
                                                    </button>
                                                </div>
                                            </div>

                                            {draft.visualHint?.description && (
                                                <p className="aiq-visual-desc">
                                                    <strong>Gợi ý hình ảnh:</strong> {draft.visualHint.description}
                                                </p>
                                            )}

                                            {/* Live Preview của Sơ đồ SVG hoặc Ảnh */}
                                            {draft.svgDiagram ? (
                                                <div className="aiq-visual-preview">
                                                    <SvgRenderer svg={draft.svgDiagram} caption={draft.visualHint?.suggestedCaption} />
                                                </div>
                                            ) : draft.imageUrl ? (
                                                <div className="aiq-visual-preview">
                                                    <figure className="aiq-img-figure">
                                                        <img src={draft.imageUrl} alt={draft.visualHint?.suggestedCaption || 'Hình minh họa'} />
                                                        {draft.visualHint?.suggestedCaption && (
                                                            <figcaption>{draft.visualHint.suggestedCaption}</figcaption>
                                                        )}
                                                    </figure>
                                                </div>
                                            ) : null}

                                            {/* Trình soạn thảo mã SVG trực tiếp */}
                                            {mediaEditors[draft.tempId] === 'svg' && (
                                                <div className="aiq-media-editor aiq-media-editor--svg">
                                                    <div className="aiq-media-editor__head">
                                                        <label htmlFor={`svg-code-${draft.tempId}`}>
                                                            <Code size={13} />
                                                            <span>Mã nguồn Vector SVG (chuẩn XML với viewBox):</span>
                                                        </label>
                                                        <button
                                                            type="button"
                                                            className="aiq-btn-xs"
                                                            onClick={() => handleAddDefaultSvg(draft.tempId)}
                                                            title="Tải mẫu SVG cơ bản"
                                                        >
                                                            Khôi phục mẫu SVG
                                                        </button>
                                                    </div>
                                                    <textarea
                                                        id={`svg-code-${draft.tempId}`}
                                                        className="aiq-svg-code-input"
                                                        value={draft.svgDiagram || ''}
                                                        onChange={(e) => updateDraft(draft.tempId, { svgDiagram: e.target.value })}
                                                        placeholder="<svg viewBox=&quot;0 0 400 200&quot; xmlns=&quot;http://www.w3.org/2000/svg&quot;>&#10;  <!-- Vẽ hình tại đây -->&#10;</svg>"
                                                        rows="6"
                                                        spellCheck="false"
                                                    />
                                                    <input
                                                        type="text"
                                                        className="aiq-caption-input"
                                                        value={draft.visualHint?.suggestedCaption || ''}
                                                        onChange={(e) => updateDraft(draft.tempId, {
                                                            visualHint: {
                                                                ...(draft.visualHint || { hasImage: true, description: '' }),
                                                                suggestedCaption: e.target.value,
                                                            },
                                                        })}
                                                        placeholder="Chú thích dưới sơ đồ (tùy chọn)..."
                                                    />
                                                </div>
                                            )}

                                            {/* Trình nhập link ảnh và chú thích */}
                                            {mediaEditors[draft.tempId] === 'image' && (
                                                <div className="aiq-media-editor aiq-media-editor--image">
                                                    <label htmlFor={`img-url-${draft.tempId}`}>Đường dẫn hình ảnh (URL):</label>
                                                    <input
                                                        id={`img-url-${draft.tempId}`}
                                                        type="url"
                                                        className="aiq-url-input"
                                                        value={draft.imageUrl || ''}
                                                        onChange={(e) => updateDraft(draft.tempId, {
                                                            imageUrl: e.target.value,
                                                            visualHint: {
                                                                ...(draft.visualHint || { hasImage: true, description: '' }),
                                                                hasImage: true,
                                                            },
                                                        })}
                                                        placeholder="https://example.com/hinh-anh.png hoặc https://..."
                                                     />
                                                    <input
                                                        type="text"
                                                        className="aiq-caption-input"
                                                        value={draft.visualHint?.suggestedCaption || ''}
                                                        onChange={(e) => updateDraft(draft.tempId, {
                                                            visualHint: {
                                                                ...(draft.visualHint || { hasImage: true, description: '' }),
                                                                suggestedCaption: e.target.value,
                                                            },
                                                        })}
                                                        placeholder="Chú thích ảnh (tùy chọn)..."
                                                    />
                                                </div>
                                            )}
                                        </div>
                                    ) : (
                                        <div className="aiq-visual-toolbar">
                                            <button
                                                type="button"
                                                className="aiq-add-visual-btn"
                                                onClick={() => handleAddDefaultSvg(draft.tempId)}
                                            >
                                                <PlusCircle size={13} />
                                                <span>Thêm sơ đồ SVG</span>
                                            </button>
                                            <button
                                                type="button"
                                                className="aiq-add-visual-btn"
                                                onClick={() => {
                                                    updateDraft(draft.tempId, {
                                                        visualHint: { hasImage: true, description: 'Hình ảnh đính kèm', suggestedCaption: '' },
                                                    });
                                                    toggleMediaEditor(draft.tempId, 'image');
                                                }}
                                            >
                                                <ImageIcon size={13} />
                                                <span>Đính kèm hình ảnh</span>
                                            </button>
                                        </div>
                                    )}

                                    {draft.citation && (
                                        <div className="aiq-citation" title="Căn cứ trích dẫn từ tài liệu nguồn">
                                            <BookOpen size={13} className="aiq-citation__icon" />
                                            <div className="aiq-citation__body">
                                                <span className="aiq-citation__label">Căn cứ trích dẫn:</span>
                                                <span className="aiq-citation__text">"{draft.citation}"</span>
                                            </div>
                                        </div>
                                    )}

                                    {draft.questionType === 'fill_blank' ? (
                                        <div className="aiq-blank-box">
                                            <div className="aiq-blank-field">
                                                <span className="aiq-blank-tag">Đáp án đúng:</span>
                                                <input
                                                    type="text"
                                                    className="aiq-blank-input"
                                                    aria-label={`Đáp án điền khuyết câu ${index + 1}`}
                                                    value={draft.options[0]?.optionText || ''}
                                                    onChange={(event) => updateDraftOption(draft.tempId, 0, event.target.value)}
                                                    placeholder="Nhập từ hoặc cụm từ điền vào vị trí [...]"
                                                />
                                            </div>
                                            <span className="aiq-blank-hint">Sinh viên sẽ điền cụm từ này vào vị trí [...] trong nội dung câu hỏi.</span>
                                        </div>
                                    ) : draft.questionType === 'true_false' ? (
                                        <div className="aiq-options-edit aiq-options-edit--tf">
                                            {draft.options.map((option, optionIndex) => {
                                                const optionContent = option.optionText || '';
                                                const optionId = `${draft.tempId}-${optionIndex}`;
                                                const isTrue = optionIndex === 0;
                                                return (
                                                    <label
                                                        className={`aiq-option-item ${option.isCorrect ? 'is-correct' : ''}`}
                                                        key={optionId}
                                                        title={optionContent || undefined}
                                                    >
                                                        <input
                                                            type="radio"
                                                            name={`correct-${draft.tempId}`}
                                                            checked={option.isCorrect}
                                                            onChange={() => setCorrectOption(draft.tempId, optionIndex)}
                                                        />
                                                        <span className="aiq-option-letter">{option.isCorrect ? <Check size={13} /> : (isTrue ? 'Đ' : 'S')}</span>
                                                        <input
                                                            type="text"
                                                            value={option.optionText}
                                                            onChange={(event) => updateDraftOption(draft.tempId, optionIndex, event.target.value)}
                                                            placeholder={isTrue ? 'Đúng' : 'Sai'}
                                                            title={optionContent || undefined}
                                                        />
                                                    </label>
                                                );
                                            })}
                                        </div>
                                    ) : draft.questionType === 'multiple_choice' ? (
                                        <div className="aiq-options-container">
                                            <div className="aiq-options-edit aiq-options-edit--multi">
                                                {draft.options.map((option, optionIndex) => {
                                                    const optionLetter = String.fromCharCode(65 + optionIndex);
                                                    const optionContent = option.optionText || '';
                                                    const optionId = `${draft.tempId}-${optionIndex}`;
                                                    return (
                                                        <label
                                                            className={`aiq-option-item ${option.isCorrect ? 'is-correct' : ''} ${draft.options.length > 3 ? 'has-delete' : ''}`}
                                                            key={optionId}
                                                            title={optionContent || undefined}
                                                            onMouseEnter={(event) => showOptionPreview(event, optionContent, optionId)}
                                                            onMouseLeave={() => setOptionPreview(null)}
                                                            onFocus={(event) => {
                                                                if (event.target.type !== 'text') {
                                                                    showOptionPreview(event, optionContent, optionId);
                                                                }
                                                            }}
                                                            onBlur={() => setOptionPreview(null)}
                                                        >
                                                            <input
                                                                type="checkbox"
                                                                checked={option.isCorrect}
                                                                onChange={() => toggleCorrectOption(draft.tempId, optionIndex)}
                                                                aria-label={`Đáp án đúng ${optionLetter}`}
                                                            />
                                                            <span className="aiq-option-letter">{option.isCorrect ? <Check size={13} /> : optionLetter}</span>
                                                            <input
                                                                type="text"
                                                                value={option.optionText}
                                                                onChange={(event) => {
                                                                    setOptionPreview(null);
                                                                    updateDraftOption(draft.tempId, optionIndex, event.target.value);
                                                                }}
                                                                onFocus={() => setOptionPreview(null)}
                                                                placeholder={`Nhập phương án ${optionLetter}...`}
                                                                title={optionContent || undefined}
                                                            />
                                                            {draft.options.length > 3 && (
                                                                <button
                                                                    type="button"
                                                                    className="aiq-opt-del-btn"
                                                                    onClick={(e) => {
                                                                        e.preventDefault();
                                                                        e.stopPropagation();
                                                                        removeDraftOption(draft.tempId, optionIndex);
                                                                    }}
                                                                    title="Xóa phương án này"
                                                                    aria-label={`Xóa phương án ${optionLetter}`}
                                                                >
                                                                    <X size={12} />
                                                                </button>
                                                            )}
                                                        </label>
                                                    );
                                                })}
                                            </div>
                                            <div className="aiq-options-toolbar">
                                                <span className="aiq-options-hint">
                                                    <CheckSquare size={13} />
                                                    <span>Chọn tất cả các phương án đúng (tối thiểu 2)</span>
                                                </span>
                                                {draft.options.length < 6 && (
                                                    <button
                                                        type="button"
                                                        className="aiq-add-opt-btn"
                                                        onClick={() => addDraftOption(draft.tempId)}
                                                    >
                                                        <Plus size={13} strokeWidth={2.5} />
                                                        <span>Thêm lựa chọn ({draft.options.length}/6)</span>
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="aiq-options-edit">
                                            {draft.options.map((option, optionIndex) => {
                                                const optionLetter = String.fromCharCode(65 + optionIndex);
                                                const optionContent = option.optionText || '';
                                                const optionId = `${draft.tempId}-${optionIndex}`;
                                                return (
                                                    <label
                                                        className={`aiq-option-item ${option.isCorrect ? 'is-correct' : ''}`}
                                                        key={optionId}
                                                        title={optionContent || undefined}
                                                        onMouseEnter={(event) => showOptionPreview(event, optionContent, optionId)}
                                                        onMouseLeave={() => setOptionPreview(null)}
                                                        onFocus={(event) => {
                                                            if (event.target.type !== 'text') {
                                                                showOptionPreview(event, optionContent, optionId);
                                                            }
                                                        }}
                                                        onBlur={() => setOptionPreview(null)}
                                                    >
                                                        <input
                                                            type="radio"
                                                            name={`correct-${draft.tempId}`}
                                                            checked={option.isCorrect}
                                                            onChange={() => setCorrectOption(draft.tempId, optionIndex)}
                                                        />
                                                        <span className="aiq-option-letter">{option.isCorrect ? <Check size={13} /> : optionLetter}</span>
                                                        <input
                                                            type="text"
                                                            value={option.optionText}
                                                            onChange={(event) => {
                                                                setOptionPreview(null);
                                                                updateDraftOption(draft.tempId, optionIndex, event.target.value);
                                                            }}
                                                            onFocus={() => setOptionPreview(null)}
                                                            placeholder={`Nhập phương án ${optionLetter}...`}
                                                            title={optionContent || undefined}
                                                        />
                                                    </label>
                                                );
                                            })}
                                        </div>
                                    )}

                                    <textarea
                                        className="aiq-explain-input"
                                        aria-label={`Lời giải câu ${index + 1}`}
                                        value={draft.explanation}
                                        onChange={(event) => updateDraft(draft.tempId, { explanation: event.target.value })}
                                        rows="2"
                                        placeholder="Giải thích ngắn cho đáp án đúng..."
                                    />

                                    {hasRichContent(draft.explanation) && (
                                        <div className="aiq-math-preview aiq-math-preview--explain">
                                            <span className="aiq-math-preview__label">
                                                <Sigma size={13} />
                                                <span>Xem trước công thức & nội dung giải thích:</span>
                                            </span>
                                            <div className="aiq-math-preview__body">
                                                <MathRenderer content={draft.explanation} />
                                            </div>
                                        </div>
                                    )}

                                    {draftErrors[draft.tempId] && <div className="aiq-card-error">{draftErrors[draft.tempId]}</div>}
                                </article>
                            ))}
                        </div>
                    </div>
                )}

                {!reviewStep ? (
                    <div className="qform-actions aiq-footer aiq-footer--generate">
                        <span style={{ fontSize: '13px', color: '#64748b' }}>
                            Tối thiểu 50 ký tự · tối đa {formatNumber(allowedMaxPerRequest)} câu/lần
                        </span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            {hasDrafts && !generating && !extracting && (
                                <button
                                    type="button"
                                    className="qform-btn qform-btn--cancel"
                                    onClick={() => setActiveStep('review')}
                                    style={{
                                        borderColor: '#bfdbfe',
                                        background: '#eff6ff',
                                        color: '#1d4ed8',
                                        fontWeight: 700,
                                    }}
                                >
                                    <span>Tiếp tục kiểm tra ({drafts.length} câu)</span>
                                    <ChevronRight size={15} />
                                </button>
                            )}
                            {(generating || extracting) && (
                                <button
                                    type="button"
                                    className="qform-btn qform-btn--cancel"
                                    onClick={generating ? handleCancelGenerate : handleCancelExtract}
                                    style={{
                                        borderColor: '#fecaca',
                                        background: '#fef2f2',
                                        color: '#dc2626',
                                        fontWeight: 700,
                                    }}
                                >
                                    <X size={15} />
                                    <span>{generating ? 'Dừng tạo câu hỏi' : 'Dừng trích xuất'}</span>
                                </button>
                            )}
                            <button
                                type="submit"
                                form="aiq-generate-form"
                                className="qform-btn qform-btn--save"
                                disabled={!canGenerate}
                                style={{ minWidth: '160px' }}
                            >
                                {generating ? <Loader2 size={16} className="teacher-spin" /> : <Sparkles size={16} />}
                                {generating ? 'AI đang soạn câu hỏi...' : 'Tạo câu hỏi'}
                            </button>
                        </div>
                    </div>
                ) : (
                    <div className="qform-actions aiq-footer aiq-footer--review">
                        <button
                            type="button"
                            className="qform-btn qform-btn--cancel"
                            onClick={() => {
                                setOptionPreview(null);
                                saveAiDraftsToStorage(drafts, form, providerInfo);
                                setActiveStep('source');
                            }}
                        >
                            <ChevronLeft size={16} /> Quay lại nguồn
                        </button>
                        <button type="button" className="qform-btn qform-btn--save" onClick={handleSaveDrafts} disabled={saving || selectedCount === 0}>
                            {saving ? <Loader2 size={16} className="teacher-spin" /> : <Check size={16} />}
                            {saving ? 'Đang lưu...' : `Lưu ${selectedCount} câu đã chọn`}
                        </button>
                    </div>
                )}
            </div>

            {/* Hộp thoại xác nhận khi người dùng cố ý/vô tình bấm đóng khi đang có câu hỏi chưa lưu */}
            {showCloseConfirm && (
                <div
                    className="aiq-confirm-overlay"
                    role="alertdialog"
                    aria-modal="true"
                    aria-labelledby="aiq-confirm-title"
                    onClick={(e) => e.stopPropagation()}
                >
                    <div className="aiq-confirm-card">
                        <div className="aiq-confirm-card__icon">
                            <AlertTriangle size={26} />
                        </div>
                        <h3 id="aiq-confirm-title" className="aiq-confirm-card__title">
                            Bạn có {drafts.length} câu hỏi AI chưa lưu!
                        </h3>
                        <p className="aiq-confirm-card__desc">
                            Bạn có muốn lưu tạm các câu hỏi nháp này để quay lại xem và lưu vào ngân hàng câu hỏi sau không?
                        </p>
                        <div className="aiq-confirm-card__actions">
                            <button
                                type="button"
                                className="aiq-confirm-btn aiq-confirm-btn--primary"
                                onClick={() => {
                                    saveAiDraftsToStorage(drafts, form, providerInfo);
                                    toast.info(`Đã lưu tạm ${drafts.length} câu hỏi nháp. Bạn có thể mở lại AI bất cứ lúc nào để tiếp tục.`);
                                    setShowCloseConfirm(false);
                                    onClose();
                                }}
                            >
                                <Check size={15} />
                                <span>Lưu bản nháp & Đóng</span>
                            </button>
                            <button
                                type="button"
                                className="aiq-confirm-btn aiq-confirm-btn--secondary"
                                onClick={() => setShowCloseConfirm(false)}
                            >
                                <span>Tiếp tục chỉnh sửa</span>
                            </button>
                            <button
                                type="button"
                                className="aiq-confirm-btn aiq-confirm-btn--danger"
                                onClick={() => {
                                    clearSavedAiDrafts();
                                    setDrafts([]);
                                    setActiveStep('source');
                                    setProviderInfo(null);
                                    setRestoredFromCache(false);
                                    setShowCloseConfirm(false);
                                    onClose();
                                }}
                            >
                                <Trash2 size={14} />
                                <span>Hủy bỏ (Không lưu)</span>
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {optionPreview && createPortal(
                <div
                    id={`aiq-option-tooltip-${optionPreview.id}`}
                    role="tooltip"
                    className="qbank-question-tooltip aiq-option-tooltip"
                    style={optionPreview.style}
                >
                    <MathRenderer content={optionPreview.text} inline />
                </div>,
                document.body
            )}
        </div>
    );
}
