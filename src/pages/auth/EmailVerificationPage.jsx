import { useEffect, useRef, useState } from 'react';
import { ArrowRight, CheckCircle2, MailCheck, RefreshCw, ShieldCheck } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useAuth } from '@/features/auth';
import { resendEmailVerification } from '@/features/auth/api/authApi';
import { useGuardedNavigate } from '@/shared/lib/useGuardedNavigate';

export default function EmailVerificationPage() {
    const [searchParams] = useSearchParams();
    const navigate = useGuardedNavigate();
    const { verifyEmail } = useAuth();
    const verificationStarted = useRef(false);
    const token = searchParams.get('token') || '';
    const initialEmail = searchParams.get('email') || '';
    const [email, setEmail] = useState(initialEmail);
    const [status, setStatus] = useState(token ? 'verifying' : 'waiting');
    const [message, setMessage] = useState('');
    const [resending, setResending] = useState(false);

    useEffect(() => {
        if (!token || verificationStarted.current) return;
        verificationStarted.current = true;

        verifyEmail(token)
            .then(() => {
                setStatus('verified');
                window.setTimeout(() => navigate('/teacher/dashboard', { replace: true }), 900);
            })
            .catch((error) => {
                setStatus('error');
                setMessage(error.message || 'Liên kết xác minh không hợp lệ hoặc đã hết hạn.');
            });
    }, [navigate, token, verifyEmail]);

    const handleResend = async (event) => {
        event.preventDefault();
        if (!email.trim()) {
            toast.error('Vui lòng nhập email giảng viên.');
            return;
        }

        setResending(true);
        try {
            const response = await resendEmailVerification(email.trim());
            toast.success(response.message);
        } catch (error) {
            toast.error(error.message || 'Không thể gửi lại email xác minh.');
        } finally {
            setResending(false);
        }
    };

    const stateContent = {
        verifying: {
            icon: <RefreshCw size={30} className="verify-email-spin" />,
            title: 'Đang xác minh email',
            description: 'Vui lòng đợi trong giây lát. Hệ thống đang kiểm tra liên kết của bạn.',
        },
        verified: {
            icon: <CheckCircle2 size={32} />,
            title: 'Email đã được xác minh',
            description: 'Tài khoản giảng viên đã sẵn sàng. Bạn đang được chuyển đến Teacher Portal.',
        },
        error: {
            icon: <ShieldCheck size={32} />,
            title: 'Chưa thể xác minh',
            description: message,
        },
        waiting: {
            icon: <MailCheck size={32} />,
            title: 'Kiểm tra hộp thư của bạn',
            description: 'Mở email xác nhận và nhấn vào liên kết xác minh để kích hoạt Teacher Portal.',
        },
    }[status];

    return (
        <main style={{
            minHeight: 'calc(var(--app-vh, 100vh) - var(--app-nav-height, 61px))',
            display: 'grid',
            placeItems: 'center',
            padding: '40px 20px',
            background: '#f7faf9',
            fontFamily: "'Inter', sans-serif",
        }}>
            <section style={{
                width: '100%',
                maxWidth: 520,
                background: '#fff',
                border: '1px solid #dfe9e6',
                borderRadius: 8,
                boxShadow: '0 18px 50px rgba(15, 118, 110, 0.1)',
                overflow: 'hidden',
            }}>
                <div style={{ height: 6, background: '#0f766e' }} />
                <div style={{ padding: '34px 34px 30px' }}>
                    <div style={{
                        width: 58,
                        height: 58,
                        display: 'grid',
                        placeItems: 'center',
                        color: '#0f766e',
                        background: '#ecfdf5',
                        border: '1px solid #a7f3d0',
                        borderRadius: 8,
                        marginBottom: 22,
                    }}>
                        {stateContent.icon}
                    </div>
                    <h1 style={{ margin: 0, color: '#102a2a', fontSize: 25, lineHeight: 1.25 }}>
                        {stateContent.title}
                    </h1>
                    <p style={{ margin: '12px 0 0', color: '#526467', fontSize: 15, lineHeight: 1.7 }}>
                        {stateContent.description}
                    </p>

                    {(status === 'waiting' || status === 'error') && (
                        <form onSubmit={handleResend} style={{
                            marginTop: 26,
                            paddingTop: 24,
                            borderTop: '1px solid #e6eeec',
                        }}>
                            <label htmlFor="verification-email" style={{
                                display: 'block',
                                color: '#253b3d',
                                fontSize: 13,
                                fontWeight: 700,
                                marginBottom: 7,
                            }}>
                                Gửi lại liên kết xác minh
                            </label>
                            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                                <input
                                    id="verification-email"
                                    type="email"
                                    value={email}
                                    onChange={(event) => setEmail(event.target.value)}
                                    placeholder="teacher@example.com"
                                    style={{
                                        flex: '1 1 240px',
                                        minWidth: 0,
                                        height: 43,
                                        padding: '0 13px',
                                        border: '1px solid #cbd9d6',
                                        borderRadius: 7,
                                        color: '#153234',
                                        fontSize: 14,
                                        outlineColor: '#0f766e',
                                    }}
                                />
                                <button
                                    type="submit"
                                    disabled={resending}
                                    style={{
                                        height: 43,
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: 8,
                                        padding: '0 16px',
                                        border: 0,
                                        borderRadius: 7,
                                        background: '#0f766e',
                                        color: '#fff',
                                        fontWeight: 700,
                                        cursor: resending ? 'wait' : 'pointer',
                                        opacity: resending ? 0.7 : 1,
                                    }}
                                >
                                    <RefreshCw size={16} />
                                    {resending ? 'Đang gửi' : 'Gửi lại'}
                                </button>
                            </div>
                        </form>
                    )}

                    {status !== 'verifying' && status !== 'verified' && (
                        <Link to="/teacher/login" style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 7,
                            marginTop: 24,
                            color: '#0f766e',
                            textDecoration: 'none',
                            fontSize: 14,
                            fontWeight: 700,
                        }}>
                            Quay lại đăng nhập <ArrowRight size={16} />
                        </Link>
                    )}
                </div>
            </section>
            <style>{`
                @keyframes verify-email-rotate { to { transform: rotate(360deg); } }
                .verify-email-spin { animation: verify-email-rotate 1s linear infinite; }
            `}</style>
        </main>
    );
}
