import { Link } from 'react-router-dom';
import { Award, BookOpen, GraduationCap, KeyRound, LibraryBig, Loader2 } from 'lucide-react';
import { safeNumber, normalizeCode, getGreetingParams } from '@/features/student/shared/lib/utils';
import { difficultyLabel } from '@/features/student/shared/lib/labels';
import OverviewMetric from './OverviewMetric';
import ActivityStreak from './ActivityStreak';

export default function OverviewPanel({ user, joinCode, setJoinCode, onJoin, joining, myQuizzes, practiceQuizzes, history, onNavigate, onStartQuiz }) {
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
