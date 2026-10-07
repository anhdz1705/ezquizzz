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

    const { courseCode, courseName, threshold = 50, canShowClassComparison, classStudentCount, clos = [] } = cloAttainment;

    const totalPassed = clos.filter((c) => c.isPassed).length;

    return (
        <section className="student-clo-card-section" style={{
            background: '#ffffff',
            borderRadius: '14px',
            border: '1px solid #e2e8f0',
            padding: '22px 24px',
            marginBottom: '20px',
            boxShadow: '0 2px 8px rgba(0, 0, 0, 0.04)',
        }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px', marginBottom: '18px' }}>
                <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                        <div style={{
                            width: '32px',
                            height: '32px',
                            borderRadius: '8px',
                            background: '#e0e7ff',
                            color: '#4338ca',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                        }}>
                            <GraduationCap size={18} />
                        </div>
                        <h2 style={{ margin: 0, fontSize: '1.08rem', fontWeight: 700, color: '#1e293b' }}>
                            Bản đồ Năng lực Chuẩn đầu ra (CLO Attainment)
                        </h2>
                        {courseCode && (
                            <span style={{
                                padding: '2px 8px',
                                borderRadius: '12px',
                                background: '#f1f5f9',
                                color: '#475569',
                                fontSize: '0.75rem',
                                fontWeight: 700,
                            }}>
                                {courseCode}
                            </span>
                        )}
                    </div>
                    <p style={{ margin: 0, fontSize: '0.82rem', color: '#64748b' }}>
                        Đánh giá mức độ làm chủ các chuẩn đầu ra môn học <strong>{courseName}</strong> theo đề cương.
                    </p>
                </div>

                <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                    <div style={{
                        padding: '6px 12px',
                        borderRadius: '8px',
                        background: totalPassed === clos.length ? '#ecfdf5' : '#eff6ff',
                        border: `1px solid ${totalPassed === clos.length ? '#a7f3d0' : '#bfdbfe'}`,
                        textAlign: 'right',
                    }}>
                        <span style={{ display: 'block', fontSize: '0.7rem', color: '#64748b', fontWeight: 600 }}>Kết quả CLO</span>
                        <strong style={{ fontSize: '0.95rem', color: totalPassed === clos.length ? '#059669' : '#1d4ed8' }}>
                            {totalPassed} / {clos.length} Đạt chuẩn
                        </strong>
                    </div>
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

            {/* Privacy note */}
            <div style={{ marginTop: '14px', paddingTop: '10px', borderTop: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.72rem', color: '#94a3b8' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <ShieldCheck size={13} style={{ color: '#10b981' }} />
                    Dữ liệu được chuẩn hóa và đóng băng bất biến theo tiêu chuẩn kiểm định chất lượng giáo dục OBE.
                </span>
                {!canShowClassComparison && (
                    <span>(Sĩ số lớp &lt; 10: Ẩn xếp hạng so sánh để bảo vệ quyền riêng tư cá nhân)</span>
                )}
            </div>
        </section>
    );
}
