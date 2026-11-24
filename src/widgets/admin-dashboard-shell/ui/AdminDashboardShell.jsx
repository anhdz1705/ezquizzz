import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, LayoutDashboard, Menu, Shield, X } from 'lucide-react';
import { ADMIN_TREE_GROUPS, TABS } from '../model/tabs';

function groupContainsTab(group, tabKey) {
    return group.items.some((entry) => (
        typeof entry === 'string'
            ? entry === tabKey
            : Array.isArray(entry.children) && entry.children.includes(tabKey)
    ));
}

/** Khung layout Admin Portal (Sidebar hình cây sát biên trên & trái + Topbar gọn). */
export default function AdminDashboardShell({ user, activeTab, onTabChange, topbarActions = null, hideTopbar = false, children }) {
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
            g.items.forEach((entry) => {
                if (typeof entry === 'object' && entry?.id) {
                    init[entry.id] = entry.defaultOpen !== false;
                }
            });
        });
        return init;
    });

    // Tự động mở nhóm cha và nhánh nhị phân khi activeTab nằm bên trong
    useEffect(() => {
        const matchedGroup = ADMIN_TREE_GROUPS.find((g) => groupContainsTab(g, activeTab));
        if (!matchedGroup) return;
        const matchedBranch = matchedGroup.items.find(
            (entry) => typeof entry === 'object' && Array.isArray(entry.children) && entry.children.includes(activeTab)
        );
        setOpenGroups((prev) => {
            const needGroup = !prev[matchedGroup.id];
            const needBranch = matchedBranch && !prev[matchedBranch.id];
            if (!needGroup && !needBranch) return prev;
            return {
                ...prev,
                [matchedGroup.id]: true,
                ...(matchedBranch ? { [matchedBranch.id]: true } : {}),
            };
        });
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
                            const hasActiveChild = groupContainsTab(group, activeTab);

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
                                            {group.items.map((entry) => {
                                                // Nhánh nhị phân con (VD: Người dùng ▾ → Giảng viên | Sinh viên)
                                                if (typeof entry === 'object' && Array.isArray(entry.children)) {
                                                    const BranchIcon = entry.icon;
                                                    const isBranchOpen = Boolean(openGroups[entry.id]);
                                                    const hasBranchActive = entry.children.includes(activeTab);

                                                    return (
                                                        <div
                                                            key={entry.id}
                                                            className={`portal-tree-subbranch${isBranchOpen ? ' is-open' : ''}${hasBranchActive ? ' has-active-child' : ''}`}
                                                        >
                                                            <button
                                                                type="button"
                                                                className={`portal-tree-child-item portal-tree-subbranch__trigger${hasBranchActive ? ' is-branch-active' : ''}`}
                                                                onClick={() => toggleGroup(entry.id)}
                                                                aria-expanded={isBranchOpen}
                                                            >
                                                                <span className="portal-tree-child-item__label">
                                                                    <BranchIcon size={15} className="portal-tree-child-item__icon" />
                                                                    <span>{entry.label}</span>
                                                                </span>
                                                                <ChevronDown
                                                                    size={14}
                                                                    className={`portal-tree-group__chevron${isBranchOpen ? ' is-rotated' : ''}`}
                                                                />
                                                            </button>

                                                            {isBranchOpen && (
                                                                <div className="portal-tree-subbranch__children" role="group" aria-label={entry.label}>
                                                                    {entry.children.map((childKey) => {
                                                                        const childItem = tabsByKey.get(childKey);
                                                                        if (!childItem) return null;
                                                                        const ChildIcon = childItem.icon;
                                                                        const isChildActive = activeTab === childItem.key;

                                                                        return (
                                                                            <button
                                                                                key={childItem.key}
                                                                                type="button"
                                                                                className={`portal-tree-leaf-item${isChildActive ? ' is-active' : ''}`}
                                                                                onClick={() => handleTabSelect(childItem.key)}
                                                                                aria-current={isChildActive ? 'page' : undefined}
                                                                            >
                                                                                <span className="portal-tree-leaf-item__label">
                                                                                    <ChildIcon size={14} className="portal-tree-leaf-item__icon" />
                                                                                    <span>{childItem.label}</span>
                                                                                </span>
                                                                            </button>
                                                                        );
                                                                    })}
                                                                </div>
                                                            )}
                                                        </div>
                                                    );
                                                }

                                                const item = tabsByKey.get(entry);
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
                    {activeTab !== 'overview' && !hideTopbar && (() => {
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
