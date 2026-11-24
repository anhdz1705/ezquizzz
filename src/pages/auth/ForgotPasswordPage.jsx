import Joi from 'joi';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { forgotPassword } from '@/features/auth/api/authApi';
import { toast } from 'react-toastify';

export default function ForgotPasswordPage() {
    const [email, setEmail] = useState('');
    const [loading, setLoading] = useState(false);
    const [sent, setSent] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        const schema = Joi.object({
            email: Joi.string().email({ tlds: { allow: false } }).required().messages({
                'string.empty': 'Vui lòng nhập email',
                'string.email': 'Email không hợp lệ'
            })
        });
        const { error: validationError } = schema.validate({ email });
        if (validationError) {
            toast.error(validationError.details[0].message);
            return;
        }

        setLoading(true);
        try {
            await forgotPassword(email);
            toast.success('Gửi email thành công!');
            setSent(true);
        } catch (err) {
            toast.error(err.message || 'Lỗi gửi email');
        }
        setLoading(false);
    };

    const inputStyle = {
        width: '100%', padding: '14px 16px 14px 44px', fontSize: 14, color: '#1a1a2e',
        border: '1px solid #e2e8f0', borderRadius: 12, outline: 'none',
        transition: 'all 0.2s ease', background: '#fff',
    };

    if (sent) {
        return (
            <div className="page-fade-in" style={{
                minHeight: 'calc(100vh - 72px)', display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontFamily: "'Inter', sans-serif", background: 'linear-gradient(180deg, #F6F8FF 0%, #FFFFFF 100%)',
                padding: '20px'
            }}>
                <div style={{
                    maxWidth: 440, width: '100%', textAlign: 'center', background: '#fff', borderRadius: 24,
                    padding: '48px 32px', border: '1px solid #e2e8f0',
                    boxShadow: '0 10px 30px rgba(0,0,0,0.04)',
                }}>
                    <div style={{
                        width: 72, height: 72, borderRadius: '20px', margin: '0 auto 24px',
                        background: 'rgba(16, 185, 129, 0.1)', color: '#10b981',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}>
                        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>
                    </div>
                    <h2 style={{ fontSize: 24, fontWeight: 800, color: '#1a1a2e', margin: '0 0 12px' }}>Đã gửi email!</h2>
                    <p style={{ fontSize: 15, color: '#64748b', lineHeight: 1.6, margin: '0 0 32px' }}>
                        Chúng tôi đã gửi liên kết đặt lại mật khẩu đến <strong>{email}</strong>. Vui lòng kiểm tra hộp thư của bạn.
                    </p>
                    <Link to="/login" style={{
                        display: 'block', padding: '14px', borderRadius: 12, fontSize: 15, fontWeight: 600,
                        background: 'linear-gradient(90deg, #3E65FE, #D23CFF)', color: '#fff',
                        textDecoration: 'none', boxShadow: '0 4px 12px rgba(62,101,254,0.3)',
                        transition: 'transform 0.2s'
                    }}
                        onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-1px)'}
                        onMouseLeave={e => e.currentTarget.style.transform = 'none'}
                    >Quay lại đăng nhập</Link>
                </div>
            </div>
        );
    }

    return (
        <div className="page-fade-in" style={{
            minHeight: 'calc(100vh - 72px)', display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontFamily: "'Inter', sans-serif", background: 'linear-gradient(180deg, #F6F8FF 0%, #FFFFFF 100%)',
            padding: '20px'
        }}>
            <div style={{ width: '100%', maxWidth: 460, display: 'grid', gap: 22 }}>
                <Link to="/login" style={{
                    display: 'inline-flex', alignItems: 'center', gap: 8, color: '#64748b',
                    fontSize: 14, fontWeight: 500, textDecoration: 'none', justifySelf: 'start',
                    transition: 'color 0.2s'
                }}
                    onMouseEnter={e => e.currentTarget.style.color = '#3E65FE'}
                    onMouseLeave={e => e.currentTarget.style.color = '#64748b'}
                >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="19" y1="12" x2="5" y2="12"></line><polyline points="12 19 5 12 12 5"></polyline></svg>
                    Quay lại đăng nhập
                </Link>

                <div style={{
                    display: 'grid',
                    justifyItems: 'center',
                    gap: 14,
                    textAlign: 'center',
                    margin: '0 auto 6px',
                    maxWidth: 430,
                }}>
                    <div style={{
                        width: 56, height: 56, borderRadius: '16px', background: 'rgba(62, 101, 254, 0.1)',
                        color: '#3E65FE', display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}>
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
                    </div>
                    <h1 style={{ fontSize: 28, fontWeight: 800, color: '#1a1a2e', margin: 0 }}>Quên mật khẩu?</h1>
                    <p style={{ fontSize: 15, color: '#64748b', lineHeight: 1.6, margin: 0 }}>Nhập email đã đăng ký, chúng tôi sẽ gửi liên kết đặt lại mật khẩu cho bạn</p>
                </div>

                <div style={{
                    background: '#fff', borderRadius: 24, padding: '32px',
                    border: '1px solid #e2e8f0', boxShadow: '0 10px 30px rgba(0,0,0,0.02)',
                }}>
                    <form onSubmit={handleSubmit}>
                        <div style={{ marginBottom: 24 }}>
                            <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#374151', marginBottom: 8 }}>Địa chỉ email</label>
                            <div style={{ position: 'relative' }}>
                                <div style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }}>
                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path><polyline points="22,6 12,13 2,6"></polyline></svg>
                                </div>
                                <input type="email" placeholder="Ví dụ: giangvien@dau.edu.vn"
                                    value={email} onChange={e => setEmail(e.target.value)}
                                    style={inputStyle}
                                    onFocus={e => { e.target.style.borderColor = '#3E65FE'; e.target.style.boxShadow = '0 0 0 4px rgba(62,101,254,0.1)'; }}
                                    onBlur={e => { e.target.style.borderColor = '#e2e8f0'; e.target.style.boxShadow = 'none'; }}
                                />
                            </div>
                        </div>

                        <button type="submit" disabled={loading} style={{
                            width: '100%', padding: '14px', fontSize: 15, fontWeight: 600,
                            color: '#fff', border: 'none', borderRadius: 12, cursor: loading ? 'not-allowed' : 'pointer',
                            background: loading ? '#94a3b8' : 'linear-gradient(90deg, #3E65FE, #D23CFF)',
                            transition: 'all 0.25s', fontFamily: "'Inter', sans-serif",
                            boxShadow: loading ? 'none' : '0 4px 12px rgba(62,101,254,0.3)',
                        }}
                            onMouseEnter={e => !loading && (e.currentTarget.style.transform = 'translateY(-1px)')}
                            onMouseLeave={e => !loading && (e.currentTarget.style.transform = 'none')}
                        >
                            {loading ? 'Đang gửi...' : 'Gửi liên kết đặt lại'}
                        </button>
                    </form>
                </div>
            </div>
        </div>
    );
}



