import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { getPendingCount } from '../../services/teacherRequestService';

export default function AdminDashboard() {
    const { user } = useAuth();
    const pendingTeachers = getPendingCount();

    const stats = [
        { icon: '👥', label: 'Tổng người dùng', value: '10,245', change: '+128', changeType: 'up', color: '#6366f1' },
        { icon: '�?', label: 'Tổng đề thi', value: '856', change: '+24', changeType: 'up', color: '#8b5cf6' },
        { icon: '📊', label: 'Lượt thi hôm nay', value: '1,432', change: '+312', changeType: 'up', color: '#3b82f6' },
        { icon: '🎓', label: 'Giảng viên', value: '234', change: '+8', changeType: 'up', color: '#10b981' },
    ];

    const recentActivities = [
        { type: 'user', text: 'Nguyễn Văn A đã đăng ký tài khoản', time: '2 phút trước', icon: '👤' },
        { type: 'quiz', text: 'GV Trần Minh B tạo đề thi "Toán �?ại số"', time: '15 phút trước', icon: '�?' },
        { type: 'exam', text: '32 sinh viên hoàn thành bài thi JavaScript', time: '1 gi�? trước', icon: '✅' },
        { type: 'report', text: 'Báo cáo hệ thống tháng 4 đã sẵn sàng', time: '3 gi�? trước', icon: '📊' },
        { type: 'user', text: 'GV Phạm Thị C được cấp quy�?n giảng viên', time: '5 gi�? trước', icon: '🔑' },
    ];

    return (
        <div style={{
            minHeight: 'calc(100vh - 72px)', fontFamily: "'Inter', sans-serif",
            background: '#0f172a', color: '#e2e8f0',
        }}>
            <div style={{ maxWidth: 1200, margin: '0 auto', padding: '32px 24px' }}>
                {/* Header */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 32, flexWrap: 'wrap', gap: 16 }}>
                    <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                            <span style={{
                                display: 'inline-flex', alignItems: 'center', gap: 4, padding: '4px 10px',
                                borderRadius: 6, background: 'rgba(99,102,241,0.1)', border: '1px solid rgba(99,102,241,0.2)',
                                fontSize: 11, fontWeight: 600, color: '#818cf8',
                            }}>
                                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /></svg>
                                Quản trị viên
                            </span>
                        </div>
                        <h1 style={{ fontSize: 26, fontWeight: 800, color: '#f1f5f9', margin: 0, letterSpacing: '-0.02em' }}>
                            Dashboard <span style={{ color: '#818cf8' }}>Admin</span>
                        </h1>
                        <p style={{ fontSize: 14, color: '#64748b', marginTop: 4 }}>
                            Tổng quan hệ thống QuizzOnline · {new Date().toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
                        </p>
                    </div>
                    <div style={{ display: 'flex', gap: 10 }}>
                        <button style={{
                            display: 'inline-flex', alignItems: 'center', gap: 6, padding: '10px 18px',
                            background: 'rgba(99,102,241,0.1)', border: '1px solid rgba(99,102,241,0.2)',
                            borderRadius: 10, fontSize: 13, fontWeight: 600, color: '#818cf8', cursor: 'pointer', transition: 'all 0.2s',
                        }}
                            onMouseEnter={e => { e.currentTarget.style.background = 'rgba(99,102,241,0.15)'; }}
                            onMouseLeave={e => { e.currentTarget.style.background = 'rgba(99,102,241,0.1)'; }}
                        >
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></svg>
                            Xuất báo cáo
                        </button>
                        <button style={{
                            display: 'inline-flex', alignItems: 'center', gap: 6, padding: '10px 18px',
                            background: 'linear-gradient(90deg, #6366f1, #8b5cf6)',
                            border: 'none', borderRadius: 10, fontSize: 13, fontWeight: 600, color: '#fff', cursor: 'pointer',
                            boxShadow: '0 2px 8px rgba(99,102,241,0.3)', transition: 'all 0.2s',
                        }}
                            onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-1px)'; e.currentTarget.style.boxShadow = '0 4px 16px rgba(99,102,241,0.4)'; }}
                            onMouseLeave={e => { e.currentTarget.style.transform = 'none'; e.currentTarget.style.boxShadow = '0 2px 8px rgba(99,102,241,0.3)'; }}
                        >
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="3" /><path d="M12 2v4m0 12v4M4.93 4.93l2.83 2.83m8.48 8.48l2.83 2.83M2 12h4m12 0h4M4.93 19.07l2.83-2.83m8.48-8.48l2.83-2.83" /></svg>
                            Cài đặt hệ thống
                        </button>
                    </div>
                </div>

                {/* Pending teacher requests banner */}
                {pendingTeachers > 0 && (
                    <Link to="/admin/teacher-requests" style={{
                        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                        padding: '14px 20px', borderRadius: 12, marginBottom: 20, textDecoration: 'none',
                        background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.2)', transition: 'all 0.2s',
                    }}
                        onMouseEnter={e => { e.currentTarget.style.background = 'rgba(245,158,11,0.12)'; e.currentTarget.style.borderColor = 'rgba(245,158,11,0.3)'; }}
                        onMouseLeave={e => { e.currentTarget.style.background = 'rgba(245,158,11,0.08)'; e.currentTarget.style.borderColor = 'rgba(245,158,11,0.2)'; }}
                    >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            <span style={{ fontSize: 20 }}>📋</span>
                            <div>
                                <div style={{ fontSize: 14, fontWeight: 600, color: '#fbbf24' }}>
                                    {pendingTeachers} yêu cầu cấp tài khoản Giảng viên đang ch�? duyệt
                                </div>
                                <div style={{ fontSize: 12, color: '#92400e', marginTop: 2 }}>Nhấn để xem xét và phê duyệt</div>
                            </div>
                        </div>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fbbf24" strokeWidth="2"><path d="M9 18l6-6-6-6" /></svg>
                    </Link>
                )}

                {/* Stats cards */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16, marginBottom: 28 }}>
                    {stats.map((s, i) => (
                        <div key={i} style={{
                            background: 'rgba(30, 41, 59, 0.6)', backdropFilter: 'blur(10px)',
                            borderRadius: 16, padding: '22px 24px', border: '1px solid rgba(99,102,241,0.08)', transition: 'all 0.2s', cursor: 'default',
                        }}
                            onMouseEnter={e => { e.currentTarget.style.borderColor = 'rgba(99,102,241,0.2)'; e.currentTarget.style.transform = 'translateY(-2px)'; }}
                            onMouseLeave={e => { e.currentTarget.style.borderColor = 'rgba(99,102,241,0.08)'; e.currentTarget.style.transform = 'none'; }}
                        >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                <div>
                                    <div style={{ fontSize: 12, color: '#64748b', fontWeight: 500, marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{s.label}</div>
                                    <div style={{ fontSize: 28, fontWeight: 800, color: '#f1f5f9' }}>{s.value}</div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 6 }}>
                                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#10b981" strokeWidth="2"><polyline points="18 15 12 9 6 15" /></svg>
                                        <span style={{ fontSize: 12, color: '#10b981', fontWeight: 600 }}>{s.change}</span>
                                        <span style={{ fontSize: 11, color: '#475569' }}>so với hôm qua</span>
                                    </div>
                                </div>
                                <div style={{ width: 48, height: 48, borderRadius: 14, background: `${s.color}18`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 24 }}>{s.icon}</div>
                            </div>
                        </div>
                    ))}
                </div>

                {/* Content grid */}
                <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 0.8fr', gap: 20 }} className="admin-grid">
                    {/* System overview */}
                    <div style={{ background: 'rgba(30, 41, 59, 0.6)', backdropFilter: 'blur(10px)', borderRadius: 16, border: '1px solid rgba(99,102,241,0.08)', overflow: 'hidden' }}>
                        <div style={{ padding: '18px 24px', borderBottom: '1px solid rgba(99,102,241,0.08)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <h3 style={{ fontSize: 15, fontWeight: 700, color: '#f1f5f9', margin: 0 }}>📊 Tổng quan hệ thống</h3>
                            <span style={{ fontSize: 11, color: '#475569' }}>Cập nhật: vừa xong</span>
                        </div>
                        <div style={{ padding: '24px' }}>
                            <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap' }}>
                                {[
                                    { label: 'Tỷ lệ đạt', value: '78%', bar: 78, color: '#10b981' },
                                    { label: 'Sinh viên hoạt động', value: '64%', bar: 64, color: '#6366f1' },
                                    { label: '�?�? thi mới/tuần', value: '24', bar: 48, color: '#f59e0b' },
                                    { label: 'Server uptime', value: '99.9%', bar: 99, color: '#3b82f6' },
                                ].map((item, i) => (
                                    <div key={i} style={{ flex: '1 1 200px' }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                                            <span style={{ fontSize: 12, color: '#94a3b8' }}>{item.label}</span>
                                            <span style={{ fontSize: 12, fontWeight: 700, color: item.color }}>{item.value}</span>
                                        </div>
                                        <div style={{ height: 6, borderRadius: 3, background: 'rgba(255,255,255,0.06)', overflow: 'hidden' }}>
                                            <div style={{ height: '100%', width: `${item.bar}%`, borderRadius: 3, background: `linear-gradient(90deg, ${item.color}, ${item.color}88)`, transition: 'width 1s ease' }} />
                                        </div>
                                    </div>
                                ))}
                            </div>

                            <div style={{ marginTop: 28 }}>
                                <div style={{ fontSize: 13, fontWeight: 600, color: '#94a3b8', marginBottom: 14 }}>Phân bố môn Học</div>
                                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                                    {[
                                        { name: 'Toán Học', count: 156, emoji: '🔢' },
                                        { name: 'Công nghệ', count: 234, emoji: '💻' },
                                        { name: 'Tiếng Anh', count: 189, emoji: '�?' },
                                        { name: 'Khoa Học', count: 98, emoji: '🔬' },
                                        { name: 'Lịch sử', count: 76, emoji: '📜' },
                                    ].map((cat, i) => (
                                        <div key={i} style={{
                                            display: 'flex', alignItems: 'center', gap: 8, padding: '8px 14px', borderRadius: 10,
                                            background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.06)',
                                        }}>
                                            <span style={{ fontSize: 14 }}>{cat.emoji}</span>
                                            <span style={{ fontSize: 12, color: '#94a3b8' }}>{cat.name}</span>
                                            <span style={{ fontSize: 11, fontWeight: 700, color: '#6366f1' }}>{cat.count}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Recent activity */}
                    <div style={{ background: 'rgba(30, 41, 59, 0.6)', backdropFilter: 'blur(10px)', borderRadius: 16, border: '1px solid rgba(99,102,241,0.08)', overflow: 'hidden' }}>
                        <div style={{ padding: '18px 24px', borderBottom: '1px solid rgba(99,102,241,0.08)' }}>
                            <h3 style={{ fontSize: 15, fontWeight: 700, color: '#f1f5f9', margin: 0 }}>🔔 Hoạt động gần đây</h3>
                        </div>
                        <div>
                            {recentActivities.map((a, i) => (
                                <div key={i} style={{
                                    padding: '14px 24px', display: 'flex', alignItems: 'flex-start', gap: 12,
                                    borderBottom: i < recentActivities.length - 1 ? '1px solid rgba(255,255,255,0.04)' : 'none',
                                    transition: 'background 0.15s',
                                }}
                                    onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.02)'}
                                    onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                                >
                                    <span style={{ fontSize: 16, width: 32, height: 32, borderRadius: 8, background: 'rgba(99,102,241,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{a.icon}</span>
                                    <div>
                                        <div style={{ fontSize: 13, color: '#cbd5e1', lineHeight: 1.5 }}>{a.text}</div>
                                        <div style={{ fontSize: 11, color: '#475569', marginTop: 3 }}>{a.time}</div>
                                    </div>
                                </div>
                            ))}
                        </div>
                        <div style={{ padding: '12px 24px', borderTop: '1px solid rgba(255,255,255,0.04)' }}>
                            <button style={{
                                width: '100%', padding: '8px', fontSize: 12, fontWeight: 600,
                                color: '#818cf8', background: 'rgba(99,102,241,0.06)', border: '1px solid rgba(99,102,241,0.1)',
                                borderRadius: 8, cursor: 'pointer', transition: 'all 0.2s',
                            }}
                                onMouseEnter={e => e.currentTarget.style.background = 'rgba(99,102,241,0.1)'}
                                onMouseLeave={e => e.currentTarget.style.background = 'rgba(99,102,241,0.06)'}
                            >Xem tất cả hoạt động →</button>
                        </div>
                    </div>
                </div>
            </div>

            <style>{`@media (max-width: 768px) { .admin-grid { grid-template-columns: 1fr !important; } }`}</style>
        </div>
    );
}



