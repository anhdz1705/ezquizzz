import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { Loader2, X } from 'lucide-react';
import * as api from '@/features/teacher/api';

export default function CourseFormModal({ course, onClose, onSaved }) {
    const isEdit = Boolean(course?.id);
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
        aggregation_method: 'effective_weight',
        attempt_policy: 'latest',
        status: 'active',
    });

    useEffect(() => {
        if (course) {
            setFormData({
                code: course.code || '',
                name: course.name || '',
                name_en: course.name_en || '',
                credits: course.credits || 3,
                academic_term: course.academic_term || '',
                description: course.description || '',
                student_threshold: course.student_threshold !== undefined ? Number(course.student_threshold) : 50,
                class_target: course.class_target !== undefined ? Number(course.class_target) : 70,
                aggregation_method: course.aggregation_method || 'effective_weight',
                attempt_policy: course.attempt_policy || 'latest',
                status: course.status || 'active',
            });
        }
    }, [course]);

    const handleChange = (e) => {
        const { name, value, type } = e.target;
        setFormData((prev) => ({
            ...prev,
            [name]: type === 'number' ? (value === '' ? '' : Number(value)) : value,
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!formData.code.trim()) {
            toast.error('Vui lòng nhập mã học phần (VD: DBS201).');
            return;
        }
        if (!formData.name.trim()) {
            toast.error('Vui lòng nhập tên học phần.');
            return;
        }

        setSubmitting(true);
        try {
            const payload = {
                ...formData,
                code: formData.code.trim().toUpperCase(),
                name: formData.name.trim(),
                name_en: formData.name_en?.trim() || null,
                academic_term: formData.academic_term?.trim() || null,
                description: formData.description?.trim() || null,
                credits: Number(formData.credits) || 3,
                student_threshold: Number(formData.student_threshold) || 50,
                class_target: Number(formData.class_target) || 70,
            };

            let saved;
            if (isEdit) {
                const res = await api.updateCourse(course.id, payload);
                saved = res.course;
                toast.success('Cập nhật học phần thành công!');
            } else {
                const res = await api.createCourse(payload);
                saved = res.course;
                toast.success('Tạo học phần mới thành công!');
            }
            onSaved(saved);
        } catch (err) {
            toast.error(err.message || 'Lỗi khi lưu học phần.');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="clo-modal-backdrop" onClick={onClose}>
            <div className="clo-modal" onClick={(e) => e.stopPropagation()}>
                <div className="clo-modal__header">
                    <h3>{isEdit ? 'Chỉnh sửa học phần' : 'Thêm học phần mới'}</h3>
                    <button type="button" className="portal-btn-icon" onClick={onClose} aria-label="Đóng">
                        <X size={20} />
                    </button>
                </div>

                <form onSubmit={handleSubmit}>
                    <div className="clo-modal__body">
                        <div className="clo-form-row">
                            <div className="clo-form-group">
                                <label>Mã học phần *</label>
                                <input
                                    type="text"
                                    name="code"
                                    placeholder="VD: DBS201, PRJ301"
                                    value={formData.code}
                                    onChange={handleChange}
                                    required
                                    autoFocus
                                />
                            </div>
                            <div className="clo-form-group">
                                <label>Số tín chỉ *</label>
                                <input
                                    type="number"
                                    name="credits"
                                    min="1"
                                    max="20"
                                    value={formData.credits}
                                    onChange={handleChange}
                                    required
                                />
                            </div>
                        </div>

                        <div className="clo-form-group">
                            <label>Tên học phần (Tiếng Việt) *</label>
                            <input
                                type="text"
                                name="name"
                                placeholder="VD: Hệ cơ sở dữ liệu"
                                value={formData.name}
                                onChange={handleChange}
                                required
                            />
                        </div>

                        <div className="clo-form-row">
                            <div className="clo-form-group">
                                <label>Tên học phần (Tiếng Anh)</label>
                                <input
                                    type="text"
                                    name="name_en"
                                    placeholder="VD: Database Systems"
                                    value={formData.name_en}
                                    onChange={handleChange}
                                />
                            </div>
                            <div className="clo-form-group">
                                <label>Học kỳ áp dụng</label>
                                <input
                                    type="text"
                                    name="academic_term"
                                    placeholder="VD: 2026-2027_HK1"
                                    value={formData.academic_term}
                                    onChange={handleChange}
                                />
                            </div>
                        </div>

                        <div className="clo-form-row">
                            <div className="clo-form-group">
                                <label>Ngưỡng đạt SV θ (%)</label>
                                <input
                                    type="number"
                                    name="student_threshold"
                                    min="0"
                                    max="100"
                                    value={formData.student_threshold}
                                    onChange={handleChange}
                                />
                                <small style={{ color: '#64748b' }}>Điểm % tối thiểu để SV được xem là đạt CLO (Mặc định 50%)</small>
                            </div>
                            <div className="clo-form-group">
                                <label>Mục tiêu lớp τ (%)</label>
                                <input
                                    type="number"
                                    name="class_target"
                                    min="0"
                                    max="100"
                                    value={formData.class_target}
                                    onChange={handleChange}
                                />
                                <small style={{ color: '#64748b' }}>Tỷ lệ % SV lớp cần đạt chuẩn (Mặc định 70%)</small>
                            </div>
                        </div>

                        <div className="clo-form-row">
                            <div className="clo-form-group">
                                <label>Chính sách lấy điểm bài thi</label>
                                <select
                                    name="attempt_policy"
                                    value={formData.attempt_policy}
                                    onChange={handleChange}
                                >
                                    <option value="latest">Lần làm mới nhất (Khuyên dùng)</option>
                                    <option value="best">Lần làm điểm cao nhất</option>
                                </select>
                            </div>
                            <div className="clo-form-group">
                                <label>Trạng thái</label>
                                <select
                                    name="status"
                                    value={formData.status}
                                    onChange={handleChange}
                                >
                                    <option value="active">Đang hoạt động</option>
                                    <option value="archived">Lưu trữ (Đóng)</option>
                                </select>
                            </div>
                        </div>

                        <div className="clo-form-group">
                            <label>Mô tả tóm tắt học phần</label>
                            <textarea
                                name="description"
                                rows="3"
                                placeholder="Mô tả mục tiêu, đối tượng học phần..."
                                value={formData.description}
                                onChange={handleChange}
                            />
                        </div>
                    </div>

                    <div className="clo-modal__footer">
                        <button type="button" className="btn-secondary" onClick={onClose} disabled={submitting}>
                            Hủy
                        </button>
                        <button type="submit" className="btn-primary" disabled={submitting}>
                            {submitting && <Loader2 size={16} className="teacher-spin" style={{ marginRight: '6px' }} />}
                            {isEdit ? 'Lưu thay đổi' : 'Tạo học phần'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
