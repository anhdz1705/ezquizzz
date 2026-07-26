import { useMemo } from 'react';
import { Copy, Eye, Loader2, Search, ShieldAlert } from 'lucide-react';
import TeacherState from '@/features/teacher/shared/ui/TeacherState';
import { formatDuration } from '@/features/teacher/shared/lib/format';
import ViolationBadge from './ViolationBadge';
import SecurityMetricCard from './SecurityMetricCard';

export default function SecurityReportSection({ report, loading, filter, setFilter, keyword, setKeyword, onOpenEvents }) {
    const attempts = report?.attempts || [];
    const summary = report?.summary || {};
    const filteredAttempts = useMemo(() => {
        const normalizedKeyword = keyword.trim().toLowerCase();
        return attempts.filter((attempt) => {
            const matchesLevel = filter === 'all' || attempt.violationLevel === filter;
            const haystack = `${attempt.studentName || ''} ${attempt.studentEmail || ''}`.toLowerCase();
            return matchesLevel && (!normalizedKeyword || haystack.includes(normalizedKeyword));
        });
    }, [attempts, filter, keyword]);

    if (loading) {
        return <TeacherState icon={Loader2} title="Đang tải báo cáo chống gian lận..." spinning />;
    }

    return (
        <div className="teacher-security-section">
            <div className="teacher-security-grid">
                <SecurityMetricCard label="Tổng lượt nộp" value={summary.totalAttempts || 0} hint="Phiên đã hoàn thành" />
                <SecurityMetricCard label="Có vi phạm" value={summary.attemptsWithViolations || 0} hint="Cần rà soát" tone="warning" />
                <SecurityMetricCard label="Mức cao" value={summary.highCount || 0} hint="Ưu tiên kiểm tra" tone="danger" />
                <SecurityMetricCard label="Tự nộp" value={summary.autoSubmittedCount || 0} hint="Tự động nộp khi hết thời gian" />
            </div>

            <div className="teacher-security-toolbar">
                <label className="teacher-security-search">
                    <Search size={15} />
                    <input
                        value={keyword}
                        onChange={(event) => setKeyword(event.target.value)}
                        placeholder="Tìm học viên hoặc email..."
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
                Mức vi phạm được tính từ số lần rời tab, copy/paste/phím tắt, chuột phải và thoát toàn màn hình. Hệ thống ghi nhận cảnh báo để giảng viên đánh giá bài làm chính xác hơn.
            </div>

            <div className="qbank-table-container teacher-security-table-wrap">
                <table className="qbank-table teacher-security-table">
                    <thead>
                        <tr>
                            <th>Học viên</th>
                            <th>Điểm</th>
                            <th>Thời gian</th>
                            <th>Rời tab</th>
                            <th>Copy</th>
                            <th>Chuột phải</th>
                            <th>Fullscreen</th>
                            <th>Mức vi phạm</th>
                            <th></th>
                        </tr>
                    </thead>
                    <tbody>
                        {filteredAttempts.map((attempt) => (
                            <tr key={attempt.attemptId}>
                                <td>
                                    <strong>{attempt.studentName}</strong>
                                    <small>{attempt.studentEmail}</small>
                                </td>
                                <td>{attempt.score}%</td>
                                <td>{formatDuration(attempt.timeSpent)}</td>
                                <td>{attempt.tabSwitchCount}</td>
                                <td>{attempt.copyCount}</td>
                                <td>{attempt.rightClickCount}</td>
                                <td>{attempt.fullscreenExits}</td>
                                <td><ViolationBadge level={attempt.violationLevel} /></td>
                                <td style={{ textAlign: 'right' }}>
                                    <button type="button" className="teacher-security-link" onClick={() => onOpenEvents(attempt)}>
                                        <Eye size={14} />
                                        Chi tiết
                                    </button>
                                </td>
                            </tr>
                        ))}
                        {filteredAttempts.length === 0 && (
                            <tr>
                                <td colSpan="9">
                                    <TeacherState icon={ShieldAlert} title="Chưa có dữ liệu phù hợp" description="Thử đổi bộ lọc hoặc chờ học viên nộp bài." />
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
