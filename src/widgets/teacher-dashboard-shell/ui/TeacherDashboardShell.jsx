import { useEffect, useState } from 'react';
import { Menu, ShieldAlert, X } from 'lucide-react';
import { getPlanTone } from '@/features/teacher/shared/lib/subscription';
import { tabs } from '../model/tabs';
import NavIcon from './NavIcon';

/** Khung layout Teacher Portal (sidebar + content). JSX giữ nguyên từ TeacherDashboard cũ;
 *  khác biệt duy nhất: setActiveTab(tab.id) → onTabChange(tab.id) do state chuyển lên page. */
export default function TeacherDashboardShell({ user, subscription, activeTab, onTabChange, children }) {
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
        <main className="teacher-dashboard">
            <div className="teacher-shell portal-layout">
                <div className="portal-mobile-bar" aria-label="Điều hướng giảng viên">
                    <div className="portal-mobile-bar__context">
                        <small>Giảng viên</small>
                        <strong>{currentTab.label}</strong>
                    </div>
                    <button
                        type="button"
                        className="portal-mobile-bar__trigger"
                        onClick={() => setMobileNavOpen(true)}
                        aria-label="Mở menu giảng viên"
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
                        aria-label="Đóng menu giảng viên"
                        onClick={() => setMobileNavOpen(false)}
                    />
                )}

                {/* SIDEBAR */}
                <aside className={`teacher-sidebar portal-sidebar${mobileNavOpen ? ' is-mobile-open' : ''}`}>
                    <div className="portal-sidebar__mobile-head">
                        <span>Điều hướng giảng viên</span>
                        <button type="button" className="portal-sidebar__close" aria-label="Đóng menu" onClick={() => setMobileNavOpen(false)}>
                            <X size={18} />
                        </button>
                    </div>
                    <div className="teacher-brand">
                        <div className="teacher-brand__eyebrow">
                            <ShieldAlert size={14} />
                            Teacher Portal
                        </div>
                        <p className="portal-brand__description">Soạn bài, tổ chức thi, xem báo cáo.</p>
                    </div>
                    <nav className="teacher-sidebar__nav portal-sidebar__nav" aria-label="Teacher portal">
                        {tabs.map((tab) => (
                            <button
                                key={tab.id}
                                type="button"
                                className={activeTab === tab.id ? 'is-active' : ''}
                                onClick={() => handleTabSelect(tab.id)}
                                aria-current={activeTab === tab.id ? 'page' : undefined}
                            >
                                <span className="teacher-sidebar__nav-label">
                                    <NavIcon d={tab.icon} />
                                    {tab.label}
                                </span>
                            </button>
                        ))}
                    </nav>
                    <div className="teacher-sidebar__foot portal-sidebar__foot">
                        <div className="teacher-sidebar__foot-main">
                            <strong>{user?.name || 'Giảng viên'}</strong>
                            {subscription && (
                                <span className={`teacher-sidebar__plan-badge teacher-sidebar__plan-badge--${getPlanTone(subscription.planCode)}`}>
                                    {subscription.planName || subscription.name || 'Free'}
                                </span>
                            )}
                        </div>
                        <span className="teacher-sidebar__foot-role">Tài khoản giảng viên</span>
                    </div>
                </aside>

                {/* MAIN CONTENT WRAPPER */}
                <div className="teacher-main">
                    {/* DYNAMIC CONTENT */}
                    <section className="teacher-content">
                        {children}
                    </section>
                </div>
            </div>
        </main>
    );
}
