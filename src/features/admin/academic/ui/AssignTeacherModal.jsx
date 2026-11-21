import { useState, useEffect } from 'react';
import { X, UserCheck, FileEdit, ClipboardCheck, GraduationCap } from 'lucide-react';
import { toast } from 'react-toastify';
import { assignTeacherToCourse, getAvailableTeachers, formatSemesterLabel } from '../api/adminAcademicApi';

const SPECIALIZED_ROLES = [
    {
        key: 'author',
        label: 'Người tạo ngân hàng câu hỏi',
        icon: FileEdit,
        color: '#1d4ed8',
        bg: '#eff6ff',
        border: '#bfdbfe',
        description: 'Xem đề cương CLO & Rubric để biên soạn câu hỏi vào từng Kho Ngân hàng CLO, nạp Excel / AI và gửi phản biện.',
    },
    {
        key: 'reviewer',
        label: 'Người phản biện ngân hàng',
        icon: ClipboardCheck,
        color: '#b45309',
        bg: '#fffbeb',
        border: '#fde68a',
        description: 'Thẩm định chất lượng câu hỏi theo từng CLO & Rubric: thực hiện Duyệt, Từ chối hoặc Gợi ý chỉnh sửa.',
    },
    {
        key: 'instructor',
        label: 'Giảng viên phụ trách giảng dạy',
        icon: GraduationCap,
        color: '#047857',
        bg: '#ecfdf5',
        border: '#a7f3d0',
        description: 'Giảng dạy lớp học phần, theo dõi danh sách sinh viên, xem bảng điểm ca thi và báo cáo mức đạt CLO / Rubric.',
    },
];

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
        selectedRoles: ['author'],
    });

    useEffect(() => {
        if (isOpen) {
            setFormData({
                course_id: defaultCourseId ? String(defaultCourseId) : (courses[0]?.id ? String(courses[0].id) : ''),
                semester_id: defaultSemesterId ? String(defaultSemesterId) : (semesters[0]?.id ? String(semesters[0].id) : ''),
                teacher_id: '',
                selectedRoles: ['author'],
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

    const existingTeacherRoles = existingAssignments
        .filter(
            (a) =>
                String(a.course_id) === String(formData.course_id)
                && String(a.semester_id) === String(formData.semester_id)
                && String(a.teacher_id) === String(formData.teacher_id)
        )
        .map((a) => a.role);

    const toggleRole = (roleKey) => {
        setFormData((prev) => {
            const exists = prev.selectedRoles.includes(roleKey);
            if (exists && prev.selectedRoles.length === 1) {
                return prev;
            }
            const nextRoles = exists
                ? prev.selectedRoles.filter((r) => r !== roleKey)
                : [...prev.selectedRoles, roleKey];
            return { ...prev, selectedRoles: nextRoles };
        });
    };

    const allSelectedAlreadyExist =
        formData.selectedRoles.length > 0
        && formData.selectedRoles.every((r) => existingTeacherRoles.includes(r));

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
        if (!formData.selectedRoles.length) {
            toast.error('Vui lòng chọn ít nhất một vai trò chuyên môn.');
            return;
        }
        if (allSelectedAlreadyExist) {
            toast.error('Giảng viên này đã được phân công các nhiệm vụ đã chọn trong học kỳ này.');
            return;
        }

        setSubmitting(true);
        try {
            await assignTeacherToCourse(Number(formData.course_id), {
                teacher_id: Number(formData.teacher_id),
                semester_id: Number(formData.semester_id),
                role: formData.selectedRoles[0],
                roles: formData.selectedRoles,
            });
            toast.success('Đã phân công nhiệm vụ chuyên môn cho giảng viên thành công!');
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
            <form className="admin-modal" style={{ maxWidth: 580 }} onSubmit={handleSubmit}>
                <div className="admin-modal__head">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <UserCheck size={18} style={{ color: '#2563eb' }} />
                        <h3>Phân công Nhiệm vụ Chuyên môn Học phần</h3>
                    </div>
                    <button type="button" className="admin-icon-btn" onClick={onClose} aria-label="Đóng">
                        <X size={17} />
                    </button>
                </div>

                <div className="admin-modal__body">
                    <div className="admin-form-grid">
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
                                        [{c.code}] {c.name} ({c.credits || 3} TC)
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
                                        {t.name} ({t.email}) {t.department ? `- ${t.department}` : ''}
                                    </option>
                                ))}
                            </select>
                        )}
                    </div>

                    <div className="admin-field">
                        <label>Chọn nhiệm vụ chuyên môn giao cho giảng viên <span style={{ color: '#ef4444' }}>*</span></label>
                        <div style={{ display: 'grid', gap: 8, marginTop: 4 }}>
                            {SPECIALIZED_ROLES.map((roleOpt) => {
                                const RoleIcon = roleOpt.icon;
                                const isChecked = formData.selectedRoles.includes(roleOpt.key);
                                const alreadyAssigned = existingTeacherRoles.includes(roleOpt.key);

                                return (
                                    <label
                                        key={roleOpt.key}
                                        style={{
                                            display: 'flex',
                                            alignItems: 'flex-start',
                                            gap: 10,
                                            padding: '10px 12px',
                                            borderRadius: 9,
                                            border: `1.5px solid ${isChecked ? roleOpt.color : '#e2e8f0'}`,
                                            background: isChecked ? roleOpt.bg : '#ffffff',
                                            cursor: 'pointer',
                                            transition: 'all 0.15s ease',
                                        }}
                                    >
                                        <input
                                            type="checkbox"
                                            checked={isChecked}
                                            onChange={() => toggleRole(roleOpt.key)}
                                            style={{ marginTop: 3 }}
                                        />
                                        <div style={{ flex: 1, minWidth: 0 }}>
                                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                                                <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, color: roleOpt.color }}>
                                                    <RoleIcon size={14} />
                                                    <span>{roleOpt.label}</span>
                                                </strong>
                                                {alreadyAssigned && (
                                                    <span style={{ fontSize: 11, fontWeight: 700, color: '#059669', background: '#dcfce7', padding: '1px 7px', borderRadius: 999 }}>
                                                        Đã phân công
                                                    </span>
                                                )}
                                            </div>
                                            <p style={{ margin: '3px 0 0', fontSize: 12, color: '#475569', lineHeight: 1.4 }}>
                                                {roleOpt.description}
                                            </p>
                                        </div>
                                    </label>
                                );
                            })}
                        </div>

                        {formData.selectedRoles.includes('author') && formData.selectedRoles.includes('reviewer') && (
                            <div
                                style={{
                                    marginTop: 8,
                                    padding: '8px 10px',
                                    borderRadius: 7,
                                    fontSize: 12,
                                    background: '#fffbeb',
                                    border: '1px solid #fde68a',
                                    color: '#92400e',
                                }}
                            >
                                ℹ️ <strong>Quy tắc khảo thí độc lập:</strong> Dù giảng viên có cả quyền biên soạn và phản biện, hệ thống vẫn tự động chặn không cho tự duyệt câu hỏi do chính mình tạo.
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
                        disabled={submitting || loadingTeachers || teachers.length === 0 || allSelectedAlreadyExist}
                    >
                        {submitting ? 'Đang lưu...' : 'Xác nhận phân công'}
                    </button>
                </div>
            </form>
        </div>
    );
}
