import { Link } from 'react-router-dom';
import { LayoutDashboard, LogOut, UserRound } from 'lucide-react';
import { guestLinks, toolLinks } from '../lib/links';

const ROLE_META = {
    student: { label: 'Sinh viên', bg: '#eff6ff', fg: '#1d4ed8', border: '#bfdbfe' },
    teacher: { label: 'Giảng viên', bg: '#ecfdf5', fg: '#047857', border: '#a7f3d0' },
    admin: { label: 'Quản trị viên', bg: '#eef2ff', fg: '#4338ca', border: '#c7d2fe' },
};

/** Menu mobile ≤1023px — Thiết kế tinh gọn, hiện đại, chuẩn cổng học vụ Đại học. */
export default function MobileMenu({
    user,
    avatarUrl,
    accentGradient,
    toolsActive,
    profilePath,
    onNavigate,
    onLogoutRequest,
    onClose,
}) {
    const roleMeta = ROLE_META[user?.role] || ROLE_META.student;
    const dashboardPath = user?.role === 'teacher'
        ? '/teacher/dashboard'
        : user?.role === 'admin'
            ? '/admin/dashboard'
            : '/dashboard';

    return (
        <div
            className="nav-mobile-menu"
            style={{
                borderTop: '1px solid #e2e8f0',
                padding: '12px 14px 14px',
                background: '#ffffff',
                boxShadow: '0 14px 32px rgba(15, 23, 42, 0.08)',
            }}
        >
            {user ? (
                <>
                    <div
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 11,
                            padding: '10px 12px',
                            borderRadius: 12,
                            background: '#f8fafc',
                            border: '1px solid #e2e8f0',
                        }}
                    >
                        <div className="nav-avatar-shell">
                            <div
                                className="nav-avatar"
                                style={{
                                    width: 38,
                                    height: 38,
                                    borderRadius: '50%',
                                    background: accentGradient,
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    color: '#fff',
                                    fontSize: 14,
                                    fontWeight: 800,
                                    overflow: 'hidden',
                                }}
                            >
                                {avatarUrl ? (
                                    <img src={avatarUrl} alt="Ảnh đại diện" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                ) : user.name?.[0]}
                            </div>
                        </div>
                        <div style={{ minWidth: 0, flex: 1 }}>
                            <div className="nav-mobile-user-name" style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                <span style={{ fontSize: 13.5, fontWeight: 750, color: '#0f172a' }}>{user.name}</span>
                                <span
                                    style={{
                                        padding: '1px 7px',
                                        borderRadius: 999,
                                        fontSize: 10.5,
                                        fontWeight: 700,
                                        background: roleMeta.bg,
                                        color: roleMeta.fg,
                                        border: `1px solid ${roleMeta.border}`,
                                    }}
                                >
                                    {roleMeta.label}
                                </span>
                            </div>
                            <div
                                style={{
                                    fontSize: 11.5,
                                    color: '#64748b',
                                    marginTop: 2,
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                    whiteSpace: 'nowrap',
                                }}
                            >
                                {user.student_code ? `MSSV: ${user.student_code} · ` : ''}
                                {user.email}
                            </div>
                        </div>
                    </div>

                    <div
                        className="nav-mobile-account-actions"
                        style={{
                            display: 'grid',
                            gridTemplateColumns: user?.role === 'admin' ? '1fr 1fr' : '1fr 1fr',
                            gap: 8,
                            marginTop: 10,
                            paddingTop: 0,
                            borderTop: 'none',
                        }}
                    >
                        {user?.role !== 'admin' && (
                            <button
                                type="button"
                                onClick={() => onNavigate(dashboardPath)}
                                style={{
                                    justifyContent: 'center',
                                    border: '1px solid #e2e8f0',
                                    background: '#ffffff',
                                }}
                            >
                                <LayoutDashboard size={15} />
                                <span>Tổng quan</span>
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={() => onNavigate(profilePath)}
                            style={{
                                justifyContent: 'center',
                                border: '1px solid #dbeafe',
                                background: '#eff6ff',
                                color: '#1d4ed8',
                            }}
                        >
                            <UserRound size={15} />
                            <span>{user?.role === 'admin' ? 'Bảng điều khiển' : 'Hồ sơ cá nhân'}</span>
                        </button>
                        <button
                            type="button"
                            className="is-danger"
                            onClick={onLogoutRequest}
                            style={{
                                gridColumn: user?.role === 'admin' ? 'auto' : '1 / -1',
                                justifyContent: 'center',
                                border: '1px solid #fecaca',
                            }}
                        >
                            <LogOut size={15} />
                            <span>Đăng xuất tài khoản</span>
                        </button>
                    </div>
                </>
            ) : (
                <>
                    {guestLinks.map((link) => {
                        if (link.type === 'tools') {
                            return (
                                <div key="tools-mobile" style={{ borderBottom: '1px solid #f1f5f9', padding: '10px 0' }}>
                                    <div style={{ marginBottom: 8, color: toolsActive ? '#2563eb' : '#334155', fontSize: 13, fontWeight: 700 }}>
                                        Công cụ hỗ trợ
                                    </div>
                                    <div style={{ display: 'grid', gap: 6 }}>
                                        {toolLinks.map((tool) => {
                                            const Icon = tool.icon;
                                            const content = (
                                                <>
                                                    <Icon size={16} />
                                                    <span>{tool.label}</span>
                                                    {tool.disabled && <small>Sắp có</small>}
                                                </>
                                            );

                                            return tool.disabled ? (
                                                <span key={tool.label} className="nav-mobile-tool is-disabled">{content}</span>
                                            ) : (
                                                <Link key={tool.href} to={tool.href} onClick={onClose} className="nav-mobile-tool">{content}</Link>
                                            );
                                        })}
                                    </div>
                                </div>
                            );
                        }

                        return (
                            <Link
                                key={link.href}
                                to={link.href}
                                onClick={onClose}
                                style={{
                                    display: 'block',
                                    padding: '10px 4px',
                                    fontSize: 13.5,
                                    fontWeight: 650,
                                    color: '#334155',
                                    textDecoration: 'none',
                                    borderBottom: '1px solid #f1f5f9',
                                }}
                            >
                                {link.label}
                            </Link>
                        );
                    })}
                    <Link
                        to="/login"
                        onClick={onClose}
                        style={{
                            display: 'block',
                            marginTop: 10,
                            textAlign: 'center',
                            padding: '10px 0',
                            fontSize: 13.5,
                            fontWeight: 700,
                            color: '#fff',
                            borderRadius: 9,
                            textDecoration: 'none',
                            background: 'linear-gradient(90deg, #2563eb, #4f46e5)',
                        }}
                    >
                        Đăng nhập hệ thống
                    </Link>
                </>
            )}
        </div>
    );
}
