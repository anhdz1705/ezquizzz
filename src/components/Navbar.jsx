import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

export default function Navbar() {
    const [isOpen, setIsOpen] = useState(false);
    const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
    const [showNotifications, setShowNotifications] = useState(false);

    const mockNotifications = [
        { id: 1, title: 'Bài thi mới', content: 'Giảng viên Lê Đình Cường đã giao bài thi "Kiểm tra cuối kỳ".', time: '10 phút trước', unread: true },
        { id: 2, title: 'Sắp hết hạn', content: 'Bài thi "Trắc nghiệm HTML/CSS" sẽ đóng trong 2 giờ nữa.', time: '2 giờ trước', unread: true },
        { id: 3, title: 'Phản hồi', content: 'Câu hỏi số 5 bạn báo cáo đã được giảng viên phản hồi.', time: '1 ngày trước', unread: false }
    ];
    const location = useLocation();
    const navigate = useNavigate();
    const { user, logout } = useAuth();

    const role = user?.role || 'student';
    const accentGradient = role === 'teacher'
        ? 'linear-gradient(90deg, #059669, #0891b2)'
        : role === 'admin'
            ? 'linear-gradient(90deg, #6366f1, #8b5cf6)'
            : 'linear-gradient(135deg, #3E65FE, #D23CFF)';
    const accentColor = role === 'teacher' ? '#059669' : role === 'admin' ? '#6366f1' : '#3E65FE';
    const rawAvatarUrl = user?.avatarUrl || user?.avatar;
    const avatarUrl = rawAvatarUrl?.startsWith('/uploads') ? `http://localhost:5000${rawAvatarUrl}` : rawAvatarUrl;

    const isActive = (path) => location.pathname === path;

    const guestLinks = [
        { href: '/features', label: 'Tính năng' },
        { href: '#about', label: 'Giới thiệu' },
        { href: '#testimonials', label: 'Đánh giá' },
    ];

    const userLinks = role === 'teacher'
        ? [
            { path: '/teacher/dashboard', label: 'Dashboard' },
            { path: '/profile', label: 'Hồ sơ' },
        ]
        : role === 'admin'
            ? [{ path: '/admin/dashboard', label: 'Dashboard' }]
            : [{ path: '/dashboard', label: 'Dashboard' }];

    const homePath = user
        ? role === 'teacher'
            ? '/teacher/dashboard'
            : role === 'admin'
                ? '/admin/dashboard'
                : '/dashboard'
        : '/';

    const handleLogout = () => {
        logout();
        navigate('/');
        setIsOpen(false);
    };

    return (
        <nav style={{
            position: 'sticky',
            top: 0,
            zIndex: 50,
            background: '#fff',
            borderBottom: '1px solid #eef0f4',
            fontFamily: "'Inter', sans-serif",
        }}>
            <div style={{ maxWidth: 1200, margin: '0 auto', padding: '0 24px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: 72 }}>
                    <Link to={homePath} style={{ display: 'flex', alignItems: 'center', gap: 10, textDecoration: 'none' }}>
                        <div style={{
                            width: 34,
                            height: 34,
                            borderRadius: 10,
                            background: accentGradient,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: '#fff',
                            fontWeight: 800,
                            fontSize: 15,
                        }}>Q</div>
                        <span style={{ fontSize: 20, fontWeight: 800, color: '#1a1a2e' }}>
                            Quizz<span style={{
                                backgroundImage: accentGradient,
                                WebkitBackgroundClip: 'text',
                                WebkitTextFillColor: 'transparent',
                            }}>Online</span>
                        </span>
                    </Link>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }} className="nav-desktop">
                        {user ? userLinks.map((link) => (
                            <Link key={link.path} to={link.path} style={{
                                padding: '8px 18px',
                                fontSize: 14,
                                fontWeight: 600,
                                textDecoration: 'none',
                                color: isActive(link.path) ? accentColor : '#4a4a68',
                                borderRadius: 8,
                                position: 'relative',
                            }}>
                                {link.label}
                                {isActive(link.path) && (
                                    <span style={{
                                        position: 'absolute',
                                        bottom: 0,
                                        left: 18,
                                        right: 18,
                                        height: 2,
                                        background: accentGradient,
                                        borderRadius: 2,
                                    }} />
                                )}
                            </Link>
                        )) : guestLinks.map((link) => {
                            const isRoute = link.href.startsWith('/');
                            const Tag = isRoute ? Link : 'a';
                            const linkProps = isRoute ? { to: link.href } : { href: link.href };
                            return (
                                <Tag key={link.href} {...linkProps} style={{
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
                        {user ? (
                            <>
                                <div style={{ position: 'relative', marginRight: 8 }}>
                                    <button onClick={() => setShowNotifications(!showNotifications)} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 8, display: 'flex', position: 'relative' }}>
                                        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#475569" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path></svg>
                                        <span style={{ position: 'absolute', top: 4, right: 6, width: 8, height: 8, background: '#ef4444', borderRadius: '50%', border: '2px solid #fff' }}></span>
                                    </button>
                                    {showNotifications && (
                                        <div style={{ position: 'absolute', top: '100%', right: -60, width: 320, background: '#fff', borderRadius: 12, boxShadow: '0 10px 40px rgba(0,0,0,0.1)', border: '1px solid #e2e8f0', zIndex: 50, overflow: 'hidden', animation: 'fadeInUp 0.2s ease-out' }}>
                                            <div style={{ padding: '12px 16px', borderBottom: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                <strong style={{ fontSize: 14, color: '#0f172a' }}>Thông báo</strong>
                                                <span style={{ fontSize: 12, color: '#3b82f6', cursor: 'pointer', fontWeight: 600 }}>Đánh dấu đã đọc</span>
                                            </div>
                                            <div style={{ maxHeight: 300, overflowY: 'auto' }}>
                                                {mockNotifications.map(n => (
                                                    <div key={n.id} style={{ padding: '12px 16px', borderBottom: '1px solid #f8fafc', background: n.unread ? '#f0fdf4' : '#fff', cursor: 'pointer' }} className="notification-item">
                                                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                                                            <strong style={{ fontSize: 13, color: '#1e293b' }}>{n.title}</strong>
                                                            <span style={{ fontSize: 11, color: '#94a3b8' }}>{n.time}</span>
                                                        </div>
                                                        <p style={{ margin: 0, fontSize: 12, color: '#475569', lineHeight: 1.5 }}>{n.content}</p>
                                                    </div>
                                                ))}
                                            </div>
                                            <div style={{ padding: '10px', textAlign: 'center', background: '#f8fafc', fontSize: 13, color: '#64748b', cursor: 'pointer', fontWeight: 600 }}>Xem tất cả</div>
                                        </div>
                                    )}
                                </div>
                                <div style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 8,
                                    padding: '6px 14px 6px 6px',
                                    borderRadius: 50,
                                    background: '#f6f8ff',
                                    border: '1px solid #eef0f4',
                                }}>
                                    <div style={{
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
                                    <span style={{ fontSize: 13, fontWeight: 700, color: '#1a1a2e' }}>{user.name}</span>
                                </div>
                                <button onClick={() => setShowLogoutConfirm(true)} className="logout-btn" style={{
                                    background: 'none',
                                    border: 'none',
                                    fontSize: 13,
                                    fontWeight: 600,
                                    color: '#94a3b8',
                                    cursor: 'pointer',
                                    padding: '6px 10px',
                                    fontFamily: "'Inter', sans-serif",
                                }}>Đăng xuất</button>
                            </>
                        ) : (
                            <>
                                <Link to="/login" style={{ padding: '8px 18px', fontSize: 14, fontWeight: 600, color: '#4a4a68', textDecoration: 'none' }}>Đăng nhập</Link>
                                <Link to="/register" style={{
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

                    <button onClick={() => setIsOpen(!isOpen)} className="nav-mobile-btn" style={{
                        display: 'none',
                        padding: 8,
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        color: '#4a4a68',
                    }}>
                        <svg width="22" height="22" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            {isOpen
                                ? <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                                : <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />}
                        </svg>
                    </button>
                </div>
            </div>

            {isOpen && (
                <div style={{ borderTop: '1px solid #eef0f4', padding: '16px 20px', background: '#fff' }} className="nav-mobile-menu">
                    {user ? (
                        <>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 0', marginBottom: 8 }}>
                                <div style={{ width: 36, height: 36, borderRadius: '50%', background: accentGradient, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: 13, fontWeight: 800, overflow: 'hidden' }}>
                                    {avatarUrl ? (
                                        <img src={avatarUrl} alt="Ảnh đại diện" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                    ) : user.name?.[0]}
                                </div>
                                <div>
                                    <div style={{ fontSize: 14, fontWeight: 700, color: '#1a1a2e' }}>{user.name}</div>
                                    <div style={{ fontSize: 12, color: '#94a3b8' }}>{user.email}</div>
                                </div>
                            </div>
                            {userLinks.map((link) => (
                                <Link key={link.path} to={link.path} onClick={() => setIsOpen(false)} style={{
                                    display: 'block',
                                    padding: '12px 0',
                                    fontSize: 14,
                                    fontWeight: 600,
                                    color: isActive(link.path) ? accentColor : '#4a4a68',
                                    textDecoration: 'none',
                                    borderBottom: '1px solid #f1f5f9',
                                }}>{link.label}</Link>
                            ))}
                            <button onClick={() => setShowLogoutConfirm(true)} className="logout-btn" style={{ display: 'block', padding: '12px 10px', fontSize: 14, fontWeight: 600, color: '#ef4444', background: 'none', border: 'none', cursor: 'pointer', fontFamily: "'Inter', sans-serif", marginTop: 4, width: '100%', textAlign: 'left', borderRadius: 8 }}>Đăng xuất</button>
                        </>
                    ) : (
                        <>
                            {guestLinks.map((link) => (
                                <Link key={link.href} to={link.href} onClick={() => setIsOpen(false)} style={{ display: 'block', padding: '12px 0', fontSize: 14, fontWeight: 600, color: '#4a4a68', textDecoration: 'none', borderBottom: '1px solid #f1f5f9' }}>{link.label}</Link>
                            ))}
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
                        <h3 style={{ margin: '0 0 12px 0', fontSize: 18, color: '#1e293b' }}>Xác nhận đăng xuất</h3>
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
                .notification-item {
                    transition: all 0.2s ease;
                }
                .notification-item:hover {
                    background-color: #f1f5f9 !important;
                }
                .logout-btn {
                    transition: all 0.2s ease;
                    border-radius: 6px;
                }
                .logout-btn:hover {
                    color: #ef4444 !important;
                    background-color: #fef2f2 !important;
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
                @media (max-width: 1023px) {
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
