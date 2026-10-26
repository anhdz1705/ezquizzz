import { useState, useEffect } from 'react';
import { X, UserPlus, Check } from 'lucide-react';
import { toast } from 'react-toastify';
import { addStudentToClass, updateClassStudent } from '../api/classesApi';

export default function ManualStudentModal({
    isOpen,
    onClose,
    classId,
    student = null,
    onSuccess,
}) {
    const isEditing = Boolean(student);
    const [loading, setLoading] = useState(false);
    const [formData, setFormData] = useState({
        student_code: '',
        full_name: '',
        email: '',
        dob: '',
        gender: '',
        cohort_class: '',
        status: 'enrolled',
    });

    useEffect(() => {
        if (student) {
            let initialGender = student.gender || '';
            const lowerG = String(initialGender).toLowerCase();
            if (['male', 'nam', 'm'].includes(lowerG)) initialGender = 'male';
            else if (['female', 'nữ', 'nu', 'f'].includes(lowerG)) initialGender = 'female';
            else if (['other', 'khác', 'khac'].includes(lowerG)) initialGender = 'other';

            setFormData({
                student_code: student.student_code || '',
                full_name: student.full_name || '',
                email: student.email || '',
                dob: student.dob ? String(student.dob).slice(0, 10) : '',
                gender: initialGender,
                cohort_class: student.cohort_class || '',
                status: student.status || 'enrolled',
            });
        } else {
            setFormData({
                student_code: '',
                full_name: '',
                email: '',
                dob: '',
                gender: '',
                cohort_class: '',
                status: 'enrolled',
            });
        }
    }, [student, isOpen]);

    if (!isOpen) return null;

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!formData.student_code.trim()) {
            toast.error('Vui lòng nhập Mã sinh viên.');
            return;
        }
        if (!formData.full_name.trim()) {
            toast.error('Vui lòng nhập Họ và tên sinh viên.');
            return;
        }
        if (!formData.email.trim()) {
            toast.error('Vui lòng nhập Email sinh viên.');
            return;
        }

        setLoading(true);
        try {
            if (isEditing) {
                await updateClassStudent(classId, student.id, {
                    full_name: formData.full_name.trim(),
                    email: formData.email.trim(),
                    dob: formData.dob || null,
                    gender: formData.gender || null,
                    cohort_class: formData.cohort_class.trim() || null,
                    status: formData.status,
                });
                toast.success('Cập nhật thông tin sinh viên thành công!');
            } else {
                await addStudentToClass(classId, {
                    student_code: formData.student_code.trim(),
                    full_name: formData.full_name.trim(),
                    email: formData.email.trim(),
                    dob: formData.dob || null,
                    gender: formData.gender || null,
                    cohort_class: formData.cohort_class.trim() || null,
                    status: formData.status,
                });
                toast.success('Thêm sinh viên vào lớp thành công!');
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
                            <UserPlus size={17} />
                        </div>
                        <div>
                            <h3>{isEditing ? 'Chỉnh sửa thông tin sinh viên' : 'Thêm sinh viên vào lớp'}</h3>
                            <p>Nhập thông tin hồ sơ sinh viên để kiểm soát danh sách dự thi.</p>
                        </div>
                    </div>
                    <button type="button" className="class-modal-close-btn" onClick={onClose} aria-label="Đóng">
                        <X size={17} />
                    </button>
                </div>

                <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
                    <div className="class-modal-body">
                        <div className="class-form-grid-2">
                            <div className="class-field">
                                <label>Mã sinh viên (MSSV) *</label>
                                <input
                                    className="class-input"
                                    type="text"
                                    placeholder="VD: B21DCCN001"
                                    value={formData.student_code}
                                    onChange={(e) => setFormData({ ...formData, student_code: e.target.value.toUpperCase() })}
                                    disabled={isEditing}
                                    required
                                />
                            </div>

                            <div className="class-field">
                                <label>Họ và tên sinh viên *</label>
                                <input
                                    className="class-input"
                                    type="text"
                                    placeholder="VD: Nguyễn Văn A"
                                    value={formData.full_name}
                                    onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                                    required
                                />
                            </div>
                        </div>

                        <div className="class-field">
                            <label>Email liên hệ / thi *</label>
                            <input
                                className="class-input"
                                type="email"
                                placeholder="VD: sv_nguyenvana@university.edu.vn"
                                value={formData.email}
                                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                required
                            />
                        </div>

                        <div className="class-form-grid-3">
                            <div className="class-field">
                                <label>Ngày sinh</label>
                                <input
                                    className="class-input"
                                    type="date"
                                    value={formData.dob}
                                    onChange={(e) => setFormData({ ...formData, dob: e.target.value })}
                                />
                            </div>

                            <div className="class-field">
                                <label>Giới tính</label>
                                <select
                                    className="class-select"
                                    value={formData.gender}
                                    onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
                                >
                                    <option value="">-- Chọn --</option>
                                    <option value="male">Nam</option>
                                    <option value="female">Nữ</option>
                                    <option value="other">Khác</option>
                                </select>
                            </div>

                            <div className="class-field">
                                <label>Lớp niên chế</label>
                                <input
                                    className="class-input"
                                    type="text"
                                    placeholder="VD: D21CQCN01"
                                    value={formData.cohort_class}
                                    onChange={(e) => setFormData({ ...formData, cohort_class: e.target.value })}
                                />
                            </div>
                        </div>

                        {isEditing && (
                            <div className="class-field">
                                <label>Trạng thái học vụ</label>
                                <select
                                    className="class-select"
                                    value={formData.status}
                                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                                >
                                    <option value="enrolled">Đang học / Hợp lệ thi</option>
                                    <option value="dropped">Rút học phần / Cấm thi</option>
                                    <option value="exempted">Miễn học / Bảo lưu</option>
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
                                    <Check size={15} />
                                    <span>{isEditing ? 'Lưu thay đổi' : 'Thêm sinh viên'}</span>
                                </>
                            )}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
