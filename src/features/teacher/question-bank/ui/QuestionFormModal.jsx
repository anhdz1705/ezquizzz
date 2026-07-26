import { useState } from 'react';
import { toast } from 'react-toastify';
import { X } from 'lucide-react';
import * as api from '@/services/teacherService';
import { getCategoryLabel } from '@/features/teacher/shared/lib/labels';

export default function QuestionFormModal({ editData, categories, onClose, onSaved }) {
    const isEdit = !!editData?.id;
    const [form, setForm] = useState({
        content: editData?.content || '',
        category_id: editData?.category_id || (categories[0]?.id || ''),
        topic: editData?.topic || '',
        difficulty: editData?.difficulty || 'medium',
        explanation: editData?.explanation || '',
    });
    const [options, setOptions] = useState(
        editData?.options?.length
            ? editData.options.map((o) => ({ text: o.option_text, correct: !!o.is_correct }))
            : [{ text: '', correct: true }, { text: '', correct: false }, { text: '', correct: false }, { text: '', correct: false }]
    );
    const [saving, setSaving] = useState(false);

    const handleChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
    const setOptionText = (i, text) => setOptions((arr) => arr.map((o, idx) => (idx === i ? { ...o, text } : o)));
    const toggleCorrect = (i) => setOptions((arr) => arr.map((o, idx) => (idx === i ? { ...o, correct: !o.correct } : o)));
    const removeOption = (i) => setOptions((arr) => arr.filter((_, idx) => idx !== i));
    const addOption = () => setOptions((arr) => [...arr, { text: '', correct: false }]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!form.content.trim()) { toast.error('Nội dung câu hỏi không được để trống.'); return; }
        const validOpts = options.filter((o) => o.text.trim());
        if (validOpts.length < 2) { toast.error('Cần ít nhất 2 đáp án.'); return; }
        if (!validOpts.some((o) => o.correct)) { toast.error('Phải chọn ít nhất 1 đáp án đúng.'); return; }

        setSaving(true);
        try {
            const payload = { ...form, options: validOpts.map((o) => ({ option_text: o.text.trim(), is_correct: o.correct })) };
            if (isEdit) {
                await api.updateQuestion(editData.id, payload);
                toast.success('Cập nhật thành công!');
            } else {
                await api.createQuestion(payload);
                toast.success('Thêm mới thành công!');
            }
            onSaved();
        } catch (err) {
            toast.error(err.message);
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="qform-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
            <div className="qform-modal">
                <div className="qform-modal__head">
                    <h2>{isEdit ? 'Sửa Câu Hỏi' : 'Thêm Câu Hỏi Mới'}</h2>
                    <button onClick={onClose} aria-label="Đóng">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6L6 18M6 6l12 12" /></svg>
                    </button>
                </div>
                <form className="qform-modal__body" onSubmit={handleSubmit}>
                    <div className="qform-field">
                        <label>Nội dung câu hỏi *</label>
                        <textarea name="content" value={form.content} onChange={handleChange} placeholder="Nhập nội dung câu hỏi..." />
                    </div>
                    <div className="qform-row" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
                        <div className="qform-field">
                            <label>Danh mục *</label>
                            <select name="category_id" value={form.category_id} onChange={handleChange}>
                                {categories.map((c) => <option key={c.id} value={c.id}>{getCategoryLabel(c)}</option>)}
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
                    </div>

                    <div className="qform-field" style={{ marginTop: 12 }}>
                        <label>Đáp án * <span style={{ fontWeight: 400, color: '#64748b', fontSize: 12 }}>(Tick vào đáp án đúng)</span></label>
                        {options.map((opt, i) => (
                            <div key={i} style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 12 }}>
                                <input type="checkbox" checked={opt.correct} onChange={() => toggleCorrect(i)} style={{ width: 22, height: 22, accentColor: '#2563eb' }} title="Đánh dấu đáp án đúng" />
                                <input type="text" value={opt.text} onChange={(e) => setOptionText(i, e.target.value)} placeholder={`Đáp án ${i + 1}`} style={{ flex: 1, padding: '12px 16px', border: '1px solid #e2e8f0', borderRadius: 10 }} />
                                {options.length > 2 && (
                                    <button type="button" onClick={() => removeOption(i)} style={{ padding: 10, background: '#f1f5f9', border: 'none', borderRadius: 8, color: '#64748b', cursor: 'pointer' }} title="Xóa">
                                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6L6 18M6 6l12 12" /></svg>
                                    </button>
                                )}
                            </div>
                        ))}
                        {options.length < 8 && (
                            <button type="button" onClick={addOption} style={{ marginTop: 8, padding: '10px 16px', background: 'transparent', border: '2px dashed #cbd5e1', borderRadius: 8, color: '#64748b', cursor: 'pointer', fontWeight: 600 }}>+ Thêm đáp án</button>
                        )}
                    </div>

                    <div className="qform-actions">
                        <button type="button" className="qform-btn qform-btn--cancel" onClick={onClose}>Hủy</button>
                        <button type="submit" className="qform-btn qform-btn--save" disabled={saving}>{saving ? 'Đang lưu...' : 'Lưu Câu Hỏi'}</button>
                    </div>
                </form>
            </div>
        </div>
    );
}
