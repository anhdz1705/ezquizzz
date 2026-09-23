import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '@/features/auth';
import { useGuardedNavigate } from '@/shared/lib/useGuardedNavigate';
import { forgotPassword as forgotPw } from '@/features/auth/api/authApi';
import Joi from 'joi';
import { useGoogleLogin } from '@react-oauth/google';
import { toast } from 'react-toastify';
import { BookOpen, CheckCircle2, BarChart3, Target } from 'lucide-react';
export default function LoginPage() {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const navigate = useGuardedNavigate();
    const location = useLocation();
    const { login, loginWithGoogle } = useAuth();

    const getRedirectPath = () => {
        const storedRedirect = localStorage.getItem('ezquizzz_redirect_after_login');
        if (storedRedirect) {
            localStorage.removeItem('ezquizzz_redirect_after_login');
            return storedRedirect;
        }
        const from = location.state?.from;
        return typeof from === 'string' ? from : '/dashboard';
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        const schema = Joi.object({
            email: Joi.string().email({ tlds: { allow: false } }).required().messages({
                'string.empty': 'Vui lòng nhập tài khoản hoặc email',
                'string.email': 'Email không hợp lệ'
            }),
            password: Joi.string().min(6).required().messages({
                'string.empty': 'Vui lòng nhập mật khẩu',
                'string.min': 'Mật khẩu phải có ít nhất 6 ký tự'
            })
        });

        const { error: validationError } = schema.validate({ email, password });
        if (validationError) {
            toast.error(validationError.details[0].message);
            return;
        }

        setLoading(true);
        try {
            await login(email, password);
            toast.success('Đăng nhập thành công');
            navigate(getRedirectPath(), { replace: true });
        } catch (err) {
            toast.error(err.message || 'Email hoặc mật khẩu không đúng');
        }
        setLoading(false);
    };

    const handleGoogleLogin = useGoogleLogin({
        // Backend xác thực access token qua tokeninfo và cần scope email để lấy
        // danh tính; khai báo tường minh để không phụ thuộc mặc định của Google.
        scope: 'openid email profile',
        onSuccess: async (tokenResponse) => {
            setLoading(true);
            try {
                await loginWithGoogle(tokenResponse.access_token);
                toast.success('Đăng nhập Google thành công');
                navigate(getRedirectPath(), { replace: true });
            } catch (err) {
                toast.error(err.message || 'Lỗi đăng nhập Google');
            }
            setLoading(false);
        },
        onError: () => {
            toast.error('Đăng nhập Google thất bại');
        }
    });

    return (
        <div style={{
            display: 'flex', flexDirection: 'row', minHeight: 'calc(100vh - 72px)',
            fontFamily: "'Inter', sans-serif", background: '#fff',
        }}>
            {/* Left: Illustration */}
            <div style={{
                flex: '0 0 55%', position: 'relative', overflow: 'hidden',
                background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}
                className="hidden-mobile"
            >
                {/* Floating shapes */}
                <div style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
                    <div style={{
                        position: 'absolute', top: '10%', left: '10%', width: 300, height: 300,
                        borderRadius: '50%', background: 'rgba(255,255,255,0.06)',
                    }} />
                    <div style={{
                        position: 'absolute', bottom: '15%', right: '10%', width: 200, height: 200,
                        borderRadius: '50%', background: 'rgba(255,255,255,0.08)',
                    }} />
                    <div style={{
                        position: 'absolute', top: '50%', left: '50%', width: 120, height: 120,
                        borderRadius: '50%', background: 'rgba(255,255,255,0.04)',
                        transform: 'translate(-50%, -50%)',
                    }} />
                </div>

                {/* Center content */}
                <div className="slide-in-left" style={{ position: 'relative', zIndex: 1, textAlign: 'center', padding: 40, maxWidth: 440 }}>
                    {/* Quiz preview card */}
                    <div style={{
                        background: 'rgba(255,255,255,0.15)', backdropFilter: 'blur(16px)',
                        borderRadius: 20, padding: '32px 28px', border: '1px solid rgba(255,255,255,0.2)',
                        marginBottom: 28,
                    }}>
                        <div style={{
                            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                            width: 64, height: 64, borderRadius: 16,
                            background: '#fff',
                            boxShadow: '0 8px 32px rgba(0,0,0,0.15)',
                            marginBottom: 20
                        }}>
                            <BookOpen size={32} color="#764ba2" strokeWidth={2.5} />
                        </div>
                        <div style={{
                            display: 'flex', flexDirection: 'column', gap: 12,
                        }}>
                            {[
                                { icon: <CheckCircle2 size={20} color="#4ade80" strokeWidth={2.5} />, text: 'Thi trắc nghiệm nhanh chóng' },
                                { icon: <BarChart3 size={20} color="#60a5fa" strokeWidth={2.5} />, text: 'Theo dõi tiến độ Học tập' },
                                { icon: <Target size={20} color="#f472b6" strokeWidth={2.5} />, text: 'Chấm điểm tự động' },
                            ].map((item, i) => (
                                <div key={i} style={{
                                    display: 'flex', alignItems: 'center', gap: 12,
                                    background: 'rgba(255,255,255,0.1)', borderRadius: 12,
                                    padding: '12px 16px', transition: 'background 0.2s',
                                }}
                                    onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.15)'}
                                    onMouseLeave={e => e.currentTarget.style.background = 'rgba(255,255,255,0.1)'}
                                >
                                    <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 36, height: 36, background: '#fff', borderRadius: 10, flexShrink: 0, boxShadow: '0 4px 12px rgba(0,0,0,0.05)' }}>{item.icon}</span>
                                    <span style={{ color: '#fff', fontSize: 14, fontWeight: 600, textAlign: 'left' }}>{item.text}</span>
                                </div>
                            ))}
                        </div>
                    </div>

                    <h2 style={{ color: '#fff', fontSize: 22, fontWeight: 700, marginBottom: 8 }}>
                        Chào mừng đến EZQuizz
                    </h2>
                    <p style={{ color: 'rgba(255,255,255,0.75)', fontSize: 14, lineHeight: 1.6 }}>
                        Luyện thi trắc nghiệm với hàng ngàn câu hỏi từ nhiều chủ đề khác nhau
                    </p>
                </div>
            </div>

            {/* Right: Form */}
            <div style={{
                flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center',
                padding: '40px 24px', background: '#fff',
            }}>
                <div className="slide-in-right" style={{ width: '100%', maxWidth: 400 }}>
                    <h1 style={{ fontSize: 26, fontWeight: 700, color: '#1a1a2e', margin: '0 0 28px' }}>
                        Đăng nhập
                    </h1>
                    <button type="button" onClick={handleGoogleLogin} disabled={loading} style={{
                        display: 'flex', alignItems: 'center', gap: 12, width: '100%', padding: '12px 20px',
                        background: 'linear-gradient(90deg, #3E65FE, #D23CFF)', color: '#fff', border: 'none',
                        borderRadius: 10, cursor: 'pointer', fontSize: 14, fontWeight: 600,
                        transition: 'transform 0.2s, box-shadow 0.2s', boxShadow: '0 2px 10px rgba(62,101,254,0.2)',
                    }}
                        onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-1px)'; e.currentTarget.style.boxShadow = '0 4px 16px rgba(62,101,254,0.3)'; }}
                        onMouseLeave={e => { e.currentTarget.style.transform = 'none'; e.currentTarget.style.boxShadow = '0 2px 10px rgba(62,101,254,0.2)'; }}
                    >
                        <div style={{ width: 32, height: 32, borderRadius: 8, background: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                            <svg width="18" height="18" viewBox="0 0 48 48">
                                <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                                <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                                <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                                <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                            </svg>
                        </div>
                        <span style={{ flex: 1, textAlign: 'center' }}>Đăng nhập bằng Google</span>
                    </button>

                    {/* Divider */}
                    <div style={{
                        display: 'flex', alignItems: 'center', gap: 12, margin: '24px 0',
                    }}>
                        <div style={{ flex: 1, height: 1, background: '#e2e8f0' }} />
                        <span style={{ fontSize: 13, color: '#94a3b8', fontWeight: 500 }}>hoặc tiếp tục với</span>
                        <div style={{ flex: 1, height: 1, background: '#e2e8f0' }} />
                    </div>


                    {/* Form */}
                    <form onSubmit={handleSubmit}>
                        {/* Email */}
                        <div style={{ marginBottom: 18 }}>
                            <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#374151', marginBottom: 6 }}>
                                Tài khoản đăng nhập
                            </label>
                            <input
                                type="email"
                                placeholder="Nhập tài khoản hoặc email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                style={{
                                    width: '100%', padding: '11px 14px', fontSize: 14, color: '#1a1a2e',
                                    border: '1px solid #d1d5db', borderRadius: 8, outline: 'none',
                                    transition: 'border-color 0.15s, box-shadow 0.15s',
                                    fontFamily: "'Inter', sans-serif", boxSizing: 'border-box',
                                }}
                                onFocus={e => { e.target.style.borderColor = '#3E65FE'; e.target.style.boxShadow = '0 0 0 3px rgba(62,101,254,0.1)'; }}
                                onBlur={e => { e.target.style.borderColor = '#d1d5db'; e.target.style.boxShadow = 'none'; }}
                            />
                        </div>

                        {/* Password */}
                        <div style={{ marginBottom: 10 }}>
                            <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#374151', marginBottom: 6 }}>Mật khẩu
                            </label>
                            <div style={{ position: 'relative' }}>
                                <input
                                    type={showPassword ? 'text' : 'password'}
                                    placeholder="Nhập mật khẩu của bạn"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    style={{
                                        width: '100%', padding: '11px 44px 11px 14px', fontSize: 14, color: '#1a1a2e',
                                        border: '1px solid #d1d5db', borderRadius: 8, outline: 'none',
                                        transition: 'border-color 0.15s, box-shadow 0.15s',
                                        fontFamily: "'Inter', sans-serif", boxSizing: 'border-box',
                                    }}
                                    onFocus={e => { e.target.style.borderColor = '#3E65FE'; e.target.style.boxShadow = '0 0 0 3px rgba(62,101,254,0.1)'; }}
                                    onBlur={e => { e.target.style.borderColor = '#d1d5db'; e.target.style.boxShadow = 'none'; }}
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    style={{
                                        position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)',
                                        background: 'none', border: 'none', cursor: 'pointer', padding: 4, display: 'flex',
                                        color: '#6366f1',
                                    }}
                                >
                                    {showPassword ? (
                                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                            <path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24" />
                                            <line x1="1" y1="1" x2="23" y2="23" />
                                        </svg>
                                    ) : (
                                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                                            <circle cx="12" cy="12" r="3" />
                                        </svg>
                                    )}
                                </button>
                            </div>
                        </div>

                        {/* Forgot password */}
                        <div style={{ textAlign: 'right', marginBottom: 20 }}>
                            <Link to="/forgot-password" style={{ color: '#3E65FE', fontSize: 13, fontWeight: 600, textDecoration: 'none' }}>Quên mật khẩu?</Link>
                        </div>

                        {/* Submit */}
                        <button
                            type="submit"
                            disabled={loading || !email || !password}
                            style={{
                                width: '100%', padding: '13px 0', fontSize: 15, fontWeight: 600,
                                color: '#fff', border: 'none', borderRadius: 10, cursor: 'pointer',
                                background: (!email || !password) ? '#c7d2fe' : 'linear-gradient(90deg, #3E65FE, #D23CFF)',
                                transition: 'all 0.2s', fontFamily: "'Inter', sans-serif",
                                boxShadow: (!email || !password) ? 'none' : '0 2px 10px rgba(62,101,254,0.25)',
                                opacity: loading ? 0.7 : 1,
                            }}
                        >
                            {loading ? 'Đang xử lý...' : 'Đăng nhập'}
                        </button>
                    </form>

                    {/* Register link */}
                    <p style={{ textAlign: 'center', fontSize: 13, color: '#94a3b8', marginTop: 24 }}>
                        Chưa có tài khoản?{' '}
                        <Link to="/register" style={{
                            color: '#3E65FE', fontWeight: 600, textDecoration: 'none',
                        }}>
                            Đăng ký miễn phí
                        </Link>
                    </p>

                    {/* Teacher login link */}
                    <div style={{ borderTop: '1px solid #f1f5f9', marginTop: 22, paddingTop: 18 }}>
                        <Link to="/teacher/login" style={{
                            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10,
                            width: '100%', padding: '12px 0',
                            background: '#fff', border: '1px solid #d1d5db', borderRadius: 10,
                            textDecoration: 'none', transition: 'all 0.2s', cursor: 'pointer',
                        }}
                            onMouseEnter={e => { e.currentTarget.style.borderColor = '#059669'; e.currentTarget.style.background = '#f0fdf4'; }}
                            onMouseLeave={e => { e.currentTarget.style.borderColor = '#d1d5db'; e.currentTarget.style.background = '#fff'; }}
                        >
                            <span style={{ fontSize: 18 }}>🎓</span>
                            <span style={{ fontSize: 14, fontWeight: 600, color: '#1a1a2e' }}>Đăng nhập với tư cách Giảng viên</span>
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2"><path d="M9 18l6-6-6-6" /></svg>
                        </Link>
                    </div>
                </div>
            </div>

            {/* responsive: hide left panel on mobile */}
            <style>{`
        @media (max-width: 768px) {
          .hidden-mobile { display: none !important; }
        }
      `}</style>
        </div>
    );
}



