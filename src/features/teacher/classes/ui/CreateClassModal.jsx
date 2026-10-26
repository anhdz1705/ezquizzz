import { useState, useEffect } from 'react';
import { X, Layers } from 'lucide-react';
import { toast } from 'react-toastify';
import { createClass, updateClass, formatSemesterLabel } from '../api/classesApi';

export default function CreateClassModal({
    isOpen,
    onClose,
    onSuccess,
    editingClass = null,
    semesters = [],
    courses = [],
    activeSemesterId = null,
}) {
    const isEditing = Boolean(editingClass);
    const [loading, setLoading] = useState(false);
    const [formData, setFormData] = useState({
        course_id: '',
        semester_id: '',
        class_code: '',
        class_name: '',
        room: '',
        schedule_desc: '',
        status: 'active',
    });

    useEffect(() => {
        if (editingClass) {
            setFormData({
                course_id: editingClass.course_id || '',
                semester_id: editingClass.semester_id || '',
                class_code: editingClass.class_code || '',
                class_name: editingClass.class_name || '',
                room: editingClass.room || '',
                schedule_desc: editingClass.schedule_desc || '',
                status: editingClass.status || 'active',
            });
        } else {
            setFormData({
                course_id: courses[0]?.id ? String(courses[0].id) : '',
                semester_id: activeSemesterId ? String(activeSemesterId) : (semesters[0]?.id ? String(semesters[0].id) : ''),
                class_code: '',
                class_name: '',
                room: '',
                schedule_desc: '',
                status: 'active',
            });
        }
    }, [editingClass, courses, semesters, activeSemesterId, isOpen]);

    if (!isOpen) return null;

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!formData.class_code.trim()) {
            toast.error('Vui lòng nhập Mã lớp học phần.');
            return;
        }
        if (!formData.class_name.trim()) {
            toast.error('Vui lòng nhập Tên lớp học phần.');
            return;
        }
        if (!isEditing && !formData.course_id) {
            toast.error('Vui lòng chọn Học phần trực thuộc.');
            return;
        }
        if (!isEditing && !formData.semester_id) {
            toast.error('Vui lòng chọn Học kỳ áp dụng.');
            return;
        }

        setLoading(true);
        try {
            if (isEditing) {
                await updateClass(editingClass.id, {
                    class_code: formData.class_code.trim(),
                    class_name: formData.class_name.trim(),
                    room: formData.room.trim(),
                    schedule_desc: formData.schedule_desc.trim(),
                    status: formData.status,
                });
                toast.success('Cập nhật lớp học phần thành công!');
            } else {
                await createClass({
                    course_id: Number(formData.course_id),
                    semester_id: Number(formData.semester_id),
                    class_code: formData.class_code.trim(),
                    class_name: formData.class_name.trim(),
                    room: formData.room.trim(),
                    schedule_desc: formData.schedule_desc.trim(),
                });
                toast.success('Tạo lớp học phần mới thành công!');
            }
            onSuccess();
            onClose();
        } catch (err) {
            toast.error(err.message || 'Thao tác không thành công.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="qform-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
            <div className="class-modal" role="dialog" aria-modal="true">
                <div className="class-modal-head">
                    <div className="class-modal-head__info">
                        <div className="class-modal-head__icon">
                            <Layers size={17} />
                        </div>
                        <div>
                            <h3>{isEditing ? 'Chỉnh sửa lớp học phần' : 'Tạo lớp học phần mới'}</h3>
                            <p>Thiết lập thông tin học phần, học kỳ và thời khóa biểu giảng dạy.</p>
                        </div>
                    </div>
                    <button type="button" className="class-modal-close-btn" onClick={onClose} aria-label="Đóng">
                        <X size={17} />
                    </button>
                </div>

                <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
                    <div className="class-modal-body">
                        {!isEditing && (
                            <div className="class-form-grid-2">
                                <div className="class-field">
                                    <label>Học phần trực thuộc *</label>
                                    <select
                                        className="class-select"
                                        value={formData.course_id}
                                        onChange={(e) => setFormData({ ...formData, course_id: e.target.value })}
                                        required
                                    >
                                        <option value="">-- Chọn học phần --</option>
                                        {courses.map((c) => (
                                            <option key={c.id} value={c.id}>
                                                [{c.code}] {c.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="class-field">
                                    <label>Học kỳ / Năm học *</label>
                                    <select
                                        className="class-select"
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
                        )}

                        <div className="class-form-grid-2">
                            <div className="class-field">
                                <label>Mã lớp học phần *</label>
                                <input
                                    className="class-input"
                                    type="text"
                                    placeholder="VD: CS101.01 hoặc 241_IT01"
                                    value={formData.class_code}
                                    onChange={(e) => setFormData({ ...formData, class_code: e.target.value.toUpperCase() })}
                                    required
                                />
                            </div>

                            <div className="class-field">
                                <label>Tên lớp học phần *</label>
                                <input
                                    className="class-input"
                                    type="text"
                                    placeholder="VD: Lập trình C++ - Nhóm 01"
                                    value={formData.class_name}
                                    onChange={(e) => setFormData({ ...formData, class_name: e.target.value })}
                                    required
                                />
                            </div>
                        </div>

                        <div className="class-form-grid-2">
                            <div className="class-field">
                                <label>Phòng học</label>
                                <input
                                    className="class-input"
                                    type="text"
                                    placeholder="VD: A2-302 hoặc Lab-01"
                                    value={formData.room}
                                    onChange={(e) => setFormData({ ...formData, room: e.target.value })}
                                />
                            </div>

                            <div className="class-field">
                                <label>Lịch học / Thời khóa biểu</label>
                                <input
                                    className="class-input"
                                    type="text"
                                    placeholder="VD: Thứ 2 (Tiết 1-3)"
                                    value={formData.schedule_desc}
                                    onChange={(e) => setFormData({ ...formData, schedule_desc: e.target.value })}
                                />
                            </div>
                        </div>

                        {isEditing && (
                            <div className="class-field">
                                <label>Trạng thái lớp</label>
                                <select
                                    className="class-select"
                                    value={formData.status}
                                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                                >
                                    <option value="active">Đang mở / Đang giảng dạy</option>
                                    <option value="completed">Đã kết thúc học phần</option>
                                    <option value="archived">Lưu trữ / Đóng lớp</option>
                                </select>
                            </div>
                        )}
                    </div>

                    <div className="class-modal-footer">
                        <button type="button" className="class-btn class-btn--cancel" onClick={onClose} disabled={loading}>
                            Hủy bỏ
                        </button>
                        <button type="submit" className="class-btn class-btn--primary" disabled={loading}>
                            {loading ? 'Đang lưu...' : (
                                <>
                                    <Layers size={15} />
                                    <span>{isEditing ? 'Lưu thay đổi' : 'Tạo lớp học phần'}</span>
                                </>
                            )}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
