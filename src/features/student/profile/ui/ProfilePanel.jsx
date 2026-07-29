import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import { ShieldCheck, X } from 'lucide-react';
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
    const [profileForm, setProfileForm] = useState({
        name: profileSource.name || user?.name || '',
        email: profileSource.email || user?.email || '',
        phone: profileSource.phone || '',
        school: profileSource.school || '',
        major: profileSource.major || '',
        bio: profileSource.bio || '',
    });
    const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
    const [avatarPreview, setAvatarPreview] = useState(null);
    const [avatarDragging, setAvatarDragging] = useState(false);
    const [uploadingAvatar, setUploadingAvatar] = useState(false);
    const [uploadProgress, setUploadProgress] = useState(0);
    const [savingProfile, setSavingProfile] = useState(false);

    useEffect(() => {
        setProfileForm({
            name: profileSource.name || user?.name || '',
            email: profileSource.email || user?.email || '',
            phone: profileSource.phone || '',
            school: profileSource.school || '',
            major: profileSource.major || '',
            bio: profileSource.bio || '',
        });
    }, [profileSource.bio, profileSource.email, profileSource.major, profileSource.name, profileSource.phone, profileSource.school, user?.email, user?.name]);

    useEffect(() => () => {
        if (avatarPreview) URL.revokeObjectURL(avatarPreview);
    }, [avatarPreview]);

    const passwordStrength = useMemo(() => getPasswordStrength(passwordForm.newPassword), [passwordForm.newPassword]);

    const handleProfileChange = (event) => {
        const { name, value } = event.target;
        setProfileForm((current) => ({ ...current, [name]: value }));
    };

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
        const { error, value } = studentProfileSchema.validate(profileForm, {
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
            toast.success(result.message || 'Cập nhật hồ sơ thành công.');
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

        try {
            const result = await updateDashboardPassword({
                currentPassword: value.currentPassword,
                newPassword: value.newPassword,
            });
            toast.success(result.message || 'Đổi mật khẩu thành công.');
            setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
            onProfileUpdated?.(result.profile);
        } catch (error) {
            toast.error(error.message);
        }
    };

    const avatar = avatarPreview || profileSource.avatarUrl || profileSource.avatar || user?.avatarUrl || user?.avatar;
    const avatarSrc = avatar?.startsWith('/uploads') ? toBackendUrl(avatar) : avatar;

    return (
        <div className="student-view">
            <header className="student-page-head">
                <div>
                    <h1>Hồ sơ học viên</h1>
                    <p>Quản lý thông tin cá nhân, avatar và mật khẩu.</p>
                </div>
            </header>
            <div className="student-profile-grid">
                <aside className="student-profile-card">
                    <div
                        className={`student-avatar-uploader ${avatarDragging ? 'is-dragging' : ''}`}
                        onDragEnter={handleAvatarDragEnter}
                        onDragOver={handleAvatarDragEnter}
                        onDragLeave={handleAvatarDragLeave}
                        onDrop={handleAvatarDrop}
                    >
                        <div className="student-profile-avatar">
                            {avatarSrc ? <img src={avatarSrc} alt="Ảnh đại diện" /> : getInitials(profileForm.name)}
                        </div>
                        <strong>{profileForm.name || 'Học viên'}</strong>
                        <span>{profileForm.email || 'Chưa có email'}</span>
                        <small>Tham gia: {profileSource.joinDate || 'Chưa có dữ liệu'}</small>
                        <p>Kéo thả avatar vào đây hoặc chọn ảnh</p>
                        <em>JPG, PNG, WebP tối đa 2MB</em>
                        <label>
                            {uploadingAvatar ? 'Đang upload...' : 'Chọn ảnh'}
                            <input type="file" accept="image/png,image/jpeg,image/webp" disabled={uploadingAvatar} onChange={handleAvatarSelect} />
                        </label>
                        {uploadingAvatar && (
                            <div className="student-upload-progress">
                                <div className="student-upload-progress__head">
                                    <span>Đang upload</span>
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
                        <div className="student-form-head">
                            <span className="student-kicker">Thông tin cá nhân</span>
                            <h2>Thông tin cơ bản</h2>
                        </div>
                        <div className="student-form-grid">
                            <label>Họ tên<input name="name" value={profileForm.name} onChange={handleProfileChange} /></label>
                            <label>Email<input name="email" type="email" value={profileForm.email} onChange={handleProfileChange} /></label>
                            <label>Số điện thoại<input name="phone" value={profileForm.phone} onChange={handleProfileChange} placeholder="090..." /></label>
                            <label>Trường/Lớp<input name="school" value={profileForm.school} onChange={handleProfileChange} /></label>
                            <label>Chuyên ngành<input name="major" value={profileForm.major} onChange={handleProfileChange} /></label>
                            <label className="student-form-field--full">
                                Giới thiệu
                                <textarea name="bio" value={profileForm.bio} onChange={handleProfileChange} rows={3} />
                            </label>
                        </div>
                        <button type="submit" disabled={savingProfile}>{savingProfile ? 'Đang lưu...' : 'Cập nhật hồ sơ'}</button>
                    </form>
                    {profileSource.provider === 'google' ? (
                        <div className="student-form-card">
                            <div className="student-form-head">
                                <span className="student-kicker">Bảo mật</span>
                                <h2>Thiết lập mật khẩu</h2>
                            </div>
                            <div className="student-inline-note">
                                <ShieldCheck size={16} />
                                <span>
                                    Tài khoản Google chỉ có thể thiết lập mật khẩu qua liên kết một lần gửi đến email.
                                    {' '}
                                    <Link to="/forgot-password">Gửi liên kết thiết lập mật khẩu</Link>
                                </span>
                            </div>
                        </div>
                    ) : (
                        <form className="student-form-card" onSubmit={handlePasswordSubmit}>
                            <div className="student-form-head">
                                <span className="student-kicker">Bảo mật</span>
                                <h2>Đổi mật khẩu</h2>
                            </div>
                            <div className="student-form-grid">
                                <label className="student-form-field--full">
                                    Mật khẩu hiện tại
                                    <input
                                        name="currentPassword"
                                        type="password"
                                        value={passwordForm.currentPassword}
                                        onChange={handlePasswordChange}
                                        placeholder="Nhập để xác thực đổi mật khẩu..."
                                    />
                                </label>
                                <label>
                                    Mật khẩu mới
                                    <input
                                        name="newPassword"
                                        type="password"
                                        value={passwordForm.newPassword}
                                        onChange={handlePasswordChange}
                                        placeholder="Nhập mật khẩu mới..."
                                    />
                                </label>
                                <label>
                                    Xác nhận mật khẩu
                                    <input
                                        name="confirmPassword"
                                        type="password"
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
                            <button type="submit">Đổi mật khẩu</button>
                        </form>
                    )}
                </div>
            </div>
            <div style={{ marginTop: 18 }}>
                <SessionManager />
            </div>
        </div>
    );
}
