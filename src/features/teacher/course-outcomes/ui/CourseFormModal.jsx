import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { BookOpen, Check, Loader2, Sliders, X } from 'lucide-react';
import * as api from '@/features/teacher/api';
import { getActiveSemesters } from '@/features/teacher/classes/api/classesApi';

export default function CourseFormModal({ course, onClose, onSaved }) {
    const isEdit = Boolean(course?.id);
    const [submitting, setSubmitting] = useState(false);
    const [semesters, setSemesters] = useState([]);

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
        getActiveSemesters()
            .then((res) => {
                const list = res.semesters || res || [];
                setSemesters(list);
                if (!course && list.length > 0) {
                    const active = list.find((s) => s.is_active) || list[0];
                    setFormData((prev) => ({
                        ...prev,
                        academic_term: prev.academic_term || active?.code || '',
                    }));
                }
            })
            .catch(() => {});
    }, [course]);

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
        <div className="qform-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
            <div
                className="qform-modal clo-modal-dialog"
                role="dialog"
                aria-modal="true"
                aria-labelledby="course-modal-title"
            >
                <div className="qform-modal__head clo-modal-head">
                    <div className="clo-modal-head__info">
                        <div className="clo-modal-head__icon">
                            <BookOpen size={18} />
                        </div>
                        <div>
                            <h2 id="course-modal-title">
                                {isEdit ? 'Chỉnh sửa học phần' : 'Thêm học phần mới'}
                            </h2>
                            <p>Thiết lập thông tin chung và tham số ngưỡng đánh giá chuẩn đầu ra (CLO).</p>
                        </div>
                    </div>
                    <button type="button" onClick={onClose} aria-label="Đóng">
                        <X size={19} />
                    </button>
                </div>

                <form className="clo-form-wrapper" onSubmit={handleSubmit}>
                    <div className="qform-modal__body clo-modal__body">
                        {/* Section 1: Thông tin học phần */}
                        <div className="clo-form-section">
                            <div className="clo-form-grid-3">
                                <div className="qform-field clo-field">
                                    <label htmlFor="course-code">Mã học phần *</label>
                                    <input
                                        id="course-code"
                                        type="text"
                                        name="code"
                                        placeholder="VD: DBS201, PRJ301"
                                        value={formData.code}
                                        onChange={handleChange}
                                        required
                                        autoFocus
                                        className="clo-input-text uppercase"
                                    />
                                </div>
                                <div className="qform-field clo-field">
                                    <label htmlFor="course-credits">Số tín chỉ *</label>
                                    <input
                                        id="course-credits"
                                        type="number"
                                        name="credits"
                                        min="1"
                                        max="20"
                                        value={formData.credits}
                                        onChange={handleChange}
                                        required
                                        className="clo-input-text"
                                    />
                                </div>
                                <div className="qform-field clo-field">
                                    <label htmlFor="course-term">Học kỳ áp dụng</label>
                                    <select
                                        id="course-term"
                                        name="academic_term"
                                        value={formData.academic_term}
                                        onChange={handleChange}
                                        className="clo-input-text"
                                    >
                                        <option value="">-- Chọn học kỳ áp dụng --</option>
                                        {semesters.map((s) => (
                                            <option key={s.id} value={s.code}>
                                                {s.name} ({s.code})
                                            </option>
                                        ))}
                                        {formData.academic_term && !semesters.some((s) => s.code === formData.academic_term) && (
                                            <option value={formData.academic_term}>{formData.academic_term}</option>
                                        )}
                                    </select>
                                </div>
                            </div>

                            <div className="clo-form-grid-2" style={{ marginTop: '8px' }}>
                                <div className="qform-field clo-field">
                                    <label htmlFor="course-name">Tên học phần (Tiếng Việt) *</label>
                                    <input
                                        id="course-name"
                                        type="text"
                                        name="name"
                                        placeholder="VD: Hệ cơ sở dữ liệu"
                                        value={formData.name}
                                        onChange={handleChange}
                                        required
                                        className="clo-input-text"
                                    />
                                </div>
                                <div className="qform-field clo-field">
                                    <label htmlFor="course-name-en">Tên tiếng Anh (tuỳ chọn)</label>
                                    <input
                                        id="course-name-en"
                                        type="text"
                                        name="name_en"
                                        placeholder="VD: Database Systems"
                                        value={formData.name_en}
                                        onChange={handleChange}
                                        className="clo-input-text"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Section 2: Ngưỡng CLO & Chính sách */}
                        <div className="clo-form-section clo-form-section--accent">
                            <div className="clo-form-section__header">
                                <span className="clo-form-section__title">
                                    <Sliders size={14} style={{ display: 'inline', marginRight: '5px' }} />
                                    Tham số chuẩn đầu ra & Đánh giá
                                </span>
                            </div>

                            <div className="clo-form-grid-4">
                                <div className="qform-field clo-field">
                                    <label htmlFor="course-theta">Ngưỡng SV θ (%)</label>
                                    <div className="clo-input-suffix-wrapper">
                                        <input
                                            id="course-theta"
                                            type="number"
                                            name="student_threshold"
                                            min="0"
                                            max="100"
                                            value={formData.student_threshold}
                                            onChange={handleChange}
                                            className="clo-input-text"
                                        />
                                        <span className="clo-input-suffix">%</span>
                                    </div>
                                    <small className="clo-micro-help">Đạt CLO (Mặc định 50%)</small>
                                </div>

                                <div className="qform-field clo-field">
                                    <label htmlFor="course-tau">Mục tiêu lớp τ (%)</label>
                                    <div className="clo-input-suffix-wrapper">
                                        <input
                                            id="course-tau"
                                            type="number"
                                            name="class_target"
                                            min="0"
                                            max="100"
                                            value={formData.class_target}
                                            onChange={handleChange}
                                            className="clo-input-text"
                                        />
                                        <span className="clo-input-suffix">%</span>
                                    </div>
                                    <small className="clo-micro-help">Cả lớp đạt (Mặc định 70%)</small>
                                </div>

                                <div className="qform-field clo-field">
                                    <label htmlFor="course-policy">Chính sách điểm</label>
                                    <select
                                        id="course-policy"
                                        name="attempt_policy"
                                        value={formData.attempt_policy}
                                        onChange={handleChange}
                                        className="clo-select"
                                    >
                                        <option value="latest">Lần làm mới nhất</option>
                                        <option value="best">Lần làm cao nhất</option>
                                    </select>
                                    <small className="clo-micro-help">Điểm thi SV lấy theo</small>
                                </div>

                                <div className="qform-field clo-field">
                                    <label htmlFor="course-status">Trạng thái</label>
                                    <select
                                        id="course-status"
                                        name="status"
                                        value={formData.status}
                                        onChange={handleChange}
                                        className="clo-select"
                                    >
                                        <option value="active">Đang hoạt động</option>
                                        <option value="archived">Lưu trữ (Đóng)</option>
                                    </select>
                                    <small className="clo-micro-help">Tình trạng áp dụng</small>
                                </div>
                            </div>
                        </div>

                        {/* Section 3: Mô tả học phần */}
                        <div className="clo-form-section">
                            <div className="qform-field clo-field" style={{ marginBottom: 0 }}>
                                <label htmlFor="course-desc">Mô tả tóm tắt học phần</label>
                                <textarea
                                    id="course-desc"
                                    name="description"
                                    rows={2}
                                    placeholder="Mô tả mục tiêu, đối tượng học phần..."
                                    value={formData.description}
                                    onChange={handleChange}
                                    className="clo-textarea"
                                    maxLength={1000}
                                />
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
                            disabled={submitting || !formData.code.trim() || !formData.name.trim()}
                        >
                            {submitting ? (
                                <>
                                    <Loader2 size={16} className="teacher-spin" />
                                    <span>Đang lưu...</span>
                                </>
                            ) : (
                                <>
                                    <Check size={16} />
                                    <span>{isEdit ? 'Lưu thay đổi' : 'Tạo học phần'}</span>
                                </>
                            )}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
