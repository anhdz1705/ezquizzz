import { useState, useEffect } from 'react';
import { X, UserPlus, Check } from 'lucide-react';
import { toast } from 'react-toastify';
import { addStudentToClass, updateClassStudent } from '../api/classesApi';

function buildStudentDauEmail(fullName = '', studentCode = '') {
    const code = String(studentCode || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
    const words = String(fullName || '').trim().split(/\s+/).filter(Boolean);
    const rawGivenName = words.length > 0 ? words[words.length - 1] : '';
    const givenName = rawGivenName
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/gi, 'd')
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '');
    if (givenName && code) {
        return `${givenName}_${code}@dau.edu.vn`;
    }
    return '';
}

export default function ManualStudentModal({
    isOpen,
    onClose,
    classId,
    defaultCohortClass = '',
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
        cohort_class: defaultCohortClass || '',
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
                cohort_class: student.cohort_class || defaultCohortClass || '',
                status: student.status || 'enrolled',
            });
        } else {
            setFormData({
                student_code: '',
                full_name: '',
                email: '',
                dob: '',
                gender: '',
                cohort_class: defaultCohortClass || '',
                status: 'enrolled',
            });
        }
    }, [student, isOpen, defaultCohortClass]);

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
        const effectiveEmail = formData.email.trim() || buildStudentDauEmail(formData.full_name, formData.student_code);
        if (!effectiveEmail) {
            toast.error('Vui lòng nhập Email sinh viên.');
            return;
        }
        const effectiveCohort = formData.cohort_class.trim() || defaultCohortClass || null;

        setLoading(true);
        try {
            if (isEditing) {
                await updateClassStudent(classId, student.id, {
                    full_name: formData.full_name.trim(),
                    email: effectiveEmail,
                    dob: formData.dob || null,
                    gender: formData.gender || null,
                    cohort_class: effectiveCohort,
                    status: formData.status,
                });
                toast.success('Cập nhật thông tin sinh viên thành công!');
            } else {
                await addStudentToClass(classId, {
                    student_code: formData.student_code.trim(),
                    full_name: formData.full_name.trim(),
                    email: effectiveEmail,
                    dob: formData.dob || null,
                    gender: formData.gender || null,
                    cohort_class: effectiveCohort,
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
                                    placeholder="VD: 2251220067"
                                    value={formData.student_code}
                                    onChange={(e) => {
                                        const nextCode = e.target.value.toUpperCase();
                                        const nextEmail = (!isEditing && (!formData.email || formData.email === buildStudentDauEmail(formData.full_name, formData.student_code)))
                                            ? buildStudentDauEmail(formData.full_name, nextCode)
                                            : formData.email;
                                        setFormData({ ...formData, student_code: nextCode, email: nextEmail });
                                    }}
                                    disabled={isEditing}
                                    required
                                />
                            </div>

                            <div className="class-field">
                                <label>Họ và tên sinh viên *</label>
                                <input
                                    className="class-input"
                                    type="text"
                                    placeholder="VD: Lê Ngọc Ánh"
                                    value={formData.full_name}
                                    onChange={(e) => {
                                        const nextName = e.target.value;
                                        const nextEmail = (!isEditing && (!formData.email || formData.email === buildStudentDauEmail(formData.full_name, formData.student_code)))
                                            ? buildStudentDauEmail(nextName, formData.student_code)
                                            : formData.email;
                                        setFormData({ ...formData, full_name: nextName, email: nextEmail });
                                    }}
                                    required
                                />
                            </div>
                        </div>

                        <div className="class-field">
                            <label>Email liên hệ / thi (ten_mssv@dau.edu.vn) *</label>
                            <input
                                className="class-input"
                                type="email"
                                placeholder="VD: anh_2251220067@dau.edu.vn"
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
                                <label>Lớp sinh hoạt / Lớp học</label>
                                <input
                                    className="class-input"
                                    type="text"
                                    placeholder={defaultCohortClass ? `Mặc định: ${defaultCohortClass}` : 'VD: 22CT1'}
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
