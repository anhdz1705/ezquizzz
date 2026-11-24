import { useState } from 'react';
import { toast } from 'react-toastify';
import { Lock, KeyRound, ShieldAlert, Check, Eye, EyeOff, LogOut } from 'lucide-react';
import { useAuth } from '../model/AuthContext';

export default function FirstTimePasswordModal() {
    const { user, changePassword, logout } = useAuth();
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showCurrent, setShowCurrent] = useState(false);
    const [showNew, setShowNew] = useState(false);
    const [showConfirm, setShowConfirm] = useState(false);
    const [loading, setLoading] = useState(false);

    const mustChange = Boolean(user?.must_change_password || user?.mustChangePassword);
    if (!user || !mustChange) {
        return null;
    }

    const hasMinLength = newPassword.length >= 8;
    const hasLetter = /[A-Za-z]/.test(newPassword);
    const hasNumber = /[0-9]/.test(newPassword);
    const isMatching = newPassword && newPassword === confirmPassword;
    const isValid = hasMinLength && hasLetter && hasNumber && isMatching && currentPassword;

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!isValid) return;

        setLoading(true);
        try {
            await changePassword(currentPassword, newPassword);
            toast.success('Thiết lập mật khẩu thành công! Chào mừng bạn vào hệ thống.');
        } catch (err) {
            toast.error(err.message || 'Không thể đổi mật khẩu. Vui lòng kiểm tra lại mật khẩu hiện tại.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div style={{
            position: 'fixed',
            inset: 0,
            zIndex: 99999,
            backgroundColor: 'rgba(15, 23, 42, 0.75)',
            backdropFilter: 'blur(8px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
            fontFamily: "'Inter', sans-serif",
            animation: 'fadeIn 0.25s ease-out',
        }}>
            <div style={{
                width: '100%',
                maxWidth: 480,
                backgroundColor: '#ffffff',
                borderRadius: 20,
                boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25), 0 0 0 1px rgba(226, 232, 240, 0.8)',
                overflow: 'hidden',
            }}>
                {/* Header banner */}
                <div style={{
                    background: 'linear-gradient(135deg, #3E65FE 0%, #6366F1 100%)',
                    padding: '24px 28px',
                    color: '#ffffff',
                    position: 'relative',
                }}>
                    <div style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        width: 48,
                        height: 48,
                        borderRadius: 12,
                        backgroundColor: 'rgba(255, 255, 255, 0.2)',
                        marginBottom: 12,
                        backdropFilter: 'blur(4px)',
                    }}>
                        <ShieldAlert size={26} color="#ffffff" />
                    </div>
                    <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, letterSpacing: '-0.02em' }}>
                        Thiết lập mật khẩu mới lần đầu
                    </h2>
                    <p style={{ margin: '6px 0 0', fontSize: 13, color: 'rgba(255, 255, 255, 0.85)', lineHeight: 1.5 }}>
                        Tài khoản <strong>{user.name}</strong> ({user.studentCode || user.student_code || user.email}) đang sử dụng mật khẩu tạm do Nhà trường cấp. Vui lòng đổi mật khẩu để bảo vệ thông tin học tập và thi cử.
                    </p>
                </div>

                {/* Form */}
                <form onSubmit={handleSubmit} style={{ padding: '24px 28px' }}>
                    {/* Current password */}
                    <div style={{ marginBottom: 16 }}>
                        <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#334155', marginBottom: 6 }}>
                            Mật khẩu hiện tại (mật khẩu tạm thời) <span style={{ color: '#ef4444' }}>*</span>
                        </label>
                        <div style={{ position: 'relative' }}>
                            <input
                                type={showCurrent ? 'text' : 'password'}
                                value={currentPassword}
                                onChange={(e) => setCurrentPassword(e.target.value)}
                                placeholder="Nhập mật khẩu bạn vừa đăng nhập..."
                                required
                                style={{
                                    width: '100%',
                                    padding: '11px 40px 11px 14px',
                                    fontSize: 14,
                                    borderRadius: 10,
                                    border: '1.5px solid #cbd5e1',
                                    outline: 'none',
                                    boxSizing: 'border-box',
                                    transition: 'border-color 0.2s',
                                }}
                                onFocus={(e) => (e.target.style.borderColor = '#3E65FE')}
                                onBlur={(e) => (e.target.style.borderColor = '#cbd5e1')}
                            />
                            <button
                                type="button"
                                onClick={() => setShowCurrent(!showCurrent)}
                                style={{
                                    position: 'absolute',
                                    right: 10,
                                    top: '50%',
                                    transform: 'translateY(-50%)',
                                    background: 'none',
                                    border: 'none',
                                    cursor: 'pointer',
                                    color: '#64748b',
                                    padding: 4,
                                }}
                            >
                                {showCurrent ? <EyeOff size={18} /> : <Eye size={18} />}
                            </button>
                        </div>
                    </div>

                    {/* New password */}
                    <div style={{ marginBottom: 16 }}>
                        <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#334155', marginBottom: 6 }}>
                            Mật khẩu mới của bạn <span style={{ color: '#ef4444' }}>*</span>
                        </label>
                        <div style={{ position: 'relative' }}>
                            <input
                                type={showNew ? 'text' : 'password'}
                                value={newPassword}
                                onChange={(e) => setNewPassword(e.target.value)}
                                placeholder="Nhập mật khẩu mới (tối thiểu 8 ký tự)..."
                                required
                                style={{
                                    width: '100%',
                                    padding: '11px 40px 11px 14px',
                                    fontSize: 14,
                                    borderRadius: 10,
                                    border: '1.5px solid #cbd5e1',
                                    outline: 'none',
                                    boxSizing: 'border-box',
                                    transition: 'border-color 0.2s',
                                }}
                                onFocus={(e) => (e.target.style.borderColor = '#3E65FE')}
                                onBlur={(e) => (e.target.style.borderColor = '#cbd5e1')}
                            />
                            <button
                                type="button"
                                onClick={() => setShowNew(!showNew)}
                                style={{
                                    position: 'absolute',
                                    right: 10,
                                    top: '50%',
                                    transform: 'translateY(-50%)',
                                    background: 'none',
                                    border: 'none',
                                    cursor: 'pointer',
                                    color: '#64748b',
                                    padding: 4,
                                }}
                            >
                                {showNew ? <EyeOff size={18} /> : <Eye size={18} />}
                            </button>
                        </div>
                    </div>

                    {/* Confirm password */}
                    <div style={{ marginBottom: 18 }}>
                        <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#334155', marginBottom: 6 }}>
                            Xác nhận mật khẩu mới <span style={{ color: '#ef4444' }}>*</span>
                        </label>
                        <div style={{ position: 'relative' }}>
                            <input
                                type={showConfirm ? 'text' : 'password'}
                                value={confirmPassword}
                                onChange={(e) => setConfirmPassword(e.target.value)}
                                placeholder="Nhập lại mật khẩu mới..."
                                required
                                style={{
                                    width: '100%',
                                    padding: '11px 40px 11px 14px',
                                    fontSize: 14,
                                    borderRadius: 10,
                                    border: '1.5px solid #cbd5e1',
                                    outline: 'none',
                                    boxSizing: 'border-box',
                                    transition: 'border-color 0.2s',
                                }}
                                onFocus={(e) => (e.target.style.borderColor = '#3E65FE')}
                                onBlur={(e) => (e.target.style.borderColor = '#cbd5e1')}
                            />
                            <button
                                type="button"
                                onClick={() => setShowConfirm(!showConfirm)}
                                style={{
                                    position: 'absolute',
                                    right: 10,
                                    top: '50%',
                                    transform: 'translateY(-50%)',
                                    background: 'none',
                                    border: 'none',
                                    cursor: 'pointer',
                                    color: '#64748b',
                                    padding: 4,
                                }}
                            >
                                {showConfirm ? <EyeOff size={18} /> : <Eye size={18} />}
                            </button>
                        </div>
                    </div>

                    {/* Policy checklist */}
                    <div style={{
                        backgroundColor: '#f8fafc',
                        border: '1px solid #e2e8f0',
                        borderRadius: 12,
                        padding: '12px 14px',
                        marginBottom: 20,
                        fontSize: 12,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                    }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: hasMinLength ? '#16a34a' : '#64748b' }}>
                            <Check size={14} color={hasMinLength ? '#16a34a' : '#cbd5e1'} strokeWidth={3} />
                            <span>Tối thiểu 8 ký tự</span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: (hasLetter && hasNumber) ? '#16a34a' : '#64748b' }}>
                            <Check size={14} color={(hasLetter && hasNumber) ? '#16a34a' : '#cbd5e1'} strokeWidth={3} />
                            <span>Chứa cả chữ cái và chữ số</span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: isMatching ? '#16a34a' : '#64748b' }}>
                            <Check size={14} color={isMatching ? '#16a34a' : '#cbd5e1'} strokeWidth={3} />
                            <span>Hai mật khẩu mới trùng khớp</span>
                        </div>
                    </div>

                    {/* Action buttons */}
                    <div style={{ display: 'flex', gap: 12 }}>
                        <button
                            type="button"
                            onClick={logout}
                            style={{
                                flex: '0 0 auto',
                                padding: '12px 16px',
                                border: '1px solid #e2e8f0',
                                backgroundColor: '#ffffff',
                                color: '#64748b',
                                borderRadius: 10,
                                fontSize: 14,
                                fontWeight: 600,
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                gap: 6,
                            }}
                        >
                            <LogOut size={16} />
                            <span>Đăng xuất</span>
                        </button>
                        <button
                            type="submit"
                            disabled={!isValid || loading}
                            style={{
                                flex: 1,
                                padding: '12px 20px',
                                border: 'none',
                                borderRadius: 10,
                                backgroundColor: isValid ? '#3E65FE' : '#94a3b8',
                                color: '#ffffff',
                                fontSize: 14,
                                fontWeight: 600,
                                cursor: isValid && !loading ? 'pointer' : 'not-allowed',
                                transition: 'all 0.2s',
                                boxShadow: isValid ? '0 4px 14px rgba(62, 101, 254, 0.35)' : 'none',
                            }}
                        >
                            {loading ? 'Đang cập nhật...' : 'Xác nhận & Vào hệ thống'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
