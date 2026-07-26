import { useState } from 'react';
import { Save, X } from 'lucide-react';
import { makeSlug } from '../lib/slug';

export default function CategoryModal({ mode, category, saving, onClose, onSubmit }) {
    const [slugTouched, setSlugTouched] = useState(mode === 'edit');
    const [form, setForm] = useState(() => ({
        name: category?.name || '',
        slug: category?.slug || '',
        description: category?.description || '',
        icon: category?.icon || '',
        color: category?.color || '#2563eb',
        sort_order: category?.sort_order || 0,
        is_active: category?.is_active ?? true,
    }));

    const update = (field, value) => {
        setForm((current) => ({ ...current, [field]: value }));
    };

    const updateName = (value) => {
        setForm((current) => ({
            ...current,
            name: value,
            slug: slugTouched ? current.slug : makeSlug(value),
        }));
    };

    const submit = (event) => {
        event.preventDefault();
        onSubmit(form);
    };

    return (
        <div className="admin-modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
            <form className="admin-modal" onSubmit={submit}>
                <div className="admin-modal__head">
                    <h3>{mode === 'create' ? 'Thêm danh mục' : 'Sửa danh mục'}</h3>
                    <button type="button" className="admin-icon-btn" onClick={onClose} aria-label="Đóng">
                        <X size={17} />
                    </button>
                </div>
                <div className="admin-modal__body">
                    <div className="admin-form-grid">
                        <div className="admin-field">
                            <label>Tên danh mục</label>
                            <input className="admin-input" value={form.name} onChange={(event) => updateName(event.target.value)} required />
                        </div>
                        <div className="admin-field">
                            <label>Slug</label>
                            <input
                                className="admin-input"
                                value={form.slug}
                                onChange={(event) => {
                                    setSlugTouched(true);
                                    update('slug', makeSlug(event.target.value));
                                }}
                                required
                            />
                        </div>
                        <div className="admin-field">
                            <label>Icon</label>
                            <input className="admin-input" value={form.icon} onChange={(event) => update('icon', event.target.value)} placeholder="VD: calculator, code, book" />
                        </div>
                        <div className="admin-field">
                            <label>Thứ tự</label>
                            <input className="admin-input" type="number" value={form.sort_order} onChange={(event) => update('sort_order', event.target.value)} />
                        </div>
                        <div className="admin-field">
                            <label>Màu nhận diện</label>
                            <div className="admin-color-field">
                                <input type="color" value={form.color} onChange={(event) => update('color', event.target.value)} />
                                <input className="admin-input" value={form.color} onChange={(event) => update('color', event.target.value)} />
                            </div>
                        </div>
                        <div className="admin-field">
                            <label>Trạng thái</label>
                            <select className="admin-select" value={form.is_active ? 'active' : 'inactive'} onChange={(event) => update('is_active', event.target.value === 'active')}>
                                <option value="active">Đang dùng</option>
                                <option value="inactive">Ẩn</option>
                            </select>
                        </div>
                        <div className="admin-field admin-field--full">
                            <label>Mô tả</label>
                            <textarea className="admin-textarea" value={form.description} onChange={(event) => update('description', event.target.value)} />
                        </div>
                    </div>
                </div>
                <div className="admin-modal__footer">
                    <button type="button" className="admin-btn admin-btn--secondary" onClick={onClose}>Hủy</button>
                    <button type="submit" className="admin-btn admin-btn--primary" disabled={saving}>
                        <Save size={15} />
                        {saving ? 'Đang lưu...' : 'Lưu danh mục'}
                    </button>
                </div>
            </form>
        </div>
    );
}
