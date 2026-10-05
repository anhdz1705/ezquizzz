import { useState } from 'react';
import { toast } from 'react-toastify';
import {
    ArrowDown, ArrowUp, CheckCircle, Edit3, Loader2,
    Plus, Sparkles, Target, Trash2, X
} from 'lucide-react';
import * as api from '@/features/teacher/api';

const BLOOM_LEVELS = [
    { value: 'remember', label: 'C1 - Nhớ (Remember)' },
    { value: 'understand', label: 'C2 - Hiểu (Understand)' },
    { value: 'apply', label: 'C3 - Vận dụng (Apply)' },
    { value: 'analyze', label: 'C4 - Phân tích (Analyze)' },
    { value: 'evaluate', label: 'C5 - Đánh giá (Evaluate)' },
    { value: 'create', label: 'C6 - Sáng tạo (Create)' },
];

const DOMAINS = [
    { value: 'cognitive', label: 'Nhận thức (Cognitive)' },
    { value: 'skill', label: 'Kỹ năng (Skill)' },
    { value: 'attitude', label: 'Thái độ (Attitude)' },
];

export default function CloManagementTab({ course, clos, onRefresh }) {
    const [modalOpen, setModalOpen] = useState(false);
    const [editingClo, setEditingClo] = useState(null);
    const [reordering, setReordering] = useState(false);

    const handleAdd = () => {
        setEditingClo(null);
        setModalOpen(true);
    };

    const handleEdit = (clo) => {
        setEditingClo(clo);
        setModalOpen(true);
    };

    const handleDelete = async (clo) => {
        if (!window.confirm(`Bạn có chắc muốn xóa chuẩn đầu ra [${clo.code}]?`)) return;

        try {
            const res = await api.deleteClo(clo.id);
            if (res.action === 'deactivated') {
                toast.info(`CLO ${clo.code} đã được liên kết với đề thi nên được chuyển sang trạng thái "Tạm ngưng".`);
            } else {
                toast.success(`Đã xóa CLO ${clo.code}!`);
            }
            onRefresh();
        } catch (err) {
            toast.error(err.message || 'Lỗi khi xóa CLO.');
        }
    };

    const handleMove = async (index, direction) => {
        const targetIndex = index + direction;
        if (targetIndex < 0 || targetIndex >= clos.length) return;

        const newClos = [...clos];
        const temp = newClos[index];
        newClos[index] = newClos[targetIndex];
        newClos[targetIndex] = temp;

        const orderedIds = newClos.map((c) => c.id);
        setReordering(true);
        try {
            await api.reorderClos(course.id, orderedIds);
            onRefresh();
        } catch (_err) {
            toast.error('Không thể cập nhật thứ tự.');
        } finally {
            setReordering(false);
        }
    };

    return (
        <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                <div>
                    <h3 style={{ margin: '0 0 0.25rem 0', fontSize: '1.15rem', fontWeight: '700' }}>
                        Danh sách Chuẩn đầu ra (Course Learning Outcomes)
                    </h3>
                    <p style={{ margin: 0, fontSize: '0.875rem', color: '#64748b' }}>
                        Quy định chuẩn đầu ra chi tiết theo thang đo Bloom và miền năng lực đào tạo.
                    </p>
                </div>
                <button type="button" className="btn-primary" onClick={handleAdd}>
                    <Plus size={16} style={{ marginRight: '6px' }} />
                    Thêm CLO
                </button>
            </div>

            {clos.length === 0 ? (
                <div className="portal-empty-state" style={{ padding: '3rem 1.5rem', textAlign: 'center', background: '#fff', borderRadius: '12px', border: '1px dashed #cbd5e1' }}>
                    <Target size={40} color="#94a3b8" style={{ margin: '0 auto 1rem' }} />
                    <h4 style={{ margin: '0 0 0.5rem 0' }}>Chưa có chuẩn đầu ra nào</h4>
                    <p style={{ color: '#64748b', fontSize: '0.9rem', marginBottom: '1rem' }}>
                        Hãy định nghĩa các CLO (CLO1, CLO2, CLO3...) theo đề cương chi tiết học phần.
                    </p>
                    <button type="button" className="btn-primary" onClick={handleAdd}>
                        <Plus size={16} style={{ marginRight: '6px' }} />
                        Thêm CLO đầu tiên
                    </button>
                </div>
            ) : (
                <div className="clo-table-wrapper">
                    <table className="clo-table">
                        <thead>
                            <tr>
                                <th style={{ width: '60px', textAlign: 'center' }}>Thứ tự</th>
                                <th style={{ width: '100px' }}>Mã CLO</th>
                                <th>Mô tả chuẩn đầu ra</th>
                                <th style={{ width: '130px' }}>Miền năng lực</th>
                                <th style={{ width: '150px' }}>Thang đo Bloom</th>
                                <th style={{ width: '110px', textAlign: 'center' }}>Ngưỡng SV θ</th>
                                <th style={{ width: '100px', textAlign: 'center' }}>Trạng thái</th>
                                <th style={{ width: '100px', textAlign: 'right' }}>Thao tác</th>
                            </tr>
                        </thead>
                        <tbody>
                            {clos.map((clo, idx) => (
                                <tr key={clo.id} style={{ opacity: clo.is_active ? 1 : 0.6 }}>
                                    <td style={{ textAlign: 'center' }}>
                                        <div style={{ display: 'inline-flex', gap: '2px' }}>
                                            <button
                                                type="button"
                                                className="portal-btn-icon"
                                                disabled={idx === 0 || reordering}
                                                onClick={() => handleMove(idx, -1)}
                                                title="Lên trên"
                                            >
                                                <ArrowUp size={14} />
                                            </button>
                                            <button
                                                type="button"
                                                className="portal-btn-icon"
                                                disabled={idx === clos.length - 1 || reordering}
                                                onClick={() => handleMove(idx, 1)}
                                                title="Xuống dưới"
                                            >
                                                <ArrowDown size={14} />
                                            </button>
                                        </div>
                                    </td>
                                    <td>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                            <strong style={{ color: '#0369a1', fontFamily: 'monospace', fontSize: '0.95rem' }}>
                                                {clo.code}
                                            </strong>
                                            {clo.is_core && (
                                                <span className="clo-badge clo-badge--core" title="Chuẩn đầu ra cốt lõi">
                                                    Cốt lõi
                                                </span>
                                            )}
                                        </div>
                                    </td>
                                    <td>
                                        <div style={{ lineHeight: '1.4', fontWeight: '500' }}>{clo.description}</div>
                                    </td>
                                    <td>
                                        <span className={`clo-badge clo-badge--${clo.domain || 'cognitive'}`}>
                                            {clo.domain === 'skill'
                                                ? 'Kỹ năng'
                                                : clo.domain === 'attitude'
                                                ? 'Thái độ'
                                                : 'Nhận thức'}
                                        </span>
                                    </td>
                                    <td>
                                        {clo.bloom_level ? (
                                            <span className="clo-badge clo-badge--bloom">
                                                <Sparkles size={12} style={{ marginRight: '4px' }} />
                                                {clo.level_text || clo.bloom_level}
                                            </span>
                                        ) : (
                                            <span style={{ color: '#94a3b8' }}>-</span>
                                        )}
                                    </td>
                                    <td style={{ textAlign: 'center', fontWeight: '600' }}>
                                        {clo.threshold !== null && clo.threshold !== undefined
                                            ? `${clo.threshold}%`
                                            : `${course.student_threshold || 50}%*`}
                                    </td>
                                    <td style={{ textAlign: 'center' }}>
                                        <span className={`clo-badge clo-badge--${clo.is_active ? 'active' : 'archived'}`}>
                                            {clo.is_active ? 'Hoạt động' : 'Tạm ngưng'}
                                        </span>
                                    </td>
                                    <td style={{ textAlign: 'right' }}>
                                        <div style={{ display: 'inline-flex', gap: '4px' }}>
                                            <button
                                                type="button"
                                                className="portal-btn-icon"
                                                title="Chỉnh sửa CLO"
                                                onClick={() => handleEdit(clo)}
                                            >
                                                <Edit3 size={15} />
                                            </button>
                                            <button
                                                type="button"
                                                className="portal-btn-icon portal-btn-icon--danger"
                                                title="Xóa CLO"
                                                onClick={() => handleDelete(clo)}
                                            >
                                                <Trash2 size={15} />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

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
        is_core: Boolean(clo?.is_core),
        threshold: clo?.threshold !== undefined && clo?.threshold !== null ? clo.threshold : '',
        target: clo?.target !== undefined && clo?.target !== null ? clo.target : '',
        is_active: clo ? clo.is_active : true,
    });

    const handleBloomChange = (e) => {
        const val = e.target.value;
        const levelMap = {
            remember: 'C1',
            understand: 'C2',
            apply: 'C3',
            analyze: 'C4',
            evaluate: 'C5',
            create: 'C6',
        };
        setForm((prev) => ({
            ...prev,
            bloom_level: val,
            level_text: levelMap[val] || val,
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
                bloom_level: form.bloom_level || null,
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
        <div className="clo-modal-backdrop" onClick={onClose}>
            <div className="clo-modal" onClick={(e) => e.stopPropagation()}>
                <div className="clo-modal__header">
                    <h3>{isEdit ? 'Chỉnh sửa chuẩn đầu ra' : 'Thêm chuẩn đầu ra mới'}</h3>
                    <button type="button" className="portal-btn-icon" onClick={onClose}>
                        <X size={20} />
                    </button>
                </div>

                <form onSubmit={handleSubmit}>
                    <div className="clo-modal__body">
                        <div className="clo-form-row">
                            <div className="clo-form-group">
                                <label>Mã CLO *</label>
                                <input
                                    type="text"
                                    placeholder="VD: CLO1, CLO2"
                                    value={form.code}
                                    onChange={(e) => setForm({ ...form, code: e.target.value })}
                                    required
                                    autoFocus
                                />
                            </div>
                            <div className="clo-form-group">
                                <label>Miền năng lực</label>
                                <select
                                    value={form.domain}
                                    onChange={(e) => setForm({ ...form, domain: e.target.value })}
                                >
                                    {DOMAINS.map((d) => (
                                        <option key={d.value} value={d.value}>
                                            {d.label}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        <div className="clo-form-group">
                            <label>Mô tả chuẩn đầu ra *</label>
                            <textarea
                                rows="3"
                                placeholder="VD: Hiểu và giải thích các khái niệm mô hình quan hệ, khóa chính, khóa ngoại..."
                                value={form.description}
                                onChange={(e) => setForm({ ...form, description: e.target.value })}
                                required
                            />
                        </div>

                        <div className="clo-form-row">
                            <div className="clo-form-group">
                                <label>Thang đo Bloom (Cognitive Level)</label>
                                <select value={form.bloom_level} onChange={handleBloomChange}>
                                    {BLOOM_LEVELS.map((b) => (
                                        <option key={b.value} value={b.value}>
                                            {b.label}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div className="clo-form-group">
                                <label>Ký hiệu mức độ</label>
                                <input
                                    type="text"
                                    placeholder="VD: C1, C2, Apply"
                                    value={form.level_text}
                                    onChange={(e) => setForm({ ...form, level_text: e.target.value })}
                                />
                            </div>
                        </div>

                        <div className="clo-form-row">
                            <div className="clo-form-group">
                                <label>Ngưỡng đạt SV θ (%)</label>
                                <input
                                    type="number"
                                    min="0"
                                    max="100"
                                    placeholder={`Mặc định học phần (${course.student_threshold || 50}%)`}
                                    value={form.threshold}
                                    onChange={(e) => setForm({ ...form, threshold: e.target.value })}
                                />
                            </div>
                            <div className="clo-form-group">
                                <label>Mục tiêu lớp τ (%)</label>
                                <input
                                    type="number"
                                    min="0"
                                    max="100"
                                    placeholder={`Mặc định học phần (${course.class_target || 70}%)`}
                                    value={form.target}
                                    onChange={(e) => setForm({ ...form, target: e.target.value })}
                                />
                            </div>
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                            <label className="clo-checkbox-label">
                                <input
                                    type="checkbox"
                                    checked={form.is_core}
                                    onChange={(e) => setForm({ ...form, is_core: e.target.checked })}
                                />
                                <span>
                                    <strong>Chuẩn đầu ra cốt lõi (Core CLO):</strong> Sinh viên bắt buộc phải đạt CLO này mới hoàn thành học phần.
                                </span>
                            </label>

                            {isEdit && (
                                <label className="clo-checkbox-label">
                                    <input
                                        type="checkbox"
                                        checked={form.is_active}
                                        onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                                    />
                                    <span>Đang áp dụng (Bỏ chọn để tạm ngưng CLO này)</span>
                                </label>
                            )}
                        </div>
                    </div>

                    <div className="clo-modal__footer">
                        <button type="button" className="btn-secondary" onClick={onClose} disabled={submitting}>
                            Hủy
                        </button>
                        <button type="submit" className="btn-primary" disabled={submitting}>
                            {submitting && <Loader2 size={16} className="teacher-spin" style={{ marginRight: '6px' }} />}
                            {isEdit ? 'Lưu thay đổi' : 'Thêm CLO'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
