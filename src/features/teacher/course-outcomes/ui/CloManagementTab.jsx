import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import {
    ArrowDown,
    ArrowUp,
    Check,
    Edit3,
    Loader2,
    Plus,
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

    const totalCourseQuota = localClos.reduce(
        (sum, c) => sum + Number(c.quota_easy || 0) + Number(c.quota_medium || 0) + Number(c.quota_hard || 0),
        0
    );

    return (
        <div className="clo-tab-pane">
            {/* Slim Action Bar: Gọn nhẹ, không lặp lại tiêu đề dài dòng */}
            <div className="clo-slim-toolbar">
                <div className="clo-slim-toolbar__left">
                    <span className="clo-slim-toolbar__title">
                        Danh sách chuẩn đầu ra ({localClos.length})
                    </span>
                    {localClos.length > 0 && (
                        <div className="clo-slim-toolbar__badges">
                            <span className="clo-slim-pill">
                                {localClos.filter((c) => c.is_core).length} cốt lõi
                            </span>
                            {totalCourseQuota > 0 && (
                                <span
                                    className="clo-slim-pill"
                                    style={{ background: '#eff6ff', color: '#1d4ed8', borderColor: '#bfdbfe' }}
                                >
                                    Định mức NH đề: {totalCourseQuota} câu
                                </span>
                            )}
                        </div>
                    )}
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
                            : 'Phòng Đào tạo & Khảo thí hiện chưa ban hành danh sách chuẩn đầu ra (CLO) cho học phần này.'}
                    </p>
                    {canManageSyllabus && (
                        <button type="button" className="clo-empty-cta-btn" onClick={handleAdd}>
                            <Plus size={16} />
                            <span>Thêm CLO đầu tiên</span>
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
                                    <th style={{ width: '120px', textAlign: 'center' }}>Miền năng lực</th>
                                    <th style={{ width: '145px', textAlign: 'center' }}>Bậc Bloom</th>
                                    <th style={{ width: '175px', textAlign: 'center' }}>Định mức câu hỏi</th>
                                    <th style={{ width: '100px', textAlign: 'center' }}>Ngưỡng đạt</th>
                                    <th style={{ width: '100px', textAlign: 'center' }}>Trạng thái</th>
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
                                        <tr
                                            key={clo.id}
                                            className="clo-main-row"
                                            style={{ opacity: clo.is_active ? 1 : 0.6 }}
                                        >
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

                                            {/* Mô tả chuẩn đầu ra */}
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

                                            {/* Định mức câu hỏi theo độ khó */}
                                            <td style={{ textAlign: 'center' }}>
                                                {(() => {
                                                    const qE = Number(clo.quota_easy || 0);
                                                    const qM = Number(clo.quota_medium || 0);
                                                    const qH = Number(clo.quota_hard || 0);
                                                    const qTotal = qE + qM + qH;
                                                    if (qTotal <= 0) {
                                                        return (
                                                            <span style={{ fontSize: 12, color: '#94a3b8' }}>
                                                                Chưa đặt định mức
                                                            </span>
                                                        );
                                                    }
                                                    return (
                                                        <div style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
                                                            <span
                                                                style={{
                                                                    padding: '2px 8px',
                                                                    borderRadius: 6,
                                                                    background: '#eff6ff',
                                                                    border: '1px solid #bfdbfe',
                                                                    color: '#1d4ed8',
                                                                    fontSize: 12,
                                                                    fontWeight: 700,
                                                                }}
                                                            >
                                                                ≥ {qTotal} câu
                                                            </span>
                                                            <span style={{ fontSize: 11, color: '#475569', fontWeight: 600 }}>
                                                                {qE} Dễ · {qM} TB · {qH} Khó
                                                            </span>
                                                        </div>
                                                    );
                                                })()}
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
                                        {(() => {
                                            const qE = Number(clo.quota_easy || 0);
                                            const qM = Number(clo.quota_medium || 0);
                                            const qH = Number(clo.quota_hard || 0);
                                            const qTotal = qE + qM + qH;
                                            if (qTotal <= 0) return null;
                                            return (
                                                <span
                                                    style={{
                                                        padding: '3px 8px',
                                                        borderRadius: 6,
                                                        background: '#eff6ff',
                                                        border: '1px solid #bfdbfe',
                                                        color: '#1d4ed8',
                                                        fontSize: 11.5,
                                                        fontWeight: 700,
                                                    }}
                                                >
                                                    Định mức: {qTotal} câu ({qE}D · {qM}TB · {qH}K)
                                                </span>
                                            );
                                        })()}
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
        quota_easy: clo?.quota_easy !== undefined && clo?.quota_easy !== null ? Number(clo.quota_easy) : 2,
        quota_medium: clo?.quota_medium !== undefined && clo?.quota_medium !== null ? Number(clo.quota_medium) : 2,
        quota_hard: clo?.quota_hard !== undefined && clo?.quota_hard !== null ? Number(clo.quota_hard) : 1,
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
        }[val] || 'C2';

        setForm((prev) => ({
            ...prev,
            bloom_level: val,
            level_text: defaultCode,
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

        const qE = Math.max(0, Math.trunc(Number(form.quota_easy) || 0));
        const qM = Math.max(0, Math.trunc(Number(form.quota_medium) || 0));
        const qH = Math.max(0, Math.trunc(Number(form.quota_hard) || 0));
        if (qE + qM + qH > 0 && (qE < 1 || qM < 1 || qH < 1)) {
            toast.error('Định mức câu hỏi của mỗi CLO cần có đủ cả 3 mức độ (Dễ ≥ 1, Trung bình ≥ 1, Khó ≥ 1).');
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
                quota_easy: qE,
                quota_medium: qM,
                quota_hard: qH,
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

    const totalQuota =
        Math.max(0, Number(form.quota_easy || 0)) +
        Math.max(0, Number(form.quota_medium || 0)) +
        Math.max(0, Number(form.quota_hard || 0));

    return (
        <div className="qform-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
            <div
                className="qform-modal clo-modal-dialog"
                role="dialog"
                aria-modal="true"
                aria-labelledby="clo-modal-title"
                style={{ maxWidth: 640 }}
            >
                <div className="qform-modal__head clo-modal-head" style={{ padding: '12px 18px' }}>
                    <div className="clo-modal-head__info">
                        <div className="clo-modal-head__icon" style={{ width: 32, height: 32 }}>
                            <Target size={16} />
                        </div>
                        <div>
                            <h2 id="clo-modal-title" style={{ fontSize: 15.5, margin: 0 }}>
                                {isEdit ? `Chỉnh sửa chuẩn đầu ra ${clo.code}` : 'Thêm chuẩn đầu ra (CLO) mới'}
                            </h2>
                            <p style={{ fontSize: 12, margin: '1px 0 0' }}>
                                Học phần [{course.code}] {course.name}
                            </p>
                        </div>
                    </div>
                    <button type="button" onClick={onClose} aria-label="Đóng">
                        <X size={18} />
                    </button>
                </div>

                <form className="clo-form-wrapper" onSubmit={handleSubmit}>
                    <div
                        className="qform-modal__body clo-modal__body clo-modal__body--compact"
                        style={{ padding: '14px 18px', display: 'flex', flexDirection: 'column', gap: 11, overflowY: 'visible' }}
                    >
                        {/* Hàng 1: 3 cột gọn gàng (Mã CLO - Miền năng lực - Thang đo Bloom) */}
                        <div className="clo-modal-top-grid">
                            <div className="qform-field clo-field" style={{ marginBottom: 0 }}>
                                <label htmlFor="clo-code">Mã CLO <span style={{ color: '#ef4444' }}>*</span></label>
                                <input
                                    id="clo-code"
                                    type="text"
                                    placeholder="VD: CLO1"
                                    value={form.code}
                                    onChange={(e) => setForm({ ...form, code: e.target.value })}
                                    required
                                    autoFocus
                                    className="clo-input-text uppercase"
                                    style={{ height: 36 }}
                                />
                            </div>
                            <div className="qform-field clo-field" style={{ marginBottom: 0 }}>
                                <label htmlFor="clo-domain">Miền năng lực</label>
                                <select
                                    id="clo-domain"
                                    value={form.domain}
                                    onChange={(e) => setForm({ ...form, domain: e.target.value })}
                                    className="clo-select"
                                    style={{ height: 36 }}
                                >
                                    {DOMAINS.map((d) => (
                                        <option key={d.value} value={d.value}>
                                            {d.label}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div className="qform-field clo-field" style={{ marginBottom: 0 }}>
                                <label htmlFor="clo-bloom">Bậc nhận thức Bloom</label>
                                <select
                                    id="clo-bloom"
                                    value={form.bloom_level}
                                    onChange={handleBloomChange}
                                    className="clo-select"
                                    style={{ height: 36 }}
                                >
                                    {BLOOM_LEVELS.map((b) => (
                                        <option key={b.value} value={b.value}>
                                            {b.label}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        {/* Hàng 2: Mô tả chuẩn đầu ra */}
                        <div className="qform-field clo-field" style={{ marginBottom: 0 }}>
                            <label htmlFor="clo-desc">Mô tả chuẩn đầu ra <span style={{ color: '#ef4444' }}>*</span></label>
                            <textarea
                                id="clo-desc"
                                rows={2}
                                placeholder="VD: Hiểu và giải thích các khái niệm mô hình quan hệ, khóa chính, chuẩn hóa dữ liệu..."
                                value={form.description}
                                onChange={(e) => setForm({ ...form, description: e.target.value })}
                                required
                                className="clo-textarea clo-textarea--compact"
                                style={{ minHeight: 54, padding: '7px 10px' }}
                                maxLength={2000}
                            />
                        </div>

                        {/* Hàng 3: Định mức câu hỏi Ngân hàng đề (Dễ / TB / Khó) + Ngưỡng đạt chuẩn gộp gọn */}
                        <div className="clo-modal-quota-threshold-grid">
                            {/* Khối trái: Định mức câu hỏi tối thiểu 3 mức độ */}
                            <div
                                style={{
                                    padding: '9px 11px',
                                    borderRadius: 9,
                                    background: '#f8fafc',
                                    border: '1px solid #dbe3ef',
                                }}
                            >
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                                    <strong style={{ fontSize: 12, color: '#0f172a' }}>
                                        Định mức câu hỏi tối thiểu (Đủ 3 mức)
                                    </strong>
                                    <span
                                        style={{
                                            padding: '1px 8px',
                                            borderRadius: 999,
                                            background: '#eff6ff',
                                            border: '1px solid #bfdbfe',
                                            color: '#1d4ed8',
                                            fontSize: 11,
                                            fontWeight: 800,
                                        }}
                                    >
                                        Tổng: {totalQuota} câu
                                    </span>
                                </div>
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 7 }}>
                                    <div className="qform-field clo-field" style={{ marginBottom: 0 }}>
                                        <label htmlFor="clo-quota-easy" style={{ color: '#047857', fontWeight: 700, fontSize: 11.5 }}>
                                            ● Dễ (≥1)
                                        </label>
                                        <input
                                            id="clo-quota-easy"
                                            type="number"
                                            min="1"
                                            max="5000"
                                            value={form.quota_easy}
                                            onChange={(e) => setForm({ ...form, quota_easy: e.target.value })}
                                            className="clo-input-text"
                                            style={{ height: 33, textAlign: 'center', fontWeight: 700 }}
                                        />
                                    </div>
                                    <div className="qform-field clo-field" style={{ marginBottom: 0 }}>
                                        <label htmlFor="clo-quota-medium" style={{ color: '#b45309', fontWeight: 700, fontSize: 11.5 }}>
                                            ● TB (≥1)
                                        </label>
                                        <input
                                            id="clo-quota-medium"
                                            type="number"
                                            min="1"
                                            max="5000"
                                            value={form.quota_medium}
                                            onChange={(e) => setForm({ ...form, quota_medium: e.target.value })}
                                            className="clo-input-text"
                                            style={{ height: 33, textAlign: 'center', fontWeight: 700 }}
                                        />
                                    </div>
                                    <div className="qform-field clo-field" style={{ marginBottom: 0 }}>
                                        <label htmlFor="clo-quota-hard" style={{ color: '#b91c1c', fontWeight: 700, fontSize: 11.5 }}>
                                            ● Khó (≥1)
                                        </label>
                                        <input
                                            id="clo-quota-hard"
                                            type="number"
                                            min="1"
                                            max="5000"
                                            value={form.quota_hard}
                                            onChange={(e) => setForm({ ...form, quota_hard: e.target.value })}
                                            className="clo-input-text"
                                            style={{ height: 33, textAlign: 'center', fontWeight: 700 }}
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Khối phải: Ngưỡng đạt chuẩn OBE (SV θ & Lớp τ) */}
                            <div
                                style={{
                                    padding: '9px 11px',
                                    borderRadius: 9,
                                    background: '#f8fafc',
                                    border: '1px solid #dbe3ef',
                                }}
                            >
                                <div style={{ marginBottom: 6 }}>
                                    <strong style={{ fontSize: 12, color: '#0f172a' }}>
                                        Ngưỡng đạt chuẩn OBE (%)
                                    </strong>
                                </div>
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 7 }}>
                                    <div className="qform-field clo-field" style={{ marginBottom: 0 }}>
                                        <label htmlFor="clo-threshold" style={{ fontSize: 11.5 }}>SV đạt θ (%)</label>
                                        <input
                                            id="clo-threshold"
                                            type="number"
                                            min="0"
                                            max="100"
                                            step="0.1"
                                            placeholder={`${course.student_threshold ?? 50}%`}
                                            value={form.threshold}
                                            onChange={(e) => setForm({ ...form, threshold: e.target.value })}
                                            className="clo-input-text"
                                            style={{ height: 33 }}
                                        />
                                    </div>
                                    <div className="qform-field clo-field" style={{ marginBottom: 0 }}>
                                        <label htmlFor="clo-target" style={{ fontSize: 11.5 }}>Lớp đạt τ (%)</label>
                                        <input
                                            id="clo-target"
                                            type="number"
                                            min="0"
                                            max="100"
                                            step="0.1"
                                            placeholder={`${course.class_target ?? 70}%`}
                                            value={form.target}
                                            onChange={(e) => setForm({ ...form, target: e.target.value })}
                                            className="clo-input-text"
                                            style={{ height: 33 }}
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Hàng 4: Tuỳ chọn trạng thái & CLO cốt lõi gọn 1 dòng */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap', paddingTop: 2 }}>
                            <label
                                style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 7,
                                    fontSize: 12.5,
                                    fontWeight: 650,
                                    color: '#1e293b',
                                    cursor: 'pointer',
                                }}
                            >
                                <input
                                    type="checkbox"
                                    checked={form.is_core}
                                    onChange={(e) => setForm({ ...form, is_core: e.target.checked })}
                                />
                                <span>Chuẩn đầu ra cốt lõi (Core CLO)</span>
                            </label>

                            {isEdit && (
                                <label
                                    style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: 7,
                                        fontSize: 12.5,
                                        fontWeight: 650,
                                        color: '#1e293b',
                                        cursor: 'pointer',
                                    }}
                                >
                                    <input
                                        type="checkbox"
                                        checked={form.is_active}
                                        onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                                    />
                                    <span>Đang áp dụng trong học phần</span>
                                </label>
                            )}
                        </div>
                    </div>

                    <div className="qform-actions clo-modal-footer" style={{ padding: '10px 18px' }}>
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
