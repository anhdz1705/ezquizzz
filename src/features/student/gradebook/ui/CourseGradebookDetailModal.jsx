import { useMemo } from 'react';
import {
    Ban,
    Calendar,
    CheckCircle2,
    Clock,
    GraduationCap,
    Printer,
    School,
    TrendingUp,
    User,
    X,
} from 'lucide-react';
import { printCourseTranscript } from '../lib/printCourseTranscript';

function formatModalDuration(value) {
    if (value === null || value === undefined || value === '') return null;
    const totalSeconds = Math.max(0, Math.floor(Number(value) || 0));
    if (totalSeconds < 60) return `${totalSeconds} giây`;
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    if (hours > 0) return `${hours}g${minutes ? ` ${minutes}p` : ''}`;
    return seconds > 0 ? `${minutes}p ${seconds}s` : `${minutes} phút`;
}

export default function CourseGradebookDetailModal({ course, student, isOpen, onClose, navigate = null }) {
    const exams = useMemo(() => {
        if (!course) return [];
        const raw = Array.isArray(course.exams)
            ? course.exams
            : (Array.isArray(course.components) ? course.components : []);
        return raw.map((item, idx) => ({
            ...item,
            weightVal: Number(item?.componentWeight ?? item?.weight ?? 0),
            displayTitle: item?.quizTitle || item?.name || `Bài thi #${idx + 1}`,
        }));
    }, [course]);

    const summary = useMemo(() => {
        const assessedExams = exams.filter((e) => e?.score10 !== null && e?.score10 !== undefined);
        const highestExamScore10 = assessedExams.length > 0
            ? Math.max(...assessedExams.map((e) => Number(e.score10 || 0))).toFixed(1)
            : null;
        const avgExam10 = assessedExams.length > 0
            ? Math.round((assessedExams.reduce((s, e) => s + Number(e.score10 || 0), 0) / assessedExams.length) * 10) / 10
            : null;
        let totalCorrect = 0;
        let totalQuestions = 0;
        assessedExams.forEach((e) => {
            if (e.correctAnswers != null && Number(e.questionCount || 0) > 0) {
                totalCorrect += Number(e.correctAnswers);
                totalQuestions += Number(e.questionCount);
            }
        });
        const accuracyRate = totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : null;
        const primaryScore10 = course?.weightedCourseScore10 != null
            ? Number(course.weightedCourseScore10)
            : avgExam10;

        return {
            assessedExams,
            highestExamScore10,
            accuracyRate,
            primaryScore10,
        };
    }, [course, exams]);

    if (!isOpen || !course) return null;

    return (
        <div
            className="gradebook-modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-course-title"
            onMouseDown={(e) => e.target === e.currentTarget && onClose()}
        >
            <div className="gradebook-modal-card">
                {/* Header */}
                <div className="gradebook-modal-header">
                    <div className="gradebook-modal-title-group">
                        <span className="gradebook-code-pill gradebook-code-pill--lg">{course.courseCode}</span>
                        <div>
                            <h3 id="modal-course-title">{course.courseName}</h3>
                            <div className="gradebook-modal-submeta">
                                <span><School size={13} /> Lớp {course.classCode}</span>
                                <span><GraduationCap size={13} /> {course.credits} Tín chỉ</span>
                                <span><Calendar size={13} /> {course.semesterName || course.semesterCode}</span>
                                <span><User size={13} /> GV: {course.teacherName}</span>
                            </div>
                        </div>
                    </div>
                    <div className="gradebook-modal-header__actions">
                        <button
                            type="button"
                            className="gradebook-modal-print-btn"
                            onClick={() => printCourseTranscript(course, student)}
                            title="Xuất / In Phiếu Kết quả Học phần này"
                        >
                            <Printer size={14} />
                            <span>In Phiếu điểm</span>
                        </button>
                        <button
                            type="button"
                            className="gradebook-modal-close-btn"
                            onClick={onClose}
                            aria-label="Đóng bảng điểm chi tiết"
                        >
                            <X size={18} />
                        </button>
                    </div>
                </div>

                {/* Modal Header Warning if banned */}
                {(course.isBanned || course.enrollmentStatus === 'banned') && (
                    <div
                        style={{
                            margin: '12px 20px 0',
                            padding: '10px 14px',
                            borderRadius: 10,
                            background: '#fef2f2',
                            border: '1px solid #fecaca',
                            color: '#991b1b',
                            fontSize: 12.5,
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: 8,
                        }}
                    >
                        <Ban size={15} style={{ flexShrink: 0, marginTop: 1 }} />
                        <div>
                            <strong>Trạng thái học vụ tại lớp {course.classCode}: Cấm thi.</strong>{' '}
                            {course.banReason ? `Lý do: ${course.banReason}. ` : ''}
                            Điểm các bài thi đã hoàn thành trước đó vẫn được lưu giữ tại bảng điểm này.
                        </div>
                    </div>
                )}

                {/* 4 KPI Strip tập trung vào dữ liệu bài thi sinh viên */}
                <div className="gradebook-modal-kpi-strip">
                    <div className="gradebook-modal-kpi-item">
                        <small>Tiến độ bài thi</small>
                        <strong className="is-accent">
                            {summary.assessedExams.length} / {exams.length} bài
                        </strong>
                    </div>
                    <div className="gradebook-modal-kpi-item">
                        <small>
                            {course.weightedCourseScore10 != null
                                ? ((course.assessedWeightPercent != null ? Number(course.assessedWeightPercent) < 99.99 : Boolean(course.isPartialCourseWeight))
                                    ? `Điểm tạm tính (${course.assessedWeightPercent ?? 0}% HP)`
                                    : 'Điểm tổng hợp (100% HP)')
                                : 'Điểm TB các bài thi'}
                        </small>
                        <strong className="is-grade">
                            {summary.primaryScore10 != null
                                ? `${Number(summary.primaryScore10).toFixed(1)} / 10`
                                : '—'}
                        </strong>
                    </div>
                    <div className="gradebook-modal-kpi-item">
                        <small>Điểm bài thi cao nhất</small>
                        <strong className="is-label">
                            {summary.highestExamScore10 !== null ? `${summary.highestExamScore10} / 10` : '—'}
                        </strong>
                    </div>
                    <div className="gradebook-modal-kpi-item">
                        <small>Độ chính xác TB</small>
                        <strong className="is-clo">
                            {summary.accuracyRate !== null ? `${summary.accuracyRate}%` : '—'}
                        </strong>
                    </div>
                </div>

                {/* Modal Body: Bảng điểm từng bài thi & Biểu đồ so sánh lớp */}
                <div className="gradebook-modal-body">
                    <div className="gradebook-components-view">
                        <div className="gradebook-subtable-wrap">
                            <table className="gradebook-subtable" aria-label="Bảng điểm từng bài thi của học phần">
                                <thead>
                                    <tr>
                                        <th style={{ width: '36px', textAlign: 'center' }}>#</th>
                                        <th style={{ textAlign: 'left', minWidth: '150px' }}>Bài thi</th>
                                        <th style={{ width: '116px', textAlign: 'center' }}>Thành phần</th>
                                        <th style={{ width: '74px', textAlign: 'center' }}>Trọng số</th>
                                        <th style={{ width: '78px', textAlign: 'center' }}>Mã đề</th>
                                        <th style={{ width: '82px', textAlign: 'center' }}>Số câu đúng</th>
                                        <th style={{ width: '78px', textAlign: 'center' }}>Điểm (/10)</th>
                                        <th style={{ width: '92px', textAlign: 'center' }}>Thời gian làm</th>
                                        <th style={{ width: '132px', textAlign: 'center' }}>Thời gian nộp</th>
                                        <th style={{ width: '104px', textAlign: 'center' }}>Trạng thái</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {exams.length === 0 ? (
                                        <tr>
                                            <td colSpan={10} style={{ textAlign: 'center', padding: '24px 12px', color: '#64748b' }}>
                                                Học phần này hiện chưa có bài thi nào được mở.
                                            </td>
                                        </tr>
                                    ) : exams.map((exam, idx) => {
                                        const score = exam.score10;
                                        const durationStr = formatModalDuration(exam.timeTakenSeconds);
                                        const canOpenReview = Boolean(exam.attemptId && exam.canReviewAnswers !== false && navigate);

                                        return (
                                            <tr key={exam.quizId || exam.componentId || idx} className="gradebook-subtable-row">
                                                <td data-label="STT" style={{ textAlign: 'center' }}>{idx + 1}</td>
                                                <td data-label="Bài thi" style={{ textAlign: 'left', fontWeight: 650 }}>
                                                    <span style={{ color: '#0f172a' }}>{exam.displayTitle}</span>
                                                </td>
                                                <td data-label="Thành phần" style={{ textAlign: 'center' }}>
                                                    {exam.componentName ? (
                                                        <span className="gradebook-modal-comp-pill">
                                                            {exam.componentName}
                                                        </span>
                                                    ) : (
                                                        <span className="gradebook-null">—</span>
                                                    )}
                                                </td>
                                                <td data-label="Trọng số" style={{ textAlign: 'center', fontWeight: 650, color: '#334155', whiteSpace: 'nowrap' }}>
                                                    {exam.weightVal > 0 ? `${exam.weightVal.toFixed(0)}%` : <span className="gradebook-null">—</span>}
                                                </td>
                                                <td data-label="Mã đề" style={{ textAlign: 'center' }}>
                                                    {exam.examSetCode ? (
                                                        <span className="gradebook-weight-pill">{exam.examSetCode}</span>
                                                    ) : (
                                                        <span className="gradebook-null">—</span>
                                                    )}
                                                </td>
                                                <td data-label="Số câu đúng" style={{ textAlign: 'center' }}>
                                                    {exam.correctAnswers != null && exam.questionCount > 0 ? (
                                                        <strong className="gradebook-correct-pill">
                                                            {exam.correctAnswers}/{exam.questionCount}
                                                        </strong>
                                                    ) : (
                                                        <span className="gradebook-null">—</span>
                                                    )}
                                                </td>
                                                <td data-label="Điểm (/10)" style={{ textAlign: 'center' }}>
                                                    {score != null ? (
                                                        <strong className="gradebook-score-num is-provisional">
                                                            {Number(score).toFixed(1)}
                                                        </strong>
                                                    ) : (
                                                        <span className="gradebook-null">—</span>
                                                    )}
                                                </td>
                                                <td data-label="Thời gian làm" style={{ textAlign: 'center', fontSize: 12, color: '#334155', whiteSpace: 'nowrap' }}>
                                                    {durationStr || <span className="gradebook-null">—</span>}
                                                </td>
                                                <td data-label="Thời gian nộp" style={{ textAlign: 'center', fontSize: 12, color: '#475569', whiteSpace: 'nowrap' }}>
                                                    {exam.submittedAt
                                                        ? new Date(exam.submittedAt).toLocaleString('vi-VN')
                                                        : '—'}
                                                </td>
                                                <td data-label="Trạng thái" style={{ textAlign: 'center' }}>
                                                    {score != null ? (
                                                        canOpenReview ? (
                                                            <button
                                                                type="button"
                                                                className="gradebook-modal-review-pill"
                                                                onClick={() => {
                                                                    onClose?.();
                                                                    navigate(`/quiz/${exam.quizId}/result/${exam.attemptId}`);
                                                                }}
                                                            >
                                                                Xem lại bài
                                                            </button>
                                                        ) : (
                                                            <span className="gradebook-status-tag is-passed">
                                                                <CheckCircle2 size={11} style={{ marginRight: 3, verticalAlign: 'middle' }} />
                                                                Đã chấm
                                                            </span>
                                                        )
                                                    ) : exam.isPendingRelease ? (
                                                        <span className="gradebook-status-tag is-in_progress">
                                                            <Clock size={11} style={{ marginRight: 3, verticalAlign: 'middle' }} />
                                                            Chờ công bố
                                                        </span>
                                                    ) : (
                                                        <span className="gradebook-status-tag is-in_progress">
                                                            <Clock size={11} style={{ marginRight: 3, verticalAlign: 'middle' }} />
                                                            Chưa thi
                                                        </span>
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>

                        {/* Biểu đồ thanh ngang so sánh Điểm bài thi của bạn & Điểm TB lớp */}
                        {exams.length > 0 && (
                            <div className="student-gradebook-hchart student-gradebook-hchart--modal" aria-label="Biểu đồ so sánh điểm từng bài thi">
                                <div className="student-gradebook-hchart__head">
                                    <div className="student-gradebook-hchart__title">
                                        <TrendingUp size={15} />
                                        <strong>So sánh Điểm từng Bài thi với Điểm TB Lớp (Hệ 10)</strong>
                                    </div>
                                    <div className="student-gradebook-hchart__legend">
                                        <span><i className="is-student" />Điểm của bạn</span>
                                        <span><i className="is-class" />Điểm TB lớp</span>
                                    </div>
                                </div>
                                <div className="student-gradebook-hchart__list">
                                    {exams.map((exam, idx) => {
                                        const score10 = exam.score10 !== null && exam.score10 !== undefined ? Number(exam.score10) : null;
                                        const classAvg10 = exam.classAverageScore10 !== null && exam.classAverageScore10 !== undefined
                                            ? Number(exam.classAverageScore10)
                                            : null;
                                        const studentPct = score10 !== null ? Math.min(100, Math.max(0, score10 * 10)) : 0;
                                        const classPct = classAvg10 !== null ? Math.min(100, Math.max(0, classAvg10 * 10)) : null;

                                        return (
                                            <div key={exam.quizId || exam.componentId || idx} className="student-gradebook-hchart__item">
                                                <div className="student-gradebook-hchart__meta">
                                                    <strong className="student-gradebook-hchart__name">{exam.displayTitle}</strong>
                                                    <span className="student-gradebook-hchart__scores">
                                                        <b>{score10 !== null ? `${score10.toFixed(1)}/10` : 'Chưa thi'}</b>
                                                        {classAvg10 !== null && (
                                                            <small>TB lớp: {classAvg10.toFixed(1)}/10</small>
                                                        )}
                                                    </span>
                                                </div>
                                                <div className="student-gradebook-hchart__track">
                                                    <div
                                                        className={`student-gradebook-hchart__fill ${score10 === null ? 'is-pending' : 'is-pass'}`}
                                                        style={{ width: `${studentPct}%` }}
                                                    />
                                                    {classPct !== null && (
                                                        <span
                                                            className="student-gradebook-hchart__marker"
                                                            style={{ left: `${classPct}%` }}
                                                            title={`Điểm TB lớp: ${classAvg10.toFixed(1)}/10`}
                                                        />
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {/* Footer */}
                <div className="gradebook-modal-foot">
                    <button type="button" className="gradebook-modal-btn-close" onClick={onClose}>
                        Đóng
                    </button>
                </div>
            </div>
        </div>
    );
}
