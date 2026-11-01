import { useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import {
    AlertCircle,
    Check,
    CheckCircle,
    Edit3,
    Layers,
    Loader2,
    PieChart,
    Plus,
    Sparkles,
    Trash2,
    X,
} from 'lucide-react';
import * as api from '@/features/teacher/api';
import ConfirmModal from '@/shared/ui/ConfirmModal';

const GROUP_LABELS = {
    regular: 'Đánh giá thường xuyên',
    midterm: 'Đánh giá giữa kỳ',
    final: 'Đánh giá cuối kỳ',
};

const GROUP_COLORS = {
    regular: { bg: '#eff6ff', text: '#1d4ed8', border: '#bfdbfe' },
    midterm: { bg: '#fef3c7', text: '#b45309', border: '#fde68a' },
    final: { bg: '#f5f3ff', text: '#6d28d9', border: '#ddd6fe' },
};

export default function ComponentsTab({ course, clos, components, canManageSyllabus: canManageProp, onRefresh }) {
    const canManageSyllabus = canManageProp !== undefined ? canManageProp : course?.can_manage_syllabus !== false;
    const [modalOpen, setModalOpen] = useState(false);
    const [editingComponent, setEditingComponent] = useState(null);
    const [deleteTargetComp, setDeleteTargetComp] = useState(null);
    const [deletingComp, setDeletingComp] = useState(false);

    // Total course weight
    const totalWeight = useMemo(() => {
        return components.reduce((acc, c) => acc + Number(c.weight || 0), 0);
    }, [components]);

    const isWeight100 = Math.abs(totalWeight - 100) < 0.01;

    const handleAdd = () => {
        if (clos.length === 0) {
            toast.warn('Vui lòng tạo ít nhất một Chuẩn đầu ra (CLO) trước khi tạo thành phần đánh giá.');
            return;
        }
        setEditingComponent(null);
        setModalOpen(true);
    };

    const handleEdit = (comp) => {
        setEditingComponent(comp);
        setModalOpen(true);
    };

    const handleDelete = (comp) => {
        setDeleteTargetComp(comp);
    };

    const handleConfirmDeleteComp = async () => {
        if (!deleteTargetComp) return;
        setDeletingComp(true);
        try {
            await api.deleteComponent(deleteTargetComp.id);
            toast.success(`Đã xóa thành phần ${deleteTargetComp.name}!`);
            setDeleteTargetComp(null);
            onRefresh();
        } catch (err) {
            toast.error(err.message || 'Lỗi khi xóa thành phần đánh giá.');
        } finally {
            setDeletingComp(false);
        }
    };

    return (
        <div className="clo-tab-pane">
            {/* Header Toolbar */}
            <div className="clo-subtab-toolbar">
                <div className="clo-subtab-toolbar__intro">
                    <Layers size={18} className="clo-subtab-icon" />
                    <div>
                        <h3 className="clo-subtab-title">
                            Thành phần Đánh giá & Phân bổ Chuẩn đầu ra
                        </h3>
                        <p className="clo-subtab-desc">
                            Quy định các đầu điểm (trọng số học phần) và tỷ lệ phân bổ vào từng chuẩn đầu ra (CLO).
                        </p>
                    </div>
                </div>

                {canManageSyllabus && (
                    <button type="button" className="clo-btn-compact-primary" onClick={handleAdd}>
                        <Plus size={14} />
                        Thêm thành phần
                    </button>
                )}
            </div>

            {/* Total Weight Alert Card */}
            <div
                className={`clo-weight-banner ${
                    isWeight100
                        ? 'clo-weight-banner--success'
                        : totalWeight > 100
                        ? 'clo-weight-banner--danger'
                        : 'clo-weight-banner--warning'
                }`}
            >
                <div className="clo-weight-banner__icon">
                    {isWeight100 ? (
                        <CheckCircle size={20} />
                    ) : (
                        <AlertCircle size={20} />
                    )}
                </div>
                <div className="clo-weight-banner__body">
                    <div className="clo-weight-banner__title-row">
                        <strong>
                            Tổng trọng số các thành phần: {totalWeight.toFixed(1)}% / 100%
                        </strong>
                        <span className="clo-weight-banner__status">
                            {isWeight100
                                ? '✓ Đạt chuẩn 100%'
                                : totalWeight < 100
                                ? `Còn thiếu ${(100 - totalWeight).toFixed(1)}%`
                                : `Vượt quá ${(totalWeight - 100).toFixed(1)}%`}
                        </span>
                    </div>

                    <div className="clo-progress-track">
                        <div
                            className={`clo-progress-bar ${
                                isWeight100
                                    ? 'is-success'
                                    : totalWeight > 100
                                    ? 'is-danger'
                                    : 'is-warning'
                            }`}
                            style={{ width: `${Math.min(totalWeight, 100)}%` }}
                        />
                    </div>
                </div>
            </div>

            {components.length === 0 ? (
                <div className="portal-empty-state clo-empty-state">
                    <Layers size={40} className="clo-empty-icon" />
                    <h4>Chưa có thành phần đánh giá nào</h4>
                    <p>
                        {canManageSyllabus
                            ? 'Ví dụ: Chuyên cần (10%), Bài tập (20%), Giữa kỳ (30%), Cuối kỳ (40%).'
                            : 'Chủ nhiệm học phần hiện chưa cấu hình ma trận thành phần đánh giá cho học phần này.'}
                    </p>
                    {canManageSyllabus && (
                        <button type="button" className="teacher-btn-primary" onClick={handleAdd}>
                            <Plus size={16} />
                            Thêm thành phần đầu tiên
                        </button>
                    )}
                </div>
            ) : (
                <div className="clo-components-list">
                    {components.map((comp) => {
                        const allocSum = (comp.allocations || []).reduce(
                            (acc, a) => acc + Number(a.percent || 0),
                            0
                        );
                        const isAlloc100 = Math.abs(allocSum - 100) < 0.01;
                        const groupColor = GROUP_COLORS[comp.group_type] || GROUP_COLORS.regular;

                        return (
                            <div key={comp.id} className="clo-component-card">
                                <div className="clo-component-card__top">
                                    <div className="clo-component-card__identity">
                                        <h4 className="clo-component-card__name">{comp.name}</h4>
                                        <span
                                            className="clo-group-pill"
                                            style={{
                                                background: groupColor.bg,
                                                color: groupColor.text,
                                                borderColor: groupColor.border,
                                            }}
                                        >
                                            {GROUP_LABELS[comp.group_type] || comp.group_type}
                                        </span>
                                    </div>

                                    <div className="clo-component-card__actions-wrap">
                                        <span className="clo-weight-chip">
                                            Trọng số: <strong>{Number(comp.weight).toFixed(1)}%</strong>
                                        </span>

                                        {canManageSyllabus && (
                                            <div className="qbank-actions">
                                                <button
                                                    type="button"
                                                    onClick={() => handleEdit(comp)}
                                                    title="Sửa thành phần"
                                                    aria-label={`Sửa ${comp.name}`}
                                                >
                                                    <Edit3 size={15} />
                                                </button>
                                                <button
                                                    type="button"
                                                    className="is-danger"
                                                    onClick={() => handleDelete(comp)}
                                                    title="Xóa thành phần"
                                                    aria-label={`Xóa ${comp.name}`}
                                                >
                                                    <Trash2 size={15} />
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {/* Allocations breakdown */}
                                <div className="clo-component-allocations">
                                    <div className="clo-component-allocations__head">
                                        <span className="clo-allocations-label">
                                            Phân bổ vào các chuẩn đầu ra (CLO):
                                        </span>
                                        <span className={`clo-allocations-feedback ${isAlloc100 ? 'is-valid' : 'is-invalid'}`}>
                                            {isAlloc100 ? (
                                                <>
                                                    <CheckCircle size={13} />
                                                    <span>Tổng phân bổ: 100% (Đạt chuẩn)</span>
                                                </>
                                            ) : (
                                                <>
                                                    <AlertCircle size={13} />
                                                    <span>Tổng: {allocSum.toFixed(1)}% (Cần đúng 100%)</span>
                                                </>
                                            )}
                                        </span>
                                    </div>

                                    {!comp.allocations || comp.allocations.length === 0 ? (
                                        <p className="clo-allocations-empty">
                                            Chưa phân bổ CLO nào cho thành phần này. Bấm &quot;Sửa&quot; để gán tỷ lệ CLO.
                                        </p>
                                    ) : (
                                        <div className="clo-allocations-chips">
                                            {comp.allocations.map((alloc) => {
                                                const effectiveW = (Number(comp.weight) * Number(alloc.percent)) / 100;
                                                return (
                                                    <div key={alloc.clo_id} className="clo-alloc-chip">
                                                        <strong className="clo-alloc-chip__code">
                                                            {alloc.clo_code || 'CLO'}
                                                        </strong>
                                                        <span className="clo-alloc-chip__pct">
                                                            {Number(alloc.percent).toFixed(1)}%
                                                        </span>
                                                        <span className="clo-alloc-chip__eff" title="Trọng số hữu hiệu trong toàn khóa học">
                                                            (W_j = {effectiveW.toFixed(2)}%)
                                                        </span>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Component Modal */}
            {modalOpen && (
                <ComponentModal
                    course={course}
                    clos={clos}
                    component={editingComponent}
                    existingComponents={components}
                    onClose={() => setModalOpen(false)}
                    onSaved={() => {
                        setModalOpen(false);
                        onRefresh();
                    }}
                />
            )}

            <ConfirmModal
                isOpen={Boolean(deleteTargetComp)}
                title="Xác nhận xóa Thành phần Đánh giá"
                message={
                    deleteTargetComp && (
                        <div>
                            <p style={{ margin: 0, color: '#334155' }}>
                                Bạn có chắc chắn muốn xóa thành phần <strong style={{ color: '#0f172a' }}>[{deleteTargetComp.name}]</strong> (Trọng số: {deleteTargetComp.weight}%)?
                            </p>
                            <p style={{ margin: '6px 0 0', fontSize: '12.5px', color: '#64748b' }}>
                                Hành động này sẽ gỡ bỏ tỷ trọng đóng góp của thành phần này khỏi ma trận tương thích CLO của học phần.
                            </p>
                        </div>
                    )
                }
                confirmText="Xóa thành phần"
                cancelText="Hủy bỏ"
                variant="danger"
                loading={deletingComp}
                onConfirm={handleConfirmDeleteComp}
                onClose={() => setDeleteTargetComp(null)}
            />
        </div>
    );
}

function ComponentModal({ course, clos, component, existingComponents = [], onClose, onSaved }) {
    const isEdit = Boolean(component?.id);
    const [submitting, setSubmitting] = useState(false);

    const [name, setName] = useState(component?.name || '');
    const [groupType, setGroupType] = useState(component?.group_type || 'regular');
    const [weight, setWeight] = useState(component?.weight !== undefined ? Number(component.weight) : 20);

    // Allocations map { clo_id: percent }
    const [allocations, setAllocations] = useState(() => {
        const initial = {};
        if (component?.allocations) {
            component.allocations.forEach((a) => {
                initial[a.clo_id] = Number(a.percent);
            });
        }
        return initial;
    });

    const activeClos = useMemo(() => clos.filter((c) => c.is_active), [clos]);

    // Live total of allocations
    const allocSum = useMemo(() => {
        return Object.values(allocations).reduce((acc, val) => acc + (Number(val) || 0), 0);
    }, [allocations]);

    const isAlloc100 = Math.abs(allocSum - 100) < 0.01;

    const handleAllocChange = (cloId, val) => {
        const num = val === '' ? '' : Number(val);
        setAllocations((prev) => ({
            ...prev,
            [cloId]: num,
        }));
    };

    // Auto-balance evenly among all active CLOs
    const handleAutoBalance = () => {
        if (activeClos.length === 0) return;
        const count = activeClos.length;
        const each = Number((100 / count).toFixed(2));
        const newMap = {};
        let runningSum = 0;
        activeClos.forEach((c, idx) => {
            if (idx === count - 1) {
                newMap[c.id] = Number((100 - runningSum).toFixed(2));
            } else {
                newMap[c.id] = each;
                runningSum += each;
            }
        });
        setAllocations(newMap);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!name.trim()) {
            toast.error('Vui lòng nhập tên thành phần đánh giá.');
            return;
        }
        if (!weight || Number(weight) <= 0 || Number(weight) > 100) {
            toast.error('Trọng số thành phần phải từ 0.01% đến 100%.');
            return;
        }

        const otherWeightSum = existingComponents
            .filter((c) => !isEdit || c.id !== component.id)
            .reduce((sum, c) => sum + Number(c.weight || 0), 0);
        const newTotalWeight = otherWeightSum + Number(weight);
        if (newTotalWeight > 100.01) {
            toast.error(`Tổng trọng số tất cả thành phần (${newTotalWeight.toFixed(1)}%) không được vượt quá 100% (Đang có: ${otherWeightSum.toFixed(1)}%).`);
            return;
        }

        // Validate allocations
        const allocArray = Object.entries(allocations)
            .filter(([, pct]) => Number(pct) > 0)
            .map(([cloId, pct]) => ({
                clo_id: Number(cloId),
                percent: Number(pct),
            }));

        if (activeClos.length > 0 && allocArray.length === 0) {
            toast.error('Vui lòng phân bổ tỷ lệ vào ít nhất một chuẩn đầu ra CLO (tổng đạt 100%).');
            return;
        }

        if (allocArray.length > 0 && !isAlloc100) {
            toast.error(`Tổng tỷ lệ phân bổ các CLO (${allocSum.toFixed(1)}%) phải đúng bằng 100%.`);
            return;
        }

        setSubmitting(true);
        try {
            const payload = {
                name: name.trim(),
                group_type: groupType,
                weight: Number(weight),
                allocations: allocArray,
            };

            if (isEdit) {
                await api.updateComponent(component.id, payload);
                toast.success('Cập nhật thành phần đánh giá thành công!');
            } else {
                await api.createComponent(course.id, payload);
                toast.success('Thêm thành phần đánh giá thành công!');
            }
            onSaved();
        } catch (err) {
            toast.error(err.message || 'Lỗi khi lưu thành phần đánh giá.');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="qform-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
            <div
                className="qform-modal clo-modal-dialog clo-modal-dialog--wide"
                role="dialog"
                aria-modal="true"
                aria-labelledby="comp-modal-title"
            >
                <div className="qform-modal__head clo-modal-head">
                    <div className="clo-modal-head__info">
                        <div className="clo-modal-head__icon">
                            <Layers size={18} />
                        </div>
                        <div>
                            <h2 id="comp-modal-title">
                                {isEdit ? 'Chỉnh sửa thành phần đánh giá' : 'Thêm thành phần đánh giá'}
                            </h2>
                            <p>Cấu hình trọng số và phân bổ phần trăm đo lường vào các chuẩn đầu ra (CLO).</p>
                        </div>
                    </div>
                    <button type="button" onClick={onClose} aria-label="Đóng">
                        <X size={19} />
                    </button>
                </div>

                <form className="clo-form-wrapper" onSubmit={handleSubmit}>
                    <div className="qform-modal__body clo-modal__body">
                        {/* Section 1: Thông tin thành phần - 3 input trên cùng 1 hàng */}
                        <div className="clo-form-section">
                            <div className="clo-form-grid-3-comp">
                                <div className="qform-field clo-field">
                                    <label htmlFor="comp-name">Tên thành phần đánh giá *</label>
                                    <input
                                        id="comp-name"
                                        type="text"
                                        placeholder="VD: Kiểm tra giữa kỳ, Thực hành, Cuối kỳ..."
                                        value={name}
                                        onChange={(e) => setName(e.target.value)}
                                        required
                                        autoFocus
                                        className="clo-input-text"
                                    />
                                </div>

                                <div className="qform-field clo-field">
                                    <label htmlFor="comp-group">Nhóm đánh giá</label>
                                    <select
                                        id="comp-group"
                                        value={groupType}
                                        onChange={(e) => setGroupType(e.target.value)}
                                        className="clo-select"
                                    >
                                        <option value="regular">Đánh giá thường xuyên</option>
                                        <option value="midterm">Đánh giá giữa kỳ</option>
                                        <option value="final">Đánh giá cuối kỳ</option>
                                    </select>
                                </div>

                                <div className="qform-field clo-field">
                                    <div className="clo-field-label-group">
                                        <label htmlFor="comp-weight">Trọng số w_k (%) *</label>
                                    </div>
                                    <div className="clo-input-suffix-wrapper">
                                        <input
                                            id="comp-weight"
                                            type="number"
                                            step="0.5"
                                            min="0.1"
                                            max="100"
                                            placeholder="VD: 30"
                                            value={weight}
                                            onChange={(e) => setWeight(e.target.value)}
                                            required
                                            className="clo-input-text"
                                        />
                                        <span className="clo-input-suffix">%</span>
                                    </div>
                                </div>
                            </div>
                            <small className="clo-micro-help">
                                * Tỷ lệ % đóng góp của thành phần này vào điểm tổng kết học phần (Tổng các thành phần = 100%).
                            </small>
                        </div>

                        {/* Section 2: Phân bổ CLO */}
                        <div className="clo-form-section clo-form-section--accent">
                            <div className="clo-alloc-head-row">
                                <div>
                                    <span className="clo-form-section__title">
                                        <PieChart size={15} style={{ display: 'inline', marginRight: '6px' }} />
                                        Phân bổ tỷ lệ vào các Chuẩn đầu ra (Tổng = 100%)
                                    </span>
                                    <p className="clo-alloc-head-hint">
                                        Quy định thành phần này đo lường những CLO nào và tỷ trọng bao nhiêu phần trăm.
                                    </p>
                                </div>

                                <button
                                    type="button"
                                    className="teacher-btn-secondary clo-btn-autobalance"
                                    onClick={handleAutoBalance}
                                    title="Chia đều 100% cho tất cả các CLO đang kích hoạt"
                                >
                                    <Sparkles size={14} />
                                    Chia đều CLO
                                </button>
                            </div>

                            {activeClos.length === 0 ? (
                                <div className="clo-alloc-none">
                                    Chưa có CLO nào trong học phần. Vui lòng tạo CLO trước.
                                </div>
                            ) : (
                                <div className="clo-alloc-items-container">
                                    {activeClos.map((clo) => {
                                        const currentVal = allocations[clo.id] ?? '';
                                        return (
                                            <div key={clo.id} className="clo-alloc-row">
                                                <div className="clo-alloc-row__info">
                                                    <div className="clo-alloc-row__code-group">
                                                        <span className="clo-code-pill">{clo.code}</span>
                                                        {clo.level_text && (
                                                            <span className="clo-bloom-tag-mini">{clo.level_text}</span>
                                                        )}
                                                        {clo.is_core && (
                                                            <span className="clo-core-badge-mini">Cốt lõi</span>
                                                        )}
                                                    </div>
                                                    <p className="clo-alloc-row__desc">
                                                        {clo.description}
                                                    </p>
                                                </div>

                                                <div className="clo-alloc-row__input-wrap">
                                                    <input
                                                        type="number"
                                                        step="1"
                                                        min="0"
                                                        max="100"
                                                        placeholder="0"
                                                        className="clo-input-text clo-alloc-input"
                                                        value={currentVal}
                                                        onChange={(e) => handleAllocChange(clo.id, e.target.value)}
                                                        aria-label={`Phần trăm cho ${clo.code}`}
                                                    />
                                                    <span className="clo-alloc-pct">%</span>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}

                            {/* Allocation Feedback bar */}
                            <div className={`clo-alloc-summary-bar ${isAlloc100 ? 'is-valid' : 'is-invalid'}`}>
                                <div className="clo-alloc-summary-left">
                                    {isAlloc100 ? (
                                        <CheckCircle size={15} />
                                    ) : (
                                        <AlertCircle size={15} />
                                    )}
                                    <span>
                                        {isAlloc100
                                            ? 'Tổng phân bổ đạt chuẩn 100%'
                                            : `Tổng phân bổ hiện tại: ${allocSum.toFixed(1)}% (Cần điều chỉnh về đúng 100%)`}
                                    </span>
                                </div>
                                <strong className="clo-alloc-summary-right">
                                    {allocSum.toFixed(1)}% / 100%
                                </strong>
                            </div>
                        </div>
                    </div>

                    <div className="qform-actions clo-modal-footer">
                        <button
                            type="button"
                            className="qform-btn qform-btn--cancel"
                            onClick={onClose}
                            disabled={submitting}
                        >
                            Hủy
                        </button>
                        <button
                            type="submit"
                            className="qform-btn qform-btn--save"
                            disabled={submitting || (Object.keys(allocations).length > 0 && !isAlloc100)}
                        >
                            {submitting ? (
                                <>
                                    <Loader2 size={16} className="teacher-spin" />
                                    <span>Đang lưu...</span>
                                </>
                            ) : (
                                <>
                                    <Check size={16} />
                                    <span>{isEdit ? 'Lưu thay đổi' : 'Thêm thành phần'}</span>
                                </>
                            )}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
