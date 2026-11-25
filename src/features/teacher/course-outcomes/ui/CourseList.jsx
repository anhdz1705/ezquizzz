import { useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import {
    ArrowRight,
    Award,
    BookOpen,
    CheckCircle2,
    Edit3,
    GraduationCap,
    Layers,
    LayoutGrid,
    LayoutList,
    Plus,
    Search,
    ShieldCheck,
    SlidersHorizontal,
    Target,
    Trash2,
    X,
} from 'lucide-react';
import * as api from '@/features/teacher/api';
import ConfirmModal from '@/shared/ui/ConfirmModal';

function getCourseRoleBadges(course = {}) {
    const roles = Array.isArray(course.assigned_roles) && course.assigned_roles.length > 0
        ? course.assigned_roles
        : [course.assignment_role || 'instructor'];
    const badges = [];
    if (roles.includes('author') || course.can_author_questions) {
        badges.push({
            key: 'author',
            label: '✍️ Tạo ngân hàng',
            fullLabel: 'Người tạo ngân hàng câu hỏi theo CLO',
            bg: '#eff6ff',
            color: '#1d4ed8',
            border: '#bfdbfe',
        });
    }
    if (roles.includes('reviewer') || course.can_review_questions) {
        badges.push({
            key: 'reviewer',
            label: '🔍 Phản biện',
            fullLabel: 'Người phản biện & thẩm định ngân hàng câu hỏi',
            bg: '#fffbeb',
            color: '#b45309',
            border: '#fde68a',
        });
    }
    if (roles.includes('instructor') || roles.includes('course_lead') || roles.includes('primary_instructor') || course.is_instructor) {
        badges.push({
            key: 'instructor',
            label: '🏫 Giảng dạy',
            fullLabel: 'Giảng viên phụ trách giảng dạy lớp học phần',
            bg: '#ecfdf5',
            color: '#047857',
            border: '#a7f3d0',
        });
    }
    if (badges.length === 0) {
        badges.push({
            key: 'instructor',
            label: 'GV phụ trách',
            fullLabel: 'Giảng viên phụ trách học phần',
            bg: '#eef2ff',
            color: '#4338ca',
            border: '#c7d2fe',
        });
    }
    return badges;
}

export default function CourseList({ courses, onSelectCourse, onEditCourse, onDeleted, onAddCourse }) {
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [deletingId, setDeletingId] = useState(null);
    const [viewMode, setViewMode] = useState('table'); // 'table' | 'cards'
    const [deleteTargetCourse, setDeleteTargetCourse] = useState(null);

    const stats = useMemo(() => {
        const total = courses.length;
        const totalClos = courses.reduce((sum, c) => sum + Number(c.clos_count ?? c.active_clo_count ?? 0), 0);
        const totalComponents = courses.reduce((sum, c) => sum + Number(c.components_count ?? c.component_count ?? 0), 0);
        const activeCount = courses.filter((c) => c.status === 'active').length;
        const activePercent = total > 0 ? Math.round((activeCount / total) * 100) : 0;

        return { total, totalClos, totalComponents, activeCount, activePercent };
    }, [courses]);

    const filteredCourses = useMemo(() => {
        return courses.filter((c) => {
            const matchesSearch =
                !search.trim() ||
                c.code.toLowerCase().includes(search.toLowerCase()) ||
                c.name.toLowerCase().includes(search.toLowerCase()) ||
                (c.name_en && c.name_en.toLowerCase().includes(search.toLowerCase()));

            const matchesStatus = !statusFilter || c.status === statusFilter;

            return matchesSearch && matchesStatus;
        });
    }, [courses, search, statusFilter]);

    const hasActiveFilters = Boolean(search.trim() || statusFilter);

    const clearFilters = () => {
        setSearch('');
        setStatusFilter('');
    };

    const handleDelete = (course) => {
        setDeleteTargetCourse(course);
    };

    const handleConfirmDeleteCourse = async () => {
        if (!deleteTargetCourse) return;
        setDeletingId(deleteTargetCourse.id);
        try {
            const res = await api.deleteCourse(deleteTargetCourse.id);
            if (res?.archived) {
                toast.info(res.message || `Học phần ${deleteTargetCourse.code} đã được chuyển sang trạng thái Đã khóa (Lưu trữ).`);
            } else {
                toast.success(res?.message || `Đã xóa học phần ${deleteTargetCourse.code}!`);
            }
            onDeleted(deleteTargetCourse.id);
            setDeleteTargetCourse(null);
        } catch (err) {
            toast.error(err.message || 'Không thể xóa học phần này.');
        } finally {
            setDeletingId(null);
        }
    };

    return (
        <section className="teacher-question-bank clo-section">
            <div className="teacher-heading teacher-heading--question-bank">
                <div className="teacher-heading__intro">
                    <span className="teacher-heading__icon" aria-hidden="true">
                        <BookOpen size={16} />
                    </span>
                    <div className="teacher-heading-text teacher-heading-text--portal-page">
                        <h2>{onAddCourse ? 'Danh mục Học phần chuẩn & Chuẩn đầu ra (CLO)' : 'Học phần phụ trách & Chuẩn đầu ra (CLO)'}</h2>
                        <p>
                            {onAddCourse
                                ? 'Quản lý danh mục học phần chuẩn của trường, chuẩn đầu ra (CLO) và ma trận thành phần đánh giá.'
                                : 'Tra cứu đề cương học phần được phân công, thiết lập chuẩn đầu ra CLO, ma trận đánh giá và theo dõi mức độ đạt chuẩn OBE.'}
                        </p>
                    </div>
                </div>
                {onAddCourse && (
                    <div className="teacher-question-actions">
                        <button type="button" className="teacher-btn-primary" onClick={onAddCourse}>
                            <Plus size={17} />
                            Thêm học phần
                        </button>
                    </div>
                )}
            </div>

            <section className="qbank-summary" aria-label="Tóm tắt học phần và chuẩn đầu ra">
                <article className="qbank-summary__metric qbank-summary__metric--blue">
                    <span className="qbank-summary__icon" aria-hidden="true"><GraduationCap size={18} /></span>
                    <div><span>Tổng số học phần</span><strong>{stats.total}</strong></div>
                </article>
                <article className="qbank-summary__metric qbank-summary__metric--green">
                    <span className="qbank-summary__icon" aria-hidden="true"><Target size={18} /></span>
                    <div><span>Chuẩn đầu ra (CLO)</span><strong>{stats.totalClos}</strong></div>
                </article>
                <article className="qbank-summary__metric qbank-summary__metric--amber">
                    <span className="qbank-summary__icon" aria-hidden="true"><Layers size={18} /></span>
                    <div><span>Thành phần đánh giá</span><strong>{stats.totalComponents}</strong></div>
                </article>
                <div className="qbank-summary__readiness">
                    <div>
                        <span><CheckCircle2 size={14} /> Học phần đang áp dụng</span>
                        <strong>{stats.activePercent}%</strong>
                    </div>
                    <div className="qbank-summary__track" role="progressbar" aria-valuenow={stats.activePercent} aria-valuemin="0" aria-valuemax="100">
                        <span style={{ width: `${stats.activePercent}%` }} />
                    </div>
                    <small>{stats.activeCount}/{stats.total} học phần đang hoạt động</small>
                </div>
            </section>

            <section className="qbank-workspace" aria-label="Danh sách học phần">
                <header className="qbank-toolbar qbank-toolbar--inline">
                    <div className="qbank-toolbar__intro">
                        <span className="qbank-toolbar__icon" aria-hidden="true"><SlidersHorizontal size={17} /></span>
                        <div className="qbank-toolbar__title-wrap">
                            <strong>Danh sách học phần</strong>
                            <span className="qbank-count-pill">{filteredCourses.length} kết quả</span>
                        </div>
                    </div>
                    <div className="qbank-toolbar__controls">
                        <label className="qbank-search" style={{ width: '250px' }}>
                            <span className="sr-only">Tìm kiếm học phần</span>
                            <Search size={16} aria-hidden="true" />
                            <input
                                type="search"
                                placeholder="Tìm theo mã hoặc tên học phần..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                aria-label="Tìm kiếm theo mã hoặc tên học phần"
                            />
                        </label>

                        <select
                            className="qbank-select"
                            style={{ width: '145px' }}
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value)}
                            aria-label="Lọc theo trạng thái"
                        >
                            <option value="">Tất cả trạng thái</option>
                            <option value="active">Đang hoạt động</option>
                            <option value="archived">Đã lưu trữ</option>
                        </select>

                        {hasActiveFilters && (
                            <button
                                type="button"
                                className="qbank-clear-filters"
                                onClick={clearFilters}
                                title="Xóa các bộ lọc"
                            >
                                <X size={14} />
                                <span>Xóa lọc</span>
                            </button>
                        )}

                        <div className="clo-view-switcher" role="group" aria-label="Kiểu hiển thị">
                            <button
                                type="button"
                                className={`clo-view-btn ${viewMode === 'table' ? 'is-active' : ''}`}
                                onClick={() => setViewMode('table')}
                                title="Chế độ bảng (tối ưu mật độ)"
                                aria-pressed={viewMode === 'table'}
                            >
                                <LayoutList size={16} />
                            </button>
                            <button
                                type="button"
                                className={`clo-view-btn ${viewMode === 'cards' ? 'is-active' : ''}`}
                                onClick={() => setViewMode('cards')}
                                title="Chế độ lưới thẻ"
                                aria-pressed={viewMode === 'cards'}
                            >
                                <LayoutGrid size={16} />
                            </button>
                        </div>
                    </div>
                </header>

                {filteredCourses.length === 0 ? (
                    <div className="portal-empty-state clo-empty-state">
                        <BookOpen size={40} className="clo-empty-icon" />
                        <h4>{hasActiveFilters ? 'Không tìm thấy học phần phù hợp' : 'Chưa có học phần được phân công'}</h4>
                        <p>
                            {hasActiveFilters
                                ? 'Thử xóa các điều kiện tìm kiếm hoặc đổi vai trò / trạng thái lọc.'
                                : onAddCourse
                                    ? 'Bắt đầu bằng việc thêm học phần mới để cấu hình chuẩn đầu ra (CLO).'
                                    : 'Tài khoản của bạn hiện chưa được phân công phụ trách học phần nào. Vui lòng liên hệ Quản trị viên đào tạo để được phân công.'}
                        </p>
                        {hasActiveFilters ? (
                            <button type="button" className="teacher-btn-secondary" onClick={clearFilters}>
                                Xóa bộ lọc
                            </button>
                        ) : onAddCourse ? (
                            <button type="button" className="teacher-btn-primary" onClick={onAddCourse}>
                                <Plus size={16} />
                                Thêm học phần đầu tiên
                            </button>
                        ) : null}
                    </div>
                ) : viewMode === 'table' ? (
                    <div className="clo-table-container">
                        <table className="clo-clos-table" aria-label="Bảng học phần">
                            <thead>
                                <tr>
                                    <th style={{ width: '110px', textAlign: 'left' }}>Mã HP</th>
                                    <th style={{ textAlign: 'left' }}>Tên học phần</th>
                                    <th style={{ width: '85px', textAlign: 'center' }}>Số TC</th>
                                    {!onAddCourse && (
                                        <th style={{ width: '145px', textAlign: 'center' }}>Vai trò phụ trách</th>
                                    )}
                                    <th style={{ width: '100px', textAlign: 'center' }}>Chuẩn CLO</th>
                                    <th style={{ width: '110px', textAlign: 'center' }}>Thành phần</th>
                                    <th style={{ width: '130px', textAlign: 'center' }}>Ngưỡng θ / τ</th>
                                    <th style={{ width: '110px', textAlign: 'center' }}>Trạng thái</th>
                                    <th style={{ width: '130px', textAlign: 'center' }}>Thao tác</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredCourses.map((c) => {
                                    const roleBadges = getCourseRoleBadges(c);
                                    return (
                                        <tr key={c.id} className="qbank-question-row clo-row-interactive">
                                            <td style={{ textAlign: 'left' }}>
                                                <span className="clo-code-pill">{c.code}</span>
                                            </td>
                                            <td style={{ textAlign: 'left' }}>
                                                <div className="clo-course-main-cell">
                                                    <button
                                                        type="button"
                                                        className="clo-table-course-title"
                                                        onClick={() => onSelectCourse(c.id)}
                                                        title="Mở chi tiết học phần & CLO"
                                                    >
                                                        {c.name}
                                                    </button>
                                                    {c.name_en && (
                                                        <span className="clo-table-course-subtitle">{c.name_en}</span>
                                                    )}
                                                </div>
                                            </td>
                                            <td style={{ textAlign: 'center' }}>
                                                <span className="clo-tc-pill">{c.credits} TC</span>
                                            </td>
                                            {!onAddCourse && (
                                                <td style={{ textAlign: 'center' }}>
                                                    <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 4 }}>
                                                        {roleBadges.map((roleMeta) => (
                                                            <span
                                                                key={roleMeta.key}
                                                                style={{
                                                                    display: 'inline-flex',
                                                                    alignItems: 'center',
                                                                    gap: 4,
                                                                    padding: '2px 8px',
                                                                    borderRadius: 999,
                                                                    fontSize: '11px',
                                                                    fontWeight: 650,
                                                                    background: roleMeta.bg,
                                                                    color: roleMeta.color,
                                                                    border: `1px solid ${roleMeta.border}`,
                                                                    whiteSpace: 'nowrap',
                                                                }}
                                                                title={roleMeta.fullLabel}
                                                            >
                                                                {roleMeta.label}
                                                            </span>
                                                        ))}
                                                    </div>
                                                </td>
                                            )}
                                            <td style={{ textAlign: 'center' }}>
                                                <span className="clo-count-badge clo-count-badge--clos">
                                                    {c.clos_count ?? c.active_clo_count ?? 0} CLOs
                                                </span>
                                            </td>
                                            <td style={{ textAlign: 'center' }}>
                                                <span className="clo-count-badge clo-count-badge--comps">
                                                    {c.components_count ?? c.component_count ?? 0} mục
                                                </span>
                                            </td>
                                            <td style={{ textAlign: 'center' }}>
                                                <div className="clo-threshold-cell">
                                                    <span>θ: {c.student_threshold ?? 50}%</span>
                                                    <span className="clo-sep">|</span>
                                                    <span>τ: {c.class_target ?? 70}%</span>
                                                </div>
                                            </td>
                                            <td style={{ textAlign: 'center' }}>
                                                <span className={`clo-status-tag ${c.status === 'active' ? 'is-active' : 'is-archived'}`}>
                                                    {c.status === 'active' ? 'Hoạt động' : 'Lưu trữ'}
                                                </span>
                                            </td>
                                            <td style={{ textAlign: 'center' }}>
                                                <div className="clo-table-actions">
                                                    <button
                                                        type="button"
                                                        className="clo-btn-detail"
                                                        onClick={() => onSelectCourse(c.id)}
                                                        title="Xem chi tiết & CLO"
                                                    >
                                                        <span>Chi tiết</span>
                                                        <ArrowRight size={13} />
                                                    </button>
                                                    {onEditCourse && (
                                                        <button
                                                            type="button"
                                                            className="clo-btn-icon"
                                                            onClick={() => onEditCourse(c)}
                                                            title="Chỉnh sửa học phần"
                                                            aria-label={`Sửa ${c.code}`}
                                                        >
                                                            <Edit3 size={15} />
                                                        </button>
                                                    )}
                                                    {onDeleted && (
                                                        <button
                                                            type="button"
                                                            className="clo-btn-icon is-danger"
                                                            onClick={() => handleDelete(c)}
                                                            disabled={deletingId === c.id}
                                                            title="Xóa học phần"
                                                            aria-label={`Xóa ${c.code}`}
                                                        >
                                                            <Trash2 size={15} />
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                ) : (
                    <div className="clo-course-grid-compact">
                        {filteredCourses.map((course) => {
                            const roleBadges = getCourseRoleBadges(course);
                            return (
                                <div key={course.id} className="clo-card-compact">
                                    <div className="clo-card-compact__head">
                                        <span className="clo-code-pill">{course.code}</span>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
                                            {!onAddCourse && roleBadges.map((roleMeta) => (
                                                <span
                                                    key={roleMeta.key}
                                                    style={{
                                                        display: 'inline-flex',
                                                        alignItems: 'center',
                                                        gap: 4,
                                                        padding: '2px 8px',
                                                        borderRadius: 999,
                                                        fontSize: '11px',
                                                        fontWeight: 650,
                                                        background: roleMeta.bg,
                                                        color: roleMeta.color,
                                                        border: `1px solid ${roleMeta.border}`,
                                                    }}
                                                    title={roleMeta.fullLabel}
                                                >
                                                    {roleMeta.label}
                                                </span>
                                            ))}
                                            <span className={`clo-status-tag ${course.status === 'active' ? 'is-active' : 'is-archived'}`}>
                                                {course.status === 'active' ? 'Hoạt động' : 'Lưu trữ'}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="clo-card-compact__body">
                                        <h3
                                            className="clo-card-compact__title"
                                            onClick={() => onSelectCourse(course.id)}
                                        >
                                            {course.name}
                                        </h3>
                                        {course.name_en && (
                                            <p className="clo-card-compact__sub">{course.name_en}</p>
                                        )}

                                        <div className="clo-card-compact__meta-row">
                                            <span className="clo-meta-tag">
                                                <Award size={13} /> {course.credits} Tín chỉ
                                            </span>
                                            <span className="clo-meta-tag clo-meta-tag--clo">
                                                <Target size={13} /> {course.clos_count ?? course.active_clo_count ?? 0} CLOs
                                            </span>
                                            <span className="clo-meta-tag clo-meta-tag--comp">
                                                <Layers size={13} /> {course.components_count ?? course.component_count ?? 0} Đánh giá
                                            </span>
                                        </div>
                                    </div>

                                    <div className="clo-card-compact__footer">
                                        <div className="qbank-actions">
                                            {onEditCourse && (
                                                <button
                                                    type="button"
                                                    onClick={() => onEditCourse(course)}
                                                    title="Sửa học phần"
                                                >
                                                    <Edit3 size={15} />
                                                </button>
                                            )}
                                            {onDeleted && (
                                                <button
                                                    type="button"
                                                    className="is-danger"
                                                    disabled={deletingId === course.id}
                                                    onClick={() => handleDelete(course)}
                                                    title="Xóa học phần"
                                                >
                                                    <Trash2 size={15} />
                                                </button>
                                            )}
                                        </div>

                                        <button
                                            type="button"
                                            className="clo-btn-detail"
                                            onClick={() => onSelectCourse(course.id)}
                                        >
                                            Chi tiết &amp; CLO
                                            <ArrowRight size={13} />
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </section>

            <ConfirmModal
                isOpen={Boolean(deleteTargetCourse)}
                title="Xác nhận xóa Học phần"
                message={
                    deleteTargetCourse && (
                        <div>
                            <p style={{ margin: 0, color: '#334155' }}>
                                Bạn có chắc chắn muốn xóa học phần{' '}
                                <strong style={{ color: '#0f172a' }}>
                                    [{deleteTargetCourse.code}] {deleteTargetCourse.name}
                                </strong>?
                            </p>
                            <p style={{ margin: '6px 0 0', fontSize: '12.5px', color: '#64748b' }}>
                                Tất cả Chuẩn đầu ra (CLO), thành phần đánh giá và cấu hình ma trận tương thích của học phần này sẽ bị xóa.
                            </p>
                        </div>
                    )
                }
                confirmText="Xóa học phần"
                cancelText="Hủy bỏ"
                variant="danger"
                loading={Boolean(deletingId)}
                onConfirm={handleConfirmDeleteCourse}
                onClose={() => setDeleteTargetCourse(null)}
            />
        </section>
    );
}
