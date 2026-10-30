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
    SlidersHorizontal,
    Target,
    Trash2,
    X,
} from 'lucide-react';
import * as api from '@/features/teacher/api';
import ConfirmModal from '@/shared/ui/ConfirmModal';

export default function CourseList({ courses, onSelectCourse, onEditCourse, onDeleted, onAddCourse }) {
    const [search, setSearch] = useState('');
    const [termFilter, setTermFilter] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [deletingId, setDeletingId] = useState(null);
    const [viewMode, setViewMode] = useState('table'); // 'table' | 'cards'
    const [deleteTargetCourse, setDeleteTargetCourse] = useState(null);

    // Extract unique terms for filter dropdown
    const availableTerms = useMemo(() => {
        const set = new Set();
        courses.forEach((c) => {
            if (c.academic_term) set.add(c.academic_term);
        });
        return Array.from(set);
    }, [courses]);

    // Summary statistics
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

            const matchesTerm = !termFilter || c.academic_term === termFilter;
            const matchesStatus = !statusFilter || c.status === statusFilter;

            return matchesSearch && matchesTerm && matchesStatus;
        });
    }, [courses, search, termFilter, statusFilter]);

    const hasActiveFilters = Boolean(search.trim() || termFilter || statusFilter);

    const clearFilters = () => {
        setSearch('');
        setTermFilter('');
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
            {/* Header: Teacher Portal Standard */}
            <div className="teacher-heading teacher-heading--question-bank">
                <div className="teacher-heading-text teacher-heading-text--portal-page">
                    <h2>{onAddCourse ? 'Danh mục Học phần chuẩn & Chuẩn đầu ra (CLO)' : 'Học phần được phân công phụ trách'}</h2>
                    <p>{onAddCourse ? 'Quản lý danh mục học phần chuẩn của trường, chuẩn đầu ra (CLO) và ma trận thành phần đánh giá.' : 'Danh mục các học phần chuẩn do Ban đào tạo / Trưởng bộ môn ban hành và phân công cho bạn phụ trách.'}</p>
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

            {/* KPI Summary Bar (Matches Ngân hàng câu hỏi) */}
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

            {/* Workspace & Toolbar */}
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
                        <label className="qbank-search" style={{ width: '260px' }}>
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
                            style={{ width: '150px' }}
                            value={termFilter}
                            onChange={(e) => setTermFilter(e.target.value)}
                            aria-label="Lọc theo học kỳ"
                        >
                            <option value="">Tất cả học kỳ</option>
                            {availableTerms.map((term) => (
                                <option key={term} value={term}>
                                    {term}
                                </option>
                            ))}
                        </select>

                        <select
                            className="qbank-select"
                            style={{ width: '140px' }}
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
                        <h4>Chưa tìm thấy học phần phù hợp</h4>
                        <p>
                            {hasActiveFilters
                                ? 'Thử xóa các điều kiện tìm kiếm hoặc đổi học kỳ lọc.'
                                : 'Bắt đầu bằng việc thêm học phần mới để cấu hình chuẩn đầu ra (CLO).'}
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
                    /* Table View: Maximum information density matching Question Bank table */
                    <div className="clo-table-container">
                        <table className="clo-clos-table" aria-label="Bảng học phần">
                            <thead>
                                <tr>
                                    <th style={{ width: '110px', textAlign: 'left' }}>Mã HP</th>
                                    <th style={{ textAlign: 'left' }}>Tên học phần</th>
                                    <th style={{ width: '90px', textAlign: 'center' }}>Số TC</th>
                                    <th style={{ width: '130px', textAlign: 'center' }}>Học kỳ</th>
                                    <th style={{ width: '100px', textAlign: 'center' }}>Chuẩn CLO</th>
                                    <th style={{ width: '110px', textAlign: 'center' }}>Thành phần</th>
                                    <th style={{ width: '130px', textAlign: 'center' }}>Ngưỡng θ / τ</th>
                                    <th style={{ width: '110px', textAlign: 'center' }}>Trạng thái</th>
                                    <th style={{ width: '130px', textAlign: 'center' }}>Thao tác</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredCourses.map((c) => (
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
                                        <td style={{ textAlign: 'center' }}>
                                            <span className="clo-term-pill" title={c.academic_term_name || c.academic_term}>
                                                {c.academic_term || '—'}
                                            </span>
                                        </td>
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
                                ))}
                            </tbody>
                        </table>
                    </div>
                ) : (
                    /* Cards Grid View: Compact modern card representation */
                    <div className="clo-course-grid-compact">
                        {filteredCourses.map((course) => (
                            <div key={course.id} className="clo-card-compact">
                                <div className="clo-card-compact__head">
                                    <span className="clo-code-pill">{course.code}</span>
                                    <span className={`clo-status-tag ${course.status === 'active' ? 'is-active' : 'is-archived'}`}>
                                        {course.status === 'active' ? 'Hoạt động' : 'Lưu trữ'}
                                    </span>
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
                                        {course.academic_term && (
                                            <span className="clo-meta-tag">
                                                {course.academic_term}
                                            </span>
                                        )}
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
                                        Chi tiết & CLO
                                        <ArrowRight size={13} />
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </section>
            {/* Confirm Delete Course Modal */}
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
