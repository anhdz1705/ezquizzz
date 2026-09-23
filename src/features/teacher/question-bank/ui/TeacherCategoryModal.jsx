import { useState } from 'react';
import { Check, FolderPlus, X } from 'lucide-react';
import { toast } from 'react-toastify';
import * as api from '@/features/teacher/api';

const CATEGORY_COLORS = [
    { value: '#4F6FD8', label: 'Xanh lam' },
    { value: '#2E8B78', label: 'Xanh ngọc' },
    { value: '#8B6AC8', label: 'Tím' },
    { value: '#C47A3A', label: 'Cam đất' },
    { value: '#C45C72', label: 'Hồng trầm' },
    { value: '#6E8B4E', label: 'Xanh lá' },
    { value: '#3C7D9E', label: 'Xanh biển' },
    { value: '#64748B', label: 'Xám slate' },
];

export default function TeacherCategoryModal({ onClose, onCreated }) {
    const [form, setForm] = useState({ name: '', description: '', icon: '', color: CATEGORY_COLORS[1].value });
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
            const result = await api.createCategory({
                ...form,
                name: form.name.trim(),
                description: form.description.trim(),
                icon: form.icon.trim().toUpperCase(),
            });
            toast.success(result.message || 'Đã tạo danh mục cá nhân.');
            onCreated(result.data);
        } catch (error) {
            toast.error(error.message);
        } finally {
            setSaving(false);
        }
    };

    const previewIcon = form.icon.trim().toUpperCase() || form.name.trim().slice(0, 2).toUpperCase() || 'DM';
    const previewName = form.name.trim() || 'Tên danh mục';

    return (
        <div className="qform-overlay" onClick={(event) => event.target === event.currentTarget && onClose()}>
            <div className="qform-modal qcategory-modal" role="dialog" aria-modal="true" aria-labelledby="qcategory-title">
                <div className="qform-modal__head qcategory-head">
                    <div>
                        <h2 id="qcategory-title">Tạo danh mục cá nhân</h2>
                        <p>Thiết lập nhãn dùng thống nhất trong ngân hàng câu hỏi.</p>
                    </div>
                    <button type="button" onClick={onClose} aria-label="Đóng">
                        <X size={19} />
                    </button>
                </div>
                <form className="qform-modal__body qcategory-body" onSubmit={handleSubmit}>
                    <div className="qcategory-name-grid">
                        <div className="qform-field">
                            <label htmlFor="qcategory-name">Tên danh mục *</label>
                            <input id="qcategory-name" value={form.name} onChange={(event) => update('name', event.target.value)} placeholder="VD: Triết học Mác-Lênin" maxLength={100} autoFocus />
                        </div>
                        <div className="qform-field">
                            <label htmlFor="qcategory-icon">Ký hiệu</label>
                            <input id="qcategory-icon" value={form.icon} onChange={(event) => update('icon', event.target.value.slice(0, 4))} placeholder="TH" maxLength={4} />
                        </div>
                    </div>

                    <div className="qform-field">
                        <label htmlFor="qcategory-description">Mô tả</label>
                        <textarea id="qcategory-description" value={form.description} onChange={(event) => update('description', event.target.value)} placeholder="Mô tả ngắn về học phần hoặc nhóm kiến thức..." rows="3" maxLength={500} />
                    </div>

                    <fieldset className="qcategory-color-field">
                        <legend>Màu nhận diện</legend>
                        <div className="qcategory-swatches" role="radiogroup" aria-label="Chọn màu danh mục">
                            {CATEGORY_COLORS.map((color) => (
                                <button
                                    type="button"
                                    role="radio"
                                    aria-checked={form.color === color.value}
                                    aria-label={color.label}
                                    title={color.label}
                                    className={form.color === color.value ? 'is-selected' : ''}
                                    style={{ '--qcategory-color': color.value }}
                                    onClick={() => update('color', color.value)}
                                    key={color.value}
                                >
                                    {form.color === color.value && <Check size={15} />}
                                </button>
                            ))}
                        </div>
                    </fieldset>

                    <div className="qcategory-preview">
                        <div>
                            <span>Xem trước trực tiếp</span>
                            <small>Tag sẽ xuất hiện trong bảng và bộ lọc</small>
                        </div>
                        <span
                            className="qcategory-preview__tag"
                            style={{
                                '--qcategory-color': form.color,
                                '--qcategory-background': `${form.color}18`,
                            }}
                        >
                            <b>{previewIcon}</b>
                            {previewName}
                        </span>
                    </div>

                    <div className="qform-actions qcategory-actions">
                        <button type="button" className="qform-btn qform-btn--cancel" onClick={onClose}>Hủy</button>
                        <button type="submit" className="qform-btn qform-btn--save" disabled={saving || !form.name.trim()}>
                            {saving ? 'Đang tạo...' : <><FolderPlus size={16} /> Tạo danh mục</>}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
