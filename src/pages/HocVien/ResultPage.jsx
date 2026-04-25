import { useParams, useLocation, Link, useNavigate } from 'react-router-dom';



export default function ResultPage() {

    const { id } = useParams();

    const location = useLocation();

    const navigate = useNavigate();

    const { score = 0, total = 10, answers = {}, questions = [] } = location.state || {};



    const percentage = Math.round((score / total) * 100);

    const passed = percentage >= 60;

    const wrong = total - score;



    const radius = 56;

    const circumference = 2 * Math.PI * radius;

    const strokeDashoffset = circumference - (percentage / 100) * circumference;



    if (!location.state) {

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

        <div className="min-h-[calc(100vh-72px)]" style={{ background: 'linear-gradient(180deg, #F6F8FF 0%, #FFFFFF 100%)' }}>

            <div className="max-w-lg mx-auto px-4 sm:px-6 py-10">

                <div className="card-flat overflow-hidden animate-fade-in">

                    {/* Score Section */}

                    <div className={`p-8 text-center ${passed ? 'bg-gradient-to-br from-emerald-50 to-emerald-100/50' : 'bg-gradient-to-br from-red-50 to-red-100/50'}`}>

                        <div className="relative w-36 h-36 mx-auto mb-4">

                            <svg className="w-full h-full circular-progress" viewBox="0 0 128 128">

                                <circle cx="64" cy="64" r={radius} fill="none" stroke="#e2e8f0" strokeWidth="10" />

                                <circle cx="64" cy="64" r={radius} fill="none" stroke={passed ? '#10b981' : '#ef4444'} strokeWidth="10" strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={strokeDashoffset} style={{ transition: 'stroke-dashoffset 1s ease' }} />

                            </svg>

                            <div className="absolute inset-0 flex flex-col items-center justify-center">

                                <span className={`text-3xl font-bold ${passed ? 'text-success' : 'text-danger'}`}>{percentage}%</span>

                            </div>

                        </div>

                        <div className={`text-5xl mb-2`}>{passed ? '👨\u017d\u2030' : '👨\u02dc\u201d'}</div>

                        <h2 className="text-xl font-bold text-text-heading">{passed ? 'Chúc mừng! Bạn đã đạt!' : 'Chưa đạt yêu cầu'}</h2>

                        <p className="text-sm text-text-muted mt-1">{passed ? 'Bạn đã hoàn thành xuất sắc bài thi.' : 'Hãy thử lại, bạn sẽ làm tđt hơn!'}</p>

                    </div>



                    {/* Stats */}

                    <div className="grid grid-cols-3 gap-px bg-border">

                        {[

                            { label: '�?úng', value: score, color: 'text-success', bg: 'bg-surface' },

                            { label: 'Sai', value: wrong, color: 'text-danger', bg: 'bg-surface' },

                            { label: 'T-ng', value: total, color: 'text-primary', bg: 'bg-surface' },

                        ].map((s, i) => (

                            <div key={i} className={`${s.bg} p-5 text-center`}>

                                <div className={`text-2xl font-bold ${s.color}`}>{s.value}</div>

                                <div className="text-xs text-text-muted mt-0.5">{s.label}</div>

                            </div>

                        ))}

                    </div>



                    {/* Actions */}

                    <div className="p-5 flex gap-3">

                        <button onClick={() => navigate(`/quiz/${id}/review`, { state: { answers, questions } })} className="btn-secondary flex-1 text-sm justify-center">

                            👨\u201c\u2013 Xem đáp án

                        </button>

                        <Link to="/dashboard" className="btn-gradient flex-1 text-sm justify-center">

                            Quay lại ➡�?

                        </Link>

                    </div>

                </div>

            </div>

        </div>

    );

}


