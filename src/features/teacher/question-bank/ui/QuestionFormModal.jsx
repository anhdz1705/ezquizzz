import { useState } from 'react';
import { toast } from 'react-toastify';
import * as api from '@/features/teacher/api';
import { getCategoryLabel } from '@/features/teacher/shared/lib/labels';

const DEFAULT_OPTIONS = [
    { text: '', correct: true },
    { text: '', correct: false },
    { text: '', correct: false },
    { text: '', correct: false },
];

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
            : DEFAULT_OPTIONS
    );
    const [saving, setSaving] = useState(false);

    const handleChange = (event) => setForm((current) => ({
        ...current,
        [event.target.name]: event.target.value,
    }));
    const changeType = (event) => {
        const questionType = event.target.value;
        setForm((current) => ({ ...current, question_type: questionType }));
        if (questionType === 'true_false') {
            setOptions([
                { text: 'Đúng', correct: true },
                { text: 'Sai', correct: false },
            ]);
        } else if (questionType === 'fill_blank') {
            setOptions([{ text: '', correct: true }]);
        } else {
            setOptions(DEFAULT_OPTIONS);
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
    return (
        <div className="qform-overlay" onClick={(event) => event.target === event.currentTarget && onClose()}>
            <div className="qform-modal">
                <div className="qform-modal__head">
                    <h2>{isEdit ? 'Sửa câu hỏi' : 'Thêm câu hỏi mới'}</h2>
                    <button type="button" onClick={onClose} aria-label="Đóng">×</button>
                </div>
                <form className="qform-modal__body" onSubmit={handleSubmit}>
                    <div className="qform-field">
                        <label>Nội dung câu hỏi *</label>
                        <textarea name="content" value={form.content} onChange={handleChange} required />
                    </div>
                    <div className="qform-row feat-question-grid">
                        <div className="qform-field">
                            <label>Danh mục *</label>
                            <select name="category_id" value={form.category_id} onChange={handleChange}>
                                {categories.map((category) => (
                                    <option key={category.id} value={category.id}>{getCategoryLabel(category)}</option>
                                ))}
                            </select>
                        </div>
                        <div className="qform-field">
                            <label>Loại câu hỏi</label>
                            <select name="question_type" value={form.question_type} onChange={changeType}>
                                <option value="single_choice">Một đáp án đúng</option>
                                <option value="multiple_choice">Nhiều đáp án đúng</option>
                                <option value="true_false">Đúng / Sai</option>
                                <option value="fill_blank">Điền khuyết</option>
                            </select>
                        </div>
                        <div className="qform-field">
                            <label>Độ khó</label>
                            <select name="difficulty" value={form.difficulty} onChange={handleChange}>
                                <option value="easy">Dễ</option>
                                <option value="medium">Trung bình</option>
                                <option value="hard">Khó</option>
                            </select>
                        </div>
                        <div className="qform-field">
                            <label>Chủ đề</label>
                            <input name="topic" value={form.topic} onChange={handleChange} />
                        </div>
                    </div>
                    <div className="qform-field">
                        <label>{fillBlank ? 'Đáp án được chấp nhận *' : 'Các phương án *'}</label>
                        {options.map((option, index) => (
                            <div className="feat-option-row" key={`${form.question_type}-${index}`}>
                                {!fillBlank && (
                                    <input
                                        type={form.question_type === 'multiple_choice' ? 'checkbox' : 'radio'}
                                        name="correct-option"
                                        checked={option.correct}
                                        onChange={() => toggleCorrect(index)}
                                    />
                                )}
                                <input
                                    value={option.text}
                                    disabled={form.question_type === 'true_false'}
                                    onChange={(event) => setOptionText(index, event.target.value)}
                                    placeholder={fillBlank ? `Cách trả lời đúng ${index + 1}` : `Phương án ${index + 1}`}
                                />
                                {options.length > (fillBlank ? 1 : 2) && form.question_type !== 'true_false' && (
                                    <button type="button" onClick={() => setOptions((items) => items.filter((_, itemIndex) => itemIndex !== index))}>×</button>
                                )}
                            </div>
                        ))}
                        {options.length < 8 && form.question_type !== 'true_false' && (
                            <button type="button" className="feat-button feat-button--quiet" onClick={() => setOptions((items) => [...items, { text: '', correct: fillBlank }])}>
                                + Thêm {fillBlank ? 'đáp án chấp nhận' : 'phương án'}
                            </button>
                        )}
                    </div>
                    <div className="qform-field">
                        <label>Lời giải</label>
                        <textarea name="explanation" value={form.explanation} onChange={handleChange} />
                    </div>
                    <div className="qform-actions">
                        <button type="button" className="qform-btn qform-btn--cancel" onClick={onClose}>Hủy</button>
                        <button type="submit" className="qform-btn qform-btn--save" disabled={saving}>{saving ? 'Đang lưu...' : 'Lưu câu hỏi'}</button>
                    </div>
                </form>
            </div>
        </div>
    );
}
