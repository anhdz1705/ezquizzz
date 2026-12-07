import { useCallback, useMemo, useState } from 'react';
import {
    ChevronDown,
    ChevronRight,
    Eye,
    History,
    Layers,
    Search,
} from 'lucide-react';
import { formatScore10WithMax, safeNumber } from '@/features/student/shared/lib/utils';
import EmptyState from '@/features/student/shared/ui/EmptyState';

function parseHistoryDate(value) {
    const [day, month, year] = String(value || '').split('/').map(Number);
    if (!day || !month || !year) return null;
    const parsed = new Date(year, month - 1, day);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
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

export default function HistoryPanel({ history, navigate, embedded = false }) {
    const historyItems = useMemo(() => history?.data || [], [history?.data]);
    const [keyword, setKeyword] = useState('');
    const [courseFilter, setCourseFilter] = useState('all');
    const [statusFilter, setStatusFilter] = useState('all');
    const [timeFilter, setTimeFilter] = useState('all');
    const [collapsedCourses, setCollapsedCourses] = useState({});

    const courseOptions = useMemo(() => {
        const map = new Map();
        historyItems.forEach((item) => {
            const key = item.courseCode || item.courseName || 'GENERAL';
            if (!map.has(key)) {
                const label = item.courseCode
                    ? `[${item.courseCode}] ${item.courseName || 'Học phần'}`.trim()
                    : (item.courseName || 'Bài thi học phần');
                map.set(key, { key, label });
            }
        });
        return Array.from(map.values());
    }, [historyItems]);

    const visibleHistoryItems = useMemo(() => {
        const normalizedKeyword = keyword.trim().toLocaleLowerCase('vi-VN');
        const now = new Date();
        now.setHours(23, 59, 59, 999);

        return historyItems.filter((item) => {
            const canReview = item.canReviewAnswers !== false;
            const itemCourseKey = item.courseCode || item.courseName || 'GENERAL';
            if (courseFilter !== 'all' && itemCourseKey !== courseFilter) return false;

            const searchable = [item.title, item.courseCode, item.courseName, item.classCode, item.componentName]
                .filter(Boolean)
                .join(' ')
                .toLocaleLowerCase('vi-VN');
            const matchesKeyword = !normalizedKeyword || searchable.includes(normalizedKeyword);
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
    }, [courseFilter, historyItems, keyword, statusFilter, timeFilter]);

    const groupedByCourse = useMemo(() => {
        const groups = [];
        const map = new Map();
        let runningStt = 0;

        visibleHistoryItems.forEach((item) => {
            const key = item.courseCode || item.courseName || 'GENERAL';
            if (!map.has(key)) {
                const group = {
                    key,
                    courseCode: item.courseCode || 'HP',
                    courseName: item.courseName || (item.courseCode ? `Học phần ${item.courseCode}` : 'Bài thi học phần'),
                    classesSet: new Set(),
                    items: [],
                    releasedCount: 0,
                    passedCount: 0,
                    scoreSum: 0,
                };
                map.set(key, group);
                groups.push(group);
            }
            const g = map.get(key);
            runningStt += 1;
            g.items.push({ ...item, _globalStt: runningStt });
            if (item.classCode) g.classesSet.add(item.classCode);
            if (item.canReviewAnswers !== false) {
                g.releasedCount += 1;
                g.scoreSum += safeNumber(item.score);
                if (item.status === 'Đạt') g.passedCount += 1;
            }
        });

        return groups.map((g) => ({
            ...g,
            avgScorePercent: g.releasedCount > 0 ? Math.round(g.scoreSum / g.releasedCount) : null,
            classesList: Array.from(g.classesSet),
        }));
    }, [visibleHistoryItems]);

    const toggleCourseCollapse = useCallback((courseKey) => {
        setCollapsedCourses((prev) => ({
            ...prev,
            [courseKey]: !prev[courseKey],
        }));
    }, []);

    const allCoursesCollapsed = useMemo(() => {
        if (!groupedByCourse.length) return false;
        return groupedByCourse.every((g) => Boolean(collapsedCourses[g.key]));
    }, [collapsedCourses, groupedByCourse]);

    const toggleAllCourses = useCallback(() => {
        if (allCoursesCollapsed) {
            setCollapsedCourses({});
            return;
        }
        const next = {};
        groupedByCourse.forEach((g) => {
            next[g.key] = true;
        });
        setCollapsedCourses(next);
    }, [allCoursesCollapsed, groupedByCourse]);

    return (
        <div className={embedded ? '' : 'student-view'}>
            {!embedded && (
                <header className="student-page-head">
                    <span className="student-page-head__icon" aria-hidden="true">
                        <History size={16} />
                    </span>
                    <div className="student-page-head__copy">
                        <h1>Lịch sử nộp bài</h1>
                        <p>Tra cứu nhật ký thời gian nộp bài, thời lượng hoàn thành và xem lại đáp án chi tiết của từng lượt làm bài.</p>
                    </div>
                </header>
            )}
            {historyItems.length ? (
                <>
                    <div className="student-gradebook-filterbar" aria-label="Công cụ lọc lịch sử">
                        <label className="student-search student-gradebook-filterbar__search">
                            <Search size={15} />
                            <input
                                aria-label="Tìm theo tên bài thi"
                                value={keyword}
                                onChange={(event) => setKeyword(event.target.value)}
                                placeholder="Nhập tên đề, mã môn hoặc lớp..."
                            />
                        </label>
                        <select
                            className="student-gradebook-filterbar__select"
                            aria-label="Lọc theo học phần"
                            value={courseFilter}
                            onChange={(event) => setCourseFilter(event.target.value)}
                        >
                            <option value="all">Tất cả học phần ({courseOptions.length})</option>
                            {courseOptions.map((c) => (
                                <option key={c.key} value={c.key}>{c.label}</option>
                            ))}
                        </select>
                        <select
                            className="student-gradebook-filterbar__select"
                            aria-label="Lọc theo trạng thái"
                            value={statusFilter}
                            onChange={(event) => setStatusFilter(event.target.value)}
                        >
                            <option value="all">Tất cả trạng thái</option>
                            <option value="passed">Đạt</option>
                            <option value="failed">Chưa đạt</option>
                            <option value="pending">Chờ công bố</option>
                        </select>
                        <select
                            className="student-gradebook-filterbar__select"
                            aria-label="Lọc theo thời gian"
                            value={timeFilter}
                            onChange={(event) => setTimeFilter(event.target.value)}
                        >
                            <option value="all">Toàn bộ thời gian</option>
                            <option value="7">7 ngày gần đây</option>
                            <option value="30">30 ngày gần đây</option>
                            <option value="90">90 ngày gần đây</option>
                        </select>
                        {groupedByCourse.length > 1 && (
                            <button
                                type="button"
                                className="student-history-collapse-btn"
                                onClick={toggleAllCourses}
                            >
                                <Layers size={13} />
                                <span>{allCoursesCollapsed ? 'Mở rộng' : 'Thu gọn môn'}</span>
                            </button>
                        )}
                        <span className="student-gradebook-filterbar__count">
                            {groupedByCourse.length} môn · {visibleHistoryItems.length}/{historyItems.length} lượt
                        </span>
                    </div>
                    {visibleHistoryItems.length ? (
                        <div className="student-history-card">
                            {groupedByCourse.map((group) => {
                                const isCollapsed = Boolean(collapsedCourses[group.key]);
                                return (
                                    <div key={group.key} className="student-history-course-group">
                                        <div className="student-history-course-banner">
                                            <button
                                                type="button"
                                                className="student-history-course-banner__toggle"
                                                onClick={() => toggleCourseCollapse(group.key)}
                                                aria-expanded={!isCollapsed}
                                            >
                                                <span className="student-history-course-banner__chevron">
                                                    {isCollapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
                                                </span>
                                                <span className="student-history-course-banner__code">{group.courseCode}</span>
                                                <strong className="student-history-course-banner__name">{group.courseName}</strong>
                                                {group.classesList.length > 0 && (
                                                    <span className="student-history-course-pill">
                                                        Lớp {group.classesList.join(', ')}
                                                    </span>
                                                )}
                                            </button>
                                        </div>

                                        {!isCollapsed && (
                                            <>
                                                <div className="student-history-head">
                                                    <span style={{ textAlign: 'center' }}>STT</span>
                                                    <span>Bài thi</span>
                                                    <span>Ngày nộp</span>
                                                    <span>Điểm (Hệ 10)</span>
                                                    <span>Số câu đúng</span>
                                                    <span>Thời gian làm</span>
                                                    <span>Trạng thái</span>
                                                    <span style={{ textAlign: 'right' }}>Chi tiết</span>
                                                </div>
                                                {group.items.map((item, idxInCourse) => {
                                                    const canReview = item.canReviewAnswers !== false;
                                                    const passed = canReview && item.status === 'Đạt';
                                                    const score = safeNumber(item.score);
                                                    const scoreTone = score >= 70 ? 'high' : score >= 40 ? 'medium' : 'low';
                                                    const subtitleParts = [
                                                        group.classesList.length > 1 && item.classCode ? `Lớp ${item.classCode}` : null,
                                                        item.examSetCode ? `Mã đề ${item.examSetCode}` : null,
                                                    ].filter(Boolean);
                                                    const subtitle = subtitleParts.join(' · ');
                                                    const stt = groupedByCourse.length > 1 ? idxInCourse + 1 : item._globalStt;

                                                    return (
                                                        <div className="student-history-row" key={`${item.attemptId}-${item.id}`}>
                                                            <span className="student-history-stt" data-label="STT">
                                                                {stt}
                                                            </span>
                                                            <div className="student-history-title">
                                                                <strong>{item.title}</strong>
                                                                {subtitle && <small>{subtitle}</small>}
                                                            </div>
                                                            <span data-label="Ngày nộp">{item.date || 'Chưa có dữ liệu'}</span>
                                                            <div data-label="Điểm (Hệ 10)" className={`student-history-score is-${canReview ? scoreTone : 'pending'}`}>
                                                                <strong>{canReview ? formatScore10WithMax(score) : '—'}</strong>
                                                                {canReview && <span aria-hidden="true"><i style={{ width: `${Math.min(Math.max(score, 0), 100)}%` }} /></span>}
                                                            </div>
                                                            <span data-label="Số câu đúng" style={{ fontWeight: 650, color: '#334155' }}>
                                                                {canReview ? `${safeNumber(item.correct)}/${safeNumber(item.total)}` : '—'}
                                                            </span>
                                                            <span
                                                                className="student-history-duration"
                                                                data-label="Thời gian làm"
                                                                title={`Thời gian hoàn thành: ${formatHistoryDuration(item)}`}
                                                            >
                                                                {formatHistoryDuration(item)}
                                                            </span>
                                                            <div className="student-history-status-cell" data-label="Trạng thái">
                                                                <span className={`student-status ${canReview ? (passed ? 'student-status--submitted' : 'student-status--failed') : 'student-status--pending'}`}>
                                                                    {item.status}
                                                                </span>
                                                            </div>
                                                            <div className="student-history-review-cell" data-label="Chi tiết">
                                                                <button
                                                                    type="button"
                                                                    className="student-history-eye-button"
                                                                    title={canReview ? 'Xem kết quả' : 'Xem trạng thái'}
                                                                    aria-label={canReview ? 'Xem kết quả' : 'Xem trạng thái'}
                                                                    onClick={() => navigate(`/quiz/${item.id}/result/${item.attemptId}`)}
                                                                >
                                                                    <Eye size={14} />
                                                                    <span>Xem lại</span>
                                                                </button>
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                            </>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    ) : (
                        <EmptyState icon={Search} title="Không tìm thấy kết quả phù hợp" description="Thử đổi từ khóa, học phần, trạng thái hoặc khoảng thời gian lọc." />
                    )}
                </>
            ) : (
                <EmptyState icon={History} title="Chưa có lịch sử nộp bài" description="Sau khi nộp bài, điểm số hệ 10 và nút xem lại đáp án sẽ hiển thị tại đây." />
            )}
        </div>
    );
}
