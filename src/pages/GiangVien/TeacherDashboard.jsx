import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';

export default function TeacherDashboard() {
    const { user } = useAuth();

    const stats = [
        { icon: '👨\u201cố', label: '�?�? thi của tôi', value: '12', color: '#059669', bg: 'rgba(5,150,105,0.08)' },
        { icon: '👨', label: 'Lớp Học', value: '3', color: '#0891b2', bg: 'rgba(8,145,178,0.08)' },
        { icon: '👨\u017d\u201c', label: 'Sinh viên', value: '86', color: '#7c3aed', bg: 'rgba(124,58,237,0.08)' },
        { icon: '👨\u201c\u0160', label: 'Lượt thi', value: '340', color: '#f59e0b', bg: 'rgba(245,158,11,0.08)' },
    ];

    const recentQuizzes = [
        { id: 1, title: 'Kiểm tra Toán �?ại sđ', students: 32, avgScore: 72, status: '�?ang m👨', statusColor: '#10b981' },
        { id: 2, title: 'Lập trình JavaScript Cơ bản', students: 28, avgScore: 81, status: '�?ang m👨', statusColor: '#10b981' },
        { id: 3, title: 'Mạng máy tính & Internet', students: 24, avgScore: 65, status: '�?ã đóng', statusColor: '#94a3b8' },
        { id: 4, title: 'Ngữ pháp Tiếng Anh TOEIC', students: 0, avgScore: 0, status: 'Nháp', statusColor: '#f59e0b' },
    ];

    return (
        <div style={{ minHeight: 'calc(100vh - 72px)', background: 'linear-gradient(180deg, #f0fdf4 0%, #ffffff 100%)', fontFamily: "'Inter', sans-serif" }}>
            <div style={{ maxWidth: 1200, margin: '0 auto', padding: '32px 24px' }}>
                {/* Header */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 32, flexWrap: 'wrap', gap: 16 }}>
                    <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                            <span style={{
                                display: 'inline-flex', alignItems: 'center', gap: 4, padding: '4px 10px',
                                borderRadius: 6, background: 'rgba(5,150,105,0.08)', fontSize: 11, fontWeight: 600, color: '#059669',
                            }}>👨👨 Giảng viên</span>
                        </div>
                        <h1 style={{ fontSize: 26, fontWeight: 800, color: '#1a1a2e', margin: 0, letterSpacing: '-0.02em' }}>
                            Xin chào, <span style={{
                                backgroundImage: 'linear-gradient(90deg, #059669, #0891b2)',
                                WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
                            }}>{user?.name}</span> 👨\u2039
                        </h1>
                        <p style={{ fontSize: 14, color: '#64748b', marginTop: 4 }}>Quản lý đề thi và lớp Học của bạn</p>
                    </div>
                    <button style={{
                        display: 'inline-flex', alignItems: 'center', gap: 8, padding: '11px 24px',
                        background: 'linear-gradient(90deg, #059669, #0891b2)', color: '#fff',
                        border: 'none', borderRadius: 10, fontSize: 14, fontWeight: 600, cursor: 'pointer',
                        boxShadow: '0 2px 8px rgba(5,150,105,0.2)', transition: 'transform 0.2s, box-shadow 0.2s',
                    }}
                        onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-1px)'; e.currentTarget.style.boxShadow = '0 4px 16px rgba(5,150,105,0.3)'; }}
                        onMouseLeave={e => { e.currentTarget.style.transform = 'none'; e.currentTarget.style.boxShadow = '0 2px 8px rgba(5,150,105,0.2)'; }}
                    >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
                        Tạo đề thi mới
                    </button>
                </div>

                {/* Stats */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16, marginBottom: 32 }}>
                    {stats.map((s, i) => (
                        <div key={i} style={{
                            background: '#fff', borderRadius: 16, padding: '20px 22px',
                            border: '1px solid #e2e8f0', transition: 'transform 0.2s, box-shadow 0.2s', cursor: 'default',
                        }}
                            onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = '0 8px 24px rgba(0,0,0,0.04)'; }}
                            onMouseLeave={e => { e.currentTarget.style.transform = 'none'; e.currentTarget.style.boxShadow = 'none'; }}
                        >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                <div>
                                    <div style={{ fontSize: 13, color: '#64748b', fontWeight: 500, marginBottom: 6 }}>{s.label}</div>
                                    <div style={{ fontSize: 28, fontWeight: 800, color: s.color }}>{s.value}</div>
                                </div>
                                <div style={{
                                    width: 44, height: 44, borderRadius: 12, background: s.bg,
                                    display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22,
                                }}>{s.icon}</div>
                            </div>
                        </div>
                    ))}
                </div>

                {/* Content grid */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }} className="teacher-grid">
                    {/* Recent quizzes */}
                    <div style={{ background: '#fff', borderRadius: 16, border: '1px solid #e2e8f0', overflow: 'hidden' }}>
                        <div style={{ padding: '18px 22px', borderBottom: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <h3 style={{ fontSize: 15, fontWeight: 700, color: '#1a1a2e', margin: 0 }}>👨\u201c\u2039 �?�? thi gần đây</h3>
                            <button style={{ fontSize: 12, color: '#059669', fontWeight: 600, background: 'none', border: 'none', cursor: 'pointer' }}>Xem tất cả ➡�?</button>
                        </div>
                        <div>
                            {recentQuizzes.map((q, i) => (
                                <div key={i} style={{
                                    padding: '14px 22px', borderBottom: i < recentQuizzes.length - 1 ? '1px solid #f8fafc' : 'none',
                                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                                    transition: 'background 0.15s', cursor: 'pointer',
                                }}
                                    onMouseEnter={e => e.currentTarget.style.background = '#f8fafc'}
                                    onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                                >
                                    <div>
                                        <div style={{ fontSize: 13, fontWeight: 600, color: '#1a1a2e' }}>{q.title}</div>
                                        <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 2 }}>
                                            {q.students} sinh viên · �?TB: {q.avgScore}%
                                        </div>
                                    </div>
                                    <span style={{
                                        fontSize: 10, fontWeight: 600, padding: '3px 10px', borderRadius: 6,
                                        color: q.statusColor, background: `${q.statusColor}14`,
                                    }}>{q.status}</span>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Quick actions */}
                    <div style={{ background: '#fff', borderRadius: 16, border: '1px solid #e2e8f0', padding: '22px' }}>
                        <h3 style={{ fontSize: 15, fontWeight: 700, color: '#1a1a2e', margin: '0 0 18px' }}>⚡ Thao tác nhanh</h3>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                            {[
                                { icon: '👨\u201cố', title: 'Tạo đề thi', desc: 'Soạn đề thi mới', gradient: 'linear-gradient(135deg, #059669, #0d9488)' },
                                { icon: '👨\u201cố', title: 'Nhập từ file', desc: 'Upload Word/PDF', gradient: 'linear-gradient(135deg, #0891b2, #06b6d4)' },
                                { icon: '👨', title: 'Tạo lớp Học', desc: 'Quản lý sinh viên', gradient: 'linear-gradient(135deg, #7c3aed, #8b5cf6)' },
                                { icon: '👨\u201c\u0160', title: 'Xem thđng kê', desc: 'Báo cáo chi tiết', gradient: 'linear-gradient(135deg, #f59e0b, #fbbf24)' },
                            ].map((action, i) => (
                                <div key={i} style={{
                                    padding: 16, borderRadius: 12, border: '1px solid #f1f5f9',
                                    cursor: 'pointer', transition: 'all 0.2s',
                                }}
                                    onMouseEnter={e => { e.currentTarget.style.borderColor = '#d1d5db'; e.currentTarget.style.transform = 'translateY(-1px)'; e.currentTarget.style.boxShadow = '0 4px 12px rgba(0,0,0,0.04)'; }}
                                    onMouseLeave={e => { e.currentTarget.style.borderColor = '#f1f5f9'; e.currentTarget.style.transform = 'none'; e.currentTarget.style.boxShadow = 'none'; }}
                                >
                                    <div style={{
                                        width: 36, height: 36, borderRadius: 10, background: action.gradient,
                                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                                        fontSize: 18, marginBottom: 10,
                                    }}>{action.icon}</div>
                                    <div style={{ fontSize: 13, fontWeight: 600, color: '#1a1a2e' }}>{action.title}</div>
                                    <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 2 }}>{action.desc}</div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>

            <style>{`
                @media (max-width: 768px) {
                    .teacher-grid { grid-template-columns: 1fr !important; }
                }
            `}</style>
        </div>
    );
}



