import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, LayoutDashboard, Menu, Shield, X } from 'lucide-react';
import { ADMIN_TREE_GROUPS, TABS } from '../model/tabs';

/** Khung layout Admin Portal (Sidebar hình cây sát biên trên & trái + Topbar gọn). */
export default function AdminDashboardShell({ user, activeTab, onTabChange, topbarActions = null, children }) {
    const currentTab = TABS.find((tab) => tab.key === activeTab) || TABS[0];
    const [mobileNavOpen, setMobileNavOpen] = useState(false);

    const tabsByKey = useMemo(() => {
        const map = new Map();
        TABS.forEach((t) => map.set(t.key, t));
        return map;
    }, []);

    const [openGroups, setOpenGroups] = useState(() => {
        const init = {};
        ADMIN_TREE_GROUPS.forEach((g) => {
            init[g.id] = g.defaultOpen !== false;
        });
        return init;
    });

    // Tự động mở nhóm cha khi activeTab nằm trong nhóm đó
    useEffect(() => {
        const matchedGroup = ADMIN_TREE_GROUPS.find((g) => g.items.includes(activeTab));
        if (matchedGroup) {
            setOpenGroups((prev) => (prev[matchedGroup.id] ? prev : { ...prev, [matchedGroup.id]: true }));
        }
    }, [activeTab]);

    useEffect(() => {
        const handleEscape = (event) => {
            if (event.key === 'Escape') setMobileNavOpen(false);
        };
        window.addEventListener('keydown', handleEscape);
        return () => window.removeEventListener('keydown', handleEscape);
    }, []);

    const handleTabSelect = (tabKey) => {
        onTabChange(tabKey);
        setMobileNavOpen(false);
    };

    const toggleGroup = (groupId) => {
        setOpenGroups((prev) => ({
            ...prev,
            [groupId]: !prev[groupId],
        }));
    };

    const overviewTab = tabsByKey.get('overview');
    const OverviewIcon = overviewTab?.icon || LayoutDashboard;

    return (
        <main className="admin-portal">
            <div className="admin-layout portal-layout">
                <div className="portal-mobile-bar" aria-label="Điều hướng Admin">
                    <div className="portal-mobile-bar__context">
                        <small>Phòng Đào tạo &amp; Khảo thí</small>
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
                        <span>Danh mục</span>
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
                        <span>Danh mục Quản trị &amp; Khảo thí</span>
                        <button
                            type="button"
                            className="portal-sidebar__close"
                            aria-label="Đóng menu"
                            onClick={() => setMobileNavOpen(false)}
                        >
                            <X size={18} />
                        </button>
                    </div>

                    <nav className="admin-nav portal-sidebar__nav portal-tree-nav" aria-label="Admin portal">
                        {/* Mục độc lập trên cùng: Tổng quan */}
                        {overviewTab && (
                            <button
                                type="button"
                                className={`portal-tree-root-item${activeTab === overviewTab.key ? ' is-active' : ''}`}
                                onClick={() => handleTabSelect(overviewTab.key)}
                                aria-current={activeTab === overviewTab.key ? 'page' : undefined}
                            >
                                <span className="portal-tree-root-item__label">
                                    <OverviewIcon size={17} />
                                    <span>{overviewTab.label}</span>
                                </span>
                            </button>
                        )}

                        {/* Các nhóm danh mục hình cây xổ xuống */}
                        {ADMIN_TREE_GROUPS.map((group) => {
                            const GroupIcon = group.icon;
                            const isOpen = Boolean(openGroups[group.id]);
                            const hasActiveChild = group.items.includes(activeTab);

                            return (
                                <div
                                    key={group.id}
                                    className={`portal-tree-group${isOpen ? ' is-open' : ''}${hasActiveChild ? ' has-active-child' : ''}`}
                                >
                                    {group.sectionLabel && (
                                        <div className="portal-tree-section-heading">
                                            {group.sectionLabel}
                                        </div>
                                    )}

                                    <button
                                        type="button"
                                        className={`portal-tree-group__trigger${hasActiveChild ? ' is-group-active' : ''}`}
                                        onClick={() => toggleGroup(group.id)}
                                        aria-expanded={isOpen}
                                    >
                                        <span className="portal-tree-group__title">
                                            <GroupIcon size={17} className="portal-tree-group__icon" />
                                            <span>{group.title}</span>
                                        </span>
                                        <ChevronDown
                                            size={15}
                                            className={`portal-tree-group__chevron${isOpen ? ' is-rotated' : ''}`}
                                        />
                                    </button>

                                    {isOpen && (
                                        <div className="portal-tree-group__children" role="group" aria-label={group.title}>
                                            {group.items.map((itemKey) => {
                                                const item = tabsByKey.get(itemKey);
                                                if (!item) return null;
                                                const ItemIcon = item.icon;
                                                const isItemActive = activeTab === item.key;

                                                return (
                                                    <button
                                                        key={item.key}
                                                        type="button"
                                                        className={`portal-tree-child-item${isItemActive ? ' is-active' : ''}`}
                                                        onClick={() => handleTabSelect(item.key)}
                                                        aria-current={isItemActive ? 'page' : undefined}
                                                    >
                                                        <span className="portal-tree-child-item__label">
                                                            <ItemIcon size={15} className="portal-tree-child-item__icon" />
                                                            <span>{item.label}</span>
                                                        </span>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </nav>

                    <div className="admin-sidebar__foot portal-sidebar__foot">
                        <div className="portal-sidebar__foot-row">
                            <strong>{user?.name || 'Quản trị viên'}</strong>
                            <span className="portal-sidebar__role-pill">Admin</span>
                        </div>
                        <span className="portal-sidebar__foot-sub">Trung tâm Khảo thí &amp; Đào tạo</span>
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
                                        <p>{currentTab.description}</p>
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
