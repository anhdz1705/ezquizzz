import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

export default function Navbar() {
    const [isOpen, setIsOpen] = useState(false);
    const location = useLocation();
    const navigate = useNavigate();
    const { user, logout } = useAuth();

    const isActive = (path) => location.pathname === path;
    const role = user?.role || 'student';

    const handleLogout = () => {
        logout();
        navigate('/');
        setIsOpen(false);
    };

    /* ── nav link items ── */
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
            ? [
                { path: '/admin/dashboard', label: 'Dashboard' },
            ]
            : [
                { path: '/dashboard', label: 'Bài thi' },
                { path: '/profile', label: 'Hồ sơ' },
            ];

    /* ── role-based colors ── */
    const accentColor = role === 'teacher' ? '#059669' : role === 'admin' ? '#6366f1' : '#3E65FE';
    const accentGradient = role === 'teacher'
        ? 'linear-gradient(90deg, #059669, #0891b2)'
        : role === 'admin'
            ? 'linear-gradient(90deg, #6366f1, #8b5cf6)'
            : 'linear-gradient(135deg, #3E65FE, #D23CFF)';
    const roleBadge = role === 'teacher' ? { label: 'Giảng viên', emoji: '🎓' }
        : role === 'admin' ? { label: 'Admin', emoji: '🔧' } : null;

    return (
        <nav style={{
            position: 'sticky', top: 0, zIndex: 50,
            background: '#fff', borderBottom: '1px solid #eef0f4',
            fontFamily: "'Inter', sans-serif",
        }}>
            <div style={{ maxWidth: 1200, margin: '0 auto', padding: '0 24px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: 72 }}>

                    {/* ── Logo ── */}
                    <Link to={user ? (role === 'teacher' ? '/teacher/dashboard' : role === 'admin' ? '/admin/dashboard' : '/dashboard') : '/'} style={{ display: 'flex', alignItems: 'center', gap: 8, textDecoration: 'none' }}>
                        <div style={{
                            width: 34, height: 34, borderRadius: 10,
                            background: accentGradient,
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            color: '#fff', fontWeight: 800, fontSize: 15,
                        }}>Q</div>
                        <span style={{ fontSize: 20, fontWeight: 700, color: '#1a1a2e' }}>
                            Quizz<span style={{
                                backgroundImage: accentGradient,
                                WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
                            }}>Online</span>
                        </span>
                    </Link>

                    {/* ── Desktop nav links ── */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }} className="nav-desktop">
                        {user ? (
                            userLinks.map((link) => (
                                <Link key={link.path} to={link.path} style={{
                                    padding: '8px 18px', fontSize: 14, fontWeight: 500, textDecoration: 'none',
                                    color: isActive(link.path) ? accentColor : '#4a4a68',
                                    borderRadius: 8, transition: 'color 0.15s',
                                    position: 'relative',
                                }}>
                                    {link.label}
                                    {isActive(link.path) && (
                                        <span style={{
                                            position: 'absolute', bottom: 0, left: 18, right: 18, height: 2,
                                            background: accentGradient, borderRadius: 2,
                                        }} />
                                    )}
                                </Link>
                            ))
                        ) : (
                            guestLinks.map((link) => {
                                const isRoute = link.href.startsWith('/');
                                const Tag = isRoute ? Link : 'a';
                                const linkProps = isRoute ? { to: link.href } : { href: link.href };
                                return (
                                    <Tag key={link.href} {...linkProps} style={{
                                        padding: '8px 18px', fontSize: 14, fontWeight: 500, textDecoration: 'none',
                                        color: isRoute && isActive(link.href) ? '#3E65FE' : '#4a4a68', borderRadius: 8, transition: 'color 0.15s',
                                    }}
                                        onMouseEnter={e => e.currentTarget.style.color = '#3E65FE'}
                                        onMouseLeave={e => e.currentTarget.style.color = isRoute && isActive(link.href) ? '#3E65FE' : '#4a4a68'}
                                    >
                                        {link.label}
                                    </Tag>
                                );
                            })
                        )}
                    </div>

                    {/* ── Desktop actions ── */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }} className="nav-desktop">
                        {user ? (
                            <>
                                <div style={{
                                    display: 'flex', alignItems: 'center', gap: 8,
                                    padding: '6px 14px 6px 6px', borderRadius: 50,
                                    background: '#f6f8ff', border: '1px solid #eef0f4',
                                }}>
                                    <div style={{
                                        width: 28, height: 28, borderRadius: '50%',
                                        background: accentGradient,
                                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                                        color: '#fff', fontSize: 11, fontWeight: 700,
                                    }}>{user.avatar}</div>
                                    <span style={{ fontSize: 13, fontWeight: 600, color: '#1a1a2e' }}>{user.name}</span>
                                    {roleBadge && (
                                        <span style={{
                                            fontSize: 10, fontWeight: 600, color: accentColor,
                                            background: `${accentColor}12`, padding: '2px 8px', borderRadius: 4,
                                        }}>{roleBadge.emoji} {roleBadge.label}</span>
                                    )}
                                </div>
                                <button onClick={handleLogout} style={{
                                    background: 'none', border: 'none', fontSize: 13, fontWeight: 500,
                                    color: '#94a3b8', cursor: 'pointer', padding: '6px 10px',
                                    fontFamily: "'Inter', sans-serif", transition: 'color 0.15s',
                                }}
                                    onMouseEnter={e => e.currentTarget.style.color = '#ef4444'}
                                    onMouseLeave={e => e.currentTarget.style.color = '#94a3b8'}
                                >�?ăng xuất</button>
                            </>
                        ) : (
                            <>
                                <Link to="/login" style={{
                                    padding: '8px 18px', fontSize: 14, fontWeight: 500,
                                    color: '#4a4a68', textDecoration: 'none', transition: 'color 0.15s',
                                }}
                                    onMouseEnter={e => e.currentTarget.style.color = '#3E65FE'}
                                    onMouseLeave={e => e.currentTarget.style.color = '#4a4a68'}
                                >Đăng nhập</Link>
                                <Link to="/register" style={{
                                    padding: '10px 22px', fontSize: 13, fontWeight: 600,
                                    color: '#fff', textDecoration: 'none', borderRadius: 50,
                                    background: 'linear-gradient(90deg,#3E65FE,#D23CFF)',
                                    boxShadow: '0 2px 8px rgba(62,101,254,0.2)',
                                    transition: 'transform 0.15s, box-shadow 0.15s',
                                }}
                                    onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-1px)'; e.currentTarget.style.boxShadow = '0 4px 14px rgba(62,101,254,0.3)'; }}
                                    onMouseLeave={e => { e.currentTarget.style.transform = 'none'; e.currentTarget.style.boxShadow = '0 2px 8px rgba(62,101,254,0.2)'; }}
                                >Đăng ký miễn phí</Link>
                            </>
                        )}
                    </div>

                    {/* ── Mobile hamburger ── */}
                    <button onClick={() => setIsOpen(!isOpen)} className="nav-mobile-btn" style={{
                        display: 'none', padding: 8, background: 'none', border: 'none',
                        cursor: 'pointer', color: '#4a4a68',
                    }}>
                        <svg width="22" height="22" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            {isOpen
                                ? <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                                : <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />}
                        </svg>
                    </button>
                </div>
            </div>

            {/* ── Mobile menu ── */}
            {isOpen && (
                <div style={{
                    borderTop: '1px solid #eef0f4', padding: '16px 20px',
                    background: '#fff', animation: 'slideDown 0.2s ease',
                }} className="nav-mobile-menu">
                    {user ? (
                        <>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 0', marginBottom: 8 }}>
                                <div style={{ width: 36, height: 36, borderRadius: '50%', background: 'linear-gradient(135deg,#3E65FE,#D23CFF)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: 13, fontWeight: 700 }}>{user.avatar}</div>
                                <div>
                                    <div style={{ fontSize: 14, fontWeight: 600, color: '#1a1a2e' }}>{user.name}</div>
                                    <div style={{ fontSize: 12, color: '#94a3b8' }}>{user.email}</div>
                                </div>
                            </div>
                            {userLinks.map(l => (
                                <Link key={l.path} to={l.path} onClick={() => setIsOpen(false)} style={{ display: 'block', padding: '12px 0', fontSize: 14, fontWeight: 500, color: isActive(l.path) ? '#3E65FE' : '#4a4a68', textDecoration: 'none', borderBottom: '1px solid #f1f5f9' }}>{l.label}</Link>
                            ))}
                            <button onClick={handleLogout} style={{ display: 'block', padding: '12px 0', fontSize: 14, fontWeight: 500, color: '#ef4444', background: 'none', border: 'none', cursor: 'pointer', fontFamily: "'Inter', sans-serif", marginTop: 4 }}>�?ăng xuất</button>
                        </>
                    ) : (
                        <>
                            {guestLinks.map(l => (
                                <a key={l.href} href={l.href} onClick={() => setIsOpen(false)} style={{ display: 'block', padding: '12px 0', fontSize: 14, fontWeight: 500, color: '#4a4a68', textDecoration: 'none', borderBottom: '1px solid #f1f5f9' }}>{l.label}</a>
                            ))}
                            <div style={{ paddingTop: 12 }}>
                                <Link to="/register" onClick={() => setIsOpen(false)} style={{
                                    display: 'block', textAlign: 'center', padding: '12px 0', fontSize: 14, fontWeight: 600,
                                    color: '#fff', borderRadius: 10, textDecoration: 'none',
                                    background: 'linear-gradient(90deg,#3E65FE,#D23CFF)',
                                }}>Đăng nhập / Đăng ký</Link>
                            </div>
                        </>
                    )}
                </div>
            )}

            <style>{`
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



