import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import {
    AlertTriangle,
    Check,
    ChevronLeft,
    CloudUpload,
    CreditCard,
    FileText,
    Loader2,
    Sparkles,
    X,
} from 'lucide-react';
import * as api from '@/features/teacher/api';
import { getCategoryLabel } from '@/features/teacher/shared/lib/labels';
import { formatNumber } from '@/features/teacher/shared/lib/format';
import { getPlanTone, mergeSubscription } from '@/features/teacher/shared/lib/subscription';
import { AI_CONTENT_LIMIT, AI_QUESTION_MAX, normalizeAIDraft, validateAIDraft } from '../lib/aiDrafts';
import { DOCUMENT_ACCEPT, extractTextFromDocument, validateDocumentFile } from '../lib/documentText';

export default function AiQuestionModalV2({
    categories,
    subscription,
    subscriptionLoading,
    subscriptionError,
    onOpenBilling,
    onSubscriptionChange,
    onRefreshSubscription,
    onClose,
    onSaved,
}) {
    const [form, setForm] = useState({
        category_id: categories[0]?.id || '',
        topic: '',
        difficulty: 'medium',
        count: 5,
        distribution: { easy: 2, medium: 2, hard: 1 },
        sourceText: '',
    });
    const [drafts, setDrafts] = useState([]);
    const [providerInfo, setProviderInfo] = useState(null);
    const [sourceFile, setSourceFile] = useState(null);
    const [dragActive, setDragActive] = useState(false);
    const [extracting, setExtracting] = useState(false);
    const [generating, setGenerating] = useState(false);
    const [saving, setSaving] = useState(false);
    const documentInputRef = useRef(null);

    useEffect(() => {
        if (!form.category_id && categories[0]?.id) {
            setForm((current) => ({ ...current, category_id: categories[0].id }));
        }
    }, [categories, form.category_id]);

    const reviewStep = drafts.length > 0;
    const selectedCount = drafts.filter((draft) => draft.selected).length;
    const allSelected = drafts.length > 0 && selectedCount === drafts.length;
    const draftErrors = useMemo(() => {
        const errors = {};
        drafts.forEach((draft) => {
            const error = validateAIDraft(draft);
            if (error) errors[draft.tempId] = error;
        });
        return errors;
    }, [drafts]);

    const requestedCount = Math.max(1, Number(form.count) || 1);
    const maxPerRequest = Number(subscription?.maxAiQuestionsPerRequest || 0);
    const remainingCredits = Number(subscription?.remainingCredits || 0);
    const totalCredits = Number(subscription?.aiCreditsPerMonth || 0);
    const quotaWarning = useMemo(() => {
        if (subscriptionLoading) return 'Đang kiểm tra gói và AI Credits của bạn...';
        if (subscriptionError) return 'Không tải được thông tin gói. Vui lòng thử lại trước khi sinh câu hỏi.';
        if (!subscription) return 'Chưa có thông tin gói. Vui lòng tải lại subscription trước khi sinh câu hỏi.';
        if (requestedCount > maxPerRequest) {
            return `Gói ${subscription.planName} chỉ cho phép sinh tối đa ${maxPerRequest} câu mỗi lần.`;
        }
        if (requestedCount > remainingCredits) {
            return 'Bạn không đủ AI Credits để sinh số câu hỏi này. Vui lòng nâng cấp gói.';
        }
        return '';
    }, [maxPerRequest, remainingCredits, requestedCount, subscription, subscriptionError, subscriptionLoading]);
    const canGenerate = Boolean(
        form.category_id
        && form.sourceText.trim().length >= 80
        && !quotaWarning
        && !extracting
        && !generating
    );

    const update = (field, value) => {
        setForm((current) => {
            if (field === 'count' && current.difficulty === 'mixed') {
                const count = Math.max(1, parseInt(value, 10) || 1);
                const easy = Math.round(count * 0.3) || 1;
                const hard = Math.round(count * 0.2) || 1;
                const medium = Math.max(0, count - easy - hard);
                return {
                    ...current,
                    count,
                    distribution: { easy, medium, hard },
                };
            }
            if (field === 'difficulty' && value === 'mixed') {
                const count = current.count || 5;
                const easy = Math.round(count * 0.3) || 1;
                const hard = Math.round(count * 0.2) || 1;
                const medium = Math.max(0, count - easy - hard);
                return {
                    ...current,
                    difficulty: value,
                    distribution: { easy, medium, hard },
                };
            }
            return {
                ...current,
                [field]: value,
            };
        });
    };

    const updateDistribution = (level, value) => {
        const num = Math.max(0, parseInt(value, 10) || 0);
        setForm((current) => {
            const newDist = {
                ...(current.distribution || { easy: 0, medium: 0, hard: 0 }),
                [level]: num,
            };
            const newTotal = (newDist.easy || 0) + (newDist.medium || 0) + (newDist.hard || 0);
            return {
                ...current,
                distribution: newDist,
                count: Math.max(1, newTotal),
            };
        });
    };

    const updateDraft = (tempId, patch) => setDrafts((current) => current.map((draft) => (
        draft.tempId === tempId ? { ...draft, ...patch } : draft
    )));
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

    const handleDocument = async (file) => {
        const validationError = validateDocumentFile(file);
        if (validationError) {
            toast.error(validationError);
            return;
        }

        setExtracting(true);
        try {
            const extractedText = await extractTextFromDocument(file);
            if (extractedText.length < 80) {
                throw new Error('Không trích xuất đủ nội dung. PDF dạng ảnh cần OCR trước khi tải lên.');
            }
            const limitedText = extractedText.slice(0, AI_CONTENT_LIMIT);
            setSourceFile({ name: file.name, size: file.size, characters: limitedText.length });
            update('sourceText', limitedText);
            if (extractedText.length > AI_CONTENT_LIMIT) {
                toast.warning(`Tài liệu dài hơn giới hạn ${formatNumber(AI_CONTENT_LIMIT)} ký tự; hệ thống đã giữ phần đầu.`);
            } else {
                toast.success(`Đã trích xuất ${formatNumber(limitedText.length)} ký tự từ ${file.name}.`);
            }
        } catch (error) {
            setSourceFile(null);
            toast.error(error.message || 'Không thể đọc tài liệu này.');
        } finally {
            setExtracting(false);
            if (documentInputRef.current) documentInputRef.current.value = '';
        }
    };

    const handleGenerate = async (event) => {
        event?.preventDefault();
        if (!form.category_id) {
            toast.error('Vui lòng chọn danh mục trước khi sinh câu hỏi.');
            return;
        }
        if (form.sourceText.trim().length < 80) {
            toast.error('Nội dung bài học quá ngắn. Vui lòng cung cấp thêm thông tin để AI tạo câu hỏi chất lượng hơn.');
            return;
        }
        if (quotaWarning) {
            toast.error(quotaWarning);
            return;
        }

        setGenerating(true);
        setProviderInfo(null);
        try {
            const result = await api.generateQuestionsWithAI({
                categoryId: Number(form.category_id),
                topic: form.topic.trim(),
                difficulty: form.difficulty,
                distribution: form.difficulty === 'mixed' ? form.distribution : undefined,
                questionCount: Number(form.count) || 5,
                content: form.sourceText.trim(),
            });
            const generated = result.questions || result.data || [];
            if (!generated.length) {
                setDrafts([]);
                toast.error('AI chưa trả về câu hỏi hợp lệ. Vui lòng thử lại với nội dung cụ thể hơn.');
                return;
            }
            setDrafts(generated.map((question, index) => normalizeAIDraft(question, index, form.difficulty === 'mixed' ? 'medium' : form.difficulty)));
            setProviderInfo({
                provider: result.provider || result.meta?.provider,
                warning: result.warning,
                creditUsage: result.creditUsage,
            });
            if (result.subscription) {
                onSubscriptionChange?.((current) => mergeSubscription(current, result.subscription));
                window.dispatchEvent(new Event('teacher-subscription-updated'));
            }
            if (result.provider === 'local-draft' || result.warning) {
                toast.warning(result.warning || 'Hệ thống đang dùng bộ tạo câu hỏi nháp cục bộ.');
            } else {
                const usedCredits = Number(result.creditUsage?.used || generated.length || 0);
                const remaining = Number(result.creditUsage?.remaining ?? result.subscription?.remainingCredits ?? 0);
                toast.success(result.message || `Đã sinh câu hỏi nháp. Đã dùng ${usedCredits} credits, còn ${remaining}.`);
            }
        } catch (error) {
            if (error.subscription) {
                onSubscriptionChange?.((current) => mergeSubscription(current, error.subscription));
                window.dispatchEvent(new Event('teacher-subscription-updated'));
            }
            toast.error(error.message || 'Không thể sinh câu hỏi bằng AI lúc này. Vui lòng thử lại sau.');
        } finally {
            setGenerating(false);
        }
    };

    const handleSaveDrafts = async () => {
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
                categoryId: Number(form.category_id),
                topic: form.topic.trim(),
                questions: selectedDrafts.map((draft) => ({
                    questionText: draft.questionText.trim(),
                    difficulty: draft.difficulty,
                    explanation: draft.explanation.trim(),
                    options: draft.options.map((option) => ({
                        optionText: option.optionText.trim(),
                        isCorrect: !!option.isCorrect,
                    })),
                })),
            });
            toast.success(result.message || `Đã lưu ${selectedDrafts.length} câu hỏi vào ngân hàng.`);
            onSaved();
        } catch (error) {
            toast.error(error.message);
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="qform-overlay" onClick={(event) => event.target === event.currentTarget && onClose()}>
            <div className="qform-modal aiq-modal aiq-modal--v3" role="dialog" aria-modal="true" aria-labelledby="aiq-modal-title">
                <div className="qform-modal__head aiq-head aiq-head--v3">
                    <div className="aiq-head__copy">
                        <div className="aiq-title-row">
                            <h2 id="aiq-modal-title">AI sinh câu hỏi</h2>
                            <button type="button" className={`aiq-credit-badge ${quotaWarning ? 'has-warning' : ''}`} onClick={onOpenBilling} title="Xem gói và lịch sử AI Credits">
                                <Sparkles size={13} />
                                <strong>{formatNumber(remainingCredits)}</strong>
                                <span>/ {formatNumber(totalCredits)} credits</span>
                            </button>
                            <span className={`aiq-plan-badge aiq-plan-badge--${getPlanTone(subscription?.planCode)}`}>
                                {subscription?.planName || 'Đang tải gói'}
                            </span>
                        </div>
                        <p>{reviewStep ? 'Kiểm tra, chỉnh sửa và chọn những câu muốn lưu.' : 'Tạo câu hỏi từ văn bản hoặc tài liệu của bạn.'}</p>
                    </div>
                    <div className="aiq-head__right">
                        <ol className="aiq-steps" aria-label="Tiến trình tạo câu hỏi">
                            <li className={!reviewStep ? 'is-active' : 'is-complete'}><span>{reviewStep ? <Check size={12} /> : '1'}</span>Nguồn</li>
                            <li className={reviewStep ? 'is-active' : ''}><span>2</span>Kiểm tra</li>
                        </ol>
                        <button type="button" className="aiq-close" onClick={onClose} aria-label="Đóng">
                            <X size={19} />
                        </button>
                    </div>
                </div>

                {!reviewStep ? (
                    <form id="aiq-generate-form" className="qform-modal__body aiq-body aiq-body--generate" onSubmit={handleGenerate}>
                        {quotaWarning && (
                            <div className="aiq-quota-warning">
                                <AlertTriangle size={16} />
                                <span>{quotaWarning}</span>
                                {subscriptionError ? (
                                    <button type="button" onClick={onRefreshSubscription}>Thử lại</button>
                                ) : (
                                    <button type="button" onClick={onOpenBilling}><CreditCard size={14} /> Xem gói</button>
                                )}
                            </div>
                        )}

                        <div className="aiq-form-grid aiq-form-grid--v3">
                            <div className="qform-field">
                                <label htmlFor="aiq-category">Danh mục câu hỏi *</label>
                                <select id="aiq-category" value={form.category_id} onChange={(event) => update('category_id', event.target.value)}>
                                    {categories.map((category) => (
                                        <option key={category.id} value={category.id}>{getCategoryLabel(category)}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="qform-field">
                                <label htmlFor="aiq-count">Số câu *</label>
                                <input id="aiq-count" type="number" min="1" max={maxPerRequest || AI_QUESTION_MAX} value={form.count} onChange={(event) => update('count', event.target.value)} />
                            </div>
                            <div className="qform-field">
                                <label htmlFor="aiq-difficulty">Độ khó *</label>
                                <select id="aiq-difficulty" value={form.difficulty} onChange={(event) => update('difficulty', event.target.value)}>
                                    <option value="easy">Dễ (100% câu dễ)</option>
                                    <option value="medium">Trung bình (100% câu vừa)</option>
                                    <option value="hard">Khó (100% câu nâng cao)</option>
                                    <option value="mixed">Phân bổ ma trận (Dễ / Vừa / Khó)</option>
                                </select>
                            </div>
                            <div className="qform-field">
                                <label htmlFor="aiq-topic">Chủ đề / tiêu đề bài học</label>
                                <input id="aiq-topic" value={form.topic} onChange={(event) => update('topic', event.target.value)} placeholder="VD: SQL JOIN, Cấu trúc dữ liệu..." />
                            </div>
                        </div>

                        {form.difficulty === 'mixed' && (
                            <div className="aiq-distribution-card" style={{
                                background: '#f8fafc',
                                border: '1px solid #e2e8f0',
                                borderRadius: '10px',
                                padding: '12px 16px',
                                marginBottom: '14px',
                            }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', flexWrap: 'wrap', gap: '6px' }}>
                                    <span style={{ fontSize: '13px', fontWeight: 600, color: '#334155', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                        <Sparkles size={14} style={{ color: '#6366f1' }} />
                                        Ma trận phân bổ độ khó (Tổng: {form.count} câu)
                                    </span>
                                    <span style={{ fontSize: '11px', color: '#64748b' }}>
                                        Gợi ý chuẩn: 30% Dễ · 50% Trung bình · 20% Khó
                                    </span>
                                </div>
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px' }}>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                        <label style={{ fontSize: '12px', fontWeight: 600, color: '#16a34a', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                            <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#22c55e', display: 'inline-block' }}></span>
                                            Dễ (Nhận biết)
                                        </label>
                                        <input
                                            type="number"
                                            min="0"
                                            max={maxPerRequest || AI_QUESTION_MAX}
                                            value={form.distribution?.easy ?? 0}
                                            onChange={(e) => updateDistribution('easy', e.target.value)}
                                            style={{
                                                padding: '7px 10px',
                                                borderRadius: '6px',
                                                border: '1px solid #cbd5e1',
                                                fontSize: '14px',
                                                fontWeight: 500,
                                                background: '#fff',
                                            }}
                                        />
                                    </div>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                        <label style={{ fontSize: '12px', fontWeight: 600, color: '#d97706', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                            <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#f59e0b', display: 'inline-block' }}></span>
                                            Trung bình (Vận dụng)
                                        </label>
                                        <input
                                            type="number"
                                            min="0"
                                            max={maxPerRequest || AI_QUESTION_MAX}
                                            value={form.distribution?.medium ?? 0}
                                            onChange={(e) => updateDistribution('medium', e.target.value)}
                                            style={{
                                                padding: '7px 10px',
                                                borderRadius: '6px',
                                                border: '1px solid #cbd5e1',
                                                fontSize: '14px',
                                                fontWeight: 500,
                                                background: '#fff',
                                            }}
                                        />
                                    </div>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                        <label style={{ fontSize: '12px', fontWeight: 600, color: '#dc2626', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                            <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#ef4444', display: 'inline-block' }}></span>
                                            Khó (Vận dụng cao)
                                        </label>
                                        <input
                                            type="number"
                                            min="0"
                                            max={maxPerRequest || AI_QUESTION_MAX}
                                            value={form.distribution?.hard ?? 0}
                                            onChange={(e) => updateDistribution('hard', e.target.value)}
                                            style={{
                                                padding: '7px 10px',
                                                borderRadius: '6px',
                                                border: '1px solid #cbd5e1',
                                                fontSize: '14px',
                                                fontWeight: 500,
                                                background: '#fff',
                                            }}
                                        />
                                    </div>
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
                                    rows="9"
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
                                            <strong>Đang trích xuất...</strong>
                                            <span>Vui lòng giữ cửa sổ này</span>
                                        </>
                                    ) : sourceFile ? (
                                        <>
                                            <FileText size={24} />
                                            <strong>{sourceFile.name}</strong>
                                            <span>{formatNumber(sourceFile.characters)} ký tự đã đọc</span>
                                            <button type="button" onClick={(event) => { event.stopPropagation(); setSourceFile(null); }}>Bỏ tệp</button>
                                        </>
                                    ) : (
                                        <>
                                            <CloudUpload size={26} />
                                            <strong>Kéo thả hoặc chọn tệp</strong>
                                            <span>TXT, PDF văn bản, DOCX · tối đa 10MB</span>
                                        </>
                                    )}
                                </div>
                                <small>PDF scan hình ảnh cần OCR trước khi tải lên. Tệp gốc không được gửi lên server.</small>
                            </div>
                        </div>
                    </form>
                ) : (
                    <div className="qform-modal__body aiq-body aiq-body--review">
                        <div className="aiq-review-summary">
                            <div>
                                <strong>{drafts.length} câu hỏi nháp</strong>
                                <span>Đã chọn {selectedCount} câu để lưu</span>
                            </div>
                            <div className="aiq-review-summary__meta">
                                {providerInfo?.provider && (
                                    <span className={`aiq-provider aiq-provider--${providerInfo.provider === 'gemini' ? 'gemini' : 'fallback'}`}>
                                        {providerInfo.provider === 'gemini' ? 'Gemini' : 'Local draft'}
                                    </span>
                                )}
                                {providerInfo?.creditUsage && (
                                    <span className="aiq-credit-usage">
                                        −{formatNumber(providerInfo.creditUsage.used)} credits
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

                        <div className="aiq-draft-list aiq-draft-list--editable">
                            {drafts.map((draft, index) => (
                                <article className={`aiq-draft-card aiq-draft-card--edit ${!draft.selected ? 'is-muted' : ''}`} key={draft.tempId}>
                                    <div className="aiq-draft-card__head">
                                        <label className="aiq-check">
                                            <input
                                                type="checkbox"
                                                checked={draft.selected}
                                                onChange={(event) => updateDraft(draft.tempId, { selected: event.target.checked })}
                                            />
                                            <span>Câu {index + 1}</span>
                                        </label>
                                        <div>
                                            <select aria-label={`Độ khó câu ${index + 1}`} value={draft.difficulty} onChange={(event) => updateDraft(draft.tempId, { difficulty: event.target.value })}>
                                                <option value="easy">Dễ</option>
                                                <option value="medium">Trung bình</option>
                                                <option value="hard">Khó</option>
                                            </select>
                                            <button type="button" onClick={() => setDrafts((current) => current.filter((item) => item.tempId !== draft.tempId))} aria-label={`Xóa câu ${index + 1}`}>
                                                <X size={15} />
                                            </button>
                                        </div>
                                    </div>

                                    <textarea
                                        className="aiq-question-input"
                                        aria-label={`Nội dung câu ${index + 1}`}
                                        value={draft.questionText}
                                        onChange={(event) => updateDraft(draft.tempId, { questionText: event.target.value })}
                                        rows="2"
                                    />

                                    <div className="aiq-options-edit">
                                        {draft.options.map((option, optionIndex) => (
                                            <label className={option.isCorrect ? 'is-correct' : ''} key={`${draft.tempId}-${optionIndex}`}>
                                                <input
                                                    type="radio"
                                                    name={`correct-${draft.tempId}`}
                                                    checked={option.isCorrect}
                                                    onChange={() => setCorrectOption(draft.tempId, optionIndex)}
                                                />
                                                <span>{option.isCorrect ? <Check size={13} /> : String.fromCharCode(65 + optionIndex)}</span>
                                                <input
                                                    type="text"
                                                    value={option.optionText}
                                                    onChange={(event) => updateDraftOption(draft.tempId, optionIndex, event.target.value)}
                                                    placeholder={`Nhập phương án ${String.fromCharCode(65 + optionIndex)}...`}
                                                />
                                            </label>
                                        ))}
                                    </div>

                                    <textarea
                                        className="aiq-explain-input"
                                        aria-label={`Lời giải câu ${index + 1}`}
                                        value={draft.explanation}
                                        onChange={(event) => updateDraft(draft.tempId, { explanation: event.target.value })}
                                        rows="2"
                                        placeholder="Giải thích ngắn cho đáp án đúng..."
                                    />

                                    {draftErrors[draft.tempId] && <div className="aiq-card-error">{draftErrors[draft.tempId]}</div>}
                                </article>
                            ))}
                        </div>
                    </div>
                )}

                {!reviewStep ? (
                    <div className="qform-actions aiq-footer aiq-footer--generate">
                        <span>Cần tối thiểu 80 ký tự · tối đa {formatNumber(maxPerRequest || AI_QUESTION_MAX)} câu/lần</span>
                        <button type="submit" form="aiq-generate-form" className="qform-btn qform-btn--save" disabled={!canGenerate}>
                            {generating ? <Loader2 size={16} className="teacher-spin" /> : <Sparkles size={16} />}
                            {generating ? 'Đang tạo câu hỏi...' : 'Tạo câu hỏi'}
                        </button>
                    </div>
                ) : (
                    <div className="qform-actions aiq-footer aiq-footer--review">
                        <button type="button" className="qform-btn qform-btn--cancel" onClick={() => { setDrafts([]); setProviderInfo(null); }}>
                            <ChevronLeft size={16} /> Quay lại nguồn
                        </button>
                        <button type="button" className="qform-btn qform-btn--save" onClick={handleSaveDrafts} disabled={saving || selectedCount === 0}>
                            {saving ? <Loader2 size={16} className="teacher-spin" /> : <Check size={16} />}
                            {saving ? 'Đang lưu...' : `Lưu ${selectedCount} câu đã chọn`}
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}
