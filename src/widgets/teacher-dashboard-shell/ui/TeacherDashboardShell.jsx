import { ShieldAlert } from 'lucide-react';
import { getPlanTone } from '@/features/teacher/shared/lib/subscription';
import { tabs } from '../model/tabs';
import NavIcon from './NavIcon';

/** Khung layout Teacher Portal (sidebar + content). JSX giữ nguyên từ TeacherDashboard cũ;
 *  khác biệt duy nhất: setActiveTab(tab.id) → onTabChange(tab.id) do state chuyển lên page. */
export default function TeacherDashboardShell({ user, subscription, activeTab, onTabChange, children }) {
    return (
        <main className="teacher-dashboard">
            <div className="teacher-shell">

                {/* SIDEBAR */}
                <aside className="teacher-sidebar">
                    <div className="teacher-brand">
                        <div className="teacher-brand__eyebrow">
                            <ShieldAlert size={14} />
                            Teacher Portal
                        </div>
                        <h1>EZQuizzz Giảng viên</h1>
                        <p>Quản lý ngân hàng câu hỏi, bài thi và báo cáo học viên.</p>
                    </div>
                    <nav className="teacher-sidebar__nav" aria-label="Teacher portal">
                        {tabs.map((tab) => (
                            <button key={tab.id} className={activeTab === tab.id ? 'is-active' : ''} onClick={() => onTabChange(tab.id)}>
                                <span className="teacher-sidebar__nav-label">
                                    <NavIcon d={tab.icon} />
                                    {tab.label}
                                </span>
                            </button>
                        ))}
                    </nav>
                    <div className="teacher-sidebar__foot">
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
