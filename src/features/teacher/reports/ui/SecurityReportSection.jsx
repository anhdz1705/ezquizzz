import { useMemo, useState } from 'react';
import { CheckCircle2, ChevronLeft, ChevronRight, Eye, Loader2, Search, ShieldAlert } from 'lucide-react';
import TeacherState from '@/features/teacher/shared/ui/TeacherState';
import { formatDuration } from '@/features/teacher/shared/lib/format';
import ViolationBadge from './ViolationBadge';
import SecurityMetricCard from './SecurityMetricCard';
import { formatScoreOutOf100 } from '../lib/scoreFormat';

const SECURITY_PAGE_SIZE = 15;

function buildBehaviorSignals(attempt) {
    const signals = [];
    const tabSwitches = Number(attempt.tabSwitchCount || 0);
    const copies = Number(attempt.copyCount || 0);
    const rightClicks = Number(attempt.rightClickCount || 0);
    const fullscreenExits = Number(attempt.fullscreenExits || 0);
    const gapSeconds = Number(attempt.presenceGapSeconds || 0) + Number(attempt.currentPresenceGapSeconds || 0);
    const concurrentDevices = Number(attempt.concurrentSessionCount || 0);

    if (tabSwitches > 0) signals.push({ key: 'tab', label: `Rời tab: ${tabSwitches}`, tone: tabSwitches >= 3 ? 'danger' : 'warning' });
    if (fullscreenExits > 0) signals.push({ key: 'fs', label: `Thoát toàn màn hình: ${fullscreenExits}`, tone: fullscreenExits >= 2 ? 'danger' : 'warning' });
    if (copies > 0) signals.push({ key: 'copy', label: `Sao chép: ${copies}`, tone: 'danger' });
    if (rightClicks > 0) signals.push({ key: 'rc', label: `Chuột phải: ${rightClicks}`, tone: 'warning' });
    if (gapSeconds > 0) signals.push({ key: 'gap', label: `Mất kết nối: ${gapSeconds}s`, tone: gapSeconds >= 30 ? 'danger' : 'info' });
    if (concurrentDevices > 0) signals.push({ key: 'dev', label: `Đa thiết bị: ${concurrentDevices}`, tone: 'danger' });

    return signals;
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

                <div className="teacher-security-level-pills" role="tablist" aria-label="Lọc mức độ vi phạm">
                    {levelTabs.map((tab) => (
                        <button
                            key={tab.id}
                            type="button"
                            role="tab"
                            aria-selected={filter === tab.id}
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
            </div>

            <div className="teacher-security-note">
                Hệ thống tự động gom các tín hiệu bất thường (rời tab, thoát toàn màn hình, sao chép, mất kết nối, đa thiết bị) thành thẻ hành vi. Nhấn <strong>Nhật ký</strong> ở từng phiên thi để xem dòng thời gian chi tiết.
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
                            <th>Hành vi ghi nhận</th>
                            <th className="is-center">Mức vi phạm</th>
                            <th className="is-right">Hồ sơ</th>
                        </tr>
                    </thead>
                    <tbody>
                        {pagedAttempts.map((attempt, index) => {
                            const rowIndex = (safePage - 1) * SECURITY_PAGE_SIZE + index + 1;
                            const examSetCode = attempt.examSetCode || attempt.exam_set_code || null;
                            const signals = buildBehaviorSignals(attempt);
                            return (
                                <tr key={attempt.attemptId}>
                                    <td data-label="STT" className="is-center teacher-security-stt-cell">
                                        {rowIndex}
                                    </td>
                                    <td data-label="Sinh viên" className="teacher-security-student-cell">
                                        <strong>{attempt.studentName}</strong>
                                        <small>
                                            {attempt.studentCode ? `MSSV: ${attempt.studentCode} • ` : ''}
                                            {attempt.studentEmail}
                                        </small>
                                    </td>
                                    <td data-label="Mã đề" className="is-center">
                                        {examSetCode ? (
                                            <span className="teacher-exam-set-badge">{examSetCode}</span>
                                        ) : (
                                            <span style={{ color: '#94a3b8', fontSize: '0.78rem' }}>—</span>
                                        )}
                                    </td>
                                    <td data-label="Điểm" className="is-center teacher-security-score">
                                        {formatScoreOutOf100(attempt.score)}
                                    </td>
                                    <td data-label="Thời gian" className="is-center teacher-security-duration">
                                        {formatDuration(attempt.timeSpent)}
                                    </td>
                                    <td data-label="Hành vi ghi nhận" className="teacher-security-signals-cell">
                                        {signals.length > 0 ? (
                                            <div className="teacher-security-signal-list">
                                                {signals.map((sig) => (
                                                    <span
                                                        key={sig.key}
                                                        className={`teacher-security-signal-chip is-${sig.tone}`}
                                                    >
                                                        {sig.label}
                                                    </span>
                                                ))}
                                            </div>
                                        ) : (
                                            <span className="teacher-security-signal-clean">
                                                <CheckCircle2 size={13} aria-hidden="true" />
                                                Không phát hiện
                                            </span>
                                        )}
                                    </td>
                                    <td data-label="Mức vi phạm" className="is-center">
                                        <ViolationBadge level={attempt.violationLevel} />
                                    </td>
                                    <td data-label="Hồ sơ" className="is-right">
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
                                <td colSpan="8">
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
