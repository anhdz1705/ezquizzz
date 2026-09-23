import { Link } from 'react-router-dom';
import { Award, BookOpen, KeyRound, LibraryBig, Loader2, Medal, Target } from 'lucide-react';
import { safeNumber, normalizeCode, getGreetingParams } from '@/features/student/shared/lib/utils';
import { difficultyLabel } from '@/features/student/shared/lib/labels';
import OverviewMetric from './OverviewMetric';
import ActivityStreak from './ActivityStreak';

function getLearnerLevel(totalAttempts) {
    if (totalAttempts >= 25) return { label: 'Bậc thầy', tone: 'master' };
    if (totalAttempts >= 10) return { label: 'Học giả', tone: 'scholar' };
    if (totalAttempts >= 3) return { label: 'Chăm chỉ', tone: 'steady' };
    return { label: 'Tân binh', tone: 'rookie' };
}

export default function OverviewPanel({ user, joinCode, setJoinCode, onJoin, joining, myQuizzes, practiceQuizzes, history, onNavigate, onStartQuiz }) {
    const recentHistory = (history?.data || []).slice(0, 5);
    const practicePreview = practiceQuizzes.slice(0, 5);
    const totalAttempts = safeNumber(history?.stats?.totalAttempts);
    const pendingAttempts = safeNumber(history?.stats?.pendingFeedbackAttempts);
    const releasedAttempts = Math.max(totalAttempts - pendingAttempts, 0);
    const averageScore = releasedAttempts > 0 ? safeNumber(history?.stats?.averageScore) : null;
    const learnerLevel = getLearnerLevel(totalAttempts);
    const greetingParams = getGreetingParams();
    const now = new Date();
    const todayLabel = new Intl.DateTimeFormat('vi-VN', {
        weekday: 'long',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
    }).format(now);

    return (
        <div className="student-view">
            <header className="student-overview-hero">
                <div className="student-overview-hero__intro">
                    <span className="student-overview-hero__eyebrow">Tổng quan</span>
                    <div className="student-overview-identity-row">
                        <h1 className="student-dynamic-greeting">
                            {greetingParams.text}, <span>{user?.name || 'Học viên'}</span>
                        </h1>
                        <span
                            className={`student-level-badge student-level-badge--${learnerLevel.tone}`}
                            title={`Cấp độ dựa trên ${totalAttempts} lượt nộp`}
                        >
                            <Medal size={13} />
                            {learnerLevel.label}
                        </span>
                    </div>
                    <time dateTime={now.toISOString().slice(0, 10)}>{todayLabel}</time>
                </div>
                <form className="student-quick-join" onSubmit={onJoin}>
                    <div className="student-quick-join__header">
                        <KeyRound size={15} />
                        <span>Tham gia bằng mã</span>
                    </div>
                    <div className="student-quick-join__body">
                        <input
                            value={joinCode}
                            onChange={(event) => setJoinCode(normalizeCode(event.target.value))}
                            placeholder="Nhập mã bài thi"
                            aria-label="Mã bài kiểm tra"
                        />
                        <button type="submit" disabled={joining || !joinCode.trim()}>
                            {joining ? <Loader2 className="student-spin" size={16} /> : <><KeyRound size={16} /> Tham gia</>}
                        </button>
                    </div>
                </form>
            </header>

            <section className="student-overview-metrics" aria-label="Chỉ số học tập">
                <OverviewMetric
                    icon={BookOpen}
                    label="Bài của tôi"
                    value={myQuizzes.length}
                    tone="blue"
                    actionLabel={myQuizzes.length === 0 ? 'Tìm quiz ôn tập' : ''}
                    onAction={() => onNavigate('practice')}
                />
                <OverviewMetric icon={LibraryBig} label="Quiz ôn tập" value={practiceQuizzes.length} tone="green" />
                <OverviewMetric icon={Award} label="Lượt nộp" value={totalAttempts} tone="violet" />
                <OverviewMetric
                    icon={Target}
                    label="Điểm TB"
                    value={averageScore ?? '-'}
                    suffix={averageScore === null ? '' : '/100'}
                    tone="amber"
                    progress={averageScore}
                />
            </section>

            <ActivityStreak history={history} />

            <section className="student-overview-columns">
                <article className="student-panel student-overview-list-card">
                    <div className="student-panel__head">
                        <div>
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
                            <h2>Kết quả gần đây</h2>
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
                                    <Link to={`/quiz/${item.id}/result/${item.attemptId}`} key={`${item.attemptId}-${item.id}`}>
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
