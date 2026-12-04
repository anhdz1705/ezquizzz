import { useEffect, useState } from 'react';
import {
    Calendar,
    CheckCircle2,
    Clock,
    FileSpreadsheet,
    GraduationCap,
    Printer,
    School,
    TrendingUp,
    User,
    X,
} from 'lucide-react';
import CloRadarChart from './CloRadarChart';
import * as gradebookApi from '../api/gradebookApi';
import { printCourseTranscript } from '../lib/printCourseTranscript';

const RUBRIC_BADGE_TONES = {
    danger: { bg: '#fef2f2', color: '#dc2626', border: '#fecaca' },
    warning: { bg: '#fffbeb', color: '#d97706', border: '#fde68a' },
    info: { bg: '#eff6ff', color: '#2563eb', border: '#bfdbfe' },
    success: { bg: '#ecfdf5', color: '#059669', border: '#a7f3d0' },
};

function formatModalDuration(value) {
    if (value === null || value === undefined || value === '') return null;
    const totalSeconds = Math.max(0, Math.floor(Number(value) || 0));
    if (totalSeconds < 60) return `${totalSeconds} giây`;
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    if (hours > 0) return `${hours} giờ${minutes ? ` ${minutes} phút` : ''}`;
    return `${minutes} phút${seconds ? ` ${seconds} giây` : ''}`;
}

export default function CourseGradebookDetailModal({ course, student, isOpen, onClose }) {
    const [subTab, setSubTab] = useState('components'); // 'components' (exams) | 'radar'
    const [radarPayload, setRadarPayload] = useState(null);
    const [loadingRadar, setLoadingRadar] = useState(false);

    useEffect(() => {
        if (!isOpen || !course?.courseId || course.showCloToStudents === false) {
            setRadarPayload(null);
            setLoadingRadar(false);
            return;
        }

        let ignore = false;
        setLoadingRadar(true);
        gradebookApi.getStudentCourseCloRadar(course.courseId)
            .then((res) => {
                if (!ignore && res?.data) {
                    setRadarPayload(res.data);
                }
            })
            .catch((err) => {
                console.error('Không thể tải radar CLO học phần:', err);
            })
            .finally(() => {
                if (!ignore) setLoadingRadar(false);
            });

        return () => {
            ignore = true;
        };
    }, [isOpen, course?.courseId, course?.showCloToStudents]);

    if (!isOpen || !course) return null;

    const exams = Array.isArray(course.exams)
        ? course.exams
        : (Array.isArray(course.components) ? course.components : []);
    const assessedExams = exams.filter((e) => e?.score10 !== null && e?.score10 !== undefined);
    const passedExams = assessedExams.filter((e) => (
        e.isPassed !== undefined ? Boolean(e.isPassed) : Number(e.score10) >= 4
    ));
    const highestExamScore10 = assessedExams.length > 0
        ? Math.max(...assessedExams.map((e) => Number(e.score10 || 0))).toFixed(1)
        : null;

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
                            onClick={() => printCourseTranscript(course, student, radarPayload)}
                            title="Xuất / In Phiếu Kết quả Bài thi Học phần này"
                        >
                            <Printer size={14} />
                            <span>In Phiếu điểm bài thi</span>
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

                {/* KPI Result Strip — Trên có tiêu đề, dưới chỉ hiển thị số đồng bộ */}
                <div className="gradebook-modal-kpi-strip">
                    <div className="gradebook-modal-kpi-item">
                        <small>Tổng bài thi</small>
                        <strong className="is-accent">{exams.length}</strong>
                    </div>
                    <div className="gradebook-modal-kpi-item">
                        <small>Bài thi đạt yêu cầu</small>
                        <strong className="is-grade">
                            {passedExams.length} / {assessedExams.length}
                        </strong>
                    </div>
                    <div className="gradebook-modal-kpi-item">
                        <small>
                            {course.weightedCourseScore10 != null
                                ? (course.isPartialCourseWeight
                                    ? `Điểm tạm tính (${course.assessedWeightPercent}% HP)`
                                    : 'Điểm tổng hợp (100% HP)')
                                : 'Điểm bài thi cao nhất'}
                        </small>
                        <strong className="is-label">
                            {course.weightedCourseScore10 != null
                                ? `${Number(course.weightedCourseScore10).toFixed(1)} / 10${course.weightedLetterGrade ? ` (${course.weightedLetterGrade})` : ''}`
                                : (highestExamScore10 !== null ? `${highestExamScore10} / 10` : '—')}
                        </strong>
                    </div>
                    <div className="gradebook-modal-kpi-item">
                        <small>Chuẩn đầu ra (CLO) đạt</small>
                        <strong className="is-clo">
                            {course.cloSummary?.metClos || 0} / {course.cloSummary?.totalClos || 0}
                        </strong>
                    </div>
                </div>

                {/* Sub-tab Navigation */}
                <div className="gradebook-modal-tabs">
                    <button
                        type="button"
                        className={`gradebook-modal-tab-btn ${subTab === 'components' ? 'is-active' : ''}`}
                        onClick={() => setSubTab('components')}
                    >
                        <FileSpreadsheet size={16} />
                        Bảng điểm từng Bài thi ({exams.length})
                    </button>
                    <button
                        type="button"
                        className={`gradebook-modal-tab-btn ${subTab === 'radar' ? 'is-active' : ''}`}
                        onClick={() => setSubTab('radar')}
                    >
                        <TrendingUp size={16} />
                        Phân tích Năng lực CLO
                    </button>
                </div>

                {/* Modal Body */}
                <div className="gradebook-modal-body">
                    {subTab === 'components' ? (
                        <div className="gradebook-components-view">
                            <div className="gradebook-subtable-wrap">
                                <table className="gradebook-subtable" aria-label="Bảng điểm từng bài thi của học phần">
                                    <thead>
                                        <tr>
                                            <th style={{ width: '45px', textAlign: 'center' }}>#</th>
                                            <th style={{ textAlign: 'left' }}>Bài thi / Đợt kiểm tra</th>
                                            <th style={{ width: '95px', textAlign: 'center' }}>Mã đề</th>
                                            <th style={{ width: '120px', textAlign: 'center' }}>Điểm bài thi (/10)</th>
                                            <th style={{ width: '190px', textAlign: 'center' }}>Đánh giá Rubric bài thi</th>
                                            <th style={{ width: '145px', textAlign: 'center' }}>Thời gian nộp</th>
                                            <th style={{ width: '110px', textAlign: 'center' }}>Trạng thái</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {exams.length === 0 ? (
                                            <tr>
                                                <td colSpan={7} style={{ textAlign: 'center', padding: '24px 12px', color: '#64748b' }}>
                                                    Học phần này hiện chưa có bài thi nào được mở.
                                                </td>
                                            </tr>
                                        ) : exams.map((exam, idx) => {
                                            const score = exam.score10;
                                            const title = exam.quizTitle || exam.name || `Bài thi #${idx + 1}`;
                                            const rEval = exam.rubricEvaluation || null;
                                            const rTone = rEval
                                                ? (RUBRIC_BADGE_TONES[rEval.tone] || RUBRIC_BADGE_TONES.info)
                                                : null;

                                            return (
                                                <tr key={exam.quizId || exam.componentId || idx} className="gradebook-subtable-row">
                                                    <td data-label="STT" style={{ textAlign: 'center' }}>{idx + 1}</td>
                                                    <td data-label="Bài thi" style={{ textAlign: 'left', fontWeight: 600 }}>
                                                        <span style={{ color: '#0f172a', display: 'block' }}>{title}</span>
                                                        {(exam.componentName || (exam.correctAnswers != null && exam.questionCount > 0) || exam.timeTakenSeconds != null) && (
                                                            <small style={{ color: '#4338ca', fontWeight: 600, fontSize: 11, display: 'block', marginTop: 2 }}>
                                                                {[
                                                                    exam.componentName
                                                                        ? `${exam.componentName}${exam.componentWeight != null ? ` · ${Number(exam.componentWeight).toFixed(0)}%` : ''}${exam.isFinalExam ? ' · Thi KTHP' : ''}`
                                                                        : null,
                                                                    exam.correctAnswers != null && exam.questionCount > 0
                                                                        ? `Đúng ${exam.correctAnswers}/${exam.questionCount} câu`
                                                                        : null,
                                                                    exam.timeTakenSeconds != null
                                                                        ? `Làm ${formatModalDuration(exam.timeTakenSeconds)}`
                                                                        : null,
                                                                ].filter(Boolean).join(' · ')}
                                                            </small>
                                                        )}
                                                    </td>
                                                    <td data-label="Mã đề" style={{ textAlign: 'center' }}>
                                                        {exam.examSetCode ? (
                                                            <span className="gradebook-weight-pill">{exam.examSetCode}</span>
                                                        ) : (
                                                            <span className="gradebook-null">—</span>
                                                        )}
                                                    </td>
                                                    <td data-label="Điểm bài thi (/10)" style={{ textAlign: 'center' }}>
                                                        {score != null ? (
                                                            <div>
                                                                <strong className={`gradebook-score-num ${(exam.isPassed !== undefined ? Boolean(exam.isPassed) : Number(score) >= 4) ? 'is-pass' : 'is-fail'}`}>
                                                                    {Number(score).toFixed(1)}
                                                                </strong>
                                                                {exam.scorePercent != null && (
                                                                    <small style={{ display: 'block', fontSize: 11, color: '#64748b' }}>
                                                                        ({Number(exam.scorePercent).toFixed(0)}%)
                                                                    </small>
                                                                )}
                                                            </div>
                                                        ) : (
                                                            <span className="gradebook-null">—</span>
                                                        )}
                                                    </td>
                                                    <td data-label="Đánh giá Rubric" style={{ textAlign: 'center' }}>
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
                                                    </td>
                                                    <td data-label="Thời gian nộp" style={{ textAlign: 'center', fontSize: 12, color: '#475569' }}>
                                                        {exam.submittedAt
                                                            ? new Date(exam.submittedAt).toLocaleString('vi-VN')
                                                            : '—'}
                                                    </td>
                                                    <td data-label="Trạng thái" style={{ textAlign: 'center' }}>
                                                        {score != null ? (
                                                            (exam.isPassed !== undefined ? Boolean(exam.isPassed) : Number(score) >= 4) ? (
                                                                <span className="gradebook-status-tag is-passed">
                                                                    <CheckCircle2 size={11} style={{ marginRight: 3, verticalAlign: 'middle' }} />
                                                                    Đạt yêu cầu
                                                                </span>
                                                            ) : (
                                                                <span className="gradebook-status-tag is-failed">
                                                                    Chưa đạt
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

                            {/* Biểu đồ thanh ngang so sánh Điểm bài thi của bạn & Điểm TB lớp ngay trong Chi tiết */}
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
                                            const title = exam.quizTitle || exam.name || `Bài thi #${idx + 1}`;
                                            const isPassed = exam.isPassed !== undefined ? Boolean(exam.isPassed) : (score10 !== null && score10 >= 4);

                                            return (
                                                <div key={exam.quizId || exam.componentId || idx} className="student-gradebook-hchart__item">
                                                    <div className="student-gradebook-hchart__meta">
                                                        <strong className="student-gradebook-hchart__name">{title}</strong>
                                                        <span className="student-gradebook-hchart__scores">
                                                            <b>{score10 !== null ? `${score10.toFixed(1)}/10` : 'Chưa thi'}</b>
                                                            {classAvg10 !== null && (
                                                                <small>TB lớp: {classAvg10.toFixed(1)}/10</small>
                                                            )}
                                                        </span>
                                                    </div>
                                                    <div className="student-gradebook-hchart__track">
                                                        <div
                                                            className={`student-gradebook-hchart__fill ${score10 === null ? 'is-pending' : isPassed ? 'is-pass' : 'is-fail'}`}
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
                    ) : (
                        <div className="gradebook-radar-view">
                            {course.showCloToStudents === false ? (
                                <div style={{ textAlign: 'center', padding: '3rem 1rem', color: '#64748b' }}>
                                    Học phần này hiện chưa công bố phân tích chuẩn đầu ra CLO cho sinh viên.
                                </div>
                            ) : loadingRadar ? (
                                <div style={{ textAlign: 'center', padding: '3rem 1rem', color: '#64748b' }}>
                                    Đang nạp phân tích đa giác năng lực chuẩn đầu ra...
                                </div>
                            ) : (
                                <CloRadarChart
                                    course={{
                                        code: course.courseCode,
                                        name: course.courseName,
                                        studentThreshold: course.studentThreshold,
                                        classTarget: course.classTarget,
                                    }}
                                    radarData={radarPayload?.radarData || course.clos?.map(c => ({
                                        code: c.code,
                                        fullDescription: c.description,
                                        bloomLevel: c.bloomLevel,
                                        studentScore: c.scorePercent ?? 0,
                                        threshold: c.threshold || 50,
                                        target: c.target || 70,
                                        status: c.status || 'pending',
                                    }))}
                                    summary={radarPayload?.summary || course.cloSummary}
                                />
                            )}
                        </div>
                    )}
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
