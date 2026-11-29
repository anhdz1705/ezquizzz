import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Eye, Loader2, Search, ShieldAlert } from 'lucide-react';
import TeacherState from '@/features/teacher/shared/ui/TeacherState';
import { formatDuration } from '@/features/teacher/shared/lib/format';
import ViolationBadge from './ViolationBadge';
import SecurityMetricCard from './SecurityMetricCard';
import { formatScoreOutOf100 } from '../lib/scoreFormat';

const SECURITY_PAGE_SIZE = 15;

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
    const [page, setPage] = useState(1);
    const summary = report?.summary || {};
    const attempts = useMemo(() => report?.attempts || [], [report?.attempts]);

    const levelCounts = useMemo(() => {
        const counts = { all: attempts.length, high: 0, medium: 0, low: 0, none: 0 };
        attempts.forEach((a) => {
            const lvl = a.violationLevel || 'none';
            if (counts[lvl] !== undefined) counts[lvl] += 1;
        });
        return counts;
    }, [attempts]);

    const filteredAttempts = useMemo(() => {
        const normalizedKeyword = keyword.trim().toLowerCase();
        return attempts.filter((attempt) => {
            const matchesLevel = filter === 'all' || attempt.violationLevel === filter;
            const haystack = `${attempt.studentName || ''} ${attempt.studentCode || ''} ${attempt.studentEmail || ''} ${attempt.examSetCode || ''}`.toLowerCase();
            return matchesLevel && (!normalizedKeyword || haystack.includes(normalizedKeyword));
        });
    }, [attempts, filter, keyword]);

    const totalPages = Math.max(1, Math.ceil(filteredAttempts.length / SECURITY_PAGE_SIZE));
    const safePage = Math.min(page, totalPages);
    const pagedAttempts = useMemo(() => {
        const start = (safePage - 1) * SECURITY_PAGE_SIZE;
        return filteredAttempts.slice(start, start + SECURITY_PAGE_SIZE);
    }, [filteredAttempts, safePage]);

    if (loading) {
        return <TeacherState icon={Loader2} title="Đang tải báo cáo chống gian lận..." spinning />;
    }

    const levelTabs = [
        { id: 'all', label: 'Tất cả', count: levelCounts.all },
        { id: 'high', label: 'Mức cao', count: levelCounts.high, tone: 'danger' },
        { id: 'medium', label: 'Trung bình', count: levelCounts.medium, tone: 'warning' },
        { id: 'low', label: 'Thấp', count: levelCounts.low, tone: 'low' },
        { id: 'none', label: 'An toàn', count: levelCounts.none, tone: 'none' },
    ];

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
                        onChange={(event) => {
                            setKeyword(event.target.value);
                            setPage(1);
                        }}
                        placeholder="Tìm sinh viên, MSSV, mã đề hoặc email..."
                    />
                </label>

                <div className="teacher-security-level-pills">
                    {levelTabs.map((tab) => (
                        <button
                            key={tab.id}
                            type="button"
                            className={`teacher-security-level-pill ${filter === tab.id ? 'is-active' : ''} ${tab.tone ? `is-${tab.tone}` : ''}`}
                            onClick={() => {
                                setFilter(tab.id);
                                setPage(1);
                            }}
                        >
                            <span>{tab.label}</span>
                            <b>{tab.count}</b>
                        </button>
                    ))}
                </div>

                <select
                    value={filter}
                    onChange={(event) => {
                        setFilter(event.target.value);
                        setPage(1);
                    }}
                    aria-label="Lọc mức độ vi phạm"
                >
                    <option value="all">Tất cả mức</option>
                    <option value="none">Không có</option>
                    <option value="low">Thấp</option>
                    <option value="medium">Trung bình</option>
                    <option value="high">Cao</option>
                </select>
            </div>

            <div className="teacher-security-note">
                Mức vi phạm tổng hợp từ hành vi rời tab/cửa sổ, thao tác sao chép/phím tắt, gián đoạn kết nối và thiết bị đồng thời. Nhấn <strong>Nhật ký</strong> ở từng sinh viên để xem hồ sơ chi tiết theo dòng thời gian.
            </div>

            <div className="qbank-table-container teacher-security-table-wrap">
                <table className="qbank-table teacher-security-table">
                    <thead>
                        <tr>
                            <th style={{ width: '48px', textAlign: 'center' }}>STT</th>
                            <th>Sinh viên</th>
                            <th className="is-center">Mã đề</th>
                            <th className="is-center">Điểm</th>
                            <th className="is-center">Thời gian</th>
                            <th className="is-center">Rời tab</th>
                            <th className="is-center">Copy</th>
                            <th className="is-center">Chuột phải</th>
                            <th className="is-center">Fullscreen</th>
                            <th className="is-center">Mất tín hiệu</th>
                            <th className="is-center">Thiết bị</th>
                            <th className="is-center">Mức vi phạm</th>
                            <th className="is-right">Hồ sơ</th>
                        </tr>
                    </thead>
                    <tbody>
                        {pagedAttempts.map((attempt, index) => {
                            const rowIndex = (safePage - 1) * SECURITY_PAGE_SIZE + index + 1;
                            const examSetCode = attempt.examSetCode || attempt.exam_set_code || null;
                            return (
                                <tr key={attempt.attemptId}>
                                    <td className="is-center" style={{ fontWeight: 700, color: '#64748b' }}>
                                        {rowIndex}
                                    </td>
                                    <td className="teacher-security-student-cell">
                                        <strong>{attempt.studentName}</strong>
                                        <small>
                                            {attempt.studentCode ? `MSSV: ${attempt.studentCode} • ` : ''}
                                            {attempt.studentEmail}
                                        </small>
                                    </td>
                                    <td className="is-center">
                                        {examSetCode ? (
                                            <span className="teacher-exam-set-badge">{examSetCode}</span>
                                        ) : (
                                            <span style={{ color: '#94a3b8', fontSize: '0.78rem' }}>—</span>
                                        )}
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
                                            <span>Nhật ký</span>
                                        </button>
                                    </td>
                                </tr>
                            );
                        })}
                        {filteredAttempts.length === 0 && (
                            <tr>
                                <td colSpan="13">
                                    <TeacherState icon={ShieldAlert} title="Chưa có dữ liệu phù hợp" description="Thử đổi bộ lọc hoặc chờ sinh viên nộp bài." />
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>

                {filteredAttempts.length > SECURITY_PAGE_SIZE && (
                    <div className="teacher-report-pagination">
                        <span className="teacher-report-pagination__info">
                            Hiển thị {(safePage - 1) * SECURITY_PAGE_SIZE + 1}–{Math.min(safePage * SECURITY_PAGE_SIZE, filteredAttempts.length)} / {filteredAttempts.length} phiên thi
                        </span>
                        <button
                            type="button"
                            disabled={safePage <= 1}
                            onClick={() => setPage((p) => Math.max(1, p - 1))}
                            aria-label="Trang trước"
                        >
                            <ChevronLeft size={14} />
                        </button>
                        <span className="is-active">{safePage} / {totalPages}</span>
                        <button
                            type="button"
                            disabled={safePage >= totalPages}
                            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                            aria-label="Trang sau"
                        >
                            <ChevronRight size={14} />
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}
