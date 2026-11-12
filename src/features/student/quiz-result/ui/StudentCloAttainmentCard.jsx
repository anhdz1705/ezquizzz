import {
    Award,
    CheckCircle2,
    GraduationCap,
    Info,
    RotateCcw,
    ShieldCheck,
    Sparkles,
    Target,
} from 'lucide-react';
import { Link } from 'react-router-dom';

export default function StudentCloAttainmentCard({ cloAttainment }) {
    if (!cloAttainment || !cloAttainment.clos || cloAttainment.clos.length === 0) {
        return null;
    }

    const { courseCode, courseName, threshold = 50, canShowClassComparison, clos = [] } = cloAttainment;

    const totalPassed = clos.filter((c) => c.isPassed).length;

    return (
        <section className="student-clo-card-section" style={{
            background: '#ffffff',
            borderRadius: '14px',
            border: '1px solid #dfe6ef',
            padding: '18px 22px',
            marginBottom: '4px',
            boxShadow: '0 4px 16px rgba(15, 23, 42, 0.035)',
        }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '14px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                    <div style={{
                        width: '32px',
                        height: '32px',
                        borderRadius: '9px',
                        background: '#eef2ff',
                        color: '#4338ca',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                    }}>
                        <GraduationCap size={17} />
                    </div>
                    <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <h2 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 750, color: '#0f172a' }}>
                                Mức đạt Chuẩn đầu ra (CLO)
                            </h2>
                            {courseCode && (
                                <span style={{
                                    padding: '2px 8px',
                                    borderRadius: '999px',
                                    background: '#f1f5f9',
                                    border: '1px solid #e2e8f0',
                                    color: '#334155',
                                    fontSize: '0.72rem',
                                    fontWeight: 700,
                                }}>
                                    {courseCode}
                                </span>
                            )}
                        </div>
                        {courseName && (
                            <span style={{ fontSize: '0.76rem', color: '#64748b' }}>
                                Học phần: <strong>{courseName}</strong> • Ngưỡng đạt θ = {threshold}%
                            </span>
                        )}
                    </div>
                </div>

                <div style={{
                    padding: '5px 12px',
                    borderRadius: '999px',
                    background: totalPassed === clos.length ? '#ecfdf5' : '#eff6ff',
                    border: `1px solid ${totalPassed === clos.length ? '#a7f3d0' : '#bfdbfe'}`,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                }}>
                    <CheckCircle2 size={14} style={{ color: totalPassed === clos.length ? '#059669' : '#2563eb' }} />
                    <strong style={{ fontSize: '0.82rem', color: totalPassed === clos.length ? '#047857' : '#1d4ed8' }}>
                        Đạt {totalPassed}/{clos.length} CLO
                    </strong>
                </div>
            </div>

            {/* Grid of CLO progress items */}
            <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
                gap: '14px',
            }}>
                {clos.map((item) => {
                    const isPassed = item.isPassed;
                    const isStrength = item.proficiency === 'strength';
                    const badgeBg = isStrength ? '#dcfce7' : isPassed ? '#eff6ff' : '#fffbeb';
                    const badgeColor = isStrength ? '#15803d' : isPassed ? '#1d4ed8' : '#b45309';
                    const barColor = isStrength ? '#10b981' : isPassed ? '#3b82f6' : '#f59e0b';

                    return (
                        <div
                            key={item.cloId || item.code}
                            style={{
                                border: '1px solid #e2e8f0',
                                borderRadius: '10px',
                                padding: '14px 16px',
                                background: '#fafafa',
                                display: 'flex',
                                flexDirection: 'column',
                                justifyContent: 'space-between',
                                transition: 'transform 0.15s ease, box-shadow 0.15s ease',
                            }}
                        >
                            <div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                        <span style={{
                                            fontWeight: 800,
                                            fontSize: '0.92rem',
                                            color: '#312e81',
                                            letterSpacing: '0.02em',
                                        }}>
                                            {item.code}
                                        </span>
                                        {item.bloomLevel && (
                                            <span style={{
                                                fontSize: '0.68rem',
                                                padding: '1px 6px',
                                                borderRadius: '4px',
                                                background: '#e2e8f0',
                                                color: '#475569',
                                                textTransform: 'capitalize',
                                            }}>
                                                {item.bloomLevel}
                                            </span>
                                        )}
                                    </div>

                                    <span style={{
                                        fontSize: '0.72rem',
                                        fontWeight: 700,
                                        padding: '2px 8px',
                                        borderRadius: '12px',
                                        background: badgeBg,
                                        color: badgeColor,
                                    }}>
                                        {item.proficiencyLabel}
                                    </span>
                                </div>

                                <p style={{
                                    fontSize: '0.78rem',
                                    color: '#475569',
                                    margin: '0 0 12px',
                                    lineHeight: 1.4,
                                    minHeight: '34px',
                                }}>
                                    {item.description || 'Chuẩn đầu ra của học phần'}
                                </p>
                            </div>

                            <div>
                                {/* Score & Percent */}
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '6px' }}>
                                    <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
                                        Điểm đạt: <strong>{item.earnedPoints} / {item.maxPoints}đ</strong>
                                    </span>
                                    <strong style={{ fontSize: '0.95rem', color: barColor }}>
                                        {item.percent}%
                                    </strong>
                                </div>

                                {/* Custom Progress Bar with Threshold Marker */}
                                <div style={{
                                    height: '7px',
                                    background: '#e2e8f0',
                                    borderRadius: '4px',
                                    position: 'relative',
                                    overflow: 'hidden',
                                    marginBottom: '8px',
                                }}>
                                    <div style={{
                                        height: '100%',
                                        width: `${Math.min(100, Math.max(0, item.percent))}%`,
                                        background: barColor,
                                        borderRadius: '4px',
                                        transition: 'width 0.4s ease',
                                    }} />
                                    {/* Ngưỡng đạt marker */}
                                    <div
                                        style={{
                                            position: 'absolute',
                                            left: `${threshold}%`,
                                            top: 0,
                                            bottom: 0,
                                            width: '2px',
                                            background: '#ef4444',
                                        }}
                                        title={`Ngưỡng đạt tối thiểu θ = ${threshold}%`}
                                    />
                                </div>

                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.7rem', color: '#94a3b8' }}>
                                    <span>Ngưỡng đạt θ: {threshold}%</span>
                                    {!isPassed && (
                                        <Link
                                            to="/dashboard?tab=smart-review"
                                            style={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: '3px',
                                                color: '#d97706',
                                                fontWeight: 700,
                                                textDecoration: 'none',
                                            }}
                                        >
                                            <Sparkles size={11} /> Ôn tập CLO này
                                        </Link>
                                    )}
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>

            {!canShowClassComparison && (
                <div style={{ marginTop: '10px', fontSize: '0.72rem', color: '#94a3b8' }}>
                    (Sĩ số lớp &lt; 10: Ẩn xếp hạng so sánh để bảo vệ quyền riêng tư cá nhân)
                </div>
            )}
        </section>
    );
}
