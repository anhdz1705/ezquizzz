import Joi from 'joi';
import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { resetPassword } from '@/features/auth/api/authApi';
import { useGuardedNavigate } from '@/shared/lib/useGuardedNavigate';
import { passwordField } from '@/shared/validation/passwordPolicy';
import { toast } from 'react-toastify';
import { Eye, EyeOff } from 'lucide-react';

export default function ResetPasswordPage() {
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [success, setSuccess] = useState(false);

    const navigate = useGuardedNavigate();
    const location = useLocation();
    const query = new URLSearchParams(location.search);
    const token = query.get('token');

    useEffect(() => {
        if (!token) {
            toast.error('Liên kết không hợp lệ hoặc đã hết hạn.');
        }
    }, [token]);

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!token) {
            toast.error('Token không tồn tại.');
            return;
        }

        const schema = Joi.object({
            password: passwordField,
            confirmPassword: Joi.any().valid(Joi.ref('password')).required().messages({
                'any.only': 'Mật khẩu xác nhận không khớp'
            })
        });

        const { error: validationError } = schema.validate({ password, confirmPassword });
        if (validationError) {
            toast.error(validationError.details[0].message);
            return;
        }

        setLoading(true);
        try {
            await resetPassword(token, password);
            toast.success('Đặt lại mật khẩu thành công!');
            setSuccess(true);
            setTimeout(() => navigate('/login'), 3000);
        } catch (err) {
            toast.error(err.message || 'Có lỗi xảy ra, vui lòng thử lại.');
        }
        setLoading(false);
    };

    const inputStyle = {
        width: '100%', padding: '13px 16px', fontSize: 14, color: '#1a1a2e',
        border: '1px solid #d1d5db', borderRadius: 10, outline: 'none',
        transition: 'border-color 0.2s, box-shadow 0.2s',
        fontFamily: "'Inter', sans-serif", boxSizing: 'border-box', background: '#fff',
    };

    if (success) {
        return (
            <div className="page-fade-in" style={{
                minHeight: 'calc(var(--app-vh, 100vh) - var(--app-nav-height, 61px))', display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontFamily: "'Inter', sans-serif", background: '#f8fafc', padding: '40px 20px',
            }}>
                <div style={{
                    maxWidth: 440, textAlign: 'center', background: '#fff', borderRadius: 20,
                    padding: '48px 36px', border: '1px solid #e2e8f0',
                    boxShadow: '0 4px 20px rgba(0,0,0,0.04)',
                }}>
                    <div style={{
                        width: 68, height: 68, borderRadius: '50%', margin: '0 auto 20px',
                        background: 'linear-gradient(135deg, #059669, #10b981)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        boxShadow: '0 4px 16px rgba(16,185,129,0.2)',
                    }}>
                        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
                    </div>
                    <h2 style={{ fontSize: 22, fontWeight: 700, color: '#1a1a2e', margin: '0 0 8px' }}>Thành công!</h2>
                    <p style={{ fontSize: 15, color: '#64748b', lineHeight: 1.7, margin: '0 0 24px' }}>
                        Mật khẩu của bạn đã được thay đổi thành công. Hệ thống sẽ tự động chuyển sang trang đăng nhập sau vài giây.
                    </p>
                    <Link to="/login" style={{
                        display: 'inline-block', padding: '12px 32px', borderRadius: 10, fontSize: 14, fontWeight: 600,
                        background: 'linear-gradient(90deg, #3E65FE, #D23CFF)', color: '#fff',
                        textDecoration: 'none', boxShadow: '0 4px 12px rgba(62,101,254,0.3)',
                    }}>Đăng nhập ngay</Link>
                </div>
            </div>
        );
    }

    return (
        <div className="page-fade-in" style={{
            minHeight: 'calc(var(--app-vh, 100vh) - var(--app-nav-height, 61px))', display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontFamily: "'Inter', sans-serif", background: '#f8fafc', padding: '40px 20px',
        }}>
            <div style={{ width: '100%', maxWidth: 420 }}>
                <div style={{ textAlign: 'center', marginBottom: 32 }}>
                    <h1 style={{ fontSize: 26, fontWeight: 800, color: '#1a1a2e', margin: '0 0 8px' }}>Đặt lại mật khẩu</h1>
                    <p style={{ fontSize: 14, color: '#94a3b8' }}>Vui lòng nhập mật khẩu mới của bạn</p>
                </div>

                <div style={{
                    background: '#fff', borderRadius: 16, padding: '32px 28px',
                    border: '1px solid #e2e8f0', boxShadow: '0 4px 20px rgba(0,0,0,0.02)',
                }}>

                    <form onSubmit={handleSubmit}>
                        <div style={{ marginBottom: 18 }}>
                            <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#374151', marginBottom: 6 }}>Mật khẩu mới</label>
                            <div style={{ position: 'relative' }}>
                                <input type={showPassword ? 'text' : 'password'} placeholder="Tối thiểu 8 ký tự (chữ & số)"
                                    value={password} onChange={e => setPassword(e.target.value)}
                                    style={{ ...inputStyle, paddingRight: 42 }}
                                    onFocus={e => { e.target.style.borderColor = '#3E65FE'; e.target.style.boxShadow = '0 0 0 3px rgba(62,101,254,0.1)'; }}
                                    onBlur={e => { e.target.style.borderColor = '#d1d5db'; e.target.style.boxShadow = 'none'; }}
                                />
                                <button type="button" onClick={() => setShowPassword(!showPassword)}
                                    style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}
                                    aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}>
                                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                                </button>
                            </div>
                        </div>

                        <div style={{ marginBottom: 28 }}>
                            <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#374151', marginBottom: 6 }}>Xác nhận mật khẩu</label>
                            <div style={{ position: 'relative' }}>
                                <input type={showConfirmPassword ? 'text' : 'password'} placeholder="Nhập lại mật khẩu mới"
                                    value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)}
                                    style={{ ...inputStyle, paddingRight: 42 }}
                                    onFocus={e => { e.target.style.borderColor = '#3E65FE'; e.target.style.boxShadow = '0 0 0 3px rgba(62,101,254,0.1)'; }}
                                    onBlur={e => { e.target.style.borderColor = '#d1d5db'; e.target.style.boxShadow = 'none'; }}
                                />
                                <button type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                    style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}
                                    aria-label={showConfirmPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}>
                                    {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                                </button>
                            </div>
                        </div>

                        <button type="submit" disabled={loading || !token} style={{
                            width: '100%', padding: '13px 0', fontSize: 15, fontWeight: 600,
                            color: '#fff', border: 'none', borderRadius: 10, cursor: 'pointer',
                            background: loading || !token ? '#c7d2fe' : 'linear-gradient(90deg, #3E65FE, #D23CFF)',
                            transition: 'all 0.25s', fontFamily: "'Inter', sans-serif",
                            boxShadow: loading || !token ? 'none' : '0 4px 12px rgba(62,101,254,0.25)',
                        }}>
                            {loading ? 'Đang cập nhật...' : 'Cập nhật mật khẩu'}
                        </button>
                    </form>
                </div>
            </div>
        </div>
    );
}



