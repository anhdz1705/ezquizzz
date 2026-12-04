import { useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '@/features/auth';
import { useGuardedNavigate } from '@/shared/lib/useGuardedNavigate';
import Joi from 'joi';
export default function AdminLoginPage() {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const [challengeToken, setChallengeToken] = useState('');
    const [totpCode, setTotpCode] = useState('');
    const submitInFlightRef = useRef(false);
    const navigate = useGuardedNavigate();
    const location = useLocation();
    const { login, verifyAdminTwoFactor } = useAuth();

    const getRedirectPath = () => {
        const from = location.state?.from;
        return typeof from === 'string' && from.startsWith('/admin') ? from : '/admin/dashboard';
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (submitInFlightRef.current) return;
        setError('');
        if (challengeToken) {
            if (!/^\d{6}$/.test(totpCode)) {
                setError('Vui lòng nhập mã xác thực gồm 6 chữ số.');
                return;
            }
            submitInFlightRef.current = true;
            setLoading(true);
            try {
                await verifyAdminTwoFactor(challengeToken, totpCode);
                navigate(getRedirectPath(), { replace: true });
            } catch (err) {
                setError(err.message || 'Mã xác thực không hợp lệ.');
            } finally {
                submitInFlightRef.current = false;
                setLoading(false);
            }
            return;
        }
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
        submitInFlightRef.current = true;
        setLoading(true);
        try {
            const result = await login(email, password, 'admin');
            if (result?.requiresTwoFactor) {
                setChallengeToken(result.challengeToken);
                setTotpCode('');
                return;
            }
            navigate(getRedirectPath(), { replace: true });
        } catch (err) {
            setError(err.message || 'Thông tin đăng nhập không chính xác');
        } finally {
            submitInFlightRef.current = false;
            setLoading(false);
        }
    };

    const inputStyle = {
        width: '100%', padding: '12px 16px', fontSize: 14, color: '#1a1a2e',
        border: '1px solid #d1d5db', borderRadius: 10, outline: 'none',
        transition: 'border-color 0.2s, box-shadow 0.2s',
        fontFamily: "'Inter', sans-serif", boxSizing: 'border-box', background: '#fff',
    };
    const focusInput = (e) => { e.target.style.borderColor = '#3E65FE'; e.target.style.boxShadow = '0 0 0 3px rgba(62,101,254,0.1)'; };
    const blurInput = (e) => { e.target.style.borderColor = '#d1d5db'; e.target.style.boxShadow = 'none'; };

    return (
        <div className="page-fade-in" style={{
            minHeight: 'calc(var(--app-vh, 100vh) - var(--app-nav-height, 61px))', fontFamily: "'Inter', sans-serif",
            background: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'center',
            padding: '40px 20px',
        }}>
            <div style={{ width: '100%', maxWidth: 420 }}>
                <div style={{ textAlign: 'center', marginBottom: 32 }}>
                    <h1 style={{ fontSize: 22, fontWeight: 700, color: '#1a1a2e', margin: '0 0 6px' }}>Quản trị hệ thống</h1>
                    <p style={{ fontSize: 13, color: '#94a3b8', margin: 0 }}>Đăng nhập để truy cập bảng điều khiển Phòng Đào tạo &amp; Khảo thí</p>
                </div>

                <div style={{
                    background: '#fff', borderRadius: 16, padding: '32px 28px',
                    border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(0,0,0,0.04), 0 4px 16px rgba(0,0,0,0.02)',
                }}>
                    {error && (
                        <div className="animate-slide-down" style={{
                            background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', fontSize: 13, fontWeight: 500,
                            padding: '10px 14px', borderRadius: 8, marginBottom: 20, display: 'flex', alignItems: 'center', gap: 8,
                        }}>
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /><path d="M12 8v4m0 4h.01" /></svg>
                            {error}
                        </div>
                    )}

                    <form onSubmit={handleSubmit}>
                        <div style={{ marginBottom: 18 }}>
                            <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#374151', marginBottom: 6 }}>Tài khoản quản trị</label>
                            <div style={{ position: 'relative' }}>
                                <svg style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" /><circle cx="12" cy="7" r="4" /></svg>
                                <input type="email" placeholder="admin@dau.edu.vn" value={email} onChange={e => setEmail(e.target.value)}
                                    style={{ ...inputStyle, paddingLeft: 42, background: challengeToken ? '#f1f5f9' : '#fff' }} disabled={Boolean(challengeToken)} onFocus={focusInput} onBlur={blurInput} />
                            </div>
                        </div>

                        <div style={{ marginBottom: 14 }}>
                            <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#374151', marginBottom: 6 }}>Mật khẩu</label>
                            <div style={{ position: 'relative' }}>
                                <svg style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /></svg>
                                <input type={showPassword ? 'text' : 'password'} placeholder="Nhập mật khẩu" value={password} onChange={e => setPassword(e.target.value)}
                                    style={{ ...inputStyle, paddingLeft: 42, paddingRight: 44, background: challengeToken ? '#f1f5f9' : '#fff' }} disabled={Boolean(challengeToken)} onFocus={focusInput} onBlur={blurInput} />
                                <button type="button" onClick={() => setShowPassword(!showPassword)}
                                    style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', padding: 4, display: 'flex', color: '#3E65FE' }}>
                                    {showPassword ? (
                                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24" /><line x1="1" y1="1" x2="23" y2="23" /></svg>
                                    ) : (
                                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></svg>
                                    )}
                                </button>
                            </div>
                        </div>

                        {challengeToken && (
                            <div style={{ marginBottom: 18 }}>
                                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#374151', marginBottom: 6 }}>
                                    Mã xác thực hai lớp
                                </label>
                                <input
                                    inputMode="numeric"
                                    autoComplete="one-time-code"
                                    placeholder="000000"
                                    value={totpCode}
                                    onChange={(event) => setTotpCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                                    style={{ ...inputStyle, textAlign: 'center', letterSpacing: '0.3em', fontSize: 18 }}
                                    autoFocus
                                />
                            </div>
                        )}

{challengeToken ? (
                            <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 18 }}>
                                <button
                                    type="button"
                                    onClick={() => { setChallengeToken(''); setTotpCode(''); setError(''); }}
                                    style={{ background: 'none', border: 'none', color: '#3E65FE', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}
                                >
                                    ← Quay lại nhập mật khẩu
                                </button>
                            </div>
                        ) : (
                            <div style={{ marginBottom: 20 }} />
                        )}

                        <button type="submit" disabled={loading || (challengeToken ? totpCode.length !== 6 : (!email || !password))} style={{
                            width: '100%', padding: '13px 0', fontSize: 15, fontWeight: 600, color: '#fff', border: 'none', borderRadius: 10, cursor: 'pointer',
                            background: (challengeToken ? totpCode.length !== 6 : (!email || !password)) ? '#c7d2fe' : 'linear-gradient(90deg, #3E65FE, #D23CFF)',
                            transition: 'all 0.25s', fontFamily: "'Inter', sans-serif",
                            boxShadow: (challengeToken ? totpCode.length !== 6 : (!email || !password)) ? 'none' : '0 2px 10px rgba(62,101,254,0.25)',
                            opacity: loading ? 0.7 : 1,
                        }}>
                            {loading ? 'Đang xác thực...' : challengeToken ? 'Xác nhận mã TOTP' : 'Đăng nhập'}
                        </button>
                    </form>
                </div>

                <div style={{ textAlign: 'center', marginTop: 20 }}>
                    <p style={{ fontSize: 12, color: '#94a3b8', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}>
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /></svg>
                        Khu vực bảo mật — Chỉ dành cho quản trị viên
                    </p>
                </div>
            </div>
        </div>
    );
}



