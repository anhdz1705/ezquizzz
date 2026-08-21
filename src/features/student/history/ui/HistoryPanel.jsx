import { useMemo, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, CircleCheck, Eye, History, Minus, Search, TrendingUp, Trophy } from 'lucide-react';
import { safeNumber } from '@/features/student/shared/lib/utils';
import EmptyState from '@/features/student/shared/ui/EmptyState';

function parseHistoryDate(value) {
    const [day, month, year] = String(value || '').split('/').map(Number);
    if (!day || !month || !year) return null;
    const parsed = new Date(year, month - 1, day);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function getWeeklyScoreTrend(items) {
    const today = new Date();
    today.setHours(23, 59, 59, 999);
    const currentWeek = [];
    const previousWeek = [];

    items.forEach((item) => {
        if (item.canReviewAnswers === false) return;
        const submittedAt = parseHistoryDate(item.date);
        if (!submittedAt) return;
        const daysAgo = Math.floor((today - submittedAt) / 86400000);
        if (daysAgo >= 0 && daysAgo < 7) currentWeek.push(safeNumber(item.score));
        if (daysAgo >= 7 && daysAgo < 14) previousWeek.push(safeNumber(item.score));
    });

    if (!currentWeek.length || !previousWeek.length) return null;
    const average = (scores) => scores.reduce((sum, score) => sum + score, 0) / scores.length;
    return Math.round(average(currentWeek) - average(previousWeek));
}

function formatDurationSeconds(value) {
    const totalSeconds = Math.max(0, Math.floor(Number(value) || 0));
    if (totalSeconds < 60) return `${totalSeconds} giây`;

    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    if (hours > 0) {
        return `${hours} giờ${minutes ? ` ${minutes} phút` : ''}${seconds ? ` ${seconds} giây` : ''}`;
    }
    return `${minutes} phút${seconds ? ` ${seconds} giây` : ''}`;
}

function formatHistoryDuration(item) {
    if (item?.durationSeconds !== undefined && item?.durationSeconds !== null) {
        return formatDurationSeconds(item.durationSeconds);
    }

    const clockMatch = String(item?.duration || '').match(/^(\d+):([0-5]\d)$/);
    if (clockMatch) {
        return formatDurationSeconds((Number(clockMatch[1]) * 60) + Number(clockMatch[2]));
    }
    return item?.duration || 'Chưa có dữ liệu';
}

export default function HistoryPanel({ history, navigate }) {
    const historyItems = useMemo(() => history?.data || [], [history?.data]);
    const [keyword, setKeyword] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [timeFilter, setTimeFilter] = useState('all');
    const totalAttempts = safeNumber(history?.stats?.totalAttempts);
    const passedAttempts = safeNumber(history?.stats?.passedAttempts);
    const averageScore = safeNumber(history?.stats?.averageScore);
    const bestScore = safeNumber(history?.stats?.bestScore);
    const pendingFeedbackAttempts = safeNumber(history?.stats?.pendingFeedbackAttempts);
    const releasedAttempts = Math.max(totalAttempts - pendingFeedbackAttempts, 0);
    const hasReleasedAttempts = releasedAttempts > 0;
    const passRate = releasedAttempts > 0 ? Math.round((passedAttempts / releasedAttempts) * 100) : 0;
    const weeklyTrend = useMemo(() => getWeeklyScoreTrend(historyItems), [historyItems]);
    const visibleHistoryItems = useMemo(() => {
        const normalizedKeyword = keyword.trim().toLocaleLowerCase('vi-VN');
        const now = new Date();
        now.setHours(23, 59, 59, 999);

        return historyItems.filter((item) => {
            const canReview = item.canReviewAnswers !== false;
            const matchesKeyword = !normalizedKeyword
                || String(item.title || '').toLocaleLowerCase('vi-VN').includes(normalizedKeyword);
            const matchesStatus = statusFilter === 'all'
                || (statusFilter === 'passed' && canReview && item.status === 'Đạt')
                || (statusFilter === 'failed' && canReview && item.status !== 'Đạt')
                || (statusFilter === 'pending' && !canReview);

            if (!matchesKeyword || !matchesStatus) return false;
            if (timeFilter === 'all') return true;
            const submittedAt = parseHistoryDate(item.date);
            if (!submittedAt) return false;
            const daysAgo = Math.floor((now - submittedAt) / 86400000);
            return daysAgo >= 0 && daysAgo < Number(timeFilter);
        });
    }, [historyItems, keyword, statusFilter, timeFilter]);

    const trendTone = weeklyTrend === null || weeklyTrend === 0
        ? 'neutral'
        : weeklyTrend > 0
            ? 'up'
            : 'down';
    const TrendIcon = trendTone === 'up' ? ArrowUpRight : trendTone === 'down' ? ArrowDownRight : Minus;
    const trendLabel = weeklyTrend === null
        ? 'Chưa đủ dữ liệu so sánh tuần'
        : weeklyTrend === 0
            ? 'Ổn định so với tuần trước'
            : `${weeklyTrend > 0 ? 'Tăng' : 'Giảm'} ${Math.abs(weeklyTrend)} điểm so với tuần trước`;
    const statItems = [
        { label: 'Lượt làm', value: totalAttempts, hint: 'Tổng lượt đã ghi nhận', icon: History, tone: 'blue' },
        { label: 'Tỷ lệ đạt', value: hasReleasedAttempts ? `${passRate}%` : '-', hint: hasReleasedAttempts ? `${passedAttempts}/${releasedAttempts} lượt đạt` : 'Chưa có điểm công bố', icon: CircleCheck, tone: 'green' },
        { label: 'Điểm trung bình', value: hasReleasedAttempts ? `${averageScore}/100` : '-', trend: trendLabel, trendTone, icon: TrendingUp, tone: 'violet' },
        { label: 'Cao nhất', value: hasReleasedAttempts ? `${bestScore}/100` : '-', hint: 'Thành tích tốt nhất', icon: Trophy, tone: 'amber', highlight: true },
    ];

    return (
        <div className="student-view">
            <header className="student-page-head">
                <div>
                    <h1>Lịch sử làm bài</h1>
                    <p>Theo dõi kết quả và mở lại chi tiết các bài thi đã nộp.</p>
                </div>
            </header>
            <div className="student-stat-strip student-history-stats">
                {statItems.map((item) => {
                    const Icon = item.icon;
                    return (
                        <div className={`student-stat-card student-stat-card--${item.tone}${item.highlight ? ' student-stat-card--highlight' : ''}`} key={item.label}>
                            <div className="student-stat-card__main">
                                <span>{item.label}</span>
                                <strong>{item.value}</strong>
                                {item.trend ? (
                                    <small className={`student-stat-card__trend is-${item.trendTone}`}>
                                        <TrendIcon size={11} />
                                        {item.trend}
                                    </small>
                                ) : (
                                    <small className="student-stat-card__hint">{item.hint}</small>
                                )}
                            </div>
                            <span className="student-stat-card__icon"><Icon size={18} /></span>
                        </div>
                    );
                })}
            </div>
            {historyItems.length ? (
                <>
                    <div className="student-history-toolbar" aria-label="Công cụ lọc lịch sử">
                        <label className="student-history-field student-history-field--search">
                            <span>Tìm bài thi</span>
                            <span className="student-search">
                                <Search size={15} />
                                <input
                                    aria-label="Tìm theo tên bài thi"
                                    value={keyword}
                                    onChange={(event) => setKeyword(event.target.value)}
                                    placeholder="Nhập tên bài thi..."
                                />
                            </span>
                        </label>
                        <label className="student-history-field">
                            <span>Trạng thái</span>
                            <select aria-label="Lọc theo trạng thái" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                                <option value="all">Tất cả trạng thái</option>
                                <option value="passed">Đạt</option>
                                <option value="failed">Chưa đạt</option>
                                <option value="pending">Chờ công bố</option>
                            </select>
                        </label>
                        <label className="student-history-field">
                            <span>Thời gian</span>
                            <select aria-label="Lọc theo thời gian" value={timeFilter} onChange={(event) => setTimeFilter(event.target.value)}>
                                <option value="all">Toàn bộ thời gian</option>
                                <option value="7">7 ngày gần đây</option>
                                <option value="30">30 ngày gần đây</option>
                                <option value="90">90 ngày gần đây</option>
                            </select>
                        </label>
                        <span className="student-history-result-count">{visibleHistoryItems.length}/{historyItems.length} kết quả</span>
                    </div>
                    {visibleHistoryItems.length ? (
                        <div className="student-history-card">
                            <div className="student-history-head">
                                <span>Bài thi</span><span>Ngày</span><span>Điểm</span><span>Đúng</span><span>Thời gian làm</span><span>Trạng thái</span><span>Kết quả</span>
                            </div>
                            {visibleHistoryItems.map((item) => {
                                const canReview = item.canReviewAnswers !== false;
                                const passed = canReview && item.status === 'Đạt';
                                const score = safeNumber(item.score);
                                const scoreTone = score >= 70 ? 'high' : score >= 40 ? 'medium' : 'low';
                                return (
                                    <div className="student-history-row" key={`${item.attemptId}-${item.id}`}>
                                        <div className="student-history-title"><strong>{item.title}</strong><small>ID #{item.id}</small></div>
                                        <span data-label="Ngày">{item.date || 'Chưa có dữ liệu'}</span>
                                        <div data-label="Điểm" className={`student-history-score is-${canReview ? scoreTone : 'pending'}`}>
                                            <strong>{canReview ? `${score}/100` : '-'}</strong>
                                            {canReview && <span aria-hidden="true"><i style={{ width: `${Math.min(Math.max(score, 0), 100)}%` }} /></span>}
                                        </div>
                                        <span data-label="Đúng">{canReview ? `${safeNumber(item.correct)}/${safeNumber(item.total)}` : '-'}</span>
                                        <span
                                            className="student-history-duration"
                                            data-label="Thời gian làm"
                                            title={`Thời gian hoàn thành: ${formatHistoryDuration(item)}`}
                                        >
                                            {formatHistoryDuration(item)}
                                        </span>
                                        <div className="student-history-status-cell" data-label="Trạng thái">
                                            <span className={`student-status ${canReview ? (passed ? 'student-status--submitted' : 'student-status--failed') : 'student-status--pending'}`}>{item.status}</span>
                                        </div>
                                        <div className="student-history-review-cell" data-label="Kết quả">
                                            <button
                                                type="button"
                                                className="student-history-eye-button"
                                                title={canReview ? 'Xem kết quả' : 'Xem trạng thái'}
                                                aria-label={canReview ? 'Xem kết quả' : 'Xem trạng thái'}
                                                onClick={() => navigate(`/quiz/${item.id}/result/${item.attemptId}`)}
                                            >
                                                <Eye size={17} />
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    ) : (
                        <EmptyState icon={Search} title="Không tìm thấy kết quả phù hợp" description="Thử đổi từ khóa, trạng thái hoặc khoảng thời gian lọc." />
                    )}
                </>
            ) : (
                <EmptyState icon={History} title="Chưa có lịch sử làm bài" description="Sau khi nộp bài, điểm số và nút xem kết quả sẽ hiển thị tại đây." />
            )}
        </div>
    );
}
