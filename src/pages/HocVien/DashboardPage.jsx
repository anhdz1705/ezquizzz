import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useAuth } from '../../contexts/AuthContext';
import { toBackendUrl } from '../../services/apiConfig';
import {
    getDashboardHistory,
    getDashboardQuizzes,
    getDashboardSummary,
    updateDashboardProfile,
    uploadDashboardAvatar,
    updateDashboardPassword,
} from '../../services/studentDashboardService';
import Joi from 'joi';
import './DashboardPage.css';

const tabs = [
    { id: 'overview', label: 'Tổng quan', hint: 'Tiến độ học tập' },
    { id: 'quizzes', label: 'Bài thi', hint: 'Thư viện luyện tập' },
    { id: 'history', label: 'Lịch sử làm bài', hint: 'Kết quả đã hoàn thành' },
    { id: 'profile', label: 'Hồ sơ', hint: 'Tài khoản cá nhân' },
];

const difficultyFilters = [
    { value: 'all', label: 'Tất cả' },
    { value: 'easy', label: 'Dễ' },
    { value: 'medium', label: 'Trung bình' },
    { value: 'hard', label: 'Khó' },
];

const statusFilters = [
    { value: 'all', label: 'Tất cả' },
    { value: 'todo', label: 'Cần làm' },
    { value: 'in_progress', label: 'Đang làm dở' },
    { value: 'completed', label: 'Đã hoàn thành' },
    { value: 'new', label: 'Mới' },
];

const sortOptions = [
    { value: 'recommended', label: 'Gợi ý' },
    { value: 'duration', label: 'Thời gian ngắn' },
    { value: 'rating', label: 'Đánh giá cao' },
];

const pageSizeOptions = [4, 6, 8];

const difficultyMap = {
    easy: 'easy',
    medium: 'medium',
    hard: 'hard',
    'Dễ': 'easy',
    'Trung bình': 'medium',
    'Khó': 'hard',
};

const difficultyLabel = {
    easy: 'Dễ',
    medium: 'Trung bình',
    hard: 'Khó',
};

function useDebouncedValue(value, delay = 450) {
    const [debouncedValue, setDebouncedValue] = useState(value);

    useEffect(() => {
        const timer = setTimeout(() => setDebouncedValue(value), delay);
        return () => clearTimeout(timer);
    }, [delay, value]);

    return debouncedValue;
}

function Icon({ name }) {
    const paths = {
        search: 'm21 21-4.35-4.35m1.35-5.65a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z',
        arrow: 'M5 12h14m-6-6 6 6-6 6',
        play: 'M8 5v14l11-7-11-7Z',
        list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
        score: 'M4 19V5m0 14h16M8 15l3-3 3 2 5-7',
        streak: 'M12 2s5 5.2 5 10a5 5 0 0 1-10 0c0-2 1-3.5 3-6 0 2 2 3 2 3s1-2 0-7Z',
        rank: 'M12 3 15 9l6 .8-4.5 4.2 1.2 6-5.7-3.1L6.3 20l1.2-6L3 9.8 9 9l3-6Z',
        time: 'M12 6v6l4 2m6-2a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z',
    };

    return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d={paths[name]} />
        </svg>
    );
}

function getInitials(name = 'Học viên') {
    return name.trim().split(/\s+/).slice(-2).map((part) => part[0]).join('').toUpperCase();
}

function getPageNumbers(currentPage, totalPages) {
    if (totalPages <= 1) return [1];
    const pages = [1];
    if (currentPage > 3) pages.push('start-ellipsis');
    for (let page = currentPage - 1; page <= currentPage + 1; page += 1) {
        if (page > 1 && page < totalPages) pages.push(page);
    }
    if (currentPage < totalPages - 2) pages.push('end-ellipsis');
    pages.push(totalPages);
    return pages;
}

function DashboardShell({ user, activeTab, onTabChange, children }) {
    return (
        <main className="student-dashboard">
            <div className="student-shell">
                <aside className="student-sidebar">
                    <div className="student-sidebar__profile">
                        <div className="student-sidebar__avatar">
                            {(() => {
                                const raw = user?.avatarUrl || user?.avatar;
                                const src = raw?.startsWith('/uploads') ? toBackendUrl(raw) : raw;
                                return src ? <img src={src} alt="Ảnh đại diện" /> : getInitials(user?.name || 'NaN');
                            })()}
                        </div>
                        <strong>{user?.name || 'NaN'}</strong>
                        <span>{user?.email || 'NaN'}</span>
                    </div>
                    <nav className="student-sidebar__nav" aria-label="Chức năng Dashboard học viên">
                        {tabs.map((tab) => (
                            <button
                                key={tab.id}
                                type="button"
                                className={activeTab === tab.id ? 'is-active' : ''}
                                onClick={() => onTabChange(tab.id)}
                            >
                                <strong>{tab.label}</strong>
                                <span>{tab.hint}</span>
                            </button>
                        ))}
                    </nav>
                </aside>
                <section className="student-content">
                    {children}
                </section>
            </div>
        </main>
    );
}

function StatCard({ icon, label, value, detail, tone }) {
    return (
        <div className={`student-stat student-stat--${tone}`}>
            <div className="student-stat__icon"><Icon name={icon} /></div>
            <div>
                <span>{label}</span>
                <strong>{value}</strong>
                <small>{detail}</small>
            </div>
        </div>
    );
}

function QuickLaneCard({ title, label, items = [], status, emptyText, onViewMore }) {
    const laneItems = Array.isArray(items) ? items : items?.items || [];
    const total = Array.isArray(items) ? laneItems.length : Number(items?.total ?? laneItems.length);

    return (
        <article className={`student-lane-card student-lane-card--${status}`}>
            <div className="student-lane-card__head">
                <div>
                    <span>{label}</span>
                    <h3>{title}</h3>
                </div>
                <strong>{total}</strong>
            </div>
            <div className="student-lane-card__list">
                {laneItems.length > 0 ? laneItems.map((quiz) => (
                    <Link to={`/quiz/${quiz.id}`} className="student-lane-item" key={`${status}-${quiz.id}`}>
                        <div>
                            <strong>{quiz.title}</strong>
                            <span>{quiz.statusDescription || quiz.categoryName || 'Sẵn sàng luyện tập'} · {quiz.questions} câu · {quiz.duration} phút</span>
                        </div>
                        <i>{Number(quiz.progress || 0)}%</i>
                    </Link>
                )) : (
                    <button type="button" className="student-lane-empty" onClick={onViewMore}>
                        <strong>{emptyText}</strong>
                        <span>Xem thư viện bài thi</span>
                    </button>
                )}
            </div>
        </article>
    );
}

function OverviewPanel({ user, onGoToQuizzes, summary }) {
    const recommendedQuiz = summary?.smartRecommendedQuiz || summary?.recommendedQuiz;
    const chartData = summary?.learningTrend || [];
    const recentActivities = summary?.recentActivities || [];
    const stats = summary?.studentStats || summary?.stats || [
        { icon: 'list', label: 'Bài thi khả dụng', value: 'NaN', detail: 'NaN', tone: 'blue' },
        { icon: 'score', label: 'Điểm trung bình', value: 'NaN', detail: 'NaN', tone: 'green' },
        { icon: 'streak', label: 'Bài đã đạt', value: 'NaN', detail: 'NaN', tone: 'orange' },
        { icon: 'rank', label: 'Mức sẵn sàng', value: 'NaN', detail: 'NaN', tone: 'violet' },
    ];
    const quickLanes = summary?.quickLanes || { todo: [], inProgress: [], completed: [] };
    const recommendedProgress = Number(recommendedQuiz?.progress || 0);
    const recommendedStatus = recommendedQuiz?.statusDescription || (recommendedQuiz ? `Đạt từ ${recommendedQuiz.passRate || 0}%` : 'Thư viện đã sẵn sàng để bạn bắt đầu.');

    return (
        <div className="dashboard-view">
            <section className="student-hero">
                <div className="student-hero__content">
                    <span>Dashboard học viên</span>
                    <h1>Xin chào, {user?.name || 'Học viên'}</h1>
                    <p>Theo dõi tiến độ, chọn bài thi phù hợp và tiếp tục luyện tập với lộ trình rõ ràng hơn.</p>
                    <div className="student-hero__actions">
                        {recommendedQuiz ? (
                            <Link to={`/quiz/${recommendedQuiz.id}`} className="student-primary-action">
                                <Icon name="play" />
                                {recommendedQuiz.actionLabel || 'Bắt đầu bài gợi ý'}
                            </Link>
                        ) : (
                            <button type="button" className="student-primary-action" onClick={onGoToQuizzes}>
                                <Icon name="play" />
                                Khám phá bài thi
                            </button>
                        )}
                        <button type="button" className="student-secondary-action" onClick={onGoToQuizzes}>Xem thư viện bài thi</button>
                    </div>
                </div>

                <div className="student-focus-panel">
                    <div className="student-focus-panel__header">
                        <div>
                            <span>Bài nên làm tiếp</span>
                            <strong>{recommendedQuiz?.statusLabel || 'Gợi ý'}</strong>
                        </div>
                        <em>{recommendedProgress}%</em>
                    </div>
                    <div className="student-focus-panel__body">
                        <h2>{recommendedQuiz?.title || 'Chọn bài luyện tập đầu tiên'}</h2>
                        <p>{recommendedStatus}</p>
                        <div className="student-focus-panel__facts">
                            <span>{recommendedQuiz?.questions ?? 0} câu</span>
                            <span>{recommendedQuiz?.duration ?? 0} phút</span>
                            <span>{recommendedQuiz?.passRate ?? 0}% đạt</span>
                        </div>
                    </div>
                    <div className="student-focus-panel__meter"><span style={{ width: `${recommendedProgress}%` }} /></div>
                    <div className="student-focus-panel__footer">
                        <span>{recommendedQuiz?.participants?.toLocaleString('vi-VN') || 0} lượt làm</span>
                        {recommendedQuiz ? <Link to={`/quiz/${recommendedQuiz.id}`}>Vào bài</Link> : <button type="button" onClick={onGoToQuizzes}>Xem bài</button>}
                    </div>
                </div>
            </section>

            <section className="student-stats" aria-label="Thống kê học tập">
                {stats.map((stat) => <StatCard key={stat.label} {...stat} />)}
            </section>

            <section className="student-quick-lanes" aria-label="Trạng thái bài thi">
                <QuickLaneCard title="Bài cần làm" label="Ưu tiên" items={quickLanes.todo} status="todo" emptyText="Chưa có bài ưu tiên" onViewMore={onGoToQuizzes} />
                <QuickLaneCard title="Đang làm dở" label="Tiếp tục" items={quickLanes.inProgress} status="in-progress" emptyText="Không có bài dang dở" onViewMore={onGoToQuizzes} />
                <QuickLaneCard title="Đã hoàn thành" label="Ôn lại" items={quickLanes.completed} status="completed" emptyText="Chưa hoàn thành bài nào" onViewMore={onGoToQuizzes} />
            </section>

            <section className="overview-grid">
                <div className="progress-card">
                    <div className="student-section-heading">
                        <div>
                            <span>Tiến độ</span>
                            <h2>Điểm theo tháng</h2>
                        </div>
                    </div>
                    <ResponsiveContainer width="100%" height={260}>
                        <AreaChart data={chartData} margin={{ top: 10, right: 12, left: -20, bottom: 0 }}>
                            <defs>
                                <linearGradient id="scoreFill" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="0%" stopColor="#2563eb" stopOpacity={0.24} />
                                    <stop offset="100%" stopColor="#2563eb" stopOpacity={0.02} />
                                </linearGradient>
                            </defs>
                            <CartesianGrid stroke="#e5e7eb" strokeDasharray="4 6" vertical={false} />
                            <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: '#64748b' }} />
                            <YAxis domain={[0, 100]} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: '#64748b' }} />
                            <Tooltip contentStyle={{ border: '1px solid #e2e8f0', borderRadius: 12, boxShadow: '0 18px 45px rgba(15, 23, 42, 0.12)' }} />
                            <Area type="monotone" dataKey="score" stroke="#2563eb" strokeWidth={3} fill="url(#scoreFill)" />
                            <Area type="monotone" dataKey="target" stroke="#f59e0b" strokeWidth={2} strokeDasharray="5 5" fill="transparent" />
                        </AreaChart>
                    </ResponsiveContainer>
                </div>

                <div className="activity-card">
                    <div className="student-section-heading">
                        <div>
                            <span>Gần đây</span>
                            <h2>Hoạt động mới</h2>
                        </div>
                    </div>
                    <div className="activity-list">
                        {recentActivities.map((item) => (
                            <div className="activity-item" key={`${item.id}-${item.date}`}>
                                <div>
                                    <strong>{item.title}</strong>
                                    <span>{item.date}</span>
                                </div>
                                <div className={item.status === 'Đạt' ? 'activity-score is-pass' : 'activity-score'}>
                                    <strong>{item.score}%</strong>
                                    <span>{item.status}</span>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </section>
        </div>
    );
}

function QuizTile({ quiz, index }) {
    const difficultyClass = difficultyMap[quiz.difficulty] || 'medium';
    const difficultyText = difficultyLabel[quiz.difficulty] || quiz.difficulty;
    const status = quiz.learningStatus || 'todo';
    const progress = Number(quiz.progress || 0);

    return (
        <article className="quiz-tile" style={{ '--accent': quiz.accent, animationDelay: `${index * 55}ms` }}>
            <div className="quiz-tile__top">
                <div className="quiz-tile__glyph" />
                <div className="quiz-tile__badges">
                    <span className={`quiz-status-badge quiz-status-badge--${status}`}>{quiz.statusLabel || 'Cần làm'}</span>
                    <span className={`difficulty difficulty--${difficultyClass}`}>{difficultyText}</span>
                </div>
            </div>
            <h3>{quiz.title}</h3>
            <p>{quiz.description}</p>
            <div className="quiz-tile__meta">
                <span>{quiz.questions} câu</span>
                <span>{quiz.duration} phút</span>
                <span>{quiz.rating.toFixed(1)} sao</span>
                {quiz.bestScore !== null && quiz.bestScore !== undefined && <span>Tốt nhất {quiz.bestScore}%</span>}
            </div>
            <div className="quiz-progress">
                <div>
                    <span>{quiz.statusDescription || 'Sẵn sàng bắt đầu'}</span>
                    <strong>{progress}%</strong>
                </div>
                <div className="quiz-progress__track"><span style={{ width: `${progress}%` }} /></div>
            </div>
            <div className="quiz-tile__footer">
                <span>{quiz.participants.toLocaleString('vi-VN')} lượt làm</span>
                <Link to={`/quiz/${quiz.id}`}>{quiz.actionLabel || 'Làm bài'} <Icon name="arrow" /></Link>
            </div>
        </article>
    );
}

function DashboardSkeleton({ pageSize = 4 }) {
    return (
        <div className="student-dashboard__grid">
            {Array.from({ length: pageSize }).map((_, index) => (
                <div className="quiz-tile quiz-tile--loading" key={index}>
                    <div className="skeleton-line skeleton-icon" />
                    <div className="skeleton-line skeleton-title" />
                    <div className="skeleton-line" />
                    <div className="skeleton-line skeleton-short" />
                    <div className="skeleton-line skeleton-button" />
                </div>
            ))}
        </div>
    );
}

function Pagination({ currentPage, totalPages, totalItems, pageSize, onPageChange }) {
    if (totalItems === 0) return null;
    const firstItem = (currentPage - 1) * pageSize + 1;
    const lastItem = Math.min(currentPage * pageSize, totalItems);

    return (
        <nav className="quiz-pagination" aria-label="Phân trang bài thi">
            <span>Hiển thị {firstItem}-{lastItem} trong {totalItems} bài thi</span>
            <div>
                <button type="button" onClick={() => onPageChange(currentPage - 1)} disabled={currentPage === 1}>Trước</button>
                {getPageNumbers(currentPage, totalPages).map((page) => typeof page === 'number' ? (
                    <button key={page} type="button" className={page === currentPage ? 'is-active' : ''} onClick={() => onPageChange(page)}>{page}</button>
                ) : <span key={page}>...</span>)}
                <button type="button" onClick={() => onPageChange(currentPage + 1)} disabled={currentPage === totalPages}>Sau</button>
            </div>
        </nav>
    );
}

function QuizzesPanel({ state, actions }) {
    const {
        search,
        setSearch,
        isTypingSearch,
        sortBy,
        activeCategory,
        activeDifficulty,
        activeStatus,
        pageSize,
        loading,
        categoryOptions,
        paginatedQuizzes,
        safePage,
        totalPages,
        totalItems,
    } = state;

    const { updateFilters } = actions;

    return (
        <div className="dashboard-view">
            <div className="student-section-heading" id="quiz-library">
                <div>
                    <span>Thư viện bài thi</span>
                    <h2>Chọn bài thi để luyện tập</h2>
                </div>
                <strong>{totalItems} kết quả</strong>
            </div>

            <div className="student-toolbar">
                <label className="student-search">
                    <Icon name="search" />
                    <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Tìm theo tên bài thi hoặc nội dung" />
                    {isTypingSearch && <span>Đang tìm...</span>}
                </label>
                <select value={sortBy} onChange={(event) => updateFilters({ sapXep: event.target.value })} aria-label="Sắp xếp bài thi">
                    {sortOptions.map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}
                </select>
            </div>

            <div className="filter-panel">
                <div>
                    <span>Danh mục</span>
                    <div className="category-strip">
                        {categoryOptions.map((category) => (
                            <button
                                key={category.id}
                                type="button"
                                className={activeCategory === category.id ? 'is-active' : ''}
                                style={{ '--category-color': category.color }}
                                onClick={() => updateFilters({ danhMuc: category.id })}
                            >
                                <i />
                                {category.label}
                            </button>
                        ))}
                    </div>
                </div>
                <div>
                    <span>Độ khó</span>
                    <div className="difficulty-filter">
                        {difficultyFilters.map((item) => (
                            <button key={item.value} type="button" className={activeDifficulty === item.value ? 'is-active' : ''} onClick={() => updateFilters({ doKho: item.value })}>
                                {item.label}
                            </button>
                        ))}
                    </div>
                </div>
                <div>
                    <span>Trạng thái</span>
                    <div className="status-filter">
                        {statusFilters.map((item) => (
                            <button key={item.value} type="button" className={activeStatus === item.value ? 'is-active' : ''} onClick={() => updateFilters({ trangThai: item.value })}>
                                {item.label}
                            </button>
                        ))}
                    </div>
                </div>
                <label className="page-size-control">
                    <span>Hiển thị</span>
                    <select value={pageSize} onChange={(event) => updateFilters({ limit: event.target.value })}>
                        {pageSizeOptions.map((size) => <option value={size} key={size}>{size} / trang</option>)}
                    </select>
                </label>
            </div>

            {loading ? (
                <DashboardSkeleton pageSize={pageSize} />
            ) : paginatedQuizzes.length > 0 ? (
                <>
                    <div className="student-dashboard__grid">
                        {paginatedQuizzes.map((quiz, index) => <QuizTile key={quiz.id} quiz={quiz} index={index} />)}
                    </div>
                    <Pagination currentPage={safePage} totalPages={totalPages} totalItems={totalItems} pageSize={pageSize} onPageChange={(page) => updateFilters({ page }, false)} />
                </>
            ) : (
                <div className="empty-state">
                    <strong>Không tìm thấy bài thi phù hợp</strong>
                    <span>Thử đổi từ khóa tìm kiếm hoặc chọn danh mục khác.</span>
                </div>
            )}
        </div>
    );
}

function HistoryPanel({ history }) {
    const historyItems = history?.data || [];
    const totalAttempts = history?.stats?.totalAttempts ?? Number.NaN;
    const passedAttempts = history?.stats?.passedAttempts ?? Number.NaN;
    const averageScore = history?.stats?.averageScore ?? Number.NaN;
    const bestScore = history?.stats?.bestScore ?? Number.NaN;
    const bestAttempt = historyItems.find((item) => item.score === bestScore) || historyItems[0];

    return (
        <div className="dashboard-view history-panel">
            <div className="student-section-heading">
                <div>
                    <span>Lịch sử làm bài</span>
                    <h2>Theo dõi kết quả từng lần làm</h2>
                </div>
                <strong>{totalAttempts} lượt làm</strong>
            </div>
            <div className="history-summary">
                <div><span>Tỷ lệ đạt</span><strong>{Math.round((passedAttempts / totalAttempts) * 100)}%</strong><small>{passedAttempts}/{totalAttempts} bài đạt yêu cầu</small></div>
                <div><span>Điểm trung bình</span><strong>{averageScore}%</strong><small>Tính trên các bài gần đây</small></div>
                <div><span>Điểm cao nhất</span><strong>{bestScore}%</strong><small>{bestAttempt?.title || 'Chưa có dữ liệu'}</small></div>
            </div>
            <div className="history-table-card">
                <div className="history-table">
                    <div className="history-table__head">
                        <span>Bài thi</span><span>Ngày làm</span><span>Điểm</span><span>Số câu đúng</span><span>Thời gian</span><span>Trạng thái</span><span>Xem lại</span>
                    </div>
                    {historyItems.map((item) => {
                        const passed = item.status === 'Đạt';
                        return (
                            <div className="history-row" key={`${item.id}-${item.date}`}>
                                <div><strong>{item.title}</strong><small>ID bài thi #{item.id}</small></div>
                                <span>{item.date}</span>
                                <span className={passed ? 'history-score is-pass' : 'history-score'}>{item.score}%</span>
                                <span>{item.correct}/{item.total}</span>
                                <span>{item.duration}</span>
                                <span className={passed ? 'history-status is-pass' : 'history-status'}>{item.status}</span>
                                <Link to={`/quiz/${item.id}/review`} className="history-review-link">Xem lại</Link>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}

function ProfilePanel({ user, profile, onProfileUpdated, onLogout }) {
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
    const [uploadProgress, setUploadProgress] = useState(0);
    const [savingProfile, setSavingProfile] = useState(false);
    const [uploadingAvatar, setUploadingAvatar] = useState(false);

    const [showCurrentPassword, setShowCurrentPassword] = useState(false);
    const [showNewPassword, setShowNewPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    const getPasswordStrength = (pw) => {
        if (!pw) return 0;
        let s = 0;
        if (pw.length >= 6) s++;
        if (pw.length >= 10) s++;
        if (/[A-Z]/.test(pw)) s++;
        if (/[0-9]/.test(pw)) s++;
        if (/[^A-Za-z0-9]/.test(pw)) s++;
        return s;
    };

    const strength = getPasswordStrength(passwordForm.newPassword);
    const strengthLabels = ['', 'Rất yếu', 'Yếu', 'Trung bình', 'Mạnh', 'Rất mạnh'];
    const strengthColors = ['', '#ef4444', '#f97316', '#eab308', '#22c55e', '#15803d'];

    useEffect(() => () => {
        if (avatarPreview) URL.revokeObjectURL(avatarPreview);
    }, [avatarPreview]);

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

    // Tự động điền mật khẩu mặc định nếu đang dùng mặc định
    useEffect(() => {
        if (profileSource.isDefaultPassword) {
            setPasswordForm(prev => ({ ...prev, currentPassword: '12345678' }));
        }
    }, [profileSource.isDefaultPassword]);

    const handleAvatarFile = async (file) => {
        if (!file) return;
        const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
        if (!allowedTypes.includes(file.type)) {
            toast.error('Chỉ hỗ trợ JPG, PNG hoặc WebP.');
            return;
        }
        if (file.size > 2 * 1024 * 1024) {
            toast.error('Dung lượng ảnh tối đa là 2MB.');
            return;
        }
        if (avatarPreview) URL.revokeObjectURL(avatarPreview);
        const previewUrl = URL.createObjectURL(file);
        setAvatarPreview(previewUrl);
        setUploadProgress(1);
        setUploadingAvatar(true);

        try {
            const result = await uploadDashboardAvatar(file, setUploadProgress);
            toast.success(result.message || 'Cập nhật ảnh đại diện thành công.');
            setUploadProgress(100);
            onProfileUpdated?.(result.profile);
            URL.revokeObjectURL(previewUrl);
            setAvatarPreview(null);
        } catch (error) {
            toast.error(error.message);
        } finally {
            setUploadingAvatar(false);
        }
    };

    const handleProfileChange = (event) => {
        const { name, value } = event.target;
        setProfileForm((current) => ({ ...current, [name]: value }));
    };

    const handlePasswordChange = (event) => {
        const { name, value } = event.target;
        setPasswordForm((current) => ({ ...current, [name]: value }));
    };

    const handleProfileSubmit = async (event) => {
        event.preventDefault();

        const phoneSchema = Joi.string().pattern(/^(0[3|5|7|8|9])+([0-9]{8})$/).allow('', null).messages({
            'string.pattern.base': 'Số điện thoại không hợp lệ (phải có 10 chữ số và bắt đầu bằng 03, 05, 07, 08, 09).',
        });

        const { error } = phoneSchema.validate(profileForm.phone);
        if (error) {
            toast.error(error.message);
            return;
        }

        setSavingProfile(true);

        try {
            const result = await updateDashboardProfile(profileForm);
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
        if (!passwordForm.currentPassword || !passwordForm.newPassword || !passwordForm.confirmPassword) {
            toast.error('Vui lòng nhập đầy đủ thông tin mật khẩu.');
            return;
        }
        if (passwordForm.newPassword.length < 8) {
            toast.error('Mật khẩu mới cần tối thiểu 8 ký tự.');
            return;
        }
        if (passwordForm.newPassword !== passwordForm.confirmPassword) {
            toast.error('Mật khẩu xác nhận chưa khớp.');
            return;
        }

        try {
            const result = await updateDashboardPassword({
                currentPassword: passwordForm.currentPassword,
                newPassword: passwordForm.newPassword
            });
            toast.success(result.message || 'Cập nhật mật khẩu thành công.');
            setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
            onProfileUpdated?.(result.profile);
        } catch (error) {
            toast.error(error.message);
        }
    };

    const avatarImage = avatarPreview || profileSource.avatarUrl || profileSource.avatar;

    return (
        <div className="dashboard-view profile-panel">
            <div className="student-section-heading">
                <div>
                    <span>Hồ sơ người dùng</span>
                    <h2>Quản lý thông tin học viên</h2>
                </div>
                <strong>Vai trò: {profileSource.role || user?.role || 'NaN'}</strong>
            </div>
            <div className="profile-grid">
                <aside className="profile-card">
                    <div className="avatar-uploader" onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); handleAvatarFile(event.dataTransfer.files?.[0]); }}>
                        <div className="avatar-preview">
                            {avatarImage ? <img src={avatarImage} alt="Ảnh đại diện" /> : <span>{getInitials(profileForm.name || user?.name || 'NaN')}</span>}
                        </div>
                        <strong>{profileForm.name || 'NaN'}</strong>
                        <span>{profileForm.email || 'NaN'}</span>
                        <small>Tham gia: {profileSource.joinDate || 'NaN'}</small>
                        <label className="avatar-upload-button">
                            {uploadingAvatar ? 'Đang upload...' : 'Chọn ảnh đại diện'}
                            <input type="file" accept="image/png,image/jpeg,image/webp" disabled={uploadingAvatar} onChange={(event) => handleAvatarFile(event.target.files?.[0])} />
                        </label>
                        <p>Kéo thả ảnh hoặc chọn file. Hỗ trợ JPG, PNG, WebP dưới 2MB.</p>
                        {uploadProgress > 0 && <div className="upload-progress"><span style={{ width: `${uploadProgress}%` }} /></div>}
                    </div>
                </aside>
                <div className="profile-main">
                    <form className="profile-form-card" onSubmit={handleProfileSubmit}>
                        <div className="profile-card-heading"><div><span>Thông tin cá nhân</span><h3>Cập nhật hồ sơ</h3></div></div>
                        <div className="profile-form-grid">
                            <label>Họ tên<input name="name" value={profileForm.name} onChange={handleProfileChange} /></label>
                            <label>Email<input name="email" type="email" value={profileForm.email} onChange={handleProfileChange} /></label>
                            <label>Số điện thoại<input name="phone" value={profileForm.phone} onChange={handleProfileChange} placeholder="Nhập số điện thoại" /></label>
                            <label>Trường/Lớp<input name="school" value={profileForm.school} onChange={handleProfileChange} /></label>
                            <label className="profile-form-grid__wide">Chuyên ngành<input name="major" value={profileForm.major} onChange={handleProfileChange} /></label>
                            <label className="profile-form-grid__wide">Giới thiệu<input name="bio" value={profileForm.bio} onChange={handleProfileChange} /></label>
                        </div>
                        <button type="submit" className="profile-primary-button" disabled={savingProfile}>{savingProfile ? 'Đang lưu...' : 'Cập nhật hồ sơ'}</button>
                    </form>
                    <form className="profile-form-card" onSubmit={handlePasswordSubmit}>
                        <div className="profile-card-heading"><div><span>Bảo mật tài khoản</span><h3>{profileSource.isDefaultPassword ? 'Thiết lập mật khẩu mới' : 'Đổi mật khẩu'}</h3></div></div>
                        <div className="profile-form-grid" style={{ alignItems: 'start' }}>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, opacity: profileSource.isDefaultPassword ? 0.6 : 1 }}>
                                <label style={{ color: '#475569', fontSize: '0.84rem', fontWeight: 850 }}>Mật khẩu hiện tại</label>
                                <div style={{ position: 'relative' }}>
                                    <input
                                        name="currentPassword"
                                        type={showCurrentPassword ? "text" : "password"}
                                        value={passwordForm.currentPassword}
                                        onChange={handlePasswordChange}
                                        style={{
                                            width: '100%',
                                            paddingRight: 40,
                                            boxSizing: 'border-box',
                                            cursor: profileSource.isDefaultPassword ? 'not-allowed' : 'text',
                                            filter: profileSource.isDefaultPassword ? 'blur(0.5px)' : 'none'
                                        }}
                                        placeholder={profileSource.isDefaultPassword ? "Sử dụng mật khẩu mặc định" : "Nhập mật khẩu hiện tại"}
                                        disabled={profileSource.isDefaultPassword}
                                    />
                                    {!profileSource.isDefaultPassword && (
                                        <button type="button" onClick={() => setShowCurrentPassword(!showCurrentPassword)} style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', padding: 4, display: 'flex', color: '#6366f1' }}>
                                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></svg>
                                        </button>
                                    )}
                                </div>
                            </div>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                                <label style={{ color: '#475569', fontSize: '0.84rem', fontWeight: 850 }}>Mật khẩu mới</label>
                                <div style={{ position: 'relative' }}>
                                    <input name="newPassword" type={showNewPassword ? "text" : "password"} value={passwordForm.newPassword} onChange={handlePasswordChange} style={{ width: '100%', paddingRight: 40, boxSizing: 'border-box' }} />
                                    <button type="button" onClick={() => setShowNewPassword(!showNewPassword)} style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', padding: 4, display: 'flex', color: '#6366f1' }}>
                                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></svg>
                                    </button>
                                </div>
                                {passwordForm.newPassword && (
                                    <div style={{ marginTop: 2 }}>
                                        <div style={{ display: 'flex', gap: 4, height: 4, marginBottom: 4 }}>
                                            {[1, 2, 3, 4, 5].map((level) => (
                                                <div key={level} style={{
                                                    flex: 1, borderRadius: 2,
                                                    background: level <= strength ? strengthColors[strength] : '#e2e8f0',
                                                    transition: 'all 0.3s'
                                                }} />
                                            ))}
                                        </div>
                                        <div style={{ fontSize: 11, color: strengthColors[strength], fontWeight: 600, textAlign: 'right' }}>
                                            Độ mạnh: {strengthLabels[strength]}
                                        </div>
                                    </div>
                                )}
                            </div>
                            <div className="profile-form-grid__wide" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                                <label style={{ color: '#475569', fontSize: '0.84rem', fontWeight: 850 }}>Xác nhận mật khẩu mới</label>
                                <div style={{ position: 'relative' }}>
                                    <input name="confirmPassword" type={showConfirmPassword ? "text" : "password"} value={passwordForm.confirmPassword} onChange={handlePasswordChange} style={{ width: '100%', paddingRight: 40, boxSizing: 'border-box' }} />
                                    <button type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)} style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', padding: 4, display: 'flex', color: '#6366f1' }}>
                                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></svg>
                                    </button>
                                </div>
                            </div>
                        </div>
                        <div className="profile-actions">
                            <button type="submit" className="profile-secondary-button">{profileSource.isDefaultPassword ? 'Thiết lập ngay' : 'Đổi mật khẩu'}</button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
}

export default function DashboardPage() {
    const { user, logout, updateUser } = useAuth();
    const [searchParams, setSearchParams] = useSearchParams();
    const activeTab = searchParams.get('tab') || 'overview';
    const querySearch = searchParams.get('tuKhoa') || '';
    const activeCategory = searchParams.get('danhMuc') || 'all';
    const activeDifficulty = searchParams.get('doKho') || 'all';
    const activeStatus = searchParams.get('trangThai') || 'all';
    const sortBy = searchParams.get('sapXep') || 'recommended';
    const currentPage = Math.max(Number(searchParams.get('page')) || 1, 1);
    const pageSize = pageSizeOptions.includes(Number(searchParams.get('limit'))) ? Number(searchParams.get('limit')) : 4;
    const [search, setSearch] = useState(querySearch);
    const [loading, setLoading] = useState(true);
    const [summary, setSummary] = useState(null);
    const [history, setHistory] = useState(null);
    const [categoryOptions, setCategoryOptions] = useState([]);
    const [apiQuizzes, setApiQuizzes] = useState([]);
    const [apiPagination, setApiPagination] = useState(null);
    const displayUser = summary?.profile || user;
    const debouncedSearch = useDebouncedValue(search, 450);

    useEffect(() => {
        setSearch(querySearch);
    }, [querySearch]);

    useEffect(() => {
        let ignore = false;

        Promise.all([
            getDashboardSummary(),
            getDashboardHistory(),
        ]).then(([summaryData, historyData]) => {
            if (ignore) return;
            setSummary(summaryData);
            setHistory(historyData);

            // Cảnh báo nếu đang dùng mật khẩu mặc định
            if (summaryData?.profile?.isDefaultPassword) {
                toast.warning('Tài khoản của bạn đang dùng mật khẩu mặc định (12345678). Hãy đổi mật khẩu ngay để bảo vệ thông tin!', {
                    autoClose: 10000,
                    position: "top-center"
                });
            }
        }).catch((error) => {
            console.error('Không thể tải dữ liệu tổng quan Dashboard:', error);
        });

        return () => {
            ignore = true;
        };
    }, [user?.id]);

    const handleProfileUpdated = useCallback((profile) => {
        setSummary((current) => ({
            ...(current || {}),
            profile,
        }));

        try {
            const storedUser = JSON.parse(localStorage.getItem('quizUser') || '{}');
            localStorage.setItem('quizUser', JSON.stringify({
                ...storedUser,
                id: profile.id,
                name: profile.name,
                email: profile.email,
                role: profile.role,
                avatar: profile.avatarUrl || profile.avatar || storedUser.avatar,
                avatarUrl: profile.avatarUrl || storedUser.avatarUrl,
            }));
        } catch (error) {
            console.error('Không thể cập nhật localStorage user:', error);
        }

        updateUser?.({
            id: profile.id,
            name: profile.name,
            email: profile.email,
            role: profile.role,
            avatar: profile.avatarUrl || profile.avatar,
            avatarUrl: profile.avatarUrl,
        });
    }, [updateUser]);

    const updateFilters = useCallback((changes, shouldResetPage = true) => {
        const params = new URLSearchParams(searchParams);
        params.forEach((value, key) => {
            if (changes[key] === undefined) changes[key] = value;
        });

        Object.entries(changes).forEach(([key, value]) => {
            if (!value || value === 'all' || value === 'recommended' || value === 'overview') params.delete(key);
            else params.set(key, String(value));
        });
        if (shouldResetPage) params.delete('page');
        setSearchParams(params);
    }, [searchParams, setSearchParams]);

    useEffect(() => {
        if (debouncedSearch !== querySearch) updateFilters({ tuKhoa: debouncedSearch.trim(), tab: 'quizzes' });
    }, [debouncedSearch, querySearch, updateFilters]);

    useEffect(() => {
        let ignore = false;
        setLoading(true);

        getDashboardQuizzes({
            tuKhoa: querySearch,
            danhMuc: activeCategory,
            doKho: activeDifficulty,
            trangThai: activeStatus,
            sapXep: sortBy,
            page: currentPage,
            limit: pageSize,
        }).then((data) => {
            if (ignore) return;
            setApiQuizzes(data.data || []);
            setApiPagination(data.pagination || null);
            setCategoryOptions(data.categories || []);
        }).catch((error) => {
            if (ignore) return;
            console.error('Không thể tải thư viện bài thi từ API:', error);
            setApiQuizzes([]);
            setApiPagination({ totalItems: Number.NaN, totalPages: 1 });
            setCategoryOptions([]);
        }).finally(() => {
            if (!ignore) setLoading(false);
        });

        return () => {
            ignore = true;
        };
    }, [activeCategory, activeDifficulty, activeStatus, currentPage, pageSize, querySearch, sortBy, user?.id]);

    const totalItems = apiPagination?.totalItems ?? Number.NaN;
    const totalPages = Number(apiPagination?.totalPages || 1);

    const activeView = useMemo(() => {
        switch (activeTab) {
            case 'quizzes':
                return <QuizzesPanel state={{ search, setSearch, isTypingSearch: debouncedSearch !== search, sortBy, activeCategory, activeDifficulty, activeStatus, pageSize, loading, categoryOptions, paginatedQuizzes: apiQuizzes, safePage: currentPage, totalPages, totalItems }} actions={{ updateFilters }} />;
            case 'history':
                return <HistoryPanel history={history} />;
            case 'profile':
                return <ProfilePanel user={user} profile={summary?.profile} onProfileUpdated={handleProfileUpdated} onLogout={logout} />;
            default:
                return <OverviewPanel user={displayUser} onGoToQuizzes={() => updateFilters({ tab: 'quizzes' })} summary={summary} />;
        }
    }, [activeTab, search, debouncedSearch, sortBy, activeCategory, activeDifficulty, activeStatus, pageSize, loading, categoryOptions, apiQuizzes, currentPage, totalPages, totalItems, updateFilters, history, user, summary, handleProfileUpdated, logout, displayUser]);

    return (
        <DashboardShell user={displayUser} activeTab={activeTab} onTabChange={(tab) => updateFilters({ tab })}>
            {activeView}
        </DashboardShell>
    );
}
