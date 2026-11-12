import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { BookOpen, Check, Lock, Loader2, Sliders, X } from 'lucide-react';
import * as api from '@/features/teacher/api';

export default function CourseFormModal({ course, onClose, onSaved }) {
    const isEdit = Boolean(course?.id);
    // Nếu chỉnh sửa học phần do Admin tạo (is_owner === 0), khóa thông tin danh mục gốc (mã, tên gốc, số TC)
    const isCatalogLocked = isEdit && course?.is_owner !== undefined && Number(course.is_owner) === 0;
    const [submitting, setSubmitting] = useState(false);

    const [formData, setFormData] = useState({
        code: '',
        name: '',
        name_en: '',
        credits: 3,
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
                code: formData.code.trim().toUpperCase(),
                name: formData.name.trim(),
                name_en: formData.name_en?.trim() || null,
                description: formData.description?.trim() || null,
                credits: Number(formData.credits) || 3,
                student_threshold: Number(formData.student_threshold) || 50,
                class_target: Number(formData.class_target) || 70,
                aggregation_method: formData.aggregation_method,
                attempt_policy: formData.attempt_policy,
                status: formData.status,
            };

            let saved;
            if (isEdit) {
                const res = await api.updateCourse(course.id, payload);
                saved = res.course || res.data || res;
                toast.success('Cập nhật cấu hình học phần thành công!');
            } else {
                const res = await api.createCourse(payload);
                saved = res.course || res.data || res;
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
                                {isEdit ? 'Cấu hình học phần & Tham số OBE' : 'Thêm học phần mới'}
                            </h2>
                            <p>Thiết lập đề cương học phần và tham số ngưỡng đánh giá chuẩn đầu ra (CLO).</p>
                        </div>
                    </div>
                    <button type="button" onClick={onClose} aria-label="Đóng">
                        <X size={19} />
                    </button>
                </div>

                <form className="clo-form-wrapper" onSubmit={handleSubmit}>
                    <div className="qform-modal__body clo-modal__body">
                        {isCatalogLocked && (
                            <div
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 8,
                                    padding: '8px 12px',
                                    marginBottom: 12,
                                    borderRadius: 8,
                                    background: '#f8fafc',
                                    border: '1px solid #e2e8f0',
                                    fontSize: '12px',
                                    color: '#475569',
                                }}
                            >
                                <Lock size={14} style={{ color: '#64748b', flexShrink: 0 }} />
                                <span>
                                    Mã học phần, tên học phần và số tín chỉ thuộc danh mục chuẩn của trường. Giảng viên phụ trách học phần có thể hiệu chỉnh mô tả đề cương và tham số đo lường OBE bên dưới.
                                </span>
                            </div>
                        )}

                        <div className="clo-form-section">
                            <div className="clo-form-grid-2">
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
                                        disabled={isCatalogLocked}
                                        autoFocus={!isCatalogLocked}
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
                                        disabled={isCatalogLocked}
                                        className="clo-input-text"
                                    />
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
                                        disabled={isCatalogLocked}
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

                        <div className="clo-form-section clo-form-section--accent">
                            <div className="clo-form-section__header">
                                <span className="clo-form-section__title">
                                    <Sliders size={14} style={{ display: 'inline', marginRight: '5px' }} />
                                    Tham số chuẩn đầu ra &amp; Đánh giá (OBE)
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
                                        disabled={isCatalogLocked}
                                        className="clo-select"
                                    >
                                        <option value="active">Đang hoạt động</option>
                                        <option value="archived">Lưu trữ (Đóng)</option>
                                    </select>
                                    <small className="clo-micro-help">Tình trạng áp dụng</small>
                                </div>
                            </div>
                        </div>

                        <div className="clo-form-section">
                            <div className="qform-field clo-field" style={{ marginBottom: 0 }}>
                                <label htmlFor="course-desc">Mô tả đề cương tóm tắt</label>
                                <textarea
                                    id="course-desc"
                                    name="description"
                                    rows={2}
                                    placeholder="Mô tả mục tiêu đào tạo, nội dung cốt lõi của học phần..."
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
