import { ShieldCheck } from 'lucide-react';
import { tabs } from '../model/tabs';

/** Khung layout Student Dashboard — JSX giữ nguyên từ DashboardPage cũ (đã sẵn dạng props). */
export default function DashboardShell({ user, activeTab, onTabChange, children }) {
    return (
        <main className="student-dashboard">
            <div className="student-shell">
                <aside className="student-sidebar">
                    <div className="student-brand">
                        <div className="student-brand__eyebrow">
                            <ShieldCheck size={14} />
                            Student Portal
                        </div>
                        <h1>EZQuizzz Học viên</h1>
                        <p>Làm bài kiểm tra, ôn tập và theo dõi kết quả học tập.</p>
                    </div>
                    <nav className="student-sidebar__nav" aria-label="Student Portal">
                        {tabs.map((tab) => {
                            const Icon = tab.icon;
                            return (
                                <button
                                    key={tab.id}
                                    type="button"
                                    className={activeTab === tab.id ? 'is-active' : ''}
                                    onClick={() => onTabChange(tab.id)}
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
                    <div className="student-sidebar__foot">
                        <strong>{user?.name || 'Học viên'}</strong>
                        <span>Tài khoản học viên</span>
                    </div>
                </aside>
                <section className="student-content">{children}</section>
            </div>
        </main>
    );
}
