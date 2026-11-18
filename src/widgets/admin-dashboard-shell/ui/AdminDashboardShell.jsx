import { useEffect, useState } from 'react';
import { Menu, Shield, X } from 'lucide-react';
import { TABS } from '../model/tabs';

/** Khung layout Admin Portal (sidebar + topbar). */
export default function AdminDashboardShell({ user, activeTab, onTabChange, topbarActions = null, children }) {
    const currentTab = TABS.find((tab) => tab.key === activeTab) || TABS[0];
    const [mobileNavOpen, setMobileNavOpen] = useState(false);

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
        <main className="admin-portal">
            <div className="admin-layout portal-layout">
                <div className="portal-mobile-bar" aria-label="Điều hướng Admin">
                    <div className="portal-mobile-bar__context">
                        <small>Administrator</small>
                        <strong>{currentTab.label}</strong>
                    </div>
                    <button
                        type="button"
                        className="portal-mobile-bar__trigger"
                        onClick={() => setMobileNavOpen(true)}
                        aria-label="Mở menu Admin"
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
                        aria-label="Đóng menu Admin"
                        onClick={() => setMobileNavOpen(false)}
                    />
                )}
                <aside className={`admin-sidebar portal-sidebar${mobileNavOpen ? ' is-mobile-open' : ''}`}>
                    <div className="portal-sidebar__mobile-head">
                        <span>Điều hướng quản trị</span>
                        <button type="button" className="portal-sidebar__close" aria-label="Đóng menu" onClick={() => setMobileNavOpen(false)}>
                            <X size={18} />
                        </button>
                    </div>
                    <div className="admin-brand">
                        <div className="admin-brand__eyebrow">
                            <Shield size={14} />
                            Admin Portal
                        </div>
                        <p className="portal-brand__description">Quản trị người dùng và dữ liệu.</p>
                    </div>
                    <nav className="admin-nav portal-sidebar__nav" aria-label="Admin portal">
                        {TABS.map((tab) => {
                            const Icon = tab.icon;
                            return (
                                <button
                                    key={tab.key}
                                    type="button"
                                    className={activeTab === tab.key ? 'is-active' : ''}
                                    onClick={() => handleTabSelect(tab.key)}
                                    aria-current={activeTab === tab.key ? 'page' : undefined}
                                >
                                    <span className="admin-nav__label">
                                        <Icon size={18} />
                                        {tab.label}
                                    </span>
                                </button>
                            );
                        })}
                    </nav>
                    <div className="admin-sidebar__foot portal-sidebar__foot">
                        <strong>{user?.name || 'Quản trị viên'}</strong>
                        <br />
                        Phiên quản trị hệ thống.
                    </div>
                </aside>

                <div className="admin-main">
                    {activeTab !== 'overview' && (() => {
                        const CurrentTabIcon = currentTab.icon || Shield;
                        return (
                            <div className="admin-topbar admin-topbar--compact">
                                <div className="admin-topbar__intro">
                                    <span className="admin-topbar__intro-icon" aria-hidden="true">
                                        <CurrentTabIcon size={16} />
                                    </span>
                                    <div>
                                        <h2>{currentTab.label}</h2>
                                        <p>
                                            {activeTab === 'users' && 'Quản lý tài khoản Giảng viên, Sinh viên và nạp danh sách cấp tài khoản từ Excel.'}
                                            {activeTab === 'semesters' && 'Thiết lập niên khóa học kỳ, thời gian bắt đầu – kết thúc và trạng thái kích hoạt vận hành.'}
                                            {activeTab === 'courses' && 'Quản lý danh mục học phần toàn trường, số tín chỉ, chuẩn đầu ra (CLO), thành phần đánh giá và ma trận OBE.'}
                                            {activeTab === 'assignments' && 'Phân công giảng viên phụ trách giảng dạy, biên soạn ngân hàng câu hỏi và quản lý chuẩn đầu ra theo từng học kỳ.'}
                                            {activeTab === 'classes' && 'Giám sát lớp học phần toàn trường, sĩ số sinh viên ghi danh và điều chuyển giảng viên phụ trách.'}
                                            {activeTab === 'audit' && 'Theo dõi hoạt động quản trị và các thay đổi quan trọng trong hệ thống.'}
                                            {activeTab === 'security' && 'Bảo vệ tài khoản quản trị và kiểm soát các phiên đăng nhập đang hoạt động.'}
                                        </p>
                                    </div>
                                </div>
                                {topbarActions}
                            </div>
                        );
                    })()}

                    {children}
                </div>
            </div>
        </main>
    );
}
