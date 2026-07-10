import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ChevronDown, Coins, Crown, ListOrdered, LogOut, Settings, Shuffle, Timer, UserRound, Users } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { toBackendUrl } from '../services/apiConfig';
import {
    getNotifications,
    markAllNotificationsAsRead,
    markNotificationAsRead,
} from '../services/notificationService';
import { getTeacherSubscription } from '../services/teacherService';
import myLogo from '../assets/images/logo (2).png';

function formatRelativeTime(value) {
    if (!value) return '';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';

    const seconds = Math.max(Math.floor((Date.now() - date.getTime()) / 1000), 0);
    if (seconds < 60) return 'Vừa xong';
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes} phút trước`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} giờ trước`;
    const days = Math.floor(hours / 24);
    if (days < 7) return `${days} ngày trước`;
    return date.toLocaleDateString('vi-VN');
}

function formatCreditCount(value = 0) {
    return (Number(value) || 0).toLocaleString('vi-VN');
}

export default function Navbar() {
    const [isOpen, setIsOpen] = useState(false);
    const [toolsOpen, setToolsOpen] = useState(false);
    const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
    const [showNotifications, setShowNotifications] = useState(false);
    const [showProfileMenu, setShowProfileMenu] = useState(false);
    const [notifications, setNotifications] = useState([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const [notificationsLoading, setNotificationsLoading] = useState(false);
    const [teacherCredits, setTeacherCredits] = useState(null);
    const [teacherSubscription, setTeacherSubscription] = useState(null);
    const notificationRef = useRef(null);
    const profileMenuRef = useRef(null);
    const location = useLocation();
    const navigate = useNavigate();
    const { user, logout, loading: authLoading } = useAuth();

    const loadNotifications = useCallback(async () => {
        if (!user) return;
        setNotificationsLoading(true);
        try {
            const result = await getNotifications(8);
            setNotifications(result.data || []);
            setUnreadCount(Number(result.unreadCount || 0));
        } catch (error) {
            console.error('Không thể tải thông báo:', error);
        } finally {
            setNotificationsLoading(false);
        }
    }, [user]);

    const loadTeacherCredits = useCallback(async () => {
        if (user?.role !== 'teacher') {
            setTeacherCredits(null);
            setTeacherSubscription(null);
            return;
        }

        try {
            const result = await getTeacherSubscription();
            const currentSubscription = result.subscription || result.data;
            setTeacherCredits(Number(currentSubscription?.remainingCredits ?? 0));
            setTeacherSubscription(currentSubscription || null);
        } catch (error) {
            console.error('Không thể tải AI Credits:', error);
            setTeacherCredits(null);
            setTeacherSubscription(null);
        }
    }, [user?.id, user?.role]);

    useEffect(() => {
        if (!user) {
            setNotifications([]);
            setUnreadCount(0);
            return undefined;
        }

        loadNotifications();
        const timer = setInterval(loadNotifications, 60000);
        return () => clearInterval(timer);
    }, [loadNotifications, user]);

    useEffect(() => {
        loadTeacherCredits();
    }, [loadTeacherCredits]);

    useEffect(() => {
        if (user?.role !== 'teacher') return undefined;

        const handleSubscriptionUpdated = () => loadTeacherCredits();
        window.addEventListener('teacher-subscription-updated', handleSubscriptionUpdated);
        return () => window.removeEventListener('teacher-subscription-updated', handleSubscriptionUpdated);
    }, [loadTeacherCredits, user?.role]);

    useEffect(() => {
        if (!showNotifications) return undefined;

        const handleClickOutside = (event) => {
            if (notificationRef.current && !notificationRef.current.contains(event.target)) {
                setShowNotifications(false);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [showNotifications]);

    useEffect(() => {
        if (!showProfileMenu) return undefined;

        const handleClickOutside = (event) => {
            if (profileMenuRef.current && !profileMenuRef.current.contains(event.target)) {
                setShowProfileMenu(false);
            }
        };
        const handleKeyDown = (event) => {
            if (event.key === 'Escape') setShowProfileMenu(false);
        };

        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('keydown', handleKeyDown);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [showProfileMenu]);

    const role = user?.role || 'student';
    const accentGradient = role === 'teacher'
        ? 'linear-gradient(90deg, #059669, #0891b2)'
        : role === 'admin'
            ? 'linear-gradient(90deg, #6366f1, #8b5cf6)'
            : 'linear-gradient(135deg, #3E65FE, #D23CFF)';
    const accentColor = role === 'teacher' ? '#059669' : role === 'admin' ? '#6366f1' : '#3E65FE';
    const rawAvatarUrl = user?.avatarUrl || user?.avatar;
    const avatarUrl = rawAvatarUrl?.startsWith('/uploads') ? toBackendUrl(rawAvatarUrl) : rawAvatarUrl;
    const hasTeacherProBadge = role === 'teacher' && teacherSubscription?.planCode === 'teacher_pro';

    const isActive = (path) => location.pathname === path;

    const guestLinks = [
        { href: '/features', label: 'Tính năng' },
        { href: '/pricing', label: 'Bảng giá' },
        { href: '/#about', label: 'Giới thiệu' },
        { href: '/#testimonials', label: 'Đánh giá' },
        { href: '/faq', label: 'FAQ' },
        { type: 'tools', label: 'Công cụ' },
        { href: '/contact', label: 'Liên hệ' },
    ];

    const toolLinks = [
        {
            href: '/tools/random-wheel',
            label: 'Vòng quay ngẫu nhiên',
            description: 'Bốc thăm tên, nhóm, câu hỏi.',
            icon: Shuffle,
        },
        {
            label: 'Chia nhóm nhanh',
            description: 'Tạo nhóm học viên tự động.',
            icon: Users,
            disabled: true,
        },
        {
            label: 'Bốc thứ tự trình bày',
            description: 'Xếp lượt báo cáo công bằng.',
            icon: ListOrdered,
            disabled: true,
        },
        {
            label: 'Đếm ngược phòng thi',
            description: 'Canh giờ làm bài trên lớp.',
            icon: Timer,
            disabled: true,
        },
    ];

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
        logout();
        navigate('/');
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

    const handleMarkAllNotificationsRead = async () => {
        try {
            await markAllNotificationsAsRead();
            setNotifications((items) => items.map((item) => ({ ...item, isRead: true })));
            setUnreadCount(0);
        } catch (error) {
            console.error('Không thể đánh dấu thông báo đã đọc:', error);
        }
    };

    const handleNotificationClick = async (notification) => {
        if (!notification.isRead) {
            try {
                await markNotificationAsRead(notification.id);
                setNotifications((items) => items.map((item) => (
                    item.id === notification.id ? { ...item, isRead: true } : item
                )));
                setUnreadCount((count) => Math.max(count - 1, 0));
            } catch (error) {
                console.error('Không thể cập nhật thông báo:', error);
            }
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
                        {!authLoading && !user && guestLinks.map((link) => {
                            if (link.type === 'tools') {
                                return (
                                    <div
                                        key="tools"
                                        className="nav-tools"
                                        onMouseEnter={() => setToolsOpen(true)}
                                        onMouseLeave={() => setToolsOpen(false)}
                                        style={{ position: 'relative' }}
                                    >
                                        <button
                                            type="button"
                                            className={`nav-guest-link nav-tools-button ${toolsActive ? 'is-active' : ''}`}
                                            onClick={() => setToolsOpen((open) => !open)}
                                            aria-expanded={toolsOpen}
                                            style={{
                                                display: 'inline-flex',
                                                alignItems: 'center',
                                                gap: 6,
                                                padding: '8px 18px',
                                                border: 0,
                                                background: 'transparent',
                                                fontSize: 14,
                                                fontWeight: 600,
                                                color: toolsActive ? '#3E65FE' : '#4a4a68',
                                                cursor: 'pointer',
                                                fontFamily: "'Inter', sans-serif",
                                            }}
                                        >
                                            {link.label}
                                            <ChevronDown size={15} strokeWidth={2.4} />
                                        </button>
                                        {toolsOpen && (
                                            <div className="nav-tools-menu">
                                                {toolLinks.map((tool) => {
                                                    const Icon = tool.icon;
                                                    const item = (
                                                        <>
                                                            <span className="nav-tools-menu__icon"><Icon size={17} /></span>
                                                            <span>
                                                                <strong>{tool.label}</strong>
                                                                <small>{tool.description}</small>
                                                            </span>
                                                            {tool.disabled && <em>Sắp có</em>}
                                                        </>
                                                    );

                                                    return tool.disabled ? (
                                                        <span key={tool.label} className="nav-tools-menu__item is-disabled">
                                                            {item}
                                                        </span>
                                                    ) : (
                                                        <Link
                                                            key={tool.href}
                                                            to={tool.href}
                                                            className={`nav-tools-menu__item ${isActive(tool.href) ? 'is-active' : ''}`}
                                                            onClick={() => {
                                                                setToolsOpen(false);
                                                                setIsOpen(false);
                                                            }}
                                                        >
                                                            {item}
                                                        </Link>
                                                    );
                                                })}
                                            </div>
                                        )}
                                    </div>
                                );
                            }

                            const isRoute = link.href.startsWith('/');
                            const Tag = isRoute ? Link : 'a';
                            const linkProps = isRoute ? { to: link.href } : { href: link.href };
                            return (
                                <Tag key={link.href} {...linkProps} className={`nav-guest-link ${isRoute && isActive(link.href) ? 'is-active' : ''}`} style={{
                                    padding: '8px 18px',
                                    fontSize: 14,
                                    fontWeight: 600,
                                    textDecoration: 'none',
                                    color: isRoute && isActive(link.href) ? '#3E65FE' : '#4a4a68',
                                }}>
                                    {link.label}
                                </Tag>
                            );
                        })}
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
                                <div ref={notificationRef} style={{ position: 'relative', marginRight: 8 }}>
                                    <button onClick={handleOpenNotifications} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 8, display: 'flex', position: 'relative' }} aria-label="Thông báo">
                                        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#475569" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path></svg>
                                        {unreadCount > 0 && (
                                            <span style={{ position: 'absolute', top: 2, right: 2, minWidth: 17, height: 17, padding: '0 4px', background: '#ef4444', borderRadius: 999, border: '2px solid #fff', color: '#fff', fontSize: 10, fontWeight: 800, lineHeight: '13px', textAlign: 'center' }}>
                                                {unreadCount > 9 ? '9+' : unreadCount}
                                            </span>
                                        )}
                                    </button>
                                    {showNotifications && (
                                        <div style={{ position: 'absolute', top: '100%', right: -60, width: 320, background: '#fff', borderRadius: 12, boxShadow: '0 10px 40px rgba(0,0,0,0.1)', border: '1px solid #e2e8f0', zIndex: 50, overflow: 'hidden', animation: 'fadeInUp 0.2s ease-out' }}>
                                            <div style={{ padding: '12px 16px', borderBottom: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                <strong style={{ fontSize: 14, color: '#0f172a' }}>Thông báo</strong>
                                                <button type="button" onClick={handleMarkAllNotificationsRead} disabled={!unreadCount} style={{ fontSize: 12, color: unreadCount ? '#3b82f6' : '#94a3b8', cursor: unreadCount ? 'pointer' : 'default', fontWeight: 600, background: 'none', border: 'none', padding: 0 }}>Đánh dấu đã đọc</button>
                                            </div>
                                            <div style={{ maxHeight: 300, overflowY: 'auto' }}>
                                                {notificationsLoading && notifications.length === 0 ? (
                                                    <div style={{ padding: 18, color: '#64748b', fontSize: 13, textAlign: 'center' }}>Đang tải thông báo...</div>
                                                ) : notifications.length > 0 ? notifications.map((notification) => (
                                                    <button type="button" key={notification.id} onClick={() => handleNotificationClick(notification)} style={{ width: '100%', textAlign: 'left', padding: '12px 16px', border: 0, borderBottom: '1px solid #f8fafc', background: notification.isRead ? '#fff' : '#eff6ff', cursor: notification.link ? 'pointer' : 'default' }} className="notification-item">
                                                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, marginBottom: 4 }}>
                                                            <strong style={{ fontSize: 13, color: '#1e293b' }}>{notification.title}</strong>
                                                            <span style={{ fontSize: 11, color: '#94a3b8', whiteSpace: 'nowrap' }}>{formatRelativeTime(notification.createdAt)}</span>
                                                        </div>
                                                        <p style={{ margin: 0, fontSize: 12, color: '#475569', lineHeight: 1.5 }}>{notification.message}</p>
                                                    </button>
                                                )) : (
                                                    <div style={{ padding: 18, color: '#64748b', fontSize: 13, textAlign: 'center' }}>Chưa có thông báo mới.</div>
                                                )}
                                            </div>
                                            <button type="button" onClick={loadNotifications} style={{ width: '100%', padding: '10px', textAlign: 'center', background: '#f8fafc', fontSize: 13, color: '#64748b', cursor: 'pointer', fontWeight: 600, border: 0 }}>Làm mới</button>
                                        </div>
                                    )}
                                </div>
                                <div className="nav-profile-menu-wrap" ref={profileMenuRef}>
                                    <button
                                        type="button"
                                        className={`nav-user-chip ${showProfileMenu ? 'is-open' : ''}`}
                                        onClick={() => {
                                            setShowProfileMenu((open) => !open);
                                            setShowNotifications(false);
                                        }}
                                        aria-haspopup="menu"
                                        aria-expanded={showProfileMenu}
                                    >
                                        <div className={`nav-avatar-shell ${hasTeacherProBadge ? 'nav-avatar-shell--pro' : ''}`}>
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
                                        {hasTeacherProBadge && (
                                            <span className="nav-user-chip-pro-badge" title="Teacher Pro" aria-label="Teacher Pro">
                                                <Crown size={9} strokeWidth={3} fill="#ffffff" color="#ffffff" />
                                            </span>
                                        )}
                                    </button>

                                    {showProfileMenu && (
                                        <div className="nav-profile-menu" role="menu">
                                            <button type="button" role="menuitem" className="nav-profile-menu__item" onClick={() => handleProfileMenuNavigate(profilePath)}>
                                                <UserRound size={16} />
                                                Hồ sơ cá nhân
                                            </button>
                                            <button type="button" role="menuitem" className="nav-profile-menu__item" onClick={() => handleProfileMenuNavigate(settingsPath)}>
                                                <Settings size={16} />
                                                Cài đặt hệ thống
                                            </button>
                                            <button
                                                type="button"
                                                role="menuitem"
                                                className="nav-profile-menu__item nav-profile-menu__item--danger"
                                                onClick={() => {
                                                    setShowProfileMenu(false);
                                                    setShowLogoutConfirm(true);
                                                }}
                                            >
                                                <LogOut size={16} />
                                                Đăng xuất
                                            </button>
                                        </div>
                                    )}
                                </div>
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
                <div style={{ borderTop: '1px solid #eef0f4', padding: '16px 20px', background: '#fff' }} className="nav-mobile-menu">
                    {user ? (
                        <>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 0', marginBottom: 8 }}>
                                <div className={`nav-avatar-shell ${hasTeacherProBadge ? 'nav-avatar-shell--pro' : ''}`}>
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
                                </div>
                                <div>
                                    <div className="nav-mobile-user-name">
                                        <span style={{ fontSize: 14, fontWeight: 700, color: '#1a1a2e' }}>{user.name}</span>
                                    </div>
                                    <div style={{ fontSize: 12, color: '#94a3b8' }}>{user.email}</div>
                                </div>
                            </div>
                            <div className="nav-mobile-account-actions">
                                <button type="button" onClick={() => handleProfileMenuNavigate(profilePath)}>
                                    <UserRound size={16} />
                                    Hồ sơ cá nhân
                                </button>
                                <button type="button" onClick={() => handleProfileMenuNavigate(settingsPath)}>
                                    <Settings size={16} />
                                    Cài đặt hệ thống
                                </button>
                                <button
                                    type="button"
                                    className="is-danger"
                                    onClick={() => {
                                        setIsOpen(false);
                                        setShowLogoutConfirm(true);
                                    }}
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
                                                        <Link key={tool.href} to={tool.href} onClick={() => setIsOpen(false)} className="nav-mobile-tool">{content}</Link>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    );
                                }

                                return (
                                    <Link key={link.href} to={link.href} onClick={() => setIsOpen(false)} style={{ display: 'block', padding: '12px 0', fontSize: 14, fontWeight: 600, color: '#4a4a68', textDecoration: 'none', borderBottom: '1px solid #f1f5f9' }}>{link.label}</Link>
                                );
                            })}
                            <Link to="/register" onClick={() => setIsOpen(false)} style={{ display: 'block', marginTop: 12, textAlign: 'center', padding: '12px 0', fontSize: 14, fontWeight: 700, color: '#fff', borderRadius: 10, textDecoration: 'none', background: 'linear-gradient(90deg,#3E65FE,#D23CFF)' }}>Đăng nhập / Đăng ký</Link>
                        </>
                    )}
                </div>
            )}

            {showLogoutConfirm && (
                <div style={{
                    position: 'fixed',
                    top: 0, left: 0, right: 0, bottom: 0,
                    backgroundColor: 'rgba(15, 23, 42, 0.4)',
                    backdropFilter: 'blur(4px)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    zIndex: 100
                }}>
                    <div style={{
                        background: '#fff',
                        borderRadius: 16,
                        padding: 24,
                        width: '90%',
                        maxWidth: 360,
                        boxShadow: '0 20px 40px rgba(0,0,0,0.1)',
                        animation: 'fadeInUp 0.2s ease-out'
                    }}>
                        <h3 style={{ margin: '0 0 12px 0', fontSize: 22, fontWeight: 700, color: '#0f172a' }}>Xác nhận đăng xuất</h3>
                        <p style={{ margin: '0 0 24px 0', fontSize: 14, color: '#64748b', lineHeight: 1.5 }}>
                            Bạn có chắc chắn muốn đăng xuất khỏi tài khoản hiện tại không?
                        </p>
                        <div style={{ display: 'flex', gap: 12 }}>
                            <button
                                onClick={() => setShowLogoutConfirm(false)}
                                className="modal-cancel-btn"
                                style={{
                                    flex: 1,
                                    padding: '10px 0',
                                    borderRadius: 8,
                                    border: '1px solid #e2e8f0',
                                    background: '#fff',
                                    color: '#475569',
                                    fontWeight: 600,
                                    cursor: 'pointer'
                                }}
                            >
                                Hủy bỏ
                            </button>
                            <button
                                onClick={() => {
                                    setShowLogoutConfirm(false);
                                    handleLogout();
                                }}
                                className="modal-confirm-btn"
                                style={{
                                    flex: 1,
                                    padding: '10px 0',
                                    borderRadius: 8,
                                    border: 'none',
                                    background: '#ef4444',
                                    color: '#fff',
                                    fontWeight: 600,
                                    cursor: 'pointer'
                                }}
                            >
                                Đăng xuất
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <style>{`
                .nav-shell {
                    max-width: 100%;
                    margin: 0 auto;
                    padding: 0 24px;
                }
                .nav-shell__inner {
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    height: 72px;
                }
                .nav-logo-link {
                    display: flex;
                    align-items: center;
                    flex: 0 0 auto;
                    text-decoration: none;
                }
                .nav-shell--portal {
                    padding: 0 32px;
                }
                .nav-shell--portal.nav-shell--teacher {
                    max-width: 1520px;
                    padding: 0 24px;
                }
                .nav-shell--portal .nav-shell__inner {
                    display: grid;
                    grid-template-columns: 260px minmax(0, 1fr) auto;
                    gap: 24px;
                }
                .nav-shell--portal .nav-logo-link {
                    width: 260px;
                    justify-content: center;
                }
                .teacher-credit-pill {
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    gap: 5px;
                    padding: 8px 4px;
                    color: #b45309;
                    font-size: 13px;
                    font-weight: 850;
                    line-height: 1;
                    white-space: nowrap;
                }
                .teacher-credit-pill svg {
                    color: #d97706;
                    flex: 0 0 auto;
                }
                .nav-user-chip {
                    position: relative;
                    display: inline-flex;
                    align-items: center;
                    gap: 8px;
                    min-height: 42px;
                    max-width: 220px;
                    padding: 6px 10px 6px 6px;
                    border-radius: 999px;
                    background: #f6f8ff;
                    border: 1px solid #eef0f4;
                    box-shadow: 0 6px 16px rgba(15, 23, 42, 0.04);
                    color: #1a1a2e;
                    cursor: pointer;
                    font-family: 'Inter', sans-serif;
                    transition: border-color 180ms ease, box-shadow 180ms ease, background 180ms ease;
                }
                .nav-user-chip:hover,
                .nav-user-chip.is-open {
                    background: #ffffff;
                    border-color: #dbe4ff;
                    box-shadow: 0 10px 24px rgba(15, 23, 42, 0.08);
                }
                .nav-user-chip__name {
                    max-width: 118px;
                    overflow: hidden;
                    text-overflow: ellipsis;
                    white-space: nowrap;
                    font-size: 13px;
                    font-weight: 750;
                    color: #1a1a2e;
                }
                .nav-user-chip__chevron {
                    flex: 0 0 auto;
                    color: #94a3b8;
                    transition: transform 180ms ease, color 180ms ease;
                }
                .nav-user-chip.is-open .nav-user-chip__chevron {
                    color: #475569;
                    transform: rotate(180deg);
                }
                .nav-profile-menu-wrap {
                    position: relative;
                }
                .nav-profile-menu {
                    position: absolute;
                    top: calc(100% + 10px);
                    right: 0;
                    z-index: 70;
                    width: 220px;
                    padding: 8px;
                    border: 1px solid #e2e8f0;
                    border-radius: 14px;
                    background: #ffffff;
                    box-shadow: 0 18px 45px rgba(15, 23, 42, 0.14);
                    animation: fadeInUp 0.18s ease-out;
                }
                .nav-profile-menu::before {
                    content: '';
                    position: absolute;
                    top: -6px;
                    right: 22px;
                    width: 10px;
                    height: 10px;
                    border-top: 1px solid #e2e8f0;
                    border-left: 1px solid #e2e8f0;
                    background: #ffffff;
                    transform: rotate(45deg);
                }
                .nav-profile-menu__item {
                    position: relative;
                    z-index: 1;
                    display: flex;
                    align-items: center;
                    gap: 10px;
                    width: 100%;
                    min-height: 40px;
                    padding: 0 10px;
                    border: 0;
                    border-radius: 10px;
                    background: transparent;
                    color: #334155;
                    cursor: pointer;
                    font-family: 'Inter', sans-serif;
                    font-size: 13px;
                    font-weight: 750;
                    text-align: left;
                    transition: background 160ms ease, color 160ms ease, transform 160ms ease;
                }
                .nav-profile-menu__item:hover {
                    background: #f8fafc;
                    color: #1d4ed8;
                    transform: translateX(2px);
                }
                .nav-profile-menu__item svg {
                    color: currentColor;
                    flex: 0 0 auto;
                }
                .nav-profile-menu__item--danger {
                    color: #dc2626;
                }
                .nav-profile-menu__item--danger:hover {
                    background: #fef2f2;
                    color: #b91c1c;
                }
                .nav-user-chip-pro-badge {
                    position: absolute;
                    top: -8px;
                    right: 4px;
                    z-index: 3;
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    width: 18px;
                    height: 18px;
                    border: 1.5px solid #ffffff;
                    border-radius: 50%;
                    background: linear-gradient(135deg, #fbbf24 0%, #f59e0b 100%);
                    box-shadow: 0 4px 10px rgba(120, 53, 15, 0.25);
                    pointer-events: none;
                    color: #ffffff;
                }
                .nav-avatar-shell {
                    position: relative;
                    display: inline-flex;
                    flex: 0 0 auto;
                }
                .nav-avatar-shell--pro {
                    position: relative;
                }
                .nav-avatar-shell--pro::before {
                    content: '';
                    position: absolute;
                    inset: -2px;
                    border-radius: 50%;
                    background: conic-gradient(from 0deg, #fbbf24, #f59e0b, #ec4899, #8b5cf6, #fbbf24);
                    animation: tprofileProRotate 4s linear infinite;
                    z-index: 0;
                }
                .nav-avatar-shell--pro::after {
                    content: '';
                    position: absolute;
                    inset: -2px;
                    border-radius: 50%;
                    background: conic-gradient(from 0deg, #fbbf24, #f59e0b, #ec4899, #8b5cf6, #fbbf24);
                    animation: tprofileProRotate 4s linear infinite;
                    z-index: 0;
                    filter: blur(3px);
                    opacity: 0.6;
                }
                .nav-avatar-shell--pro .nav-avatar {
                    border: 1.5px solid #ffffff;
                    z-index: 1;
                }
                .nav-avatar {
                    position: relative;
                    isolation: isolate;
                    transition: transform 180ms ease, box-shadow 180ms ease;
                }
                .nav-avatar img {
                    border-radius: inherit;
                }
                .nav-avatar-pro-badge {
                    position: absolute;
                    right: -2px;
                    bottom: -2px;
                    z-index: 2;
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    width: 14px;
                    height: 14px;
                    border: 1.5px solid #ffffff;
                    border-radius: 50%;
                    background: linear-gradient(135deg, #fbbf24 0%, #f59e0b 100%);
                    box-shadow: 0 2px 6px rgba(120, 53, 15, 0.2);
                    color: #ffffff;
                }
                .nav-avatar-pro-badge--mobile {
                    right: -3px;
                    bottom: -3px;
                    width: 16px;
                    height: 16px;
                }
                .nav-mobile-user-name {
                    display: flex;
                    align-items: center;
                    gap: 6px;
                    min-width: 0;
                    flex-wrap: wrap;
                }
                .notification-item {
                    transition: all 0.2s ease;
                }
                .notification-item:hover {
                    background-color: #f1f5f9 !important;
                }
                .nav-guest-link {
                    position: relative;
                    border-radius: 10px;
                    transition: color 0.18s ease, background 0.18s ease, transform 0.18s ease;
                }
                .nav-guest-link::after {
                    content: "";
                    position: absolute;
                    left: 18px;
                    right: 18px;
                    bottom: 2px;
                    height: 2px;
                    border-radius: 999px;
                    background: linear-gradient(90deg, #3E65FE, #D23CFF);
                    opacity: 0;
                    transform: scaleX(0.35);
                    transform-origin: center;
                    transition: opacity 0.18s ease, transform 0.18s ease;
                }
                .nav-guest-link:hover,
                .nav-guest-link.is-active,
                .nav-tools:hover .nav-tools-button {
                    background: #f3f7ff !important;
                    color: #2563eb !important;
                    transform: translateY(-1px);
                }
                .nav-guest-link:hover::after,
                .nav-guest-link.is-active::after,
                .nav-tools:hover .nav-tools-button::after {
                    opacity: 1;
                    transform: scaleX(1);
                }
                .nav-tools-button svg {
                    transition: transform 0.18s ease;
                }
                .nav-tools:hover .nav-tools-button svg,
                .nav-tools-button[aria-expanded="true"] svg {
                    transform: rotate(180deg);
                }
                .nav-login-link:hover {
                    color: #2563eb !important;
                }
                .nav-register-link {
                    position: relative;
                    overflow: hidden;
                    box-shadow: 0 12px 22px rgba(62, 101, 254, 0.18);
                    transition: transform 0.18s ease, box-shadow 0.18s ease, filter 0.18s ease;
                }
                .nav-register-link::before {
                    content: "";
                    position: absolute;
                    inset: -50% auto -50% -70%;
                    width: 48%;
                    background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.42), transparent);
                    transform: skewX(-16deg);
                    transition: left 0.42s ease;
                    pointer-events: none;
                }
                .nav-register-link:hover {
                    transform: translateY(-1px);
                    box-shadow: 0 16px 28px rgba(62, 101, 254, 0.26);
                    filter: saturate(1.08);
                }
                .nav-register-link:hover::before {
                    left: 120%;
                }
                .nav-tools-menu {
                    position: absolute;
                    top: calc(100% + 12px);
                    left: 50%;
                    width: 330px;
                    padding: 10px;
                    border: 1px solid #e2e8f0;
                    border-radius: 14px;
                    background: #ffffff;
                    box-shadow: 0 20px 48px rgba(15, 23, 42, 0.14);
                    transform: translateX(-50%);
                    animation: navToolsFade 0.16s ease-out;
                }
                .nav-tools-menu::before {
                    content: "";
                    position: absolute;
                    left: 0;
                    right: 0;
                    top: -14px;
                    height: 14px;
                }
                .nav-tools-menu__item {
                    display: grid;
                    grid-template-columns: 38px minmax(0, 1fr) auto;
                    gap: 10px;
                    align-items: center;
                    min-height: 58px;
                    padding: 9px 10px;
                    border-radius: 11px;
                    color: #334155;
                    text-decoration: none;
                    transition: background 0.18s ease, color 0.18s ease, transform 0.18s ease;
                }
                .nav-tools-menu__item:hover,
                .nav-tools-menu__item.is-active {
                    background: #eff6ff;
                    color: #1d4ed8;
                    transform: translateY(-1px);
                }
                .nav-tools-menu__item.is-disabled {
                    color: #94a3b8;
                    cursor: default;
                    transform: none;
                }
                .nav-tools-menu__icon {
                    width: 36px;
                    height: 36px;
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    border-radius: 10px;
                    background: #eef2ff;
                    color: #3E65FE;
                }
                .nav-tools-menu__item strong,
                .nav-tools-menu__item small {
                    display: block;
                    overflow: hidden;
                    text-overflow: ellipsis;
                    white-space: nowrap;
                }
                .nav-tools-menu__item strong {
                    color: inherit;
                    font-size: 13px;
                    font-weight: 800;
                }
                .nav-tools-menu__item small {
                    margin-top: 3px;
                    color: #64748b;
                    font-size: 11.5px;
                    font-weight: 600;
                }
                .nav-tools-menu__item em {
                    padding: 4px 7px;
                    border-radius: 999px;
                    background: #f8fafc;
                    color: #94a3b8;
                    font-size: 10.5px;
                    font-style: normal;
                    font-weight: 800;
                    white-space: nowrap;
                }
                .nav-mobile-account-actions {
                    display: grid;
                    gap: 6px;
                    margin-top: 8px;
                    padding-top: 8px;
                    border-top: 1px solid #f1f5f9;
                }
                .nav-mobile-account-actions button {
                    display: flex;
                    align-items: center;
                    gap: 9px;
                    width: 100%;
                    min-height: 40px;
                    padding: 0 10px;
                    border: 0;
                    border-radius: 10px;
                    background: #f8fafc;
                    color: #334155;
                    cursor: pointer;
                    font-family: 'Inter', sans-serif;
                    font-size: 13px;
                    font-weight: 750;
                    text-align: left;
                }
                .nav-mobile-account-actions button.is-danger {
                    background: #fff7f7;
                    color: #dc2626;
                }
                .nav-mobile-tool {
                    min-height: 38px;
                    display: grid;
                    grid-template-columns: 22px minmax(0, 1fr) auto;
                    gap: 8px;
                    align-items: center;
                    padding: 8px 10px;
                    border-radius: 10px;
                    background: #f8fafc;
                    color: #475569;
                .notification-item {
                    transition: all 0.2s ease;
                }
                .notification-item:hover {
                    background-color: #f1f5f9 !important;
                }
                .nav-guest-link {
                    position: relative;
                    border-radius: 10px;
                    transition: color 0.18s ease, background 0.18s ease, transform 0.18s ease;
                }
                .nav-guest-link::after {
                    content: "";
                    position: absolute;
                    left: 18px;
                    right: 18px;
                    bottom: 2px;
                    height: 2px;
                    border-radius: 999px;
                    background: linear-gradient(90deg, #3E65FE, #D23CFF);
                    opacity: 0;
                    transform: scaleX(0.35);
                    transform-origin: center;
                    transition: opacity 0.18s ease, transform 0.18s ease;
                }
                .nav-guest-link:hover,
                .nav-guest-link.is-active,
                .nav-tools:hover .nav-tools-button {
                    background: #f3f7ff !important;
                    color: #2563eb !important;
                    transform: translateY(-1px);
                }
                .nav-guest-link:hover::after,
                .nav-guest-link.is-active::after,
                .nav-tools:hover .nav-tools-button::after {
                    opacity: 1;
                    transform: scaleX(1);
                }
                .nav-tools-button svg {
                    transition: transform 0.18s ease;
                }
                .nav-tools:hover .nav-tools-button svg,
                .nav-tools-button[aria-expanded="true"] svg {
                    transform: rotate(180deg);
                }
                .nav-login-link:hover {
                    color: #2563eb !important;
                }
                .nav-register-link {
                    position: relative;
                    overflow: hidden;
                    box-shadow: 0 12px 22px rgba(62, 101, 254, 0.18);
                    transition: transform 0.18s ease, box-shadow 0.18s ease, filter 0.18s ease;
                }
                .nav-register-link::before {
                    content: "";
                    position: absolute;
                    inset: -50% auto -50% -70%;
                    width: 48%;
                    background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.42), transparent);
                    transform: skewX(-16deg);
                    transition: left 0.42s ease;
                    pointer-events: none;
                }
                .nav-register-link:hover {
                    transform: translateY(-1px);
                    box-shadow: 0 16px 28px rgba(62, 101, 254, 0.26);
                    filter: saturate(1.08);
                }
                .nav-register-link:hover::before {
                    left: 120%;
                }
                .nav-tools-menu {
                    position: absolute;
                    top: calc(100% + 12px);
                    left: 50%;
                    width: 330px;
                    padding: 10px;
                    border: 1px solid #e2e8f0;
                    border-radius: 14px;
                    background: #ffffff;
                    box-shadow: 0 20px 48px rgba(15, 23, 42, 0.14);
                    transform: translateX(-50%);
                    animation: navToolsFade 0.16s ease-out;
                }
                .nav-tools-menu::before {
                    content: "";
                    position: absolute;
                    left: 0;
                    right: 0;
                    top: -14px;
                    height: 14px;
                }
                .nav-tools-menu__item {
                    display: grid;
                    grid-template-columns: 38px minmax(0, 1fr) auto;
                    gap: 10px;
                    align-items: center;
                    min-height: 58px;
                    padding: 9px 10px;
                    border-radius: 11px;
                    color: #334155;
                    text-decoration: none;
                    transition: background 0.18s ease, color 0.18s ease, transform 0.18s ease;
                }
                .nav-tools-menu__item:hover,
                .nav-tools-menu__item.is-active {
                    background: #eff6ff;
                    color: #1d4ed8;
                    transform: translateY(-1px);
                }
                .nav-tools-menu__item.is-disabled {
                    color: #94a3b8;
                    cursor: default;
                    transform: none;
                }
                .nav-tools-menu__icon {
                    width: 36px;
                    height: 36px;
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    border-radius: 10px;
                    background: #eef2ff;
                    color: #3E65FE;
                }
                .nav-tools-menu__item strong,
                .nav-tools-menu__item small {
                    display: block;
                    overflow: hidden;
                    text-overflow: ellipsis;
                    white-space: nowrap;
                }
                .nav-tools-menu__item strong {
                    color: inherit;
                    font-size: 13px;
                    font-weight: 800;
                }
                .nav-tools-menu__item small {
                    margin-top: 3px;
                    color: #64748b;
                    font-size: 11.5px;
                    font-weight: 600;
                }
                .nav-tools-menu__item em {
                    padding: 4px 7px;
                    border-radius: 999px;
                    background: #f8fafc;
                    color: #94a3b8;
                    font-size: 10.5px;
                    font-style: normal;
                    font-weight: 800;
                    white-space: nowrap;
                }
                .nav-mobile-tool {
                    min-height: 38px;
                    display: grid;
                    grid-template-columns: 22px minmax(0, 1fr) auto;
                    gap: 8px;
                    align-items: center;
                    padding: 8px 10px;
                    border-radius: 10px;
                    background: #f8fafc;
                    color: #475569;
                    font-size: 13px;
                    font-weight: 700;
                    text-decoration: none;
                }
                .nav-mobile-tool.is-disabled {
                    color: #94a3b8;
                }
                .nav-mobile-tool small {
                    font-size: 10.5px;
                    font-weight: 800;
                }
                .modal-cancel-btn {
                    transition: all 0.2s ease;
                }
                .modal-cancel-btn:hover {
                    background-color: #f8fafc !important;
                }
                .modal-confirm-btn {
                    transition: all 0.2s ease;
                }
                .modal-confirm-btn:hover {
                    background-color: #dc2626 !important;
                }
                @keyframes fadeInUp {
                    from { opacity: 0; transform: translateY(10px); }
                    to { opacity: 1; transform: translateY(0); }
                }
                @keyframes tprofileProRotate {
                    from {
                        transform: rotate(0deg);
                    }
                    to {
                        transform: rotate(360deg);
                    }
                }
                @media (prefers-reduced-motion: reduce) {
                    .nav-avatar-shell--pro::before,
                    .nav-avatar-shell--pro::after {
                        animation: none;
                    }
                }
                @keyframes navToolsFade {
                    from { opacity: 0; transform: translateX(-50%) translateY(10px); }
                    to { opacity: 1; transform: translateX(-50%) translateY(0); }
                }
                @media (max-width: 1023px) {
                    .nav-shell--portal {
                        padding: 0 18px;
                    }
                    .nav-shell--portal .nav-shell__inner {
                        display: grid;
                        grid-template-columns: 44px minmax(0, 1fr) 44px;
                        gap: 0;
                    }
                    .nav-shell--portal .nav-logo-link {
                        grid-column: 2;
                        justify-self: center;
                        width: auto;
                    }
                    .nav-shell--portal .nav-mobile-btn {
                        grid-column: 3;
                        justify-self: end;
                    }
                    .nav-desktop { display: none !important; }
                    .nav-mobile-btn { display: flex !important; }
                }
                @media (min-width: 1024px) {
                    .nav-mobile-menu { display: none !important; }
                }
            `}</style>
        </nav>
    );
}
