import { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { CheckCircle2, Edit3, EllipsisVertical, EyeOff, FolderTree, Plus, Trash2 } from 'lucide-react';
import * as adminApi from '@/features/admin/api';
import { formatNumber, getInitial } from '@/features/admin/shared/lib/format';
import { LoadingBlock, ErrorBlock, EmptyBlock } from '@/features/admin/shared/ui/blocks';
import CategoryModal from './CategoryModal';
import ConfirmModal from '@/shared/ui/ConfirmModal';

export default function CategoriesPanel({ onChanged }) {
    const [categories, setCategories] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [modal, setModal] = useState(null);
    const [saving, setSaving] = useState(false);
    const [actionId, setActionId] = useState(null);
    const [openActionId, setOpenActionId] = useState(null);
    const [confirmAction, setConfirmAction] = useState(null);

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

    useEffect(() => {
        if (openActionId === null) return undefined;
        const closeMenu = (event) => {
            if (!event.target.closest('[data-admin-category-actions]')) setOpenActionId(null);
        };
        const closeOnEscape = (event) => {
            if (event.key === 'Escape') setOpenActionId(null);
        };
        document.addEventListener('pointerdown', closeMenu);
        document.addEventListener('keydown', closeOnEscape);
        return () => {
            document.removeEventListener('pointerdown', closeMenu);
            document.removeEventListener('keydown', closeOnEscape);
        };
    }, [openActionId]);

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
        setOpenActionId(null);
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

    const deleteCategory = (category) => {
        setOpenActionId(null);
        setConfirmAction({
            title: `Xóa danh mục "${category.name}"`,
            message: 'Nếu danh mục này đã có bài thi hoặc câu hỏi liên kết, hệ thống sẽ tự động chuyển sang trạng thái ẩn để bảo toàn dữ liệu.',
            confirmText: 'Xác nhận xóa',
            confirmVariant: 'danger',
            onConfirm: async () => {
                setConfirmAction(null);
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
            },
        });
    };

    return (
        <section className="admin-section admin-categories-panel">
            <header className="admin-categories-heading">
                <div>
                    <h2>Danh mục</h2>
                    <p>Admin tạo danh mục hệ thống dùng chung; danh mục cá nhân do giảng viên tự tạo trong dashboard riêng.</p>
                </div>
                <button type="button" className="admin-btn admin-btn--primary admin-categories-add" onClick={() => setModal({ mode: 'create', category: null })}>
                    <Plus size={15} />
                    Thêm danh mục
                </button>
            </header>

            {error ? (
                <ErrorBlock message={error} onRetry={loadCategories} />
            ) : loading ? (
                <LoadingBlock
                    label="Đang tải danh mục bài thi..."
                    subLabel="Đang kiểm tra số lượng đề thi và phân loại câu hỏi..."
                />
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
                                    <span className={`admin-category-status ${category.is_active ? 'is-active' : 'is-hidden'}`}>
                                        {category.is_active ? <CheckCircle2 size={13} /> : <EyeOff size={13} />}
                                        {category.is_active ? 'Đang dùng' : 'Đang ẩn'}
                                    </span>
                                </div>
                            </div>
                            <div className="admin-category-metrics">
                                <span>{formatNumber(category.quiz_count)} bài thi</span>
                                <span>{formatNumber(category.question_count)} câu hỏi</span>
                                <span>{formatNumber(category.attempt_count)} lượt thi</span>
                            </div>
                            <div className="admin-row-actions admin-category-actions" data-admin-category-actions>
                                <button
                                    type="button"
                                    className="admin-category-actions__edit"
                                    onClick={() => {
                                        setOpenActionId(null);
                                        setModal({ mode: 'edit', category });
                                    }}
                                    aria-label={`Sửa danh mục ${category.name}`}
                                    title="Sửa danh mục"
                                >
                                    <Edit3 size={15} />
                                </button>
                                <button
                                    type="button"
                                    className="admin-category-actions__trigger"
                                    disabled={actionId === category.id}
                                    onClick={() => setOpenActionId((current) => current === category.id ? null : category.id)}
                                    aria-label={`Mở thao tác cho danh mục ${category.name}`}
                                    aria-haspopup="menu"
                                    aria-expanded={openActionId === category.id}
                                >
                                    <EllipsisVertical size={17} />
                                </button>
                                {openActionId === category.id && (
                                    <div className="admin-category-actions__menu" role="menu">
                                        <button type="button" onClick={() => toggleCategory(category)} role="menuitem">
                                            {category.is_active ? <EyeOff size={15} /> : <CheckCircle2 size={15} />}
                                            <span>
                                                <strong>{category.is_active ? 'Ẩn danh mục' : 'Khôi phục danh mục'}</strong>
                                                <small>{category.is_active ? 'Ngừng hiển thị khi tạo nội dung mới' : 'Cho phép sử dụng trở lại'}</small>
                                            </span>
                                        </button>
                                        <button type="button" className="is-destructive" onClick={() => deleteCategory(category)} role="menuitem">
                                            <Trash2 size={15} />
                                            <span>
                                                <strong>Xóa danh mục</strong>
                                                <small>Yêu cầu xác nhận trước khi xóa</small>
                                            </span>
                                        </button>
                                    </div>
                                )}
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

            <ConfirmModal
                isOpen={!!confirmAction}
                title={confirmAction?.title}
                message={confirmAction?.message}
                confirmText={confirmAction?.confirmText}
                confirmVariant={confirmAction?.confirmVariant}
                loading={confirmAction?.loading}
                onConfirm={confirmAction?.onConfirm}
                onClose={() => setConfirmAction(null)}
            />
        </section>
    );
}
