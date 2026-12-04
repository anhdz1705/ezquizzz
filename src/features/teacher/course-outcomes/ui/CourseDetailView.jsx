import { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import {
    ArrowLeft,
    ArrowRight,
    Award,
    BarChart3,
    Edit3,
    Layers,
    Loader2,
    PenTool,
    School,
    ShieldCheck,
    Sliders,
    Target,
    Users,
} from 'lucide-react';
import * as api from '@/features/teacher/api';
import CloManagementTab from './CloManagementTab';
import ComponentsTab from './ComponentsTab';
import CourseFormModal from './CourseFormModal';

export default function CourseDetailView({ courseId, onBack }) {
    const navigate = useNavigate();
    const location = useLocation();
    const [course, setCourse] = useState(null);
    const [clos, setClos] = useState([]);
    const [components, setComponents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [activeSubTab, setActiveSubTab] = useState('clos');
    const [editModalOpen, setEditModalOpen] = useState(false);

    const handleOpenObeReport = () => {
        const isAdminPortal = location.pathname.startsWith('/admin');
        const basePath = isAdminPortal ? '/admin/dashboard' : '/teacher/dashboard';
        navigate(`${basePath}?tab=results&view=obe&courseId=${courseId}`);
    };

    const loadCourseData = useCallback(async () => {
        setLoading(true);
        try {
            const [courseRes, closRes, componentsRes] = await Promise.all([
                api.getCourse(courseId),
                api.getCourseClos(courseId),
                typeof api.getComponents === 'function'
                    ? api.getComponents(courseId).catch(() => null)
                    : Promise.resolve(null),
            ]);
            const resolvedCourse = courseRes?.course || courseRes?.data || null;
            setCourse(resolvedCourse);
            setClos(closRes?.clos || closRes?.data || (Array.isArray(closRes) ? closRes : []));
            const resolvedComponents = componentsRes?.components
                || componentsRes?.data
                || (Array.isArray(componentsRes) ? componentsRes : null)
                || resolvedCourse?.components
                || [];
            setComponents(resolvedComponents);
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
                <p>Hệ thống đang chuẩn bị danh sách Chuẩn đầu ra (CLO) và thông tin học phần.</p>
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

    return (
        <div className="teacher-question-bank clo-section">
            <header className="clo-unified-hero clo-unified-hero--compact">
                {/* Hàng 1: Nút quay lại + Định danh học phần + Nút cấu hình trên cùng 1 hàng */}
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
                    </div>

                    <div className="clo-unified-hero__actions">
                        <button
                            type="button"
                            className="clo-btn-compact-primary"
                            onClick={handleOpenObeReport}
                            title="Mở báo cáo tổng hợp OBE & so sánh lớp của học phần này trong mục Báo cáo & Thống kê"
                        >
                            <BarChart3 size={13} />
                            <span>Xem báo cáo OBE</span>
                            <ArrowRight size={13} />
                        </button>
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

                {/* Hàng 2: Dải thông số cốt lõi gọn nhẹ */}
                <div className="clo-unified-hero__meta-bar">
                    <div className="clo-detail-chips">
                        <div className="clo-stat-chip clo-stat-chip--blue" title="Số tín chỉ quy định">
                            <Award size={13} className="clo-stat-chip__icon" />
                            <strong className="clo-stat-chip__value">{course.credits} tín chỉ</strong>
                        </div>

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
                    </div>
                </div>

                {/* Hàng 3: Thanh điều hướng 3 Tab cấu hình Học phần */}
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
                        <span>Thành phần đánh giá</span>
                        <span className="clo-tab-count">{components.length}</span>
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

                {activeSubTab === 'faculty' && (
                    <div className="clo-faculty-pane">
                        <div className="clo-faculty-grid">
                            {/* Khối 1: Hội đồng Biên soạn & Phản biện Ngân hàng Đề (Cấp Học phần — Nhiều GV) */}
                            {(() => {
                                const questionBankTeam = (course.teacher_team || []).filter((t) => {
                                    const roles = Array.isArray(t.roles) ? t.roles : [];
                                    return roles.includes('author') || roles.includes('reviewer');
                                });
                                return (
                                    <section className="clo-faculty-card">
                                        <header className="clo-faculty-card__head">
                                            <h3><Users size={16} /> Hội đồng Biên soạn &amp; Phản biện Ngân hàng Đề</h3>
                                            <span className="clo-slim-pill">{questionBankTeam.length} giảng viên</span>
                                        </header>
                                        {questionBankTeam.length > 0 ? (
                                            <div className="clo-faculty-list">
                                                {questionBankTeam.map((t) => {
                                                    const roles = Array.isArray(t.roles) ? t.roles : [];
                                                    const canAuthor = roles.includes('author');
                                                    const canReview = roles.includes('reviewer');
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
                                                                {canAuthor && (
                                                                    <span className="clo-faculty-role-badge is-author">
                                                                        <PenTool size={11} />
                                                                        Biên soạn ngân hàng đề
                                                                    </span>
                                                                )}
                                                                {canReview && (
                                                                    <span className="clo-faculty-role-badge is-reviewer">
                                                                        <ShieldCheck size={11} />
                                                                        Phản biện ngân hàng đề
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
                                                <h4>Chưa phân công Hội đồng Ngân hàng Đề</h4>
                                                <p>Quản trị viên có thể phân công các giảng viên biên soạn và phản biện ngân hàng câu hỏi cho học phần này tại mục Phân công ngân hàng đề.</p>
                                            </div>
                                        )}
                                    </section>
                                );
                            })()}

                            {/* Khối 2: Phân công Giảng viên Giảng dạy theo Lớp học phần (Mỗi lớp 01 Giảng viên) */}
                            <section className="clo-faculty-card">
                                <header className="clo-faculty-card__head">
                                    <h3><School size={16} /> Giảng viên Giảng dạy theo Lớp học phần</h3>
                                    <span className="clo-slim-pill">{(course.course_classes || []).length} lớp</span>
                                </header>
                                {(course.course_classes || []).length > 0 ? (
                                    <div className="clo-faculty-classes-list">
                                        {(course.course_classes || []).map((cls) => (
                                            <div key={cls.id} className="clo-faculty-class-row">
                                                <div className="clo-faculty-class-row__main">
                                                    <span className="clo-code-pill">{cls.class_code}</span>
                                                    <div className="clo-faculty-class-row__info">
                                                        <strong>{cls.class_name || course.name}</strong>
                                                        <span>
                                                            GV: <b style={{ color: '#047857' }}>{cls.teacher_name || 'Chưa gán'}</b>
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
