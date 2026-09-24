import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import { Building2, Sparkles, X } from 'lucide-react';
import { useAuth } from '@/features/auth';
import { toBackendUrl } from '@/shared/api/config';
import * as api from '@/features/teacher/api';
import { getPasswordStrength } from '../lib/passwordStrength';
import { teacherProfileSchema } from '../model/profileSchema';
import SessionManager from '@/features/auth-session/ui/SessionManager';

const AVATAR_UPLOAD_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_AVATAR_UPLOAD_SIZE = 2 * 1024 * 1024;

/* ════════════════ PROFILE PANEL ════════════════ */
export default function ProfilePanel({ subscription }) {
    const { user, updateUser } = useAuth();
    const [profile, setProfile] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [avatarPreview, setAvatarPreview] = useState('');
    const [avatarUploading, setAvatarUploading] = useState(false);
    const [avatarProgress, setAvatarProgress] = useState(0);
    const [avatarDragging, setAvatarDragging] = useState(false);
    const avatarInputRef = useRef(null);

    const [form, setForm] = useState({
        name: '',
        phone: '',
        bio: '',
        password: '',
        newPassword: '',
        confirmPassword: ''
    });

    useEffect(() => {
        api.getTeacherProfile()
            .then(res => {
                setProfile(res.data);
                setForm(f => ({
                    ...f,
                    name: res.data.name || '',
                    phone: res.data.phone || '',
                    bio: res.data.bio || '',
                    password: ''
                }));
            })
            .catch(e => toast.error('Lỗi tải hồ sơ: ' + e.message))
            .finally(() => setLoading(false));
    }, []);

    useEffect(() => {
        return () => {
            if (avatarPreview?.startsWith('blob:')) URL.revokeObjectURL(avatarPreview);
        };
    }, [avatarPreview]);

    const passwordStrength = useMemo(() => getPasswordStrength(form.newPassword), [form.newPassword]);

    const handleChange = (e) => setForm(f => ({ ...f, [e.target.name]: e.target.value }));

    const handleAvatarFile = async (file) => {
        if (!file) return;

        if (!AVATAR_UPLOAD_TYPES.includes(file.type)) {
            toast.error('Chỉ hỗ trợ ảnh JPG, PNG hoặc WebP.');
            return;
        }

        if (file.size > MAX_AVATAR_UPLOAD_SIZE) {
            toast.error('Dung lượng ảnh tối đa là 2MB.');
            return;
        }

        const previewUrl = URL.createObjectURL(file);
        setAvatarPreview(previewUrl);
        setAvatarProgress(0);
        setAvatarUploading(true);

        try {
            const result = await api.uploadTeacherAvatar(file, setAvatarProgress);
            const updatedProfile = result.data || result.profile || {
                ...(profile || {}),
                avatar: result.avatarUrl,
                avatarUrl: result.avatarUrl,
            };

            setProfile(updatedProfile);
            setAvatarPreview('');
            setAvatarProgress(100);
            updateUser({
                name: updatedProfile.name,
                avatar: updatedProfile.avatar || updatedProfile.avatarUrl,
                avatarUrl: updatedProfile.avatarUrl || updatedProfile.avatar,
            });
            toast.success(result.message || 'Cập nhật ảnh đại diện thành công.');
        } catch (e) {
            setAvatarPreview('');
            setAvatarProgress(0);
            toast.error(e.message || 'Upload ảnh đại diện thất bại.');
        } finally {
            setAvatarUploading(false);
            setAvatarDragging(false);
        }
    };

    const handleAvatarSelect = (e) => {
        handleAvatarFile(e.target.files?.[0]);
        e.target.value = '';
    };

    const handleAvatarDragEnter = (e) => {
        e.preventDefault();
        e.stopPropagation();
        setAvatarDragging(true);
    };

    const handleAvatarDragLeave = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!e.relatedTarget || !e.currentTarget.contains(e.relatedTarget)) {
            setAvatarDragging(false);
        }
    };

    const handleAvatarDrop = (e) => {
        e.preventDefault();
        e.stopPropagation();
        setAvatarDragging(false);
        handleAvatarFile(e.dataTransfer.files?.[0]);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        const { error, value } = teacherProfileSchema.validate(form, {
            abortEarly: true,
            stripUnknown: true,
        });
        if (error) {
            return toast.error(error.details[0].message);
        }
        if (value.newPassword && !value.password) {
            return toast.error('Vui lòng nhập mật khẩu hiện tại để đổi mật khẩu.');
        }

        setSaving(true);
        try {
            const result = await api.updateTeacherProfile({
                name: value.name,
                phone: value.phone,
                bio: value.bio,
                password: value.password,
                newPassword: value.newPassword
            });
            const updatedProfile = result.data || result.profile || {
                ...(profile || {}),
                name: value.name,
                phone: value.phone,
                bio: value.bio,
            };
            setProfile(updatedProfile);
            toast.success('Đã lưu hồ sơ thành công!');
            updateUser({
                name: updatedProfile.name,
                avatar: updatedProfile.avatar || updatedProfile.avatarUrl,
                avatarUrl: updatedProfile.avatarUrl || updatedProfile.avatar,
            });
            setForm(f => ({
                ...f,
                name: updatedProfile.name || '',
                phone: updatedProfile.phone || '',
                bio: updatedProfile.bio || '',
                password: '',
                newPassword: '',
                confirmPassword: ''
            }));
        } catch (e) {
            toast.error(e.message);
        } finally {
            setSaving(false);
        }
    };

    if (loading) return <div style={{ padding: 40, textAlign: 'center', color: '#94a3b8' }}>Đang tải...</div>;

    const getInitials = (name = '') => name.trim().split(/\s+/).slice(-2).map((p) => p[0]).join('').toUpperCase() || 'GV';
    const rawAvatar = avatarPreview || profile?.avatarUrl || profile?.avatar;
    const avatarSrc = rawAvatar?.startsWith('/uploads') ? toBackendUrl(rawAvatar) : rawAvatar;
    const liveProfileName = form.name.trim() || profile?.name || user?.name || 'Chưa cập nhật';
    const hasTeacherProBadge = subscription?.planCode === 'teacher_pro';
    const hasTeacherOrgBadge = subscription?.planCode === 'organization' || subscription?.planCode === 'org';

    return (
        <div className="teacher-profile-page">
            <div className="teacher-heading">
                <div className="teacher-heading-text teacher-heading-text--portal-page">
                    <h2>Hồ sơ giảng viên</h2>
                    <p>Quản lý thông tin giảng viên, avatar và mật khẩu.</p>
                </div>
            </div>

            <div className="teacher-profile-wrap">
                <aside className="tprofile-card tprofile-avatar-card">
                    <div
                        className={`tprofile-dropzone ${avatarDragging ? 'is-dragging' : ''} ${avatarUploading ? 'is-uploading' : ''}`}
                        onDragEnter={handleAvatarDragEnter}
                        onDragOver={handleAvatarDragEnter}
                        onDragLeave={handleAvatarDragLeave}
                        onDrop={handleAvatarDrop}
                    >
                        <div className={`tprofile-avatar-shell ${hasTeacherProBadge ? 'tprofile-avatar-shell--pro' : hasTeacherOrgBadge ? 'tprofile-avatar-shell--org' : ''}`}>
                            <div className="tprofile-avatar tprofile-avatar--large">
                                {avatarSrc ? <img src={avatarSrc} alt="Avatar giảng viên" /> : <span>{getInitials(liveProfileName)}</span>}
                            </div>
                            {hasTeacherProBadge && (
                                <span className="tprofile-avatar-pro-seal" title="Teacher Pro" aria-label="Teacher Pro">
                                    <Sparkles size={11} strokeWidth={2.5} />
                                    <span>PRO</span>
                                </span>
                            )}
                            {hasTeacherOrgBadge && (
                                <span className="tprofile-avatar-org-seal" title="Gói Doanh nghiệp / Tổ chức" aria-label="Organization">
                                    <Building2 size={11} strokeWidth={2.5} />
                                    <span>ORG</span>
                                </span>
                            )}
                        </div>

                        <div className="tprofile-avatar-summary">
                            <h3>
                                <span>{liveProfileName}</span>
                            </h3>
                            <p>{profile?.email || user?.email}</p>
                        </div>

                        <p>Kéo thả avatar vào đây hoặc chọn ảnh</p>
                        <small>JPG, PNG, WebP tối đa 2MB</small>
                        <button
                            type="button"
                            className="tprofile-upload-btn"
                            onClick={() => avatarInputRef.current?.click()}
                            disabled={avatarUploading}
                        >
                            {avatarUploading ? 'Đang upload...' : 'Chọn ảnh'}
                        </button>
                        <input
                            ref={avatarInputRef}
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            onChange={handleAvatarSelect}
                            hidden
                        />
                    </div>

                    {avatarUploading && (
                        <div className="tprofile-upload-progress" aria-live="polite">
                            <div className="tprofile-progress-head">
                                <span>Tiến trình upload</span>
                                <strong>{avatarProgress}%</strong>
                            </div>
                            <div className="tprofile-progress-track">
                                <span style={{ width: `${avatarProgress}%` }} />
                            </div>
                        </div>
                    )}
                </aside>

                <div className="tprofile-form-wrap">
                    <form className="tprofile-form" onSubmit={handleSubmit}>
                        <section className="tprofile-section">
                            <div className="tprofile-form-head">
                                <span>Thông tin cá nhân</span>
                            </div>

                            <div className="tprofile-grid">
                                <div className="tprofile-field">
                                    <label>Họ và tên</label>
                                    <input type="text" name="name" value={form.name} onChange={handleChange} placeholder="VD: Trần Văn A" />
                                </div>
                                <div className="tprofile-field">
                                    <label>Số điện thoại</label>
                                    <input type="text" name="phone" value={form.phone} onChange={handleChange} placeholder="09xxxxxxxx" />
                                </div>
                                <div className="tprofile-field tprofile-full">
                                    <label>Tiểu sử / Giới thiệu</label>
                                    <textarea name="bio" value={form.bio} onChange={handleChange} rows="3" placeholder="Viết vài dòng giới thiệu về chuyên môn, học phần phụ trách..."></textarea>
                                </div>
                            </div>
                        </section>

                        <section className="tprofile-section tprofile-section--security">
                            <div className="tprofile-form-head">
                                <span>Bảo mật</span>
                            </div>

                            <div className="tprofile-grid">
                                <div className="tprofile-field tprofile-full">
                                    <label>Mật khẩu hiện tại</label>
                                    <input
                                        type="password"
                                        name="password"
                                        value={form.password}
                                        onChange={handleChange}
                                        placeholder="Nhập để xác thực đổi mật khẩu..."
                                    />
                                </div>
                                <div className="tprofile-field">
                                    <label>Mật khẩu mới</label>
                                    <input type="password" name="newPassword" value={form.newPassword} onChange={handleChange} placeholder="Nhập mật khẩu mới..." />
                                </div>
                                <div className="tprofile-field">
                                    <label>Xác nhận mật khẩu</label>
                                    <input type="password" name="confirmPassword" value={form.confirmPassword} onChange={handleChange} placeholder="Nhập lại mật khẩu mới..." />
                                </div>
                            </div>

                            {form.newPassword && (
                                <div className={`tprofile-strength tprofile-strength--${passwordStrength.score}`}>
                                    <div className="tprofile-strength-head">
                                        <strong style={{ color: passwordStrength.color }}>{passwordStrength.label}</strong>
                                    </div>
                                    <div className="tprofile-strength-bars">
                                        {[1, 2, 3, 4, 5].map((level) => (
                                            <span
                                                key={level}
                                                style={{ background: level <= passwordStrength.score ? passwordStrength.color : '#e2e8f0' }}
                                            />
                                        ))}
                                    </div>
                                </div>
                            )}
                        </section>

                        <div className="tprofile-actions">
                            <button type="submit" className="qform-btn qform-btn--save" disabled={saving}>
                                {saving ? 'Đang lưu...' : 'Lưu hồ sơ'}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
            <div style={{ marginTop: 18 }}>
                <SessionManager />
            </div>
        </div>
    );
}
