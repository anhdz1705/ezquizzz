import { useMemo } from 'react';
import { Eye, Loader2, Search, ShieldAlert } from 'lucide-react';
import TeacherState from '@/features/teacher/shared/ui/TeacherState';
import { formatDuration } from '@/features/teacher/shared/lib/format';
import ViolationBadge from './ViolationBadge';
import SecurityMetricCard from './SecurityMetricCard';
import { formatScoreOutOf100 } from '../lib/scoreFormat';

function SecurityValue({ value, suffix = '' }) {
    const numericValue = Number(value || 0);
    const hasWarning = numericValue > 0;

    return (
        <span className={`teacher-security-value ${hasWarning ? 'is-alert' : 'is-zero'}`}>
            {hasWarning ? `${numericValue}${suffix}` : '—'}
        </span>
    );
}

export default function SecurityReportSection({ report, loading, filter, setFilter, keyword, setKeyword, onOpenEvents }) {
    const summary = report?.summary || {};
    const filteredAttempts = useMemo(() => {
        const attempts = report?.attempts || [];
        const normalizedKeyword = keyword.trim().toLowerCase();
        return attempts.filter((attempt) => {
            const matchesLevel = filter === 'all' || attempt.violationLevel === filter;
            const haystack = `${attempt.studentName || ''} ${attempt.studentCode || ''} ${attempt.studentEmail || ''}`.toLowerCase();
            return matchesLevel && (!normalizedKeyword || haystack.includes(normalizedKeyword));
        });
    }, [report?.attempts, filter, keyword]);

    if (loading) {
        return <TeacherState icon={Loader2} title="Đang tải báo cáo chống gian lận..." spinning />;
    }

    return (
        <div className="teacher-security-section">
            <div className="teacher-security-grid">
                <SecurityMetricCard label="Tổng phiên" value={summary.totalAttempts || 0} hint="Đang làm và đã kết thúc" />
                <SecurityMetricCard label="Có vi phạm" value={summary.attemptsWithViolations || 0} hint="Cần rà soát" tone="warning" />
                <SecurityMetricCard label="Mức cao" value={summary.highCount || 0} hint="Ưu tiên kiểm tra" tone="danger" />
                <SecurityMetricCard label="Tự nộp" value={summary.autoSubmittedCount || 0} hint="Hết giờ hoặc vượt ngưỡng" />
            </div>

            <div className="teacher-security-toolbar">
                <label className="teacher-security-search">
                    <Search size={15} />
                    <input
                        value={keyword}
                        onChange={(event) => setKeyword(event.target.value)}
                        placeholder="Tìm sinh viên, MSSV hoặc email..."
                    />
                </label>
                <select value={filter} onChange={(event) => setFilter(event.target.value)}>
                    <option value="all">Tất cả mức</option>
                    <option value="none">Không có</option>
                    <option value="low">Thấp</option>
                    <option value="medium">Trung bình</option>
                    <option value="high">Cao</option>
                </select>
            </div>

            <div className="teacher-security-note">
                Mức vi phạm kết hợp sự kiện trình duyệt, khoảng trống heartbeat và thiết bị đồng thời. Đây là bằng chứng hỗ trợ giảng viên đánh giá, không phải kết luận gian lận tự động.
            </div>

            <div className="qbank-table-container teacher-security-table-wrap">
                <table className="qbank-table teacher-security-table">
                    <thead>
                        <tr>
                            <th style={{ width: '48px', textAlign: 'center' }}>STT</th>
                            <th>Sinh viên</th>
                            <th className="is-center">Điểm</th>
                            <th className="is-center">Thời gian</th>
                            <th className="is-center">Rời tab</th>
                            <th className="is-center">Copy</th>
                            <th className="is-center">Chuột phải</th>
                            <th className="is-center">Fullscreen</th>
                            <th className="is-center">Mất tín hiệu</th>
                            <th className="is-center">Thiết bị</th>
                            <th className="is-center">Mức vi phạm</th>
                            <th className="is-right">Chi tiết</th>
                        </tr>
                    </thead>
                    <tbody>
                        {filteredAttempts.map((attempt, index) => (
                            <tr key={attempt.attemptId}>
                                <td className="is-center" style={{ fontWeight: 700, color: '#64748b' }}>
                                    {index + 1}
                                </td>
                                <td className="teacher-security-student-cell">
                                    <strong>{attempt.studentName}</strong>
                                    <small>
                                        {attempt.studentCode ? `MSSV: ${attempt.studentCode} • ` : ''}
                                        {attempt.studentEmail}
                                    </small>
                                </td>
                                <td className="is-center teacher-security-score">{formatScoreOutOf100(attempt.score)}</td>
                                <td className="is-center teacher-security-duration">{formatDuration(attempt.timeSpent)}</td>
                                <td className="is-center"><SecurityValue value={attempt.tabSwitchCount} /></td>
                                <td className="is-center"><SecurityValue value={attempt.copyCount} /></td>
                                <td className="is-center"><SecurityValue value={attempt.rightClickCount} /></td>
                                <td className="is-center"><SecurityValue value={attempt.fullscreenExits} /></td>
                                <td className="is-center">
                                    <SecurityValue
                                        value={Number(attempt.presenceGapSeconds || 0) + Number(attempt.currentPresenceGapSeconds || 0)}
                                        suffix="s"
                                    />
                                </td>
                                <td className="is-center"><SecurityValue value={attempt.concurrentSessionCount} /></td>
                                <td className="is-center"><ViolationBadge level={attempt.violationLevel} /></td>
                                <td className="is-right">
                                    <button type="button" className="teacher-security-link" onClick={() => onOpenEvents(attempt)}>
                                        <Eye size={14} />
                                        <span>Chi tiết</span>
                                    </button>
                                </td>
                            </tr>
                        ))}
                        {filteredAttempts.length === 0 && (
                            <tr>
                                <td colSpan="12">
                                    <TeacherState icon={ShieldAlert} title="Chưa có dữ liệu phù hợp" description="Thử đổi bộ lọc hoặc chờ sinh viên nộp bài." />
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
