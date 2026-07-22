import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
    AlertTriangle,
    Award,
    BookOpen,
    Clock3,
    Eye,
    Flame,
    GraduationCap,
    History,
    Inbox,
    KeyRound,
    LibraryBig,
    ListChecks,
    Loader2,
    Play,
    Search,
    ShieldCheck,
    Star,
    Tag,
    Users,
    UserRound,
    X,
} from 'lucide-react';
import Joi from 'joi';
import { toast } from 'react-toastify';
import { useAuth } from '../../contexts/AuthContext';
import { toBackendUrl } from '../../services/apiConfig';
import {
    getDashboardHistory,
    getDashboardSummary,
    getMyQuizzes,
    getPracticeQuizDetail,
    getPracticeQuizzes,
    joinQuizByCode,
    updateDashboardPassword,
    updateDashboardProfile,
    uploadDashboardAvatar,
} from '../../services/studentDashboardService';
import './DashboardPage.css';

const tabs = [
    { id: 'overview', label: 'Tổng quan', hint: 'Nhập mã và tiếp tục bài', icon: KeyRound },
    { id: 'quizzes', label: 'Bài kiểm tra', hint: 'Bài đã tham gia', icon: BookOpen },
    { id: 'practice', label: 'Ôn tập', hint: 'Quiz công khai', icon: LibraryBig },
    { id: 'history', label: 'Lịch sử', hint: 'Kết quả đã nộp', icon: History },
    { id: 'profile', label: 'Hồ sơ', hint: 'Tài khoản cá nhân', icon: UserRound },
];

const myQuizFilters = [
    { value: 'all', label: 'Tất cả' },
    { value: 'joined', label: 'Chưa làm' },
    { value: 'submitted', label: 'Đã nộp' },
];

const difficultyFilters = [
    { value: 'all', label: 'Tất cả' },
    { value: 'easy', label: 'Dễ' },
    { value: 'medium', label: 'Trung bình' },
    { value: 'hard', label: 'Khó' },
];

const practiceSortFilters = [
    { value: 'newest', label: 'Mới nhất' },
    { value: 'popular', label: 'Nhiều lượt làm' },
    { value: 'rating', label: 'Đánh giá cao' },
    { value: 'title', label: 'Tên A-Z' },
];

const difficultyLabel = {
    easy: 'Dễ',
    medium: 'Trung bình',
    hard: 'Khó',
};

const AVATAR_UPLOAD_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_AVATAR_UPLOAD_SIZE = 2 * 1024 * 1024;
const PASSWORD_STRENGTH_LABELS = ['Chưa nhập', 'Rất yếu', 'Yếu', 'Trung bình', 'Mạnh', 'Rất mạnh'];
const PASSWORD_STRENGTH_COLORS = ['#cbd5e1', '#ef4444', '#f97316', '#eab308', '#22c55e', '#15803d'];

function getPasswordStrength(password = '') {
    if (!password) {
        return {
            score: 0,
            label: PASSWORD_STRENGTH_LABELS[0],
            color: PASSWORD_STRENGTH_COLORS[0],
        };
    }

    let score = 0;
    if (password.length >= 6) score += 1;
    if (password.length >= 10) score += 1;
    if (/[A-Z]/.test(password)) score += 1;
    if (/[0-9]/.test(password)) score += 1;
    if (/[^A-Za-z0-9]/.test(password)) score += 1;
    score = Math.max(1, score);

    return {
        score,
        label: PASSWORD_STRENGTH_LABELS[score],
        color: PASSWORD_STRENGTH_COLORS[score],
    };
}

const studentProfileSchema = Joi.object({
    name: Joi.string().trim().min(2).max(100).required().messages({
        'string.empty': 'Vui lòng nhập họ và tên.',
        'string.min': 'Họ và tên phải có ít nhất 2 ký tự.',
        'string.max': 'Họ và tên không được vượt quá 100 ký tự.',
        'any.required': 'Vui lòng nhập họ và tên.',
    }),
    email: Joi.string().trim().email({ tlds: { allow: false } }).required().messages({
        'string.empty': 'Vui lòng nhập email.',
        'string.email': 'Email không hợp lệ.',
        'any.required': 'Vui lòng nhập email.',
    }),
    phone: Joi.string().trim().pattern(/^0(3|5|7|8|9)\d{8}$/).allow('').messages({
        'string.pattern.base': 'Số điện thoại không hợp lệ. Vui lòng nhập 10 chữ số bắt đầu bằng 03, 05, 07, 08 hoặc 09.',
    }),
    school: Joi.string().trim().max(150).allow('').messages({
        'string.max': 'Trường/Lớp không được vượt quá 150 ký tự.',
    }),
    major: Joi.string().trim().max(120).allow('').messages({
        'string.max': 'Chuyên ngành không được vượt quá 120 ký tự.',
    }),
    bio: Joi.string().trim().max(500).allow('').messages({
        'string.max': 'Giới thiệu không được vượt quá 500 ký tự.',
    }),
});

const studentPasswordSchema = Joi.object({
    currentPassword: Joi.string().required().messages({
        'string.empty': 'Vui lòng nhập mật khẩu hiện tại.',
        'any.required': 'Vui lòng nhập mật khẩu hiện tại.',
    }),
    newPassword: Joi.string().min(8).max(72).required().messages({
        'string.empty': 'Vui lòng nhập mật khẩu mới.',
        'string.min': 'Mật khẩu mới cần tối thiểu 8 ký tự.',
        'string.max': 'Mật khẩu mới không được vượt quá 72 ký tự.',
        'any.required': 'Vui lòng nhập mật khẩu mới.',
    }),
    confirmPassword: Joi.any().valid(Joi.ref('newPassword')).required().messages({
        'any.only': 'Mật khẩu xác nhận không khớp.',
        'any.required': 'Vui lòng xác nhận mật khẩu mới.',
    }),
});

function safeNumber(value, fallback = 0) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
}

function normalizeCode(value = '') {
    return String(value || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20);
}

function getInitials(name = 'HV') {
    const parts = String(name || 'HV').trim().split(/\s+/).filter(Boolean);
    return (parts.length ? parts.slice(-2).map((part) => part[0]).join('') : 'HV').toUpperCase();
}

function getGreetingParams() {
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 12) {
        return { text: 'Chào buổi sáng', emoji: '☀️', gradient: 'linear-gradient(135deg, #f59e0b, #ea580c)' };
    }
    if (hour >= 12 && hour < 18) {
        return { text: 'Chào buổi chiều', emoji: '🌤️', gradient: 'linear-gradient(135deg, #0ea5e9, #2563eb)' };
    }
    return { text: 'Chào buổi tối', emoji: '🌙', gradient: 'linear-gradient(135deg, #8b5cf6, #d946ef)' };
}

function EmptyState({ icon: Icon = Inbox, title, description, action }) {
    return (
        <div className="student-empty">
            <Icon size={28} />
            <strong>{title}</strong>
            <span>{description}</span>
            {action}
        </div>
    );
}

function DashboardShell({ user, activeTab, onTabChange, children }) {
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



function StartQuizConfirmModal({ quiz, onCancel, onConfirm }) {
    if (!quiz) return null;

    const isInProgress = quiz.participantStatus === 'in_progress';

    return (
        <div className="student-confirm-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onCancel()}>
            <section className="student-confirm-modal" role="dialog" aria-modal="true" aria-labelledby="start-quiz-title">
                <div className="student-confirm-icon">
                    <AlertTriangle size={24} />
                </div>
                <div>
                    <h2 id="start-quiz-title">{isInProgress ? 'Tiếp tục bài đang làm?' : 'Bạn chắc chắn muốn vào bài?'}</h2>
                    <p>Sau khi xác nhận, hệ thống sẽ đưa bạn thẳng vào màn hình làm bài.</p>
                </div>
                <div className="student-confirm-actions">
                    <button type="button" onClick={onCancel}>Chưa, ở lại</button>
                    <button type="button" className="is-primary" onClick={onConfirm}>
                        {isInProgress ? 'Tiếp tục' : 'Chắc chắn vào bài'}
                    </button>
                </div>
            </section>
        </div>
    );
}

function OverviewMetric({ icon: Icon, label, value, hint, tone = 'blue' }) {
    return (
        <div className={`student-overview-metric student-overview-metric--${tone}`}>
            <span className="student-overview-metric__icon">
                <Icon size={22} />
            </span>
            <div>
                <span>{label}</span>
                <strong>{value}</strong>
                <small>{hint}</small>
            </div>
        </div>
    );
}

function formatLocalYYYYMMDD(d) {
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
}

function ActivityStreak({ history }) {
    const activeDays = new Set();
    (history?.data || []).forEach((item) => {
        if (!item.date) return;
        const parts = item.date.split('/'); // DD/MM/YYYY
        if (parts.length === 3) {
            const key = `${parts[2]}-${parts[1]}-${parts[0]}`; // YYYY-MM-DD
            activeDays.add(key);
        }
    });

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayStr = formatLocalYYYYMMDD(today);

    // Find Monday of current week
    const currentDay = today.getDay(); // 0 is Sunday
    const diffToMonday = currentDay === 0 ? -6 : 1 - currentDay;
    const monday = new Date(today);
    monday.setDate(today.getDate() + diffToMonday);

    const currentWeek = Array.from({ length: 7 }, (_, i) => {
        const d = new Date(monday);
        d.setDate(monday.getDate() + i);
        return d;
    });

    const dayLabels = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

    // Calculate streak backwards
    let streakCount = 0;
    let checkDate = new Date(today);

    if (!activeDays.has(todayStr)) {
        checkDate.setDate(checkDate.getDate() - 1);
    }

    for (let i = 0; i < 365; i++) {
        const checkStr = formatLocalYYYYMMDD(checkDate);
        if (activeDays.has(checkStr)) {
            streakCount++;
            checkDate.setDate(checkDate.getDate() - 1);
        } else {
            break;
        }
    }

    const totalActiveThisWeek = currentWeek.filter((d) => activeDays.has(formatLocalYYYYMMDD(d))).length;

    return (
        <section className="student-streak">
            <div className="student-streak__info">
                <Flame size={20} className={streakCount > 0 ? 'student-streak__fire' : ''} />
                <div>
                    <strong>{streakCount > 0 ? `${streakCount} ngày liên tiếp` : 'Chưa có streak'}</strong>
                    <span>{totalActiveThisWeek}/7 ngày hoạt động trong tuần</span>
                </div>
            </div>
            <div className="student-streak__dots">
                {currentWeek.map((d, i) => {
                    const key = formatLocalYYYYMMDD(d);
                    const isActive = activeDays.has(key);
                    const isToday = key === todayStr;
                    return (
                        <div key={key} className={`student-streak__dot ${isActive ? 'is-active' : ''} ${isToday ? 'is-today' : ''}`}>
                            <div className="student-streak__icon-wrapper">
                                <Flame size={16} strokeWidth={isActive ? 2.5 : 2} />
                            </div>
                            <span>{dayLabels[i]}</span>
                        </div>
                    );
                })}
            </div>
        </section>
    );
}

function OverviewPanel({ user, joinCode, setJoinCode, onJoin, joining, myQuizzes, practiceQuizzes, history, onNavigate, onStartQuiz }) {
    const recentHistory = (history?.data || []).slice(0, 3);
    const practicePreview = practiceQuizzes.slice(0, 3);
    const totalAttempts = safeNumber(history?.stats?.totalAttempts);
    const greetingParams = getGreetingParams();

    return (
        <div className="student-view">
            <section className="student-overview-hero">
                <div className="student-overview-hero__intro">
                    <h1 className="student-dynamic-greeting">
                        <span style={{ background: greetingParams.gradient, WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', display: 'inline-block' }}>
                            <span style={{ fontWeight: 800 }}>{greetingParams.text}, </span>
                            <span style={{ fontWeight: 900 }}>{user?.name || 'Học viên'}</span>
                        </span>
                        {' '}
                        <span className="student-greeting-emoji">{greetingParams.emoji}</span>
                    </h1>
                    <p>Không gian theo dõi bài kiểm tra, ôn tập và theo dõi kết quả học tập của bạn.</p>
                </div>
                <form className="student-quick-join" onSubmit={onJoin}>
                    <div className="student-quick-join__header">
                        <KeyRound size={18} />
                        <span>Tham gia bằng mã</span>
                    </div>
                    <div className="student-quick-join__body">
                        <input
                            value={joinCode}
                            onChange={(event) => setJoinCode(normalizeCode(event.target.value))}
                            placeholder="VD: ABC123"
                            aria-label="Mã bài kiểm tra"
                        />
                        <button type="submit" disabled={joining || !joinCode.trim()}>
                            {joining ? <Loader2 className="student-spin" size={16} /> : <><KeyRound size={16} /> Tham gia</>}
                        </button>
                    </div>
                </form>
            </section>

            <section className="student-overview-metrics">
                <OverviewMetric icon={BookOpen} label="Bài của tôi" value={myQuizzes.length} hint="Bài đã tham gia" tone="blue" />
                <OverviewMetric icon={LibraryBig} label="Quiz ôn tập" value={practiceQuizzes.length} hint="Nguồn công khai" tone="green" />
                <OverviewMetric icon={Award} label="Lượt nộp" value={totalAttempts} hint="Đã ghi nhận" tone="violet" />
            </section>

            <ActivityStreak history={history} />

            <section className="student-overview-columns">
                <article className="student-panel student-overview-list-card">
                    <div className="student-panel__head">
                        <div>
                            <span className="student-kicker">Ôn tập miễn phí</span>
                            <h2>Quiz công khai</h2>
                        </div>
                        <button type="button" onClick={() => onNavigate('practice')}>Xem thêm</button>
                    </div>
                    {practicePreview.length ? (
                        <div className="student-mini-list student-mini-list--overview">
                            {practicePreview.map((quiz) => {
                                const difficulty = quiz.difficulty || 'medium';
                                return (
                                    <button type="button" onClick={() => onStartQuiz(quiz)} key={quiz.id}>
                                        <strong>{quiz.title}</strong>
                                        <span className="student-overview-practice-meta">
                                            <span className="student-overview-practice-category">{quiz.categoryName}</span>
                                            <span className="student-overview-practice-count">{quiz.questions} câu</span>
                                            <span className={`student-overview-practice-difficulty is-${difficulty}`}>
                                                {difficultyLabel[difficulty] || 'Trung bình'}
                                            </span>
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    ) : (
                        <p className="student-muted">Chưa có quiz ôn tập công khai. Khu vực này đã sẵn sàng khi có dữ liệu practice.</p>
                    )}
                </article>

                <article className="student-panel student-overview-list-card">
                    <div className="student-panel__head">
                        <div>
                            <span className="student-kicker">Lịch sử gần đây</span>
                            <h2>Kết quả đã nộp</h2>
                        </div>
                        <button type="button" onClick={() => onNavigate('history')}>Xem lịch sử</button>
                    </div>
                    {recentHistory.length ? (
                        <div className="student-mini-list student-mini-list--overview">
                            {recentHistory.map((item) => {
                                const canReview = item.canReviewAnswers !== false;
                                const score = safeNumber(item.score);
                                const isPassed = canReview && item.status === 'Đạt';
                                return (
                                    <Link to={`/quiz/${item.id}/result`} state={{ attemptId: item.attemptId }} key={`${item.attemptId}-${item.id}`}>
                                        <strong>{item.title}</strong>
                                        <span className="student-overview-result-meta">
                                            <span className="student-overview-result-date">{item.date}</span>
                                            {canReview ? (
                                                <>
                                                    <span className={`student-overview-result-score ${isPassed ? 'is-passed' : 'is-failed'}`}>{score}%</span>
                                                    <span className={`student-overview-result-status ${isPassed ? 'is-passed' : 'is-failed'}`}>{item.status}</span>
                                                </>
                                            ) : (
                                                <span className="student-overview-result-status is-pending">Chờ công bố</span>
                                            )}
                                        </span>
                                    </Link>
                                );
                            })}
                        </div>
                    ) : (
                        <p className="student-muted">Bạn chưa nộp bài nào. Kết quả sẽ xuất hiện sau khi hoàn thành bài kiểm tra.</p>
                    )}
                </article>
            </section>
        </div>
    );
}

function MyQuizRow({ quiz, navigate, onStartQuiz }) {
    const status = quiz.participantStatus || 'joined';
    const latestAttemptId = quiz.latestAttempt?.id;

    const goResult = () => {
        if (latestAttemptId) {
            navigate(`/quiz/${quiz.id}/result`, { state: { attemptId: latestAttemptId } });
            return;
        }
        navigate('/dashboard?tab=history');
    };

    return (
        <article className="student-quiz-card">
            <div className="quiz-card-content">
                <h3 className="quiz-card-title">{quiz.title}</h3>
                
                <p className="quiz-card-desc">
                    {quiz.description || 'Bài kiểm tra do giảng viên giao qua mã hoặc link tham gia.'}
                </p>
                
                <div className="quiz-card-meta">
                    <span className="meta-item meta-item--teacher">
                        <UserRound size={14} strokeWidth={2.5} /> {quiz.teacherName || 'Giảng viên'}
                    </span>
                    <span className="meta-item meta-item--questions">
                        <ListChecks size={14} strokeWidth={2.5} /> {safeNumber(quiz.questions)} câu
                    </span>
                    <span className="meta-item meta-item--time">
                        <Clock3 size={14} strokeWidth={2.5} /> {safeNumber(quiz.duration)} phút
                    </span>
                </div>
            </div>

            <div className="quiz-card-actions">
                {status === 'submitted' ? (
                    <button type="button" className="quiz-btn-secondary" onClick={goResult}>
                        Xem kết quả
                    </button>
                ) : (
                    <button type="button" className="quiz-btn-primary" onClick={() => onStartQuiz(quiz)}>
                        {status === 'in_progress' ? 'Tiếp tục' : 'Vào bài'}
                    </button>
                )}
            </div>
        </article>
    );
}

function MyQuizzesPanel({ quizzes, stats, loading, filter, setFilter, navigate, onStartQuiz }) {
    const visibleQuizzes = filter === 'all' ? quizzes : quizzes.filter((quiz) => quiz.participantStatus === filter);
    const bestScore = stats?.bestScore;
    const statItems = [
        { label: 'TỔNG BÀI', value: safeNumber(stats?.total), icon: BookOpen, tone: 'blue' },
        { label: 'CHƯA LÀM', value: safeNumber(stats?.joined), icon: Inbox, tone: 'slate' },
        { label: 'ĐÃ NỘP', value: safeNumber(stats?.submitted), icon: ShieldCheck, tone: 'green' },
        {
            label: 'ĐIỂM CAO NHẤT',
            value: bestScore === null || bestScore === undefined ? '-' : `${safeNumber(bestScore)}%`,
            icon: Award,
            tone: 'amber',
        },
    ];

    return (
        <div className="student-view">
            <header className="student-page-head">
                <div>
                    <h1>Bài kiểm tra của tôi</h1>
                    <p>Các bài bạn đã tham gia bằng mã hoặc link từ giảng viên.</p>
                </div>
            </header>
            <div className="student-stat-strip">
                {statItems.map((item) => {
                    const Icon = item.icon;
                    return (
                        <div className={`student-stat-card student-stat-card--${item.tone}`} key={item.label}>
                            <div className="student-stat-card__main">
                                <span>{item.label}</span>
                                <strong>{item.value}</strong>
                            </div>
                            <span className="student-stat-card__icon">
                                <Icon size={22} />
                            </span>
                        </div>
                    );
                })}
            </div>
            <div className="student-filter-tabs">
                {myQuizFilters.map((item) => (
                    <button key={item.value} type="button" className={filter === item.value ? 'is-active' : ''} onClick={() => setFilter(item.value)}>
                        {item.label}
                    </button>
                ))}
            </div>
            {loading ? (
                <EmptyState icon={Loader2} title="Đang tải bài kiểm tra" description="Hệ thống đang lấy danh sách bài đã tham gia." />
            ) : visibleQuizzes.length ? (
                <div className="student-quiz-list">
                    {visibleQuizzes.map((quiz) => <MyQuizRow key={quiz.id} quiz={quiz} navigate={navigate} onStartQuiz={onStartQuiz} />)}
                </div>
            ) : (
                <EmptyState title="Chưa có bài kiểm tra phù hợp" description="Nhập mã ở tab Tổng quan để tham gia bài kiểm tra do giảng viên cung cấp." />
            )}
        </div>
    );
}

function PracticePanel({ data, categories, filters, setFilters, loading, onStartQuiz, onOpenDetail, pagination }) {
    const categoryOptions = categories?.length ? categories : [{ id: 'all', label: 'Tất cả' }];
    const totalPractice = pagination?.total ?? data.length;

    return (
        <div className="student-view">
            <header className="student-page-head">
                <div>
                    <h1>Ôn tập miễn phí</h1>
                    <p>Quiz công khai để luyện tập tự do, không cần mã tham gia.</p>
                </div>
                <span className="student-practice-count">{safeNumber(totalPractice)} quiz công khai</span>
            </header>
            <div className="student-practice-toolbar">
                <label className="student-search">
                    <Search size={16} />
                    <input
                        value={filters.keyword}
                        onChange={(event) => setFilters((current) => ({ ...current, keyword: event.target.value }))}
                        placeholder="Tìm quiz ôn tập..."
                    />
                </label>
                <select value={filters.categoryId} onChange={(event) => setFilters((current) => ({ ...current, categoryId: event.target.value }))}>
                    {categoryOptions.map((category) => (
                        <option key={category.id} value={category.id}>{category.label}</option>
                    ))}
                </select>
                <select value={filters.difficulty} onChange={(event) => setFilters((current) => ({ ...current, difficulty: event.target.value }))}>
                    {difficultyFilters.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                </select>
                <select value={filters.sort} onChange={(event) => setFilters((current) => ({ ...current, sort: event.target.value }))}>
                    {practiceSortFilters.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                </select>
            </div>
            {loading ? (
                <EmptyState icon={Loader2} title="Đang tải thư viện ôn tập" description="Hệ thống đang tìm quiz practice công khai." />
            ) : data.length ? (
                <div className="student-practice-grid">
                    {data.map((quiz) => {
                        const questions = safeNumber(quiz.totalQuestions ?? quiz.questions);
                        const duration = safeNumber(quiz.durationMinutes ?? quiz.duration);
                        const attempts = safeNumber(quiz.attemptCount ?? quiz.participants);
                        const rating = safeNumber(quiz.rating);
                        const reviewCount = safeNumber(quiz.reviewCount);

                        return (
                            <article className="student-practice-card" key={quiz.id}>
                                <div className="student-practice-card__head">
                                    <span className="student-practice-chip">
                                        <Tag size={13} />
                                        {quiz.categoryName || 'Ôn tập'}
                                    </span>
                                    <span className={`student-practice-level student-practice-level--${quiz.difficulty || 'medium'}`}>
                                        {difficultyLabel[quiz.difficulty] || 'Trung bình'}
                                    </span>
                                </div>
                                <div className="student-practice-title-block">
                                    <h3>{quiz.title || 'Quiz ôn tập'}</h3>
                                    <p>{quiz.description || 'Quiz công khai để luyện tập nhanh trên trình duyệt.'}</p>
                                </div>
                                <div className="student-practice-stats">
                                    <div><strong>{questions}</strong><span>Câu hỏi</span></div>
                                    <div><strong>{duration}</strong><span>Phút</span></div>
                                    <div><strong>{attempts}</strong><span>Lượt làm</span></div>
                                </div>
                                <div className="student-practice-foot">
                                    <span><Users size={14} /> {quiz.teacherName || 'Cộng đồng'}</span>
                                    <span>
                                        <Star size={14} fill={reviewCount ? 'currentColor' : 'none'} />
                                        {reviewCount ? `${rating.toFixed(1)} (${reviewCount})` : 'Chưa có đánh giá'}
                                    </span>
                                </div>
                                <div className="student-practice-actions">
                                    <button type="button" className="student-practice-secondary" onClick={() => onOpenDetail(quiz)}>
                                        <Eye size={15} />
                                        Chi tiết
                                    </button>
                                    <button type="button" onClick={() => onStartQuiz(quiz)}>
                                        <Play size={15} />
                                        Làm quiz
                                    </button>
                                </div>
                            </article>
                        );
                    })}
                </div>
            ) : (
                <EmptyState
                    icon={LibraryBig}
                    title="Chưa có quiz ôn tập công khai"
                    description="Khi giảng viên công khai quiz dạng ôn tập, danh sách sẽ xuất hiện tại đây."
                />
            )}
        </div>
    );
}

function PracticeDetailModal({ quiz, loading, onClose, onStartQuiz }) {
    if (!quiz) return null;

    const questions = safeNumber(quiz.totalQuestions ?? quiz.questions);
    const duration = safeNumber(quiz.durationMinutes ?? quiz.duration);
    const attempts = safeNumber(quiz.attemptCount ?? quiz.participants);
    const averageScore = quiz.averageScore === null || quiz.averageScore === undefined ? null : safeNumber(quiz.averageScore);
    const feedback = quiz.communityFeedback;
    const reviewSummary = feedback?.summary || {};
    const reviewCount = safeNumber(reviewSummary.reviewCount ?? quiz.reviewCount);
    const rating = safeNumber(reviewSummary.averageRating ?? quiz.rating);

    return (
        <div className="student-confirm-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
            <section className="student-practice-modal" role="dialog" aria-modal="true" aria-labelledby="practice-detail-title">
                <button type="button" className="student-practice-modal__close" onClick={onClose} aria-label="Đóng">
                    <X size={18} />
                </button>
                <div className="student-practice-modal__head">
                    <span className="student-practice-chip">
                        <LibraryBig size={14} />
                        {quiz.categoryName || 'Ôn tập'}
                    </span>
                    <h2 id="practice-detail-title">{quiz.title || 'Quiz ôn tập'}</h2>
                    <p>{quiz.description || 'Quiz công khai để luyện tập tự do, không cần mã tham gia.'}</p>
                </div>
                <div className="student-practice-modal__stats">
                    <div><strong>{questions}</strong><span>Câu hỏi</span></div>
                    <div><strong>{duration}</strong><span>Phút</span></div>
                    <div><strong>{difficultyLabel[quiz.difficulty] || 'Trung bình'}</strong><span>Độ khó</span></div>
                    <div><strong>{attempts}</strong><span>Lượt làm</span></div>
                    <div><strong>{averageScore === null ? '-' : `${averageScore}%`}</strong><span>Điểm TB</span></div>
                    <div><strong>{quiz.teacherName || 'Cộng đồng'}</strong><span>Nguồn</span></div>
                </div>
                <section className="student-practice-review-block">
                    <div className="student-practice-review-head">
                        <div>
                            <Star size={18} fill={reviewCount ? 'currentColor' : 'none'} />
                            <strong>{reviewCount ? rating.toFixed(1) : '-'}</strong>
                            <span>{reviewCount} đánh giá đã xác thực</span>
                        </div>
                        <span>{feedback?.versionLabel || quiz.versionLabel || 'v1'}</span>
                    </div>
                    {feedback?.reviews?.length ? (
                        <div className="student-practice-review-list">
                            {feedback.reviews.map((review) => (
                                <div key={review.id}>
                                    <strong>{review.studentName}</strong>
                                    <span><Star size={12} fill="currentColor" /> {review.rating}/5</span>
                                    <p>{review.comment || 'Học viên chỉ để lại đánh giá sao.'}</p>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <p className="student-practice-review-empty">Chưa có nhận xét cho phiên bản này.</p>
                    )}
                </section>
                {loading && (
                    <div className="student-practice-modal__loading">
                        <Loader2 className="student-spin" size={16} />
                        Đang cập nhật thông tin
                    </div>
                )}
                <div className="student-confirm-actions">
                    <button type="button" onClick={onClose}>Đóng</button>
                    <button type="button" className="is-primary" onClick={() => onStartQuiz(quiz)}>
                        <Play size={15} />
                        Làm quiz
                    </button>
                </div>
            </section>
        </div>
    );
}

function HistoryPanel({ history, navigate }) {
    const historyItems = history?.data || [];
    const totalAttempts = safeNumber(history?.stats?.totalAttempts);
    const passedAttempts = safeNumber(history?.stats?.passedAttempts);
    const averageScore = safeNumber(history?.stats?.averageScore);
    const bestScore = safeNumber(history?.stats?.bestScore);
    const pendingFeedbackAttempts = safeNumber(history?.stats?.pendingFeedbackAttempts);
    const releasedAttempts = Math.max(totalAttempts - pendingFeedbackAttempts, 0);
    const hasReleasedAttempts = releasedAttempts > 0;
    const passRate = releasedAttempts > 0 ? Math.round((passedAttempts / releasedAttempts) * 100) : 0;

    return (
        <div className="student-view">
            <header className="student-page-head">
                <div>
                    <h1>Lịch sử làm bài</h1>
                    <p>Kết quả các attempt đã nộp và đường dẫn review.</p>
                </div>
            </header>
            <div className="student-stat-strip">
                <div><span>Lượt làm</span><strong>{totalAttempts}</strong></div>
                <div><span>Tỷ lệ đạt</span><strong>{hasReleasedAttempts ? `${passRate}%` : '-'}</strong></div>
                <div><span>Điểm TB</span><strong>{hasReleasedAttempts ? `${averageScore}%` : '-'}</strong></div>
                <div><span>Cao nhất</span><strong>{hasReleasedAttempts ? `${bestScore}%` : '-'}</strong></div>
            </div>
            {historyItems.length ? (
                <div className="student-history-card">
                    <div className="student-history-head">
                        <span>Bài thi</span><span>Ngày</span><span>Điểm</span><span>Đúng</span><span>Thời gian</span><span>Trạng thái</span><span>Review</span>
                    </div>
                    {historyItems.map((item) => {
                        const canReview = item.canReviewAnswers !== false;
                        const passed = canReview && item.status === 'Đạt';
                        return (
                            <div className="student-history-row" key={`${item.attemptId}-${item.id}`}>
                                <div><strong>{item.title}</strong><small>ID #{item.id}</small></div>
                                <span>{item.date || 'Chưa có dữ liệu'}</span>
                                <span className={canReview ? (passed ? 'is-pass' : 'is-fail') : 'is-pending'}>{canReview ? `${safeNumber(item.score)}%` : '-'}</span>
                                <span>{canReview ? `${safeNumber(item.correct)}/${safeNumber(item.total)}` : '-'}</span>
                                <span>{item.duration || '00:00'}</span>
                                <span className={`student-status ${canReview ? (passed ? 'student-status--submitted' : 'student-status--failed') : 'student-status--pending'}`}>{item.status}</span>
                                <button
                                    type="button"
                                    className="student-history-eye-button"
                                    title={canReview ? 'Xem lại đáp án' : 'Xem trạng thái'}
                                    aria-label={canReview ? 'Xem lại đáp án' : 'Xem trạng thái'}
                                    onClick={() => navigate(`/quiz/${item.id}/${canReview ? 'review' : 'result'}`, { state: { attemptId: item.attemptId } })}
                                >
                                    <Eye size={17} />
                                </button>
                            </div>
                        );
                    })}
                </div>
            ) : (
                <EmptyState icon={History} title="Chưa có lịch sử làm bài" description="Sau khi nộp bài, điểm số và nút review sẽ hiển thị tại đây." />
            )}
        </div>
    );
}

function ProfilePanel({ user, profile, onProfileUpdated }) {
    const profileSource = profile || {};
    const [profileForm, setProfileForm] = useState({
        name: profileSource.name || user?.name || '',
        email: profileSource.email || user?.email || '',
        phone: profileSource.phone || '',
        school: profileSource.school || '',
        major: profileSource.major || '',
        bio: profileSource.bio || '',
    });
    const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
    const [avatarPreview, setAvatarPreview] = useState(null);
    const [avatarDragging, setAvatarDragging] = useState(false);
    const [uploadingAvatar, setUploadingAvatar] = useState(false);
    const [uploadProgress, setUploadProgress] = useState(0);
    const [savingProfile, setSavingProfile] = useState(false);

    useEffect(() => {
        setProfileForm({
            name: profileSource.name || user?.name || '',
            email: profileSource.email || user?.email || '',
            phone: profileSource.phone || '',
            school: profileSource.school || '',
            major: profileSource.major || '',
            bio: profileSource.bio || '',
        });
    }, [profileSource.bio, profileSource.email, profileSource.major, profileSource.name, profileSource.phone, profileSource.school, user?.email, user?.name]);

    useEffect(() => () => {
        if (avatarPreview) URL.revokeObjectURL(avatarPreview);
    }, [avatarPreview]);

    const passwordStrength = useMemo(() => getPasswordStrength(passwordForm.newPassword), [passwordForm.newPassword]);

    const handleProfileChange = (event) => {
        const { name, value } = event.target;
        setProfileForm((current) => ({ ...current, [name]: value }));
    };

    const handlePasswordChange = (event) => {
        const { name, value } = event.target;
        setPasswordForm((current) => ({ ...current, [name]: value }));
    };

    const handleAvatarFile = async (file) => {
        if (!file) return;
        if (!AVATAR_UPLOAD_TYPES.includes(file.type)) {
            toast.error('Chỉ hỗ trợ JPG, PNG hoặc WebP.');
            return;
        }
        if (file.size > MAX_AVATAR_UPLOAD_SIZE) {
            toast.error('Dung lượng ảnh tối đa là 2MB.');
            return;
        }

        if (avatarPreview) URL.revokeObjectURL(avatarPreview);
        const previewUrl = URL.createObjectURL(file);
        setAvatarPreview(previewUrl);
        setUploadProgress(0);
        setUploadingAvatar(true);

        try {
            const result = await uploadDashboardAvatar(file, setUploadProgress);
            toast.success(result.message || 'Cập nhật ảnh đại diện thành công.');
            onProfileUpdated?.(result.profile);
            URL.revokeObjectURL(previewUrl);
            setAvatarPreview(null);
        } catch (error) {
            toast.error(error.message);
        } finally {
            setUploadingAvatar(false);
            setUploadProgress(0);
        }
    };

    const handleAvatarSelect = (event) => {
        handleAvatarFile(event.target.files?.[0]);
        event.target.value = '';
    };

    const handleAvatarDragEnter = (event) => {
        event.preventDefault();
        event.stopPropagation();
        setAvatarDragging(true);
    };

    const handleAvatarDragLeave = (event) => {
        event.preventDefault();
        event.stopPropagation();
        if (!event.relatedTarget || !event.currentTarget.contains(event.relatedTarget)) {
            setAvatarDragging(false);
        }
    };

    const handleAvatarDrop = (event) => {
        event.preventDefault();
        event.stopPropagation();
        setAvatarDragging(false);
        handleAvatarFile(event.dataTransfer.files?.[0]);
    };

    const handleProfileSubmit = async (event) => {
        event.preventDefault();
        const { error, value } = studentProfileSchema.validate(profileForm, {
            abortEarly: true,
            stripUnknown: true,
        });
        if (error) {
            toast.error(error.details[0].message);
            return;
        }

        setSavingProfile(true);
        try {
            const result = await updateDashboardProfile(value);
            toast.success(result.message || 'Cập nhật hồ sơ thành công.');
            onProfileUpdated?.(result.profile);
        } catch (error) {
            toast.error(error.message);
        } finally {
            setSavingProfile(false);
        }
    };

    const handlePasswordSubmit = async (event) => {
        event.preventDefault();
        const { error, value } = studentPasswordSchema.validate(passwordForm, {
            abortEarly: true,
            stripUnknown: true,
        });
        if (error) {
            toast.error(error.details[0].message);
            return;
        }

        try {
            const result = await updateDashboardPassword({
                currentPassword: value.currentPassword,
                newPassword: value.newPassword,
            });
            toast.success(result.message || 'Đổi mật khẩu thành công.');
            setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
            onProfileUpdated?.(result.profile);
        } catch (error) {
            toast.error(error.message);
        }
    };

    const avatar = avatarPreview || profileSource.avatarUrl || profileSource.avatar || user?.avatarUrl || user?.avatar;
    const avatarSrc = avatar?.startsWith('/uploads') ? toBackendUrl(avatar) : avatar;

    return (
        <div className="student-view">
            <header className="student-page-head">
                <div>
                    <h1>Hồ sơ học viên</h1>
                    <p>Quản lý thông tin cá nhân, avatar và mật khẩu.</p>
                </div>
            </header>
            <div className="student-profile-grid">
                <aside className="student-profile-card">
                    <div
                        className={`student-avatar-uploader ${avatarDragging ? 'is-dragging' : ''}`}
                        onDragEnter={handleAvatarDragEnter}
                        onDragOver={handleAvatarDragEnter}
                        onDragLeave={handleAvatarDragLeave}
                        onDrop={handleAvatarDrop}
                    >
                        <div className="student-profile-avatar">
                            {avatarSrc ? <img src={avatarSrc} alt="Ảnh đại diện" /> : getInitials(profileForm.name)}
                        </div>
                        <strong>{profileForm.name || 'Học viên'}</strong>
                        <span>{profileForm.email || 'Chưa có email'}</span>
                        <small>Tham gia: {profileSource.joinDate || 'Chưa có dữ liệu'}</small>
                        <p>Kéo thả avatar vào đây hoặc chọn ảnh</p>
                        <em>JPG, PNG, WebP tối đa 2MB</em>
                        <label>
                            {uploadingAvatar ? 'Đang upload...' : 'Chọn ảnh'}
                            <input type="file" accept="image/png,image/jpeg,image/webp" disabled={uploadingAvatar} onChange={handleAvatarSelect} />
                        </label>
                        {uploadingAvatar && (
                            <div className="student-upload-progress">
                                <div className="student-upload-progress__head">
                                    <span>Đang upload</span>
                                    <strong>{uploadProgress}%</strong>
                                </div>
                                <div className="student-upload-progress__track">
                                    <span style={{ width: `${uploadProgress}%` }} />
                                </div>
                            </div>
                        )}
                    </div>
                </aside>
                <div className="student-profile-forms">
                    <form className="student-form-card" onSubmit={handleProfileSubmit}>
                        <div className="student-form-head">
                            <span className="student-kicker">Thông tin cá nhân</span>
                            <h2>Thông tin cơ bản</h2>
                        </div>
                        <div className="student-form-grid">
                            <label>Họ tên<input name="name" value={profileForm.name} onChange={handleProfileChange} /></label>
                            <label>Email<input name="email" type="email" value={profileForm.email} onChange={handleProfileChange} /></label>
                            <label>Số điện thoại<input name="phone" value={profileForm.phone} onChange={handleProfileChange} placeholder="090..." /></label>
                            <label>Trường/Lớp<input name="school" value={profileForm.school} onChange={handleProfileChange} /></label>
                            <label>Chuyên ngành<input name="major" value={profileForm.major} onChange={handleProfileChange} /></label>
                            <label className="student-form-field--full">
                                Giới thiệu
                                <textarea name="bio" value={profileForm.bio} onChange={handleProfileChange} rows={3} />
                            </label>
                        </div>
                        <button type="submit" disabled={savingProfile}>{savingProfile ? 'Đang lưu...' : 'Cập nhật hồ sơ'}</button>
                    </form>
                    {profileSource.provider === 'google' ? (
                        <div className="student-form-card">
                            <div className="student-form-head">
                                <span className="student-kicker">Bảo mật</span>
                                <h2>Thiết lập mật khẩu</h2>
                            </div>
                            <div className="student-inline-note">
                                <ShieldCheck size={16} />
                                <span>
                                    Tài khoản Google chỉ có thể thiết lập mật khẩu qua liên kết một lần gửi đến email.
                                    {' '}
                                    <Link to="/forgot-password">Gửi liên kết thiết lập mật khẩu</Link>
                                </span>
                            </div>
                        </div>
                    ) : (
                        <form className="student-form-card" onSubmit={handlePasswordSubmit}>
                            <div className="student-form-head">
                                <span className="student-kicker">Bảo mật</span>
                                <h2>Đổi mật khẩu</h2>
                            </div>
                            <div className="student-form-grid">
                                <label className="student-form-field--full">
                                    Mật khẩu hiện tại
                                    <input
                                        name="currentPassword"
                                        type="password"
                                        value={passwordForm.currentPassword}
                                        onChange={handlePasswordChange}
                                        placeholder="Nhập để xác thực đổi mật khẩu..."
                                    />
                                </label>
                                <label>
                                    Mật khẩu mới
                                    <input
                                        name="newPassword"
                                        type="password"
                                        value={passwordForm.newPassword}
                                        onChange={handlePasswordChange}
                                        placeholder="Nhập mật khẩu mới..."
                                    />
                                </label>
                                <label>
                                    Xác nhận mật khẩu
                                    <input
                                        name="confirmPassword"
                                        type="password"
                                        value={passwordForm.confirmPassword}
                                        onChange={handlePasswordChange}
                                        placeholder="Nhập lại mật khẩu mới..."
                                    />
                                </label>
                            </div>
                            {passwordForm.newPassword && (
                                <div className={`student-password-strength student-password-strength--${passwordStrength.score}`}>
                                    <div className="student-password-strength__head">
                                        <strong style={{ color: passwordStrength.color }}>{passwordStrength.label}</strong>
                                    </div>
                                    <div className="student-password-strength__bars">
                                        {[1, 2, 3, 4, 5].map((level) => (
                                            <span
                                                key={level}
                                                style={{ background: level <= passwordStrength.score ? passwordStrength.color : '#e2e8f0' }}
                                            />
                                        ))}
                                    </div>
                                </div>
                            )}
                            <button type="submit">Đổi mật khẩu</button>
                        </form>
                    )}
                </div>
            </div>
        </div>
    );
}

export default function DashboardPage() {
    const { user, updateUser } = useAuth();
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const activeTab = searchParams.get('tab') || 'overview';
    const [summary, setSummary] = useState(null);
    const [history, setHistory] = useState(null);
    const [myQuizResponse, setMyQuizResponse] = useState({ data: [], stats: {} });
    const [practiceResponse, setPracticeResponse] = useState({ data: [], categories: [], pagination: null });
    const [loadingMyQuizzes, setLoadingMyQuizzes] = useState(true);
    const [loadingPractice, setLoadingPractice] = useState(true);
    const [joinCode, setJoinCode] = useState('');
    const [joining, setJoining] = useState(false);
    const [myQuizFilter, setMyQuizFilter] = useState('all');
    const [practiceFilters, setPracticeFilters] = useState({ keyword: '', categoryId: 'all', difficulty: 'all', sort: 'newest' });
    const [practiceDetail, setPracticeDetail] = useState(null);
    const [loadingPracticeDetail, setLoadingPracticeDetail] = useState(false);
    const [pendingStartQuiz, setPendingStartQuiz] = useState(null);

    const displayUser = summary?.profile || user || {};

    const setActiveTab = useCallback((tab) => {
        const next = new URLSearchParams(searchParams);
        if (tab === 'overview') next.delete('tab');
        else next.set('tab', tab);
        setSearchParams(next);
    }, [searchParams, setSearchParams]);

    const loadMyQuizzes = useCallback(() => {
        setLoadingMyQuizzes(true);
        return getMyQuizzes()
            .then((res) => setMyQuizResponse({ data: res.data || [], stats: res.stats || {} }))
            .catch((error) => {
                setMyQuizResponse({ data: [], stats: {} });
                console.error('Không thể tải bài kiểm tra của tôi:', error);
            })
            .finally(() => setLoadingMyQuizzes(false));
    }, []);

    const loadPracticeQuizzes = useCallback(() => {
        setLoadingPractice(true);
        return getPracticeQuizzes(practiceFilters)
            .then((res) => setPracticeResponse({
                data: res.data || res.quizzes || [],
                categories: res.categories || [],
                pagination: res.pagination || null,
            }))
            .catch((error) => {
                setPracticeResponse({ data: [], categories: [{ id: 'all', label: 'Tất cả', color: '#2563eb' }], pagination: null });
                console.error('Không thể tải thư viện ôn tập:', error);
            })
            .finally(() => setLoadingPractice(false));
    }, [practiceFilters]);

    useEffect(() => {
        let ignore = false;
        Promise.all([getDashboardSummary(), getDashboardHistory()])
            .then(([summaryData, historyData]) => {
                if (ignore) return;
                setSummary(summaryData);
                setHistory(historyData);
            })
            .catch((error) => console.error('Không thể tải tổng quan học viên:', error));
        loadMyQuizzes();
        return () => {
            ignore = true;
        };
    }, [loadMyQuizzes, user?.id]);

    useEffect(() => {
        loadPracticeQuizzes();
    }, [loadPracticeQuizzes]);

    const handleJoinSubmit = async (event) => {
        event.preventDefault();
        const code = normalizeCode(joinCode);
        if (!code) {
            toast.error('Vui lòng nhập mã bài kiểm tra.');
            return;
        }

        setJoining(true);
        try {
            const result = await joinQuizByCode(code);
            toast.success(result.message || 'Đã tham gia bài kiểm tra.');
            setJoinCode('');
            await loadMyQuizzes();
            setActiveTab('quizzes');
        } catch (error) {
            toast.error(error.message || 'Không thể tham gia bài kiểm tra.');
        } finally {
            setJoining(false);
        }
    };

    const handleProfileUpdated = useCallback((profile) => {
        setSummary((current) => ({ ...(current || {}), profile }));
        updateUser?.({
            id: profile.id,
            name: profile.name,
            email: profile.email,
            role: profile.role,
            avatar: profile.avatarUrl || profile.avatar,
            avatarUrl: profile.avatarUrl,
        });
    }, [updateUser]);

    const requestStartQuiz = useCallback((quiz) => {
        setPendingStartQuiz(quiz);
    }, []);

    const openPracticeDetail = useCallback(async (quiz) => {
        if (!quiz?.id) return;
        setPracticeDetail(quiz);
        setLoadingPracticeDetail(true);
        try {
            const res = await getPracticeQuizDetail(quiz.id);
            setPracticeDetail(res.data || quiz);
        } catch (error) {
            toast.error(error.message || 'Không thể tải chi tiết quiz ôn tập.');
        } finally {
            setLoadingPracticeDetail(false);
        }
    }, []);

    const closePracticeDetail = useCallback(() => {
        setPracticeDetail(null);
    }, []);

    const startPracticeFromDetail = useCallback((quiz) => {
        setPracticeDetail(null);
        requestStartQuiz(quiz);
    }, [requestStartQuiz]);

    const cancelStartQuiz = useCallback(() => {
        setPendingStartQuiz(null);
    }, []);

    const confirmStartQuiz = useCallback(() => {
        if (!pendingStartQuiz?.id) return;
        const quizId = pendingStartQuiz.id;
        setPendingStartQuiz(null);
        navigate(`/quiz/${quizId}/play`);
    }, [navigate, pendingStartQuiz]);

    const activeView = useMemo(() => {
        const myQuizzes = myQuizResponse.data || [];
        const practiceQuizzes = practiceResponse.data || [];

        switch (activeTab) {
            case 'quizzes':
                return (
                    <MyQuizzesPanel
                        quizzes={myQuizzes}
                        stats={myQuizResponse.stats}
                        loading={loadingMyQuizzes}
                        filter={myQuizFilter}
                        setFilter={setMyQuizFilter}
                        navigate={navigate}
                        onStartQuiz={requestStartQuiz}
                    />
                );
            case 'practice':
                return (
                    <PracticePanel
                        data={practiceQuizzes}
                        categories={practiceResponse.categories}
                        filters={practiceFilters}
                        setFilters={setPracticeFilters}
                        loading={loadingPractice}
                        onStartQuiz={requestStartQuiz}
                        onOpenDetail={openPracticeDetail}
                        pagination={practiceResponse.pagination}
                    />
                );
            case 'history':
                return <HistoryPanel history={history} navigate={navigate} />;
            case 'profile':
                return <ProfilePanel user={user} profile={summary?.profile} onProfileUpdated={handleProfileUpdated} />;
            default:
                return (
                    <OverviewPanel
                        user={displayUser}
                        joinCode={joinCode}
                        setJoinCode={setJoinCode}
                        onJoin={handleJoinSubmit}
                        joining={joining}
                        myQuizzes={myQuizzes}
                        practiceQuizzes={practiceQuizzes}
                        history={history}
                        onNavigate={setActiveTab}
                        onStartQuiz={requestStartQuiz}
                    />
                );
        }
    }, [
        activeTab,
        displayUser,
        handleProfileUpdated,
        history,
        joinCode,
        joining,
        loadingMyQuizzes,
        loadingPractice,
        myQuizFilter,
        myQuizResponse,
        navigate,
        practiceFilters,
        practiceDetail,
        practiceResponse,
        requestStartQuiz,
        openPracticeDetail,
        setActiveTab,
        summary?.profile,
        user,
    ]);

    return (
        <DashboardShell user={displayUser} activeTab={activeTab} onTabChange={setActiveTab}>
            {activeView}
            <StartQuizConfirmModal
                quiz={pendingStartQuiz}
                onCancel={cancelStartQuiz}
                onConfirm={confirmStartQuiz}
            />
            <PracticeDetailModal
                quiz={practiceDetail}
                loading={loadingPracticeDetail}
                onClose={closePracticeDetail}
                onStartQuiz={startPracticeFromDetail}
            />
        </DashboardShell>
    );
}
