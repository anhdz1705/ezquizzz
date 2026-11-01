import { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import {
    ArrowLeft,
    Award,
    BarChart3,
    Calendar,
    Edit3,
    Grid,
    Info,
    Layers,
    Loader2,
    ShieldCheck,
    Sliders,
    Target,
    UserCheck,
} from 'lucide-react';
import * as api from '@/features/teacher/api';
import CloManagementTab from './CloManagementTab';
import ComponentsTab from './ComponentsTab';
import AlignmentMatrixTab from './AlignmentMatrixTab';
import CourseAttainmentTab from './CourseAttainmentTab';
import CourseFormModal from './CourseFormModal';

export default function CourseDetailView({ courseId, onBack }) {
    const [course, setCourse] = useState(null);
    const [clos, setClos] = useState([]);
    const [components, setComponents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [activeSubTab, setActiveSubTab] = useState('clos');
    const [editModalOpen, setEditModalOpen] = useState(false);

    const loadCourseData = useCallback(async () => {
        setLoading(true);
        try {
            const [courseRes, closRes, compsRes] = await Promise.all([
                api.getCourse(courseId),
                api.getCourseClos(courseId),
                api.getComponents(courseId),
            ]);
            setCourse(courseRes?.course || courseRes?.data || null);
            setClos(closRes?.clos || closRes?.data || (Array.isArray(closRes) ? closRes : []));
            setComponents(compsRes?.components || compsRes?.data || (Array.isArray(compsRes) ? compsRes : []));
        } catch (err) {
            toast.error(err.message || 'Không thể tải thông tin học phần.');
        } finally {
            setLoading(false);
        }
    }, [courseId]);

    useEffect(() => {
        loadCourseData();
    }, [loadCourseData]);

    if (loading && !course) {
        return (
            <div className="portal-empty-state clo-empty-state" style={{ minHeight: '360px' }}>
                <Loader2 size={32} className="teacher-spin clo-empty-icon" />
                <h4>Đang tải dữ liệu học phần...</h4>
                <p>Hệ thống đang chuẩn bị danh sách CLO và các thành phần đánh giá.</p>
            </div>
        );
    }

    if (!course) {
        return (
            <div className="clo-section">
                <button type="button" className="clo-back-btn" onClick={onBack}>
                    <ArrowLeft size={14} /> Quay lại danh mục học phần
                </button>
                <div className="clo-alert clo-alert--danger" style={{ marginTop: '1rem' }}>
                    Không tìm thấy thông tin học phần này hoặc bạn không có quyền truy cập.
                </div>
            </div>
        );
    }

    const canManageSyllabus = course.can_manage_syllabus !== false;
    const isCourseLead = canManageSyllabus;

    return (
        <div className="teacher-question-bank clo-section">
            <header className="clo-unified-hero">
                <div className="clo-unified-hero__top">
                    <button
                        type="button"
                        className="clo-hero-back-btn"
                        onClick={onBack}
                        title="Quay lại danh sách học phần"
                    >
                        <ArrowLeft size={14} />
                        <span>Quay lại danh mục học phần</span>
                    </button>

                    <div className="clo-unified-hero__actions">
                        <span
                            style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 5,
                                padding: '4px 10px',
                                borderRadius: 999,
                                fontSize: '12px',
                                fontWeight: 650,
                                background: isCourseLead ? '#eef2ff' : '#f0fdf4',
                                color: isCourseLead ? '#4338ca' : '#15803d',
                                border: `1px solid ${isCourseLead ? '#c7d2fe' : '#bbf7d0'}`,
                            }}
                        >
                            {isCourseLead ? <ShieldCheck size={13} /> : <UserCheck size={13} />}
                            {isCourseLead ? 'Chủ nhiệm học phần' : 'Giảng viên giảng dạy'}
                        </span>

                        {canManageSyllabus && (
                            <button
                                type="button"
                                className="clo-btn-compact-secondary"
                                onClick={() => setEditModalOpen(true)}
                                title="Cấu hình thông tin học phần và tham số ngưỡng đo lường chuẩn đầu ra"
                            >
                                <Edit3 size={13} />
                                <span>Cấu hình học phần &amp; OBE</span>
                            </button>
                        )}
                    </div>
                </div>

                <div className="clo-unified-hero__main">
                    <div className="clo-unified-hero__title-row">
                        <span className="clo-code-pill clo-code-pill--lg">{course.code}</span>
                        <h2 className="clo-unified-hero__title">{course.name}</h2>
                        {course.name_en && (
                            <span className="clo-unified-hero__sub">{course.name_en}</span>
                        )}
                        <span className={`clo-status-tag ${course.status === 'active' ? 'is-active' : 'is-archived'}`}>
                            {course.status === 'active' ? 'Đang hoạt động' : 'Lưu trữ'}
                        </span>
                    </div>

                    {course.description && (
                        <p className="clo-unified-hero__desc">{course.description}</p>
                    )}

                    <div className="clo-detail-chips">
                        <div className="clo-stat-chip clo-stat-chip--blue" title="Số tín chỉ quy định">
                            <Award size={13} className="clo-stat-chip__icon" />
                            <span className="clo-stat-chip__label">Tín chỉ:</span>
                            <strong className="clo-stat-chip__value">{course.credits}</strong>
                        </div>

                        {course.academic_term && (
                            <div className="clo-stat-chip clo-stat-chip--cyan" title="Học kỳ đang triển khai">
                                <Calendar size={13} className="clo-stat-chip__icon" />
                                <span className="clo-stat-chip__label">Học kỳ:</span>
                                <strong className="clo-stat-chip__value">{course.academic_term}</strong>
                            </div>
                        )}

                        <div className="clo-stat-chip clo-stat-chip--emerald" title="Ngưỡng điểm % tối thiểu để một sinh viên được tính là ĐẠT chuẩn đầu ra (θ)">
                            <Sliders size={13} className="clo-stat-chip__icon" />
                            <span className="clo-stat-chip__label">Ngưỡng SV θ:</span>
                            <strong className="clo-stat-chip__value">≥ {course.student_threshold ?? 50}%</strong>
                        </div>

                        <div className="clo-stat-chip clo-stat-chip--purple" title="Tỷ lệ % sinh viên trong lớp cần đạt chuẩn để học phần đạt yêu cầu kiểm định (τ)">
                            <Target size={13} className="clo-stat-chip__icon" />
                            <span className="clo-stat-chip__label">Mục tiêu lớp τ:</span>
                            <strong className="clo-stat-chip__value">≥ {course.class_target ?? 70}%</strong>
                        </div>

                        <div className="clo-stat-chip clo-stat-chip--slate" title="Chính sách lấy điểm bài thi để đánh giá mức độ đạt CLO">
                            <span className="clo-stat-chip__label">Điểm bài thi:</span>
                            <strong className="clo-stat-chip__value">{course.attempt_policy === 'best' ? 'Lần cao nhất' : 'Lần mới nhất'}</strong>
                        </div>
                    </div>

                    {!canManageSyllabus && (
                        <div
                            style={{
                                marginTop: 12,
                                padding: '9px 12px',
                                borderRadius: 8,
                                background: '#f8fafc',
                                border: '1px solid #e2e8f0',
                                display: 'flex',
                                alignItems: 'center',
                                gap: 8,
                                fontSize: '12.5px',
                                color: '#475569',
                            }}
                        >
                            <Info size={15} style={{ color: '#2563eb', flexShrink: 0 }} />
                            <span>
                                Đề cương chuẩn đầu ra (CLO) và trọng số thành phần đánh giá do <strong>Chủ nhiệm học phần</strong> thiết lập để đảm bảo tính thống nhất kiểm định toàn khóa. Bạn có toàn quyền tra cứu đề cương, mở lớp học phần, soạn câu hỏi/bài thi và xuất báo cáo OBE cho lớp phụ trách.
                            </span>
                        </div>
                    )}
                </div>

                <div className="clo-unified-hero__tabs" role="tablist">
                    <button
                        type="button"
                        role="tab"
                        aria-selected={activeSubTab === 'clos'}
                        className={`clo-tab-item ${activeSubTab === 'clos' ? 'is-active' : ''}`}
                        onClick={() => setActiveSubTab('clos')}
                    >
                        <Target size={15} />
                        <span>Chuẩn đầu ra (CLO)</span>
                        <span className="clo-tab-count">{clos.length}</span>
                    </button>

                    <button
                        type="button"
                        role="tab"
                        aria-selected={activeSubTab === 'components'}
                        className={`clo-tab-item ${activeSubTab === 'components' ? 'is-active' : ''}`}
                        onClick={() => setActiveSubTab('components')}
                    >
                        <Layers size={15} />
                        <span>Thành phần Đánh giá</span>
                        <span className="clo-tab-count">{components.length}</span>
                    </button>

                    <button
                        type="button"
                        role="tab"
                        aria-selected={activeSubTab === 'matrix'}
                        className={`clo-tab-item ${activeSubTab === 'matrix' ? 'is-active' : ''}`}
                        onClick={() => setActiveSubTab('matrix')}
                    >
                        <Grid size={15} />
                        <span>Ma trận Tương thích</span>
                    </button>

                    <button
                        type="button"
                        role="tab"
                        aria-selected={activeSubTab === 'attainment'}
                        className={`clo-tab-item ${activeSubTab === 'attainment' ? 'is-active' : ''}`}
                        onClick={() => setActiveSubTab('attainment')}
                    >
                        <BarChart3 size={15} />
                        <span>Đo lường Mức đạt (OBE)</span>
                    </button>
                </div>
            </header>

            <div className="clo-tab-content">
                {activeSubTab === 'clos' && (
                    <CloManagementTab
                        course={course}
                        clos={clos}
                        canManageSyllabus={canManageSyllabus}
                        onRefresh={loadCourseData}
                    />
                )}

                {activeSubTab === 'components' && (
                    <ComponentsTab
                        course={course}
                        clos={clos}
                        components={components}
                        canManageSyllabus={canManageSyllabus}
                        onRefresh={loadCourseData}
                    />
                )}

                {activeSubTab === 'matrix' && (
                    <AlignmentMatrixTab course={course} />
                )}

                {activeSubTab === 'attainment' && (
                    <CourseAttainmentTab
                        course={course}
                        courseId={courseId}
                    />
                )}
            </div>

            {editModalOpen && canManageSyllabus && (
                <CourseFormModal
                    course={course}
                    onClose={() => setEditModalOpen(false)}
                    onSaved={(updated) => {
                        setCourse(updated);
                        setEditModalOpen(false);
                        loadCourseData();
                    }}
                />
            )}
        </div>
    );
}
