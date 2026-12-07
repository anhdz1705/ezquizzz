import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, LayoutDashboard, Menu, X } from 'lucide-react';
import { STUDENT_TREE_GROUPS, tabs } from '../model/tabs';

/** Khung layout Cổng Sinh viên — Sidebar hình cây sát biên trên & trái đồng bộ với Giảng viên và Admin. */
export default function DashboardShell({ user, activeTab, onTabChange, children }) {
    const [mobileNavOpen, setMobileNavOpen] = useState(false);
    const currentTab = tabs.find((tab) => tab.id === activeTab) || tabs[0];

    const tabsById = useMemo(() => {
        const map = new Map();
        tabs.forEach((t) => map.set(t.id, t));
        return map;
    }, []);

    const [openGroups, setOpenGroups] = useState(() => {
        const init = {};
        STUDENT_TREE_GROUPS.forEach((g) => {
            init[g.id] = g.defaultOpen !== false;
        });
        return init;
    });

    useEffect(() => {
        const matchedGroup = STUDENT_TREE_GROUPS.find((g) => g.items.includes(activeTab));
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

    const handleTabSelect = (tab) => {
        onTabChange(tab);
        setMobileNavOpen(false);
    };

    const toggleGroup = (groupId) => {
        setOpenGroups((prev) => ({
            ...prev,
            [groupId]: !prev[groupId],
        }));
    };

    const overviewTab = tabsById.get('overview');
    const OverviewIcon = overviewTab?.icon || LayoutDashboard;

    const studentCode = user?.studentCode || user?.student_code;
    const cohortClass = user?.cohortClass || user?.cohort_class;
    const academicSubline = studentCode
        ? `MSSV: ${studentCode}${cohortClass ? ` · ${cohortClass}` : ''}`
        : 'Cổng Khảo thí & Học vụ Sinh viên';

    return (
        <main className="student-dashboard">
            <div className="student-shell portal-layout">
                <div className="portal-mobile-bar" aria-label="Điều hướng sinh viên">
                    <div className="portal-mobile-bar__context">
                        <small>Cổng Sinh viên</small>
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
                        <span>Danh mục Cổng Sinh viên</span>
                        <button type="button" className="portal-sidebar__close" aria-label="Đóng menu" onClick={() => setMobileNavOpen(false)}>
                            <X size={18} />
                        </button>
                    </div>

                    <nav className="student-sidebar__nav portal-sidebar__nav portal-tree-nav" aria-label="Cổng Sinh viên">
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

                        {STUDENT_TREE_GROUPS.map((group) => {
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
                                                const ItemIcon = item.icon;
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

                    <div className="student-sidebar__foot portal-sidebar__foot">
                        <div className="portal-sidebar__foot-row">
                            <strong>{user?.name || 'Sinh viên'}</strong>
                            <span className="portal-sidebar__role-pill">Sinh viên</span>
                        </div>
                        <span className="portal-sidebar__foot-sub">{academicSubline}</span>
                    </div>
                </aside>
                <section className="student-content">{children}</section>
            </div>
        </main>
    );
}
