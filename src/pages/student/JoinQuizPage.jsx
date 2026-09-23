import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, BookOpen, CheckCircle2, Clock3, Loader2, UserRound } from 'lucide-react';
import { toast } from 'react-toastify';
import { useAuth } from '@/features/auth';
import { useGuardedNavigate } from '@/shared/lib/useGuardedNavigate';
import { joinQuizByCode, lookupJoinCode, publicJoinLookup } from '@/features/student/dashboard-overview/api/summaryApi';
import './JoinQuizPage.css';

const difficultyLabel = {
    easy: 'Dễ',
    medium: 'Trung bình',
    hard: 'Khó',
};

function normalizeCode(value = '') {
    return String(value || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20);
}

function JoinState({ type = 'loading', title, message }) {
    const Icon = type === 'loading' ? Loader2 : AlertTriangle;
    return (
        <main className="join-page">
            <section className="join-card join-card--state">
                <Icon className={type === 'loading' ? 'join-spin' : ''} size={30} />
                <h1>{title}</h1>
                <p>{message}</p>
                {type !== 'loading' && <Link to="/dashboard">Về trang học viên</Link>}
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
        return <JoinState type="error" title="Tài khoản không phù hợp" message="Chỉ tài khoản học viên mới có thể tham gia bài kiểm tra bằng mã." />;
    }

    const facts = [
        { icon: UserRound, label: 'Giảng viên', value: quiz.teacherName || 'Giảng viên' },
        { icon: BookOpen, label: 'Danh mục', value: quiz.categoryName || 'Chưa phân loại' },
        { icon: Clock3, label: 'Thời gian', value: `${quiz.duration || 0} phút` },
        { icon: CheckCircle2, label: 'Điểm đạt', value: `${quiz.passingScore || 0}%` },
    ];

    return (
        <main className="join-page">
            <section className="join-card">
                <Link to="/dashboard" className="join-back">
                    <ArrowLeft size={15} />
                    Về trang học viên
                </Link>

                <div className="join-head">
                    <div className="join-badges">
                        <span>Bài kiểm tra</span>
                        <span>Mã {quiz.joinCode || code}</span>
                    </div>
                    <h1>{quiz.title}</h1>
                    <p>{quiz.description || 'Bài kiểm tra do giảng viên cung cấp qua mã hoặc link tham gia.'}</p>
                </div>

                <div className="join-facts">
                    {facts.map((fact) => {
                        const Icon = fact.icon;
                        return (
                            <div key={fact.label}>
                                <Icon size={17} />
                                <span>{fact.label}</span>
                                <strong>{fact.value}</strong>
                            </div>
                        );
                    })}
                    <div>
                        <BookOpen size={17} />
                        <span>Số câu</span>
                        <strong>{quiz.totalQuestions || 0} câu</strong>
                    </div>
                    <div>
                        <AlertTriangle size={17} />
                        <span>Độ khó</span>
                        <strong>{difficultyLabel[quiz.difficulty] || quiz.difficulty || 'Trung bình'}</strong>
                    </div>
                </div>

                {!quiz.canJoin && (
                    <div className="join-alert">
                        <AlertTriangle size={17} />
                        {quiz.joinStatus?.reason || 'Mã tham gia hiện không khả dụng.'}
                    </div>
                )}

                <div className="join-actions">
                    <button type="button" onClick={handleJoin} disabled={joining || !quiz.canJoin}>
                        {joining ? <Loader2 className="join-spin" size={17} /> : <CheckCircle2 size={17} />}
                        {joining ? 'Đang tham gia...' : 'Tham gia bài kiểm tra'}
                    </button>
                    <Link to="/dashboard">Về trang học viên</Link>
                </div>
            </section>
        </main>
    );
}
