import { AlertTriangle, ArrowRight, BarChart3, ClipboardList, Clock3, FileSpreadsheet, Sparkles, Target, TrendingUp, Users, Zap } from 'lucide-react';
import { formatNumber } from '@/features/teacher/shared/lib/format';

/* ════════════════ OVERVIEW ════════════════ */
export default function OverviewPanel({ stats, recentQuizzes, loading = false, error = '', onNavigate, onRetry }) {
    const s = stats || {};
    const quizzes = Number(s.quizzes || 0);
    const students = Number(s.students || 0);
    const questions = Number(s.questions || 0);
    const avgScore = Number(s.avgScore || 0);
    const safeRecentQuizzes = Array.isArray(recentQuizzes) ? recentQuizzes : [];
    const visibleQuizzes = safeRecentQuizzes.slice(0, 5);
    const openQuizzes = safeRecentQuizzes.filter((quiz) => quiz.status === 'published').length;
    const draftQuizzes = safeRecentQuizzes.filter((quiz) => quiz.status === 'draft').length;
    const recentAttempts = safeRecentQuizzes.reduce((total, quiz) => total + Number(quiz.attempts || 0), 0);
    const hasQuestions = questions > 0;
    const primaryAction = hasQuestions
        ? { label: 'Tạo bài thi', tab: 'quizzes', Icon: Zap }
        : { label: 'Thêm câu hỏi', tab: 'questions', Icon: FileSpreadsheet };
    const PrimaryActionIcon = primaryAction.Icon;
    const readinessPercent = questions >= 30 ? 100 : questions >= 10 ? 72 : questions > 0 ? 42 : 0;
    const readinessTone = questions >= 30 ? 'high' : questions >= 10 ? 'medium' : questions > 0 ? 'low' : 'empty';
    const readinessLabel = questions >= 30
        ? 'Rất sẵn sàng'
        : questions >= 10
            ? 'Đủ để tạo đề'
            : questions > 0
                ? 'Cần bổ sung'
                : 'Chưa sẵn sàng';
    const commandTitle = hasQuestions
        ? 'Sẵn sàng ra đề từ ngân hàng hiện có'
        : 'Bắt đầu bằng một ngân hàng câu hỏi gọn gàng';
    const commandCopy = hasQuestions
        ? `${formatNumber(questions)} câu hỏi đã sẵn sàng. Chọn nhóm câu hỏi, cấu hình thời gian và theo dõi kết quả ngay trong portal.`
        : 'Chưa có câu hỏi để tạo bài thi. Hãy nhập câu hỏi trước để phần Tổng quan bắt đầu có tín hiệu vận hành.';
    const statCards = [
        { label: 'Bài thi', value: formatNumber(quizzes), Icon: ClipboardList, tone: 'blue' },
        { label: 'Học viên', value: formatNumber(students), Icon: Users, tone: 'green' },
        { label: 'Câu hỏi', value: formatNumber(questions), Icon: FileSpreadsheet, tone: 'amber' },
        { label: 'Điểm TB', value: `${avgScore}%`, Icon: Target, tone: 'slate' },
    ];
    const signalItems = [
        {
            label: 'Sẵn sàng tạo đề',
            value: readinessLabel,
            Icon: Sparkles,
        },
        {
            label: 'Bài đang mở',
            value: formatNumber(openQuizzes),
            Icon: Clock3,
        },
        {
            label: 'Lượt nộp gần đây',
            value: formatNumber(recentAttempts),
            Icon: TrendingUp,
        },
        {
            label: 'Bản nháp',
            value: formatNumber(draftQuizzes),
            Icon: ClipboardList,
        },
    ];
    const statusMeta = {
        published: { label: 'Đang mở', tone: 'active' },
        draft: { label: 'Nháp', tone: 'draft' },
        closed: { label: 'Đã đóng', tone: 'closed' },
        archived: { label: 'Đã đóng', tone: 'closed' },
    };

    if (loading) {
        return (
            <section className="teacher-overview teacher-overview--loading" aria-busy="true">
                <div className="teacher-overview-skeleton teacher-overview-skeleton--command" />
                <div className="teacher-overview-skeleton-row">
                    <div className="teacher-overview-skeleton" />
                    <div className="teacher-overview-skeleton" />
                    <div className="teacher-overview-skeleton" />
                    <div className="teacher-overview-skeleton" />
                </div>
                <div className="teacher-overview-skeleton-grid">
                    <div className="teacher-overview-skeleton teacher-overview-skeleton--panel" />
                    <div className="teacher-overview-skeleton teacher-overview-skeleton--panel" />
                </div>
            </section>
        );
    }

    if (error) {
        return (
            <section className="teacher-overview">
                <div className="teacher-overview-error" role="alert">
                    <span className="teacher-overview-error__icon"><AlertTriangle size={22} /></span>
                    <div>
                        <h2>Chưa tải được dữ liệu tổng quan</h2>
                        <p>{error}</p>
                    </div>
                    <button type="button" onClick={onRetry}>Thử tải lại</button>
                </div>
            </section>
        );
    }

    return (
        <section className="teacher-overview">
            <header className="teacher-overview-command">
                <div className="teacher-overview-command__copy">
                    <span className="teacher-overview-kicker">
                        <BarChart3 size={15} />
                        Sẵn sàng ra đề
                    </span>
                    <h2>{commandTitle}</h2>
                    <p>{commandCopy}</p>
                </div>
                <div className="teacher-overview-command__aside">
                    <div className="teacher-overview-readiness" aria-label={`Mức sẵn sàng: ${readinessLabel}`}>
                        <div>
                            <span>Mức sẵn sàng</span>
                            <strong>{readinessLabel}</strong>
                        </div>
                        <div
                            className={`teacher-overview-readiness__track teacher-overview-readiness__track--${readinessTone}`}
                            role="progressbar"
                            aria-valuemin="0"
                            aria-valuemax="100"
                            aria-valuenow={readinessPercent}
                        >
                            <span />
                        </div>
                    </div>
                    <div className="teacher-overview-actions">
                        <button type="button" className="teacher-overview-action teacher-overview-action--primary" onClick={() => onNavigate(primaryAction.tab)}>
                            <PrimaryActionIcon size={17} />
                            {primaryAction.label}
                            <ArrowRight size={16} />
                        </button>
                        <button type="button" className="teacher-overview-action" onClick={() => onNavigate('questions')}>
                            <FileSpreadsheet size={16} />
                            Câu hỏi
                        </button>
                        <button type="button" className="teacher-overview-action" onClick={() => onNavigate('results')}>
                            <BarChart3 size={16} />
                            Báo cáo
                        </button>
                    </div>
                </div>
            </header>

            <div className="teacher-overview-stats" aria-label="Chỉ số tổng quan">
                {statCards.map((card) => {
                    const Icon = card.Icon;
                    return (
                        <article key={card.label} className={`teacher-overview-stat teacher-overview-stat--${card.tone}`}>
                            <div>
                                <span>{card.label}</span>
                                <strong>{card.value}</strong>
                            </div>
                            <span className="teacher-overview-stat__icon"><Icon size={20} /></span>
                        </article>
                    );
                })}
            </div>

            <div className="teacher-overview-workspace">
                <section className="teacher-overview-panel teacher-overview-panel--wide">
                    <div className="teacher-overview-panel__head">
                        <div>
                            <h3>Bài thi cần chú ý</h3>
                        </div>
                        <button type="button" onClick={() => onNavigate('quizzes')}>
                            Xem tất cả
                            <ArrowRight size={15} />
                        </button>
                    </div>

                    {visibleQuizzes.length ? (
                        <div className="teacher-overview-quiz-list">
                            {visibleQuizzes.map((quiz, index) => {
                                const meta = statusMeta[quiz.status] || { label: 'Không rõ', tone: 'closed' };
                                const attempts = Number(quiz.attempts || 0);
                                return (
                                    <article key={quiz.id || `${quiz.title}-${index}`} className={`teacher-overview-quiz teacher-overview-quiz--${meta.tone}`}>
                                        <span className="teacher-overview-quiz__rank">{String(index + 1).padStart(2, '0')}</span>
                                        <div className="teacher-overview-quiz__body">
                                            <h4>{quiz.title}</h4>
                                            <p>{quiz.categoryName || 'Chưa phân loại'} · {formatNumber(quiz.question_count || 0)} câu hỏi · {formatNumber(attempts)} lượt nộp</p>
                                        </div>
                                        <span className={`teacher-overview-status teacher-overview-status--${meta.tone}`}>
                                            {meta.label}
                                        </span>
                                    </article>
                                );
                            })}
                        </div>
                    ) : (
                        <div className="teacher-overview-empty">
                            <Clock3 size={22} />
                            <strong>Chưa có bài thi nào</strong>
                            <span>Khi bạn tạo hoặc giao bài thi, các mục cần xử lý sẽ xuất hiện tại đây.</span>
                        </div>
                    )}
                </section>

                <aside className="teacher-overview-panel teacher-overview-panel--signals">
                    <div className="teacher-overview-panel__head">
                        <div>
                            <h3>Tín hiệu vận hành</h3>
                        </div>
                    </div>
                    <div className="teacher-overview-signals">
                        {signalItems.map((item) => {
                            const Icon = item.Icon;
                            return (
                                <article key={item.label} className="teacher-overview-signal">
                                    <span><Icon size={16} /></span>
                                    <div>
                                        <small>{item.label}</small>
                                        <strong>{item.value}</strong>
                                    </div>
                                </article>
                            );
                        })}
                    </div>
                </aside>
            </div>
        </section>
    );
}
