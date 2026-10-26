import { useState, useEffect } from 'react';
import { X, UserCheck, ArrowRight } from 'lucide-react';
import { toast } from 'react-toastify';
import { reassignAdminClass, getAvailableTeachers } from '../api/adminAcademicApi';

export default function ReassignTeacherModal({
    isOpen,
    onClose,
    targetClass = null,
    onSuccess,
}) {
    const [teachers, setTeachers] = useState([]);
    const [loadingTeachers, setLoadingTeachers] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [selectedTeacherId, setSelectedTeacherId] = useState('');

    useEffect(() => {
        if (isOpen && targetClass) {
            setSelectedTeacherId('');
            setLoadingTeachers(true);
            getAvailableTeachers()
                .then((res) => {
                    const list = res.teachers || res || [];
                    setTeachers(list);
                    const defaultOther = list.find((t) => Number(t.id) !== Number(targetClass.teacher_id));
                    if (defaultOther) {
                        setSelectedTeacherId(String(defaultOther.id));
                    }
                })
                .catch((err) => {
                    toast.error(err.message || 'Không thể tải danh sách giảng viên.');
                })
                .finally(() => {
                    setLoadingTeachers(false);
                });
        }
    }, [isOpen, targetClass]);

    if (!isOpen || !targetClass) return null;

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!selectedTeacherId) {
            toast.error('Vui lòng chọn Giảng viên mới.');
            return;
        }
        if (Number(selectedTeacherId) === Number(targetClass.teacher_id)) {
            toast.warning('Giảng viên được chọn đang là người phụ trách lớp này.');
            return;
        }

        setSubmitting(true);
        try {
            await reassignAdminClass(targetClass.id, selectedTeacherId);
            const teacherObj = teachers.find((t) => Number(t.id) === Number(selectedTeacherId));
            toast.success(`Đã điều chuyển lớp ${targetClass.class_code} sang giảng viên ${teacherObj ? teacherObj.name : ''} thành công!`);
            if (onSuccess) onSuccess();
            onClose();
        } catch (err) {
            toast.error(err.message || 'Điều chuyển giảng viên không thành công.');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="admin-modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
            <form className="admin-modal" onSubmit={handleSubmit} style={{ maxWidth: 500 }}>
                <div className="admin-modal__head">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <UserCheck size={18} style={{ color: '#2563eb' }} />
                        <h3>Điều chuyển Giảng viên phụ trách</h3>
                    </div>
                    <button type="button" className="admin-icon-btn" onClick={onClose} aria-label="Đóng">
                        <X size={17} />
                    </button>
                </div>

                <div className="admin-modal__body">
                    {/* Class Summary Card */}
                    <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 8, padding: '12px 14px', marginBottom: 14 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                            <span className="admin-academic-code-pill" style={{ fontSize: 12 }}>{targetClass.class_code}</span>
                            <strong style={{ fontSize: 13.5, color: '#0f172a' }}>{targetClass.class_name}</strong>
                        </div>
                        <p style={{ margin: 0, fontSize: 12, color: '#475569' }}>
                            Học phần: <strong>{targetClass.course_name}</strong> ({targetClass.course_code}) • {targetClass.semester_name}
                        </p>
                    </div>

                    {/* Current vs New Teacher Comparison */}
                    <div style={{ marginBottom: 14, padding: '10px 12px', background: '#eff6ff', borderRadius: 8, border: '1px solid #bfdbfe' }}>
                        <span style={{ fontSize: 11.5, color: '#1e40af', fontWeight: 700, display: 'block', marginBottom: 2 }}>
                            Giảng viên phụ trách hiện tại:
                        </span>
                        <strong style={{ fontSize: 13, color: '#1e3a8a' }}>
                            {targetClass.teacher_name || 'Chưa phân công'}
                        </strong>
                        <span style={{ fontSize: 11.5, color: '#64748b', marginLeft: 6 }}>
                            ({targetClass.teacher_email || '—'})
                        </span>
                    </div>

                    <div className="admin-field">
                        <label htmlFor="reassign_teacher_select">
                            Chọn Giảng viên mới tiếp nhận lớp <span style={{ color: '#ef4444' }}>*</span>
                        </label>
                        {loadingTeachers ? (
                            <div style={{ padding: '8px 12px', fontSize: 13, color: '#64748b' }}>
                                Đang tải danh sách giảng viên...
                            </div>
                        ) : teachers.length === 0 ? (
                            <div style={{ padding: '8px 12px', fontSize: 13, color: '#ef4444' }}>
                                Không tìm thấy giảng viên nào khác.
                            </div>
                        ) : (
                            <select
                                id="reassign_teacher_select"
                                className="admin-select"
                                value={selectedTeacherId}
                                onChange={(e) => setSelectedTeacherId(e.target.value)}
                                required
                            >
                                <option value="">-- Chọn giảng viên mới --</option>
                                {teachers.map((t) => (
                                    <option key={t.id} value={t.id} disabled={Number(t.id) === Number(targetClass.teacher_id)}>
                                        {t.name} ({t.email}) {Number(t.id) === Number(targetClass.teacher_id) ? '(Hiện tại)' : ''}
                                    </option>
                                ))}
                            </select>
                        )}
                        <small style={{ display: 'block', marginTop: 5, color: '#64748b', fontSize: 11.5 }}>
                            Sau khi điều chuyển, lớp học phần và toàn bộ danh sách sinh viên sẽ được chuyển sang giao diện Giảng viên mới phụ trách. Hệ thống sẽ tự động cấp phân công nếu cần.
                        </small>
                    </div>
                </div>

                <div className="admin-modal__footer">
                    <button type="button" className="admin-btn admin-btn--secondary" onClick={onClose} disabled={submitting}>
                        Hủy
                    </button>
                    <button
                        type="submit"
                        className="admin-btn admin-btn--primary"
                        disabled={submitting || loadingTeachers || !selectedTeacherId || Number(selectedTeacherId) === Number(targetClass.teacher_id)}
                    >
                        {submitting ? 'Đang điều chuyển...' : 'Xác nhận điều chuyển'}
                    </button>
                </div>
            </form>
        </div>
    );
}
