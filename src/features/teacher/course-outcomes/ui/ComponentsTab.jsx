import { useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import {
    AlertCircle,
    Check,
    CheckCircle,
    ChevronDown,
    ChevronUp,
    Edit3,
    Layers,
    Loader2,
    PieChart,
    Plus,
    ShieldCheck,
    Sparkles,
    Target,
    Trash2,
    X,
} from 'lucide-react';
import * as api from '@/features/teacher/api';
import ConfirmModal from '@/shared/ui/ConfirmModal';
import RubricCriteriaEditor from './RubricCriteriaEditor';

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
    // Mặc định thu gọn bảng chi tiết Rubric ở cả Admin và Giảng viên; chỉ mở ra khi người dùng bấm "Xem Rubric"
    const [toggledRubricMap, setToggledRubricMap] = useState({});

    const isRubricExpanded = (compId) => Boolean(toggledRubricMap[compId]);

    const toggleRubricExpand = (compId) => {
        setToggledRubricMap((prev) => ({
            ...prev,
            [compId]: !prev[compId],
        }));
    };

    // Total course weight managed on system
    const totalWeight = useMemo(() => {
        return components.reduce((acc, c) => acc + Number(c.weight || 0), 0);
    }, [components]);

    const activeClos = useMemo(() => clos.filter((c) => c.is_active !== false), [clos]);
    const isWeight100 = Math.abs(totalWeight - 100) < 0.01;
    const isPartialWeight = totalWeight > 0 && totalWeight < 99.99;

    const cloCoverageRows = useMemo(() => {
        return activeClos.map((clo) => {
            let effectiveSum = 0;
            const byComponent = components.map((cmp) => {
                const alloc = (cmp.allocations || []).find((a) => Number(a.clo_id) === Number(clo.id));
                const percent = alloc ? Number(alloc.percent || 0) : 0;
                const effective = (Number(cmp.weight || 0) * percent) / 100;
                effectiveSum += effective;
                return {
                    componentId: cmp.id,
                    percent,
                    effective,
                };
            });
            return {
                clo,
                byComponent,
                effectiveSum: Math.round(effectiveSum * 100) / 100,
                isCovered: effectiveSum > 0,
            };
        });
    }, [activeClos, components]);

    const orphanClosCount = useMemo(
        () => cloCoverageRows.filter((row) => !row.isCovered).length,
        [cloCoverageRows]
    );

    const handleAdd = () => {
        if (activeClos.length === 0) {
            toast.warn('Vui lòng tạo ít nhất một Chuẩn đầu ra (CLO) trước khi tạo thành phần đánh giá.');
            return;
        }
        if (totalWeight >= 99.99) {
            toast.warn('Tổng trọng số các thành phần đã đạt đủ 100%. Hãy giảm trọng số thành phần hiện có trước khi thêm mới.');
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
            {/* Thanh Tổng trọng số & Thao tác gộp trên 1 hàng gọn gàng */}
            <div
                className={`clo-weight-banner clo-weight-banner--unified ${
                    totalWeight > 100.01
                        ? 'clo-weight-banner--danger'
                        : isWeight100 || isPartialWeight
                        ? 'clo-weight-banner--success'
                        : 'clo-weight-banner--warning'
                }`}
            >
                <div className="clo-weight-banner__icon">
                    {totalWeight > 100.01 || totalWeight === 0 ? (
                        <AlertCircle size={19} />
                    ) : (
                        <CheckCircle size={19} />
                    )}
                </div>
                <div className="clo-weight-banner__body">
                    <div className="clo-weight-banner__title-row">
                        <strong>
                            Trọng số quản lý trên hệ thống: {totalWeight.toFixed(1)}% / 100%
                        </strong>
                        <span className="clo-weight-banner__status">
                            {isWeight100
                                ? '✓ Đủ 100% học phần'
                                : totalWeight > 100.01
                                ? `Vượt quá ${(totalWeight - 100).toFixed(1)}%`
                                : totalWeight > 0
                                ? `Còn ${(100 - totalWeight).toFixed(1)}% đánh giá ngoài hệ thống (hợp lệ)`
                                : 'Chưa khai báo thành phần đánh giá'}
                        </span>
                    </div>

                    <div className="clo-progress-track">
                        <div
                            className={`clo-progress-bar ${
                                totalWeight > 100.01
                                    ? 'is-danger'
                                    : totalWeight > 0
                                    ? 'is-success'
                                    : 'is-warning'
                            }`}
                            style={{ width: `${Math.min(totalWeight, 100)}%` }}
                        />
                    </div>
                </div>

                {canManageSyllabus && (
                    <button
                        type="button"
                        className="clo-btn-compact-primary"
                        onClick={handleAdd}
                        disabled={totalWeight >= 99.99}
                        title={totalWeight >= 99.99 ? 'Tổng trọng số đã đủ 100% học phần' : 'Thêm thành phần đánh giá mới'}
                        style={{ flexShrink: 0, marginLeft: '8px' }}
                    >
                        <Plus size={14} />
                        Thêm thành phần
                    </button>
                )}
            </div>

            {components.length === 0 ? (
                <div className="portal-empty-state clo-empty-state">
                    <Layers size={40} className="clo-empty-icon" />
                    <h4>Chưa có thành phần đánh giá nào</h4>
                    <p>
                        {canManageSyllabus
                            ? 'Ví dụ: Chuyên cần (10%), Bài tập (20%), Giữa kỳ (30%), Cuối kỳ (40%).'
                            : 'Phòng Đào tạo & Khảo thí hiện chưa cấu hình ma trận thành phần đánh giá cho học phần này.'}
                    </p>
                    {canManageSyllabus && (
                        <button type="button" className="clo-empty-cta-btn" onClick={handleAdd}>
                            <Plus size={16} />
                            <span>Thêm thành phần đầu tiên</span>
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
                                        {comp.is_final_exam && (
                                            <span
                                                className="clo-group-pill"
                                                title="Thành phần Thi Kết thúc học phần"
                                                style={{
                                                    background: '#eef2ff',
                                                    color: '#4338ca',
                                                    borderColor: '#c7d2fe',
                                                    display: 'inline-flex',
                                                    alignItems: 'center',
                                                    gap: 4,
                                                }}
                                            >
                                                <ShieldCheck size={12} />
                                                <span>Thi KTHP</span>
                                            </span>
                                        )}
                                    </div>

                                    <div className="clo-component-card__actions-wrap">
                                        {(() => {
                                            const resolvedCriteria = comp.rubric_criteria || comp.effective_rubric_criteria || [];
                                            const criteriaCount = resolvedCriteria.length;
                                            if (criteriaCount <= 0) return null;
                                            const expanded = isRubricExpanded(comp.id);
                                            return (
                                                <button
                                                    type="button"
                                                    onClick={() => toggleRubricExpand(comp.id)}
                                                    aria-expanded={expanded}
                                                    className="clo-group-pill"
                                                    style={{
                                                        background: expanded ? '#4f46e5' : '#eef2ff',
                                                        color: expanded ? '#ffffff' : '#4338ca',
                                                        borderColor: expanded ? '#4f46e5' : '#c7d2fe',
                                                        display: 'inline-flex',
                                                        alignItems: 'center',
                                                        gap: 4,
                                                        cursor: 'pointer',
                                                        fontFamily: 'inherit',
                                                    }}
                                                    title={expanded
                                                        ? 'Thu gọn chi tiết các tiêu chí và 4 mức độ Rubric'
                                                        : `Xem chi tiết ${criteriaCount} tiêu chí và 4 mức độ Rubric của thành phần này`}
                                                >
                                                    <span>
                                                        {expanded
                                                            ? `Thu gọn Rubric (${criteriaCount} tiêu chí)`
                                                            : `Xem Rubric: ${criteriaCount} tiêu chí`}
                                                    </span>
                                                    {expanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                                                </button>
                                            );
                                        })()}
                                        {Number(comp.quiz_count || 0) > 0 && (
                                            <span
                                                className="clo-group-pill"
                                                style={{
                                                    background: '#f8fafc',
                                                    color: '#475569',
                                                    borderColor: '#cbd5e1',
                                                }}
                                                title={`Đang có ${comp.quiz_count} đề thi liên kết với thành phần này`}
                                            >
                                                {comp.quiz_count} bài thi
                                            </span>
                                        )}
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
                                                    disabled={Number(comp.quiz_count || 0) > 0}
                                                    title={Number(comp.quiz_count || 0) > 0
                                                        ? `Không thể xóa vì đang có ${comp.quiz_count} bài thi liên kết`
                                                        : 'Xóa thành phần'}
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
                                            Phân bổ chuẩn đầu ra:
                                        </span>
                                        <span className={`clo-allocations-feedback ${isAlloc100 ? 'is-valid' : 'is-invalid'}`}>
                                            {isAlloc100 ? (
                                                <>
                                                    <CheckCircle size={13} />
                                                    <span>Đủ 100%</span>
                                                </>
                                            ) : (
                                                <>
                                                    <AlertCircle size={13} />
                                                    <span>Đang phân bổ: {allocSum.toFixed(1)}% (Cần đủ 100%)</span>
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
                                                            {Number(alloc.percent).toFixed(0)}%
                                                        </span>
                                                        <span className="clo-alloc-chip__eff" title="Tỷ trọng đóng góp thực tế vào điểm tổng kết học phần">
                                                            ({effectiveW.toFixed(1)}% điểm môn)
                                                        </span>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>

                                {/* Bảng chi tiết các tiêu chí & 4 mức độ Rubric (mở sẵn cho Giảng viên, bấm nút để xem/thu gọn cho Admin) */}
                                {(() => {
                                    const resolvedCriteria = comp.rubric_criteria || comp.effective_rubric_criteria || [];
                                    if (resolvedCriteria.length <= 0 || !isRubricExpanded(comp.id)) return null;
                                    return (
                                        <div style={{ marginTop: 12 }}>
                                            <RubricCriteriaEditor
                                                criteria={resolvedCriteria}
                                                componentName={comp.name}
                                                readOnly
                                            />
                                        </div>
                                    );
                                })()}
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Bảng tóm tắt Ma trận độ phủ CLO × Thành phần đánh giá */}
            {components.length > 0 && activeClos.length > 0 && (
                <section
                    className="clo-component-card"
                    style={{ marginTop: 16, padding: '14px 16px' }}
                    aria-label="Bảng tóm tắt độ phủ CLO theo thành phần đánh giá"
                >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 10 }}>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 7, minWidth: 0, flex: '1 1 auto' }}>
                            <Target size={15} style={{ color: '#2563eb', flexShrink: 0 }} />
                            <strong style={{ fontSize: 13.5, color: '#0f172a', lineHeight: 1.3 }}>
                                Độ phủ Chuẩn đầu ra (CLO × Thành phần)
                            </strong>
                        </div>
                        <span
                            style={{
                                fontSize: 11.5,
                                fontWeight: 700,
                                padding: '3px 10px',
                                borderRadius: 999,
                                whiteSpace: 'nowrap',
                                flexShrink: 0,
                                background: orphanClosCount === 0 ? '#ecfdf5' : '#fffbeb',
                                color: orphanClosCount === 0 ? '#047857' : '#b45309',
                                border: `1px solid ${orphanClosCount === 0 ? '#a7f3d0' : '#fde68a'}`,
                            }}
                        >
                            {orphanClosCount === 0
                                ? `✓ Đã phủ ${activeClos.length}/${activeClos.length} CLO`
                                : `Còn ${orphanClosCount} CLO chưa gán`}
                        </span>
                    </div>

                    <div style={{ overflowX: 'auto' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
                            <thead>
                                <tr style={{ borderBottom: '1px solid #e2e8f0', background: '#f8fafc', color: '#475569' }}>
                                    <th style={{ textAlign: 'left', padding: '8px 10px', minWidth: 160 }}>Chuẩn đầu ra</th>
                                    {components.map((cmp) => (
                                        <th key={cmp.id} style={{ textAlign: 'center', padding: '8px 10px', minWidth: 110 }}>
                                            <div>{cmp.name}</div>
                                            <small style={{ color: '#64748b', fontWeight: 600 }}>({Number(cmp.weight).toFixed(0)}% HP)</small>
                                        </th>
                                    ))}
                                    <th style={{ textAlign: 'right', padding: '8px 10px', minWidth: 115 }}>Đóng góp HP</th>
                                </tr>
                            </thead>
                            <tbody>
                                {cloCoverageRows.map(({ clo, byComponent, effectiveSum, isCovered }) => (
                                    <tr key={clo.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                                        <td style={{ padding: '8px 10px' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                                <span className="clo-code-pill">{clo.code}</span>
                                                {!isCovered && (
                                                    <span style={{ fontSize: 11, color: '#b45309', fontWeight: 700 }}>Chưa đo</span>
                                                )}
                                            </div>
                                        </td>
                                        {byComponent.map((cell) => (
                                            <td key={cell.componentId} style={{ textAlign: 'center', padding: '8px 10px' }}>
                                                {cell.percent > 0 ? (
                                                    <div>
                                                        <strong style={{ color: '#1d4ed8' }}>{cell.percent.toFixed(0)}%</strong>
                                                        <small style={{ display: 'block', fontSize: 10.5, color: '#64748b' }}>
                                                            ({cell.effective.toFixed(1)}% HP)
                                                        </small>
                                                    </div>
                                                ) : (
                                                    <span style={{ color: '#cbd5e1' }}>—</span>
                                                )}
                                            </td>
                                        ))}
                                        <td style={{ textAlign: 'right', padding: '8px 10px' }}>
                                            <strong style={{ color: isCovered ? '#047857' : '#b45309' }}>
                                                {effectiveSum.toFixed(1)}%
                                            </strong>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </section>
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

    const activeClos = useMemo(() => clos.filter((c) => c.is_active !== false), [clos]);
    const otherWeightSum = useMemo(() => (
        existingComponents
            .filter((c) => !isEdit || c.id !== component?.id)
            .reduce((sum, c) => sum + Number(c.weight || 0), 0)
    ), [component, existingComponents, isEdit]);
    const remainingWeight = Math.max(0, Math.round((100 - otherWeightSum) * 10) / 10);

    const [name, setName] = useState(component?.name || '');
    const [groupType, setGroupType] = useState(component?.group_type || 'regular');
    const [weight, setWeight] = useState(() => (
        component?.weight !== undefined
            ? Number(component.weight)
            : (remainingWeight > 0 ? Math.min(20, remainingWeight) : 0)
    ));
    const [isFinalExam, setIsFinalExam] = useState(Boolean(component?.is_final_exam));

    // Allocations map { clo_id: percent }
    const [allocations, setAllocations] = useState(() => {
        const initial = {};
        if (component?.allocations?.length) {
            component.allocations.forEach((a) => {
                initial[a.clo_id] = Number(a.percent);
            });
        } else if (!isEdit && activeClos.length === 1) {
            initial[activeClos[0].id] = 100;
        }
        return initial;
    });

    // Live total of allocations
    const allocSum = useMemo(() => {
        return Object.values(allocations).reduce((acc, val) => acc + (Number(val) || 0), 0);
    }, [allocations]);

    const isAlloc100 = Math.abs(allocSum - 100) < 0.01;

    // Multi-criteria Rubric state (Admin-authored, locked to syllabus)
    const [rubricCriteria, setRubricCriteria] = useState(() => {
        const raw = component?.rubric_criteria || component?.effective_rubric_criteria;
        return Array.isArray(raw) && raw.length > 0 ? raw : [];
    });

    const rubricWeightSum = useMemo(
        () => Math.round(rubricCriteria.reduce((acc, c) => acc + (Number(c?.weight) || 0), 0) * 100) / 100,
        [rubricCriteria]
    );
    const isRubricWeightValid = rubricCriteria.length === 0 || Math.abs(rubricWeightSum - 100) <= 0.05;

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
        const normalizedName = name.trim();
        if (!normalizedName) {
            toast.error('Vui lòng nhập tên thành phần đánh giá.');
            return;
        }
        const hasDuplicateName = existingComponents.some(
            (c) => (!isEdit || c.id !== component.id)
                && String(c.name || '').trim().toLowerCase() === normalizedName.toLowerCase()
        );
        if (hasDuplicateName) {
            toast.error(`Thành phần "${normalizedName}" đã tồn tại trong học phần này.`);
            return;
        }
        if (!weight || Number(weight) <= 0 || Number(weight) > 100) {
            toast.error('Trọng số thành phần phải từ 0.01% đến 100%.');
            return;
        }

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

        if (rubricCriteria.length > 0) {
            if (!isRubricWeightValid) {
                toast.error(`Tổng trọng số các tiêu chí Rubric (${rubricWeightSum.toFixed(1)}%) phải đúng bằng 100%.`);
                return;
            }
            const missingTitle = rubricCriteria.find((c) => !String(c?.title || '').trim());
            if (missingTitle) {
                toast.error(`Tiêu chí ${missingTitle.code || ''} chưa có tên tiêu chí đánh giá.`);
                return;
            }
        }

        setSubmitting(true);
        try {
            const payload = {
                name: name.trim(),
                group_type: groupType,
                weight: Number(weight),
                is_final_exam: Boolean(isFinalExam),
                allocations: allocArray,
                rubric_criteria: rubricCriteria.length > 0 ? rubricCriteria : null,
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
                                        onChange={(e) => {
                                            const nextGroup = e.target.value;
                                            setGroupType(nextGroup);
                                            if (nextGroup !== 'final') {
                                                setIsFinalExam(false);
                                            }
                                        }}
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
                                        <small style={{ color: '#64748b', fontSize: 11, fontWeight: 600 }}>
                                            Tối đa: {remainingWeight}%
                                        </small>
                                    </div>
                                    <div className="clo-input-suffix-wrapper">
                                        <input
                                            id="comp-weight"
                                            type="number"
                                            step="0.1"
                                            min="0.1"
                                            max={remainingWeight > 0 ? remainingWeight : 100}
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
                                Tổng các thành phần tối đa 100% học phần (có thể khai báo 1 phần nếu cột điểm khác chấm ngoài hệ thống).
                            </small>

                            <label
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 10,
                                    marginTop: 10,
                                    padding: '8px 12px',
                                    borderRadius: 9,
                                    border: `1px solid ${isFinalExam ? '#a5b4fc' : '#e2e8f0'}`,
                                    background: isFinalExam ? '#eef2ff' : '#f8fafc',
                                    cursor: 'pointer',
                                }}
                            >
                                <input
                                    type="checkbox"
                                    checked={isFinalExam}
                                    onChange={(e) => {
                                        const checked = e.target.checked;
                                        setIsFinalExam(checked);
                                        if (checked) {
                                            setGroupType('final');
                                        }
                                    }}
                                    style={{ width: 15, height: 15, accentColor: '#4f46e5', flexShrink: 0 }}
                                />
                                <div style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                                    <span style={{ fontSize: 12.5, fontWeight: 700, color: '#1e1b4b', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                                        <ShieldCheck size={14} style={{ color: '#4f46e5' }} />
                                        Đánh dấu là Thi Kết thúc học phần
                                    </span>
                                    <small style={{ fontSize: 11, color: '#64748b' }}>
                                        Gợi ý cấu trúc đề thi cuối kỳ (30–50 câu, ≥ 2 mã đề, 60–90 phút) khi lập đề.
                                    </small>
                                </div>
                            </label>
                        </div>

                        {/* Section 2: Phân bổ CLO */}
                        <div className="clo-form-section clo-form-section--accent">
                            <div className="clo-alloc-head-row">
                                <div>
                                    <span className="clo-form-section__title">
                                        <PieChart size={15} style={{ display: 'inline', marginRight: '6px' }} />
                                        Phân bổ tỷ lệ CLO (Tổng = 100%)
                                    </span>
                                    <p className="clo-alloc-head-hint">
                                        Chọn tỷ trọng các CLO được đo lường trong thành phần này.
                                    </p>
                                </div>

                                <button
                                    type="button"
                                    className="clo-btn-autobalance"
                                    onClick={handleAutoBalance}
                                    disabled={activeClos.length === 0}
                                    title="Chia đều 100% cho tất cả các CLO đang kích hoạt"
                                >
                                    <Sparkles size={14} />
                                    <span>Chia đều CLO</span>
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
                                                        step="0.01"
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

                        {/* Section 3: Rubric nhiều tiêu chí (Admin khai báo) */}
                        <RubricCriteriaEditor
                            criteria={rubricCriteria}
                            allocations={allocations}
                            clos={activeClos}
                            onChange={setRubricCriteria}
                        />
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
                            disabled={submitting || (activeClos.length > 0 && !isAlloc100) || !isRubricWeightValid}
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
