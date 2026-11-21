import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, LayoutDashboard, Menu, X } from 'lucide-react';
import { TEACHER_TREE_GROUPS, tabs } from '../model/tabs';

/** Khung layout Cổng Giảng viên (Sidebar hình cây sát biên trên & trái + Content mở rộng). */
export default function TeacherDashboardShell({ user, activeTab, onTabChange, children }) {
    const [mobileNavOpen, setMobileNavOpen] = useState(false);
    const currentTab = tabs.find((tab) => tab.id === activeTab) || tabs[0];

    const tabsById = useMemo(() => {
        const map = new Map();
        tabs.forEach((t) => map.set(t.id, t));
        return map;
    }, []);

    const [openGroups, setOpenGroups] = useState(() => {
        const init = {};
        TEACHER_TREE_GROUPS.forEach((g) => {
            init[g.id] = g.defaultOpen !== false;
        });
        return init;
    });

    useEffect(() => {
        const matchedGroup = TEACHER_TREE_GROUPS.find((g) => g.items.includes(activeTab));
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

    const handleTabSelect = (tabId) => {
        onTabChange(tabId);
        setMobileNavOpen(false);
    };

    const toggleGroup = (groupId) => {
        setOpenGroups((prev) => ({
            ...prev,
            [groupId]: !prev[groupId],
        }));
    };

    const overviewTab = tabsById.get('overview');
    const OverviewIcon = overviewTab?.iconComponent || LayoutDashboard;

    return (
        <main className="teacher-dashboard">
            <div className="teacher-shell portal-layout">
                <div className="portal-mobile-bar" aria-label="Điều hướng giảng viên">
                    <div className="portal-mobile-bar__context">
                        <small>Cổng Giảng viên</small>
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
                        <span>Danh mục</span>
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

                {/* SIDEBAR HÌNH CÂY SÁT BIÊN TRÊN & TRÁI */}
                <aside className={`teacher-sidebar portal-sidebar${mobileNavOpen ? ' is-mobile-open' : ''}`}>
                    <div className="portal-sidebar__mobile-head">
                        <span>Danh mục Cổng Giảng viên</span>
                        <button
                            type="button"
                            className="portal-sidebar__close"
                            aria-label="Đóng menu"
                            onClick={() => setMobileNavOpen(false)}
                        >
                            <X size={18} />
                        </button>
                    </div>

                    <nav className="teacher-sidebar__nav portal-sidebar__nav portal-tree-nav" aria-label="Cổng Giảng viên">
                        {overviewTab && (
                            <button
                                type="button"
                                className={`portal-tree-root-item${activeTab === overviewTab.id ? ' is-active' : ''}`}
                                onClick={() => handleTabSelect(overviewTab.id)}
                                aria-current={activeTab === overviewTab.id ? 'page' : undefined}
                            >
                                <span className="portal-tree-root-item__label">
                                    <OverviewIcon size={17} />
                                    <span>{overviewTab.label}</span>
                                </span>
                            </button>
                        )}

                        {TEACHER_TREE_GROUPS.map((group) => {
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
                                            {group.items.map((itemId) => {
                                                const item = tabsById.get(itemId);
                                                if (!item) return null;
                                                const ItemIcon = item.iconComponent;
                                                const isItemActive = activeTab === item.id;

                                                return (
                                                    <button
                                                        key={item.id}
                                                        type="button"
                                                        className={`portal-tree-child-item${isItemActive ? ' is-active' : ''}`}
                                                        onClick={() => handleTabSelect(item.id)}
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

                    <div className="teacher-sidebar__foot portal-sidebar__foot">
                        <div className="portal-sidebar__foot-row">
                            <strong>{user?.name || 'Giảng viên'}</strong>
                            <span className="portal-sidebar__role-pill portal-sidebar__role-pill--teacher">Giảng viên</span>
                        </div>
                        <span className="portal-sidebar__foot-sub">Chuyên môn &amp; Khảo thí CLO</span>
                    </div>
                </aside>

                {/* MAIN CONTENT WRAPPER */}
                <div className="teacher-main">
                    <section className="teacher-content">
                        {children}
                    </section>
                </div>
            </div>
        </main>
    );
}
