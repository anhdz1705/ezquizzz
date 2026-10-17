import { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import {
    ArrowLeft,
    Award,
    BarChart3,
    Calendar,
    ChevronRight,
    Edit3,
    Grid,
    Layers,
    Loader2,
    Sliders,
    Sparkles,
    Target,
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
                <button type="button" className="clo-back-link" onClick={onBack}>
                    <ArrowLeft size={16} /> Quay lại danh sách học phần
                </button>
                <div className="clo-alert clo-alert--danger" style={{ marginTop: '1rem' }}>
                    Không tìm thấy thông tin học phần này hoặc bạn không có quyền truy cập.
                </div>
            </div>
        );
    }

    return (
        <div className="teacher-question-bank clo-section">
            {/* Top Navigation Bar: Breadcrumbs & Header Actions */}
            <div className="clo-top-nav">
                <button type="button" className="clo-back-link" onClick={onBack}>
                    <ArrowLeft size={15} />
                    <span>Danh sách học phần</span>
                </button>

                <div className="clo-top-actions">
                    <button
                        type="button"
                        className="clo-btn-compact-secondary"
                        onClick={() => setEditModalOpen(true)}
                    >
                        <Edit3 size={13} />
                        Chỉnh sửa học phần
                    </button>
                </div>
            </div>

            {/* Course Summary Banner: Compact, space-efficient, and professional */}
            <header className="clo-detail-header-card">
                <div className="clo-detail-header-card__main">
                    <div className="clo-detail-header-card__title-row">
                        <span className="clo-code-pill clo-code-pill--lg">{course.code}</span>
                        <h2 className="clo-detail-header-card__title">{course.name}</h2>
                        {course.name_en && (
                            <span className="clo-detail-header-card__sub">{course.name_en}</span>
                        )}
                        <span className={`clo-status-tag ${course.status === 'active' ? 'is-active' : 'is-archived'}`}>
                            {course.status === 'active' ? 'Đang hoạt động' : 'Lưu trữ'}
                        </span>
                    </div>

                    {course.description && (
                        <p className="clo-detail-header-card__desc">{course.description}</p>
                    )}

                    {/* Metadata Chips: High density, zero wasted space */}
                    <div className="clo-detail-chips">
                        <span className="clo-detail-chip">
                            <Award size={13} className="clo-chip-icon clo-chip-icon--blue" />
                            <strong>{course.credits}</strong> Tín chỉ
                        </span>

                        {course.academic_term && (
                            <span className="clo-detail-chip">
                                <Calendar size={13} className="clo-chip-icon clo-chip-icon--cyan" />
                                Học kỳ: <strong>{course.academic_term}</strong>
                            </span>
                        )}

                        <span className="clo-detail-chip" title="Điểm % tối thiểu để SV được công nhận đạt CLO">
                            <Sliders size={13} className="clo-chip-icon clo-chip-icon--green" />
                            Ngưỡng SV θ: <strong>{course.student_threshold ?? 50}%</strong>
                        </span>

                        <span className="clo-detail-chip" title="Tỷ lệ % SV trong lớp cần đạt để học phần đạt chuẩn">
                            <Target size={13} className="clo-chip-icon clo-chip-icon--purple" />
                            Mục tiêu lớp τ: <strong>{course.class_target ?? 70}%</strong>
                        </span>

                        <span className="clo-detail-chip">
                            Điểm bài thi: <strong>{course.attempt_policy === 'best' ? 'Lần cao nhất' : 'Lần mới nhất'}</strong>
                        </span>
                    </div>
                </div>
            </header>

            {/* Sub-tabs Navigation */}
            <div className="clo-modern-tabs" role="tablist">
                <button
                    type="button"
                    role="tab"
                    aria-selected={activeSubTab === 'clos'}
                    className={`clo-tab-item ${activeSubTab === 'clos' ? 'is-active' : ''}`}
                    onClick={() => setActiveSubTab('clos')}
                >
                    <Target size={16} />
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
                    <Layers size={16} />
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
                    <Grid size={16} />
                    <span>Ma trận Tương thích</span>
                </button>

                <button
                    type="button"
                    role="tab"
                    aria-selected={activeSubTab === 'attainment'}
                    className={`clo-tab-item ${activeSubTab === 'attainment' ? 'is-active' : ''}`}
                    onClick={() => setActiveSubTab('attainment')}
                >
                    <BarChart3 size={16} />
                    <span>Đo lường Mức đạt (OBE)</span>
                </button>
            </div>

            {/* Active Sub-tab View */}
            <div className="clo-tab-content">
                {activeSubTab === 'clos' && (
                    <CloManagementTab
                        course={course}
                        clos={clos}
                        onRefresh={loadCourseData}
                    />
                )}

                {activeSubTab === 'components' && (
                    <ComponentsTab
                        course={course}
                        clos={clos}
                        components={components}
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

            {/* Edit Course Modal */}
            {editModalOpen && (
                <CourseFormModal
                    course={course}
                    onClose={() => setEditModalOpen(false)}
                    onSaved={(updated) => {
                        setCourse(updated);
                        setEditModalOpen(false);
                    }}
                />
            )}
        </div>
    );
}
