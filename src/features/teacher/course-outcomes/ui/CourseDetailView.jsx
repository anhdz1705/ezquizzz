import { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import {
    ArrowLeft, Award, Calendar, Edit3, Grid,
    Layers, RefreshCw, Target
} from 'lucide-react';
import * as api from '@/features/teacher/api';
import CloManagementTab from './CloManagementTab';
import ComponentsTab from './ComponentsTab';
import AlignmentMatrixTab from './AlignmentMatrixTab';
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
            setCourse(courseRes.course);
            setClos(closRes.clos || []);
            setComponents(compsRes.components || []);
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
            <div style={{ textAlign: 'center', padding: '4rem 1rem', color: '#64748b' }}>
                <RefreshCw size={32} className="teacher-spin" style={{ margin: '0 auto 1rem' }} />
                <div>Đang tải dữ liệu học phần...</div>
            </div>
        );
    }

    if (!course) {
        return (
            <div className="clo-panel">
                <button type="button" className="clo-breadcrumb-btn" onClick={onBack}>
                    <ArrowLeft size={16} /> Quay lại danh sách học phần
                </button>
                <div className="clo-alert clo-alert--danger">
                    Không tìm thấy thông tin học phần này hoặc bạn không có quyền truy cập.
                </div>
            </div>
        );
    }

    return (
        <div className="clo-panel">
            {/* Breadcrumb */}
            <div>
                <button type="button" className="clo-breadcrumb-btn" onClick={onBack}>
                    <ArrowLeft size={16} /> Quay lại danh sách học phần
                </button>
            </div>

            {/* Course Hero Banner */}
            <div className="clo-detail-hero">
                <div className="clo-detail-hero__top">
                    <div>
                        <h2 className="clo-detail-hero__title">
                            <span>{course.name}</span>
                            <span className="clo-detail-hero__badge">{course.code}</span>
                        </h2>
                        {course.name_en && (
                            <div style={{ color: '#94a3b8', fontSize: '0.95rem', fontStyle: 'italic', marginBottom: '0.5rem' }}>
                                {course.name_en}
                            </div>
                        )}
                        {course.description && (
                            <div style={{ color: '#cbd5e1', fontSize: '0.875rem', maxWidth: '720px', lineHeight: '1.4' }}>
                                {course.description}
                            </div>
                        )}
                    </div>

                    <button
                        type="button"
                        className="btn-secondary"
                        style={{ background: 'rgba(255,255,255,0.15)', color: '#fff', border: '1px solid rgba(255,255,255,0.2)' }}
                        onClick={() => setEditModalOpen(true)}
                    >
                        <Edit3 size={15} style={{ marginRight: '6px' }} />
                        Sửa thông tin
                    </button>
                </div>

                <div className="clo-detail-hero__badges">
                    <span className="clo-hero-pill">
                        <Award size={14} color="#60a5fa" />
                        {course.credits} Tín chỉ
                    </span>
                    {course.academic_term && (
                        <span className="clo-hero-pill">
                            <Calendar size={14} color="#38bdf8" />
                            {course.academic_term}
                        </span>
                    )}
                    <span className="clo-hero-pill">
                        Ngưỡng SV θ: <strong>{course.student_threshold || 50}%</strong>
                    </span>
                    <span className="clo-hero-pill">
                        Mục tiêu lớp τ: <strong>{course.class_target || 70}%</strong>
                    </span>
                    <span className="clo-hero-pill">
                        Chính sách điểm: <strong>{course.attempt_policy === 'best' ? 'Điểm cao nhất' : 'Lần làm mới nhất'}</strong>
                    </span>
                </div>
            </div>

            {/* Sub-tabs Navigation */}
            <div className="clo-subtabs">
                <button
                    type="button"
                    className={`clo-subtab-btn ${activeSubTab === 'clos' ? 'is-active' : ''}`}
                    onClick={() => setActiveSubTab('clos')}
                >
                    <Target size={18} />
                    <span>Chuẩn đầu ra (CLO)</span>
                    <span className="clo-tab-badge">{clos.length}</span>
                </button>

                <button
                    type="button"
                    className={`clo-subtab-btn ${activeSubTab === 'components' ? 'is-active' : ''}`}
                    onClick={() => setActiveSubTab('components')}
                >
                    <Layers size={18} />
                    <span>Thành phần Đánh giá</span>
                    <span className="clo-tab-badge">{components.length}</span>
                </button>

                <button
                    type="button"
                    className={`clo-subtab-btn ${activeSubTab === 'matrix' ? 'is-active' : ''}`}
                    onClick={() => setActiveSubTab('matrix')}
                >
                    <Grid size={18} />
                    <span>Ma trận Tương thích</span>
                </button>
            </div>

            {/* Sub-tab Content */}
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
