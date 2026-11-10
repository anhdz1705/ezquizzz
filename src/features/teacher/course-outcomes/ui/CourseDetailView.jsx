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
            <header className="clo-unified-hero clo-unified-hero--compact">
                {/* Hàng 1: Nút quay lại + Định danh học phần + Vai trò & Nút cấu hình trên cùng 1 hàng */}
                <div className="clo-unified-hero__top">
                    <div className="clo-unified-hero__identity">
                        <button
                            type="button"
                            className="clo-hero-back-btn"
                            onClick={onBack}
                            title="Quay lại danh sách học phần"
                        >
                            <ArrowLeft size={14} />
                            <span>Quay lại</span>
                        </button>

                        <span className="clo-hero-divider" aria-hidden="true" />

                        <span className="clo-code-pill clo-code-pill--lg">{course.code}</span>
                        <h2 className="clo-unified-hero__title">{course.name}</h2>
                        {course.name_en && (
                            <span className="clo-unified-hero__sub">({course.name_en})</span>
                        )}
                        <span className={`clo-status-tag ${course.status === 'active' ? 'is-active' : 'is-archived'}`}>
                            {course.status === 'active' ? 'Đang hoạt động' : 'Lưu trữ'}
                        </span>
                    </div>

                    <div className="clo-unified-hero__actions">
                        <span
                            className={`clo-role-pill ${isCourseLead ? 'clo-role-pill--lead' : 'clo-role-pill--teacher'}`}
                        >
                            {isCourseLead ? <ShieldCheck size={13} /> : <UserCheck size={13} />}
                            {isCourseLead ? 'Chủ nhiệm HP' : 'Giảng viên'}
                        </span>

                        {canManageSyllabus && (
                            <button
                                type="button"
                                className="clo-btn-compact-secondary"
                                onClick={() => setEditModalOpen(true)}
                                title="Cấu hình thông tin học phần và ngưỡng đánh giá chuẩn đầu ra"
                            >
                                <Edit3 size={13} />
                                <span>Cấu hình</span>
                            </button>
                        )}
                    </div>
                </div>

                {/* Hàng 2: Dải thông số gọn nhẹ, dễ hiểu, không dùng ký hiệu toán học rườm rà */}
                <div className="clo-unified-hero__meta-bar">
                    <div className="clo-detail-chips">
                        <div className="clo-stat-chip clo-stat-chip--blue" title="Số tín chỉ quy định">
                            <Award size={13} className="clo-stat-chip__icon" />
                            <strong className="clo-stat-chip__value">{course.credits} tín chỉ</strong>
                        </div>

                        {course.academic_term && (
                            <div className="clo-stat-chip clo-stat-chip--cyan" title="Học kỳ đang triển khai">
                                <Calendar size={13} className="clo-stat-chip__icon" />
                                <strong className="clo-stat-chip__value">{course.academic_term}</strong>
                            </div>
                        )}

                        <div className="clo-stat-chip clo-stat-chip--emerald" title="Điểm tối thiểu để một sinh viên được tính là đạt chuẩn đầu ra">
                            <Sliders size={13} className="clo-stat-chip__icon" />
                            <span className="clo-stat-chip__label">Đạt cá nhân:</span>
                            <strong className="clo-stat-chip__value">≥ {course.student_threshold ?? 50}%</strong>
                        </div>

                        <div className="clo-stat-chip clo-stat-chip--purple" title="Tỷ lệ sinh viên trong lớp cần đạt chuẩn để học phần đạt mục tiêu">
                            <Target size={13} className="clo-stat-chip__icon" />
                            <span className="clo-stat-chip__label">Mục tiêu lớp:</span>
                            <strong className="clo-stat-chip__value">≥ {course.class_target ?? 70}%</strong>
                        </div>

                        <div className="clo-stat-chip clo-stat-chip--slate" title="Chính sách lấy điểm bài thi khi sinh viên làm nhiều lần">
                            <span className="clo-stat-chip__label">Tính điểm:</span>
                            <strong className="clo-stat-chip__value">{course.attempt_policy === 'best' ? 'Lần cao nhất' : 'Lần mới nhất'}</strong>
                        </div>
                    </div>

                    {!canManageSyllabus && (
                        <div className="clo-readonly-hint">
                            <Info size={13} style={{ color: '#2563eb', flexShrink: 0 }} />
                            <span>Đề cương do Chủ nhiệm học phần thiết lập (Chế độ xem).</span>
                        </div>
                    )}
                </div>

                {/* Hàng 3: Thanh điều hướng 4 Tab ngắn gọn */}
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
                        <span>Thành phần điểm</span>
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
                        <span>Ma trận trọng số</span>
                    </button>

                    <button
                        type="button"
                        role="tab"
                        aria-selected={activeSubTab === 'attainment'}
                        className={`clo-tab-item ${activeSubTab === 'attainment' ? 'is-active' : ''}`}
                        onClick={() => setActiveSubTab('attainment')}
                    >
                        <BarChart3 size={15} />
                        <span>Kết quả OBE</span>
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
                    <AlignmentMatrixTab
                        course={course}
                        onSwitchTab={setActiveSubTab}
                    />
                )}

                {activeSubTab === 'attainment' && (
                    <CourseAttainmentTab
                        course={course}
                        courseId={courseId}
                        closList={clos}
                        componentsList={components}
                        onSwitchTab={setActiveSubTab}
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
