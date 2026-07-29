import Joi from 'joi';
import { GraduationCap, Sparkles, Users, BarChart3, Target } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '@/features/auth';
import { useGuardedNavigate } from '@/shared/lib/useGuardedNavigate';

export default function TeacherLoginPage() {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState('');
    const [verificationRequired, setVerificationRequired] = useState(false);
    const [loading, setLoading] = useState(false);
    const navigate = useGuardedNavigate();
    const location = useLocation();
    const { login } = useAuth();

    const getRedirectPath = () => {
        const from = location.state?.from;
        return typeof from === 'string' && from.startsWith('/teacher') ? from : '/teacher/dashboard';
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setVerificationRequired(false);
        const schema = Joi.object({
            email: Joi.string().email({ tlds: { allow: false } }).required().messages({
                'string.empty': 'Vui lòng nhập email',
                'string.email': 'Email không hợp lệ'
            }),
            password: Joi.string().min(6).required().messages({
                'string.empty': 'Vui lòng nhập mật khẩu',
                'string.min': 'Mật khẩu phải có ít nhất 6 ký tự'
            })
        });
        const { error: validationError } = schema.validate({ email, password });
        if (validationError) {
            setError(validationError.details[0].message);
            return;
        }
        setLoading(true);
        try {
            await login(email, password, 'teacher');
            navigate(getRedirectPath(), { replace: true });
        } catch (err) {
            setError(err.message || 'Email hoặc mật khẩu không đúng');
            setVerificationRequired(err.code === 'EMAIL_VERIFICATION_REQUIRED');
        }
        setLoading(false);
    };

    const inputStyle = {
        width: '100%', padding: '12px 16px', fontSize: 14, color: '#1a1a2e',
        border: '1px solid #d1d5db', borderRadius: 10, outline: 'none',
        transition: 'border-color 0.2s, box-shadow 0.2s',
        fontFamily: "'Inter', sans-serif", boxSizing: 'border-box', background: '#fff',
    };
    const focusInput = (e) => { e.target.style.borderColor = '#059669'; e.target.style.boxShadow = '0 0 0 3px rgba(5,150,105,0.1)'; };
    const blurInput = (e) => { e.target.style.borderColor = '#d1d5db'; e.target.style.boxShadow = 'none'; };

    return (
        <div style={{
            display: 'flex', flexDirection: 'row', minHeight: 'calc(100vh - 72px)',
            fontFamily: "'Inter', sans-serif", background: '#fff',
        }}>
            {/* ── Left Panel ── */}
            <div style={{
                flex: '0 0 55%', position: 'relative', overflow: 'hidden',
                background: 'linear-gradient(135deg, #059669 0%, #0d9488 40%, #0891b2 100%)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
            }} className="hidden-mobile">
                <div style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
                    <div style={{ position: 'absolute', top: '8%', left: '8%', width: 280, height: 280, borderRadius: '50%', background: 'rgba(255,255,255,0.06)' }} />
                    <div style={{ position: 'absolute', bottom: '12%', right: '8%', width: 200, height: 200, borderRadius: '50%', background: 'rgba(255,255,255,0.08)' }} />
                    <div style={{ position: 'absolute', inset: 0, opacity: 0.03, backgroundImage: 'radial-gradient(circle, #fff 1px, transparent 1px)', backgroundSize: '32px 32px' }} />
                </div>

                <div className="slide-in-left" style={{ position: 'relative', zIndex: 1, textAlign: 'center', padding: 40, maxWidth: 460 }}>
                    <div style={{
                        background: 'rgba(255,255,255,0.12)', backdropFilter: 'blur(20px)',
                        borderRadius: 20, padding: '32px 28px', border: '1px solid rgba(255,255,255,0.18)', marginBottom: 28,
                    }}>
                        <div style={{
                            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                            width: 64, height: 64, borderRadius: 16,
                            background: '#fff',
                            boxShadow: '0 8px 32px rgba(0,0,0,0.15)',
                            marginBottom: 20
                        }}>
                            <GraduationCap size={32} color="#0d9488" strokeWidth={2.5} />
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                            {[
                                { icon: <Sparkles size={20} color="#fbbf24" strokeWidth={2.5} />, text: 'Tạo đề thi nhanh với AI', desc: 'Nhập tài liệu, AI tạo đề' },
                                { icon: <Users size={20} color="#60a5fa" strokeWidth={2.5} />, text: 'Quản lý lớp Học', desc: 'Tạo lớp, giao bài tập' },
                                { icon: <BarChart3 size={20} color="#34d399" strokeWidth={2.5} />, text: 'Theo dõi kết quả sinh viên', desc: 'Biểu đồ & thống kê chi tiết' },
                                { icon: <Target size={20} color="#f87171" strokeWidth={2.5} />, text: 'Chấm điểm tự động', desc: 'Kết quả real-time' },
                            ].map((item, i) => (
                                <div key={i} style={{
                                    display: 'flex', alignItems: 'center', gap: 14,
                                    background: 'rgba(255,255,255,0.08)', borderRadius: 12,
                                    padding: '12px 16px', textAlign: 'left', transition: 'background 0.2s',
                                }}
                                    onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.15)'}
                                    onMouseLeave={e => e.currentTarget.style.background = 'rgba(255,255,255,0.08)'}
                                >
                                    <span style={{ width: 36, height: 36, borderRadius: 10, background: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, boxShadow: '0 4px 12px rgba(0,0,0,0.05)' }}>{item.icon}</span>
                                    <div>
                                        <div style={{ color: '#fff', fontSize: 14, fontWeight: 600 }}>{item.text}</div>
                                        <div style={{ color: 'rgba(255,255,255,0.8)', fontSize: 12, marginTop: 2 }}>{item.desc}</div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                    <h2 style={{ color: '#fff', fontSize: 24, fontWeight: 800, marginBottom: 8 }}>Không gian Giảng viên</h2>
                    <p style={{ color: 'rgba(255,255,255,0.7)', fontSize: 14, lineHeight: 1.6 }}>
                        Nền tảng hỗ trợ giảng viên tạo đề thi, quản lý lớp học và đánh giá sinh viên hiệu quả
                    </p>
                </div>
            </div>

            {/* ── Right: Login Form ── */}
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '40px 24px', background: '#fff' }}>
                <div className="slide-in-right" style={{ width: '100%', maxWidth: 400 }}>
                    {/* Badge */}
                    <div style={{
                        display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 14px', borderRadius: 50,
                        background: 'linear-gradient(90deg, rgba(5,150,105,0.08), rgba(13,148,136,0.08))', marginBottom: 20,
                    }}>
                        <span style={{ fontSize: 14 }}>🎓</span>
                        <span style={{ fontSize: 12, fontWeight: 600, backgroundImage: 'linear-gradient(90deg, #059669, #0891b2)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>Dành cho Giảng viên</span>
                    </div>

                    <h1 style={{ fontSize: 28, fontWeight: 800, color: '#1a1a2e', margin: '0 0 6px', letterSpacing: '-0.02em' }}>Đăng nhập</h1>
                    <p style={{ fontSize: 14, color: '#94a3b8', marginBottom: 28 }}>Đăng nhập để tiếp tục không gian làm việc của bạn</p>

                    {/* Error */}
                    {error && (
                        <div className="animate-slide-down" style={{
                            background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', fontSize: 13, fontWeight: 500,
                            padding: '10px 14px', borderRadius: 8, marginBottom: 16,
                        }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /><path d="M12 8v4m0 4h.01" /></svg>
                                <span>{error}</span>
                            </div>
                            {verificationRequired && (
                                <Link
                                    to={`/verify-email?email=${encodeURIComponent(email.trim())}`}
                                    style={{ display: 'inline-block', marginTop: 8, color: '#0f766e', fontWeight: 700 }}
                                >
                                    Gửi lại liên kết xác minh
                                </Link>
                            )}
                        </div>
                    )}

                    {/* Form */}
                    <form onSubmit={handleSubmit}>
                        <div style={{ marginBottom: 16 }}>
                            <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#374151', marginBottom: 6 }}>Email giảng viên</label>
                            <div style={{ position: 'relative' }}>
                                <svg style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="4" width="20" height="16" rx="2" /><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" /></svg>
                                <input type="email" placeholder="teacher@university.edu.vn" value={email} onChange={e => setEmail(e.target.value)}
                                    style={{ ...inputStyle, paddingLeft: 40 }} onFocus={focusInput} onBlur={blurInput} />
                            </div>
                        </div>

                        <div style={{ marginBottom: 12 }}>
                            <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#374151', marginBottom: 6 }}>Mật khẩu</label>
                            <div style={{ position: 'relative' }}>
                                <svg style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /></svg>
                                <input type={showPassword ? 'text' : 'password'} placeholder="Nhập mật khẩu" value={password} onChange={e => setPassword(e.target.value)}
                                    style={{ ...inputStyle, paddingLeft: 40, paddingRight: 44 }} onFocus={focusInput} onBlur={blurInput} />
                                <button type="button" onClick={() => setShowPassword(!showPassword)}
                                    style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', padding: 4, display: 'flex', color: '#059669' }}>
                                    {showPassword ? (
                                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24" /><line x1="1" y1="1" x2="23" y2="23" /></svg>
                                    ) : (
                                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></svg>
                                    )}
                                </button>
                            </div>
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', marginBottom: 22 }}>
                            <Link to="/forgot-password" style={{ background: 'none', border: 'none', color: '#059669', fontSize: 13, fontWeight: 600, textDecoration: 'none' }}>Quên mật khẩu?</Link>
                        </div>

                        <button type="submit" disabled={loading || !email || !password} style={{
                            width: '100%', padding: '13px 0', fontSize: 15, fontWeight: 600,
                            color: '#fff', border: 'none', borderRadius: 10, cursor: 'pointer',
                            background: (!email || !password) ? '#a7f3d0' : 'linear-gradient(90deg, #059669, #0891b2)',
                            transition: 'all 0.25s', fontFamily: "'Inter', sans-serif",
                            boxShadow: (!email || !password) ? 'none' : '0 2px 10px rgba(5,150,105,0.25)',
                            opacity: loading ? 0.7 : 1,
                        }}>
                            {loading ? 'Đang xử lý...' : 'Đăng nhập'}
                        </button>
                    </form>

                    {/* Direct teacher registration */}
                    <div style={{ borderTop: '1px solid #f1f5f9', margin: '24px 0 18px' }} />
                    <p style={{ textAlign: 'center', fontSize: 13, color: '#64748b', marginBottom: 14 }}>Chưa có tài khoản giảng viên?</p>
                    <Link to="/teacher/register" style={{
                        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, width: '100%', padding: '12px 0',
                        background: '#fff', border: '1px solid #d1d5db', borderRadius: 10, textDecoration: 'none', transition: 'all 0.2s',
                    }}
                        onMouseEnter={e => { e.currentTarget.style.borderColor = '#059669'; e.currentTarget.style.background = '#f0fdf4'; }}
                        onMouseLeave={e => { e.currentTarget.style.borderColor = '#d1d5db'; e.currentTarget.style.background = '#fff'; }}
                    >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#059669" strokeWidth="2"><path d="M22 2L11 13" /><path d="M22 2l-7 20-4-9-9-4 20-7z" /></svg>
                        <span style={{ fontSize: 14, fontWeight: 600, color: '#1a1a2e' }}>Tạo tài khoản Giảng viên</span>
                    </Link>
                    <p style={{ textAlign: 'center', fontSize: 13, color: '#94a3b8', marginTop: 14 }}>
                        Bạn là sinh viên?{' '}
                        <Link to="/login" style={{ color: '#3E65FE', fontWeight: 600, textDecoration: 'none' }}>Đăng nhập tại đây</Link>
                    </p>
                </div>
            </div>

            <style>{`@media (max-width: 768px) { .hidden-mobile { display: none !important; } }`}</style>
        </div>
    );
}



