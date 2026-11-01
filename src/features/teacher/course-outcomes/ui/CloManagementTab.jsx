import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import {
    ArrowDown,
    ArrowUp,
    Check,
    CheckCircle2,
    Edit3,
    Loader2,
    Plus,
    Sparkles,
    Target,
    Trash2,
    X,
} from 'lucide-react';
import * as api from '@/features/teacher/api';
import ConfirmModal from '@/shared/ui/ConfirmModal';

const BLOOM_LEVELS = [
    { value: 'remember', shortCode: 'C1', label: 'C1 - Nhớ (Remember)', shortLabel: 'Nhớ', color: '#64748b' },
    { value: 'understand', shortCode: 'C2', label: 'C2 - Hiểu (Understand)', shortLabel: 'Hiểu', color: '#0284c7' },
    { value: 'apply', shortCode: 'C3', label: 'C3 - Vận dụng (Apply)', shortLabel: 'Vận dụng', color: '#059669' },
    { value: 'analyze', shortCode: 'C4', label: 'C4 - Phân tích (Analyze)', shortLabel: 'Phân tích', color: '#d97706' },
    { value: 'evaluate', shortCode: 'C5', label: 'C5 - Đánh giá (Evaluate)', shortLabel: 'Đánh giá', color: '#7c3aed' },
    { value: 'create', shortCode: 'C6', label: 'C6 - Sáng tạo (Create)', shortLabel: 'Sáng tạo', color: '#db2777' },
];

const DOMAINS = [
    { value: 'cognitive', label: 'Nhận thức (Cognitive)', shortLabel: 'Nhận thức', color: '#2563eb', bg: '#eff6ff', border: '#bfdbfe' },
    { value: 'skill', label: 'Kỹ năng (Skill)', shortLabel: 'Kỹ năng', color: '#d97706', bg: '#fffbeb', border: '#fde68a' },
    { value: 'attitude', label: 'Thái độ (Attitude)', shortLabel: 'Thái độ', color: '#059669', bg: '#ecfdf5', border: '#a7f3d0' },
];

export default function CloManagementTab({ course, clos, canManageSyllabus: canManageProp, onRefresh }) {
    const canManageSyllabus = canManageProp !== undefined ? canManageProp : course?.can_manage_syllabus !== false;
    const [localClos, setLocalClos] = useState(clos || []);
    const [modalOpen, setModalOpen] = useState(false);
    const [editingClo, setEditingClo] = useState(null);
    const [reordering, setReordering] = useState(false);
    const [deleteTargetClo, setDeleteTargetClo] = useState(null);
    const [deletingClo, setDeletingClo] = useState(false);

    // Keep localClos in sync when parent clos prop updates
    useEffect(() => {
        setLocalClos(clos || []);
    }, [clos]);

    const handleAdd = () => {
        setEditingClo(null);
        setModalOpen(true);
    };

    const handleEdit = (clo) => {
        setEditingClo(clo);
        setModalOpen(true);
    };

    const handleDelete = (clo) => {
        setDeleteTargetClo(clo);
    };

    const handleConfirmDeleteClo = async () => {
        if (!deleteTargetClo) return;
        setDeletingClo(true);
        try {
            const res = await api.deleteClo(deleteTargetClo.id);
            if (res.action === 'deactivated' || res.deactivated) {
                toast.info(`CLO ${deleteTargetClo.code} đã liên kết với câu hỏi/bài thi nên được chuyển sang trạng thái "Ngừng dùng".`);
            } else {
                toast.success(`Đã xóa CLO ${deleteTargetClo.code}!`);
            }
            setDeleteTargetClo(null);
            onRefresh();
        } catch (err) {
            toast.error(err.message || 'Lỗi khi xóa CLO.');
        } finally {
            setDeletingClo(false);
        }
    };

    const handleMove = async (index, direction) => {
        const targetIndex = index + direction;
        if (targetIndex < 0 || targetIndex >= localClos.length || reordering) return;

        // 1. Optimistic local state update (INSTANT visual feedback)
        const reordered = [...localClos];
        const [movedItem] = reordered.splice(index, 1);
        reordered.splice(targetIndex, 0, movedItem);
        setLocalClos(reordered);

        // 2. Call backend reorder endpoint
        const orderedIds = reordered.map((c) => c.id);
        setReordering(true);
        try {
            const res = await api.reorderClos(course.id, orderedIds);
            if (res?.clos && Array.isArray(res.clos)) {
                setLocalClos(res.clos);
            }
            onRefresh();
        } catch (err) {
            // Revert back on error
            setLocalClos(clos);
            toast.error(err.message || 'Không thể cập nhật thứ tự chuẩn đầu ra.');
        } finally {
            setReordering(false);
        }
    };

    return (
        <div className="clo-tab-pane">
            {/* Header Toolbar */}
            <div className="clo-subtab-toolbar">
                <div className="clo-subtab-toolbar__intro">
                    <Target size={18} className="clo-subtab-icon" />
                    <div>
                        <h3 className="clo-subtab-title">
                            Danh sách Chuẩn đầu ra (Course Learning Outcomes)
                        </h3>
                        <p className="clo-subtab-desc">
                            Quy định chuẩn đầu ra chi tiết theo thang đo Bloom và miền năng lực đào tạo.
                        </p>
                    </div>
                </div>

                {canManageSyllabus && (
                    <button type="button" className="clo-btn-compact-primary" onClick={handleAdd}>
                        <Plus size={14} />
                        Thêm CLO
                    </button>
                )}
            </div>

            {localClos.length === 0 ? (
                <div className="portal-empty-state clo-empty-state">
                    <Target size={40} className="clo-empty-icon" />
                    <h4>Chưa có chuẩn đầu ra nào</h4>
                    <p>
                        {canManageSyllabus
                            ? 'Hãy định nghĩa các CLO (CLO1, CLO2, CLO3...) theo đề cương chi tiết học phần.'
                            : 'Chủ nhiệm học phần hiện chưa ban hành danh sách chuẩn đầu ra (CLO) cho học phần này.'}
                    </p>
                    {canManageSyllabus && (
                        <button type="button" className="teacher-btn-primary" onClick={handleAdd}>
                            <Plus size={16} />
                            Thêm CLO đầu tiên
                        </button>
                    )}
                </div>
            ) : (
                <>
                    {/* Desktop Table View (ẩn trên mobile <= 768px) */}
                    <div className="clo-table-container clo-desktop-only">
                        <table className="clo-clos-table" aria-label="Danh sách chuẩn đầu ra">
                            <thead>
                                <tr>
                                    <th style={{ width: '65px', textAlign: 'center' }}>Thứ tự</th>
                                    <th style={{ width: '130px', textAlign: 'left' }}>Mã CLO</th>
                                    <th style={{ textAlign: 'left' }}>Mô tả chuẩn đầu ra</th>
                                    <th style={{ width: '125px', textAlign: 'center' }}>Miền năng lực</th>
                                    <th style={{ width: '150px', textAlign: 'center' }}>Thang đo Bloom</th>
                                    <th style={{ width: '115px', textAlign: 'center' }}>Ngưỡng SV θ</th>
                                    <th style={{ width: '105px', textAlign: 'center' }}>Trạng thái</th>
                                    {canManageSyllabus && (
                                        <th style={{ width: '90px', textAlign: 'center' }}>Thao tác</th>
                                    )}
                                </tr>
                            </thead>
                            <tbody>
                                {localClos.map((clo, idx) => {
                                    const bloomInfo = BLOOM_LEVELS.find((b) => b.value === clo.bloom_level);
                                    const domainInfo = DOMAINS.find((d) => d.value === clo.domain);

                                    return (
                                        <tr key={clo.id} style={{ opacity: clo.is_active ? 1 : 0.6 }}>
                                            {/* Reorder Up/Down Arrows */}
                                            <td style={{ textAlign: 'center' }}>
                                                {canManageSyllabus ? (
                                                    <div className="clo-order-controls">
                                                        <button
                                                            type="button"
                                                            className="clo-order-btn"
                                                            disabled={idx === 0 || reordering}
                                                            onClick={() => handleMove(idx, -1)}
                                                            title={idx === 0 ? 'Đã ở vị trí đầu' : 'Chuyển lên trên'}
                                                            aria-label={`Chuyển ${clo.code} lên trên`}
                                                        >
                                                            <ArrowUp size={13} />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className="clo-order-btn"
                                                            disabled={idx === localClos.length - 1 || reordering}
                                                            onClick={() => handleMove(idx, 1)}
                                                            title={idx === localClos.length - 1 ? 'Đã ở vị trí cuối' : 'Chuyển xuống dưới'}
                                                            aria-label={`Chuyển ${clo.code} xuống dưới`}
                                                        >
                                                            <ArrowDown size={13} />
                                                        </button>
                                                    </div>
                                                ) : (
                                                    <span style={{ color: '#64748b', fontSize: 12, fontWeight: 600 }}>#{idx + 1}</span>
                                                )}
                                            </td>

                                            {/* Mã CLO & Core badge */}
                                            <td>
                                                <div className="clo-code-wrapper">
                                                    <span className="clo-code-pill">{clo.code}</span>
                                                    {clo.is_core && (
                                                        <span className="clo-core-badge" title="Chuẩn đầu ra cốt lõi (Core CLO)">
                                                            Cốt lõi
                                                        </span>
                                                    )}
                                                </div>
                                            </td>

                                            {/* Mô tả */}
                                            <td style={{ textAlign: 'left' }}>
                                                <div className="clo-desc-text">
                                                    {clo.description}
                                                </div>
                                            </td>

                                            {/* Miền năng lực */}
                                            <td style={{ textAlign: 'center' }}>
                                                <span
                                                    className="clo-domain-tag"
                                                    style={{
                                                        color: domainInfo?.color || '#475569',
                                                        backgroundColor: domainInfo?.bg || '#f8fafc',
                                                        borderColor: domainInfo?.border || '#e2e8f0',
                                                    }}
                                                >
                                                    {domainInfo?.shortLabel || domainInfo?.label || 'Nhận thức'}
                                                </span>
                                            </td>

                                            {/* Thang đo Bloom */}
                                            <td style={{ textAlign: 'center' }}>
                                                {bloomInfo ? (
                                                    <span
                                                        className="clo-bloom-tag"
                                                        style={{
                                                            '--clo-bloom-color': bloomInfo.color,
                                                        }}
                                                        title={bloomInfo.label}
                                                    >
                                                        <strong>{clo.level_text ? clo.level_text.split(' - ')[0] : bloomInfo.shortCode}</strong>
                                                        <span style={{ opacity: 0.85, marginLeft: 4 }}>• {bloomInfo.shortLabel}</span>
                                                    </span>
                                                ) : (
                                                    <span className="clo-bloom-tag clo-bloom-tag--default">
                                                        {clo.level_text || 'Chưa gán'}
                                                    </span>
                                                )}
                                            </td>

                                            {/* Ngưỡng SV θ */}
                                            <td style={{ textAlign: 'center' }}>
                                                <span className="clo-threshold-badge">
                                                    ≥ {clo.threshold !== null && clo.threshold !== undefined ? clo.threshold : (course.student_threshold || 50)}%
                                                </span>
                                            </td>

                                            {/* Trạng thái */}
                                            <td style={{ textAlign: 'center' }}>
                                                <span className={`clo-status-tag ${clo.is_active ? 'is-active' : 'is-archived'}`}>
                                                    {clo.is_active ? 'Áp dụng' : 'Tạm ngưng'}
                                                </span>
                                            </td>

                                            {/* Thao tác */}
                                            {canManageSyllabus && (
                                                <td style={{ textAlign: 'center' }}>
                                                    <div className="clo-actions-centered">
                                                        <button
                                                            type="button"
                                                            className="clo-action-btn"
                                                            onClick={() => handleEdit(clo)}
                                                            title="Chỉnh sửa CLO"
                                                            aria-label={`Sửa ${clo.code}`}
                                                        >
                                                            <Edit3 size={13} />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className="clo-action-btn clo-action-btn--danger"
                                                            onClick={() => handleDelete(clo)}
                                                            title="Xóa CLO"
                                                            aria-label={`Xóa ${clo.code}`}
                                                        >
                                                            <Trash2 size={13} />
                                                        </button>
                                                    </div>
                                                </td>
                                            )}
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>

                    {/* Mobile Cards View (hiển thị trên mobile <= 768px giống ComponentsTab) */}
                    <div className="clo-mobile-card-list clo-mobile-only">
                        {localClos.map((clo, idx) => {
                            const bloomInfo = BLOOM_LEVELS.find((b) => b.value === clo.bloom_level);
                            const domainInfo = DOMAINS.find((d) => d.value === clo.domain);

                            return (
                                <div key={clo.id} className="clo-mobile-item-card" style={{ opacity: clo.is_active ? 1 : 0.65 }}>
                                    <div className="clo-mobile-item-card__head">
                                        <div className="clo-code-wrapper">
                                            <span className="clo-code-pill clo-code-pill--lg">{clo.code}</span>
                                            {clo.is_core && <span className="clo-core-badge">Cốt lõi</span>}
                                            <span className={`clo-status-tag ${clo.is_active ? 'is-active' : 'is-archived'}`}>
                                                {clo.is_active ? 'Áp dụng' : 'Tạm ngưng'}
                                            </span>
                                        </div>

                                        {canManageSyllabus && (
                                            <div className="clo-mobile-item-card__actions">
                                                <div className="clo-order-controls">
                                                    <button
                                                        type="button"
                                                        className="clo-order-btn"
                                                        disabled={idx === 0 || reordering}
                                                        onClick={() => handleMove(idx, -1)}
                                                        title="Chuyển lên"
                                                        aria-label={`Chuyển ${clo.code} lên`}
                                                    >
                                                        <ArrowUp size={13} />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="clo-order-btn"
                                                        disabled={idx === localClos.length - 1 || reordering}
                                                        onClick={() => handleMove(idx, 1)}
                                                        title="Chuyển xuống"
                                                        aria-label={`Chuyển ${clo.code} xuống`}
                                                    >
                                                        <ArrowDown size={13} />
                                                    </button>
                                                </div>
                                                <button
                                                    type="button"
                                                    className="clo-btn-icon-action"
                                                    onClick={() => handleEdit(clo)}
                                                    title="Chỉnh sửa CLO"
                                                    aria-label={`Sửa ${clo.code}`}
                                                >
                                                    <Edit3 size={15} />
                                                </button>
                                                <button
                                                    type="button"
                                                    className="clo-btn-icon-action is-danger"
                                                    onClick={() => handleDelete(clo)}
                                                    title="Xóa CLO"
                                                    aria-label={`Xóa ${clo.code}`}
                                                >
                                                    <Trash2 size={15} />
                                                </button>
                                            </div>
                                        )}
                                    </div>

                                    <p className="clo-mobile-item-card__desc">
                                        {clo.description}
                                    </p>

                                    <div className="clo-mobile-item-card__meta">
                                        <span className="clo-domain-tag">
                                            {domainInfo?.shortLabel || domainInfo?.label || 'Nhận thức'}
                                        </span>
                                        {bloomInfo ? (
                                            <span
                                                className="clo-bloom-tag"
                                                style={{ '--clo-bloom-color': bloomInfo.color }}
                                            >
                                                {clo.level_text || bloomInfo.label}
                                            </span>
                                        ) : (
                                            <span className="clo-bloom-tag clo-bloom-tag--default">
                                                {clo.level_text || 'Chưa gán'}
                                            </span>
                                        )}
                                        <span className="clo-threshold-badge">
                                            θ ≥ {clo.threshold !== null && clo.threshold !== undefined ? clo.threshold : (course.student_threshold || 50)}%
                                        </span>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </>
            )}


            {/* CLO Modal */}
            {modalOpen && (
                <CloModal
                    course={course}
                    clo={editingClo}
                    onClose={() => setModalOpen(false)}
                    onSaved={() => {
                        setModalOpen(false);
                        onRefresh();
                    }}
                />
            )}

            <ConfirmModal
                isOpen={Boolean(deleteTargetClo)}
                title="Xác nhận xóa Chuẩn đầu ra"
                message={
                    deleteTargetClo && (
                        <div>
                            <p style={{ margin: 0, color: '#334155' }}>
                                Bạn có chắc chắn muốn xóa chuẩn đầu ra <strong style={{ color: '#4338ca' }}>[{deleteTargetClo.code}]</strong>?
                            </p>
                            <p style={{ margin: '6px 0 0', fontSize: '12.5px', color: '#64748b' }}>
                                Nếu CLO đã được liên kết với đề thi hoặc câu hỏi, hệ thống sẽ tự động chuyển sang trạng thái <em>"Ngừng dùng"</em> để bảo đảm toàn vẹn dữ liệu điểm.
                            </p>
                        </div>
                    )
                }
                confirmText="Xóa CLO"
                cancelText="Hủy bỏ"
                variant="danger"
                loading={deletingClo}
                onConfirm={handleConfirmDeleteClo}
                onClose={() => setDeleteTargetClo(null)}
            />
        </div>
    );
}

function CloModal({ course, clo, onClose, onSaved }) {
    const isEdit = Boolean(clo?.id);
    const [submitting, setSubmitting] = useState(false);

    const [form, setForm] = useState({
        code: clo?.code || '',
        description: clo?.description || '',
        domain: clo?.domain || 'cognitive',
        bloom_level: clo?.bloom_level || 'understand',
        level_text: clo?.level_text || 'C2',
        is_core: clo?.is_core !== undefined ? Boolean(clo.is_core) : true,
        threshold: clo?.threshold !== null && clo?.threshold !== undefined ? clo.threshold : '',
        target: clo?.target !== null && clo?.target !== undefined ? clo.target : '',
        is_active: clo?.is_active !== undefined ? Boolean(clo.is_active) : true,
    });

    const handleBloomChange = (e) => {
        const val = e.target.value;
        const defaultCode = {
            remember: 'C1',
            understand: 'C2',
            apply: 'C3',
            analyze: 'C4',
            evaluate: 'C5',
            create: 'C6',
        }[val] || '';

        setForm((prev) => ({
            ...prev,
            bloom_level: val,
            level_text: prev.level_text && !prev.level_text.startsWith('C') ? prev.level_text : defaultCode,
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!form.code.trim()) {
            toast.error('Vui lòng nhập mã CLO (VD: CLO1).');
            return;
        }
        if (!form.description.trim()) {
            toast.error('Vui lòng nhập mô tả chuẩn đầu ra.');
            return;
        }

        setSubmitting(true);
        try {
            const payload = {
                code: form.code.trim().toUpperCase(),
                description: form.description.trim(),
                domain: form.domain,
                bloom_level: form.bloom_level,
                level_text: form.level_text?.trim() || null,
                is_core: Boolean(form.is_core),
                threshold: form.threshold === '' ? null : Number(form.threshold),
                target: form.target === '' ? null : Number(form.target),
                is_active: Boolean(form.is_active),
            };

            if (isEdit) {
                await api.updateClo(clo.id, payload);
                toast.success('Cập nhật CLO thành công!');
            } else {
                await api.createClo(course.id, payload);
                toast.success('Thêm CLO mới thành công!');
            }
            onSaved();
        } catch (err) {
            toast.error(err.message || 'Lỗi khi lưu CLO.');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="qform-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
            <div
                className="qform-modal clo-modal-dialog"
                role="dialog"
                aria-modal="true"
                aria-labelledby="clo-modal-title"
            >
                <div className="qform-modal__head clo-modal-head">
                    <div className="clo-modal-head__info">
                        <div className="clo-modal-head__icon">
                            <Target size={18} />
                        </div>
                        <div>
                            <h2 id="clo-modal-title">
                                {isEdit ? 'Chỉnh sửa chuẩn đầu ra' : 'Thêm chuẩn đầu ra mới'}
                            </h2>
                            <p>Định nghĩa mục tiêu năng lực và thang đo Bloom cho học phần [{course.code}].</p>
                        </div>
                    </div>
                    <button type="button" onClick={onClose} aria-label="Đóng">
                        <X size={19} />
                    </button>
                </div>

                <form className="clo-form-wrapper" onSubmit={handleSubmit}>
                    <div className="qform-modal__body clo-modal__body">
                        {/* Section 1: Thông tin định danh CLO & Thang Bloom */}
                        <div className="clo-form-section">
                            <div className="clo-form-grid-2" style={{ marginBottom: '14px' }}>
                                <div className="qform-field clo-field">
                                    <label htmlFor="clo-code">Mã CLO <span style={{ color: '#ef4444' }}>*</span></label>
                                    <input
                                        id="clo-code"
                                        type="text"
                                        placeholder="VD: CLO1, CLO2..."
                                        value={form.code}
                                        onChange={(e) => setForm({ ...form, code: e.target.value })}
                                        required
                                        autoFocus
                                        className="clo-input-text uppercase"
                                    />
                                </div>
                                <div className="qform-field clo-field">
                                    <label htmlFor="clo-level-text">Ký hiệu mức độ (tùy chọn)</label>
                                    <input
                                        id="clo-level-text"
                                        type="text"
                                        placeholder="VD: C2, C3, P2..."
                                        value={form.level_text}
                                        onChange={(e) => setForm({ ...form, level_text: e.target.value })}
                                        className="clo-input-text"
                                    />
                                </div>
                            </div>

                            <div className="clo-form-grid-2" style={{ marginBottom: '14px' }}>
                                <div className="qform-field clo-field">
                                    <label htmlFor="clo-domain">Miền năng lực</label>
                                    <select
                                        id="clo-domain"
                                        value={form.domain}
                                        onChange={(e) => setForm({ ...form, domain: e.target.value })}
                                        className="clo-select"
                                    >
                                        {DOMAINS.map((d) => (
                                            <option key={d.value} value={d.value}>
                                                {d.label}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div className="qform-field clo-field">
                                    <label htmlFor="clo-bloom">Thang đo Bloom</label>
                                    <select
                                        id="clo-bloom"
                                        value={form.bloom_level}
                                        onChange={handleBloomChange}
                                        className="clo-select"
                                    >
                                        {BLOOM_LEVELS.map((b) => (
                                            <option key={b.value} value={b.value}>
                                                {b.label}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            <div className="qform-field clo-field" style={{ marginTop: '10px' }}>
                                <label htmlFor="clo-desc">Mô tả chuẩn đầu ra *</label>
                                <textarea
                                    id="clo-desc"
                                    rows={2}
                                    placeholder="VD: Hiểu và giải thích các khái niệm mô hình quan hệ, khóa chính, chuẩn hóa dữ liệu..."
                                    value={form.description}
                                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                                    required
                                    className="clo-textarea"
                                    maxLength={2000}
                                />
                            </div>
                        </div>

                        {/* Section 2: Ngưỡng đạt chuẩn (2 cột cân đối 50/50, không bị lệch hàng) */}
                        <div className="clo-form-section">
                            <div className="clo-form-grid-2">
                                <div className="qform-field clo-field">
                                    <label htmlFor="clo-threshold">Ngưỡng đạt SV θ (%)</label>
                                    <div className="clo-input-suffix-wrapper">
                                        <input
                                            id="clo-threshold"
                                            type="number"
                                            min="0"
                                            max="100"
                                            placeholder={`Mặc định: ${course.student_threshold ?? 50}`}
                                            value={form.threshold}
                                            onChange={(e) => setForm({ ...form, threshold: e.target.value })}
                                            className="clo-input-text"
                                        />
                                        <span className="clo-input-suffix">%</span>
                                    </div>
                                    <span className="clo-micro-help">
                                        Điểm tối thiểu đạt CLO (Mặc định: {course.student_threshold ?? 50}%)
                                    </span>
                                </div>

                                <div className="qform-field clo-field">
                                    <label htmlFor="clo-target">Mục tiêu lớp τ (%)</label>
                                    <div className="clo-input-suffix-wrapper">
                                        <input
                                            id="clo-target"
                                            type="number"
                                            min="0"
                                            max="100"
                                            placeholder={`Mặc định: ${course.class_target ?? 70}`}
                                            value={form.target}
                                            onChange={(e) => setForm({ ...form, target: e.target.value })}
                                            className="clo-input-text"
                                        />
                                        <span className="clo-input-suffix">%</span>
                                    </div>
                                    <span className="clo-micro-help">
                                        Tỷ lệ SV lớp cần đạt (Mặc định: {course.class_target ?? 70}%)
                                    </span>
                                </div>
                            </div>

                            <div className="clo-checkbox-grid" style={{ marginTop: '12px' }}>
                                <label className="clo-checkbox-item">
                                    <input
                                        type="checkbox"
                                        checked={form.is_core}
                                        onChange={(e) => setForm({ ...form, is_core: e.target.checked })}
                                    />
                                    <div>
                                        <strong>Chuẩn đầu ra cốt lõi (Core CLO)</strong>
                                        <p>Sinh viên bắt buộc phải đạt chuẩn này mới hoàn thành học phần.</p>
                                    </div>
                                </label>

                                {isEdit && (
                                    <label className="clo-checkbox-item">
                                        <input
                                            type="checkbox"
                                            checked={form.is_active}
                                            onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                                        />
                                        <div>
                                            <strong>Đang áp dụng trong học kỳ</strong>
                                            <p>Bỏ chọn để tạm ngưng sử dụng CLO này trong các bài thi mới.</p>
                                        </div>
                                    </label>
                                )}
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
                            disabled={submitting || !form.code.trim() || !form.description.trim()}
                        >
                            {submitting ? (
                                <>
                                    <Loader2 size={16} className="teacher-spin" />
                                    <span>Đang lưu...</span>
                                </>
                            ) : (
                                <>
                                    <Check size={16} />
                                    <span>{isEdit ? 'Lưu thay đổi' : 'Thêm CLO'}</span>
                                </>
                            )}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
