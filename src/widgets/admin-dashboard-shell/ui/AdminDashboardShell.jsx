import { Shield } from 'lucide-react';
import { formatNumber } from '@/features/admin/shared/lib/format';
import { TABS } from '../model/tabs';

/** Khung layout Admin Portal (sidebar + topbar). JSX giữ nguyên từ AdminDashboard cũ;
 *  khác biệt: handleTabChange→onTabChange, pendingCommunityContributions→pendingBadge,
 *  khối nút topbar trở thành prop topbarActions do phụ thuộc state của page. */
export default function AdminDashboardShell({ user, activeTab, onTabChange, pendingBadge = 0, topbarActions = null, children }) {
    const currentTab = TABS.find((tab) => tab.key === activeTab) || TABS[0];

    return (
        <main className="admin-portal">
            <div className="admin-layout">
                <aside className="admin-sidebar">
                    <div className="admin-brand">
                        <div className="admin-brand__eyebrow">
                            <Shield size={14} />
                            Admin Portal
                        </div>
                        <h1>EZQuizzz Admin</h1>
                        <p>Quản trị người dùng, danh mục, nội dung cộng đồng và giao dịch.</p>
                    </div>
                    <nav className="admin-nav" aria-label="Admin portal">
                        {TABS.map((tab) => {
                            const Icon = tab.icon;
                            const badge = tab.key === 'community' ? pendingBadge : 0;
                            return (
                                <button
                                    key={tab.key}
                                    className={activeTab === tab.key ? 'is-active' : ''}
                                    onClick={() => onTabChange(tab.key)}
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
                    <div className="admin-sidebar__foot">
                        <strong>{user?.name || 'Quản trị viên'}</strong>
                        <br />
                        Phiên quản trị đang dùng dữ liệu thật từ MySQL.
                    </div>
                </aside>

                <div className="admin-main">
                    <div className="admin-topbar">
                        <div>
                            <h2>{currentTab.label}</h2>
                            <p>
                                {activeTab === 'overview' && 'Theo dõi sức khỏe vận hành của hệ thống.'}
                                {activeTab === 'users' && 'Khóa hoặc mở tài khoản học viên và giảng viên.'}
                                {activeTab === 'categories' && 'Thêm, sửa, ẩn hoặc xóa danh mục hệ thống.'}
                                {activeTab === 'community' && 'Kiểm tra nội dung trước khi công khai quiz miễn phí cho cộng đồng.'}
                                {activeTab === 'payments' && 'Theo dõi doanh thu, trạng thái giao dịch và callback từ cổng thanh toán.'}
                            </p>
                        </div>
                        {topbarActions}
                    </div>

                    {children}
                </div>
            </div>
        </main>
    );
}
