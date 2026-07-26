import { useState } from 'react';
import { toast } from 'react-toastify';
import * as api from '@/services/teacherService';

export default function TeacherCategoryModal({ onClose, onCreated }) {
    const [form, setForm] = useState({ name: '', description: '', icon: '', color: '#059669' });
    const [saving, setSaving] = useState(false);

    const update = (field, value) => setForm((current) => ({ ...current, [field]: value }));

    const handleSubmit = async (event) => {
        event.preventDefault();
        if (!form.name.trim()) {
            toast.error('Vui lòng nhập tên danh mục.');
            return;
        }

        setSaving(true);
        try {
            const result = await api.createCategory(form);
            toast.success(result.message || 'Đã tạo danh mục cá nhân.');
            onCreated(result.data);
        } catch (error) {
            toast.error(error.message);
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="qform-overlay" onClick={(event) => event.target === event.currentTarget && onClose()}>
            <div className="qform-modal" style={{ maxWidth: 560 }}>
                <div className="qform-modal__head">
                    <h2>Tạo danh mục cá nhân</h2>
                    <button type="button" onClick={onClose} aria-label="Đóng">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6L6 18M6 6l12 12" /></svg>
                    </button>
                </div>
                <form className="qform-modal__body" onSubmit={handleSubmit}>
                    <div className="qform-field">
                        <label>Tên danh mục *</label>
                        <input value={form.name} onChange={(event) => update('name', event.target.value)} placeholder="VD: Triết học Mác-Lênin" />
                    </div>
                    <div className="qform-field">
                        <label>Mô tả</label>
                        <textarea value={form.description} onChange={(event) => update('description', event.target.value)} placeholder="Mô tả ngắn về học phần hoặc nhóm kiến thức..." />
                    </div>
                    <div className="qform-row" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
                        <div className="qform-field">
                            <label>Ký hiệu</label>
                            <input value={form.icon} onChange={(event) => update('icon', event.target.value)} placeholder="VD: TH" maxLength={12} />
                        </div>
                        <div className="qform-field">
                            <label>Màu</label>
                            <input type="color" value={form.color} onChange={(event) => update('color', event.target.value)} />
                        </div>
                    </div>
                    <div className="qform-actions">
                        <button type="button" className="qform-btn qform-btn--cancel" onClick={onClose}>Hủy</button>
                        <button type="submit" className="qform-btn qform-btn--save" disabled={saving}>{saving ? 'Đang tạo...' : 'Tạo danh mục'}</button>
                    </div>
                </form>
            </div>
        </div>
    );
}
