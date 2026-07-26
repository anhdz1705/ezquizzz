import { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { CheckCircle2, Edit3, EyeOff, FolderTree, Plus, Trash2, X } from 'lucide-react';
import * as adminApi from '@/services/adminService';
import { formatNumber, getInitial } from '@/features/admin/shared/lib/format';
import { LoadingBlock, ErrorBlock, EmptyBlock } from '@/features/admin/shared/ui/blocks';
import CategoryModal from './CategoryModal';

export default function CategoriesPanel({ onChanged }) {
    const [categories, setCategories] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [modal, setModal] = useState(null);
    const [saving, setSaving] = useState(false);
    const [actionId, setActionId] = useState(null);

    const loadCategories = useCallback(async () => {
        setLoading(true);
        try {
            const result = await adminApi.getAdminCategories({ includeInactive: true });
            setCategories(result.data || []);
            setError('');
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadCategories();
    }, [loadCategories]);

    const saveCategory = async (form) => {
        setSaving(true);
        try {
            const payload = {
                ...form,
                sort_order: Number(form.sort_order) || 0,
            };
            const result = modal.mode === 'create'
                ? await adminApi.createAdminCategory(payload)
                : await adminApi.updateAdminCategory(modal.category.id, payload);
            toast.success(result.message || 'Đã lưu danh mục.');
            setModal(null);
            await loadCategories();
            onChanged();
        } catch (err) {
            toast.error(err.message);
        } finally {
            setSaving(false);
        }
    };

    const toggleCategory = async (category) => {
        setActionId(category.id);
        try {
            const result = await adminApi.updateAdminCategory(category.id, { is_active: !category.is_active });
            toast.success(result.message || 'Đã cập nhật danh mục.');
            await loadCategories();
            onChanged();
        } catch (err) {
            toast.error(err.message);
        } finally {
            setActionId(null);
        }
    };

    const deleteCategory = async (category) => {
        const confirmed = window.confirm(`Xóa danh mục "${category.name}"? Nếu danh mục đã có bài thi hoặc câu hỏi, hệ thống sẽ chuyển sang trạng thái ẩn.`);
        if (!confirmed) return;

        setActionId(category.id);
        try {
            const result = await adminApi.deleteAdminCategory(category.id);
            toast.success(result.message || 'Đã xóa danh mục.');
            await loadCategories();
            onChanged();
        } catch (err) {
            toast.error(err.message);
        } finally {
            setActionId(null);
        }
    };

    return (
        <section className="admin-section">
            <div className="admin-toolbar">
                <div>
                    <strong>Danh mục hệ thống</strong>
                    <p style={{ margin: '4px 0 0', color: '#64748b', fontSize: 13 }}>
                        Admin tạo danh mục hệ thống dùng chung; danh mục cá nhân do giảng viên tự tạo trong dashboard riêng.
                    </p>
                </div>
                <button className="admin-btn admin-btn--primary" onClick={() => setModal({ mode: 'create', category: null })}>
                    <Plus size={15} />
                    Thêm danh mục
                </button>
            </div>

            {error ? (
                <ErrorBlock message={error} onRetry={loadCategories} />
            ) : loading ? (
                <LoadingBlock label="Đang tải danh mục..." />
            ) : categories.length ? (
                <div className="admin-category-grid">
                    {categories.map((category) => (
                        <div className="admin-category-row" key={category.id}>
                            <div className="admin-category-name">
                                <div className="admin-category-swatch" style={{ background: category.color || '#2563eb' }}>
                                    {category.icon ? category.icon.slice(0, 2).toUpperCase() : getInitial(category.name)}
                                </div>
                                <div>
                                    <strong>{category.name}</strong>
                                    <span>/{category.slug} · {category.description || 'Chưa có mô tả'}</span>
                                    <span>{category.is_active ? <CheckCircle2 size={13} /> : <EyeOff size={13} />} {category.is_active ? 'Đang dùng' : 'Đang ẩn'}</span>
                                </div>
                            </div>
                            <div className="admin-category-metrics">
                                <span>{formatNumber(category.quiz_count)} bài thi</span>
                                <span>{formatNumber(category.question_count)} câu hỏi</span>
                                <span>{formatNumber(category.attempt_count)} lượt thi</span>
                            </div>
                            <div className="admin-row-actions">
                                <button className="admin-btn admin-btn--secondary" onClick={() => setModal({ mode: 'edit', category })}>
                                    <Edit3 size={15} />
                                    Sửa
                                </button>
                                <button className="admin-btn admin-btn--warning" disabled={actionId === category.id} onClick={() => toggleCategory(category)}>
                                    {category.is_active ? <EyeOff size={15} /> : <CheckCircle2 size={15} />}
                                    {category.is_active ? 'Ẩn' : 'Khôi phục'}
                                </button>
                                <button className="admin-btn admin-btn--danger" disabled={actionId === category.id} onClick={() => deleteCategory(category)}>
                                    <Trash2 size={15} />
                                    Xóa
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            ) : (
                <EmptyBlock icon={FolderTree} title="Chưa có danh mục" description="Thêm danh mục đầu tiên để giảng viên tạo bài thi." />
            )}

            {modal && (
                <CategoryModal
                    mode={modal.mode}
                    category={modal.category}
                    saving={saving}
                    onClose={() => setModal(null)}
                    onSubmit={saveCategory}
                />
            )}
        </section>
    );
}
