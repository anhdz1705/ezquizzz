import { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import {
    ArrowLeft,
    Award,
    BarChart3,
    BookOpen,
    Calendar,
    Edit3,
    Grid,
    Layers,
    Loader2,
    PenTool,
    School,
    ShieldCheck,
    Sliders,
    Target,
    Users,
} from 'lucide-react';
import { useAuth } from '@/features/auth';
import * as api from '@/features/teacher/api';
import CloManagementTab from './CloManagementTab';
import ComponentsTab from './ComponentsTab';
import AlignmentMatrixTab from './AlignmentMatrixTab';
import CourseAttainmentTab from './CourseAttainmentTab';
import CourseFormModal from './CourseFormModal';

export default function CourseDetailView({ courseId, onBack, isAdminView = false }) {
    const { user } = useAuth();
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
    const isAdmin = Boolean(
        isAdminView
        || user?.role === 'admin'
        || course.user_system_role === 'admin'
        || course.assignment_role === 'admin'
    );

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
                        <span className="clo-role-pill clo-role-pill--lead">
                            <ShieldCheck size={13} />
                            {isAdmin ? 'Quản trị học vụ' : 'Giảng viên phụ trách'}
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

                    <button
                        type="button"
                        role="tab"
                        aria-selected={activeSubTab === 'faculty'}
                        className={`clo-tab-item ${activeSubTab === 'faculty' ? 'is-active' : ''}`}
                        onClick={() => setActiveSubTab('faculty')}
                    >
                        <Users size={15} />
                        <span>Giảng viên &amp; Lớp HP</span>
                        <span className="clo-tab-count">{(course.teacher_team || []).length}</span>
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
                        canManageSyllabus={canManageSyllabus}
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

                {activeSubTab === 'faculty' && (
                    <div className="clo-faculty-pane">
                        <div className="clo-faculty-grid">
                            {/* Khối 1: Đội ngũ Giảng viên & Phân công Nhiệm vụ Chuyên môn */}
                            <section className="clo-faculty-card">
                                <header className="clo-faculty-card__head">
                                    <div>
                                        <h3><Users size={16} /> Đội ngũ Giảng viên &amp; Nhiệm vụ trên Học phần</h3>
                                        <p>Phân định rõ ai giảng dạy lớp học phần, ai biên soạn ngân hàng câu hỏi CLO và ai phản biện độc lập.</p>
                                    </div>
                                    <span className="clo-slim-pill">{(course.teacher_team || []).length} giảng viên</span>
                                </header>
                                {(course.teacher_team || []).length > 0 ? (
                                    <div className="clo-faculty-list">
                                        {(course.teacher_team || []).map((t) => {
                                            const roles = Array.isArray(t.roles) ? t.roles : [];
                                            const canAuthor = roles.includes('author') || roles.includes('course_lead') || roles.includes('primary_instructor');
                                            const canReview = roles.includes('reviewer');
                                            const isInstructor = roles.includes('instructor') || roles.includes('course_lead') || roles.includes('primary_instructor') || (t.classes || []).length > 0;
                                            return (
                                                <div key={t.teacher_id} className="clo-faculty-item">
                                                    <div className="clo-faculty-item__identity">
                                                        <div className="clo-faculty-item__avatar">
                                                            {String(t.teacher_name || 'G').trim().charAt(0).toUpperCase()}
                                                        </div>
                                                        <div>
                                                            <strong>{t.teacher_name}</strong>
                                                            <span>{t.teacher_email}{t.teacher_department ? ` · ${t.teacher_department}` : ''}</span>
                                                        </div>
                                                    </div>
                                                    <div className="clo-faculty-item__roles">
                                                        {isInstructor && (
                                                            <span className="clo-faculty-role-badge is-instructor">
                                                                <BookOpen size={11} />
                                                                Giảng dạy{(t.classes || []).length > 0 ? ` (${t.classes.join(', ')})` : ''}
                                                            </span>
                                                        )}
                                                        {canAuthor && (
                                                            <span className="clo-faculty-role-badge is-author">
                                                                <PenTool size={11} />
                                                                Biên soạn ngân hàng đề
                                                            </span>
                                                        )}
                                                        {canReview && (
                                                            <span className="clo-faculty-role-badge is-reviewer">
                                                                <ShieldCheck size={11} />
                                                                Phản biện câu hỏi
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                ) : (
                                    <div className="clo-empty-state" style={{ minHeight: '180px' }}>
                                        <Users size={28} className="clo-empty-icon" />
                                        <h4>Chưa có giảng viên được phân công</h4>
                                        <p>Phòng Đào tạo có thể phân công giảng viên phụ trách học phần này tại mục Phân công Giảng viên.</p>
                                    </div>
                                )}
                            </section>

                            {/* Khối 2: Danh sách Lớp học phần của môn này */}
                            <section className="clo-faculty-card">
                                <header className="clo-faculty-card__head">
                                    <div>
                                        <h3><School size={16} /> Các Lớp học phần đang mở của môn [{course.code}]</h3>
                                        <p>Danh sách các lớp học phần triển khai giảng dạy và tổ chức khảo thí theo đề cương môn học.</p>
                                    </div>
                                    <span className="clo-slim-pill">{(course.course_classes || []).length} lớp</span>
                                </header>
                                {(course.course_classes || []).length > 0 ? (
                                    <div className="clo-faculty-classes-list">
                                        {(course.course_classes || []).map((cls) => (
                                            <div key={cls.id} className="clo-faculty-class-row">
                                                <div className="clo-faculty-class-row__main">
                                                    <span className="clo-code-pill">{cls.class_code}</span>
                                                    <div>
                                                        <strong>{cls.class_name || course.name}</strong>
                                                        <span>
                                                            GV đứng lớp: <b>{cls.teacher_name || 'Chưa gán'}</b>
                                                            {cls.semester_name ? ` · ${cls.semester_name}` : ''}
                                                        </span>
                                                    </div>
                                                </div>
                                                <div className="clo-faculty-class-row__count">
                                                    <strong>{cls.student_count || 0}</strong>
                                                    <small>sinh viên</small>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="clo-empty-state" style={{ minHeight: '180px' }}>
                                        <School size={28} className="clo-empty-icon" />
                                        <h4>Chưa có lớp học phần nào</h4>
                                        <p>Học phần này hiện chưa mở lớp giảng dạy trong học kỳ.</p>
                                    </div>
                                )}
                            </section>
                        </div>
                    </div>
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
