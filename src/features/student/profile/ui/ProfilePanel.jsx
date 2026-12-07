import { useEffect, useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import { Eye, EyeOff, GraduationCap, IdCard, KeyRound, Lock, Mail, Phone, ShieldCheck, UserCheck } from 'lucide-react';
import { toBackendUrl } from '@/shared/api/config';
import {
    updateDashboardPassword,
    updateDashboardProfile,
    uploadDashboardAvatar,
} from '../api/profileApi';
import { getInitials } from '@/features/student/shared/lib/utils';
import { getPasswordStrength } from '../lib/passwordStrength';
import SessionManager from '@/features/auth-session/ui/SessionManager';
import { studentProfileSchema, studentPasswordSchema } from '../model/schemas';

const AVATAR_UPLOAD_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_AVATAR_UPLOAD_SIZE = 2 * 1024 * 1024;

export default function ProfilePanel({ user, profile, onProfileUpdated }) {
    const profileSource = profile || {};
    const displayName = profileSource.name || user?.name || 'Sinh viên';
    const displayEmail = profileSource.email || user?.email || 'Chưa có email';
    const studentCode = profileSource.studentCode || user?.studentCode || '';
    const cohortClass = profileSource.cohortClass || user?.cohortClass || '';

    const [phone, setPhone] = useState(profileSource.phone || '');
    const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
    const [showPasswords, setShowPasswords] = useState(false);
    const [avatarPreview, setAvatarPreview] = useState(null);
    const [avatarDragging, setAvatarDragging] = useState(false);
    const [uploadingAvatar, setUploadingAvatar] = useState(false);
    const [uploadProgress, setUploadProgress] = useState(0);
    const [savingProfile, setSavingProfile] = useState(false);
    const [savingPassword, setSavingPassword] = useState(false);

    useEffect(() => {
        setPhone(profileSource.phone || '');
    }, [profileSource.phone]);

    useEffect(() => () => {
        if (avatarPreview) URL.revokeObjectURL(avatarPreview);
    }, [avatarPreview]);

    const passwordStrength = useMemo(() => getPasswordStrength(passwordForm.newPassword), [passwordForm.newPassword]);

    const handlePasswordChange = (event) => {
        const { name, value } = event.target;
        setPasswordForm((current) => ({ ...current, [name]: value }));
    };

    const handleAvatarFile = async (file) => {
        if (!file) return;
        if (!AVATAR_UPLOAD_TYPES.includes(file.type)) {
            toast.error('Chỉ hỗ trợ JPG, PNG hoặc WebP.');
            return;
        }
        if (file.size > MAX_AVATAR_UPLOAD_SIZE) {
            toast.error('Dung lượng ảnh tối đa là 2MB.');
            return;
        }

        if (avatarPreview) URL.revokeObjectURL(avatarPreview);
        const previewUrl = URL.createObjectURL(file);
        setAvatarPreview(previewUrl);
        setUploadProgress(0);
        setUploadingAvatar(true);

        try {
            const result = await uploadDashboardAvatar(file, setUploadProgress);
            toast.success(result.message || 'Cập nhật ảnh đại diện thành công.');
            onProfileUpdated?.(result.profile);
            URL.revokeObjectURL(previewUrl);
            setAvatarPreview(null);
        } catch (error) {
            toast.error(error.message);
        } finally {
            setUploadingAvatar(false);
            setUploadProgress(0);
        }
    };

    const handleAvatarSelect = (event) => {
        handleAvatarFile(event.target.files?.[0]);
        event.target.value = '';
    };

    const handleAvatarDragEnter = (event) => {
        event.preventDefault();
        event.stopPropagation();
        setAvatarDragging(true);
    };

    const handleAvatarDragLeave = (event) => {
        event.preventDefault();
        event.stopPropagation();
        if (!event.relatedTarget || !event.currentTarget.contains(event.relatedTarget)) {
            setAvatarDragging(false);
        }
    };

    const handleAvatarDrop = (event) => {
        event.preventDefault();
        event.stopPropagation();
        setAvatarDragging(false);
        handleAvatarFile(event.dataTransfer.files?.[0]);
    };

    const handleProfileSubmit = async (event) => {
        event.preventDefault();
        const { error, value } = studentProfileSchema.validate({ phone }, {
            abortEarly: true,
            stripUnknown: true,
        });
        if (error) {
            toast.error(error.details[0].message);
            return;
        }

        setSavingProfile(true);
        try {
            const result = await updateDashboardProfile(value);
            toast.success(result.message || 'Cập nhật thông tin liên hệ thành công.');
            onProfileUpdated?.(result.profile);
        } catch (error) {
            toast.error(error.message);
        } finally {
            setSavingProfile(false);
        }
    };

    const handlePasswordSubmit = async (event) => {
        event.preventDefault();
        const { error, value } = studentPasswordSchema.validate(passwordForm, {
            abortEarly: true,
            stripUnknown: true,
        });
        if (error) {
            toast.error(error.details[0].message);
            return;
        }

        setSavingPassword(true);
        try {
            const result = await updateDashboardPassword({
                currentPassword: value.currentPassword,
                newPassword: value.newPassword,
            });
            toast.success(result.message || 'Đổi mật khẩu thành công.');
            setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
            setShowPasswords(false);
            onProfileUpdated?.(result.profile);
        } catch (error) {
            toast.error(error.message);
        } finally {
            setSavingPassword(false);
        }
    };

    const avatar = avatarPreview || profileSource.avatarUrl || profileSource.avatar || user?.avatarUrl || user?.avatar;
    const avatarSrc = avatar?.startsWith('/uploads') ? toBackendUrl(avatar) : avatar;

    return (
        <div className="student-view">
            <header className="student-page-head">
                <span className="student-page-head__icon" aria-hidden="true">
                    <UserCheck size={16} />
                </span>
                <div className="student-page-head__copy">
                    <h1>Hồ sơ sinh viên</h1>
                    <p>Định danh học vụ chính quy, thông tin liên hệ và bảo mật tài khoản khảo thí.</p>
                </div>
            </header>

            {/* Hàng 1: Khối Hồ sơ & Định danh học vụ hợp nhất (Unified Full-Width Card) */}
            <div className="student-profile-grid student-profile-unified-card">
                <aside className="student-profile-card">
                    <div
                        className={`student-avatar-uploader ${avatarDragging ? 'is-dragging' : ''}`}
                        onDragEnter={handleAvatarDragEnter}
                        onDragOver={handleAvatarDragEnter}
                        onDragLeave={handleAvatarDragLeave}
                        onDrop={handleAvatarDrop}
                    >
                        <div className="student-profile-avatar">
                            {avatarSrc ? <img src={avatarSrc} alt="Ảnh đại diện" /> : getInitials(displayName)}
                        </div>
                        <strong>{displayName}</strong>
                        <div className="student-profile-id-pills">
                            <span className="student-academic-badge">
                                <IdCard size={12} />
                                {studentCode ? `MSSV: ${studentCode}` : 'MSSV: Chưa đồng bộ'}
                            </span>
                            {cohortClass && (
                                <span className="student-academic-badge student-academic-badge--cohort">
                                    <GraduationCap size={12} />
                                    {cohortClass}
                                </span>
                            )}
                        </div>
                        <span>{displayEmail}</span>
                        <small>Kích hoạt: {profileSource.joinDate || 'Tài khoản chính quy'}</small>
                        <p>Kéo thả ảnh thẻ / ảnh đại diện hoặc chọn ảnh</p>
                        <em>JPG, PNG, WebP tối đa 2MB</em>
                        <label>
                            {uploadingAvatar ? 'Đang tải lên...' : 'Đổi ảnh đại diện'}
                            <input type="file" accept="image/png,image/jpeg,image/webp" disabled={uploadingAvatar} onChange={handleAvatarSelect} />
                        </label>
                        {uploadingAvatar && (
                            <div className="student-upload-progress">
                                <div className="student-upload-progress__head">
                                    <span>Đang tải lên</span>
                                    <strong>{uploadProgress}%</strong>
                                </div>
                                <div className="student-upload-progress__track">
                                    <span style={{ width: `${uploadProgress}%` }} />
                                </div>
                            </div>
                        )}
                    </div>
                </aside>

                <div className="student-profile-forms">
                    <form className="student-form-card" onSubmit={handleProfileSubmit}>
                        <div className="student-form-head student-form-head--row">
                            <div className="student-form-head__title">
                                <span className="student-form-head__icon is-blue" aria-hidden="true">
                                    <IdCard size={16} />
                                </span>
                                <div>
                                    <h2>Định danh học vụ & Thông tin liên hệ</h2>
                                    <small>Dữ liệu hồ sơ sinh viên đồng bộ theo danh sách lớp học phần</small>
                                </div>
                            </div>
                        </div>

                        <div className="student-academic-lock-note">
                            <Lock size={15} />
                            <span>
                                Thông tin định danh học vụ (MSSV, Họ tên, Email, Lớp sinh hoạt) được quản lý tập trung bởi Phòng Đào tạo & Khảo thí để bảo đảm tính xác thực trong phòng thi.
                            </span>
                        </div>

                        <div className="student-readonly-grid" aria-label="Thông tin học vụ cố định">
                            <div className="student-readonly-item">
                                <span className="student-readonly-item__label">
                                    <IdCard size={13} /> Mã số sinh viên (MSSV)
                                </span>
                                <strong>{studentCode || 'Chưa đồng bộ từ danh sách lớp'}</strong>
                            </div>
                            <div className="student-readonly-item">
                                <span className="student-readonly-item__label">
                                    <UserCheck size={13} /> Họ và tên sinh viên
                                </span>
                                <strong>{displayName}</strong>
                            </div>
                            <div className="student-readonly-item">
                                <span className="student-readonly-item__label">
                                    <Mail size={13} /> Email học vụ
                                </span>
                                <strong>{displayEmail}</strong>
                            </div>
                            <div className="student-readonly-item">
                                <span className="student-readonly-item__label">
                                    <GraduationCap size={13} /> Lớp sinh hoạt / Niên khóa
                                </span>
                                <strong>{cohortClass || 'Theo danh sách lớp học phần'}</strong>
                            </div>
                        </div>

                        <div className="student-form-grid">
                            <label className="student-form-field--full">
                                <span className="student-contact-label">
                                    <Phone size={13} /> Số điện thoại liên hệ
                                </span>
                                <input
                                    name="phone"
                                    value={phone}
                                    onChange={(event) => setPhone(event.target.value)}
                                    placeholder="Nhập số điện thoại liên hệ (VD: 0901234567)..."
                                />
                            </label>
                        </div>
                        <button type="submit" disabled={savingProfile}>
                            {savingProfile ? 'Đang lưu...' : 'Lưu thông tin liên hệ'}
                        </button>
                    </form>
                </div>
            </div>

            {/* Hàng 2: Bảo mật mật khẩu & Quản lý Thiết bị đăng nhập (2 cột cân đối) */}
            <div className="student-security-grid">
                <div className="student-profile-forms">
                    <form className="student-form-card" onSubmit={handlePasswordSubmit}>
                        <div className="student-form-head student-form-head--row">
                            <div className="student-form-head__title">
                                <span className="student-form-head__icon is-emerald" aria-hidden="true">
                                    <ShieldCheck size={16} />
                                </span>
                                <div>
                                    <h2>Đổi mật khẩu tài khoản</h2>
                                    <small>Bảo mật tài khoản dự thi và bảng điểm cá nhân</small>
                                </div>
                            </div>
                            <button
                                type="button"
                                className="student-password-toggle-btn"
                                onClick={() => setShowPasswords((prev) => !prev)}
                            >
                                {showPasswords ? <EyeOff size={13} /> : <Eye size={13} />}
                                <span>{showPasswords ? 'Ẩn' : 'Hiện'}</span>
                            </button>
                        </div>

                        <div className="student-form-grid">
                            <label className="student-form-field--full">
                                Mật khẩu hiện tại
                                <input
                                    name="currentPassword"
                                    type={showPasswords ? 'text' : 'password'}
                                    value={passwordForm.currentPassword}
                                    onChange={handlePasswordChange}
                                    placeholder="Nhập mật khẩu hiện tại để xác thực..."
                                />
                            </label>
                            <label>
                                Mật khẩu mới
                                <input
                                    name="newPassword"
                                    type={showPasswords ? 'text' : 'password'}
                                    value={passwordForm.newPassword}
                                    onChange={handlePasswordChange}
                                    placeholder="Nhập mật khẩu mới..."
                                />
                            </label>
                            <label>
                                Xác nhận mật khẩu
                                <input
                                    name="confirmPassword"
                                    type={showPasswords ? 'text' : 'password'}
                                    value={passwordForm.confirmPassword}
                                    onChange={handlePasswordChange}
                                    placeholder="Nhập lại mật khẩu mới..."
                                />
                            </label>
                        </div>
                        {passwordForm.newPassword && (
                            <div className={`student-password-strength student-password-strength--${passwordStrength.score}`}>
                                <div className="student-password-strength__head">
                                    <strong style={{ color: passwordStrength.color }}>{passwordStrength.label}</strong>
                                </div>
                                <div className="student-password-strength__bars">
                                    {[1, 2, 3, 4, 5].map((level) => (
                                        <span
                                            key={level}
                                            style={{ background: level <= passwordStrength.score ? passwordStrength.color : '#e2e8f0' }}
                                        />
                                    ))}
                                </div>
                            </div>
                        )}
                        <div className="student-password-foot-note">
                            <KeyRound size={13} />
                            <span>Khi đổi mật khẩu, các thiết bị khác sẽ tự động đăng xuất để bảo vệ tài khoản.</span>
                        </div>
                        <button type="submit" disabled={savingPassword}>
                            {savingPassword ? 'Đang cập nhật...' : 'Đổi mật khẩu'}
                        </button>
                    </form>
                </div>

                <div className="student-session-block">
                    <SessionManager />
                </div>
            </div>
        </div>
    );
}
