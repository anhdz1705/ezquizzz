import Joi from 'joi';
import { BarChart3, BookOpen, CheckCircle2, KeyRound, ShieldCheck, Sparkles, Target } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '@/features/auth';
import { useGuardedNavigate } from '@/shared/lib/useGuardedNavigate';

export default function LoginPage() {
    const navigate = useGuardedNavigate();
    const location = useLocation();
    const { login } = useAuth();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [loginMode, setLoginMode] = useState(() => {
        const params = new URLSearchParams(location.search);
        return params.get('mode') === 'bypass_code' ? 'bypass_code' : 'password';
    });
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const getRedirectPath = () => {
        const storedRedirect = localStorage.getItem('ezquizzz_redirect_after_login');
        if (storedRedirect) {
            localStorage.removeItem('ezquizzz_redirect_after_login');
            return storedRedirect;
        }
        const from = location.state?.from;
        return typeof from === 'string' ? from : '/dashboard';
    };

    const handleModeSwitch = (mode) => {
        setLoginMode(mode);
        setPassword('');
        setError('');
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');

        const schema = loginMode === 'bypass_code'
            ? Joi.object({
                email: Joi.string().trim().required().messages({
                    'string.empty': 'Vui lòng nhập Mã số sinh viên (MSSV) hoặc Email',
                }),
                password: Joi.string().trim().pattern(/^\d{6}$/).required().messages({
                    'string.empty': 'Vui lòng nhập Mã cứu hộ 6 chữ số',
                    'string.pattern.base': 'Mã cứu hộ phòng thi phải gồm đúng 6 chữ số',
                }),
            })
            : Joi.object({
                email: Joi.string().trim().required().messages({
                    'string.empty': 'Vui lòng nhập Mã số sinh viên (MSSV) hoặc Email',
                }),
                password: Joi.string().min(6).required().messages({
                    'string.empty': 'Vui lòng nhập mật khẩu',
                    'string.min': 'Mật khẩu phải có ít nhất 6 ký tự',
                }),
            });

        const { error: validationError } = schema.validate({ email, password });
        if (validationError) {
            setError(validationError.details[0].message);
            return;
        }

        setLoading(true);
        try {
            await login(email, password.trim(), 'student', { loginMode });
            navigate(getRedirectPath(), { replace: true });
        } catch (err) {
            setError(
                err.message
                || (loginMode === 'bypass_code'
                    ? 'Mã cứu hộ phòng thi không hợp lệ hoặc đã hết hạn'
                    : 'Email hoặc mật khẩu không đúng')
            );
        }
        setLoading(false);
    };

    const inputStyle = {
        width: '100%', height: 44, padding: '0 16px', fontSize: 14, color: '#1a1a2e',
        border: '1px solid #d1d5db', borderRadius: 10, outline: 'none',
        transition: 'border-color 0.2s, box-shadow 0.2s',
        fontFamily: "'Inter', sans-serif", boxSizing: 'border-box', background: '#fff',
    };
    const focusInput = (e) => { e.target.style.borderColor = '#4f46e5'; e.target.style.boxShadow = '0 0 0 3px rgba(79,70,229,0.1)'; };
    const blurInput = (e) => { e.target.style.borderColor = '#d1d5db'; e.target.style.boxShadow = 'none'; };

    return (
        <div style={{
            display: 'flex', flexDirection: 'row', minHeight: 'calc(var(--app-vh, 100vh) - var(--app-nav-height, 61px))',
            fontFamily: "'Inter', sans-serif", background: '#fff',
        }}>
            {/* ── Left Panel ── */}
            <div style={{
                flex: '0 0 55%', position: 'relative', overflow: 'hidden',
                background: 'linear-gradient(135deg, #4f46e5 0%, #6366f1 40%, #7c3aed 100%)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
            }} className="hidden-mobile">
                <div style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
                    <div style={{ position: 'absolute', top: '8%', left: '8%', width: 280, height: 280, borderRadius: '50%', background: 'rgba(255,255,255,0.06)' }} />
                    <div style={{ position: 'absolute', bottom: '12%', right: '8%', width: 200, height: 200, borderRadius: '50%', background: 'rgba(255,255,255,0.08)' }} />
                    <div style={{ position: 'absolute', inset: 0, opacity: 0.03, backgroundImage: 'radial-gradient(circle, #fff 1px, transparent 1px)', backgroundSize: '32px 32px' }} />
                </div>

                <div className="slide-in-left" style={{ position: 'relative', zIndex: 1, textAlign: 'center', padding: '20px 28px', width: '100%', maxWidth: 540, boxSizing: 'border-box' }}>
                    <div style={{
                        background: 'rgba(255,255,255,0.12)', backdropFilter: 'blur(20px)',
                        borderRadius: 20, padding: '22px 20px', border: '1px solid rgba(255,255,255,0.18)', marginBottom: 16,
                    }}>
                        <div style={{
                            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                            width: 52, height: 52, borderRadius: 14,
                            background: '#fff',
                            boxShadow: '0 8px 24px rgba(0,0,0,0.14)',
                            marginBottom: 14
                        }}>
                            <BookOpen size={28} color="#4f46e5" strokeWidth={2.5} />
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                            {[
                                { icon: <CheckCircle2 size={19} color="#34d399" strokeWidth={2.5} />, text: 'Làm bài thi trực tuyến', desc: 'Giao diện mượt mà, tự động lưu bài và nộp tức thì' },
                                { icon: <Target size={19} color="#60a5fa" strokeWidth={2.5} />, text: 'Đánh giá chuẩn đầu ra (CLO)', desc: 'Theo dõi mức đạt năng lực từng học phần theo chuẩn OBE' },
                                { icon: <BarChart3 size={19} color="#fbbf24" strokeWidth={2.5} />, text: 'Bảng điểm Thang 10 & Đánh giá Rubric', desc: 'Xem chi tiết kết quả từng bài thi, in phiếu điểm và lịch sử nộp bài' },
                                { icon: <Sparkles size={19} color="#f472b6" strokeWidth={2.5} />, text: 'Phòng thi theo Lớp học phần', desc: 'Nhận đề thi chính thức và mã cứu hộ đổi máy từ giảng viên' },
                            ].map((item, i) => (
                                <div key={i} style={{
                                    display: 'flex', alignItems: 'center', gap: 14,
                                    background: 'rgba(255,255,255,0.08)', borderRadius: 12,
                                    padding: '10px 16px', textAlign: 'left', transition: 'background 0.2s',
                                }}
                                    onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.15)'}
                                    onMouseLeave={e => e.currentTarget.style.background = 'rgba(255,255,255,0.08)'}
                                >
                                    <span style={{ width: 36, height: 36, borderRadius: 10, background: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, boxShadow: '0 4px 12px rgba(0,0,0,0.05)' }}>{item.icon}</span>
                                    <div style={{ flex: 1, minWidth: 0 }}>
                                        <div style={{ color: '#fff', fontSize: 14, fontWeight: 600, lineHeight: 1.3 }}>{item.text}</div>
                                        <div style={{ color: 'rgba(255,255,255,0.82)', fontSize: 12.5, marginTop: 2, lineHeight: 1.35 }}>{item.desc}</div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                    <h2 style={{ color: '#fff', fontSize: 22, fontWeight: 800, margin: '0 0 6px' }}>Không gian Sinh viên</h2>
                    <p style={{ color: 'rgba(255,255,255,0.75)', fontSize: 13.5, lineHeight: 1.55, margin: 0 }}>
                        Hệ thống khảo thí và đánh giá kết quả học tập trực tuyến dành cho sinh viên
                    </p>
                </div>
            </div>

            {/* ── Right: Login Form ── */}
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '40px 24px', background: '#fff' }}>
                <div className="slide-in-right" style={{ width: '100%', maxWidth: 400 }}>
                    {/* Badge */}
                    <div style={{
                        display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 14px', borderRadius: 50,
                        background: 'linear-gradient(90deg, rgba(79,70,229,0.08), rgba(124,58,237,0.08))', marginBottom: 20,
                    }}>
                        <span style={{ fontSize: 14 }}>🎓</span>
                        <span style={{ fontSize: 12, fontWeight: 600, backgroundImage: 'linear-gradient(90deg, #4f46e5, #7c3aed)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
                            Dành cho Sinh viên
                        </span>
                    </div>

                    <h1 style={{ fontSize: 28, fontWeight: 800, color: '#1a1a2e', margin: '0 0 6px', letterSpacing: '-0.02em' }}>
                        Đăng nhập
                    </h1>
                    <p style={{ fontSize: 14, color: '#94a3b8', marginBottom: 18 }}>
                        Đăng nhập để vào phòng thi và xem kết quả học phần
                    </p>

                    {/* Mode Switcher: Mật khẩu cá nhân vs Mã cứu hộ phòng thi */}
                    <div
                        style={{
                            position: 'relative',
                            display: 'grid',
                            gridTemplateColumns: '1fr 1fr',
                            padding: 4,
                            background: '#f1f5f9',
                            borderRadius: 12,
                            marginBottom: 20,
                            border: '1px solid #e2e8f0',
                            height: 44,
                            boxSizing: 'border-box',
                        }}
                    >
                        {/* Sliding active pill background */}
                        <div
                            aria-hidden="true"
                            style={{
                                position: 'absolute',
                                top: 3,
                                bottom: 3,
                                left: 3,
                                width: 'calc(50% - 3px)',
                                borderRadius: 9,
                                background: '#ffffff',
                                boxShadow: '0 1px 4px rgba(15, 23, 42, 0.08), 0 0 0 1px rgba(79, 70, 229, 0.08)',
                                transform: loginMode === 'bypass_code' ? 'translateX(100%)' : 'translateX(0)',
                                transition: 'transform 0.22s cubic-bezier(0.22, 1, 0.36, 1)',
                                pointerEvents: 'none',
                            }}
                        />
                        <button
                            type="button"
                            onClick={() => handleModeSwitch('password')}
                            style={{
                                position: 'relative',
                                zIndex: 1,
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: 6,
                                padding: '0 10px',
                                borderRadius: 9,
                                border: 'none',
                                cursor: 'pointer',
                                fontSize: 12.5,
                                fontWeight: 700,
                                fontFamily: "'Inter', sans-serif",
                                background: 'transparent',
                                color: loginMode === 'password' ? '#4f46e5' : '#64748b',
                                transition: 'color 0.18s ease',
                            }}
                        >
                            <KeyRound size={14} />
                            <span>Mật khẩu cá nhân</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => handleModeSwitch('bypass_code')}
                            style={{
                                position: 'relative',
                                zIndex: 1,
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: 6,
                                padding: '0 10px',
                                borderRadius: 9,
                                border: 'none',
                                cursor: 'pointer',
                                fontSize: 12.5,
                                fontWeight: 700,
                                fontFamily: "'Inter', sans-serif",
                                background: 'transparent',
                                color: loginMode === 'bypass_code' ? '#4f46e5' : '#64748b',
                                transition: 'color 0.18s ease',
                            }}
                        >
                            <ShieldCheck size={14} />
                            <span>Mã cứu hộ phòng thi</span>
                        </button>
                    </div>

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
                        </div>
                    )}

                    {/* Form */}
                    <form onSubmit={handleSubmit}>
                        <div style={{ marginBottom: 16 }}>
                            <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#374151', marginBottom: 6, lineHeight: '20px', height: 20 }}>
                                Mã số sinh viên hoặc Email
                            </label>
                            <div style={{ position: 'relative', height: 44 }}>
                                <svg style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></svg>
                                <input
                                    type="text"
                                    placeholder="Nhập MSSV hoặc Email"
                                    value={email}
                                    onChange={e => setEmail(e.target.value)}
                                    style={{ ...inputStyle, paddingLeft: 40 }}
                                    onFocus={focusInput}
                                    onBlur={blurInput}
                                />
                            </div>
                        </div>

                        <div style={{ marginBottom: 12 }}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6, height: 20 }}>
                                <label style={{ fontSize: 13, fontWeight: 600, color: '#374151', lineHeight: '20px' }}>
                                    {loginMode === 'bypass_code' ? 'Mã cứu hộ phòng thi (6 chữ số)' : 'Mật khẩu'}
                                </label>
                                <span
                                    style={{
                                        fontSize: 11,
                                        fontWeight: 600,
                                        color: '#4f46e5',
                                        background: '#eef2ff',
                                        padding: '1px 7px',
                                        borderRadius: 999,
                                        opacity: loginMode === 'bypass_code' ? 1 : 0,
                                        transition: 'opacity 0.18s ease',
                                        pointerEvents: 'none',
                                    }}
                                >
                                    Hiệu lực 15 phút • Dùng 1 lần
                                </span>
                            </div>
                            <div style={{ position: 'relative', height: 44 }}>
                                <svg style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /></svg>
                                {loginMode === 'bypass_code' ? (
                                    <input
                                        type="text"
                                        inputMode="numeric"
                                        maxLength={6}
                                        placeholder="Nhập mã 6 chữ số (VD: 482910)"
                                        value={password}
                                        onChange={e => setPassword(e.target.value.replace(/\D/g, '').slice(0, 6))}
                                        style={{
                                            ...inputStyle,
                                            paddingLeft: 40,
                                            paddingRight: 16,
                                            fontFamily: password ? 'Consolas, monospace' : "'Inter', sans-serif",
                                            fontSize: password ? 15 : 14,
                                            fontWeight: password ? 700 : 400,
                                            letterSpacing: password ? 3 : 0,
                                        }}
                                        onFocus={focusInput}
                                        onBlur={blurInput}
                                    />
                                ) : (
                                    <>
                                        <input
                                            type={showPassword ? 'text' : 'password'}
                                            placeholder="Nhập mật khẩu"
                                            value={password}
                                            onChange={e => setPassword(e.target.value)}
                                            style={{ ...inputStyle, paddingLeft: 40, paddingRight: 44 }}
                                            onFocus={focusInput}
                                            onBlur={blurInput}
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowPassword(!showPassword)}
                                            style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', padding: 4, display: 'flex', color: '#4f46e5' }}
                                        >
                                            {showPassword ? (
                                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24" /><line x1="1" y1="1" x2="23" y2="23" /></svg>
                                            ) : (
                                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></svg>
                                            )}
                                        </button>
                                    </>
                                )}
                            </div>
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', height: 20, marginBottom: 22 }}>
                            <span style={{ fontSize: 12, color: '#64748b' }}>
                                {loginMode === 'bypass_code'
                                    ? 'Không làm thay đổi mật khẩu gốc'
                                    : 'Tài khoản dùng chung các học phần'}
                            </span>
                            <Link to="/forgot-password" style={{ background: 'none', border: 'none', color: '#4f46e5', fontSize: 13, fontWeight: 600, textDecoration: 'none' }}>Quên mật khẩu?</Link>
                        </div>

                        <button
                            type="submit"
                            disabled={loading || !email || !password}
                            style={{
                                width: '100%', height: 46, padding: 0, fontSize: 15, fontWeight: 600,
                                color: '#fff', border: 'none', borderRadius: 10, cursor: 'pointer',
                                background: (!email || !password) ? '#c7d2fe' : 'linear-gradient(90deg, #4f46e5, #7c3aed)',
                                transition: 'all 0.25s', fontFamily: "'Inter', sans-serif",
                                boxShadow: (!email || !password) ? 'none' : '0 2px 10px rgba(79,70,229,0.25)',
                                opacity: loading ? 0.7 : 1,
                            }}
                        >
                            {loading
                                ? 'Đang xử lý...'
                                : (loginMode === 'bypass_code' ? 'Vào phòng thi bằng Mã cứu hộ' : 'Đăng nhập')}
                        </button>
                    </form>

                    {/* Academic notice (fixed height so switching tabs never shifts layout) */}
                    <div style={{ borderTop: '1px solid #f1f5f9', margin: '24px 0 16px' }} />
                    <div style={{
                        height: 58,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '0 14px',
                        backgroundColor: '#eef2ff',
                        borderRadius: 10,
                        border: '1px solid #c7d2fe',
                        fontSize: 12.5,
                        color: '#3730a3',
                        lineHeight: 1.45,
                        textAlign: 'center',
                        boxSizing: 'border-box',
                    }}>
                        {loginMode === 'bypass_code' ? (
                            <span>
                                Nhập <strong>Mã cứu hộ 6 chữ số</strong> do Giảng viên coi thi cấp để vào phòng thi khẩn cấp.
                            </span>
                        ) : (
                            <span>
                                Tài khoản Sinh viên do Nhà trường / Giảng viên bộ môn cấp sẵn.
                            </span>
                        )}
                    </div>
                    <p style={{ textAlign: 'center', fontSize: 13, color: '#94a3b8', marginTop: 14 }}>
                        Bạn là giảng viên?{' '}
                        <Link to="/teacher/login" style={{ color: '#4f46e5', fontWeight: 600, textDecoration: 'none' }}>Đăng nhập tại đây</Link>
                    </p>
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
