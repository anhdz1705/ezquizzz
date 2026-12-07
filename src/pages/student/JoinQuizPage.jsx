import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
    AlertTriangle,
    ArrowLeft,
    Calendar,
    CheckCircle2,
    Clock3,
    ListChecks,
    Loader2,
    School,
    ShieldAlert,
    UserRound,
} from 'lucide-react';
import { toast } from 'react-toastify';
import { useAuth } from '@/features/auth';
import { useGuardedNavigate } from '@/shared/lib/useGuardedNavigate';
import { joinQuizByCode, lookupJoinCode, publicJoinLookup } from '@/features/student/dashboard-overview/api/summaryApi';
import './JoinQuizPage.css';

function formatDateTime(isoString) {
    if (!isoString) return '';
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) + ' ' +
           date.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' });
}

function normalizeCode(value = '') {
    return String(value || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20);
}

function JoinState({ type = 'loading', title, message }) {
    const isBannedBlocked = message?.toLowerCase().includes('cấm thi') || message?.includes('EXAM_BANNED');
    const isWithdrawnBlocked = !isBannedBlocked && (message?.toLowerCase().includes('rút học phần') || message?.includes('ENROLLMENT_WITHDRAWN'));
    const isRosterBlocked = !isBannedBlocked && !isWithdrawnBlocked && (message?.includes('danh sách sinh viên') || message?.includes('ROSTER_NOT_ENROLLED') || message?.includes('danh sách'));
    const isDenied = isBannedBlocked || isWithdrawnBlocked || isRosterBlocked;
    const Icon = type === 'loading' ? Loader2 : isDenied ? ShieldAlert : AlertTriangle;
    return (
        <main className="join-page">
            <section className={`join-card join-card--state ${isDenied ? 'join-card--roster-denied' : ''}`}>
                <Icon className={type === 'loading' ? 'join-spin' : ''} size={36} style={isDenied ? { color: '#dc2626' } : {}} />
                <h1>
                    {isBannedBlocked
                        ? 'Bạn bị cấm thi tại lớp học phần này'
                        : isWithdrawnBlocked
                            ? 'Bạn đã rút khỏi lớp học phần này'
                            : isRosterBlocked
                                ? 'Từ chối quyền vào phòng thi'
                                : title}
                </h1>
                <p>{message}</p>
                {isBannedBlocked && (
                    <div style={{ marginTop: 12, padding: '10px 14px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, fontSize: '0.85rem', color: '#991b1b', lineHeight: 1.5 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, marginBottom: 4 }}>
                            <ShieldAlert size={14} /> Trạng thái học vụ: Cấm thi
                        </div>
                        Trạng thái cấm thi chỉ áp dụng cho lớp học phần này. Nếu có nhầm lẫn, vui lòng liên hệ trực tiếp giảng viên phụ trách lớp.
                    </div>
                )}
                {isWithdrawnBlocked && (
                    <div style={{ marginTop: 12, padding: '10px 14px', background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: 8, fontSize: '0.85rem', color: '#334155', lineHeight: 1.5 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, marginBottom: 4 }}>
                            <ShieldAlert size={14} /> Trạng thái học vụ: Rút học phần
                        </div>
                        Bạn đã được cập nhật rút học phần tại lớp này nên không thuộc danh sách dự thi. Nếu cần khôi phục trạng thái, vui lòng liên hệ Phòng Đào tạo hoặc giảng viên phụ trách.
                    </div>
                )}
                {isRosterBlocked && (
                    <div style={{ marginTop: 12, padding: '10px 14px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, fontSize: '0.85rem', color: '#991b1b', lineHeight: 1.5 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, marginBottom: 4 }}>
                            <ShieldAlert size={14} /> Điều kiện dự thi theo danh sách lớp học phần
                        </div>
                        Bài thi chỉ áp dụng cho sinh viên đang học trong danh sách lớp học phần. Nếu bạn là sinh viên của lớp này, vui lòng liên hệ giảng viên phụ trách để kiểm tra lại danh sách lớp.
                    </div>
                )}
                {type !== 'loading' && <Link to="/dashboard" style={{ marginTop: 16 }}>Về cổng sinh viên</Link>}
            </section>
        </main>
    );
}

export default function JoinQuizPage() {
    const { code: rawCode } = useParams();
    const code = useMemo(() => normalizeCode(rawCode), [rawCode]);
    const { user, loading: authLoading } = useAuth();
    const navigate = useGuardedNavigate();
    const location = useLocation();
    const [quiz, setQuiz] = useState(null);
    const [loading, setLoading] = useState(true);
    const [joining, setJoining] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        if (authLoading) return;
        if (!user) {
            localStorage.setItem('ezquizzz_redirect_after_login', location.pathname);
            navigate('/login', { replace: true, state: { from: location.pathname } });
        }
    }, [authLoading, location.pathname, navigate, user]);

    useEffect(() => {
        if (!code) {
            setError('Mã tham gia không hợp lệ.');
            setLoading(false);
            return;
        }

        if (authLoading || !user) return;

        setLoading(true);
        setError('');
        const loader = user.role === 'student' ? lookupJoinCode : publicJoinLookup;
        loader(code)
            .then((res) => setQuiz(res.data))
            .catch((err) => setError(err.message))
            .finally(() => setLoading(false));
    }, [authLoading, code, user]);

    const handleJoin = async () => {
        if (!code || joining) return;
        setJoining(true);
        try {
            const result = await joinQuizByCode(code, 'link');
            toast.success(result.message || 'Đã tham gia bài kiểm tra.');
            const quizId = result.data?.quizId || quiz?.id;
            const nextPath = result.data?.nextPath || `/quiz/${quizId}/play`;
            navigate(nextPath.replace(/^\/quiz\/([^/]+)$/, '/quiz/$1/play'));
        } catch (err) {
            toast.error(err.message || 'Không thể tham gia bài kiểm tra.');
        } finally {
            setJoining(false);
        }
    };

    if (authLoading || (!user && !error)) {
        return <JoinState title="Đang chuyển đến đăng nhập" message="Hệ thống sẽ đưa bạn quay lại link tham gia sau khi đăng nhập." />;
    }

    if (loading) {
        return <JoinState title="Đang kiểm tra mã tham gia" message="Hệ thống đang lấy thông tin bài kiểm tra." />;
    }

    if (error || !quiz) {
        return <JoinState type="error" title="Không thể mở mã tham gia" message={error || 'Không tìm thấy bài kiểm tra.'} />;
    }

    if (user.role !== 'student') {
        return <JoinState type="error" title="Tài khoản không phù hợp" message="Chỉ tài khoản sinh viên mới có thể tham gia ca thi hoặc bài kiểm tra bằng mã." />;
    }

    return (
        <main className="join-page">
            <section className="join-card">
                <Link to="/dashboard" className="join-back">
                    <ArrowLeft size={15} />
                    Về cổng sinh viên
                </Link>

                <div className="join-head">
                    <div className="join-badges">
                        <span className="join-badge-code">Mã {quiz.joinCode || code}</span>
                        {quiz.classCode && (
                            <span className="join-badge-class">
                                <School size={12} /> {quiz.classCode}
                            </span>
                        )}
                        <span className="join-badge-exam">
                            {quiz.assessmentComponentName || 'Bài thi chính thức'}
                        </span>
                    </div>
                    <h1>{quiz.title}</h1>
                    {quiz.description && <p className="join-desc">{quiz.description}</p>}
                </div>

                {/* 2 Essential Metrics for Students: Duration & Questions */}
                <div className="join-metrics-strip">
                    <div className="join-metric-card">
                        <div className="join-metric-head">
                            <Clock3 size={16} />
                            <span>{quiz.duration || 0} phút</span>
                        </div>
                        <span className="join-metric-label">Thời gian làm bài</span>
                    </div>
                    <div className="join-metric-card">
                        <div className="join-metric-head">
                            <ListChecks size={16} />
                            <span>{quiz.totalQuestions || 0} câu</span>
                        </div>
                        <span className="join-metric-label">Số lượng câu hỏi</span>
                    </div>
                </div>

                {/* Identity & Class Verification */}
                <div className="join-meta-grid">
                    <div className="join-meta-item">
                        <UserRound size={15} />
                        <span className="join-meta-label">Giảng viên:</span>
                        <strong className="join-meta-value">{quiz.teacherName || 'Giảng viên'}</strong>
                    </div>
                    {quiz.classCode && (
                        <div className="join-meta-item">
                            <School size={15} />
                            <span className="join-meta-label">Lớp học phần:</span>
                            <strong className="join-meta-value">{quiz.classCode}{quiz.className ? ` - ${quiz.className}` : ''}</strong>
                        </div>
                    )}
                </div>

                {/* Ca thi schedule banner if set */}
                {(quiz.openTime || quiz.closeTime) && (
                    <div className="join-schedule-box">
                        <Calendar size={14} />
                        <span className="join-schedule-text">
                            <strong>Khung giờ ca thi:</strong>{' '}
                            {quiz.openTime ? formatDateTime(quiz.openTime) : 'Bắt đầu bất kỳ'}
                            {' → '}
                            {quiz.closeTime ? formatDateTime(quiz.closeTime) : 'Không giới hạn'}
                        </span>
                    </div>
                )}

                {!quiz.canJoin && (
                    <div className="join-alert">
                        <AlertTriangle size={17} />
                        <span>{quiz.joinStatus?.reason || 'Mã tham gia hiện không khả dụng.'}</span>
                    </div>
                )}

                <div className="join-actions">
                    <button type="button" onClick={handleJoin} disabled={joining || !quiz.canJoin}>
                        {joining ? <Loader2 className="join-spin" size={17} /> : <CheckCircle2 size={17} />}
                        {joining ? 'Đang tham gia...' : 'Tham gia bài kiểm tra'}
                    </button>
                </div>
            </section>
        </main>
    );
}
