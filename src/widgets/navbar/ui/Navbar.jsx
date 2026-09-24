import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Coins } from 'lucide-react';
import { useAuth } from '@/features/auth';
import { toBackendUrl } from '@/shared/api/config';
import { confirmActiveNavigation } from '@/shared/lib/navigationGuard';
import { useGuardedNavigate } from '@/shared/lib/useGuardedNavigate';
import myLogo from '@/assets/images/logo.webp';
import { formatCreditCount } from '../lib/format';
import { useNotifications } from '../model/useNotifications';
import { useTeacherCredits } from '../model/useTeacherCredits';
import GuestNavLinks from './GuestNavLinks';
import NotificationsBell from './NotificationsBell';
import ProfileMenu from './ProfileMenu';
import MobileMenu from './MobileMenu';
import LogoutConfirmModal from './LogoutConfirmModal';
// Các toggle responsive trong navbar.css dùng !important nên miễn nhiễm thứ tự
// cascade — an toàn để import CSS thường (ARCH-024).
import '../navbar.css';

export default function Navbar() {
    const [isOpen, setIsOpen] = useState(false);
    const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
    const [showNotifications, setShowNotifications] = useState(false);
    const [showProfileMenu, setShowProfileMenu] = useState(false);
    const location = useLocation();
    const navigate = useGuardedNavigate();
    const { user, logout, loading: authLoading } = useAuth();

    const {
        notifications,
        unreadCount,
        notificationsLoading,
        loadNotifications,
        markAllAsRead,
        markOneAsRead,
    } = useNotifications(user);
    const { teacherCredits, teacherSubscription } = useTeacherCredits(user);

    const role = user?.role || 'student';
    const accentGradient = role === 'teacher'
        ? 'linear-gradient(90deg, #059669, #0891b2)'
        : role === 'admin'
            ? 'linear-gradient(90deg, #6366f1, #8b5cf6)'
            : 'linear-gradient(135deg, #3E65FE, #D23CFF)';
    const rawAvatarUrl = user?.avatarUrl || user?.avatar;
    const avatarUrl = rawAvatarUrl?.startsWith('/uploads') ? toBackendUrl(rawAvatarUrl) : rawAvatarUrl;
    const teacherPlanCode = teacherSubscription?.planCode;
    const hasTeacherProBadge = role === 'teacher' && teacherPlanCode === 'teacher_pro';
    const hasTeacherOrgBadge = role === 'teacher' && (teacherPlanCode === 'organization' || teacherPlanCode === 'org');

    const isActive = (path) => location.pathname === path;

    const homePath = authLoading
        ? location.pathname || '/'
        : user
            ? role === 'teacher'
                ? '/teacher/dashboard'
                : role === 'admin'
                    ? '/admin/dashboard'
                    : '/dashboard'
            : '/';
    const profilePath = role === 'teacher'
        ? '/teacher/dashboard?tab=profile'
        : role === 'admin'
            ? '/admin/dashboard'
            : '/dashboard?tab=profile';
    const settingsPath = role === 'admin' ? '/admin/dashboard' : profilePath;
    const toolsActive = location.pathname.startsWith('/tools');

    const handleLogout = () => {
        if (!confirmActiveNavigation()) return;
        logout();
        navigate('/', { bypassGuard: true });
        setIsOpen(false);
        setShowNotifications(false);
        setShowProfileMenu(false);
    };

    const handleProfileMenuNavigate = (path) => {
        navigate(path);
        setShowProfileMenu(false);
        setShowNotifications(false);
        setIsOpen(false);
    };

    const handleOpenNotifications = () => {
        setShowProfileMenu(false);
        setShowNotifications(true);
        loadNotifications();
    };

    const handleNotificationClick = async (notification) => {
        if (!notification.isRead) {
            await markOneAsRead(notification);
        }

        if (notification.link) {
            navigate(notification.link);
            setShowNotifications(false);
            setIsOpen(false);
        }
    };

    const isPortalNav = Boolean(user) && !authLoading;
    const navShellClass = `nav-shell ${isPortalNav ? `nav-shell--portal nav-shell--${role}` : ''}`;

    return (
        <nav style={{
            position: 'sticky',
            top: 0,
            zIndex: 50,
            background: '#fff',
            borderBottom: '1px solid #eef0f4',
            boxShadow: '0 1px 3px rgba(0, 0, 0, 0.02)',
            fontFamily: "'Inter', sans-serif",
        }}>
            <div className={navShellClass}>
                <div className="nav-shell__inner">
                    <Link to={homePath} className="nav-logo-link">
                        <img
                            src={myLogo}
                            alt="EzQuizzz Logo"
                            style={{ height: '70px', width: 'auto', objectFit: 'contain' }}
                        />
                    </Link>


                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }} className="nav-desktop">
                        {!authLoading && !user && (
                            <GuestNavLinks
                                isActive={isActive}
                                toolsActive={toolsActive}
                                onNavigate={() => setIsOpen(false)}
                            />
                        )}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }} className="nav-desktop">
                        {authLoading ? (
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }} aria-hidden="true">
                                <span style={{ width: 86, height: 12, borderRadius: 999, background: '#eef2f7' }} />
                                <span style={{ width: 38, height: 38, borderRadius: '50%', background: '#eef2f7' }} />
                            </div>
                        ) : user ? (
                            <>
                                {role === 'teacher' && teacherCredits !== null && (
                                    <div
                                        className="teacher-credit-pill"
                                        title="AI Credits còn lại"
                                        aria-label={`AI Credits còn lại: ${formatCreditCount(teacherCredits)}`}
                                    >
                                        <Coins size={17} strokeWidth={2.4} />
                                        <span>{formatCreditCount(teacherCredits)}</span>
                                    </div>
                                )}
                                <NotificationsBell
                                    open={showNotifications}
                                    onOpen={handleOpenNotifications}
                                    onClose={() => setShowNotifications(false)}
                                    notifications={notifications}
                                    unreadCount={unreadCount}
                                    loading={notificationsLoading}
                                    onRefresh={loadNotifications}
                                    onMarkAll={markAllAsRead}
                                    onItemClick={handleNotificationClick}
                                />
                                <ProfileMenu
                                    open={showProfileMenu}
                                    onToggle={() => {
                                        setShowProfileMenu((open) => !open);
                                        setShowNotifications(false);
                                    }}
                                    onClose={() => setShowProfileMenu(false)}
                                    user={user}
                                    avatarUrl={avatarUrl}
                                    accentGradient={accentGradient}
                                    hasTeacherProBadge={hasTeacherProBadge}
                                    hasTeacherOrgBadge={hasTeacherOrgBadge}
                                    profilePath={profilePath}
                                    settingsPath={settingsPath}
                                    onNavigate={handleProfileMenuNavigate}
                                    onLogoutRequest={() => {
                                        setShowProfileMenu(false);
                                        setShowLogoutConfirm(true);
                                    }}
                                />
                            </>
                        ) : (
                            <>
                                <Link to="/login" className="nav-guest-link nav-login-link" style={{ padding: '8px 18px', fontSize: 14, fontWeight: 600, color: '#4a4a68', textDecoration: 'none' }}>Đăng nhập</Link>
                                <Link to="/register" className="nav-register-link" style={{
                                    padding: '10px 22px',
                                    fontSize: 13,
                                    fontWeight: 700,
                                    color: '#fff',
                                    textDecoration: 'none',
                                    borderRadius: 50,
                                    background: 'linear-gradient(90deg,#3E65FE,#D23CFF)',
                                }}>Đăng ký miễn phí</Link>
                            </>
                        )}
                    </div>

                    <button
                        onClick={() => {
                            if (!authLoading) setIsOpen(!isOpen);
                        }}
                        className="nav-mobile-btn"
                        disabled={authLoading}
                        aria-label={isOpen ? 'Đóng menu' : 'Mở menu'}
                        style={{
                        display: 'none',
                        padding: 8,
                        background: 'none',
                        border: 'none',
                        cursor: authLoading ? 'default' : 'pointer',
                        color: '#4a4a68',
                        opacity: authLoading ? 0.45 : 1,
                    }}>
                        <svg width="22" height="22" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            {isOpen
                                ? <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                                : <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />}
                        </svg>
                    </button>
                </div>
            </div>

            {isOpen && !authLoading && (
                <MobileMenu
                    user={user}
                    avatarUrl={avatarUrl}
                    accentGradient={accentGradient}
                    hasTeacherProBadge={hasTeacherProBadge}
                    hasTeacherOrgBadge={hasTeacherOrgBadge}
                    toolsActive={toolsActive}
                    profilePath={profilePath}
                    settingsPath={settingsPath}
                    onNavigate={handleProfileMenuNavigate}
                    onLogoutRequest={() => {
                        setIsOpen(false);
                        setShowLogoutConfirm(true);
                    }}
                    onClose={() => setIsOpen(false)}
                />
            )}

            {showLogoutConfirm && (
                <LogoutConfirmModal
                    onCancel={() => setShowLogoutConfirm(false)}
                    onConfirm={() => {
                        setShowLogoutConfirm(false);
                        handleLogout();
                    }}
                />
            )}
        </nav>
    );
}
