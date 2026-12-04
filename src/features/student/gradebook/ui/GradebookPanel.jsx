import { useCallback, useEffect, useMemo, useState } from 'react';
import {
    Award,
    BookOpen,
    CheckCircle2,
    ChevronDown,
    ChevronRight,
    Clock,
    Eye,
    FileCheck2,
    Layers,
    RefreshCw,
    Search,
    TrendingUp,
    X,
} from 'lucide-react';
import { getCachedStudentGradebookData, getStudentGradebook } from '../api/gradebookApi';
import CourseGradebookDetailModal from './CourseGradebookDetailModal';
import './Gradebook.css';

// Bộ nhớ đệm bảng điểm theo phiên sinh viên để chuyển qua lại giữa các tab mượt tức thì
const gradebookCache = new Map();

const RUBRIC_BADGE_TONES = {
    danger: { bg: '#fef2f2', color: '#dc2626', border: '#fecaca' },
    warning: { bg: '#fffbeb', color: '#d97706', border: '#fde68a' },
    info: { bg: '#eff6ff', color: '#2563eb', border: '#bfdbfe' },
    success: { bg: '#ecfdf5', color: '#059669', border: '#a7f3d0' },
};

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

function deriveFallbackExamRubric(score10) {
    if (score10 === null || score10 === undefined) return null;
    const s = Number(score10);
    if (!Number.isFinite(s)) return null;
    if (s >= 8.5) return { level: 4, label: 'Mức 4 - Giỏi / Xuất sắc', tone: 'success' };
    if (s >= 7.0) return { level: 3, label: 'Mức 3 - Khá / Đạt chuẩn', tone: 'info' };
    if (s >= 5.0) return { level: 2, label: 'Mức 2 - Đạt yêu cầu', tone: 'warning' };
    return { level: 1, label: 'Mức 1 - Chưa đạt', tone: 'danger' };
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
        const isPassed = item?.isPassed !== undefined
            ? Boolean(item.isPassed)
            : (score10 !== null ? score10 >= 5.0 : false);
        const rubricEvaluation = item?.rubricEvaluation || deriveFallbackExamRubric(score10);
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
        return {
            ...item,
            quizId: item?.quizId || item?.componentId || idx + 1,
            displayTitle: item?.quizTitle || item?.name || `Bài thi #${idx + 1}`,
            score10,
            classAverageScore10,
            scorePercent,
            isPassed,
            isAssessed: score10 !== null,
            rubricEvaluation,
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
        let passedExamsCount = 0;
        let highestScore10 = null;

        courses.forEach((c) => {
            const exams = getCourseExams(c, historyByAttemptId);
            exams.forEach((ex) => {
                totalExams += 1;
                if (ex.score10 !== null) {
                    completedExamsCount += 1;
                    if (ex.isPassed) passedExamsCount += 1;
                    if (highestScore10 === null || ex.score10 > highestScore10) {
                        highestScore10 = ex.score10;
                    }
                }
            });
        });

        return {
            totalExams: summary.totalExams ?? totalExams,
            completedExamsCount: summary.completedExamsCount ?? completedExamsCount,
            passedExamsCount: summary.passedExamsCount ?? passedExamsCount,
            highestExamScore10: summary.highestExamScore10 !== undefined ? summary.highestExamScore10 : highestScore10,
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
                        || ex.componentName?.toLowerCase().includes(q);
                    if (!examSearchMatched) return false;
                    if (statusFilter === 'passed') return ex.isAssessed && ex.isPassed;
                    if (statusFilter === 'failed') return ex.isAssessed && !ex.isPassed;
                    if (statusFilter === 'pending') return !ex.isAssessed;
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
            {/* Page Header — 1 màn hình thống nhất Bảng điểm, Lịch sử làm bài & CLO */}
            <header className="student-page-head">
                <span className="student-page-head__icon" aria-hidden="true">
                    <Award size={16} />
                </span>
                <div className="student-page-head__copy">
                    <h1>Bảng điểm Bài thi &amp; Chuẩn đầu ra (CLO)</h1>
                    <p>Theo dõi điểm số, số câu đúng, thời gian làm bài, xem lại đáp án chi tiết và mức đạt CLO trên một bảng thống nhất.</p>
                </div>
            </header>

            {/* Error Message */}
            {error && (
                <div style={{ padding: '10px 14px', borderRadius: 8, background: '#fee2e2', border: '1px solid #fca5a5', color: '#991b1b', fontSize: 13 }}>
                    {error}
                </div>
            )}

            {/* KPI Metric Strip — Trên có tiêu đề, dưới chỉ hiển thị số đồng bộ toàn hệ thống */}
            <div className="student-stat-strip student-history-stats student-gradebook-stats" aria-label="Tóm tắt bảng điểm bài thi">
                <div className="student-stat-card student-stat-card--blue">
                    <div className="student-stat-card__main">
                        <span>Bài thi đã có điểm</span>
                        <strong>{summaryStatsMeta.completedExamsCount}</strong>
                    </div>
                    <span className="student-stat-card__icon"><FileCheck2 size={18} /></span>
                </div>

                <div className="student-stat-card student-stat-card--green">
                    <div className="student-stat-card__main">
                        <span>Bài thi đạt yêu cầu</span>
                        <strong>{summaryStatsMeta.passedExamsCount} / {summaryStatsMeta.completedExamsCount}</strong>
                    </div>
                    <span className="student-stat-card__icon"><CheckCircle2 size={18} /></span>
                </div>

                <div className="student-stat-card student-stat-card--amber">
                    <div className="student-stat-card__main">
                        <span>Điểm bài thi cao nhất</span>
                        <strong>
                            {summaryStatsMeta.highestExamScore10 != null
                                ? `${Number(summaryStatsMeta.highestExamScore10).toFixed(1)} / 10`
                                : '—'}
                        </strong>
                    </div>
                    <span className="student-stat-card__icon"><Award size={18} /></span>
                </div>

                <div className="student-stat-card student-stat-card--violet">
                    <div className="student-stat-card__main">
                        <span>Mức độ đạt chuẩn CLO</span>
                        <strong>{summary.overallAttainmentRate ?? 0}%</strong>
                    </div>
                    <span className="student-stat-card__icon"><TrendingUp size={18} /></span>
                </div>
            </div>

            {/* Thanh bộ lọc gọn trên 1 dòng duy nhất */}
            <div className="student-gradebook-filterbar" aria-label="Bộ lọc bảng điểm bài thi">
                <label className="student-search student-gradebook-filterbar__search">
                    <Search size={15} aria-hidden="true" />
                    <input
                        type="search"
                        placeholder="Nhập tên bài thi, mã môn hoặc lớp học phần..."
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
                    aria-label="Lọc theo kết quả bài thi"
                >
                    <option value="">Tất cả kết quả</option>
                    <option value="passed">Đạt yêu cầu</option>
                    <option value="failed">Chưa đạt</option>
                    <option value="pending">Chưa thi / Chờ điểm</option>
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
                    <div>Đang nạp bảng điểm bài thi &amp; chuẩn đầu ra...</div>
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
                                    </button>
                                    {c.weightedCourseScore10 != null && (
                                        <div className="student-gradebook-course-banner__right">
                                            <div
                                                className={`student-gradebook-weighted-pill ${c.weightedPassed ? 'is-pass' : 'is-fail'}`}
                                                title={c.isPartialCourseWeight
                                                    ? `Điểm tạm tính theo trọng số các thành phần đã chấm (${c.assessedWeightPercent}% / ${c.managedWeightPercent}% hệ thống)`
                                                    : `Điểm tổng hợp theo trọng số thành phần (${c.assessedWeightPercent}% / 100%)`}
                                            >
                                                <span>
                                                    {c.isPartialCourseWeight ? 'Tạm tính' : 'Tổng hợp'}: {Number(c.weightedCourseScore10).toFixed(1)}/10
                                                    {c.weightedLetterGrade ? ` (${c.weightedLetterGrade})` : ''}
                                                </span>
                                                <small>· {c.assessedWeightPercent}% HP</small>
                                            </div>
                                        </div>
                                    )}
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
                                            <span style={{ textAlign: 'center' }}>Số câu đúng</span>
                                            <span style={{ textAlign: 'center' }}>Thời gian làm</span>
                                            <span>Điểm (/10)</span>
                                            <span>Xếp loại</span>
                                            <span>Trạng thái</span>
                                            <span style={{ textAlign: 'right' }}>Thao tác</span>
                                        </div>
                                        {c.filteredExams.map((exam, idx) => {
                                            const rEval = exam.rubricEvaluation;
                                            const rTone = rEval
                                                ? (RUBRIC_BADGE_TONES[rEval.tone] || RUBRIC_BADGE_TONES.info)
                                                : null;
                                            const scorePct = exam.scorePercent != null
                                                ? Number(exam.scorePercent)
                                                : (exam.score10 != null ? Number(exam.score10) * 10 : 0);
                                            const scoreTone = scorePct >= 70 ? 'high' : scorePct >= 40 ? 'medium' : 'low';
                                            const durationText = formatDurationSeconds(exam.timeTakenSeconds);
                                            const submittedText = formatSubmittedAt(exam.submittedAt);
                                            const canOpenReview = Boolean(exam.attemptId && exam.canReviewAnswers !== false && navigate);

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
                                                            {exam.examSetCode && (
                                                                <span className="gradebook-examset-pill">{exam.examSetCode}</span>
                                                            )}
                                                            {submittedText && (
                                                                <span className="gradebook-exam-submitted">
                                                                    <Clock size={10} />
                                                                    {submittedText}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>

                                                    <span data-label="Số câu đúng" className="gradebook-cell-center">
                                                        {exam.correctAnswers != null && exam.questionCount > 0 ? (
                                                            <strong className="gradebook-correct-pill">
                                                                {exam.correctAnswers}/{exam.questionCount} câu
                                                            </strong>
                                                        ) : (
                                                            <span className="gradebook-null">—</span>
                                                        )}
                                                    </span>

                                                    <span data-label="Thời gian làm" className="gradebook-cell-center">
                                                        {durationText ? (
                                                            <span className="gradebook-duration-text">{durationText}</span>
                                                        ) : (
                                                            <span className="gradebook-null">—</span>
                                                        )}
                                                    </span>

                                                    <div data-label="Điểm (/10)" className={`student-history-score is-${exam.score10 != null ? scoreTone : 'pending'}`}>
                                                        <strong>
                                                            {exam.score10 != null ? `${Number(exam.score10).toFixed(1)}/10` : '—'}
                                                        </strong>
                                                        {exam.score10 != null && (
                                                            <span aria-hidden="true">
                                                                <i style={{ width: `${Math.min(Math.max(scorePct, 0), 100)}%` }} />
                                                            </span>
                                                        )}
                                                    </div>

                                                    <div data-label="Xếp loại">
                                                        {rEval && rTone ? (
                                                            <span
                                                                className="gradebook-rubric-pill"
                                                                title={rEval.description || ''}
                                                                style={{
                                                                    background: rTone.bg,
                                                                    color: rTone.color,
                                                                    border: `1px solid ${rTone.border}`,
                                                                }}
                                                            >
                                                                {rEval.label}
                                                            </span>
                                                        ) : (
                                                            <span className="gradebook-null">—</span>
                                                        )}
                                                    </div>

                                                    <div className="student-history-status-cell" data-label="Trạng thái">
                                                        {exam.score10 != null ? (
                                                            <span className={`student-status ${exam.isPassed ? 'student-status--submitted' : 'student-status--failed'}`}>
                                                                {exam.isPassed ? 'Đạt' : 'Chưa đạt'}
                                                            </span>
                                                        ) : exam.isPendingRelease ? (
                                                            <span className="student-status student-status--pending">
                                                                Chờ công bố
                                                            </span>
                                                        ) : (
                                                            <span className="student-status student-status--pending">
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
                                                            title="Xem chi tiết bảng điểm học phần, biểu đồ điểm và chuẩn đầu ra CLO"
                                                            aria-label="Chi tiết"
                                                            onClick={() => setSelectedCourse(c)}
                                                        >
                                                            <Eye size={13} />
                                                            <span>{canOpenReview ? 'CLO' : 'Chi tiết'}</span>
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

            {/* Modal Chi Tiết Học Phần (Bảng điểm từng bài thi & CLO Radar) */}
            <CourseGradebookDetailModal
                course={selectedCourse}
                student={studentIdentity}
                isOpen={Boolean(selectedCourse)}
                onClose={() => setSelectedCourse(null)}
            />
        </div>
    );
}
