import { useState, useEffect } from 'react';
import { X, Layers } from 'lucide-react';
import { toast } from 'react-toastify';
import {
    createAdminClass,
    updateAdminClass,
    getAvailableTeachers,
    formatSemesterLabel,
} from '../api/adminAcademicApi';

export default function AdminClassModal({
    isOpen,
    onClose,
    editingClass = null,
    courses = [],
    semesters = [],
    defaultCourseId = null,
    defaultSemesterId = null,
    onSuccess,
}) {
    const isEditing = Boolean(editingClass);
    const [teachers, setTeachers] = useState([]);
    const [loadingTeachers, setLoadingTeachers] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    const [formData, setFormData] = useState({
        class_code: '',
        class_name: '',
        course_id: '',
        semester_id: '',
        teacher_id: '',
        room: '',
        schedule_desc: '',
        status: 'active',
    });

    // Fetch teachers list
    useEffect(() => {
        if (isOpen) {
            setLoadingTeachers(true);
            getAvailableTeachers()
                .then((res) => {
                    const list = res.teachers || res || [];
                    setTeachers(list);
                    if (!editingClass && list.length > 0 && !formData.teacher_id) {
                        setFormData((prev) => ({ ...prev, teacher_id: String(list[0].id) }));
                    }
                })
                .catch((err) => {
                    console.error('Failed to load teachers:', err);
                })
                .finally(() => {
                    setLoadingTeachers(false);
                });
        }
    }, [isOpen, editingClass]);

    // Populate form data
    useEffect(() => {
        if (editingClass) {
            setFormData({
                class_code: editingClass.class_code || '',
                class_name: editingClass.class_name || '',
                course_id: editingClass.course_id ? String(editingClass.course_id) : '',
                semester_id: editingClass.semester_id ? String(editingClass.semester_id) : '',
                teacher_id: editingClass.teacher_id ? String(editingClass.teacher_id) : '',
                room: editingClass.room || '',
                schedule_desc: editingClass.schedule_desc || '',
                status: editingClass.status || 'active',
            });
        } else {
            const semId = defaultSemesterId || (semesters[0]?.id ? String(semesters[0].id) : '');
            const cId = defaultCourseId || (courses[0]?.id ? String(courses[0].id) : '');
            setFormData({
                class_code: '',
                class_name: '',
                course_id: cId,
                semester_id: semId,
                teacher_id: teachers[0]?.id ? String(teachers[0].id) : '',
                room: '',
                schedule_desc: '',
                status: 'active',
            });
        }
    }, [editingClass, isOpen, defaultCourseId, defaultSemesterId, courses, semesters, teachers]);

    if (!isOpen) return null;

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData((prev) => ({ ...prev, [name]: value }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        const classCode = formData.class_code.trim();
        const className = formData.class_name.trim();

        if (!classCode) {
            toast.error('Vui lòng nhập Mã lớp học phần (VD: DBS201.01).');
            return;
        }
        if (!className) {
            toast.error('Vui lòng nhập Tên lớp học phần.');
            return;
        }
        if (!formData.course_id) {
            toast.error('Vui lòng chọn Học phần.');
            return;
        }
        if (!formData.semester_id) {
            toast.error('Vui lòng chọn Học kỳ.');
            return;
        }
        if (!formData.teacher_id) {
            toast.error('Vui lòng chọn Giảng viên phụ trách lớp học phần.');
            return;
        }

        setSubmitting(true);
        try {
            if (isEditing) {
                await updateAdminClass(editingClass.id, {
                    class_code: classCode,
                    class_name: className,
                    room: formData.room.trim() || null,
                    schedule_desc: formData.schedule_desc.trim() || null,
                    status: formData.status,
                    teacher_id: Number(formData.teacher_id),
                });
                toast.success(`Cập nhật lớp học phần ${classCode} thành công!`);
            } else {
                await createAdminClass({
                    class_code: classCode,
                    class_name: className,
                    course_id: Number(formData.course_id),
                    semester_id: Number(formData.semester_id),
                    teacher_id: Number(formData.teacher_id),
                    room: formData.room.trim() || null,
                    schedule_desc: formData.schedule_desc.trim() || null,
                });
                toast.success(`Tạo lớp học phần ${classCode} và phân công giảng viên thành công!`);
            }
            onSuccess();
            onClose();
        } catch (err) {
            toast.error(err.message || 'Lưu lớp học phần thất bại.');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="admin-modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
            <form className="admin-modal admin-modal--wide" onSubmit={handleSubmit}>
                <div className="admin-modal__head">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <Layers size={18} style={{ color: '#2563eb' }} />
                        <h3>{isEditing ? 'Chỉnh sửa lớp học phần' : 'Tạo lớp học phần mới & Phân công giảng viên'}</h3>
                    </div>
                    <button type="button" className="admin-icon-btn" onClick={onClose} aria-label="Đóng">
                        <X size={17} />
                    </button>
                </div>

                <div className="admin-modal__body">
                    <div className="admin-form-grid">
                        <div className="admin-field">
                            <label htmlFor="modal_semester_id">
                                Học kỳ & Năm học <span style={{ color: '#ef4444' }}>*</span>
                            </label>
                            <select
                                id="modal_semester_id"
                                className="admin-select"
                                name="semester_id"
                                value={formData.semester_id}
                                onChange={handleChange}
                                disabled={isEditing}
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
                            <label htmlFor="modal_course_id">
                                Học phần đào tạo <span style={{ color: '#ef4444' }}>*</span>
                            </label>
                            <select
                                id="modal_course_id"
                                className="admin-select"
                                name="course_id"
                                value={formData.course_id}
                                onChange={handleChange}
                                disabled={isEditing}
                                required
                            >
                                <option value="">-- Chọn học phần --</option>
                                {courses.map((c) => (
                                    <option key={c.id} value={c.id}>
                                        [{c.code}] {c.name} ({c.credits} tín chỉ)
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div className="admin-form-grid">
                        <div className="admin-field">
                            <label htmlFor="modal_class_code">
                                Mã lớp học phần <span style={{ color: '#ef4444' }}>*</span>
                            </label>
                            <input
                                id="modal_class_code"
                                className="admin-input"
                                type="text"
                                name="class_code"
                                value={formData.class_code}
                                onChange={handleChange}
                                placeholder="VD: DBS201.01, SE1801"
                                required
                            />
                        </div>
                        <div className="admin-field">
                            <label htmlFor="modal_class_name">
                                Tên lớp học phần <span style={{ color: '#ef4444' }}>*</span>
                            </label>
                            <input
                                id="modal_class_name"
                                className="admin-input"
                                type="text"
                                name="class_name"
                                value={formData.class_name}
                                onChange={handleChange}
                                placeholder="VD: Hệ cơ sở dữ liệu - Nhóm 01"
                                required
                            />
                        </div>
                    </div>

                    <div className="admin-field admin-field--full" style={{ background: '#f8fafc', padding: '14px', borderRadius: '8px', border: '1px solid #dbeafe' }}>
                        <label htmlFor="modal_teacher_id" style={{ color: '#1e40af', fontWeight: 800 }}>
                            Giảng viên phụ trách lớp học phần <span style={{ color: '#ef4444' }}>*</span>
                        </label>
                        <select
                            id="modal_teacher_id"
                            className="admin-select"
                            name="teacher_id"
                            value={formData.teacher_id}
                            onChange={handleChange}
                            required
                            style={{ background: '#ffffff', borderColor: '#93c5fd', marginTop: '4px' }}
                        >
                            <option value="">-- Chọn giảng viên phụ trách giảng dạy --</option>
                            {teachers.map((t) => (
                                <option key={t.id} value={t.id}>
                                    {t.name} ({t.email}){t.school ? ` - ${t.school}` : ''}
                                </option>
                            ))}
                        </select>
                        <small style={{ display: 'block', marginTop: '5px', color: '#64748b', fontSize: '11.5px' }}>
                            Giảng viên được phân công sẽ hiển thị lớp học phần này trên giao diện Giảng viên, được quyền nạp danh sách sinh viên từ Excel và tạo đề thi.
                        </small>
                    </div>

                    <div className="admin-form-grid" style={{ gridTemplateColumns: '1fr 1.4fr 1fr' }}>
                        <div className="admin-field">
                            <label htmlFor="modal_room">Phòng học</label>
                            <input
                                id="modal_room"
                                className="admin-input"
                                type="text"
                                name="room"
                                value={formData.room}
                                onChange={handleChange}
                                placeholder="VD: A2-301, LAB-02"
                            />
                        </div>
                        <div className="admin-field">
                            <label htmlFor="modal_schedule_desc">Lịch học / Ca học</label>
                            <input
                                id="modal_schedule_desc"
                                className="admin-input"
                                type="text"
                                name="schedule_desc"
                                value={formData.schedule_desc}
                                onChange={handleChange}
                                placeholder="VD: Thứ 2 (tiết 1-3)"
                            />
                        </div>
                        <div className="admin-field">
                            <label htmlFor="modal_status">Trạng thái lớp</label>
                            <select
                                id="modal_status"
                                className="admin-select"
                                name="status"
                                value={formData.status}
                                onChange={handleChange}
                            >
                                <option value="active">Đang mở (active)</option>
                                <option value="completed">Đã kết thúc</option>
                            </select>
                        </div>
                    </div>
                </div>

                <div className="admin-modal__footer">
                    <button
                        type="button"
                        className="admin-btn admin-btn--secondary"
                        onClick={onClose}
                        disabled={submitting}
                    >
                        Hủy bỏ
                    </button>
                    <button
                        type="submit"
                        className="admin-btn admin-btn--primary"
                        disabled={submitting}
                    >
                        {submitting ? 'Đang lưu...' : (isEditing ? 'Lưu thay đổi' : 'Tạo lớp học phần')}
                    </button>
                </div>
            </form>
        </div>
    );
}
