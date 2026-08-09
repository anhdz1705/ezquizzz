import { useEffect, useState } from 'react';
import { Menu, ShieldCheck, X } from 'lucide-react';
import { tabs } from '../model/tabs';

/** Khung layout Student Dashboard — JSX giữ nguyên từ DashboardPage cũ (đã sẵn dạng props). */
export default function DashboardShell({ user, activeTab, onTabChange, children }) {
    const [mobileNavOpen, setMobileNavOpen] = useState(false);
    const currentTab = tabs.find((tab) => tab.id === activeTab) || tabs[0];

    useEffect(() => {
        const handleEscape = (event) => {
            if (event.key === 'Escape') setMobileNavOpen(false);
        };
        window.addEventListener('keydown', handleEscape);
        return () => window.removeEventListener('keydown', handleEscape);
    }, []);

    const handleTabSelect = (tab) => {
        onTabChange(tab);
        setMobileNavOpen(false);
    };

    return (
        <main className="student-dashboard">
            <div className="student-shell portal-layout">
                <div className="portal-mobile-bar" aria-label="Điều hướng học viên">
                    <div className="portal-mobile-bar__context">
                        <small>Học viên</small>
                        <strong>{currentTab.label}</strong>
                    </div>
                    <button
                        type="button"
                        className="portal-mobile-bar__trigger"
                        onClick={() => setMobileNavOpen(true)}
                        aria-label="Mở menu học viên"
                        aria-expanded={mobileNavOpen}
                    >
                        <Menu size={18} />
                        <span>Menu</span>
                    </button>
                </div>
                {mobileNavOpen && (
                    <button
                        type="button"
                        className="portal-nav-backdrop"
                        aria-label="Đóng menu học viên"
                        onClick={() => setMobileNavOpen(false)}
                    />
                )}
                <aside className={`student-sidebar portal-sidebar${mobileNavOpen ? ' is-mobile-open' : ''}`}>
                    <div className="portal-sidebar__mobile-head">
                        <span>Điều hướng học viên</span>
                        <button type="button" className="portal-sidebar__close" aria-label="Đóng menu" onClick={() => setMobileNavOpen(false)}>
                            <X size={18} />
                        </button>
                    </div>
                    <div className="student-brand">
                        <div className="student-brand__eyebrow">
                            <ShieldCheck size={14} />
                            Student Portal
                        </div>
                        <p className="portal-brand__description">Học tập, luyện tập, theo dõi tiến độ.</p>
                    </div>
                    <nav className="student-sidebar__nav portal-sidebar__nav" aria-label="Student Portal">
                        {tabs.map((tab) => {
                            const Icon = tab.icon;
                            return (
                                <button
                                    key={tab.id}
                                    type="button"
                                    className={activeTab === tab.id ? 'is-active' : ''}
                                    onClick={() => handleTabSelect(tab.id)}
                                    aria-current={activeTab === tab.id ? 'page' : undefined}
                                >
                                    <span className="student-sidebar__nav-label">
                                        <Icon size={18} />
                                        <span>{tab.label}</span>
                                    </span>
                                </button>
                            );
                        })}
                    </nav>
                    <div className="student-sidebar__foot portal-sidebar__foot">
                        <strong>{user?.name || 'Học viên'}</strong>
                        <span>Tài khoản học viên</span>
                    </div>
                </aside>
                <section className="student-content">{children}</section>
            </div>
        </main>
    );
}
