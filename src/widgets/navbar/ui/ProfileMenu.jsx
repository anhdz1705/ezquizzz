import { useEffect, useRef } from 'react';
import { ChevronDown, LogOut, Settings, UserRound } from 'lucide-react';

/** Chip hồ sơ + menu điều hướng cá nhân. */
export default function ProfileMenu({
    open,
    onToggle,
    onClose,
    user,
    avatarUrl,
    accentGradient,
    profilePath,
    settingsPath,
    onNavigate,
    onLogoutRequest,
}) {
    const profileMenuRef = useRef(null);

    useEffect(() => {
        if (!open) return undefined;

        const handleClickOutside = (event) => {
            if (profileMenuRef.current && !profileMenuRef.current.contains(event.target)) {
                onClose();
            }
        };
        const handleKeyDown = (event) => {
            if (event.key === 'Escape') onClose();
        };

        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('keydown', handleKeyDown);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [open, onClose]);

    return (
        <div className="nav-profile-menu-wrap" ref={profileMenuRef}>
            <button
                type="button"
                className={`nav-user-chip ${open ? 'is-open' : ''}`}
                onClick={onToggle}
                aria-haspopup="menu"
                aria-expanded={open}
            >
                <div className="nav-avatar-shell">
                    <div className="nav-avatar" style={{
                        width: 28,
                        height: 28,
                        borderRadius: '50%',
                        background: accentGradient,
                        color: '#fff',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: 11,
                        fontWeight: 800,
                        overflow: 'hidden',
                    }}>
                        {avatarUrl ? (
                            <img src={avatarUrl} alt="Ảnh đại diện" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        ) : user.name?.[0]}
                    </div>
                </div>
                <span className="nav-user-chip__name">{user.name}</span>
                <ChevronDown className="nav-user-chip__chevron" size={14} strokeWidth={2.5} />
            </button>

            {open && (
                <div className="nav-profile-menu" role="menu">
                    <button type="button" role="menuitem" className="nav-profile-menu__item" onClick={() => onNavigate(profilePath)}>
                        <UserRound size={16} />
                        {user?.role === 'admin' ? 'Bảng điều khiển' : 'Hồ sơ cá nhân'}
                    </button>
                    {settingsPath && settingsPath !== profilePath && (
                        <button type="button" role="menuitem" className="nav-profile-menu__item" onClick={() => onNavigate(settingsPath)}>
                            <Settings size={16} />
                            Cài đặt hệ thống
                        </button>
                    )}
                    <button
                        type="button"
                        role="menuitem"
                        className="nav-profile-menu__item nav-profile-menu__item--danger"
                        onClick={onLogoutRequest}
                    >
                        <LogOut size={16} />
                        Đăng xuất
                    </button>
                </div>
            )}
        </div>
    );
}
