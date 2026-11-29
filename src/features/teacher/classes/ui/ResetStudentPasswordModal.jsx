import { useState, useEffect } from 'react';
import { X, KeyRound, ShieldCheck, Copy, Check, CheckCircle2, AlertTriangle, Loader2, Clock } from 'lucide-react';
import { toast } from 'react-toastify';
import { resetClassStudentPassword } from '../api/classesApi';

export default function ResetStudentPasswordModal({
    isOpen,
    onClose,
    classId,
    student = null,
    onSuccess,
}) {
    const isActivated = Boolean(student?.is_linked && student?.must_change_password === false);
    const [selectedMode, setSelectedMode] = useState('bypass_code');
    const [submitting, setSubmitting] = useState(false);
    const [issueResult, setIssueResult] = useState(null);
    const [copied, setCopied] = useState(false);

    useEffect(() => {
        if (isOpen && student) {
            const activated = Boolean(student.is_linked && student.must_change_password === false);
            setSelectedMode(activated ? 'bypass_code' : 'initial_password');
            setIssueResult(null);
            setCopied(false);
            setSubmitting(false);
        }
    }, [isOpen, student]);

    if (!isOpen || !student) return null;

    const handleConfirmIssue = async () => {
        setSubmitting(true);
        try {
            const effectiveMode = isActivated ? 'bypass_code' : selectedMode;
            const res = await resetClassStudentPassword(classId, student.id, { mode: effectiveMode });
            const issuedMode = res.mode || effectiveMode;
            const codeOrPassword = issuedMode === 'bypass_code'
                ? (res.student?.bypass_code || res.bypass_code)
                : (res.student?.new_temporary_password || res.new_temporary_password);

            setIssueResult({
                mode: issuedMode,
                value: codeOrPassword,
                expiresInMinutes: res.student?.expires_in_minutes || 15,
            });

            if (issuedMode === 'bypass_code') {
                toast.success(`Đã cấp Mã cứu hộ phòng thi 1 lần cho ${student.full_name}!`);
            } else {
                toast.success(`Đã cấp lại mật khẩu khởi tạo cho ${student.full_name}!`);
            }
            if (onSuccess) onSuccess();
        } catch (err) {
            toast.error(err.message || 'Không thể xử lý yêu cầu hỗ trợ truy cập.');
        } finally {
            setSubmitting(false);
        }
    };

    const handleCopy = () => {
        if (!issueResult?.value) return;
        navigator.clipboard.writeText(issueResult.value);
        setCopied(true);
        toast.info(
            issueResult.mode === 'bypass_code'
                ? 'Đã sao chép Mã cứu hộ phòng thi vào clipboard!'
                : 'Đã sao chép mật khẩu khởi tạo vào clipboard!'
        );
        setTimeout(() => setCopied(false), 2500);
    };

    return (
        <div className="qform-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
            <div className="class-modal" style={{ maxWidth: 520 }} role="dialog" aria-modal="true">
                <div className="class-modal-head">
                    <div className="class-modal-head__info">
                        <div
                            className="class-modal-head__icon"
                            style={{
                                background: isActivated ? '#eef2ff' : '#fef3c7',
                                color: isActivated ? '#4f46e5' : '#d97706',
                            }}
                        >
                            {isActivated ? <ShieldCheck size={18} /> : <KeyRound size={17} />}
                        </div>
                        <div>
                            <h3>
                                {issueResult
                                    ? (issueResult.mode === 'bypass_code' ? 'Mã cứu hộ phòng thi đã sẵn sàng' : 'Mật khẩu khởi tạo mới đã được cấp')
                                    : (isActivated ? 'Cứu hộ truy cập phòng thi (1 lần)' : 'Hỗ trợ truy cập tài khoản sinh viên')}
                            </h3>
                            <p>
                                {isActivated
                                    ? 'Bảo vệ mật khẩu cá nhân dùng chung toàn hệ thống của sinh viên.'
                                    : 'Cấp lại mật khẩu khởi tạo hoặc mã cứu hộ phòng thi khẩn cấp.'}
                            </p>
                        </div>
                    </div>
                    <button type="button" className="class-modal-close-btn" onClick={onClose} aria-label="Đóng">
                        <X size={17} />
                    </button>
                </div>

                <div className="class-modal-body" style={{ padding: '20px' }}>
                    {/* Student Info Card */}
                    <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 10, padding: '12px 14px', marginBottom: 16 }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 6, flexWrap: 'wrap' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                <strong style={{ fontSize: 14, color: '#0f172a' }}>{student.full_name}</strong>
                                <span className="class-code-pill">{student.student_code}</span>
                            </div>
                            <span
                                style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 4,
                                    padding: '2px 8px',
                                    borderRadius: 999,
                                    fontSize: 11,
                                    fontWeight: 700,
                                    background: isActivated ? '#ecfdf5' : '#eff6ff',
                                    color: isActivated ? '#059669' : '#2563eb',
                                    border: `1px solid ${isActivated ? '#a7f3d0' : '#bfdbfe'}`,
                                }}
                            >
                                {isActivated ? <CheckCircle2 size={12} /> : <KeyRound size={11} />}
                                {isActivated ? 'Đã kích hoạt MK cá nhân' : 'Đang dùng MK khởi tạo'}
                            </span>
                        </div>
                        <p style={{ margin: 0, fontSize: 12, color: '#64748b' }}>
                            Email: <strong>{student.email}</strong> {student.cohort_class ? `• Lớp SH: ${student.cohort_class}` : ''}
                        </p>
                    </div>

                    {!issueResult ? (
                        isActivated ? (
                            <>
                                <div style={{ display: 'flex', gap: 10, padding: '13px 14px', background: '#eef2ff', borderRadius: 10, border: '1px solid #c7d2fe', marginBottom: 14 }}>
                                    <ShieldCheck size={19} style={{ color: '#4f46e5', flexShrink: 0, marginTop: 1 }} />
                                    <div style={{ fontSize: 12.5, color: '#312e81', lineHeight: 1.55 }}>
                                        <strong>Cơ chế bảo vệ tài khoản sinh viên toàn hệ thống:</strong><br />
                                        Sinh viên này đã kích hoạt mật khẩu cá nhân để học nhiều học phần khác nhau. Giảng viên bộ môn <strong>không ghi đè mật khẩu gốc</strong> của sinh viên.
                                    </div>
                                </div>

                                <div style={{ padding: '13px 14px', background: '#fffbeb', borderRadius: 10, border: '1px solid #fde68a' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 700, color: '#92400e', marginBottom: 4 }}>
                                        <Clock size={15} />
                                        <span>Giải pháp: Cấp Mã cứu hộ phòng thi 1 lần (6 chữ số)</span>
                                    </div>
                                    <ul style={{ margin: '6px 0 0', paddingLeft: 18, fontSize: 12.2, color: '#78350f', lineHeight: 1.55 }}>
                                        <li>Mã gồm <strong>6 chữ số</strong>, có hiệu lực trong vòng <strong>15 phút</strong>.</li>
                                        <li>Chỉ sử dụng được <strong>đúng 1 lần duy nhất</strong> để đăng nhập vào phòng thi.</li>
                                        <li><strong>Không làm thay đổi</strong> mật khẩu cá nhân của sinh viên ở các môn học khác.</li>
                                    </ul>
                                </div>
                            </>
                        ) : (
                            <>
                                <div style={{ fontSize: 12.5, fontWeight: 650, color: '#334155', marginBottom: 10 }}>
                                    Chọn phương thức hỗ trợ truy cập cho sinh viên chưa kích hoạt tài khoản:
                                </div>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 14 }}>
                                    <label
                                        onClick={() => setSelectedMode('initial_password')}
                                        style={{
                                            display: 'flex',
                                            alignItems: 'flex-start',
                                            gap: 10,
                                            padding: '12px 14px',
                                            borderRadius: 10,
                                            cursor: 'pointer',
                                            border: selectedMode === 'initial_password' ? '2px solid #2563eb' : '1px solid #cbd5e1',
                                            background: selectedMode === 'initial_password' ? '#eff6ff' : '#ffffff',
                                            transition: 'all 0.15s',
                                        }}
                                    >
                                        <input
                                            type="radio"
                                            name="accessMode"
                                            checked={selectedMode === 'initial_password'}
                                            onChange={() => setSelectedMode('initial_password')}
                                            style={{ marginTop: 3 }}
                                        />
                                        <div>
                                            <div style={{ fontSize: 13, fontWeight: 700, color: '#0f172a' }}>
                                                🔑 Cấp lại mật khẩu khởi tạo (Sv@...)
                                            </div>
                                            <div style={{ fontSize: 12, color: '#475569', marginTop: 2, lineHeight: 1.45 }}>
                                                Sinh mật khẩu khởi tạo mới vì sinh viên chưa từng đổi mật khẩu lần đầu. Hệ thống sẽ yêu cầu sinh viên thiết lập mật khẩu cá nhân khi đăng nhập.
                                            </div>
                                        </div>
                                    </label>

                                    <label
                                        onClick={() => setSelectedMode('bypass_code')}
                                        style={{
                                            display: 'flex',
                                            alignItems: 'flex-start',
                                            gap: 10,
                                            padding: '12px 14px',
                                            borderRadius: 10,
                                            cursor: 'pointer',
                                            border: selectedMode === 'bypass_code' ? '2px solid #4f46e5' : '1px solid #cbd5e1',
                                            background: selectedMode === 'bypass_code' ? '#eef2ff' : '#ffffff',
                                            transition: 'all 0.15s',
                                        }}
                                    >
                                        <input
                                            type="radio"
                                            name="accessMode"
                                            checked={selectedMode === 'bypass_code'}
                                            onChange={() => setSelectedMode('bypass_code')}
                                            style={{ marginTop: 3 }}
                                        />
                                        <div>
                                            <div style={{ fontSize: 13, fontWeight: 700, color: '#0f172a' }}>
                                                🛡️ Cấp Mã cứu hộ phòng thi 1 lần (6 chữ số • 15 phút)
                                            </div>
                                            <div style={{ fontSize: 12, color: '#475569', marginTop: 2, lineHeight: 1.45 }}>
                                                Dùng khi đang sát giờ thi: Sinh viên nhập mã 6 số để vào thẳng phòng thi ngay lập tức mà không bị chặn bởi bước đổi mật khẩu lần đầu.
                                            </div>
                                        </div>
                                    </label>
                                </div>
                            </>
                        )
                    ) : (
                        <>
                            <div style={{ textAlign: 'center', marginBottom: 16 }}>
                                <div style={{ display: 'inline-flex', padding: 8, borderRadius: '50%', background: '#ecfdf5', color: '#059669', marginBottom: 8 }}>
                                    <CheckCircle2 size={28} />
                                </div>
                                <h4 style={{ margin: 0, fontSize: 15, color: '#0f172a', fontWeight: 700 }}>
                                    {issueResult.mode === 'bypass_code'
                                        ? 'Mã cứu hộ phòng thi 1 lần (6 chữ số)'
                                        : 'Mật khẩu khởi tạo mới'}
                                </h4>
                                <p style={{ margin: '4px 0 0', fontSize: 12, color: '#64748b' }}>
                                    {issueResult.mode === 'bypass_code'
                                        ? `Có hiệu lực trong ${issueResult.expiresInMinutes} phút • Chỉ sử dụng 1 lần duy nhất`
                                        : 'Cung cấp mật khẩu khởi tạo này để sinh viên đăng nhập và kích hoạt tài khoản:'}
                                </p>
                            </div>

                            {/* Code / Password Display Box */}
                            <div
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    background: issueResult.mode === 'bypass_code' ? '#eef2ff' : '#eff6ff',
                                    border: `2px dashed ${issueResult.mode === 'bypass_code' ? '#818cf8' : '#93c5fd'}`,
                                    borderRadius: 10,
                                    padding: '14px 16px',
                                    marginBottom: 14,
                                }}
                            >
                                <div>
                                    <span style={{ fontSize: 11, color: '#3730a3', fontWeight: 700, display: 'block', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                                        {issueResult.mode === 'bypass_code' ? 'Mã cứu hộ 1 lần (15 phút)' : 'Mật khẩu khởi tạo'}
                                    </span>
                                    <code
                                        style={{
                                            fontSize: issueResult.mode === 'bypass_code' ? 24 : 20,
                                            fontWeight: 800,
                                            color: issueResult.mode === 'bypass_code' ? '#4338ca' : '#1d4ed8',
                                            fontFamily: 'Consolas, monospace',
                                            letterSpacing: issueResult.mode === 'bypass_code' ? 4 : 1.5,
                                        }}
                                    >
                                        {issueResult.value}
                                    </code>
                                </div>
                                <button
                                    type="button"
                                    className="class-btn class-btn--primary"
                                    onClick={handleCopy}
                                    style={{ height: 36, padding: '0 14px', fontSize: 12 }}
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

                            <div style={{ padding: '11px 13px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 8, fontSize: 12, color: '#475569', lineHeight: 1.5 }}>
                                {issueResult.mode === 'bypass_code' ? (
                                    <>
                                        💡 <strong>Hướng dẫn cho sinh viên tại phòng thi:</strong> Trên trang Đăng nhập Sinh viên, chọn tab <strong>&ldquo;Mã cứu hộ phòng thi&rdquo;</strong>, điền MSSV <code>{student.student_code}</code> và mã 6 số ở trên để vào thi ngay. Sau ca thi, nếu quên hẳn mật khẩu cá nhân, sinh viên liên hệ <strong>Phòng Đào tạo &amp; Khảo thí (Quản trị viên)</strong> để được cấp mật khẩu tạm thời mới.
                                    </>
                                ) : (
                                    <>
                                        💡 <strong>Hướng dẫn cho sinh viên:</strong> Truy cập trang Đăng nhập Sinh viên, điền MSSV (<code>{student.student_code}</code>) và mật khẩu khởi tạo ở trên. Hệ thống sẽ yêu cầu thiết lập mật khẩu cá nhân mới trước khi vào làm bài thi.
                                    </>
                                )}
                            </div>
                        </>
                    )}
                </div>

                <div className="class-modal-footer">
                    {!issueResult ? (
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
                                onClick={handleConfirmIssue}
                                disabled={submitting}
                            >
                                {submitting ? (
                                    <>
                                        <Loader2 size={14} className="spinning" />
                                        <span>Đang xử lý...</span>
                                    </>
                                ) : isActivated || selectedMode === 'bypass_code' ? (
                                    <>
                                        <ShieldCheck size={14} />
                                        <span>Cấp Mã cứu hộ phòng thi (15 phút)</span>
                                    </>
                                ) : (
                                    <>
                                        <KeyRound size={14} />
                                        <span>Xác nhận cấp lại MK khởi tạo</span>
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
