import { useAuth } from '../../contexts/AuthContext';

import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';



const chartData = [

    { month: 'T9', score: 50 }, { month: 'T10', score: 58 }, { month: 'T11', score: 65 },

    { month: 'T12', score: 72 }, { month: 'T1', score: 70 }, { month: 'T2', score: 78 },

];



const history = [

    { quiz: 'Kiểm tra Toán �?ại sđ', date: '27/2/2026', score: 80, correct: '8/10', status: '�?ạt' },

    { quiz: 'Lập trình JavaScript', date: '25/2/2026', score: 90, correct: '9/10', status: '�?ạt' },

    { quiz: 'Ngữ pháp Tiếng Anh', date: '22/2/2026', score: 60, correct: '6/10', status: '�?ạt' },

    { quiz: 'Vật lý Newton', date: '20/2/2026', score: 50, correct: '5/10', status: 'Chưa đạt' },

    { quiz: 'Lịch sử Việt Nam', date: '18/2/2026', score: 70, correct: '7/10', status: '�?ạt' },

    { quiz: 'Mạng máy tính', date: '15/2/2026', score: 40, correct: '4/10', status: 'Chưa đạt' },

    { quiz: 'Kiểm tra Toán �?ại sđ', date: '12/2/2026', score: 60, correct: '6/10', status: '�?ạt' },

    { quiz: 'Lập trình JavaScript', date: '10/2/2026', score: 70, correct: '7/10', status: '�?ạt' },

];



export default function ProfilePage() {

    const { user } = useAuth();



    return (

        <div className="min-h-[calc(100vh-72px)]" style={{ background: 'linear-gradient(180deg, #F6F8FF 0%, #FFFFFF 100%)' }}>

            <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8">

                <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-5">

                    {/* Profile Sidebar */}

                    <div className="card-flat p-6 text-center h-fit animate-fade-in">

                        <div className="w-20 h-20 rounded-2xl bg-gradient-main flex items-center justify-center text-white text-3xl font-bold mx-auto mb-4">

                            {user?.avatar}

                        </div>

                        <h2 className="text-lg font-bold text-text-heading">{user?.name}</h2>

                        <p className="text-sm text-text-muted">{user?.email}</p>

                        <div className="inline-block mt-2 mb-4">

                            <span className="text-gradient text-xs font-semibold">ở\u2019\u017d Kim cương</span>

                        </div>

                        <div className="border-t border-border pt-4 space-y-3">

                            {[

                                { label: 'Tổng bài thi', value: '24' },

                                { label: '�?iểm TB', value: '76', color: 'text-primary' },

                                { label: 'Cao nhất', value: '100', color: 'text-success' },

                                { label: '�?ã đạt', value: '6/8' },

                            ].map((stat, i) => (

                                <div key={i} className="flex justify-between text-sm">

                                    <span className="text-text-muted">{stat.label}</span>

                                    <span className={`font-semibold ${stat.color || 'text-text-heading'}`}>{stat.value}</span>

                                </div>

                            ))}

                        </div>

                    </div>



                    {/* Main */}

                    <div className="space-y-5">

                        {/* Chart */}

                        <div className="card-flat p-6 animate-fade-in" style={{ animationDelay: '0.1s' }}>

                            <h3 className="text-base font-semibold text-text-heading mb-4">ở\u201c\u02c6 Tiến trình Học tập</h3>

                            <ResponsiveContainer width="100%" height={220}>

                                <AreaChart data={chartData}>

                                    <defs>

                                        <linearGradient id="gradientFill" x1="0" y1="0" x2="1" y2="0">

                                            <stop offset="0%" stopColor="#3E65FE" stopOpacity={0.15} />

                                            <stop offset="100%" stopColor="#D23CFF" stopOpacity={0.15} />

                                        </linearGradient>

                                    </defs>

                                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />

                                    <XAxis dataKey="month" fontSize={12} stroke="#94a3b8" />

                                    <YAxis domain={[0, 100]} fontSize={12} stroke="#94a3b8" />

                                    <Tooltip contentStyle={{ borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: '13px' }} />

                                    <Area type="monotone" dataKey="score" stroke="#3E65FE" strokeWidth={2} fill="url(#gradientFill)" dot={{ fill: '#3E65FE', r: 4 }} />

                                </AreaChart>

                            </ResponsiveContainer>

                        </div>



                        {/* History */}

                        <div className="card-flat overflow-hidden animate-fade-in" style={{ animationDelay: '0.2s' }}>

                            <div className="px-6 py-4 border-b border-border">

                                <h3 className="text-base font-semibold text-text-heading">ở\u201c\u2039 Lịch sử làm bài</h3>

                            </div>

                            <div className="overflow-x-auto">

                                <table className="w-full text-sm">

                                    <thead>

                                        <tr className="bg-surface-secondary">

                                            <th className="text-left px-5 py-3 text-xs font-semibold text-text-muted uppercase tracking-wider">Bài thi</th>

                                            <th className="text-left px-5 py-3 text-xs font-semibold text-text-muted uppercase tracking-wider">Ngày</th>

                                            <th className="text-center px-5 py-3 text-xs font-semibold text-text-muted uppercase tracking-wider">�?iểm</th>

                                            <th className="text-center px-5 py-3 text-xs font-semibold text-text-muted uppercase tracking-wider">�?úng</th>

                                            <th className="text-center px-5 py-3 text-xs font-semibold text-text-muted uppercase tracking-wider">Kết quả</th>

                                        </tr>

                                    </thead>

                                    <tbody>

                                        {history.map((h, i) => (

                                            <tr key={i} className="border-b border-border last:border-0 hover:bg-surface-secondary/50 transition-colors">

                                                <td className="px-5 py-3.5 font-medium text-text-heading">{h.quiz}</td>

                                                <td className="px-5 py-3.5 text-text-muted">{h.date}</td>

                                                <td className="px-5 py-3.5 text-center font-semibold text-primary">{h.score}%</td>

                                                <td className="px-5 py-3.5 text-center text-text-muted">{h.correct}</td>

                                                <td className="px-5 py-3.5 text-center">

                                                    <span className={`badge ${h.status === '�?ạt' ? 'bg-emerald-50 text-success' : 'bg-red-50 text-danger'}`}>

                                                        {h.status}

                                                    </span>

                                                </td>

                                            </tr>

                                        ))}

                                    </tbody>

                                </table>

                            </div>

                        </div>

                    </div>

                </div>

            </div>

        </div>

    );

}




