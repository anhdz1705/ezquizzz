import { useEffect, useState } from 'react';
import {
    Award,
    BookOpen,
    Calendar,
    CheckCircle2,
    Clock,
    FileSpreadsheet,
    GraduationCap,
    Info,
    Layers,
    Printer,
    School,
    TrendingUp,
    User,
    X,
} from 'lucide-react';
import CloRadarChart from './CloRadarChart';
import * as gradebookApi from '../api/gradebookApi';
import { printCourseTranscript } from '../lib/printCourseTranscript';

export default function CourseGradebookDetailModal({ course, student, isOpen, onClose }) {
    const [subTab, setSubTab] = useState('components'); // 'components' | 'radar'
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

    const components = course.components || [];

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
                            title="Xuất / In Phiếu Kết quả Học phần này"
                        >
                            <Printer size={14} />
                            <span>In Phiếu kết quả học phần</span>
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

                {/* KPI Result Strip */}
                <div className="gradebook-modal-kpi-strip">
                    <div className="gradebook-modal-kpi-item">
                        <small>Điểm tổng kết (hệ 10)</small>
                        <strong className="is-accent">
                            {course.finalScore10 != null ? `${course.finalScore10}` : '—'}
                        </strong>
                        <span>/ 10.0</span>
                    </div>
                    <div className="gradebook-modal-kpi-item">
                        <small>Điểm chữ & Hệ 4</small>
                        <strong className="is-grade">
                            {course.letterGrade || '—'}
                        </strong>
                        <span>GPA: {course.gpa4 != null ? course.gpa4 : '—'}</span>
                    </div>
                    <div className="gradebook-modal-kpi-item">
                        <small>Xếp loại</small>
                        <strong className="is-label">
                            {course.gradeLabel || 'Đang học'}
                        </strong>
                        <span className={`gradebook-status-tag is-${course.status || (course.isPassed ? 'passed' : course.finalScore10 == null ? 'in_progress' : 'failed')}`}>
                            {course.isPassed ? '✓ Đạt học phần' : course.finalScore10 == null ? '⏳ Đang hoàn thành' : 'Chưa đạt'}
                        </span>
                    </div>
                    <div className="gradebook-modal-kpi-item">
                        <small>Chuẩn đầu ra (CLO)</small>
                        <strong className="is-clo">
                            {course.cloSummary?.metClos || 0} / {course.cloSummary?.totalClos || 0}
                        </strong>
                        <span>Đạt {course.cloSummary?.attainmentRate || 0}%</span>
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
                        Bảng điểm Thành phần & Trọng số
                    </button>
                    <button
                        type="button"
                        className={`gradebook-modal-tab-btn ${subTab === 'radar' ? 'is-active' : ''}`}
                        onClick={() => setSubTab('radar')}
                    >
                        <TrendingUp size={16} />
                        Năng lực CLO &amp; Đánh giá Rubric (4 mức)
                    </button>
                </div>

                {/* Modal Body */}
                <div className="gradebook-modal-body">
                    {subTab === 'components' ? (
                        <div className="gradebook-components-view">
                            <div className="gradebook-subtable-wrap">
                                <table className="gradebook-subtable" aria-label="Bảng điểm chi tiết thành phần">
                                    <thead>
                                        <tr>
                                            <th style={{ width: '45px', textAlign: 'center' }}>#</th>
                                            <th style={{ textAlign: 'left' }}>Thành phần đánh giá</th>
                                            <th style={{ width: '90px', textAlign: 'center' }}>Trọng số</th>
                                            <th style={{ textAlign: 'left' }}>Bài thi liên kết</th>
                                            <th style={{ width: '120px', textAlign: 'center' }}>Điểm đạt (/10)</th>
                                            <th style={{ width: '110px', textAlign: 'center' }}>Đóng góp</th>
                                            <th style={{ width: '110px', textAlign: 'center' }}>Trạng thái</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {components.map((comp, idx) => {
                                            const weightPercent = Number(comp.weight || 0);
                                            const score = comp.score10;
                                            const weightedContribution = score != null ? Math.round(Number(score) * (weightPercent / 100) * 100) / 100 : null;

                                            return (
                                                <tr key={comp.componentId || idx} className="gradebook-subtable-row">
                                                    <td data-label="STT" style={{ textAlign: 'center' }}>{idx + 1}</td>
                                                    <td data-label="Thành phần" style={{ textAlign: 'left', fontWeight: 650 }}>
                                                        <div className="gradebook-comp-name">
                                                            <Layers size={14} className="gradebook-comp-icon" />
                                                            <span>{comp.name}</span>
                                                        </div>
                                                    </td>
                                                    <td data-label="Trọng số" style={{ textAlign: 'center' }}>
                                                        <span className="gradebook-weight-pill">
                                                            {weightPercent}%
                                                        </span>
                                                    </td>
                                                    <td data-label="Bài thi liên kết" style={{ textAlign: 'left' }}>
                                                        {comp.quizTitle ? (
                                                            <div className="gradebook-comp-quiz" title={comp.submittedAt ? `Nộp lúc: ${new Date(comp.submittedAt).toLocaleString('vi-VN')}` : ''}>
                                                                <BookOpen size={13} />
                                                                <span>{comp.quizTitle}</span>
                                                            </div>
                                                        ) : (
                                                            <span className="gradebook-comp-quiz-empty">Chưa có ca thi liên kết</span>
                                                        )}
                                                    </td>
                                                    <td data-label="Điểm đạt (/10)" style={{ textAlign: 'center' }}>
                                                        {score != null ? (
                                                            <strong className={`gradebook-score-num ${Number(score) >= 4 ? 'is-pass' : 'is-fail'}`}>
                                                                {Number(score).toFixed(1)}
                                                            </strong>
                                                        ) : (
                                                            <span className="gradebook-null">—</span>
                                                        )}
                                                    </td>
                                                    <td data-label="Đóng góp" style={{ textAlign: 'center' }}>
                                                        {weightedContribution != null ? (
                                                            <span className="gradebook-contrib-pill">
                                                                +{weightedContribution} đ
                                                            </span>
                                                        ) : (
                                                            <span className="gradebook-null">—</span>
                                                        )}
                                                    </td>
                                                    <td data-label="Trạng thái" style={{ textAlign: 'center' }}>
                                                        {score != null ? (
                                                            <span className="gradebook-status-tag is-passed">
                                                                <CheckCircle2 size={11} style={{ marginRight: 3, verticalAlign: 'middle' }} />
                                                                Đã chấm
                                                            </span>
                                                        ) : (
                                                            <span className="gradebook-status-tag is-in_progress">
                                                                <Clock size={11} style={{ marginRight: 3, verticalAlign: 'middle' }} />
                                                                Chờ thi
                                                            </span>
                                                        )}
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>

                            {/* Formula Note */}
                            <div className="gradebook-formula-card">
                                <div className="gradebook-formula-card__head">
                                    <Info size={16} />
                                    <span>Quy chế tính điểm & Đánh giá học phần</span>
                                </div>
                                <p style={{ margin: '4px 0', lineHeight: 1.5 }}>
                                    Điểm tổng kết học phần được tính theo công thức trung bình có trọng số của các cột điểm thành phần:
                                    <br />
                                    <code>
                                        Điểm môn = {components.map(c => `(${c.name} × ${c.weight}%)`).join(' + ') || 'chưa thiết lập'}
                                    </code>
                                    <br />
                                    Sinh viên đạt học phần khi <strong>Điểm môn ≥ 4.0</strong> (thang 10) và không bị điểm liệt ở bài thi kết thúc học phần.
                                </p>
                            </div>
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
                                        rubricEvaluation: c.rubricEvaluation || null,
                                        rubricLevels: c.rubricLevels || [],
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
