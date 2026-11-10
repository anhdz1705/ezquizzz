import { useState, useEffect } from 'react';
import { X, UserCheck } from 'lucide-react';
import { toast } from 'react-toastify';
import { assignTeacherToCourse, getAvailableTeachers, formatSemesterLabel } from '../api/adminAcademicApi';

export default function AssignTeacherModal({
    isOpen,
    onClose,
    courses = [],
    semesters = [],
    existingAssignments = [],
    defaultCourseId = null,
    defaultSemesterId = null,
    onSuccess,
}) {
    const [teachers, setTeachers] = useState([]);
    const [loadingTeachers, setLoadingTeachers] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [formData, setFormData] = useState({
        course_id: '',
        semester_id: '',
        teacher_id: '',
        role: 'instructor',
    });

    useEffect(() => {
        if (isOpen) {
            setFormData({
                course_id: defaultCourseId ? String(defaultCourseId) : (courses[0]?.id ? String(courses[0].id) : ''),
                semester_id: defaultSemesterId ? String(defaultSemesterId) : (semesters[0]?.id ? String(semesters[0].id) : ''),
                teacher_id: '',
                role: 'instructor',
            });

            const fetchTeachers = async () => {
                setLoadingTeachers(true);
                try {
                    const res = await getAvailableTeachers();
                    const list = res.teachers || res || [];
                    setTeachers(list);
                    if (list.length > 0) {
                        setFormData((prev) => ({ ...prev, teacher_id: String(list[0].id) }));
                    }
                } catch (err) {
                    toast.error(err.message || 'Không thể tải danh sách giảng viên.');
                } finally {
                    setLoadingTeachers(false);
                }
            };
            fetchTeachers();
        }
    }, [isOpen, defaultCourseId, defaultSemesterId, courses, semesters]);

    if (!isOpen) return null;

    const matchedAssignment = existingAssignments.find(
        (a) =>
            String(a.course_id) === String(formData.course_id)
            && String(a.semester_id) === String(formData.semester_id)
            && String(a.teacher_id) === String(formData.teacher_id)
    );
    const isDuplicateSameRole = Boolean(matchedAssignment && matchedAssignment.role === formData.role);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!formData.course_id) {
            toast.error('Vui lòng chọn Học phần.');
            return;
        }
        if (!formData.semester_id) {
            toast.error('Vui lòng chọn Học kỳ.');
            return;
        }
        if (!formData.teacher_id) {
            toast.error('Vui lòng chọn Giảng viên.');
            return;
        }
        if (isDuplicateSameRole) {
            toast.error('Giảng viên này đã được phân công đúng vai trò này trong học phần và học kỳ đã chọn.');
            return;
        }

        setSubmitting(true);
        try {
            const res = await assignTeacherToCourse(Number(formData.course_id), {
                teacher_id: Number(formData.teacher_id),
                semester_id: Number(formData.semester_id),
                role: formData.role,
            });
            toast.success(
                res?.assignment?.updatedRole
                    ? 'Đã cập nhật vai trò phụ trách học phần của giảng viên!'
                    : 'Phân công giảng viên thành công!'
            );
            onSuccess();
            onClose();
        } catch (err) {
            toast.error(err.message || 'Phân công giảng viên thất bại.');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="admin-modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
            <form className="admin-modal" onSubmit={handleSubmit}>
                <div className="admin-modal__head">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <UserCheck size={18} style={{ color: '#2563eb' }} />
                        <h3>Phân công Giảng viên phụ trách Học phần</h3>
                    </div>
                    <button type="button" className="admin-icon-btn" onClick={onClose} aria-label="Đóng">
                        <X size={17} />
                    </button>
                </div>

                <div className="admin-modal__body">
                    <div className="admin-field">
                        <label>Học phần phân công <span style={{ color: '#ef4444' }}>*</span></label>
                        <select
                            className="admin-select"
                            value={formData.course_id}
                            onChange={(e) => setFormData({ ...formData, course_id: e.target.value })}
                            required
                        >
                            <option value="">-- Chọn học phần --</option>
                            {courses.map((c) => (
                                <option key={c.id} value={c.id}>
                                    [{c.code}] {c.name} ({c.credits || 3} tín chỉ)
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="admin-field">
                        <label>Học kỳ áp dụng <span style={{ color: '#ef4444' }}>*</span></label>
                        <select
                            className="admin-select"
                            value={formData.semester_id}
                            onChange={(e) => setFormData({ ...formData, semester_id: e.target.value })}
                            required
                        >
                            <option value="">-- Chọn học kỳ --</option>
                            {semesters.map((s) => (
                                <option key={s.id} value={s.id}>
                                    {formatSemesterLabel(s)}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="admin-field">
                        <label>Giảng viên được phân công <span style={{ color: '#ef4444' }}>*</span></label>
                        {loadingTeachers ? (
                            <div style={{ padding: '8px 12px', fontSize: '13px', color: '#64748b' }}>
                                Đang tải danh sách giảng viên...
                            </div>
                        ) : teachers.length === 0 ? (
                            <div style={{ padding: '8px 12px', fontSize: '13px', color: '#ef4444' }}>
                                Chưa có tài khoản giảng viên nào trong hệ thống.
                            </div>
                        ) : (
                            <select
                                className="admin-select"
                                value={formData.teacher_id}
                                onChange={(e) => setFormData({ ...formData, teacher_id: e.target.value })}
                                required
                            >
                                <option value="">-- Chọn giảng viên --</option>
                                {teachers.map((t) => (
                                    <option key={t.id} value={t.id}>
                                        {t.name} ({t.email}) {t.school ? `- ${t.school}` : ''}
                                    </option>
                                ))}
                            </select>
                        )}
                    </div>

                    <div className="admin-field">
                        <label>Vai trò phụ trách học phần <span style={{ color: '#ef4444' }}>*</span></label>
                        <select
                            className="admin-select"
                            value={formData.role}
                            onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                        >
                            <option value="instructor">Giảng viên Giảng dạy (instructor)</option>
                            <option value="course_lead">Giảng viên Soạn đề / Chủ nhiệm học phần (course_lead)</option>
                        </select>
                        <small style={{ display: 'block', marginTop: 4, color: '#64748b', fontSize: 11.5 }}>
                            Giảng viên được phân công sẽ có quyền mở lớp học phần (với vai trò Giảng dạy) hoặc quản trị ngân hàng câu hỏi & chuẩn đầu ra CLO (với vai trò Soạn đề).
                        </small>
                        {matchedAssignment && (
                            <div
                                style={{
                                    marginTop: 8,
                                    padding: '8px 10px',
                                    borderRadius: 6,
                                    fontSize: 12,
                                    background: isDuplicateSameRole ? '#fef2f2' : '#eff6ff',
                                    border: `1px solid ${isDuplicateSameRole ? '#fecaca' : '#bfdbfe'}`,
                                    color: isDuplicateSameRole ? '#b91c1c' : '#1e40af',
                                }}
                            >
                                {isDuplicateSameRole
                                    ? '⚠️ Giảng viên này đã được phân công đúng vai trò này cho học phần & học kỳ hiện tại.'
                                    : `ℹ️ Giảng viên đang giữ vai trò "${matchedAssignment.role === 'course_lead' ? 'Chủ nhiệm học phần' : 'Giảng viên Giảng dạy'}". Xác nhận sẽ chuyển sang vai trò mới.`}
                            </div>
                        )}
                    </div>
                </div>

                <div className="admin-modal__footer">
                    <button type="button" className="admin-btn admin-btn--secondary" onClick={onClose} disabled={submitting}>
                        Hủy
                    </button>
                    <button
                        type="submit"
                        className="admin-btn admin-btn--primary"
                        disabled={submitting || loadingTeachers || teachers.length === 0}
                    >
                        {submitting ? 'Đang lưu...' : 'Xác nhận phân công'}
                    </button>
                </div>
            </form>
        </div>
    );
}
