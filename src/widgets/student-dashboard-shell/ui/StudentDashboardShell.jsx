import { useEffect, useState } from 'react';
import { GraduationCap, Menu, X } from 'lucide-react';
import { tabs } from '../model/tabs';

/** Khung layout Cổng Sinh viên — chuẩn hóa học vụ Đại học & CLO/OBE. */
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

    const academicSubline = user?.studentCode
        ? `MSSV: ${user.studentCode}${user?.cohortClass ? ` · ${user.cohortClass}` : ''}`
        : 'Tài khoản sinh viên';

    return (
        <main className="student-dashboard">
            <div className="student-shell portal-layout">
                <div className="portal-mobile-bar" aria-label="Điều hướng sinh viên">
                    <div className="portal-mobile-bar__context">
                        <small>Cổng sinh viên</small>
                        <strong>{currentTab.label}</strong>
                    </div>
                    <button
                        type="button"
                        className="portal-mobile-bar__trigger"
                        onClick={() => setMobileNavOpen(true)}
                        aria-label="Mở menu sinh viên"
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
                        aria-label="Đóng menu sinh viên"
                        onClick={() => setMobileNavOpen(false)}
                    />
                )}
                <aside className={`student-sidebar portal-sidebar${mobileNavOpen ? ' is-mobile-open' : ''}`}>
                    <div className="portal-sidebar__mobile-head">
                        <span>Điều hướng sinh viên</span>
                        <button type="button" className="portal-sidebar__close" aria-label="Đóng menu" onClick={() => setMobileNavOpen(false)}>
                            <X size={18} />
                        </button>
                    </div>
                    <div className="student-brand">
                        <div className="student-brand__eyebrow">
                            <GraduationCap size={14} />
                            Cổng Sinh viên
                        </div>
                        <p className="portal-brand__description">Khảo thí trực tuyến & theo dõi Chuẩn đầu ra CLO.</p>
                    </div>
                    <nav className="student-sidebar__nav portal-sidebar__nav" aria-label="Cổng Sinh viên">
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
                        <strong>{user?.name || 'Sinh viên'}</strong>
                        <span>{academicSubline}</span>
                    </div>
                </aside>
                <section className="student-content">{children}</section>
            </div>
        </main>
    );
}
