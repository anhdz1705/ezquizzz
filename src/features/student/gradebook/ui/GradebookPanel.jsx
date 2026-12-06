import { useCallback, useEffect, useMemo, useState } from 'react';
import {
    Award,
    Ban,
    BarChart3,
    BookOpen,
    ChevronDown,
    ChevronRight,
    Clock,
    Eye,
    FileCheck2,
    GraduationCap,
    Layers,
    RefreshCw,
    Search,
    X,
} from 'lucide-react';
import { getCachedStudentGradebookData, getStudentGradebook } from '../api/gradebookApi';
import CourseGradebookDetailModal from './CourseGradebookDetailModal';
import OverviewMetric from '@/features/student/dashboard-overview/ui/OverviewMetric';
import './Gradebook.css';

// Bộ nhớ đệm bảng điểm theo phiên sinh viên để chuyển qua lại giữa các tab mượt tức thì
const gradebookCache = new Map();

function formatDurationSeconds(value) {
    if (value === null || value === undefined || value === '') return null;
    const totalSeconds = Math.max(0, Math.floor(Number(value) || 0));
    if (totalSeconds < 60) return `${totalSeconds} giây`;
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    if (hours > 0) {
        return `${hours} giờ${minutes ? ` ${minutes} phút` : ''}`;
    }
    return `${minutes} phút${seconds ? ` ${seconds} giây` : ''}`;
}

function formatSubmittedAt(value) {
    if (!value) return null;
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return null;
    return d.toLocaleString('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
}

function getCourseExams(course, historyByAttemptId = new Map()) {
    const raw = Array.isArray(course?.exams)
        ? course.exams
        : (Array.isArray(course?.components) ? course.components : []);
    return raw.map((item, idx) => {
        const matchedHistory = item?.attemptId ? historyByAttemptId.get(String(item.attemptId)) : null;
        const score10 = item?.score10 !== null && item?.score10 !== undefined ? Number(item.score10) : null;
        const classAverageScore10 = item?.classAverageScore10 !== null && item?.classAverageScore10 !== undefined
            ? Number(item.classAverageScore10)
            : (course?.classAverageScore10 !== null && course?.classAverageScore10 !== undefined
                ? Number(course.classAverageScore10)
                : null);
        const scorePercent = item?.scorePercent !== null && item?.scorePercent !== undefined
            ? Number(item.scorePercent)
            : (score10 !== null ? Math.round(score10 * 100) / 10 : null);
        const timeTakenSeconds = item?.timeTakenSeconds != null
            ? Number(item.timeTakenSeconds)
            : (matchedHistory?.durationSeconds != null ? Number(matchedHistory.durationSeconds) : null);
        const correctAnswers = item?.correctAnswers != null
            ? Number(item.correctAnswers)
            : (matchedHistory?.correctAnswers != null ? Number(matchedHistory.correctAnswers) : null);
        const questionCount = Number(item?.questionCount || matchedHistory?.totalQuestions || 0);
        const canReviewAnswers = item?.canReviewAnswers !== undefined
            ? Boolean(item.canReviewAnswers)
            : Boolean(item?.attemptId && score10 !== null && matchedHistory?.canReviewAnswers !== false);
        const componentWeight = item?.componentWeight ?? item?.weight ?? null;

        return {
            ...item,
            quizId: item?.quizId || item?.componentId || idx + 1,
            displayTitle: item?.quizTitle || item?.name || `Bài thi #${idx + 1}`,
            componentWeight: componentWeight != null ? Number(componentWeight) : null,
            score10,
            classAverageScore10,
            scorePercent,
            isAssessed: score10 !== null,
            timeTakenSeconds,
            correctAnswers,
            questionCount,
            canReviewAnswers,
        };
    });
}

export default function GradebookPanel({ user, history = null, navigate = null }) {
    const cacheKey = String(user?.id || user?.email || 'current');
    const [gradebookData, setGradebookData] = useState(
        () => gradebookCache.get(cacheKey) || getCachedStudentGradebookData() || null
    );
    const [loading, setLoading] = useState(
        () => !gradebookCache.has(cacheKey) && !getCachedStudentGradebookData()
    );
    const [error, setError] = useState('');
    const [search, setSearch] = useState('');
    const [courseFilter, setCourseFilter] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [semesterFilter, setSemesterFilter] = useState('');
    const [selectedCourse, setSelectedCourse] = useState(null);
    const [collapsedCourseIds, setCollapsedCourseIds] = useState({});

    const historyByAttemptId = useMemo(() => {
        const map = new Map();
        const list = Array.isArray(history?.data) ? history.data : [];
        list.forEach((item) => {
            const key = item?.attemptId ?? item?.id;
            if (key != null) map.set(String(key), item);
        });
        return map;
    }, [history]);

    const toggleCourseCollapse = useCallback((courseId) => {
        setCollapsedCourseIds((prev) => ({
            ...prev,
            [courseId]: !prev[courseId],
        }));
    }, []);

    const loadGradebook = useCallback(async () => {
        if (!gradebookCache.has(cacheKey)) {
            setLoading(true);
        }
        setError('');
        try {
            const res = await getStudentGradebook();
            const nextData = res?.data || null;
            if (nextData) {
                gradebookCache.set(cacheKey, nextData);
            }
            setGradebookData(nextData);
        } catch (err) {
            setError(err.message || 'Không thể tải bảng điểm bài thi.');
        } finally {
            setLoading(false);
        }
    }, [cacheKey]);

    useEffect(() => {
        const cached = gradebookCache.get(cacheKey);
        if (cached) {
            setGradebookData(cached);
            setLoading(false);
        }
        loadGradebook();
    }, [cacheKey, loadGradebook]);

    const summary = useMemo(() => gradebookData?.summary || {}, [gradebookData]);
    const studentIdentity = useMemo(() => ({
        ...(user || {}),
        ...(gradebookData?.student || {}),
    }), [gradebookData?.student, user]);
    const courses = useMemo(() => gradebookData?.courses || [], [gradebookData]);

    const semesterList = useMemo(() => {
        const map = new Map();
        courses.forEach((c) => {
            const key = c.semesterCode || c.semesterName || 'HK1 - 2026-2027';
            const label = c.semesterName || c.semesterCode || 'HK1 - 2026-2027';
            if (!map.has(key)) map.set(key, label);
        });
        return Array.from(map.entries()).map(([value, label]) => ({ value, label }));
    }, [courses]);

    const summaryStatsMeta = useMemo(() => {
        let totalExams = 0;
        let completedExamsCount = 0;
        let scoreSum10 = 0;
        let highestScore10 = null;
        let totalCredits = 0;

        courses.forEach((c) => {
            totalCredits += Number(c.credits || 0);
            const exams = getCourseExams(c, historyByAttemptId);
            exams.forEach((ex) => {
                totalExams += 1;
                if (ex.score10 !== null) {
                    completedExamsCount += 1;
                    scoreSum10 += ex.score10;
                    if (highestScore10 === null || ex.score10 > highestScore10) {
                        highestScore10 = ex.score10;
                    }
                }
            });
        });

        const averageExamScore10 = completedExamsCount > 0
            ? Math.round((scoreSum10 / completedExamsCount) * 10) / 10
            : null;

        return {
            totalExams: summary.totalExams ?? totalExams,
            completedExamsCount: summary.completedExamsCount ?? completedExamsCount,
            averageExamScore10,
            highestExamScore10: summary.highestExamScore10 !== undefined ? summary.highestExamScore10 : highestScore10,
            totalCourses: courses.length,
            totalCredits,
        };
    }, [courses, historyByAttemptId, summary]);

    const filteredCoursesWithExams = useMemo(() => {
        const q = search.trim().toLowerCase();
        return courses
            .map((c) => {
                const semKey = c.semesterCode || c.semesterName || 'HK1 - 2026-2027';
                if (semesterFilter && semKey !== semesterFilter) return null;
                if (courseFilter && String(c.courseId) !== String(courseFilter)) return null;

                const courseMatched = !q
                    || c.courseCode?.toLowerCase().includes(q)
                    || c.classCode?.toLowerCase().includes(q)
                    || c.courseName?.toLowerCase().includes(q);

                const exams = getCourseExams(c, historyByAttemptId).filter((ex) => {
                    const examSearchMatched = courseMatched
                        || ex.displayTitle?.toLowerCase().includes(q)
                        || ex.componentName?.toLowerCase().includes(q)
                        || ex.examSetCode?.toLowerCase().includes(q);
                    if (!examSearchMatched) return false;
                    if (statusFilter === 'graded') return ex.isAssessed;
                    if (statusFilter === 'pending_release') return !ex.isAssessed && Boolean(ex.isPendingRelease);
                    if (statusFilter === 'not_taken') return !ex.isAssessed && !ex.isPendingRelease;
                    return true;
                });

                if (exams.length === 0 && (q || statusFilter)) return null;
                return {
                    ...c,
                    filteredExams: exams,
                };
            })
            .filter(Boolean);
    }, [courseFilter, courses, historyByAttemptId, search, semesterFilter, statusFilter]);

    const totalVisibleExamsCount = useMemo(
        () => filteredCoursesWithExams.reduce((sum, c) => sum + c.filteredExams.length, 0),
        [filteredCoursesWithExams]
    );

    const clearFilters = () => {
        setSearch('');
        setCourseFilter('');
        setStatusFilter('');
        setSemesterFilter('');
    };

    const hasFilters = Boolean(search || courseFilter || statusFilter || semesterFilter);

    return (
        <div className="student-view student-gradebook-view">
            {/* Page Header */}
            <header className="student-page-head">
                <span className="student-page-head__icon" aria-hidden="true">
                    <Award size={16} />
                </span>
                <div className="student-page-head__copy">
                    <h1>Bảng điểm &amp; Lịch sử bài thi</h1>
                    <p>Theo dõi điểm số từng bài kiểm tra, mã đề, số câu đúng, thời gian nộp, điểm tổng hợp học phần và xem lại đáp án chi tiết.</p>
                </div>
            </header>

            {error && (
                <div style={{ padding: '10px 14px', borderRadius: 8, background: '#fee2e2', border: '1px solid #fca5a5', color: '#991b1b', fontSize: 13 }}>
                    {error}
                </div>
            )}

            {/* 4 thẻ KPI đồng bộ theo chuẩn OverviewMetric của Dashboard Sinh viên */}
            <div className="student-overview-metrics student-overview-metrics--4" aria-label="Tóm tắt bảng điểm học tập">
                <OverviewMetric
                    icon={FileCheck2}
                    label="Bài thi đã có điểm"
                    value={`${summaryStatsMeta.completedExamsCount} / ${summaryStatsMeta.totalExams}`}
                    hint={
                        summaryStatsMeta.pendingReleaseCount > 0
                            ? `${summaryStatsMeta.pendingReleaseCount} bài chờ công bố`
                            : summaryStatsMeta.totalExams > summaryStatsMeta.completedExamsCount
                                ? `Còn ${summaryStatsMeta.totalExams - summaryStatsMeta.completedExamsCount} bài chưa thi`
                                : summaryStatsMeta.totalExams > 0
                                    ? 'Đã hoàn thành tất cả'
                                    : 'Chưa có bài thi'
                    }
                    tone="blue"
                />

                <OverviewMetric
                    icon={BarChart3}
                    label="Điểm TB các bài thi"
                    value={
                        summaryStatsMeta.averageExamScore10 != null
                            ? `${Number(summaryStatsMeta.averageExamScore10).toFixed(1)} / 10`
                            : '—'
                    }
                    hint={
                        summaryStatsMeta.averageExamScore10 != null
                            ? 'Trung bình các bài đã công bố'
                            : 'Chưa có bài thi công bố điểm'
                    }
                    tone="green"
                />

                <OverviewMetric
                    icon={Award}
                    label="Điểm bài thi cao nhất"
                    value={
                        summaryStatsMeta.highestExamScore10 != null
                            ? `${Number(summaryStatsMeta.highestExamScore10).toFixed(1)} / 10`
                            : '—'
                    }
                    hint={
                        summaryStatsMeta.highestExamScore10 != null
                            ? 'Thành tích tốt nhất học kỳ'
                            : 'Cập nhật ngay khi có điểm'
                    }
                    tone="amber"
                />

                <OverviewMetric
                    icon={GraduationCap}
                    label="Học phần tham gia"
                    value={summaryStatsMeta.totalCourses}
                    hint={
                        summaryStatsMeta.totalCredits > 0
                            ? `Tổng ${summaryStatsMeta.totalCredits} tín chỉ đang học`
                            : 'Đang ghi danh trong học kỳ'
                    }
                    tone="violet"
                />
            </div>

            {/* Thanh bộ lọc gọn trên 1 dòng */}
            <div className="student-gradebook-filterbar" aria-label="Bộ lọc bảng điểm bài thi">
                <label className="student-search student-gradebook-filterbar__search">
                    <Search size={15} aria-hidden="true" />
                    <input
                        type="search"
                        placeholder="Nhập tên bài thi, mã đề, mã môn hoặc lớp..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        aria-label="Tìm kiếm theo bài thi hoặc học phần"
                    />
                </label>

                <select
                    className="student-gradebook-filterbar__select"
                    value={courseFilter}
                    onChange={(e) => setCourseFilter(e.target.value)}
                    aria-label="Lọc theo học phần"
                >
                    <option value="">Tất cả học phần ({courses.length})</option>
                    {courses.map((c) => (
                        <option key={c.courseId} value={c.courseId}>
                            [{c.courseCode}] {c.courseName}
                        </option>
                    ))}
                </select>

                <select
                    className="student-gradebook-filterbar__select"
                    value={semesterFilter}
                    onChange={(e) => setSemesterFilter(e.target.value)}
                    aria-label="Lọc theo học kỳ"
                >
                    <option value="">Tất cả học kỳ ({semesterList.length || 1})</option>
                    {semesterList.map((sem) => (
                        <option key={sem.value} value={sem.value}>
                            {sem.label}
                        </option>
                    ))}
                </select>

                <select
                    className="student-gradebook-filterbar__select"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    aria-label="Lọc theo trạng thái bài thi"
                >
                    <option value="">Tất cả trạng thái</option>
                    <option value="graded">Đã có điểm</option>
                    <option value="pending_release">Chờ công bố</option>
                    <option value="not_taken">Chưa thi</option>
                </select>

                {hasFilters && (
                    <button
                        type="button"
                        className="student-history-collapse-btn"
                        onClick={clearFilters}
                        title="Xóa các bộ lọc"
                    >
                        <X size={13} />
                        <span>Xóa lọc</span>
                    </button>
                )}

                <span className="student-gradebook-filterbar__count">
                    {filteredCoursesWithExams.length} môn · {totalVisibleExamsCount} bài thi
                </span>
            </div>

            {loading && !gradebookData ? (
                <div className="student-history-card" style={{ padding: '44px 16px', textAlign: 'center', color: '#64748b', fontSize: 12 }}>
                    <RefreshCw size={22} className="teacher-spin" style={{ margin: '0 auto 10px' }} />
                    <div>Đang nạp bảng điểm &amp; lịch sử bài thi...</div>
                </div>
            ) : filteredCoursesWithExams.length === 0 ? (
                <div className="student-gradebook-empty">
                    <BookOpen size={36} className="student-gradebook-empty__icon" />
                    <h4>Chưa tìm thấy bài thi hoặc học phần phù hợp</h4>
                    <p>Thử đổi điều kiện tìm kiếm hoặc bạn chưa được ghi danh vào lớp học phần nào trong học kỳ này.</p>
                    {hasFilters && (
                        <button type="button" className="student-gradebook-btn-reset" onClick={clearFilters}>
                            Xóa bộ lọc
                        </button>
                    )}
                </div>
            ) : (
                <div className="student-history-card student-gradebook-card" aria-label="Bảng điểm theo từng bài thi">
                    {filteredCoursesWithExams.map((c) => {
                        const displayClassCode = c.classCode && c.classCode !== 'Lớp học phần'
                            ? c.classCode
                            : c.courseCode;
                        const isCollapsed = Boolean(collapsedCourseIds[c.courseId]);

                        return (
                            <div key={c.courseId} className="student-history-course-group">
                                <div className="student-history-course-banner student-gradebook-course-banner">
                                    <button
                                        type="button"
                                        className="student-history-course-banner__toggle"
                                        onClick={() => toggleCourseCollapse(c.courseId)}
                                        aria-expanded={!isCollapsed}
                                    >
                                        <span className="student-history-course-banner__chevron">
                                            {isCollapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
                                        </span>
                                        <span className="student-history-course-banner__code gradebook-code-pill">{c.courseCode}</span>
                                        <strong className="student-history-course-banner__name">{c.courseName}</strong>
                                        <span className="student-history-course-pill">
                                            Lớp {displayClassCode}
                                        </span>
                                        {c.credits != null && (
                                            <span className="gradebook-credits-pill">{c.credits} TC</span>
                                        )}
                                        {(c.isBanned || c.enrollmentStatus === 'banned') && (
                                            <span
                                                title={c.banReason ? `Lý do cấm thi: ${c.banReason}` : 'Bạn đang bị cấm thi tại lớp học phần này'}
                                                style={{
                                                    display: 'inline-flex',
                                                    alignItems: 'center',
                                                    gap: 4,
                                                    padding: '2px 8px',
                                                    borderRadius: 999,
                                                    fontSize: 11,
                                                    fontWeight: 700,
                                                    background: '#fef2f2',
                                                    color: '#dc2626',
                                                    border: '1px solid #fecaca',
                                                }}
                                            >
                                                <Ban size={11} />
                                                Cấm thi{c.banReason ? `: ${c.banReason}` : ''}
                                            </span>
                                        )}
                                    </button>
                                    {c.weightedCourseScore10 != null && (() => {
                                        const isPartialWeight = c.assessedWeightPercent != null
                                            ? Number(c.assessedWeightPercent) < 99.99
                                            : Boolean(c.isPartialCourseWeight);
                                        return (
                                            <div className="student-gradebook-course-banner__right">
                                                <div
                                                    className="student-gradebook-weighted-pill is-academic"
                                                    title={isPartialWeight
                                                        ? `Điểm tạm tính theo trọng số các thành phần đã chấm (${c.assessedWeightPercent ?? 0}% / 100% học phần)`
                                                        : 'Điểm tổng hợp theo trọng số thành phần (100% học phần)'}
                                                >
                                                    <span>
                                                        {isPartialWeight ? 'Tạm tính' : 'Tổng hợp'}: {Number(c.weightedCourseScore10).toFixed(1)}/10
                                                    </span>
                                                    <small>· {c.assessedWeightPercent}% HP</small>
                                                </div>
                                            </div>
                                        );
                                    })()}
                                </div>

                                {!isCollapsed && (c.filteredExams.length === 0 ? (
                                    <div style={{ textAlign: 'center', color: '#64748b', padding: '14px', fontSize: '11.5px' }}>
                                        Học phần này hiện chưa có bài thi nào được tổ chức.
                                    </div>
                                ) : (
                                    <>
                                        <div className="student-history-head student-gradebook-head">
                                            <span style={{ textAlign: 'center' }}>STT</span>
                                            <span>Bài thi &amp; Thành phần</span>
                                            <span style={{ textAlign: 'center' }}>Mã đề</span>
                                            <span style={{ textAlign: 'center' }}>Số câu đúng</span>
                                            <span style={{ textAlign: 'center' }}>Thời gian &amp; Nộp</span>
                                            <span style={{ textAlign: 'center' }}>Điểm (/10)</span>
                                            <span style={{ textAlign: 'center' }}>Thao tác</span>
                                        </div>
                                        {c.filteredExams.map((exam, idx) => {
                                            const scorePct = exam.scorePercent != null
                                                ? Number(exam.scorePercent)
                                                : (exam.score10 != null ? Number(exam.score10) * 10 : 0);
                                            const scoreTone = scorePct >= 80 ? 'high' : scorePct >= 50 ? 'medium' : 'low';
                                            const durationText = formatDurationSeconds(exam.timeTakenSeconds);
                                            const submittedText = formatSubmittedAt(exam.submittedAt);
                                            const canOpenReview = Boolean(exam.attemptId && exam.canReviewAnswers !== false && navigate);
                                            const deltaVsClass = exam.score10 != null && exam.classAverageScore10 != null
                                                ? Math.round((exam.score10 - exam.classAverageScore10) * 10) / 10
                                                : null;

                                            return (
                                                <div key={`${c.courseId}_${exam.quizId}_${idx}`} className="student-history-row student-gradebook-grid-row">
                                                    <span className="student-history-stt" data-label="STT">
                                                        {idx + 1}
                                                    </span>

                                                    <div className="student-history-title">
                                                        <strong
                                                            style={{ cursor: 'pointer' }}
                                                            onClick={() => setSelectedCourse(c)}
                                                        >
                                                            {exam.displayTitle}
                                                        </strong>
                                                        <div className="gradebook-exam-meta-line">
                                                            {exam.componentName && (
                                                                <span className="gradebook-exam-comp-tag">
                                                                    <Layers size={10} />
                                                                    {exam.componentName}
                                                                    {exam.componentWeight != null ? ` (${Number(exam.componentWeight).toFixed(0)}%)` : ''}
                                                                    {exam.isFinalExam ? ' · KTHP' : ''}
                                                                </span>
                                                            )}
                                                            {deltaVsClass !== null && (
                                                                <span className={`gradebook-delta-pill ${deltaVsClass >= 0 ? 'is-up' : 'is-down'}`}>
                                                                    {deltaVsClass > 0 ? `+${deltaVsClass.toFixed(1)}` : deltaVsClass.toFixed(1)} so với TB lớp
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>

                                                    <span data-label="Mã đề" className="gradebook-cell-center">
                                                        {exam.examSetCode ? (
                                                            <span className="gradebook-examset-pill">{exam.examSetCode}</span>
                                                        ) : (
                                                            <span className="gradebook-null">—</span>
                                                        )}
                                                    </span>

                                                    <span data-label="Số câu đúng" className="gradebook-cell-center">
                                                        {exam.correctAnswers != null && exam.questionCount > 0 ? (
                                                            <strong className="gradebook-correct-pill">
                                                                {exam.correctAnswers}/{exam.questionCount} câu
                                                            </strong>
                                                        ) : (
                                                            <span className="gradebook-null">—</span>
                                                        )}
                                                    </span>

                                                    <div data-label="Thời gian & Nộp" className="gradebook-time-stack">
                                                        {durationText ? (
                                                            <span className="gradebook-duration-text">{durationText}</span>
                                                        ) : (
                                                            <span className="gradebook-null">—</span>
                                                        )}
                                                        {submittedText && (
                                                            <span className="gradebook-exam-submitted">
                                                                <Clock size={10} />
                                                                {submittedText}
                                                            </span>
                                                        )}
                                                    </div>

                                                    <div data-label="Điểm (/10)" className={`student-history-score is-${exam.score10 != null ? scoreTone : 'pending'}`}>
                                                        {exam.score10 != null ? (
                                                            <>
                                                                <strong>{Number(exam.score10).toFixed(1)}/10</strong>
                                                                <span aria-hidden="true">
                                                                    <i style={{ width: `${Math.min(Math.max(scorePct, 0), 100)}%` }} />
                                                                </span>
                                                            </>
                                                        ) : exam.isPendingRelease ? (
                                                            <span className="student-status student-status--pending">
                                                                Chờ công bố
                                                            </span>
                                                        ) : (
                                                            <span className="student-status student-status--not-taken">
                                                                Chưa thi
                                                            </span>
                                                        )}
                                                    </div>

                                                    <div className="student-history-review-cell gradebook-row-action-group" data-label="Thao tác">
                                                        {canOpenReview && (
                                                            <button
                                                                type="button"
                                                                className="gradebook-row-btn gradebook-row-btn--review"
                                                                title="Xem chi tiết từng câu đúng/sai và đáp án bài làm"
                                                                onClick={() => navigate(`/quiz/${exam.quizId}/result/${exam.attemptId}`)}
                                                            >
                                                                <FileCheck2 size={13} />
                                                                <span>Xem bài</span>
                                                            </button>
                                                        )}
                                                        <button
                                                            type="button"
                                                            className="gradebook-row-btn gradebook-row-btn--detail"
                                                            title="Xem chi tiết bảng điểm học phần và in phiếu điểm"
                                                            aria-label="Chi tiết"
                                                            onClick={() => setSelectedCourse(c)}
                                                        >
                                                            <Eye size={13} />
                                                            <span>Chi tiết</span>
                                                        </button>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </>
                                ))}
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Modal Chi Tiết Học Phần (Bảng điểm từng bài thi & Phân tích / Dự báo điểm) */}
            <CourseGradebookDetailModal
                course={selectedCourse}
                student={studentIdentity}
                isOpen={Boolean(selectedCourse)}
                onClose={() => setSelectedCourse(null)}
                navigate={navigate}
            />
        </div>
    );
}
