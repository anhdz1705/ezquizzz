import { useEffect, useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import { AlertTriangle, CreditCard, Loader2, Sparkles, X } from 'lucide-react';
import * as api from '@/services/teacherService';
import { getCategoryLabel } from '@/features/teacher/shared/lib/labels';
import { formatNumber } from '@/features/teacher/shared/lib/format';
import { getPlanTone, mergeSubscription } from '@/features/teacher/shared/lib/subscription';
import { AI_CONTENT_LIMIT, AI_QUESTION_MAX, normalizeAIDraft, validateAIDraft } from '../lib/aiDrafts';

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
        sourceText: '',
    });
    const [drafts, setDrafts] = useState([]);
    const [providerInfo, setProviderInfo] = useState(null);
    const [generating, setGenerating] = useState(false);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (!form.category_id && categories[0]?.id) {
            setForm((current) => ({ ...current, category_id: categories[0].id }));
        }
    }, [categories, form.category_id]);

    const selectedCount = drafts.filter((draft) => draft.selected).length;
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
    const canGenerate = Boolean(form.category_id && form.sourceText.trim().length >= 80 && !generating);
    const update = (field, value) => setForm((current) => ({ ...current, [field]: value }));
    const updateDraft = (tempId, patch) => setDrafts((current) => current.map((draft) => (draft.tempId === tempId ? { ...draft, ...patch } : draft)));
    const updateDraftOption = (tempId, optionIndex, optionText) => {
        setDrafts((current) => current.map((draft) => {
            if (draft.tempId !== tempId) return draft;
            return {
                ...draft,
                options: draft.options.map((option, index) => (index === optionIndex ? { ...option, optionText } : option)),
            };
        }));
    };
    const setCorrectOption = (tempId, optionIndex) => {
        setDrafts((current) => current.map((draft) => {
            if (draft.tempId !== tempId) return draft;
            return {
                ...draft,
                options: draft.options.map((option, index) => ({ ...option, isCorrect: index === optionIndex })),
            };
        }));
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

        setGenerating(true);
        setProviderInfo(null);
        try {
            const result = await api.generateQuestionsWithAI({
                categoryId: Number(form.category_id),
                topic: form.topic.trim(),
                difficulty: form.difficulty,
                questionCount: Number(form.count) || 5,
                content: form.sourceText.trim(),
            });
            const generated = result.questions || result.data || [];
            if (!generated.length) {
                setDrafts([]);
                toast.error('AI chưa trả về câu hỏi hợp lệ. Vui lòng thử lại với nội dung cụ thể hơn.');
                return;
            }
            setDrafts(generated.map((question, index) => normalizeAIDraft(question, index, form.difficulty)));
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
            <div className="qform-modal aiq-modal aiq-modal--v2">
                <div className="qform-modal__head aiq-head">
                    <div>
                        <h2>AI sinh câu hỏi</h2>
                        <p>Tạo câu hỏi nháp từ nội dung bài học, vui lòng kiểm tra trước khi lưu.</p>
                    </div>
                    <button type="button" onClick={onClose} aria-label="Đóng">
                        <X size={20} />
                    </button>
                </div>

                <form className="qform-modal__body aiq-body" onSubmit={handleGenerate}>
                    <div className={`aiq-credit-strip ${quotaWarning ? 'has-warning' : ''}`}>
                        <div>
                            <span>Gói <b className={`aiq-plan-name aiq-plan-name--${getPlanTone(subscription?.planCode)}`}>{subscription?.planName || 'đang tải'}</b></span>
                            <strong>{formatNumber(remainingCredits)} / {formatNumber(totalCredits)} AI Credits</strong>
                        </div>
                        <div>
                            <span>Tối đa mỗi lần</span>
                            <strong>{formatNumber(maxPerRequest || AI_QUESTION_MAX)} câu</strong>
                        </div>
                        <button type="button" onClick={onOpenBilling}>
                            <CreditCard size={15} />
                            Xem gói
                        </button>
                        {subscriptionError && (
                            <button type="button" className="is-ghost" onClick={onRefreshSubscription}>
                                Thử lại
                            </button>
                        )}
                    </div>

                    {quotaWarning && (
                        <div className="aiq-quota-warning">
                            <AlertTriangle size={16} />
                            <span>{quotaWarning}</span>
                        </div>
                    )}

                    <div className="aiq-form-grid aiq-form-grid--v2">
                        <div className="qform-field">
                            <label>Danh mục câu hỏi *</label>
                            <select value={form.category_id} onChange={(event) => update('category_id', event.target.value)}>
                                {categories.map((category) => (
                                    <option key={category.id} value={category.id}>{getCategoryLabel(category)}</option>
                                ))}
                            </select>
                        </div>
                        <div className="qform-field">
                            <label>Số câu *</label>
                            <input type="number" min="1" max={maxPerRequest || AI_QUESTION_MAX} value={form.count} onChange={(event) => update('count', event.target.value)} />
                        </div>
                        <div className="qform-field">
                            <label>Độ khó *</label>
                            <select value={form.difficulty} onChange={(event) => update('difficulty', event.target.value)}>
                                <option value="easy">Dễ</option>
                                <option value="medium">Trung bình</option>
                                <option value="hard">Khó</option>
                            </select>
                        </div>
                    </div>

                    <div className="qform-field">
                        <label>Chủ đề / tiêu đề bài học</label>
                        <input value={form.topic} onChange={(event) => update('topic', event.target.value)} placeholder="VD: SQL JOIN, Chủ nghĩa duy vật biện chứng..." />
                    </div>

                    <div className="qform-field aiq-source-field">
                        <div className="aiq-label-row">
                            <label>Nội dung tài liệu / bài giảng *</label>
                            <span>{form.sourceText.length}/{AI_CONTENT_LIMIT}</span>
                        </div>
                        <textarea
                            value={form.sourceText}
                            onChange={(event) => update('sourceText', event.target.value.slice(0, AI_CONTENT_LIMIT))}
                            rows="8"
                            placeholder="Dán đoạn giáo trình, ghi chú bài giảng hoặc nội dung cần tạo câu hỏi..."
                        />
                    </div>

                    <div className="aiq-actions aiq-actions--inline">
                        <button type="submit" className="qform-btn qform-btn--save" disabled={!canGenerate}>
                            {generating ? <Loader2 size={16} className="teacher-spin" /> : <Sparkles size={16} />}
                            {generating ? 'Đang sinh câu hỏi...' : 'Sinh câu hỏi nháp'}
                        </button>
                        {providerInfo?.provider && (
                            <span className={`aiq-provider aiq-provider--${providerInfo.provider === 'gemini' ? 'gemini' : 'fallback'}`}>
                                {providerInfo.provider === 'gemini' ? 'Gemini' : 'Local draft'}
                            </span>
                        )}
                        {providerInfo?.creditUsage && (
                            <span className="aiq-credit-usage">
                                Đã dùng {formatNumber(providerInfo.creditUsage.used)} credits • còn {formatNumber(providerInfo.creditUsage.remaining)}
                            </span>
                        )}
                    </div>

                    {providerInfo?.warning && (
                        <div className="aiq-warning">
                            {providerInfo.warning} Vui lòng kiểm tra lại nội dung trước khi lưu.
                        </div>
                    )}

                    {drafts.length > 0 && (
                        <div className="aiq-draft-list aiq-draft-list--editable">
                            <div className="aiq-draft-summary">
                                <strong>{drafts.length} câu hỏi nháp</strong>
                                <span>Đã chọn {selectedCount} câu để lưu</span>
                            </div>
                            {drafts.map((draft, index) => (
                                <div className={`aiq-draft-card aiq-draft-card--edit ${!draft.selected ? 'is-muted' : ''}`} key={draft.tempId}>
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
                                            <select value={draft.difficulty} onChange={(event) => updateDraft(draft.tempId, { difficulty: event.target.value })}>
                                                <option value="easy">Dễ</option>
                                                <option value="medium">Trung bình</option>
                                                <option value="hard">Khó</option>
                                            </select>
                                            <button type="button" onClick={() => setDrafts((current) => current.filter((item) => item.tempId !== draft.tempId))} aria-label="Xóa câu">
                                                <X size={15} />
                                            </button>
                                        </div>
                                    </div>

                                    <textarea
                                        className="aiq-question-input"
                                        value={draft.questionText}
                                        onChange={(event) => updateDraft(draft.tempId, { questionText: event.target.value })}
                                        rows="2"
                                    />

                                    <div className="aiq-options-edit">
                                        {draft.options.map((option, optionIndex) => (
                                            <label key={`${draft.tempId}-${optionIndex}`}>
                                                <input
                                                    type="radio"
                                                    name={`correct-${draft.tempId}`}
                                                    checked={option.isCorrect}
                                                    onChange={() => setCorrectOption(draft.tempId, optionIndex)}
                                                />
                                                <span>{String.fromCharCode(65 + optionIndex)}</span>
                                                <input
                                                    value={option.optionText}
                                                    onChange={(event) => updateDraftOption(draft.tempId, optionIndex, event.target.value)}
                                                    placeholder={`Lựa chọn ${optionIndex + 1}`}
                                                />
                                            </label>
                                        ))}
                                    </div>

                                    <textarea
                                        className="aiq-explain-input"
                                        value={draft.explanation}
                                        onChange={(event) => updateDraft(draft.tempId, { explanation: event.target.value })}
                                        rows="2"
                                        placeholder="Giải thích ngắn cho đáp án đúng..."
                                    />

                                    {draftErrors[draft.tempId] && <div className="aiq-card-error">{draftErrors[draft.tempId]}</div>}
                                </div>
                            ))}
                        </div>
                    )}
                </form>

                <div className="qform-actions aiq-footer">
                    <button type="button" className="qform-btn qform-btn--cancel" onClick={onClose}>Đóng</button>
                    <button type="button" className="qform-btn qform-btn--cancel" onClick={handleGenerate} disabled={!canGenerate}>
                        Sinh lại
                    </button>
                    <button type="button" className="qform-btn qform-btn--save" onClick={handleSaveDrafts} disabled={saving || selectedCount === 0}>
                        {saving ? 'Đang lưu...' : `Lưu câu đã chọn (${selectedCount})`}
                    </button>
                </div>
            </div>
        </div>
    );
}
