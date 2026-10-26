import Joi from 'joi';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/features/auth';
import { useGuardedNavigate } from '@/shared/lib/useGuardedNavigate';
import { passwordField } from '@/shared/validation/passwordPolicy';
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
    const navigate = useGuardedNavigate();
    const { register } = useAuth();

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
            password: passwordField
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



