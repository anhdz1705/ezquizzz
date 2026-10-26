import { useState, useEffect } from 'react';
import { X, KeyRound, Copy, Check, CheckCircle2, AlertTriangle, Loader2 } from 'lucide-react';
import { toast } from 'react-toastify';
import { resetClassStudentPassword } from '../api/classesApi';

export default function ResetStudentPasswordModal({
    isOpen,
    onClose,
    classId,
    student = null,
    onSuccess,
}) {
    const [submitting, setSubmitting] = useState(false);
    const [newPassword, setNewPassword] = useState(null);
    const [copied, setCopied] = useState(false);

    useEffect(() => {
        if (isOpen) {
            setNewPassword(null);
            setCopied(false);
            setSubmitting(false);
        }
    }, [isOpen]);

    if (!isOpen || !student) return null;

    const handleConfirmReset = async () => {
        setSubmitting(true);
        try {
            const res = await resetClassStudentPassword(classId, student.id);
            const generatedPass = res.student?.new_temporary_password || res.new_temporary_password;
            setNewPassword(generatedPass);
            toast.success(`Đã cấp mật khẩu tạm mới cho ${student.full_name}!`);
            if (onSuccess) onSuccess();
        } catch (err) {
            toast.error(err.message || 'Không thể đặt lại mật khẩu.');
        } finally {
            setSubmitting(false);
        }
    };

    const handleCopy = () => {
        if (!newPassword) return;
        navigator.clipboard.writeText(newPassword);
        setCopied(true);
        toast.info('Đã sao chép mật khẩu vào clipboard!');
        setTimeout(() => setCopied(false), 2500);
    };

    return (
        <div className="qform-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
            <div className="class-modal" style={{ maxWidth: 480 }} role="dialog" aria-modal="true">
                <div className="class-modal-head">
                    <div className="class-modal-head__info">
                        <div className="class-modal-head__icon" style={{ background: '#fef3c7', color: '#d97706' }}>
                            <KeyRound size={17} />
                        </div>
                        <div>
                            <h3>{newPassword ? 'Mật khẩu mới đã được cấp' : 'Đặt lại mật khẩu sinh viên'}</h3>
                            <p>Cấp lại quyền truy cập cho sinh viên trong lớp học phần.</p>
                        </div>
                    </div>
                    <button type="button" className="class-modal-close-btn" onClick={onClose} aria-label="Đóng">
                        <X size={17} />
                    </button>
                </div>

                <div className="class-modal-body" style={{ padding: '20px' }}>
                    {/* Student Info Card */}
                    <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 8, padding: '12px 14px', marginBottom: 16 }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                            <strong style={{ fontSize: 14, color: '#0f172a' }}>{student.full_name}</strong>
                            <span className="class-code-pill">{student.student_code}</span>
                        </div>
                        <p style={{ margin: 0, fontSize: 12, color: '#64748b' }}>
                            Email: <strong>{student.email}</strong> {student.cohort_class ? `• Lớp: ${student.cohort_class}` : ''}
                        </p>
                    </div>

                    {!newPassword ? (
                        <>
                            <div style={{ display: 'flex', gap: 10, padding: '12px', background: '#fffbeb', borderRadius: 8, border: '1px solid #fde68a', marginBottom: 16 }}>
                                <AlertTriangle size={18} style={{ color: '#d97706', flexShrink: 0, marginTop: 1 }} />
                                <div style={{ fontSize: 12.5, color: '#92400e', lineHeight: 1.5 }}>
                                    Hệ thống sẽ tạo ngẫu nhiên một <strong>mật khẩu tạm thời mới</strong> và tự động kích hoạt cờ <strong>bắt buộc đổi mật khẩu</strong> ở lần đăng nhập tiếp theo.
                                </div>
                            </div>
                            <p style={{ margin: 0, fontSize: 13, color: '#334155' }}>
                                Bạn có chắc chắn muốn đặt lại mật khẩu cho sinh viên này không?
                            </p>
                        </>
                    ) : (
                        <>
                            <div style={{ textAlign: 'center', marginBottom: 16 }}>
                                <div style={{ display: 'inline-flex', padding: 8, borderRadius: '50%', background: '#ecfdf5', color: '#059669', marginBottom: 8 }}>
                                    <CheckCircle2 size={28} />
                                </div>
                                <h4 style={{ margin: 0, fontSize: 15, color: '#0f172a', fontWeight: 700 }}>
                                    Mật khẩu tạm thời mới
                                </h4>
                                <p style={{ margin: '4px 0 0', fontSize: 12, color: '#64748b' }}>
                                    Bàn giao mật khẩu này cho sinh viên để đăng nhập vào hệ thống:
                                </p>
                            </div>

                            {/* Password Box */}
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: '#eff6ff', border: '2px dashed #93c5fd', borderRadius: 8, padding: '12px 16px', marginBottom: 14 }}>
                                <div>
                                    <span style={{ fontSize: 11, color: '#1e40af', fontWeight: 700, display: 'block', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                                        Mật khẩu tạm
                                    </span>
                                    <code style={{ fontSize: 20, fontWeight: 750, color: '#1d4ed8', fontFamily: 'Consolas, monospace', letterSpacing: 1.5 }}>
                                        {newPassword}
                                    </code>
                                </div>
                                <button
                                    type="button"
                                    className="class-btn class-btn--primary"
                                    onClick={handleCopy}
                                    style={{ height: 34, padding: '0 12px', fontSize: 12 }}
                                >
                                    {copied ? (
                                        <>
                                            <Check size={14} />
                                            <span>Đã sao chép</span>
                                        </>
                                    ) : (
                                        <>
                                            <Copy size={14} />
                                            <span>Sao chép</span>
                                        </>
                                    )}
                                </button>
                            </div>

                            <div style={{ padding: '10px 12px', background: '#f8fafc', borderRadius: 6, fontSize: 12, color: '#475569', lineHeight: 1.45 }}>
                                💡 <strong>Hướng dẫn cho sinh viên:</strong> Truy cập trang đăng nhập, điền MSSV (<code>{student.student_code}</code>) và mật khẩu tạm ở trên. Hệ thống sẽ yêu cầu thiết lập mật khẩu cá nhân mới trước khi vào làm bài thi.
                            </div>
                        </>
                    )}
                </div>

                <div className="class-modal-footer">
                    {!newPassword ? (
                        <>
                            <button
                                type="button"
                                className="class-btn class-btn--cancel"
                                onClick={onClose}
                                disabled={submitting}
                            >
                                Hủy bỏ
                            </button>
                            <button
                                type="button"
                                className="class-btn class-btn--primary"
                                onClick={handleConfirmReset}
                                disabled={submitting}
                            >
                                {submitting ? (
                                    <>
                                        <Loader2 size={14} className="spinning" />
                                        <span>Đang cấp mật khẩu...</span>
                                    </>
                                ) : (
                                    <>
                                        <KeyRound size={14} />
                                        <span>Xác nhận cấp lại mật khẩu</span>
                                    </>
                                )}
                            </button>
                        </>
                    ) : (
                        <button
                            type="button"
                            className="class-btn class-btn--primary"
                            onClick={onClose}
                            style={{ minWidth: 100 }}
                        >
                            Hoàn tất
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}
