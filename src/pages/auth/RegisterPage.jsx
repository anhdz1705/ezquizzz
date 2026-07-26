import Joi from 'joi';
import { useGoogleLogin } from '@react-oauth/google';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/features/auth';
import { toast } from 'react-toastify';
import { BarChart3, GraduationCap, Lightbulb, LibraryBig, Rocket, Sparkles, Trophy, Users } from 'lucide-react';

export default function RegisterPage({ role = 'student' }) {
    const isTeacher = role === 'teacher';
    const theme = isTeacher ? {
        gradient: 'linear-gradient(135deg, #047857 0%, #0f766e 48%, #0e7490 100%)',
        accent: '#059669',
        accentSoft: '#d1fae5',
        accentShadow: 'rgba(5,150,105,0.25)',
        title: 'Tạo tài khoản Giảng viên',
        sideTitle: 'Mở không gian Giảng viên',
        sideCopy: 'Tạo đề thi, quản lý lớp học và theo dõi tiến độ sinh viên trên EZQuizz.',
        loginPath: '/teacher/login',
        loginLabel: 'Đăng nhập Giảng viên',
        icon: GraduationCap,
        features: [
            { icon: <Sparkles size={20} color="#fbbf24" strokeWidth={2.5} />, text: 'Tạo đề thi nhanh với AI' },
            { icon: <Users size={20} color="#60a5fa" strokeWidth={2.5} />, text: 'Quản lý lớp học tập trung' },
            { icon: <BarChart3 size={20} color="#34d399" strokeWidth={2.5} />, text: 'Theo dõi kết quả rõ ràng' },
        ],
    } : {
        gradient: 'linear-gradient(135deg, #3E65FE 0%, #D23CFF 100%)',
        accent: '#3E65FE',
        accentSoft: '#c7d2fe',
        accentShadow: 'rgba(62,101,254,0.25)',
        title: 'Tạo tài khoản',
        sideTitle: 'Tham gia cộng đồng Học tập',
        sideCopy: 'Hơn 200.000+ người dùng đã tin tưởng EZQuizz.',
        loginPath: '/login',
        loginLabel: 'Đăng nhập',
        icon: Rocket,
        features: [
            { icon: <Lightbulb size={20} color="#fbbf24" strokeWidth={2.5} />, text: 'Hoàn toàn miễn phí' },
            { icon: <LibraryBig size={20} color="#4ade80" strokeWidth={2.5} />, text: 'Hàng ngàn đề thi đa dạng' },
            { icon: <Trophy size={20} color="#f472b6" strokeWidth={2.5} />, text: 'Xếp hạng và chứng chỉ' },
        ],
    };
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();
    const { register, loginWithGoogle } = useAuth();

    const getPasswordStrength = (pw) => {
        if (!pw) return 0;
        let s = 0;
        if (pw.length >= 6) s++;
        if (pw.length >= 10) s++;
        if (/[A-Z]/.test(pw)) s++;
        if (/[0-9]/.test(pw)) s++;
        if (/[^A-Za-z0-9]/.test(pw)) s++;
        return s;
    };

    const strength = getPasswordStrength(password);
    const strengthLabels = ['', 'Rất yếu', 'Yếu', 'Trung bình', 'Mạnh', 'Rất mạnh'];
    const strengthColors = ['', '#ef4444', '#f97316', '#eab308', '#22c55e', '#15803d'];

    const handleSubmit = async (e) => {
        e.preventDefault();

        const schema = Joi.object({
            name: Joi.string().trim().min(2).max(100).required().messages({
                'string.empty': 'Vui lòng nhập Họ và tên',
                'string.min': 'Họ và tên phải có ít nhất 2 ký tự',
                'string.max': 'Họ và tên không được vượt quá 100 ký tự'
            }),
            email: Joi.string().email({ tlds: { allow: false } }).required().messages({
                'string.empty': 'Vui lòng nhập email',
                'string.email': 'Email không hợp lệ'
            }),
            password: Joi.string().min(6).required().messages({
                'string.empty': 'Vui lòng nhập mật khẩu',
                'string.min': 'Mật khẩu phải có ít nhất 6 ký tự'
            })
        });

        const { error: validationError } = schema.validate({ name, email, password });
        if (validationError) {
            toast.error(validationError.details[0].message);
            return;
        }

        if (!confirmPassword) { toast.error('Vui lòng xác nhận mật khẩu'); return; }
        if (password !== confirmPassword) { toast.error('Mật khẩu không khớp'); return; }

        setLoading(true);
        try {
            await register(name.trim(), email.trim(), password, role);
            toast.success(isTeacher ? 'Tài khoản đã được tạo. Hãy xác minh email.' : 'Chào mừng! Đăng ký thành công');
            navigate(isTeacher ? `/verify-email?email=${encodeURIComponent(email.trim())}` : '/dashboard');
        } catch (err) {
            toast.error(err.message || 'Đăng ký thất bại');
        }
        setLoading(false);
    };

    const handleGoogleRegister = useGoogleLogin({
        // Backend xác thực access token qua tokeninfo và cần scope email để lấy
        // danh tính; khai báo tường minh để không phụ thuộc mặc định của Google.
        scope: 'openid email profile',
        onSuccess: async (tokenResponse) => {
            setLoading(true);
            try {
                await loginWithGoogle(tokenResponse.access_token);
                toast.success('Đăng ký bằng Google thành công');
                navigate('/dashboard');
            } catch (err) {
                toast.error(err.message || 'Lỗi đăng ký Google');
            }
            setLoading(false);
        },
        onError: () => {
            toast.error('Đăng ký Google thất bại');
        }
    });

    const isComplete = Boolean(name && email && password && confirmPassword);

    const inputStyle = {
        width: '100%', padding: '11px 14px', fontSize: 14, color: '#1a1a2e',
        border: '1px solid #d1d5db', borderRadius: 8, outline: 'none',
        transition: 'border-color 0.15s, box-shadow 0.15s',
        fontFamily: "'Inter', sans-serif", boxSizing: 'border-box',
    };
    const focusInput = (e) => { e.target.style.borderColor = theme.accent; e.target.style.boxShadow = `0 0 0 3px ${theme.accentShadow}`; };
    const blurInput = (e) => { e.target.style.borderColor = '#d1d5db'; e.target.style.boxShadow = 'none'; };

    return (
        <div style={{
            display: 'flex', flexDirection: 'row', minHeight: 'calc(100vh - 72px)',
            fontFamily: "'Inter', sans-serif", background: '#fff',
        }}>
            {/* Left panel */}
            <div style={{
                flex: '0 0 55%', position: 'relative', overflow: 'hidden',
                background: theme.gradient,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
            }} className="hidden-mobile">
                <div style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
                    <div style={{ position: 'absolute', top: '8%', right: '15%', width: 250, height: 250, borderRadius: '50%', background: 'rgba(255,255,255,0.06)' }} />
                    <div style={{ position: 'absolute', bottom: '10%', left: '10%', width: 180, height: 180, borderRadius: '50%', background: 'rgba(255,255,255,0.08)' }} />
                </div>
                <div className="slide-in-left" style={{ position: 'relative', zIndex: 1, textAlign: 'center', padding: 40, maxWidth: 440 }}>
                    <div style={{
                        background: 'rgba(255,255,255,0.15)', backdropFilter: 'blur(16px)',
                        borderRadius: 20, padding: '32px 28px', border: '1px solid rgba(255,255,255,0.2)', marginBottom: 28,
                    }}>
                        <div style={{
                            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                            width: 64, height: 64, borderRadius: 16,
                            background: '#fff',
                            boxShadow: '0 8px 32px rgba(0,0,0,0.15)',
                            marginBottom: 20
                        }}>
                            <theme.icon size={32} color={theme.accent} strokeWidth={2.5} />
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                            {theme.features.map((item, i) => (
                                <div key={i} style={{
                                    display: 'flex', alignItems: 'center', gap: 12,
                                    background: 'rgba(255,255,255,0.1)', borderRadius: 12, padding: '12px 16px',
                                    transition: 'background 0.2s',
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
                    <h2 style={{ color: '#fff', fontSize: 22, fontWeight: 700, marginBottom: 8 }}>{theme.sideTitle}</h2>
                    <p style={{ color: 'rgba(255,255,255,0.75)', fontSize: 14, lineHeight: 1.6 }}>{theme.sideCopy}</p>
                </div>
            </div>

            {/* Right: Form */}
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '40px 24px', background: '#fff' }}>
                <div className="slide-in-right" style={{ width: '100%', maxWidth: 400 }}>
                    <h1 style={{ fontSize: 26, fontWeight: 700, color: '#1a1a2e', margin: '0 0 28px' }}>{theme.title}</h1>

                    {!isTeacher && <>
                        <button type="button" onClick={handleGoogleRegister} disabled={loading} style={{
                            display: 'flex', alignItems: 'center', gap: 12, width: '100%', padding: '12px 20px',
                            background: theme.gradient, color: '#fff', border: 'none',
                            borderRadius: 10, cursor: 'pointer', fontSize: 14, fontWeight: 600,
                            boxShadow: '0 2px 10px rgba(62,101,254,0.2)', transition: 'transform 0.2s, box-shadow 0.2s',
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
                            <span style={{ flex: 1, textAlign: 'center' }}>Đăng ký bằng Google</span>
                        </button>

                        <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '20px 0' }}>
                            <div style={{ flex: 1, height: 1, background: '#e2e8f0' }} />
                            <span style={{ fontSize: 13, color: '#94a3b8', fontWeight: 500 }}>hoặc tiếp tục với</span>
                            <div style={{ flex: 1, height: 1, background: '#e2e8f0' }} />
                        </div>
                    </>}

                    <form onSubmit={handleSubmit}>
                        <div style={{ marginBottom: 14 }}>
                            <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#374151', marginBottom: 6 }}>Họ và tên</label>
                            <input type="text" placeholder="Nguyễn Văn A" value={name} onChange={e => setName(e.target.value)}
                                style={inputStyle} onFocus={focusInput} onBlur={blurInput} />
                        </div>
                        <div style={{ marginBottom: 14 }}>
                            <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#374151', marginBottom: 6 }}>Email</label>
                            <input type="email" placeholder="teacher@university.edu.vn" value={email} onChange={e => setEmail(e.target.value)}
                                style={inputStyle} onFocus={focusInput} onBlur={blurInput} />
                        </div>
                        <div style={{ marginBottom: 14 }}>
                            <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#374151', marginBottom: 6 }}>Mật khẩu</label>
                            <div style={{ position: 'relative' }}>
                                <input type={showPassword ? 'text' : 'password'} placeholder="Tối thiểu 6 ký tự" value={password} onChange={e => setPassword(e.target.value)}
                                    style={{ ...inputStyle, paddingRight: 44 }} onFocus={focusInput} onBlur={blurInput} />
                                <button type="button" onClick={() => setShowPassword(!showPassword)}
                                    style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', padding: 4, display: 'flex', color: '#6366f1' }}>
                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></svg>
                                </button>
                            </div>
                            {password && (
                                <div style={{ marginTop: 8 }}>
                                    <div style={{ display: 'flex', gap: 4, height: 4, marginBottom: 4 }}>
                                        {[1, 2, 3, 4, 5].map((level) => (
                                            <div key={level} style={{
                                                flex: 1, borderRadius: 2,
                                                background: level <= strength ? strengthColors[strength] : '#e2e8f0',
                                                transition: 'all 0.3s'
                                            }} />
                                        ))}
                                    </div>
                                    <div style={{ fontSize: 11, color: strengthColors[strength], fontWeight: 600, textAlign: 'right' }}>
                                        Độ mạnh: {strengthLabels[strength]}
                                    </div>
                                </div>
                            )}
                        </div>
                        <div style={{ marginBottom: 20 }}>
                            <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#374151', marginBottom: 6 }}>Xác nhận mật khẩu</label>
                            <input type="password" placeholder="Nhập lại mật khẩu" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)}
                                style={inputStyle} onFocus={focusInput} onBlur={blurInput} />
                        </div>
                        <button type="submit" disabled={loading || !isComplete} style={{
                            width: '100%', padding: '13px 0', fontSize: 15, fontWeight: 600, color: '#fff', border: 'none',
                            borderRadius: 10, cursor: 'pointer', fontFamily: "'Inter', sans-serif",
                            background: !isComplete ? theme.accentSoft : theme.gradient,
                            boxShadow: !isComplete ? 'none' : `0 2px 10px ${theme.accentShadow}`,
                            transition: 'all 0.25s', opacity: loading ? 0.7 : 1,
                        }}>
                            {loading ? 'Đang xử lý...' : isTeacher ? 'Tạo tài khoản Giảng viên' : 'Đăng ký miễn phí'}
                        </button>
                    </form>

                    <p style={{ textAlign: 'center', fontSize: 13, color: '#94a3b8', marginTop: 20 }}>
                        Đã có tài khoản?{' '}
                        <Link to={theme.loginPath} style={{ color: theme.accent, fontWeight: 600, textDecoration: 'none' }}>{theme.loginLabel}</Link>
                    </p>
                </div>
            </div>

            <style>{`@media (max-width: 768px) { .hidden-mobile { display: none !important; } }`}</style>
        </div>
    );
}



