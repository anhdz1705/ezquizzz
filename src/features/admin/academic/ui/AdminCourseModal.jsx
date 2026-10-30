import { useState, useEffect } from 'react';
import { X, BookOpen } from 'lucide-react';
import { toast } from 'react-toastify';
import {
    createAdminCourse,
    updateAdminCourse,
    formatSemesterLabel,
} from '../api/adminAcademicApi';

export default function AdminCourseModal({
    isOpen,
    onClose,
    editingCourse = null,
    semesters = [],
    onSuccess,
}) {
    const isEditing = Boolean(editingCourse);
    const [submitting, setSubmitting] = useState(false);
    const [formData, setFormData] = useState({
        code: '',
        name: '',
        name_en: '',
        credits: 3,
        academic_term: '',
        description: '',
        student_threshold: 50,
        class_target: 70,
        status: 'active',
    });

    useEffect(() => {
        if (editingCourse) {
            const rawTerm = editingCourse.academic_term_name || editingCourse.academic_term || '';
            const matched = semesters.find(
                (s) => s.code === rawTerm || s.name === rawTerm || formatSemesterLabel(s) === rawTerm || s.id === editingCourse.semester_id
            );
            const resolvedTerm = matched ? formatSemesterLabel(matched) : rawTerm;

            setFormData({
                code: editingCourse.code || '',
                name: editingCourse.name || '',
                name_en: editingCourse.name_en || '',
                credits: editingCourse.credits || 3,
                academic_term: resolvedTerm,
                description: editingCourse.description || '',
                student_threshold: editingCourse.student_threshold !== undefined ? Number(editingCourse.student_threshold) : 50,
                class_target: editingCourse.class_target !== undefined ? Number(editingCourse.class_target) : 70,
                status: editingCourse.status || 'active',
            });
        } else {
            const activeSem = semesters.find((s) => s.is_active) || semesters[0];
            const defaultTerm = activeSem ? formatSemesterLabel(activeSem) : '';
            setFormData({
                code: '',
                name: '',
                name_en: '',
                credits: 3,
                academic_term: defaultTerm,
                description: '',
                student_threshold: 50,
                class_target: 70,
                status: 'active',
            });
        }
    }, [editingCourse, isOpen, semesters]);

    if (!isOpen) return null;

    const handleChange = (e) => {
        const { name, value, type } = e.target;
        setFormData((prev) => ({
            ...prev,
            [name]: type === 'number' ? (value === '' ? '' : Number(value)) : value,
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        const code = formData.code.trim().toUpperCase();
        const name = formData.name.trim();

        if (!code) {
            toast.error('Vui lòng nhập Mã học phần (VD: DBS201).');
            return;
        }
        if (!name) {
            toast.error('Vui lòng nhập Tên học phần.');
            return;
        }

        setSubmitting(true);
        try {
            const payload = {
                code,
                name,
                name_en: formData.name_en?.trim() || null,
                credits: Number(formData.credits) || 3,
                academic_term: formData.academic_term?.trim() || null,
                description: formData.description?.trim() || null,
                student_threshold: Number(formData.student_threshold) || 50,
                class_target: Number(formData.class_target) || 70,
                status: formData.status || 'active',
            };

            if (isEditing) {
                await updateAdminCourse(editingCourse.id, payload);
                toast.success(`Cập nhật học phần ${code} thành công!`);
            } else {
                await createAdminCourse(payload);
                toast.success(`Tạo học phần mới ${code} thành công!`);
            }
            onSuccess();
            onClose();
        } catch (err) {
            toast.error(err.message || 'Lưu học phần thất bại.');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="admin-modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
            <form className="admin-modal admin-modal--wide" onSubmit={handleSubmit}>
                <div className="admin-modal__head">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <BookOpen size={18} style={{ color: '#2563eb' }} />
                        <h3>{isEditing ? 'Chỉnh sửa học phần đào tạo' : 'Thêm học phần đào tạo mới'}</h3>
                    </div>
                    <button type="button" className="admin-icon-btn" onClick={onClose} aria-label="Đóng">
                        <X size={17} />
                    </button>
                </div>

                <div className="admin-modal__body">
                    <div className="admin-form-grid" style={{ gridTemplateColumns: '1.2fr 1fr 1.6fr' }}>
                        <div className="admin-field">
                            <label htmlFor="course_code">
                                Mã học phần <span style={{ color: '#ef4444' }}>*</span>
                            </label>
                            <input
                                id="course_code"
                                className="admin-input"
                                type="text"
                                name="code"
                                value={formData.code}
                                onChange={handleChange}
                                placeholder="VD: DBS201, PRJ301"
                                required
                            />
                        </div>
                        <div className="admin-field">
                            <label htmlFor="course_credits">
                                Số tín chỉ <span style={{ color: '#ef4444' }}>*</span>
                            </label>
                            <input
                                id="course_credits"
                                className="admin-input"
                                type="number"
                                name="credits"
                                min={1}
                                max={20}
                                value={formData.credits}
                                onChange={handleChange}
                                required
                            />
                        </div>
                        <div className="admin-field">
                            <label htmlFor="course_term">Học kỳ áp dụng</label>
                            <select
                                id="course_term"
                                className="admin-select"
                                name="academic_term"
                                value={formData.academic_term}
                                onChange={handleChange}
                            >
                                <option value="">-- Chọn hoặc nhập tự do --</option>
                                {semesters.map((s) => {
                                    const label = formatSemesterLabel(s);
                                    return (
                                        <option key={s.id} value={label}>
                                            {label}
                                        </option>
                                    );
                                })}
                                {formData.academic_term && !semesters.some((s) => formatSemesterLabel(s) === formData.academic_term || s.code === formData.academic_term) && (
                                    <option value={formData.academic_term}>{formData.academic_term}</option>
                                )}
                            </select>
                        </div>
                    </div>

                    <div className="admin-form-grid">
                        <div className="admin-field">
                            <label htmlFor="course_name">
                                Tên học phần (tiếng Việt) <span style={{ color: '#ef4444' }}>*</span>
                            </label>
                            <input
                                id="course_name"
                                className="admin-input"
                                type="text"
                                name="name"
                                value={formData.name}
                                onChange={handleChange}
                                placeholder="VD: Hệ cơ sở dữ liệu"
                                required
                            />
                        </div>
                        <div className="admin-field">
                            <label htmlFor="course_name_en">Tên tiếng Anh</label>
                            <input
                                id="course_name_en"
                                className="admin-input"
                                type="text"
                                name="name_en"
                                value={formData.name_en}
                                onChange={handleChange}
                                placeholder="VD: Database Systems"
                            />
                        </div>
                    </div>

                    <div className="admin-form-grid" style={{ gridTemplateColumns: '1fr 1fr 1fr' }}>
                        <div className="admin-field">
                            <label htmlFor="course_status">Trạng thái</label>
                            <select
                                id="course_status"
                                className="admin-select"
                                name="status"
                                value={formData.status}
                                onChange={handleChange}
                            >
                                <option value="active">Đang áp dụng</option>
                                <option value="archived">Đã khóa</option>
                            </select>
                        </div>
                        <div className="admin-field">
                            <label htmlFor="student_threshold">Ngưỡng đạt SV (%)</label>
                            <input
                                id="student_threshold"
                                className="admin-input"
                                type="number"
                                name="student_threshold"
                                min={0}
                                max={100}
                                value={formData.student_threshold}
                                onChange={handleChange}
                            />
                        </div>
                        <div className="admin-field">
                            <label htmlFor="class_target">Chỉ tiêu lớp (%)</label>
                            <input
                                id="class_target"
                                className="admin-input"
                                type="number"
                                name="class_target"
                                min={0}
                                max={100}
                                value={formData.class_target}
                                onChange={handleChange}
                            />
                        </div>
                    </div>

                    <div className="admin-field admin-field--full">
                        <label htmlFor="course_desc">Mô tả tóm tắt học phần</label>
                        <textarea
                            id="course_desc"
                            className="admin-textarea"
                            name="description"
                            rows={3}
                            value={formData.description}
                            onChange={handleChange}
                            placeholder="Mô tả mục tiêu, kiến thức và kỹ năng sinh viên tiếp thu sau khi hoàn thành học phần..."
                        />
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
                        {submitting ? 'Đang lưu...' : (isEditing ? 'Lưu thay đổi' : 'Tạo học phần')}
                    </button>
                </div>
            </form>
        </div>
    );
}
