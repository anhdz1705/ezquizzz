import { Link } from 'react-router-dom';
import { Building2, Crown, LogOut, Settings, UserRound } from 'lucide-react';
import { guestLinks, toolLinks } from '../lib/links';

/** Menu mobile ≤1023px (JSX giữ nguyên từ Navbar cũ). */
export default function MobileMenu({
    user,
    avatarUrl,
    accentGradient,
    hasTeacherProBadge,
    hasTeacherOrgBadge,
    toolsActive,
    profilePath,
    settingsPath,
    onNavigate,
    onLogoutRequest,
    onClose,
}) {
    return (
        <div style={{ borderTop: '1px solid #eef0f4', padding: '16px 20px', background: '#fff' }} className="nav-mobile-menu">
            {user ? (
                <>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 0', marginBottom: 8 }}>
                        <div className={`nav-avatar-shell ${hasTeacherProBadge ? 'nav-avatar-shell--pro' : hasTeacherOrgBadge ? 'nav-avatar-shell--org' : ''}`}>
                            <div className="nav-avatar" style={{ width: 36, height: 36, borderRadius: '50%', background: accentGradient, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: 13, fontWeight: 800, overflow: 'hidden' }}>
                                {avatarUrl ? (
                                    <img src={avatarUrl} alt="Ảnh đại diện" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                ) : user.name?.[0]}
                            </div>
                            {hasTeacherProBadge && (
                                <span className="nav-avatar-pro-badge nav-avatar-pro-badge--mobile" title="Teacher Pro" aria-label="Teacher Pro">
                                    <Crown size={8} strokeWidth={3} fill="#ffffff" color="#ffffff" />
                                </span>
                            )}
                            {hasTeacherOrgBadge && (
                                <span className="nav-avatar-org-badge nav-avatar-org-badge--mobile" title="Tài khoản Tổ chức (Organization)" aria-label="Organization">
                                    <Building2 size={8} strokeWidth={2.5} color="#ffffff" />
                                </span>
                            )}
                        </div>
                        <div>
                            <div className="nav-mobile-user-name">
                                <span style={{ fontSize: 14, fontWeight: 700, color: '#1a1a2e' }}>{user.name}</span>
                            </div>
                            <div style={{ fontSize: 12, color: '#94a3b8' }}>{user.email}</div>
                        </div>
                    </div>
                    <div className="nav-mobile-account-actions">
                        <button type="button" onClick={() => onNavigate(profilePath)}>
                            <UserRound size={16} />
                            {user?.role === 'admin' ? 'Bảng điều khiển' : 'Hồ sơ cá nhân'}
                        </button>
                        {settingsPath && settingsPath !== profilePath && (
                            <button type="button" onClick={() => onNavigate(settingsPath)}>
                                <Settings size={16} />
                                Cài đặt hệ thống
                            </button>
                        )}
                        <button
                            type="button"
                            className="is-danger"
                            onClick={onLogoutRequest}
                        >
                            <LogOut size={16} />
                            Đăng xuất
                        </button>
                    </div>
                </>
            ) : (
                <>
                    {guestLinks.map((link) => {
                        if (link.type === 'tools') {
                            return (
                                <div key="tools-mobile" style={{ borderBottom: '1px solid #f1f5f9', padding: '12px 0' }}>
                                    <div style={{ marginBottom: 8, color: toolsActive ? '#3E65FE' : '#4a4a68', fontSize: 14, fontWeight: 700 }}>Công cụ</div>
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
                            <Link key={link.href} to={link.href} onClick={onClose} style={{ display: 'block', padding: '12px 0', fontSize: 14, fontWeight: 600, color: '#4a4a68', textDecoration: 'none', borderBottom: '1px solid #f1f5f9' }}>{link.label}</Link>
                        );
                    })}
                    <Link to="/login" onClick={onClose} style={{ display: 'block', marginTop: 12, textAlign: 'center', padding: '12px 0', fontSize: 14, fontWeight: 700, color: '#fff', borderRadius: 10, textDecoration: 'none', background: 'linear-gradient(90deg, #3E65FE, #6366F1)' }}>Đăng nhập hệ thống</Link>
                </>
            )}
        </div>
    );
}
