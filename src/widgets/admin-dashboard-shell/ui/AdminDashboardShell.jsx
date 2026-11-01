import { useEffect, useState } from 'react';
import { Menu, Shield, X } from 'lucide-react';
import { formatNumber } from '@/features/admin/shared/lib/format';
import { TABS } from '../model/tabs';

/** Khung layout Admin Portal (sidebar + topbar). JSX giữ nguyên từ AdminDashboard cũ;
 *  khác biệt: handleTabChange→onTabChange, pendingCommunityContributions→pendingBadge,
 *  khối nút topbar trở thành prop topbarActions do phụ thuộc state của page. */
export default function AdminDashboardShell({ user, activeTab, onTabChange, pendingBadge = 0, topbarActions = null, children }) {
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
                            const badge = tab.key === 'community' ? pendingBadge : 0;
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
                                    {badge > 0 && <span className="admin-nav__badge">{formatNumber(badge)}</span>}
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
                    {activeTab !== 'overview' && activeTab !== 'categories' && (
                        <div className={`admin-topbar${['academic', 'users', 'community', 'payments', 'audit', 'security'].includes(activeTab) ? ' admin-topbar--compact' : ''}`}>
                            <div>
                                <h2>{currentTab.label}</h2>
                                <p>
                                    {activeTab === 'academic' && 'Quản trị niên khóa học kỳ, phân công giảng dạy học phần và giám sát lớp học phần toàn trường.'}
                                    {activeTab === 'users' && 'Khóa hoặc mở tài khoản sinh viên và giảng viên.'}
                                    {activeTab === 'categories' && 'Thêm, sửa, ẩn hoặc xóa danh mục hệ thống.'}
                                    {activeTab === 'community' && 'Kiểm tra nội dung trước khi công khai quiz miễn phí cho cộng đồng.'}
                                    {activeTab === 'payments' && 'Theo dõi doanh thu, trạng thái giao dịch và callback từ cổng thanh toán.'}
                                    {activeTab === 'audit' && 'Theo dõi hoạt động quản trị và các thay đổi quan trọng trong hệ thống.'}
                                    {activeTab === 'security' && 'Bảo vệ tài khoản quản trị và kiểm soát các phiên đăng nhập đang hoạt động.'}
                                </p>
                            </div>
                            {topbarActions}
                        </div>
                    )}

                    {children}
                </div>
            </div>
        </main>
    );
}
