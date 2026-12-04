import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
    ArrowLeft,
    ArrowRight,
    Building2,
    CheckCircle2,
    Clock,
    GraduationCap,
    KeyRound,
    Lock,
    RotateCcw,
    ShieldAlert,
    ShieldCheck,
    UserCheck,
} from 'lucide-react';

export default function ForgotPasswordPage() {
    const location = useLocation();
    const [activeRole, setActiveRole] = useState(() => {
        const params = new URLSearchParams(location.search);
        return params.get('role') === 'teacher' ? 'teacher' : 'student';
    });

    const isTeacher = activeRole === 'teacher';
    const accentColor = isTeacher ? '#059669' : '#4f46e5';

    return (
        <div
            className="page-fade-in"
            style={{
                minHeight: 'calc(var(--app-vh, 100vh) - var(--app-nav-height, 61px))',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontFamily: "'Inter', sans-serif",
                background: 'linear-gradient(180deg, #F6F8FF 0%, #FFFFFF 100%)',
                padding: '24px 16px 40px',
                boxSizing: 'border-box',
            }}
        >
            <div style={{ width: '100%', maxWidth: 640, display: 'grid', gap: 18 }}>
                {/* Back link */}
                <Link
                    to={isTeacher ? '/teacher/login' : '/login'}
                    style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 8,
                        color: '#64748b',
                        fontSize: 13.5,
                        fontWeight: 600,
                        textDecoration: 'none',
                        justifySelf: 'start',
                        transition: 'color 0.2s',
                    }}
                    onMouseEnter={(e) => { e.currentTarget.style.color = accentColor; }}
                    onMouseLeave={(e) => { e.currentTarget.style.color = '#64748b'; }}
                >
                    <ArrowLeft size={17} />
                    <span>{isTeacher ? 'Quay lại đăng nhập Giảng viên' : 'Quay lại đăng nhập Sinh viên'}</span>
                </Link>

                {/* Main Card */}
                <div
                    style={{
                        background: '#ffffff',
                        borderRadius: 20,
                        padding: '28px 26px',
                        border: '1px solid #e2e8f0',
                        boxShadow: '0 12px 32px rgba(15, 23, 42, 0.05)',
                    }}
                >
                    {/* Header */}
                    <div style={{ textAlign: 'center', marginBottom: 20 }}>
                        <div
                            style={{
                                width: 52,
                                height: 52,
                                borderRadius: 14,
                                margin: '0 auto 12px',
                                background: isTeacher ? 'rgba(5, 150, 105, 0.1)' : 'rgba(79, 70, 229, 0.1)',
                                color: accentColor,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                transition: 'all 0.2s ease',
                            }}
                        >
                            <Lock size={24} />
                        </div>
                        <h1 style={{ fontSize: 22, fontWeight: 800, color: '#0f172a', margin: '0 0 6px', letterSpacing: '-0.02em' }}>
                            Khôi phục Mật khẩu &amp; Cứu hộ Phòng thi
                        </h1>
                        <p style={{ fontSize: 13.5, color: '#64748b', lineHeight: 1.55, margin: 0, maxWidth: 520, marginInline: 'auto' }}>
                            Để bảo đảm an toàn khảo thí và chống thi hộ, hệ thống không gửi liên kết đặt lại mật khẩu tự do qua email cá nhân mà xác thực trực tiếp qua Giảng viên hoặc Phòng Đào tạo.
                        </p>
                    </div>

                    {/* Role Switcher: Sinh viên vs Giảng viên */}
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
                                boxShadow: '0 1px 4px rgba(15, 23, 42, 0.08)',
                                transform: isTeacher ? 'translateX(100%)' : 'translateX(0)',
                                transition: 'transform 0.22s cubic-bezier(0.22, 1, 0.36, 1)',
                                pointerEvents: 'none',
                            }}
                        />
                        <button
                            type="button"
                            onClick={() => setActiveRole('student')}
                            style={{
                                position: 'relative',
                                zIndex: 1,
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: 7,
                                border: 'none',
                                borderRadius: 9,
                                background: 'transparent',
                                cursor: 'pointer',
                                fontSize: 13,
                                fontWeight: 700,
                                fontFamily: "'Inter', sans-serif",
                                color: !isTeacher ? '#4f46e5' : '#64748b',
                                transition: 'color 0.18s ease',
                            }}
                        >
                            <GraduationCap size={16} />
                            <span>Dành cho Sinh viên</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveRole('teacher')}
                            style={{
                                position: 'relative',
                                zIndex: 1,
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: 7,
                                border: 'none',
                                borderRadius: 9,
                                background: 'transparent',
                                cursor: 'pointer',
                                fontSize: 13,
                                fontWeight: 700,
                                fontFamily: "'Inter', sans-serif",
                                color: isTeacher ? '#059669' : '#64748b',
                                transition: 'color 0.18s ease',
                            }}
                        >
                            <Building2 size={15} />
                            <span>Dành cho Giảng viên</span>
                        </button>
                    </div>

                    {!isTeacher ? (
                        <div style={{ display: 'grid', gap: 14 }}>
                            {/* Tình huống 1: Đang trong ca thi */}
                            <section
                                style={{
                                    border: '1px solid #c7d2fe',
                                    background: 'linear-gradient(180deg, #f5f7ff 0%, #ffffff 100%)',
                                    borderRadius: 14,
                                    padding: '16px 18px',
                                }}
                            >
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
                                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                                        <span
                                            style={{
                                                width: 30,
                                                height: 30,
                                                borderRadius: 8,
                                                background: '#4f46e5',
                                                color: '#ffffff',
                                                display: 'inline-flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                flexShrink: 0,
                                            }}
                                        >
                                            <ShieldCheck size={16} />
                                        </span>
                                        <strong style={{ fontSize: 14.5, fontWeight: 750, color: '#1e1b4b' }}>
                                            1. Đang trong phòng thi (Cứu hộ tức thời 10 giây)
                                        </strong>
                                    </div>
                                    <span
                                        style={{
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: 4,
                                            fontSize: 11,
                                            fontWeight: 700,
                                            color: '#4338ca',
                                            background: '#e0e7ff',
                                            padding: '3px 9px',
                                            borderRadius: 999,
                                        }}
                                    >
                                        <Clock size={12} /> Hiệu lực 15 phút • Dùng 1 lần
                                    </span>
                                </div>

                                <p style={{ fontSize: 13, color: '#475569', lineHeight: 1.55, margin: '0 0 12px' }}>
                                    Nếu bạn quên mật khẩu ngay khi chuẩn bị vào ca thi hoặc cần đổi máy thi khẩn cấp:
                                </p>

                                <div style={{ display: 'grid', gap: 8, marginBottom: 14 }}>
                                    {[
                                        'Báo trực tiếp với Giảng viên coi thi và cung cấp Mã số sinh viên (MSSV).',
                                        'Giảng viên mở mục "Lớp học phần" → bấm "DS Sinh viên & Điểm" → bấm biểu tượng Chìa khóa ở dòng tên bạn để cấp "Mã cứu hộ phòng thi" (6 chữ số).',
                                        'Dùng mã 6 số để đăng nhập vào phòng thi ngay mà không làm thay đổi mật khẩu cá nhân của các môn học khác.',
                                    ].map((step, idx) => (
                                        <div key={idx} style={{ display: 'flex', alignItems: 'flex-start', gap: 9, fontSize: 12.5, color: '#334155', lineHeight: 1.45 }}>
                                            <span
                                                style={{
                                                    width: 20,
                                                    height: 20,
                                                    borderRadius: 999,
                                                    background: '#e0e7ff',
                                                    color: '#4338ca',
                                                    fontSize: 11,
                                                    fontWeight: 800,
                                                    display: 'inline-flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    flexShrink: 0,
                                                    marginTop: 1,
                                                }}
                                            >
                                                {idx + 1}
                                            </span>
                                            <span>{step}</span>
                                        </div>
                                    ))}
                                </div>

                                <Link
                                    to="/login?mode=bypass_code"
                                    style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        gap: 8,
                                        width: '100%',
                                        height: 42,
                                        borderRadius: 10,
                                        background: 'linear-gradient(90deg, #4f46e5, #7c3aed)',
                                        color: '#ffffff',
                                        fontSize: 13.5,
                                        fontWeight: 700,
                                        textDecoration: 'none',
                                        boxShadow: '0 4px 12px rgba(79, 70, 229, 0.25)',
                                        boxSizing: 'border-box',
                                    }}
                                >
                                    <KeyRound size={15} />
                                    <span>Chuyển sang đăng nhập bằng Mã cứu hộ (6 số)</span>
                                    <ArrowRight size={15} />
                                </Link>
                            </section>

                            {/* Tình huống 2: Ngoài giờ thi */}
                            <section
                                style={{
                                    border: '1px solid #e2e8f0',
                                    background: '#f8fafc',
                                    borderRadius: 14,
                                    padding: '16px 18px',
                                }}
                            >
                                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                                    <span
                                        style={{
                                            width: 30,
                                            height: 30,
                                            borderRadius: 8,
                                            background: '#e2e8f0',
                                            color: '#334155',
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            flexShrink: 0,
                                        }}
                                    >
                                        <RotateCcw size={15} />
                                    </span>
                                    <strong style={{ fontSize: 14.5, fontWeight: 750, color: '#0f172a' }}>
                                        2. Ngoài giờ thi (Cấp lại mật khẩu khởi tạo / mật khẩu tạm thời)
                                    </strong>
                                </div>

                                <p style={{ fontSize: 13, color: '#475569', lineHeight: 1.55, margin: '0 0 10px' }}>
                                    Hệ thống phân quyền khôi phục mật khẩu theo trạng thái kích hoạt tài khoản để bảo vệ tài khoản học tập dùng chung nhiều học phần:
                                </p>

                                <div style={{ display: 'grid', gap: 8 }}>
                                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 12.5, color: '#334155', lineHeight: 1.45 }}>
                                        <CheckCircle2 size={15} color="#4f46e5" style={{ flexShrink: 0, marginTop: 2 }} />
                                        <span>
                                            <strong>Nếu chưa kích hoạt mật khẩu cá nhân lần đầu:</strong> Liên hệ <strong>Giảng viên phụ trách lớp học phần</strong> để được cấp lại <strong>Mật khẩu khởi tạo (<code>Sv@...</code>)</strong> trong danh sách lớp.
                                        </span>
                                    </div>
                                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 12.5, color: '#334155', lineHeight: 1.45 }}>
                                        <CheckCircle2 size={15} color="#4f46e5" style={{ flexShrink: 0, marginTop: 2 }} />
                                        <span>
                                            <strong>Nếu đã kích hoạt mật khẩu cá nhân nhưng bị quên:</strong> Giảng viên bộ môn không ghi đè mật khẩu gốc của bạn. Vui lòng liên hệ <strong>Phòng Đào tạo &amp; Khảo thí (Quản trị viên)</strong> để được cấp <strong>Mật khẩu tạm thời mới (<code>KhaoThi#...</code>)</strong>; hệ thống sẽ tự động yêu cầu đổi mật khẩu mới ngay khi đăng nhập.
                                        </span>
                                    </div>
                                </div>
                            </section>
                        </div>
                    ) : (
                        <div style={{ display: 'grid', gap: 14 }}>
                            {/* Quy trình dành cho Giảng viên */}
                            <section
                                style={{
                                    border: '1px solid #a7f3d0',
                                    background: 'linear-gradient(180deg, #f0fdf4 0%, #ffffff 100%)',
                                    borderRadius: 14,
                                    padding: '18px 20px',
                                }}
                            >
                                <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 10 }}>
                                    <span
                                        style={{
                                            width: 32,
                                            height: 32,
                                            borderRadius: 8,
                                            background: '#059669',
                                            color: '#ffffff',
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            flexShrink: 0,
                                        }}
                                    >
                                        <UserCheck size={16} />
                                    </span>
                                    <div>
                                        <strong style={{ display: 'block', fontSize: 14.5, fontWeight: 750, color: '#064e3b' }}>
                                            Quy trình Cấp lại Mật khẩu Giảng viên
                                        </strong>
                                        <span style={{ fontSize: 12, color: '#047857', fontWeight: 500 }}>
                                            Bảo vệ quyền truy cập Ngân hàng câu hỏi CLO, Đề thi và Bảng điểm học phần
                                        </span>
                                    </div>
                                </div>

                                <div style={{ display: 'grid', gap: 10, margin: '14px 0 16px' }}>
                                    {[
                                        'Liên hệ Quản trị viên hệ thống (Phòng Đào tạo & Khảo thí) để xác nhận thông tin tài khoản giảng viên.',
                                        'Quản trị viên truy cập mục "Quản lý Giảng viên" trên Cổng Quản trị → chọn "Đặt lại mật khẩu" để cấp mật khẩu khởi tạo tạm thời.',
                                        'Đăng nhập tại Cổng Giảng viên bằng mật khẩu được cấp, sau đó vào mục "Hồ sơ giảng viên → Bảo mật & Mật khẩu" để đổi mật khẩu cá nhân mới.',
                                    ].map((step, idx) => (
                                        <div key={idx} style={{ display: 'flex', alignItems: 'flex-start', gap: 9, fontSize: 12.5, color: '#334155', lineHeight: 1.5 }}>
                                            <span
                                                style={{
                                                    width: 20,
                                                    height: 20,
                                                    borderRadius: 999,
                                                    background: '#d1fae5',
                                                    color: '#065f46',
                                                    fontSize: 11,
                                                    fontWeight: 800,
                                                    display: 'inline-flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    flexShrink: 0,
                                                    marginTop: 1,
                                                }}
                                            >
                                                {idx + 1}
                                            </span>
                                            <span>{step}</span>
                                        </div>
                                    ))}
                                </div>

                                <Link
                                    to="/teacher/login"
                                    style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        gap: 8,
                                        width: '100%',
                                        height: 42,
                                        borderRadius: 10,
                                        background: 'linear-gradient(90deg, #059669, #0891b2)',
                                        color: '#ffffff',
                                        fontSize: 13.5,
                                        fontWeight: 700,
                                        textDecoration: 'none',
                                        boxShadow: '0 4px 12px rgba(5, 150, 105, 0.22)',
                                        boxSizing: 'border-box',
                                    }}
                                >
                                    <span>Quay lại trang Đăng nhập Giảng viên</span>
                                    <ArrowRight size={15} />
                                </Link>
                            </section>

                            <div
                                style={{
                                    display: 'flex',
                                    alignItems: 'flex-start',
                                    gap: 10,
                                    padding: '12px 14px',
                                    borderRadius: 12,
                                    background: '#f8fafc',
                                    border: '1px solid #e2e8f0',
                                    fontSize: 12,
                                    color: '#64748b',
                                    lineHeight: 1.5,
                                }}
                            >
                                <ShieldAlert size={16} color="#059669" style={{ flexShrink: 0, marginTop: 1 }} />
                                <span>
                                    Mọi thao tác cấp lại mật khẩu tài khoản Giảng viên đều được ghi vết vào <strong>Nhật ký Kiểm toán (Audit Logs)</strong> của Phòng Đào tạo &amp; Khảo thí để đảm bảo an toàn đề thi.
                                </span>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
