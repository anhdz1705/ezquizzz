import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import {
    BookOpen,
    Building2,
    CalendarDays,
    Camera,
    Check,
    Eye,
    EyeOff,
    FileSpreadsheet,
    GraduationCap,
    Info,
    KeyRound,
    Layers,
    Loader2,
    Lock,
    Mail,
    Phone,
    RotateCcw,
    ShieldCheck,
    Upload,
    UserRound,
    Users,
} from 'lucide-react';
import { useAuth } from '@/features/auth';
import { toBackendUrl } from '@/shared/api/config';
import { PASSWORD_MIN_LENGTH } from '@/shared/validation/passwordPolicy';
import * as api from '@/features/teacher/api';
import TeacherState from '@/features/teacher/shared/ui/TeacherState';
import { getPasswordStrength } from '../lib/passwordStrength';
import { teacherProfileSchema } from '../model/profileSchema';
import SessionManager from '@/features/auth-session/ui/SessionManager';

const AVATAR_UPLOAD_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_AVATAR_UPLOAD_SIZE = 2 * 1024 * 1024;
const BIO_MAX_LENGTH = 500;
const EMPTY_PASSWORD_FORM = { password: '', newPassword: '', confirmPassword: '' };

const TABS = [
    { id: 'info', label: 'Thông tin cá nhân', Icon: UserRound },
    { id: 'teaching', label: 'Phân công giảng dạy', Icon: BookOpen },
    { id: 'security', label: 'Bảo mật & Phiên đăng nhập', Icon: ShieldCheck },
];

const getInitials = (name = '') => name.trim().split(/\s+/).slice(-2).map((part) => part[0]).join('').toUpperCase() || 'GV';

const mergeProfile = (current, rawUpdated) => ({
    ...(current || {}),
    ...rawUpdated,
    assignedCourses: rawUpdated?.assignedCourses ?? current?.assignedCourses ?? [],
    teachingSummary: rawUpdated?.teachingSummary ?? current?.teachingSummary ?? {},
});

/* ════════════════ PROFILE PANEL (TABBED ARCHITECTURE) ════════════════ */
export default function ProfilePanel() {
    const { user, updateUser } = useAuth();
    const [profile, setProfile] = useState(null);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState('info');
    const [savingInfo, setSavingInfo] = useState(false);
    const [savingPassword, setSavingPassword] = useState(false);
    const [showPasswords, setShowPasswords] = useState(false);
    const [avatarPreview, setAvatarPreview] = useState('');
    const [avatarUploading, setAvatarUploading] = useState(false);
    const [avatarProgress, setAvatarProgress] = useState(0);
    const [avatarDragging, setAvatarDragging] = useState(false);
    const avatarInputRef = useRef(null);

    const [infoForm, setInfoForm] = useState({ name: '', phone: '', bio: '' });
    const [passwordForm, setPasswordForm] = useState(EMPTY_PASSWORD_FORM);

    const syncInfoForm = (source) => setInfoForm({
        name: source?.name || '',
        phone: source?.phone || '',
        bio: source?.bio || '',
    });

    useEffect(() => {
        api.getTeacherProfile()
            .then((res) => {
                setProfile(res.data);
                syncInfoForm(res.data);
            })
            .catch((e) => toast.error('Lỗi tải hồ sơ: ' + e.message))
            .finally(() => setLoading(false));
    }, []);

    useEffect(() => {
        return () => {
            if (avatarPreview?.startsWith('blob:')) URL.revokeObjectURL(avatarPreview);
        };
    }, [avatarPreview]);

    const passwordStrength = useMemo(() => getPasswordStrength(passwordForm.newPassword), [passwordForm.newPassword]);

    const passwordChecklist = useMemo(() => [
        { key: 'length', label: `Tối thiểu ${PASSWORD_MIN_LENGTH} ký tự`, ok: passwordForm.newPassword.length >= PASSWORD_MIN_LENGTH },
        { key: 'alnum', label: 'Bao gồm cả chữ cái và chữ số', ok: /[A-Za-z]/.test(passwordForm.newPassword) && /[0-9]/.test(passwordForm.newPassword) },
        {
            key: 'match',
            label: 'Khớp mật khẩu xác nhận',
            ok: Boolean(passwordForm.newPassword) && passwordForm.newPassword === passwordForm.confirmPassword,
        },
    ], [passwordForm.confirmPassword, passwordForm.newPassword]);

    const infoDirty = Boolean(profile) && (
        infoForm.name.trim() !== (profile.name || '').trim()
        || infoForm.phone.trim() !== (profile.phone || '').trim()
        || infoForm.bio.trim() !== (profile.bio || '').trim()
    );

    const handleInfoChange = (e) => setInfoForm((current) => ({ ...current, [e.target.name]: e.target.value }));
    const handlePasswordChange = (e) => setPasswordForm((current) => ({ ...current, [e.target.name]: e.target.value }));

    const publishProfile = (updatedProfile) => {
        setProfile(updatedProfile);
        updateUser({
            name: updatedProfile.name,
            avatar: updatedProfile.avatar || updatedProfile.avatarUrl,
            avatarUrl: updatedProfile.avatarUrl || updatedProfile.avatar,
        });
    };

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
            const rawUpdated = result.data || result.profile || {
                avatar: result.avatarUrl,
                avatarUrl: result.avatarUrl,
            };
            publishProfile(mergeProfile(profile, rawUpdated));
            setAvatarPreview('');
            setAvatarProgress(100);
            toast.success(result.message || 'Cập nhật ảnh đại diện thành công.');
        } catch (e) {
            setAvatarPreview('');
            setAvatarProgress(0);
            toast.error(e.message || 'Tải lên ảnh đại diện thất bại.');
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
        if (!avatarUploading) setAvatarDragging(true);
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
        if (avatarUploading) return;
        handleAvatarFile(e.dataTransfer.files?.[0]);
    };

    const submitProfileUpdate = async (payload) => {
        const result = await api.updateTeacherProfile(payload);
        const rawUpdated = result.data || result.profile || {
            name: payload.name,
            phone: payload.phone,
            bio: payload.bio,
        };
        const updatedProfile = mergeProfile(profile, rawUpdated);
        publishProfile(updatedProfile);
        return updatedProfile;
    };

    const handleInfoSubmit = async (e) => {
        e.preventDefault();
        const { error, value } = teacherProfileSchema.validate(
            { ...infoForm, ...EMPTY_PASSWORD_FORM },
            { abortEarly: true, stripUnknown: true }
        );
        if (error) {
            toast.error(error.details[0].message);
            return;
        }

        setSavingInfo(true);
        try {
            const updatedProfile = await submitProfileUpdate({
                name: value.name,
                phone: value.phone,
                bio: value.bio,
            });
            syncInfoForm(updatedProfile);
            toast.success('Đã lưu hồ sơ thành công!');
        } catch (err) {
            toast.error(err.message);
        } finally {
            setSavingInfo(false);
        }
    };

    const handlePasswordSubmit = async (e) => {
        e.preventDefault();
        if (!passwordForm.password) {
            toast.error('Vui lòng nhập mật khẩu hiện tại để đổi mật khẩu.');
            return;
        }
        if (!passwordForm.newPassword) {
            toast.error('Vui lòng nhập mật khẩu mới.');
            return;
        }

        const savedInfo = {
            name: profile?.name || infoForm.name,
            phone: profile?.phone || '',
            bio: profile?.bio || '',
        };
        const { error, value } = teacherProfileSchema.validate(
            { ...savedInfo, ...passwordForm },
            { abortEarly: true, stripUnknown: true }
        );
        if (error) {
            toast.error(error.details[0].message);
            return;
        }

        setSavingPassword(true);
        try {
            await submitProfileUpdate({
                name: value.name,
                phone: value.phone,
                bio: value.bio,
                password: value.password,
                newPassword: value.newPassword,
            });
            setPasswordForm(EMPTY_PASSWORD_FORM);
            setShowPasswords(false);
            toast.success('Đã cập nhật mật khẩu thành công!');
        } catch (err) {
            toast.error(err.message);
        } finally {
            setSavingPassword(false);
        }
    };

    if (loading) {
        return <TeacherState icon={Loader2} title="Đang tải hồ sơ giảng viên..." spinning />;
    }

    const rawAvatar = avatarPreview || profile?.avatarUrl || profile?.avatar;
    const avatarSrc = rawAvatar?.startsWith('/uploads') ? toBackendUrl(rawAvatar) : rawAvatar;
    const displayName = infoForm.name.trim() || profile?.name || user?.name || 'Chưa cập nhật';
    const displayEmail = profile?.email || user?.email || '';
    const assignedCourses = Array.isArray(profile?.assignedCourses) ? profile.assignedCourses : [];
    const teachingSummary = profile?.teachingSummary || {};
    const facultyDisplay = profile?.department
        || (profile?.facultyName
            ? [profile.facultyCode, profile.facultyName].filter(Boolean).join(' — ')
            : 'Khoa chuyên môn / Bộ môn đào tạo');
    const summaryMetrics = [
        { key: 'courses', label: 'Học phần phụ trách', value: Number(teachingSummary.coursesCount ?? assignedCourses.length ?? 0), Icon: BookOpen, tone: 'blue' },
        { key: 'classes', label: 'Lớp học phần', value: Number(teachingSummary.classesCount ?? 0), Icon: Layers, tone: 'indigo' },
        { key: 'students', label: 'Sinh viên theo học', value: Number(teachingSummary.studentsCount ?? 0), Icon: Users, tone: 'emerald' },
        { key: 'questions', label: 'Câu hỏi đóng góp', value: Number(teachingSummary.questionsCount ?? 0), Icon: FileSpreadsheet, tone: 'amber' },
    ];

    return (
        <div className="teacher-profile-page tp-page">
            <div className="teacher-heading">
                <div className="teacher-heading__intro">
                    <span className="teacher-heading__icon" aria-hidden="true">
                        <UserRound size={16} />
                    </span>
                    <div className="teacher-heading-text teacher-heading-text--portal-page">
                        <h2>Hồ sơ giảng viên</h2>
                        <p>Quản lý thông tin giảng viên, phân công học phần, ảnh đại diện và bảo mật tài khoản.</p>
                    </div>
                </div>
            </div>

            {/* ── Top Executive Identity & KPI Banner ── */}
            <section
                className={`tp-hero ${avatarDragging ? 'is-dragging' : ''}`}
                aria-label="Định danh giảng viên và thống kê học vụ"
                onDragEnter={handleAvatarDragEnter}
                onDragOver={handleAvatarDragEnter}
                onDragLeave={handleAvatarDragLeave}
                onDrop={handleAvatarDrop}
            >
                <div className="tp-hero__main">
                    <div className="tp-hero__identity">
                        <div className={`tp-avatar-wrap ${avatarUploading ? 'is-uploading' : ''}`}>
                            <div className="tp-avatar">
                                {avatarSrc ? (
                                    <img src={avatarSrc} alt="Ảnh đại diện giảng viên" />
                                ) : (
                                    <span>{getInitials(displayName)}</span>
                                )}
                                {avatarUploading && (
                                    <div className="tp-avatar__overlay" aria-live="polite">
                                        <strong>{avatarProgress}%</strong>
                                    </div>
                                )}
                            </div>
                            <button
                                type="button"
                                className="tp-avatar__camera"
                                onClick={() => avatarInputRef.current?.click()}
                                disabled={avatarUploading}
                                aria-label="Đổi ảnh đại diện"
                                title="Đổi ảnh đại diện"
                            >
                                {avatarUploading ? <Loader2 size={14} className="teacher-spin" /> : <Camera size={14} />}
                            </button>
                            <input
                                ref={avatarInputRef}
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                onChange={handleAvatarSelect}
                                hidden
                            />
                        </div>

                        <div className="tp-identity-copy">
                            <div className="tp-identity-copy__title-row">
                                <h3>{displayName}</h3>
                                <span className="tp-role-pill">
                                    <GraduationCap size={13} aria-hidden="true" />
                                    Giảng viên Đại học
                                </span>
                            </div>

                            <div className="tp-identity-copy__meta">
                                {displayEmail && (
                                    <span>
                                        <Mail size={13} aria-hidden="true" />
                                        {displayEmail}
                                    </span>
                                )}
                                <span>
                                    <Building2 size={13} aria-hidden="true" />
                                    {facultyDisplay}
                                </span>
                                {profile?.joinDate && (
                                    <span>
                                        <CalendarDays size={13} aria-hidden="true" />
                                        Tham gia: {profile.joinDate}
                                    </span>
                                )}
                            </div>

                            <div className="tp-avatar-bar">
                                <button
                                    type="button"
                                    className="tp-upload-trigger"
                                    onClick={() => avatarInputRef.current?.click()}
                                    disabled={avatarUploading}
                                >
                                    <Upload size={13} aria-hidden="true" />
                                    {avatarUploading ? `Đang tải lên (${avatarProgress}%)...` : 'Đổi ảnh đại diện'}
                                </button>
                                <span className="tp-avatar-bar__hint">
                                    Hoặc kéo thả ảnh trực tiếp vào đây (JPG, PNG, WebP · tối đa 2MB)
                                </span>
                            </div>
                        </div>
                    </div>

                    <div className="tp-hero__stats" aria-label="Chỉ số giảng dạy">
                        {summaryMetrics.map((metric) => {
                            const MetricIcon = metric.Icon;
                            return (
                                <div key={metric.key} className={`tp-stat-card is-${metric.tone}`}>
                                    <span className="tp-stat-card__icon" aria-hidden="true">
                                        <MetricIcon size={17} />
                                    </span>
                                    <div className="tp-stat-card__copy">
                                        <strong>{metric.value}</strong>
                                        <span>{metric.label}</span>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </section>

            {/* ── Segmented Navigation Tabs ── */}
            <nav className="tp-nav-tabs" role="tablist" aria-label="Phân mục hồ sơ giảng viên">
                {TABS.map((tab) => {
                    const TabIcon = tab.Icon;
                    const isActive = activeTab === tab.id;
                    return (
                        <button
                            key={tab.id}
                            type="button"
                            role="tab"
                            aria-selected={isActive}
                            className={`tp-nav-tab ${isActive ? 'is-active' : ''}`}
                            onClick={() => setActiveTab(tab.id)}
                        >
                            <TabIcon size={16} aria-hidden="true" />
                            <span>{tab.label}</span>
                            {tab.id === 'teaching' && (
                                <span className="tp-nav-tab__badge">{assignedCourses.length}</span>
                            )}
                            {tab.id === 'info' && infoDirty && (
                                <span className="tp-nav-tab__dirty-dot" title="Có thay đổi chưa lưu" />
                            )}
                        </button>
                    );
                })}
            </nav>

            {/* ── Tab Content Workspace ── */}
            <div className="tp-tab-workspace">
                {/* ── TAB 1: THÔNG TIN CÁ NHÂN ── */}
                {activeTab === 'info' && (
                    <div className="tp-tab-pane" role="tabpanel">
                        <form className="tp-card" onSubmit={handleInfoSubmit}>
                            <header className="tp-card__head">
                                <span className="tp-card__icon is-blue" aria-hidden="true">
                                    <UserRound size={17} />
                                </span>
                                <div className="tp-card__title">
                                    <h3>Thông tin cá nhân & Đơn vị công tác</h3>
                                    <p>Cập nhật thông tin liên hệ và giới thiệu chuyên môn hiển thị với sinh viên trong lớp học phần.</p>
                                </div>
                            </header>

                            <div className="tp-card__body">
                                <div className="tp-form-grid">
                                    <div className="tp-field">
                                        <label htmlFor="tp-name">Họ và tên giảng viên <b aria-hidden="true">*</b></label>
                                        <input
                                            id="tp-name"
                                            type="text"
                                            name="name"
                                            value={infoForm.name}
                                            onChange={handleInfoChange}
                                            placeholder="VD: ThS. Nguyễn Văn A"
                                            autoComplete="name"
                                        />
                                    </div>

                                    <div className="tp-field">
                                        <label htmlFor="tp-phone">Số điện thoại liên hệ</label>
                                        <input
                                            id="tp-phone"
                                            type="tel"
                                            name="phone"
                                            value={infoForm.phone}
                                            onChange={handleInfoChange}
                                            placeholder="09xxxxxxxx"
                                            autoComplete="tel"
                                        />
                                    </div>

                                    <div className="tp-field tp-field--readonly">
                                        <label htmlFor="tp-email">
                                            <span>Email công vụ</span>
                                            <small><Lock size={11} aria-hidden="true" /> Cố định</small>
                                        </label>
                                        <input
                                            id="tp-email"
                                            type="email"
                                            value={displayEmail}
                                            disabled
                                            readOnly
                                        />
                                    </div>

                                    <div className="tp-field tp-field--readonly">
                                        <label htmlFor="tp-faculty">
                                            <span>Khoa / Đơn vị chuyên môn</span>
                                            <small><Lock size={11} aria-hidden="true" /> Cố định</small>
                                        </label>
                                        <input
                                            id="tp-faculty"
                                            type="text"
                                            value={facultyDisplay}
                                            disabled
                                            readOnly
                                        />
                                    </div>

                                    <div className="tp-field tp-field--full">
                                        <label htmlFor="tp-bio">
                                            <span>Tiểu sử / Chuyên môn giảng dạy</span>
                                            <small className={infoForm.bio.length > BIO_MAX_LENGTH ? 'is-over' : ''}>
                                                {infoForm.bio.length}/{BIO_MAX_LENGTH} ký tự
                                            </small>
                                        </label>
                                        <textarea
                                            id="tp-bio"
                                            name="bio"
                                            value={infoForm.bio}
                                            onChange={handleInfoChange}
                                            rows="4"
                                            placeholder="Giới thiệu về bộ môn, hướng nghiên cứu và các học phần đang phụ trách..."
                                        />
                                    </div>
                                </div>

                                <div className="tp-notice-box">
                                    <Info size={16} aria-hidden="true" />
                                    <span>
                                        Thông tin định danh công vụ (Email và Khoa/Đơn vị) do Quản trị viên nhà trường quản lý để đảm bảo tính xác thực học thuật. Nếu cần cập nhật, vui lòng liên hệ Ban Đào tạo hoặc Quản trị hệ thống.
                                    </span>
                                </div>
                            </div>

                            <footer className="tp-card__foot">
                                <span className={`tp-dirty-indicator ${infoDirty ? 'is-dirty' : ''}`}>
                                    {infoDirty ? 'Có thay đổi chưa lưu' : 'Thông tin hồ sơ đã được đồng bộ'}
                                </span>
                                <div className="tp-card__actions">
                                    {infoDirty && (
                                        <button
                                            type="button"
                                            className="tp-btn tp-btn--secondary"
                                            onClick={() => syncInfoForm(profile)}
                                            disabled={savingInfo}
                                        >
                                            <RotateCcw size={14} aria-hidden="true" />
                                            Hoàn tác
                                        </button>
                                    )}
                                    <button type="submit" className="tp-btn tp-btn--primary" disabled={savingInfo}>
                                        {savingInfo ? <Loader2 size={14} className="teacher-spin" aria-hidden="true" /> : <Check size={14} aria-hidden="true" />}
                                        {savingInfo ? 'Đang lưu...' : 'Lưu hồ sơ'}
                                    </button>
                                </div>
                            </footer>
                        </form>
                    </div>
                )}

                {/* ── TAB 2: PHÂN CÔNG GIẢNG DẠY ── */}
                {activeTab === 'teaching' && (
                    <div className="tp-tab-pane" role="tabpanel">
                        <section className="tp-card" aria-label="Phân công giảng dạy">
                            <header className="tp-card__head">
                                <span className="tp-card__icon is-indigo" aria-hidden="true">
                                    <BookOpen size={17} />
                                </span>
                                <div className="tp-card__title">
                                    <h3>Phân công giảng dạy & Học phần phụ trách</h3>
                                    <p>Danh sách các học phần được giao phụ trách ra đề thi, quản lý lớp học phần và đo lường chuẩn đầu ra (CLO).</p>
                                </div>
                                <span className="tp-card__badge">{assignedCourses.length} học phần</span>
                            </header>

                            <div className="tp-card__body">
                                {assignedCourses.length > 0 ? (
                                    <div className="tp-course-list">
                                        {assignedCourses.map((course) => (
                                            <article
                                                key={`${course.id}-${course.semesterCode || 'default'}`}
                                                className="tp-course-card is-lead"
                                            >
                                                <div className="tp-course-card__header">
                                                    <div className="tp-course-card__tags">
                                                        <span className="tp-course-card__code">{course.code}</span>
                                                        {(Array.isArray(course.assignedRoles) && course.assignedRoles.length > 0
                                                            ? course.assignedRoles
                                                            : [course.role || 'instructor']
                                                        ).map((rKey) => {
                                                            const label = rKey === 'author'
                                                                ? 'Biên soạn ngân hàng'
                                                                : rKey === 'reviewer'
                                                                ? 'Phản biện câu hỏi'
                                                                : 'Giảng viên giảng dạy';
                                                            return (
                                                                <span key={rKey} className="tp-course-card__role is-lead">
                                                                    <GraduationCap size={12} aria-hidden="true" />
                                                                    {label}
                                                                </span>
                                                            );
                                                        })}
                                                    </div>
                                                    <h4>{course.name}</h4>
                                                </div>

                                                <div className="tp-course-card__details">
                                                    <div className="tp-course-card__meta-item">
                                                        <BookOpen size={14} aria-hidden="true" />
                                                        <span><strong>{course.credits || 3}</strong> tín chỉ</span>
                                                    </div>
                                                    <div className="tp-course-card__meta-item">
                                                        <Layers size={14} aria-hidden="true" />
                                                        <span><strong>{course.classesCount || 0}</strong> lớp đang mở</span>
                                                    </div>
                                                    {course.semesterCode && (
                                                        <div className="tp-course-card__meta-item">
                                                            <CalendarDays size={14} aria-hidden="true" />
                                                            <span>Học kỳ <strong>{course.semesterCode}</strong></span>
                                                        </div>
                                                    )}
                                                </div>
                                            </article>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="tp-empty-courses">
                                        <BookOpen size={24} aria-hidden="true" />
                                        <div>
                                            <strong>Chưa có phân công học phần nào</strong>
                                            <p>Các học phần được phân công phụ trách sẽ hiển thị tại đây khi Ban Đào tạo gán phân công.</p>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </section>
                    </div>
                )}

                {/* ── TAB 3: BẢO MẬT & PHIÊN ĐĂNG NHẬP ── */}
                {activeTab === 'security' && (
                    <div className="tp-tab-pane tp-tab-pane--stack" role="tabpanel">
                        <form className="tp-card" onSubmit={handlePasswordSubmit}>
                            <header className="tp-card__head">
                                <span className="tp-card__icon is-emerald" aria-hidden="true">
                                    <ShieldCheck size={17} />
                                </span>
                                <div className="tp-card__title">
                                    <h3>Bảo mật & Đổi mật khẩu tài khoản</h3>
                                    <p>Thay đổi mật khẩu định kỳ để bảo vệ ngân hàng đề thi và dữ liệu bảng điểm sinh viên.</p>
                                </div>
                                <button
                                    type="button"
                                    className="tp-btn tp-btn--ghost"
                                    onClick={() => setShowPasswords((current) => !current)}
                                    aria-pressed={showPasswords}
                                >
                                    {showPasswords ? <EyeOff size={14} aria-hidden="true" /> : <Eye size={14} aria-hidden="true" />}
                                    {showPasswords ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                                </button>
                            </header>

                            <div className="tp-card__body">
                                <div className="tp-form-grid">
                                    <div className="tp-field tp-field--full">
                                        <label htmlFor="tp-current-password">Mật khẩu hiện tại <b aria-hidden="true">*</b></label>
                                        <input
                                            id="tp-current-password"
                                            type={showPasswords ? 'text' : 'password'}
                                            name="password"
                                            value={passwordForm.password}
                                            onChange={handlePasswordChange}
                                            placeholder="Nhập mật khẩu hiện tại để xác thực..."
                                            autoComplete="current-password"
                                        />
                                    </div>

                                    <div className="tp-field">
                                        <label htmlFor="tp-new-password">Mật khẩu mới <b aria-hidden="true">*</b></label>
                                        <input
                                            id="tp-new-password"
                                            type={showPasswords ? 'text' : 'password'}
                                            name="newPassword"
                                            value={passwordForm.newPassword}
                                            onChange={handlePasswordChange}
                                            placeholder="Nhập mật khẩu mới..."
                                            autoComplete="new-password"
                                        />
                                    </div>

                                    <div className="tp-field">
                                        <label htmlFor="tp-confirm-password">Xác nhận mật khẩu mới <b aria-hidden="true">*</b></label>
                                        <input
                                            id="tp-confirm-password"
                                            type={showPasswords ? 'text' : 'password'}
                                            name="confirmPassword"
                                            value={passwordForm.confirmPassword}
                                            onChange={handlePasswordChange}
                                            placeholder="Nhập lại mật khẩu mới..."
                                            autoComplete="new-password"
                                        />
                                    </div>

                                    <div className="tp-field tp-field--full">
                                        <div className="tp-password-meter">
                                            <div className="tp-password-meter__head">
                                                <span>Độ an toàn mật khẩu:</span>
                                                <strong style={{ color: passwordStrength.color }}>{passwordStrength.label}</strong>
                                            </div>
                                            <div className="tp-password-meter__bars" aria-hidden="true">
                                                {[1, 2, 3, 4, 5].map((level) => (
                                                    <span
                                                        key={level}
                                                        style={{
                                                            background: level <= passwordStrength.score ? passwordStrength.color : '#e2e8f0',
                                                        }}
                                                    />
                                                ))}
                                            </div>
                                            <ul className="tp-password-rules">
                                                {passwordChecklist.map((item) => (
                                                    <li key={item.key} className={item.ok ? 'is-ok' : ''}>
                                                        <Check size={12} aria-hidden="true" />
                                                        <span>{item.label}</span>
                                                    </li>
                                                ))}
                                            </ul>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <footer className="tp-card__foot">
                                <span className="tp-dirty-indicator">
                                    <KeyRound size={13} aria-hidden="true" />
                                    Các phiên đăng nhập khác sẽ được yêu cầu đăng nhập lại sau khi đổi mật khẩu
                                </span>
                                <div className="tp-card__actions">
                                    <button
                                        type="submit"
                                        className="tp-btn tp-btn--primary"
                                        disabled={savingPassword}
                                    >
                                        {savingPassword ? <Loader2 size={14} className="teacher-spin" aria-hidden="true" /> : <KeyRound size={14} aria-hidden="true" />}
                                        {savingPassword ? 'Đang cập nhật...' : 'Cập nhật mật khẩu'}
                                    </button>
                                </div>
                            </footer>
                        </form>

                        <div className="tp-sessions-card">
                            <SessionManager />
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
