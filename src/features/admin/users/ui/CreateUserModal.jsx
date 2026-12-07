import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { UserPlus, X, RefreshCw, Copy, Check, GraduationCap, UserCheck } from 'lucide-react';
import * as adminApi from '@/features/admin/api';

function generateRandomPassword() {
    const chars = 'abcdefghijkmnpqrstuvwxyz23456789';
    let rand = '';
    for (let i = 0; i < 6; i++) {
        rand += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return `KhaoThi@${rand}`;
}

function buildStudentDauEmail(fullName = '', studentCode = '') {
    const code = String(studentCode || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
    const words = String(fullName || '').trim().split(/\s+/).filter(Boolean);
    const rawGivenName = words.length > 0 ? words[words.length - 1] : '';
    const givenName = rawGivenName
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/gi, 'd')
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '');
    if (givenName && code) {
        return `${givenName}_${code}@dau.edu.vn`;
    }
    return '';
}

export default function CreateUserModal({ isOpen, onClose, onCreated, defaultRole = 'teacher', lockRole = false }) {
    const [role, setRole] = useState(defaultRole);
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [studentCode, setStudentCode] = useState('');
    const [cohortClass, setCohortClass] = useState('');
    const [department, setDepartment] = useState('');
    const [password, setPassword] = useState(generateRandomPassword());
    const [loading, setLoading] = useState(false);
    const [createdResult, setCreatedResult] = useState(null);
    const [copied, setCopied] = useState(false);

    useEffect(() => {
        if (isOpen) {
            setRole(defaultRole);
        }
    }, [isOpen, defaultRole]);

    if (!isOpen) return null;

    const handleGenerateNewPassword = () => {
        setPassword(generateRandomPassword());
    };

    const handleCopyCredentials = () => {
        if (!createdResult) return;
        const text = `Hệ thống Khảo thí & Đánh giá Chuẩn đầu ra - Thông tin tài khoản được cấp:\n` +
            `- Vai trò: ${createdResult.user.role === 'teacher' ? 'Giảng viên' : 'Sinh viên'}\n` +
            `- Họ và tên: ${createdResult.user.name}\n` +
            `- Email: ${createdResult.user.email}\n` +
            (createdResult.user.student_code ? `- MSSV: ${createdResult.user.student_code}\n` : '') +
            (createdResult.user.cohort_class ? `- Lớp sinh hoạt: ${createdResult.user.cohort_class}\n` : '') +
            `- Mật khẩu tạm thời: ${createdResult.temporaryPassword}\n` +
            `* Lưu ý: Hệ thống sẽ yêu cầu đổi mật khẩu mới trong lần đăng nhập đầu tiên.`;

        navigator.clipboard.writeText(text);
        setCopied(true);
        toast.info('Đã sao chép thông tin tài khoản vào bộ nhớ tạm.');
        setTimeout(() => setCopied(false), 2500);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);

        try {
            const payload = {
                role,
                name: name.trim(),
                email: email.trim().toLowerCase(),
                password: password.trim(),
            };
            if (role === 'student') {
                if (studentCode.trim()) payload.student_code = studentCode.trim().toUpperCase();
                if (cohortClass.trim()) payload.cohort_class = cohortClass.trim().toUpperCase();
            }
            if (role === 'teacher' && department.trim()) {
                payload.department = department.trim();
            }

            const res = await adminApi.createAdminUser(payload);
            toast.success(res.message || 'Tạo tài khoản thành công.');
            setCreatedResult(res);
            if (onCreated) onCreated();
        } catch (err) {
            toast.error(err.message || 'Không thể tạo tài khoản.');
        } finally {
            setLoading(false);
        }
    };

    const handleClose = () => {
        setCreatedResult(null);
        setName('');
        setEmail('');
        setStudentCode('');
        setCohortClass('');
        setDepartment('');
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
                maxWidth: 520,
                backgroundColor: '#ffffff',
                borderRadius: 18,
                boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
                overflow: 'hidden',
            }}>
                {/* Header */}
                <div style={{
                    padding: '20px 24px',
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
                            backgroundColor: '#eff6ff',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: '#3E65FE',
                        }}>
                            <UserPlus size={20} />
                        </div>
                        <div>
                            <h3 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: '#0f172a' }}>
                                {lockRole
                                    ? (role === 'teacher' ? 'Thêm tài khoản Giảng viên' : 'Thêm tài khoản Sinh viên')
                                    : 'Thêm tài khoản mới'}
                            </h3>
                            <span style={{ fontSize: 12.5, color: '#64748b' }}>
                                {lockRole
                                    ? (role === 'teacher'
                                        ? 'Cấp tài khoản giảng dạy, biên soạn và phản biện ngân hàng câu hỏi'
                                        : 'Cấp tài khoản nội bộ theo MSSV và lớp sinh hoạt cho sinh viên')
                                    : 'Cấp tài khoản nội bộ cho Giảng viên hoặc Sinh viên'}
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
                    {createdResult ? (
                        <div style={{
                            backgroundColor: '#f0fdf4',
                            border: '1.5px solid #86efac',
                            borderRadius: 14,
                            padding: 20,
                            textAlign: 'center',
                        }}>
                            <div style={{
                                width: 44,
                                height: 44,
                                borderRadius: '50%',
                                backgroundColor: '#22c55e',
                                color: '#ffffff',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                margin: '0 auto 12px',
                            }}>
                                <Check size={24} strokeWidth={3} />
                            </div>
                            <h4 style={{ margin: '0 0 6px', fontSize: 16, fontWeight: 700, color: '#15803d' }}>
                                Tạo tài khoản thành công!
                            </h4>
                            <p style={{ margin: '0 0 16px', fontSize: 13, color: '#166534' }}>
                                Tài khoản đã được cấp sẵn cờ bắt buộc đổi mật khẩu khi đăng nhập lần đầu.
                            </p>

                            <div style={{
                                backgroundColor: '#ffffff',
                                border: '1px solid #bbf7d0',
                                borderRadius: 10,
                                padding: 14,
                                textAlign: 'left',
                                fontSize: 13,
                                color: '#1f2937',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: 6,
                                marginBottom: 18,
                            }}>
                                <div><strong>Họ tên:</strong> {createdResult.user.name}</div>
                                <div><strong>Email:</strong> {createdResult.user.email}</div>
                                {createdResult.user.student_code && (
                                    <div><strong>MSSV:</strong> {createdResult.user.student_code}</div>
                                )}
                                {createdResult.user.cohort_class && (
                                    <div><strong>Lớp sinh hoạt:</strong> {createdResult.user.cohort_class}</div>
                                )}
                                <div>
                                    <strong>Mật khẩu tạm thời:</strong>{' '}
                                    <span style={{
                                        fontFamily: 'monospace',
                                        fontWeight: 700,
                                        fontSize: 14,
                                        color: '#3E65FE',
                                        backgroundColor: '#eff6ff',
                                        padding: '2px 8px',
                                        borderRadius: 6,
                                    }}>
                                        {createdResult.temporaryPassword}
                                    </span>
                                </div>
                            </div>

                            <div style={{ display: 'flex', gap: 10 }}>
                                <button
                                    type="button"
                                    onClick={handleCopyCredentials}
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
                                    <span>{copied ? 'Đã sao chép!' : 'Sao chép thông tin'}</span>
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
                        <form onSubmit={handleSubmit}>
                            {/* Role tabs (ẩn khi mở từ nhánh chuyên biệt Giảng viên / Sinh viên) */}
                            {!lockRole && (
                            <div style={{
                                display: 'flex',
                                backgroundColor: '#f1f5f9',
                                padding: 4,
                                borderRadius: 10,
                                marginBottom: 18,
                            }}>
                                <button
                                    type="button"
                                    onClick={() => setRole('teacher')}
                                    style={{
                                        flex: 1,
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        gap: 6,
                                        padding: '8px 12px',
                                        borderRadius: 8,
                                        border: 'none',
                                        backgroundColor: role === 'teacher' ? '#ffffff' : 'transparent',
                                        color: role === 'teacher' ? '#0f172a' : '#64748b',
                                        fontWeight: 600,
                                        fontSize: 13,
                                        boxShadow: role === 'teacher' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                                        cursor: 'pointer',
                                        transition: 'all 0.2s',
                                    }}
                                >
                                    <GraduationCap size={16} />
                                    <span>Giảng viên</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setRole('student')}
                                    style={{
                                        flex: 1,
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        gap: 6,
                                        padding: '8px 12px',
                                        borderRadius: 8,
                                        border: 'none',
                                        backgroundColor: role === 'student' ? '#ffffff' : 'transparent',
                                        color: role === 'student' ? '#0f172a' : '#64748b',
                                        fontWeight: 600,
                                        fontSize: 13,
                                        boxShadow: role === 'student' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                                        cursor: 'pointer',
                                        transition: 'all 0.2s',
                                    }}
                                >
                                    <UserCheck size={16} />
                                    <span>Sinh viên</span>
                                </button>
                            </div>
                            )}

                            {/* Full name */}
                            <div style={{ marginBottom: 14 }}>
                                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#334155', marginBottom: 4 }}>
                                    Họ và tên <span style={{ color: '#ef4444' }}>*</span>
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={name}
                                    onChange={(e) => {
                                        const nextName = e.target.value;
                                        setName(nextName);
                                        if (role === 'student' && studentCode.trim()) {
                                            const autoEmail = buildStudentDauEmail(nextName, studentCode);
                                            const prevAuto = buildStudentDauEmail(name, studentCode);
                                            if (!email.trim() || email === prevAuto) {
                                                setEmail(autoEmail);
                                            }
                                        }
                                    }}
                                    placeholder={role === 'teacher' ? 'VD: TS. Nguyễn Văn A' : 'VD: Lê Ngọc Ánh'}
                                    style={{
                                        width: '100%',
                                        padding: '9px 12px',
                                        fontSize: 13.5,
                                        borderRadius: 8,
                                        border: '1px solid #cbd5e1',
                                        outline: 'none',
                                        boxSizing: 'border-box',
                                    }}
                                />
                            </div>

                            {/* Email */}
                            <div style={{ marginBottom: 14 }}>
                                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#334155', marginBottom: 4 }}>
                                    Địa chỉ Email <span style={{ color: '#ef4444' }}>*</span>
                                </label>
                                <input
                                    type="email"
                                    required
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    placeholder={role === 'teacher' ? 'giangvien@dau.edu.vn' : 'VD: anh_2251220067@dau.edu.vn'}
                                    style={{
                                        width: '100%',
                                        padding: '9px 12px',
                                        fontSize: 13.5,
                                        borderRadius: 8,
                                        border: '1px solid #cbd5e1',
                                        outline: 'none',
                                        boxSizing: 'border-box',
                                    }}
                                />
                            </div>

                            {/* Student specific fields */}
                            {role === 'student' && (
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12, marginBottom: 14 }}>
                                    <div>
                                        <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#334155', marginBottom: 4 }}>
                                            Mã số sinh viên (MSSV)
                                        </label>
                                        <input
                                            type="text"
                                            value={studentCode}
                                            onChange={(e) => {
                                                const nextCode = e.target.value;
                                                setStudentCode(nextCode);
                                                if (name.trim()) {
                                                    const autoEmail = buildStudentDauEmail(name, nextCode);
                                                    const prevAuto = buildStudentDauEmail(name, studentCode);
                                                    if (!email.trim() || email === prevAuto) {
                                                        setEmail(autoEmail);
                                                    }
                                                }
                                            }}
                                            placeholder="VD: 2251220067"
                                            style={{
                                                width: '100%',
                                                padding: '9px 12px',
                                                fontSize: 13.5,
                                                borderRadius: 8,
                                                border: '1px solid #cbd5e1',
                                                outline: 'none',
                                                boxSizing: 'border-box',
                                            }}
                                        />
                                    </div>
                                    <div>
                                        <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#334155', marginBottom: 4 }}>
                                            Lớp sinh hoạt
                                        </label>
                                        <input
                                            type="text"
                                            value={cohortClass}
                                            onChange={(e) => setCohortClass(e.target.value)}
                                            placeholder="VD: 22CT1"
                                            style={{
                                                width: '100%',
                                                padding: '9px 12px',
                                                fontSize: 13.5,
                                                borderRadius: 8,
                                                border: '1px solid #cbd5e1',
                                                outline: 'none',
                                                boxSizing: 'border-box',
                                            }}
                                        />
                                    </div>
                                </div>
                            )}

                            {/* Teacher specific fields */}
                            {role === 'teacher' && (
                                <div style={{ marginBottom: 14 }}>
                                    <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#334155', marginBottom: 4 }}>
                                        Khoa / Bộ môn
                                    </label>
                                    <input
                                        type="text"
                                        value={department}
                                        onChange={(e) => setDepartment(e.target.value)}
                                        placeholder="VD: Khoa Công nghệ Thông tin"
                                        style={{
                                            width: '100%',
                                            padding: '9px 12px',
                                            fontSize: 13.5,
                                            borderRadius: 8,
                                            border: '1px solid #cbd5e1',
                                            outline: 'none',
                                            boxSizing: 'border-box',
                                        }}
                                    />
                                </div>
                            )}

                            {/* Temporary Password */}
                            <div style={{ marginBottom: 20 }}>
                                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#334155', marginBottom: 4 }}>
                                    Mật khẩu tạm thời
                                </label>
                                <div style={{ display: 'flex', gap: 8 }}>
                                    <input
                                        type="text"
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        style={{
                                            flex: 1,
                                            padding: '9px 12px',
                                            fontSize: 13.5,
                                            borderRadius: 8,
                                            border: '1px solid #cbd5e1',
                                            outline: 'none',
                                            fontFamily: 'monospace',
                                            fontWeight: 600,
                                            color: '#3E65FE',
                                            backgroundColor: '#f8fafc',
                                        }}
                                    />
                                    <button
                                        type="button"
                                        onClick={handleGenerateNewPassword}
                                        title="Tạo mật khẩu ngẫu nhiên mới"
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
                                <span style={{ fontSize: 12, color: '#64748b', marginTop: 4, display: 'block' }}>
                                    Người dùng sẽ được yêu cầu đổi mật khẩu này ở lần đăng nhập đầu tiên.
                                </span>
                            </div>

                            {/* Actions */}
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
                                    disabled={loading || !name.trim() || !email.trim()}
                                    style={{
                                        padding: '9px 20px',
                                        backgroundColor: '#3E65FE',
                                        color: '#ffffff',
                                        border: 'none',
                                        borderRadius: 8,
                                        fontWeight: 600,
                                        fontSize: 13.5,
                                        cursor: loading ? 'not-allowed' : 'pointer',
                                        opacity: loading ? 0.7 : 1,
                                    }}
                                >
                                    {loading ? 'Đang tạo...' : 'Tạo tài khoản'}
                                </button>
                            </div>
                        </form>
                    )}
                </div>
            </div>
        </div>
    );
}
