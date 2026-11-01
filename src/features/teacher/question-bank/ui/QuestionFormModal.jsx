import { useEffect, useState } from 'react';
import { Check, CheckCircle2, Loader2, Plus, Trash2, X } from 'lucide-react';
import { toast } from 'react-toastify';
import * as api from '@/features/teacher/api';
import RichTextField from './RichTextField';

const DEFAULT_OPTIONS = [
    { text: '', correct: true },
    { text: '', correct: false },
    { text: '', correct: false },
    { text: '', correct: false },
];

const getDefaultOptions = () => DEFAULT_OPTIONS.map((option) => ({ ...option }));

export default function QuestionFormModal({
    editData,
    categories = [],
    courses: initialCourses = [],
    defaultCourseId = '',
    onClose,
    onSaved,
}) {
    const isEdit = !!editData?.id;
    const [courses, setCourses] = useState(initialCourses);
    const [clos, setClos] = useState([]);
    const [form, setForm] = useState({
        content: editData?.content || '',
        category_id: editData?.category_id || (categories[0]?.id || ''),
        topic: editData?.topic || '',
        difficulty: editData?.difficulty || 'medium',
        question_type: editData?.question_type || 'single_choice',
        explanation: editData?.explanation || '',
        course_id: editData?.course_id
            ? String(editData.course_id)
            : (defaultCourseId && defaultCourseId !== 'all' && defaultCourseId !== 'unassigned'
                ? String(defaultCourseId)
                : (initialCourses[0]?.id ? String(initialCourses[0].id) : '')),
        clo_id: editData?.clos?.[0]?.clo_id
            ? String(editData.clos[0].clo_id)
            : (editData?.clo_id ? String(editData.clo_id) : ''),
        bloom_level: editData?.bloom_level || '',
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

    useEffect(() => {
        if (initialCourses.length > 0) {
            setCourses(initialCourses);
            if (!isEdit) {
                setForm((prev) => (prev.course_id ? prev : { ...prev, course_id: String(initialCourses[0].id) }));
            }
            return undefined;
        }
        let mounted = true;
        const fetchCourses = async () => {
            try {
                const res = await api.getCourses({ status: 'active' });
                const list = res?.courses || res?.data || (Array.isArray(res) ? res : []);
                if (mounted) {
                    setCourses(list);
                    if (!isEdit && list[0]?.id) {
                        setForm((prev) => (prev.course_id ? prev : { ...prev, course_id: String(list[0].id) }));
                    }
                }
            } catch (err) {
                console.error('Failed to load courses', err);
            }
        };
        fetchCourses();
        return () => { mounted = false; };
    }, [initialCourses, isEdit]);

    useEffect(() => {
        let mounted = true;
        if (!form.course_id) {
            setClos([]);
            return;
        }
        const fetchClos = async () => {
            try {
                const res = await api.getCourseClos(form.course_id);
                if (mounted) {
                    const cloList = res?.clos || res?.data || (Array.isArray(res) ? res : []);
                    const activeClos = cloList.filter((c) => c.is_active !== false);
                    setClos(activeClos);
                }
            } catch (err) {
                console.error('Failed to load course CLOs', err);
            }
        };
        fetchClos();
        return () => { mounted = false; };
    }, [form.course_id]);

    const updateForm = (field, value) => setForm((current) => ({ ...current, [field]: value }));
    const handleChange = (event) => updateForm(event.target.name, event.target.value);

    const handleCourseChange = (event) => {
        const nextCourseId = event.target.value;
        setForm((current) => ({
            ...current,
            course_id: nextCourseId,
            clo_id: '',
        }));
    };

    const handleCloChange = (event) => {
        const nextCloId = event.target.value;
        const selectedClo = clos.find((c) => String(c.id) === String(nextCloId));
        setForm((current) => {
            const nextBloom = selectedClo?.bloom_level || current.bloom_level;
            let nextDiff = current.difficulty;
            if (nextBloom) {
                if (nextBloom === 'remember') nextDiff = 'easy';
                else if (['understand', 'apply'].includes(nextBloom)) nextDiff = 'medium';
                else if (['analyze', 'evaluate', 'create'].includes(nextBloom)) nextDiff = 'hard';
            }
            return {
                ...current,
                clo_id: nextCloId,
                bloom_level: nextBloom || current.bloom_level,
                difficulty: nextDiff,
            };
        });
    };

    const handleBloomChange = (event) => {
        const nextBloom = event.target.value;
        setForm((current) => {
            let nextDiff = current.difficulty;
            if (nextBloom === 'remember') nextDiff = 'easy';
            else if (['understand', 'apply'].includes(nextBloom)) nextDiff = 'medium';
            else if (['analyze', 'evaluate', 'create'].includes(nextBloom)) nextDiff = 'hard';
            return {
                ...current,
                bloom_level: nextBloom,
                difficulty: nextDiff,
            };
        });
    };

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
        if (!form.course_id) {
            toast.error('Vui lòng chọn học phần đào tạo cho câu hỏi.');
            return;
        }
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
        const selectedCourse = courses.find((c) => String(c.id) === String(form.course_id));
        const isInstructorProposal = !isEdit && selectedCourse && selectedCourse.assignment_role === 'instructor';

        try {
            const payload = {
                ...form,
                category_id: form.category_id ? Number(form.category_id) : null,
                course_id: Number(form.course_id),
                clo_id: form.clo_id ? Number(form.clo_id) : null,
                bloom_level: form.bloom_level || null,
                options: validOptions,
            };
            if (isEdit) await api.updateQuestion(editData.id, payload);
            else await api.createQuestion(payload);
            toast.success(
                isInstructorProposal
                    ? 'Đã gửi đề xuất câu hỏi mới vào hàng đợi duyệt của học phần.'
                    : isEdit
                        ? 'Cập nhật câu hỏi thành công.'
                        : 'Thêm câu hỏi thành công.'
            );
            onSaved();
        } catch (error) {
            toast.error(error.message);
        } finally {
            setSaving(false);
        }
    };

    const selectedCourse = courses.find((c) => String(c.id) === String(form.course_id));
    const isInstructorProposal = !isEdit && selectedCourse && selectedCourse.assignment_role === 'instructor';
    const fillBlank = form.question_type === 'fill_blank';
    const multipleChoice = form.question_type === 'multiple_choice';
    return (
        <div className="qform-overlay" onClick={(event) => event.target === event.currentTarget && onClose()}>
            <div className="qform-modal qquestion-modal" role="dialog" aria-modal="true" aria-labelledby="qquestion-title">
                <div className="qform-modal__head qquestion-head">
                    <div>
                        <h2 id="qquestion-title">
                            {isInstructorProposal
                                ? 'Đề xuất câu hỏi mới cho học phần'
                                : isEdit
                                    ? 'Chỉnh sửa câu hỏi'
                                    : 'Thêm câu hỏi mới'}
                        </h2>
                        <p>
                            {isInstructorProposal
                                ? 'Câu hỏi sẽ được chuyển đến Chủ nhiệm học phần duyệt trước khi đưa vào ngân hàng chính thức.'
                                : 'Soạn nội dung, cấu hình đáp án và chuẩn đầu ra trong một luồng.'}
                        </p>
                    </div>
                    <button type="button" onClick={onClose} aria-label="Đóng"><X size={19} /></button>
                </div>

                <form className="qquestion-form" onSubmit={handleSubmit}>
                    <div className="qform-modal__body qquestion-body">
                        {/* 1. Nội dung câu hỏi */}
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

                        {/* 2. Các phương án & Đáp án đúng (kèm chọn loại câu hỏi ngay tại đầu khối) */}
                        <fieldset className="qquestion-options-field">
                            <div className="qquestion-options-head">
                                <div className="qquestion-options-head__title">
                                    <legend>{fillBlank ? 'Đáp án được chấp nhận' : 'Các phương án'} *</legend>
                                    <span>{fillBlank ? 'Có thể thêm nhiều cách viết tương đương.' : multipleChoice ? 'Chọn từ hai đáp án đúng trở lên.' : 'Chọn chính xác một đáp án đúng.'}</span>
                                </div>
                                <div className="qquestion-options-head__controls">
                                    <div className="qquestion-type-select-wrap">
                                        <label htmlFor="qquestion-type">Loại câu hỏi:</label>
                                        <select id="qquestion-type" name="question_type" value={form.question_type} onChange={changeType}>
                                            <option value="single_choice">Một đáp án đúng</option>
                                            <option value="multiple_choice">Nhiều đáp án đúng</option>
                                            <option value="true_false">Đúng / Sai</option>
                                            <option value="fill_blank">Điền khuyết</option>
                                        </select>
                                    </div>
                                    <small className="qquestion-options-count">{options.length}/8</small>
                                </div>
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

                        {/* 3. Lời giải / Giải thích chi tiết */}
                        <RichTextField
                            id="qquestion-explanation"
                            label="Lời giải"
                            value={form.explanation}
                            onChange={(value) => updateForm('explanation', value)}
                            placeholder="Giải thích vì sao đáp án đúng và các lỗi thường gặp..."
                            rows={4}
                            maxLength={10000}
                        />

                        {/* 4. Chuẩn đầu ra & Phân loại học phần (đặt dưới cùng) */}
                        <div className="qquestion-metadata-panel">
                            <div className="qquestion-metadata-panel__title">
                                <strong>Chuẩn đầu ra & Phân loại học phần</strong>
                                <span>Gắn chuẩn CLO, thang đo Bloom và chủ đề bài học</span>
                            </div>

                            <div className="qform-row qquestion-settings-grid qquestion-settings-grid--outcomes">
                                <div className="qform-field">
                                    <label htmlFor="qquestion-course">Học phần đào tạo *</label>
                                    <select
                                        id="qquestion-course"
                                        name="course_id"
                                        value={form.course_id}
                                        onChange={handleCourseChange}
                                        required
                                    >
                                        <option value="">-- Chọn học phần đào tạo --</option>
                                        {courses.map((course) => (
                                            <option key={course.id} value={course.id}>
                                                [{course.code}] {course.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div className="qform-field">
                                    <label htmlFor="qquestion-clo">Chuẩn đầu ra (CLO)</label>
                                    <select
                                        id="qquestion-clo"
                                        name="clo_id"
                                        value={form.clo_id}
                                        onChange={handleCloChange}
                                        disabled={!form.course_id}
                                    >
                                        <option value="">{form.course_id ? '-- Chọn CLO --' : '-- Chọn học phần trước --'}</option>
                                        {clos.map((c) => (
                                            <option key={c.id} value={c.id}>
                                                {c.code} {c.bloom_level ? `(${c.bloom_level})` : ''} - {c.description.slice(0, 36)}{c.description.length > 36 ? '...' : ''}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div className="qform-field">
                                    <label htmlFor="qquestion-bloom">Thang Bloom</label>
                                    <select id="qquestion-bloom" name="bloom_level" value={form.bloom_level} onChange={handleBloomChange}>
                                        <option value="">-- Tự động theo CLO / Chưa gắn --</option>
                                        <option value="remember">Nhớ (Remember)</option>
                                        <option value="understand">Hiểu (Understand)</option>
                                        <option value="apply">Vận dụng (Apply)</option>
                                        <option value="analyze">Phân tích (Analyze)</option>
                                        <option value="evaluate">Đánh giá (Evaluate)</option>
                                        <option value="create">Sáng tạo (Create)</option>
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
                            </div>


                        </div>
                    </div>

                    <div className="qform-actions qquestion-actions">
                        <button type="button" className="qform-btn qform-btn--cancel" onClick={onClose}>Hủy</button>
                        <button type="submit" className="qform-btn qform-btn--save" disabled={saving || !form.content.trim()}>
                            {saving ? <Loader2 size={16} className="teacher-spin" /> : <Check size={16} />}
                            {saving ? 'Đang lưu...' : isInstructorProposal ? 'Gửi đề xuất câu hỏi' : isEdit ? 'Cập nhật câu hỏi' : 'Lưu câu hỏi'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
