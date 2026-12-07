import { useState } from 'react';
import { toast } from 'react-toastify';
import { KeyRound, X, RefreshCw, Copy, Check, AlertTriangle } from 'lucide-react';
import * as adminApi from '@/features/admin/api';

function generateRandomPassword() {
    const chars = 'abcdefghijkmnpqrstuvwxyz23456789';
    let rand = '';
    for (let i = 0; i < 6; i++) {
        rand += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return `KhaoThi#${rand}`;
}

export default function ResetPasswordModal({ user, isOpen, onClose, onResetCompleted }) {
    const [password, setPassword] = useState(generateRandomPassword());
    const [loading, setLoading] = useState(false);
    const [result, setResult] = useState(null);
    const [copied, setCopied] = useState(false);

    if (!isOpen || !user) return null;

    const handleCopy = () => {
        if (!result) return;
        const text = `Tài khoản: ${user.name} (${user.student_code || user.email})\n` +
            `Mật khẩu tạm thời mới: ${result.temporaryPassword}\n` +
            `Vui lòng đăng nhập và đổi mật khẩu mới.`;
        navigator.clipboard.writeText(text);
        setCopied(true);
        toast.info('Đã sao chép mật khẩu mới vào bộ nhớ tạm.');
        setTimeout(() => setCopied(false), 2500);
    };

    const handleReset = async (e) => {
        e.preventDefault();
        setLoading(true);

        try {
            const res = await adminApi.resetAdminUserPassword(user.id, password.trim());
            toast.success(res.message || 'Đã đặt lại mật khẩu.');
            setResult(res);
            if (onResetCompleted) onResetCompleted();
        } catch (err) {
            toast.error(err.message || 'Không thể đặt lại mật khẩu.');
        } finally {
            setLoading(false);
        }
    };

    const handleClose = () => {
        setResult(null);
        setPassword(generateRandomPassword());
        onClose();
    };

    return (
        <div style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9999,
            backgroundColor: 'rgba(15, 23, 42, 0.65)',
            backdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
            fontFamily: "'Inter', sans-serif",
        }}>
            <div style={{
                width: '100%',
                maxWidth: 480,
                backgroundColor: '#ffffff',
                borderRadius: 18,
                boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
                overflow: 'hidden',
            }}>
                {/* Header */}
                <div style={{
                    padding: '18px 24px',
                    borderBottom: '1px solid #e2e8f0',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div style={{
                            width: 36,
                            height: 36,
                            borderRadius: 10,
                            backgroundColor: '#fef3c7',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: '#d97706',
                        }}>
                            <KeyRound size={20} />
                        </div>
                        <div>
                            <h3 style={{ margin: 0, fontSize: 16.5, fontWeight: 700, color: '#0f172a' }}>
                                Đặt lại mật khẩu
                            </h3>
                            <span style={{ fontSize: 12.5, color: '#64748b' }}>
                                Cấp mật khẩu tạm thời cho {user.name}
                            </span>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={handleClose}
                        style={{
                            background: 'none',
                            border: 'none',
                            color: '#94a3b8',
                            cursor: 'pointer',
                            padding: 4,
                            borderRadius: 6,
                        }}
                    >
                        <X size={20} />
                    </button>
                </div>

                {/* Body */}
                <div style={{ padding: '20px 24px' }}>
                    {result ? (
                        <div style={{
                            backgroundColor: '#f0fdf4',
                            border: '1.5px solid #86efac',
                            borderRadius: 14,
                            padding: 18,
                            textAlign: 'center',
                        }}>
                            <div style={{
                                width: 40,
                                height: 40,
                                borderRadius: '50%',
                                backgroundColor: '#22c55e',
                                color: '#ffffff',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                margin: '0 auto 10px',
                            }}>
                                <Check size={22} strokeWidth={3} />
                            </div>
                            <h4 style={{ margin: '0 0 6px', fontSize: 15.5, fontWeight: 700, color: '#15803d' }}>
                                Đặt lại mật khẩu thành công!
                            </h4>
                            <p style={{ margin: '0 0 14px', fontSize: 12.5, color: '#166534' }}>
                                Người dùng sẽ bắt buộc đổi mật khẩu này ở lần đăng nhập tiếp theo.
                            </p>

                            <div style={{
                                backgroundColor: '#ffffff',
                                border: '1px solid #bbf7d0',
                                borderRadius: 10,
                                padding: 12,
                                textAlign: 'left',
                                fontSize: 13,
                                color: '#1f2937',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: 6,
                                marginBottom: 16,
                            }}>
                                <div><strong>Người dùng:</strong> {user.name} ({user.student_code || user.email})</div>
                                <div>
                                    <strong>Mật khẩu mới:</strong>{' '}
                                    <span style={{
                                        fontFamily: 'monospace',
                                        fontWeight: 700,
                                        fontSize: 14,
                                        color: '#d97706',
                                        backgroundColor: '#fef3c7',
                                        padding: '2px 8px',
                                        borderRadius: 6,
                                    }}>
                                        {result.temporaryPassword}
                                    </span>
                                </div>
                            </div>

                            <div style={{ display: 'flex', gap: 10 }}>
                                <button
                                    type="button"
                                    onClick={handleCopy}
                                    style={{
                                        flex: 1,
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        gap: 8,
                                        padding: '10px 16px',
                                        backgroundColor: '#16a34a',
                                        color: '#ffffff',
                                        border: 'none',
                                        borderRadius: 10,
                                        fontWeight: 600,
                                        fontSize: 13.5,
                                        cursor: 'pointer',
                                    }}
                                >
                                    {copied ? <Check size={16} /> : <Copy size={16} />}
                                    <span>{copied ? 'Đã sao chép!' : 'Sao chép mật khẩu'}</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={handleClose}
                                    style={{
                                        padding: '10px 18px',
                                        backgroundColor: '#ffffff',
                                        color: '#374151',
                                        border: '1px solid #d1d5db',
                                        borderRadius: 10,
                                        fontWeight: 600,
                                        fontSize: 13.5,
                                        cursor: 'pointer',
                                    }}
                                >
                                    Đóng
                                </button>
                            </div>
                        </div>
                    ) : (
                        <form onSubmit={handleReset}>
                            <div style={{
                                backgroundColor: '#fffbeb',
                                border: '1px solid #fde68a',
                                borderRadius: 10,
                                padding: '12px 14px',
                                display: 'flex',
                                gap: 10,
                                marginBottom: 16,
                                fontSize: 12.5,
                                color: '#92400e',
                                lineHeight: 1.5,
                            }}>
                                <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
                                <div>
                                    Thao tác này sẽ hủy tất cả các phiên đăng nhập hiện tại của <strong>{user.name}</strong>. Người dùng sẽ phải dùng mật khẩu mới này để đăng nhập lại và được yêu cầu đổi mật khẩu.
                                </div>
                            </div>

                            <div style={{ marginBottom: 18 }}>
                                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#334155', marginBottom: 6 }}>
                                    Mật khẩu tạm thời mới
                                </label>
                                <div style={{ display: 'flex', gap: 8 }}>
                                    <input
                                        type="text"
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        required
                                        style={{
                                            flex: 1,
                                            padding: '9px 12px',
                                            fontSize: 13.5,
                                            borderRadius: 8,
                                            border: '1px solid #cbd5e1',
                                            outline: 'none',
                                            fontFamily: 'monospace',
                                            fontWeight: 600,
                                            color: '#d97706',
                                            backgroundColor: '#f8fafc',
                                        }}
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setPassword(generateRandomPassword())}
                                        title="Đổi mật khẩu ngẫu nhiên khác"
                                        style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: 6,
                                            padding: '9px 12px',
                                            backgroundColor: '#f1f5f9',
                                            border: '1px solid #cbd5e1',
                                            borderRadius: 8,
                                            color: '#475569',
                                            fontSize: 13,
                                            fontWeight: 600,
                                            cursor: 'pointer',
                                        }}
                                    >
                                        <RefreshCw size={15} />
                                        <span>Đổi</span>
                                    </button>
                                </div>
                            </div>

                            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                                <button
                                    type="button"
                                    onClick={handleClose}
                                    style={{
                                        padding: '9px 16px',
                                        backgroundColor: '#ffffff',
                                        color: '#64748b',
                                        border: '1px solid #cbd5e1',
                                        borderRadius: 8,
                                        fontWeight: 600,
                                        fontSize: 13.5,
                                        cursor: 'pointer',
                                    }}
                                >
                                    Hủy
                                </button>
                                <button
                                    type="submit"
                                    disabled={loading || !password.trim()}
                                    style={{
                                        padding: '9px 20px',
                                        backgroundColor: '#d97706',
                                        color: '#ffffff',
                                        border: 'none',
                                        borderRadius: 8,
                                        fontWeight: 600,
                                        fontSize: 13.5,
                                        cursor: loading ? 'not-allowed' : 'pointer',
                                        opacity: loading ? 0.7 : 1,
                                    }}
                                >
                                    {loading ? 'Đang lưu...' : 'Xác nhận đặt lại'}
                                </button>
                            </div>
                        </form>
                    )}
                </div>
            </div>
        </div>
    );
}
