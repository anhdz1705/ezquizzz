import { useParams, useLocation, Link, useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { reviewAttempt } from '../../services/studentDashboardService';

function formatDuration(seconds = 0) {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function ResultPage() {
    const { id } = useParams();
    const location = useLocation();
    const navigate = useNavigate();
    const stateData = location.state;

    const [leaderboard, setLeaderboard] = useState([]);

    // Result data from submit
    const score = stateData?.score ?? 0;
    const total = stateData?.totalQuestions ?? 0;
    const correctAnswers = stateData?.correctAnswers ?? 0;
    const wrong = total - correctAnswers;
    const passed = stateData?.result === 'passed';
    const attemptId = stateData?.attemptId;
    const timeTaken = stateData?.timeTakenSeconds;
    const passingScore = stateData?.passingScore ?? 60;

    const radius = 56;
    const circumference = 2 * Math.PI * radius;
    const strokeDashoffset = circumference - (score / 100) * circumference;

    // Fetch leaderboard
    useEffect(() => {
        if (attemptId) {
            reviewAttempt(attemptId)
                .then(res => setLeaderboard(res.leaderboard || []))
                .catch(() => {});
        }
    }, [attemptId]);

    if (!stateData) {
        return (
            <div className="min-h-[calc(100vh-72px)] flex items-center justify-center">
                <div className="text-center">
                    <p className="text-text-muted mb-4">Không có dữ liệu kết quả</p>
                    <Link to="/dashboard" className="btn-gradient text-sm">Quay lại</Link>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-[calc(100vh-72px)] w-full flex flex-col items-center justify-start" style={{ background: 'linear-gradient(180deg, #F6F8FF 0%, #FFFFFF 100%)' }}>
            <div className="w-full max-w-lg mx-auto px-4 sm:px-6 py-10">
                <div className="card-flat overflow-hidden animate-fade-in w-full">
                    {/* Score Section */}
                    <div className={`p-8 text-center flex flex-col items-center justify-center ${passed ? 'bg-gradient-to-br from-emerald-50 to-emerald-100/50' : 'bg-gradient-to-br from-red-50 to-red-100/50'}`}>
                        <div className="relative w-36 h-36 mx-auto mb-4 flex items-center justify-center">
                            <svg className="absolute inset-0 w-full h-full circular-progress" viewBox="0 0 128 128" style={{ transform: 'rotate(-90deg)' }}>
                                <circle cx="64" cy="64" r={radius} fill="none" stroke="#e2e8f0" strokeWidth="10" />
                                <circle cx="64" cy="64" r={radius} fill="none" stroke={passed ? '#10b981' : '#ef4444'} strokeWidth="10" strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={strokeDashoffset} style={{ transition: 'stroke-dashoffset 1s ease' }} />
                            </svg>
                            <div className="absolute inset-0 flex flex-col items-center justify-center">
                                <span className={`text-3xl font-bold ${passed ? 'text-success' : 'text-danger'}`}>{score}%</span>
                            </div>
                        </div>
                        <div className="text-5xl mb-2 text-center w-full">{passed ? '🎉' : '😞'}</div>
                        <h2 className="text-xl font-bold text-text-heading text-center w-full">{passed ? 'Chúc mừng! Bạn đã đạt!' : 'Chưa đạt yêu cầu'}</h2>
                        <p className="text-sm text-text-muted mt-1 text-center w-full">{passed ? 'Bạn đã hoàn thành xuất sắc bài thi.' : 'Hãy thử lại, bạn sẽ làm tốt hơn!'}</p>
                        {timeTaken != null && (
                            <p className="text-xs text-text-muted mt-2">⏱ Thời gian: {formatDuration(timeTaken)} • Điểm đạt: {passingScore}%</p>
                        )}
                    </div>

                    {/* Stats */}
                    <div className="grid grid-cols-3 gap-px bg-border w-full">
                        {[
                            { label: 'Đúng', value: correctAnswers, color: 'text-success', bg: 'bg-surface' },
                            { label: 'Sai', value: wrong, color: 'text-danger', bg: 'bg-surface' },
                            { label: 'Tổng', value: total, color: 'text-primary', bg: 'bg-surface' },
                        ].map((s, i) => (
                            <div key={i} className={`${s.bg} p-5 text-center flex flex-col items-center justify-center`}>
                                <div className={`text-2xl font-bold ${s.color}`}>{s.value}</div>
                                <div className="text-xs text-text-muted mt-0.5">{s.label}</div>
                            </div>
                        ))}
                    </div>

                    {/* Actions */}
                    <div className="p-5 flex gap-3 w-full">
                        {attemptId && (
                            <button onClick={() => navigate(`/quiz/${id}/review`, { state: { attemptId } })} className="btn-secondary flex-1 text-sm flex items-center justify-center">
                                👁 Xem đáp án
                            </button>
                        )}
                        <Link to="/dashboard" className="btn-gradient flex-1 text-sm flex items-center justify-center">
                            Quay lại ➡
                        </Link>
                    </div>
                </div>

                {/* Leaderboard */}
                {leaderboard.length > 0 && (
                    <div className="card-flat mt-6 p-6 animate-fade-in w-full" style={{ animationDelay: '0.2s' }}>
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="text-base font-bold text-text-heading flex items-center gap-2">
                                🏆 Bảng xếp hạng (Top {Math.min(leaderboard.length, 10)})
                            </h3>
                            <span className="text-xs text-text-muted">Bài thi này</span>
                        </div>
                        <div className="space-y-3">
                            {leaderboard.map((u, idx) => (
                                <div key={idx} className={`flex items-center justify-between p-3 rounded-xl border ${u.isMe ? 'border-primary bg-primary-50 shadow-sm' : 'border-border bg-surface'}`}>
                                    <div className="flex items-center gap-3">
                                        <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${idx === 0 ? 'bg-yellow-100 text-yellow-600' : idx === 1 ? 'bg-slate-200 text-slate-600' : idx === 2 ? 'bg-orange-100 text-orange-600' : 'bg-surface-secondary text-text-muted'}`}>
                                            {idx + 1}
                                        </div>
                                        <div>
                                            <div className={`text-sm font-semibold ${u.isMe ? 'text-primary' : 'text-text-heading'}`}>{u.name}{u.isMe ? ' (Bạn)' : ''}</div>
                                            <div className="text-xs text-text-muted">⏱ {u.time}</div>
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <div className="text-sm font-bold text-success">{u.score}%</div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

            </div>
        </div>
    );
}
