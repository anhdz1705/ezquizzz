import { useState } from 'react';
import { Check, CheckCircle2, Loader2, Plus, Trash2, X } from 'lucide-react';
import { toast } from 'react-toastify';
import * as api from '@/features/teacher/api';
import { getCategoryLabel } from '@/features/teacher/shared/lib/labels';
import RichTextField from './RichTextField';

const DEFAULT_OPTIONS = [
    { text: '', correct: true },
    { text: '', correct: false },
    { text: '', correct: false },
    { text: '', correct: false },
];

const getDefaultOptions = () => DEFAULT_OPTIONS.map((option) => ({ ...option }));

export default function QuestionFormModal({ editData, categories, onClose, onSaved }) {
    const isEdit = !!editData?.id;
    const [form, setForm] = useState({
        content: editData?.content || '',
        category_id: editData?.category_id || (categories[0]?.id || ''),
        topic: editData?.topic || '',
        difficulty: editData?.difficulty || 'medium',
        question_type: editData?.question_type || 'single_choice',
        explanation: editData?.explanation || '',
    });
    const [options, setOptions] = useState(
        editData?.options?.length
            ? editData.options.map((option) => ({
                text: option.option_text,
                correct: !!option.is_correct,
            }))
            : getDefaultOptions()
    );
    const [saving, setSaving] = useState(false);

    const updateForm = (field, value) => setForm((current) => ({ ...current, [field]: value }));
    const handleChange = (event) => updateForm(event.target.name, event.target.value);
    const changeType = (event) => {
        const questionType = event.target.value;
        updateForm('question_type', questionType);
        if (questionType === 'true_false') {
            setOptions([
                { text: 'Đúng', correct: true },
                { text: 'Sai', correct: false },
            ]);
        } else if (questionType === 'fill_blank') {
            setOptions([{ text: '', correct: true }]);
        } else {
            setOptions(getDefaultOptions());
        }
    };
    const setOptionText = (index, text) => setOptions((items) => items.map(
        (option, optionIndex) => optionIndex === index ? { ...option, text } : option
    ));
    const toggleCorrect = (index) => setOptions((items) => items.map((option, optionIndex) => {
        if (form.question_type === 'single_choice' || form.question_type === 'true_false') {
            return { ...option, correct: optionIndex === index };
        }
        return optionIndex === index ? { ...option, correct: !option.correct } : option;
    }));

    const handleSubmit = async (event) => {
        event.preventDefault();
        const validOptions = options
            .filter((option) => option.text.trim())
            .map((option) => ({
                option_text: option.text.trim(),
                is_correct: form.question_type === 'fill_blank' ? true : option.correct,
            }));
        const correctCount = validOptions.filter((option) => option.is_correct).length;
        if (form.question_type === 'fill_blank' && validOptions.length < 1) {
            toast.error('Cần ít nhất một đáp án chấp nhận.');
            return;
        }
        if (form.question_type !== 'fill_blank' && validOptions.length < 2) {
            toast.error('Cần ít nhất hai phương án.');
            return;
        }
        if (form.question_type === 'multiple_choice' && correctCount < 2) {
            toast.error('Câu nhiều lựa chọn cần ít nhất hai đáp án đúng.');
            return;
        }
        if (['single_choice', 'true_false'].includes(form.question_type) && correctCount !== 1) {
            toast.error('Câu hỏi cần đúng một đáp án đúng.');
            return;
        }

        setSaving(true);
        try {
            const payload = { ...form, options: validOptions };
            if (isEdit) await api.updateQuestion(editData.id, payload);
            else await api.createQuestion(payload);
            toast.success(isEdit ? 'Cập nhật câu hỏi thành công.' : 'Thêm câu hỏi thành công.');
            onSaved();
        } catch (error) {
            toast.error(error.message);
        } finally {
            setSaving(false);
        }
    };

    const fillBlank = form.question_type === 'fill_blank';
    const multipleChoice = form.question_type === 'multiple_choice';
    return (
        <div className="qform-overlay" onClick={(event) => event.target === event.currentTarget && onClose()}>
            <div className="qform-modal qquestion-modal" role="dialog" aria-modal="true" aria-labelledby="qquestion-title">
                <div className="qform-modal__head qquestion-head">
                    <div>
                        <h2 id="qquestion-title">{isEdit ? 'Chỉnh sửa câu hỏi' : 'Thêm câu hỏi mới'}</h2>
                        <p>Soạn nội dung, cấu hình đáp án và lời giải trong một luồng.</p>
                    </div>
                    <button type="button" onClick={onClose} aria-label="Đóng"><X size={19} /></button>
                </div>

                <form className="qquestion-form" onSubmit={handleSubmit}>
                    <div className="qform-modal__body qquestion-body">
                        <RichTextField
                            id="qquestion-content"
                            label="Nội dung câu hỏi"
                            value={form.content}
                            onChange={(value) => updateForm('content', value)}
                            placeholder="Nhập nội dung câu hỏi, đoạn code hoặc công thức..."
                            rows={5}
                            maxLength={5000}
                            required
                        />

                        <div className="qform-row qquestion-settings-grid">
                            <div className="qform-field">
                                <label htmlFor="qquestion-category">Danh mục *</label>
                                <select id="qquestion-category" name="category_id" value={form.category_id} onChange={handleChange}>
                                    {categories.map((category) => (
                                        <option key={category.id} value={category.id}>{getCategoryLabel(category)}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="qform-field">
                                <label htmlFor="qquestion-type">Loại câu hỏi</label>
                                <select id="qquestion-type" name="question_type" value={form.question_type} onChange={changeType}>
                                    <option value="single_choice">Một đáp án đúng</option>
                                    <option value="multiple_choice">Nhiều đáp án đúng</option>
                                    <option value="true_false">Đúng / Sai</option>
                                    <option value="fill_blank">Điền khuyết</option>
                                </select>
                            </div>
                            <div className="qform-field">
                                <label htmlFor="qquestion-difficulty">Độ khó</label>
                                <select id="qquestion-difficulty" name="difficulty" value={form.difficulty} onChange={handleChange}>
                                    <option value="easy">Dễ</option>
                                    <option value="medium">Trung bình</option>
                                    <option value="hard">Khó</option>
                                </select>
                            </div>
                            <div className="qform-field">
                                <label htmlFor="qquestion-topic">Chủ đề</label>
                                <input id="qquestion-topic" name="topic" value={form.topic} onChange={handleChange} placeholder="VD: SQL JOIN" maxLength={255} />
                            </div>
                        </div>

                        <fieldset className="qquestion-options-field">
                            <div className="qquestion-options-head">
                                <div>
                                    <legend>{fillBlank ? 'Đáp án được chấp nhận' : 'Các phương án'} *</legend>
                                    <span>{fillBlank ? 'Có thể thêm nhiều cách viết tương đương.' : multipleChoice ? 'Chọn từ hai đáp án đúng trở lên.' : 'Chọn chính xác một đáp án đúng.'}</span>
                                </div>
                                <small>{options.length}/8</small>
                            </div>

                            <div className="qquestion-options-list">
                                {options.map((option, index) => {
                                    const optionLetter = String.fromCharCode(65 + index);
                                    return (
                                        <div className={`qquestion-option ${option.correct ? 'is-correct' : ''}`} key={`${form.question_type}-${index}`}>
                                            {!fillBlank ? (
                                                <label className="qquestion-correct-toggle" title={option.correct ? 'Đáp án đúng' : 'Đánh dấu là đáp án đúng'}>
                                                    <input
                                                        type={multipleChoice ? 'checkbox' : 'radio'}
                                                        name={multipleChoice ? `correct-option-${index}` : 'correct-option'}
                                                        checked={option.correct}
                                                        onChange={() => toggleCorrect(index)}
                                                    />
                                                    <span>{option.correct && <Check size={14} />}</span>
                                                    <small>{option.correct ? 'Đúng' : 'Chọn'}</small>
                                                </label>
                                            ) : (
                                                <span className="qquestion-accepted"><CheckCircle2 size={17} /> Hợp lệ</span>
                                            )}
                                            <span className="qquestion-option__letter">{optionLetter}</span>
                                            <input
                                                aria-label={fillBlank ? `Đáp án chấp nhận ${optionLetter}` : `Phương án ${optionLetter}`}
                                                value={option.text}
                                                disabled={form.question_type === 'true_false'}
                                                onChange={(event) => setOptionText(index, event.target.value)}
                                                placeholder={fillBlank ? `Nhập cách trả lời đúng ${optionLetter}...` : `Nhập phương án ${optionLetter}...`}
                                                maxLength={1000}
                                            />
                                            {options.length > (fillBlank ? 1 : 2) && form.question_type !== 'true_false' && (
                                                <button
                                                    type="button"
                                                    className="qquestion-option__delete"
                                                    aria-label={`Xóa ${fillBlank ? 'đáp án' : 'phương án'} ${optionLetter}`}
                                                    title="Xóa phương án"
                                                    onClick={() => setOptions((items) => items.filter((_, itemIndex) => itemIndex !== index))}
                                                >
                                                    <Trash2 size={16} />
                                                </button>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>

                            {options.length < 8 && form.question_type !== 'true_false' && (
                                <button type="button" className="qquestion-add-option" onClick={() => setOptions((items) => [...items, { text: '', correct: fillBlank }])}>
                                    <Plus size={15} /> Thêm {fillBlank ? 'đáp án chấp nhận' : 'phương án'}
                                </button>
                            )}
                        </fieldset>

                        <RichTextField
                            id="qquestion-explanation"
                            label="Lời giải"
                            value={form.explanation}
                            onChange={(value) => updateForm('explanation', value)}
                            placeholder="Giải thích vì sao đáp án đúng và các lỗi thường gặp..."
                            rows={4}
                            maxLength={10000}
                        />
                    </div>

                    <div className="qform-actions qquestion-actions">
                        <button type="button" className="qform-btn qform-btn--cancel" onClick={onClose}>Hủy</button>
                        <button type="submit" className="qform-btn qform-btn--save" disabled={saving || !form.content.trim()}>
                            {saving ? <Loader2 size={16} className="teacher-spin" /> : <Check size={16} />}
                            {saving ? 'Đang lưu...' : isEdit ? 'Cập nhật câu hỏi' : 'Lưu câu hỏi'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
