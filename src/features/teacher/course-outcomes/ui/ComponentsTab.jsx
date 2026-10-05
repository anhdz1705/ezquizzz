import { useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import {
    AlertCircle, CheckCircle, Edit3, Layers,
    Loader2, Plus, Trash2, X
} from 'lucide-react';
import * as api from '@/features/teacher/api';

const GROUP_LABELS = {
    regular: 'Đánh giá thường xuyên',
    midterm: 'Đánh giá giữa kỳ',
    final: 'Đánh giá cuối kỳ',
};

export default function ComponentsTab({ course, clos, components, onRefresh }) {
    const [modalOpen, setModalOpen] = useState(false);
    const [editingComponent, setEditingComponent] = useState(null);

    // Total course weight
    const totalWeight = useMemo(() => {
        return components.reduce((acc, c) => acc + Number(c.weight || 0), 0);
    }, [components]);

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

    const handleDelete = async (comp) => {
        if (!window.confirm(`Bạn có chắc muốn xóa thành phần [${comp.name}]?`)) return;

        try {
            await api.deleteComponent(comp.id);
            toast.success(`Đã xóa thành phần ${comp.name}!`);
            onRefresh();
        } catch (err) {
            toast.error(err.message || 'Lỗi khi xóa thành phần đánh giá.');
        }
    };

    return (
        <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                <div>
                    <h3 style={{ margin: '0 0 0.25rem 0', fontSize: '1.15rem', fontWeight: '700' }}>
                        Thành phần Đánh giá & Phân bổ CLO
                    </h3>
                    <p style={{ margin: 0, fontSize: '0.875rem', color: '#64748b' }}>
                        Quy định các đầu điểm (trọng số học phần) và tỷ lệ phân bổ vào từng chuẩn đầu ra.
                    </p>
                </div>
                <button type="button" className="btn-primary" onClick={handleAdd}>
                    <Plus size={16} style={{ marginRight: '6px' }} />
                    Thêm thành phần
                </button>
            </div>

            {/* Total weight banner */}
            <div
                className={`clo-alert ${
                    Math.abs(totalWeight - 100) < 0.01
                        ? 'clo-alert--success'
                        : totalWeight > 100
                        ? 'clo-alert--danger'
                        : 'clo-alert--warning'
                }`}
                style={{ marginBottom: '1.5rem' }}
            >
                {Math.abs(totalWeight - 100) < 0.01 ? (
                    <CheckCircle size={20} style={{ flexShrink: 0 }} />
                ) : (
                    <AlertCircle size={20} style={{ flexShrink: 0 }} />
                )}
                <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <strong>
                            Tổng trọng số các thành phần đánh giá: {totalWeight.toFixed(1)}% / 100%
                        </strong>
                        <span style={{ fontSize: '0.8rem', fontWeight: '600' }}>
                            {Math.abs(totalWeight - 100) < 0.01
                                ? 'Đạt chuẩn 100%'
                                : totalWeight < 100
                                ? `Còn thiếu ${(100 - totalWeight).toFixed(1)}%`
                                : `Vượt quá ${(totalWeight - 100).toFixed(1)}%`}
                        </span>
                    </div>
                    <div className="clo-progress-bar">
                        <div
                            className={`clo-progress-fill ${
                                Math.abs(totalWeight - 100) < 0.01
                                    ? 'clo-progress-fill--success'
                                    : totalWeight > 100
                                    ? 'clo-progress-fill--danger'
                                    : 'clo-progress-fill--warning'
                            }`}
                            style={{ width: `${Math.min(totalWeight, 100)}%` }}
                        />
                    </div>
                </div>
            </div>

            {components.length === 0 ? (
                <div className="portal-empty-state" style={{ padding: '3rem 1.5rem', textAlign: 'center', background: '#fff', borderRadius: '12px', border: '1px dashed #cbd5e1' }}>
                    <Layers size={40} color="#94a3b8" style={{ margin: '0 auto 1rem' }} />
                    <h4 style={{ margin: '0 0 0.5rem 0' }}>Chưa có thành phần đánh giá nào</h4>
                    <p style={{ color: '#64748b', fontSize: '0.9rem', marginBottom: '1rem' }}>
                        Ví dụ: Chuyên cần (10%), Bài tập (20%), Giữa kỳ (30%), Cuối kỳ (40%).
                    </p>
                    <button type="button" className="btn-primary" onClick={handleAdd}>
                        <Plus size={16} style={{ marginRight: '6px' }} />
                        Thêm thành phần đầu tiên
                    </button>
                </div>
            ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    {components.map((comp) => {
                        const allocSum = (comp.allocations || []).reduce(
                            (acc, a) => acc + Number(a.percent || 0),
                            0
                        );
                        const isAlloc100 = Math.abs(allocSum - 100) < 0.01;

                        return (
                            <div
                                key={comp.id}
                                style={{
                                    background: '#ffffff',
                                    border: '1px solid #e2e8f0',
                                    borderRadius: '12px',
                                    padding: '1.25rem',
                                    boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
                                }}
                            >
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '0.75rem' }}>
                                    <div>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                                            <h4 style={{ margin: 0, fontSize: '1.05rem', fontWeight: '700', color: '#0f172a' }}>
                                                {comp.name}
                                            </h4>
                                            <span style={{ fontSize: '0.75rem', padding: '0.2rem 0.5rem', background: '#f1f5f9', color: '#475569', borderRadius: '6px', fontWeight: '600' }}>
                                                {GROUP_LABELS[comp.group_type] || comp.group_type}
                                            </span>
                                        </div>
                                    </div>

                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                        <span style={{ fontSize: '1rem', fontWeight: '700', color: '#0369a1', background: '#e0f2fe', padding: '0.25rem 0.65rem', borderRadius: '8px' }}>
                                            Trọng số: {Number(comp.weight).toFixed(1)}%
                                        </span>
                                        <div style={{ display: 'flex', gap: '4px' }}>
                                            <button
                                                type="button"
                                                className="portal-btn-icon"
                                                title="Sửa thành phần"
                                                onClick={() => handleEdit(comp)}
                                            >
                                                <Edit3 size={15} />
                                            </button>
                                            <button
                                                type="button"
                                                className="portal-btn-icon portal-btn-icon--danger"
                                                title="Xóa thành phần"
                                                onClick={() => handleDelete(comp)}
                                            >
                                                <Trash2 size={15} />
                                            </button>
                                        </div>
                                    </div>
                                </div>

                                {/* Allocation Breakdown */}
                                <div style={{ background: '#f8fafc', padding: '0.85rem 1rem', borderRadius: '8px', border: '1px solid #f1f5f9' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem', fontSize: '0.85rem' }}>
                                        <span style={{ color: '#475569', fontWeight: '600' }}>
                                            Phân bổ vào các Chuẩn đầu ra (CLO):
                                        </span>
                                        <span
                                            style={{
                                                fontWeight: '700',
                                                color: isAlloc100 ? '#166534' : '#b45309',
                                                display: 'inline-flex',
                                                alignItems: 'center',
                                                gap: '4px',
                                            }}
                                        >
                                            {isAlloc100 ? (
                                                <>
                                                    <CheckCircle size={14} /> Tổng phân bổ: 100% (Chuẩn)
                                                </>
                                            ) : (
                                                <>
                                                    <AlertCircle size={14} /> Tổng: {allocSum.toFixed(1)}% (Yêu cầu phải đạt 100%)
                                                </>
                                            )}
                                        </span>
                                    </div>

                                    {(!comp.allocations || comp.allocations.length === 0) ? (
                                        <div style={{ fontSize: '0.85rem', color: '#94a3b8', fontStyle: 'italic' }}>
                                            Chưa phân bổ CLO nào cho thành phần này. Bấm &quot;Sửa&quot; để gán tỷ lệ CLO.
                                        </div>
                                    ) : (
                                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                                            {comp.allocations.map((alloc) => (
                                                <span
                                                    key={alloc.clo_id}
                                                    style={{
                                                        background: '#ffffff',
                                                        border: '1px solid #e2e8f0',
                                                        borderRadius: '6px',
                                                        padding: '0.3rem 0.6rem',
                                                        fontSize: '0.825rem',
                                                        display: 'inline-flex',
                                                        alignItems: 'center',
                                                        gap: '0.4rem',
                                                    }}
                                                >
                                                    <strong style={{ color: '#0284c7' }}>{alloc.clo_code || 'CLO'}:</strong>
                                                    <span style={{ fontWeight: '600', color: '#1e293b' }}>
                                                        {Number(alloc.percent).toFixed(1)}%
                                                    </span>
                                                    <span style={{ color: '#64748b', fontSize: '0.75rem' }}>
                                                        (Trọng số hữu hiệu: {((Number(comp.weight) * Number(alloc.percent)) / 100).toFixed(2)}%)
                                                    </span>
                                                </span>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {modalOpen && (
                <ComponentModal
                    course={course}
                    clos={clos}
                    component={editingComponent}
                    onClose={() => setModalOpen(false)}
                    onSaved={() => {
                        setModalOpen(false);
                        onRefresh();
                    }}
                />
            )}
        </div>
    );
}

function ComponentModal({ course, clos, component, onClose, onSaved }) {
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

        // Validate allocations
        const allocArray = Object.entries(allocations)
            .filter(([, pct]) => Number(pct) > 0)
            .map(([cloId, pct]) => ({
                clo_id: Number(cloId),
                percent: Number(pct),
            }));

        if (allocArray.length > 0 && Math.abs(allocSum - 100) > 0.01) {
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
        <div className="clo-modal-backdrop" onClick={onClose}>
            <div className="clo-modal clo-modal--wide" onClick={(e) => e.stopPropagation()}>
                <div className="clo-modal__header">
                    <h3>{isEdit ? 'Chỉnh sửa thành phần đánh giá' : 'Thêm thành phần đánh giá'}</h3>
                    <button type="button" className="portal-btn-icon" onClick={onClose}>
                        <X size={20} />
                    </button>
                </div>

                <form onSubmit={handleSubmit}>
                    <div className="clo-modal__body">
                        <div className="clo-form-row">
                            <div className="clo-form-group">
                                <label>Tên thành phần đánh giá *</label>
                                <input
                                    type="text"
                                    placeholder="VD: Thi giữa kỳ, Chuyên cần..."
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    required
                                    autoFocus
                                />
                            </div>
                            <div className="clo-form-group">
                                <label>Nhóm đánh giá</label>
                                <select value={groupType} onChange={(e) => setGroupType(e.target.value)}>
                                    <option value="regular">Đánh giá thường xuyên</option>
                                    <option value="midterm">Đánh giá giữa kỳ</option>
                                    <option value="final">Đánh giá cuối kỳ</option>
                                </select>
                            </div>
                        </div>

                        <div className="clo-form-group">
                            <label>Trọng số trong điểm học phần w_k (%) *</label>
                            <input
                                type="number"
                                step="0.5"
                                min="1"
                                max="100"
                                placeholder="VD: 30"
                                value={weight}
                                onChange={(e) => setWeight(e.target.value)}
                                required
                            />
                            <small style={{ color: '#64748b' }}>
                                Tỷ lệ % đóng góp của thành phần này vào điểm tổng kết học phần (Tổng các thành phần phải bằng 100%).
                            </small>
                        </div>

                        {/* CLO Allocations Section */}
                        <div style={{ marginTop: '0.5rem', borderTop: '1px solid #e2e8f0', paddingTop: '1rem' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                                <div>
                                    <label style={{ fontWeight: '700', fontSize: '0.95rem', color: '#0f172a' }}>
                                        Phân bổ tỷ lệ vào các Chuẩn đầu ra CLO (Tổng = 100%)
                                    </label>
                                    <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
                                        Quy định thành phần này đo lường những CLO nào và tỷ trọng bao nhiêu phần trăm.
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    className="btn-secondary"
                                    style={{ fontSize: '0.8rem', padding: '0.3rem 0.6rem' }}
                                    onClick={handleAutoBalance}
                                >
                                    Chia đều các CLO
                                </button>
                            </div>

                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', maxHeight: '240px', overflowY: 'auto' }}>
                                {activeClos.map((clo) => {
                                    const currentVal = allocations[clo.id] ?? '';
                                    return (
                                        <div key={clo.id} className="clo-alloc-item">
                                            <div className="clo-alloc-item__info">
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                    <strong style={{ color: '#0284c7' }}>{clo.code}</strong>
                                                    {clo.bloom_level && (
                                                        <span className="clo-badge clo-badge--bloom" style={{ fontSize: '0.7rem' }}>
                                                            {clo.level_text || clo.bloom_level}
                                                        </span>
                                                    )}
                                                </div>
                                                <div style={{ fontSize: '0.8rem', color: '#64748b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '380px' }}>
                                                    {clo.description}
                                                </div>
                                            </div>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                                <input
                                                    type="number"
                                                    step="1"
                                                    min="0"
                                                    max="100"
                                                    placeholder="0"
                                                    className="clo-alloc-item__input"
                                                    value={currentVal}
                                                    onChange={(e) => handleAllocChange(clo.id, e.target.value)}
                                                />
                                                <span style={{ fontSize: '0.85rem', fontWeight: '600' }}>%</span>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>

                            {/* Total Allocations Feedback */}
                            <div style={{ marginTop: '0.75rem', padding: '0.6rem 0.85rem', borderRadius: '8px', background: Math.abs(allocSum - 100) < 0.01 ? '#f0fdf4' : '#fef2f2', border: `1px solid ${Math.abs(allocSum - 100) < 0.01 ? '#bbf7d0' : '#fecaca'}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <span style={{ fontSize: '0.85rem', fontWeight: '600', color: Math.abs(allocSum - 100) < 0.01 ? '#166534' : '#991b1b' }}>
                                    {Math.abs(allocSum - 100) < 0.01
                                        ? '✓ Tổng phân bổ đạt chuẩn 100%'
                                        : `⚠ Tổng phân bổ hiện tại: ${allocSum.toFixed(1)}% (Cần điều chỉnh về đúng 100%)`}
                                </span>
                            </div>
                        </div>
                    </div>

                    <div className="clo-modal__footer">
                        <button type="button" className="btn-secondary" onClick={onClose} disabled={submitting}>
                            Hủy
                        </button>
                        <button
                            type="submit"
                            className="btn-primary"
                            disabled={submitting || (Object.keys(allocations).length > 0 && Math.abs(allocSum - 100) > 0.01)}
                        >
                            {submitting && <Loader2 size={16} className="teacher-spin" style={{ marginRight: '6px' }} />}
                            {isEdit ? 'Lưu thay đổi' : 'Thêm thành phần'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
