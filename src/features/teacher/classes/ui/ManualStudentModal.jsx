import { useState, useEffect } from 'react';
import { X, UserPlus, Check, CheckCircle2, AlertTriangle } from 'lucide-react';
import { toast } from 'react-toastify';
import { addStudentToClass, updateClassStudent, lookupStudentByCode } from '../api/classesApi';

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

function normalizeInitialStatus(raw = 'enrolled') {
    const lower = String(raw || 'enrolled').trim().toLowerCase();
    if (lower === 'dropped' || lower === 'withdrawn' || lower === 'exempt' || lower === 'exempted') return 'withdrawn';
    if (lower === 'banned') return 'banned';
    return 'enrolled';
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
    const [existingLookup, setExistingLookup] = useState(null);
    const [formData, setFormData] = useState({
        student_code: '',
        full_name: '',
        email: '',
        dob: '',
        gender: '',
        cohort_class: defaultCohortClass || '',
        status: 'enrolled',
        ban_reason: '',
    });

    useEffect(() => {
        setExistingLookup(null);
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
                status: normalizeInitialStatus(student.status),
                ban_reason: student.ban_reason || '',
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
                ban_reason: '',
            });
        }
    }, [student, isOpen, defaultCohortClass]);

    useEffect(() => {
        if (!isOpen || isEditing) return undefined;
        const code = formData.student_code.trim();
        if (code.length < 4) {
            setExistingLookup(null);
            return undefined;
        }
        let cancelled = false;
        const timer = setTimeout(async () => {
            try {
                const res = await lookupStudentByCode(code, classId);
                if (cancelled) return;
                if (res?.found && res?.profile) {
                    setExistingLookup(res);
                    const p = res.profile;
                    let mappedGender = p.gender || '';
                    const lowerG = String(mappedGender).toLowerCase();
                    if (['male', 'nam', 'm'].includes(lowerG)) mappedGender = 'male';
                    else if (['female', 'nữ', 'nu', 'f'].includes(lowerG)) mappedGender = 'female';
                    else if (['other', 'khác', 'khac'].includes(lowerG)) mappedGender = 'other';

                    setFormData((prev) => ({
                        ...prev,
                        full_name: p.full_name || prev.full_name,
                        email: p.email || prev.email,
                        cohort_class: p.cohort_class || prev.cohort_class || defaultCohortClass || '',
                        dob: p.dob || prev.dob,
                        gender: mappedGender || prev.gender,
                    }));
                } else {
                    setExistingLookup(null);
                }
            } catch {
                if (!cancelled) setExistingLookup(null);
            }
        }, 220);

        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [formData.student_code, isOpen, isEditing, classId, defaultCohortClass]);

    if (!isOpen) return null;

    const isLockedByExistingProfile = !isEditing && Boolean(existingLookup?.found && existingLookup?.profile);
    const hasConflict = !isEditing && Boolean(existingLookup?.alreadyInTargetClass || existingLookup?.sameCourseConflict);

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
                    ban_reason: formData.status === 'banned' ? (formData.ban_reason.trim() || null) : null,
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
                    ban_reason: formData.status === 'banned' ? (formData.ban_reason.trim() || null) : null,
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
                            <p>Nhập thông tin hồ sơ sinh viên vào danh sách lớp học phần.</p>
                        </div>
                    </div>
                    <button type="button" className="class-modal-close-btn" onClick={onClose} aria-label="Đóng">
                        <X size={17} />
                    </button>
                </div>

                <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
                    <div className="class-modal-body">
                        {isLockedByExistingProfile && (
                            <div
                                style={{
                                    padding: '10px 12px',
                                    borderRadius: 8,
                                    background: hasConflict ? '#fef2f2' : '#ecfdf5',
                                    border: `1px solid ${hasConflict ? '#fecaca' : '#a7f3d0'}`,
                                    color: hasConflict ? '#991b1b' : '#065f46',
                                    fontSize: 12,
                                    lineHeight: 1.45,
                                    display: 'flex',
                                    alignItems: 'flex-start',
                                    gap: 8,
                                }}
                            >
                                {hasConflict ? (
                                    <AlertTriangle size={16} style={{ color: '#dc2626', flexShrink: 0, marginTop: 1 }} />
                                ) : (
                                    <CheckCircle2 size={16} style={{ color: '#059669', flexShrink: 0, marginTop: 1 }} />
                                )}
                                <div>
                                    {existingLookup.alreadyInTargetClass ? (
                                        <span>
                                            Sinh viên <strong>{existingLookup.profile.full_name} ({existingLookup.profile.student_code})</strong> đã có trong danh sách lớp học phần này.
                                        </span>
                                    ) : existingLookup.sameCourseConflict ? (
                                        <span>
                                            Sinh viên <strong>{existingLookup.profile.full_name} ({existingLookup.profile.student_code})</strong> hiện đang theo học học phần{' '}
                                            <strong>[{existingLookup.sameCourseConflict.course_code}] {existingLookup.sameCourseConflict.course_name}</strong> tại lớp{' '}
                                            <strong>{existingLookup.sameCourseConflict.class_code}</strong> trong cùng học kỳ. Không thể đăng ký 2 lớp của cùng một môn trong cùng học kỳ.
                                        </span>
                                    ) : (
                                        <span>
                                            Đã tìm thấy hồ sơ sinh viên <strong>{existingLookup.profile.full_name}</strong> ({existingLookup.profile.email}
                                            {existingLookup.profile.cohort_class ? ` · Lớp SH: ${existingLookup.profile.cohort_class}` : ''}) trên hệ thống. Thông tin định danh gốc đã được tự động đồng bộ và khóa bảo vệ để tránh xung đột.
                                        </span>
                                    )}
                                </div>
                            </div>
                        )}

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
                                        if (isLockedByExistingProfile) return;
                                        const nextName = e.target.value;
                                        const nextEmail = (!isEditing && (!formData.email || formData.email === buildStudentDauEmail(formData.full_name, formData.student_code)))
                                            ? buildStudentDauEmail(nextName, formData.student_code)
                                            : formData.email;
                                        setFormData({ ...formData, full_name: nextName, email: nextEmail });
                                    }}
                                    readOnly={isLockedByExistingProfile}
                                    style={isLockedByExistingProfile ? { background: '#f8fafc', color: '#334155' } : undefined}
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
                                onChange={(e) => {
                                    if (isLockedByExistingProfile) return;
                                    setFormData({ ...formData, email: e.target.value });
                                }}
                                readOnly={isLockedByExistingProfile}
                                style={isLockedByExistingProfile ? { background: '#f8fafc', color: '#334155' } : undefined}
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
                                    onChange={(e) => {
                                        if (isLockedByExistingProfile && existingLookup?.profile?.cohort_class) return;
                                        setFormData({ ...formData, cohort_class: e.target.value });
                                    }}
                                    readOnly={Boolean(isLockedByExistingProfile && existingLookup?.profile?.cohort_class)}
                                    style={isLockedByExistingProfile && existingLookup?.profile?.cohort_class ? { background: '#f8fafc', color: '#334155' } : undefined}
                                />
                            </div>
                        </div>

                        {isEditing && (
                            <>
                                <div className="class-field">
                                    <label>Trạng thái học vụ (chỉ áp dụng tại lớp học phần này)</label>
                                    <select
                                        className="class-select"
                                        value={formData.status}
                                        onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                                    >
                                        <option value="enrolled">Đang học / Hợp lệ thi</option>
                                        <option value="banned">Cấm thi (chỉ lớp này)</option>
                                        <option value="withdrawn">Rút học phần</option>
                                    </select>
                                    {formData.status === 'withdrawn' && (
                                        <small style={{ color: '#475569', fontSize: 11.5, marginTop: 4, display: 'block' }}>
                                            Sinh viên sẽ không tham gia thi lớp này, được loại khỏi sĩ số &amp; bảng điểm lớp, và có thể ghi danh sang lớp khác cùng học phần.
                                        </small>
                                    )}
                                </div>
                                {formData.status === 'banned' && (
                                    <div className="class-field">
                                        <label>Lý do cấm thi (tùy chọn)</label>
                                        <input
                                            className="class-input"
                                            type="text"
                                            maxLength={500}
                                            placeholder="VD: Vắng quá 20% số tiết / Không đủ điều kiện dự thi"
                                            value={formData.ban_reason}
                                            onChange={(e) => setFormData({ ...formData, ban_reason: e.target.value })}
                                        />
                                        <small style={{ color: '#b91c1c', fontSize: 11.5, marginTop: 4, display: 'block' }}>
                                            Sinh viên sẽ bị chặn vào thi tất cả bài thi của lớp này, nhưng không ảnh hưởng đến các lớp học phần khác.
                                        </small>
                                    </div>
                                )}
                            </>
                        )}
                    </div>

                    <div className="class-modal-footer">
                        <button type="button" className="class-btn class-btn--cancel" onClick={onClose} disabled={loading}>
                            Hủy bỏ
                        </button>
                        <button type="submit" className="class-btn class-btn--primary" disabled={loading || hasConflict}>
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
