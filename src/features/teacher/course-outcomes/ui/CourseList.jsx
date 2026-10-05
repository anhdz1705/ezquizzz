import { useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import {
    BookOpen, Calendar, ChevronRight, Edit3, Filter,
    Layers, Plus, Search, Trash2, Award
} from 'lucide-react';
import * as api from '@/features/teacher/api';

export default function CourseList({ courses, onSelectCourse, onEditCourse, onDeleted, onAddCourse }) {
    const [search, setSearch] = useState('');
    const [termFilter, setTermFilter] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [deletingId, setDeletingId] = useState(null);

    // Extract unique terms for filter dropdown
    const availableTerms = useMemo(() => {
        const set = new Set();
        courses.forEach((c) => {
            if (c.academic_term) set.add(c.academic_term);
        });
        return Array.from(set);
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

    const handleDelete = async (course) => {
        if (!window.confirm(`Bạn có chắc chắn muốn xóa học phần [${course.code}] ${course.name} không?`)) {
            return;
        }

        setDeletingId(course.id);
        try {
            await api.deleteCourse(course.id);
            toast.success(`Đã xóa học phần ${course.code}!`);
            onDeleted(course.id);
        } catch (err) {
            toast.error(err.message || 'Không thể xóa học phần này.');
        } finally {
            setDeletingId(null);
        }
    };

    return (
        <div className="clo-panel">
            <div className="clo-header">
                <div className="clo-header__main">
                    <h2>Học phần & Chuẩn đầu ra (CLO)</h2>
                    <p>Quản lý cây mục tiêu đào tạo, chuẩn đầu ra và ma trận đánh giá học phần theo chuẩn DAU.</p>
                </div>
                <div className="clo-header__actions">
                    <button type="button" className="btn-primary" onClick={onAddCourse}>
                        <Plus size={18} style={{ marginRight: '6px' }} />
                        Thêm học phần
                    </button>
                </div>
            </div>

            <div className="clo-toolbar">
                <div className="clo-toolbar__search">
                    <Search size={18} color="#94a3b8" />
                    <input
                        type="text"
                        placeholder="Tìm theo mã học phần, tên học phần..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                    />
                </div>

                <div className="clo-toolbar__filters">
                    <select value={termFilter} onChange={(e) => setTermFilter(e.target.value)}>
                        <option value="">Tất cả học kỳ</option>
                        {availableTerms.map((term) => (
                            <option key={term} value={term}>
                                {term}
                            </option>
                        ))}
                    </select>

                    <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                        <option value="">Tất cả trạng thái</option>
                        <option value="active">Đang hoạt động</option>
                        <option value="archived">Đã lưu trữ</option>
                    </select>
                </div>
            </div>

            {filteredCourses.length === 0 ? (
                <div className="portal-empty-state" style={{ padding: '3rem 1.5rem', textAlign: 'center', background: '#fff', borderRadius: '12px', border: '1px dashed #cbd5e1' }}>
                    <BookOpen size={44} color="#94a3b8" style={{ margin: '0 auto 1rem' }} />
                    <h4 style={{ margin: '0 0 0.5rem 0', color: '#1e293b' }}>Chưa có học phần nào</h4>
                    <p style={{ color: '#64748b', margin: '0 0 1.25rem 0', fontSize: '0.9rem' }}>
                        {search || termFilter || statusFilter
                            ? 'Không tìm thấy học phần phù hợp với bộ lọc hiện tại.'
                            : 'Hãy bắt đầu tạo học phần mới để thiết lập chuẩn đầu ra và ma trận đánh giá.'}
                    </p>
                    {!search && !termFilter && !statusFilter && (
                        <button type="button" className="btn-primary" onClick={onAddCourse}>
                            <Plus size={16} style={{ marginRight: '6px' }} />
                            Tạo học phần đầu tiên
                        </button>
                    )}
                </div>
            ) : (
                <div className="clo-course-grid">
                    {filteredCourses.map((course) => (
                        <div key={course.id} className="clo-course-card">
                            <div>
                                <div className="clo-course-card__head">
                                    <span className="clo-course-card__code">{course.code}</span>
                                    <span className={`clo-badge clo-badge--${course.status}`}>
                                        {course.status === 'active' ? 'Hoạt động' : 'Lưu trữ'}
                                    </span>
                                </div>

                                <h3 className="clo-course-card__title">{course.name}</h3>
                                {course.name_en && (
                                    <div className="clo-course-card__subtitle">{course.name_en}</div>
                                )}

                                <div className="clo-course-card__meta">
                                    <span className="clo-meta-tag">
                                        <Award size={14} color="#6366f1" />
                                        {course.credits} Tín chỉ
                                    </span>
                                    {course.academic_term && (
                                        <span className="clo-meta-tag">
                                            <Calendar size={14} color="#0ea5e9" />
                                            {course.academic_term}
                                        </span>
                                    )}
                                    <span className="clo-meta-tag">
                                        <Layers size={14} color="#10b981" />
                                        {course.clos_count || 0} CLOs
                                    </span>
                                    <span className="clo-meta-tag">
                                        <Filter size={14} color="#f59e0b" />
                                        {course.components_count || 0} Thành phần
                                    </span>
                                </div>

                                {course.description && (
                                    <p style={{ fontSize: '0.85rem', color: '#64748b', margin: '0.5rem 0', lineClamp: 2, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                                        {course.description}
                                    </p>
                                )}
                            </div>

                            <div className="clo-course-card__footer">
                                <div className="clo-card-actions">
                                    <button
                                        type="button"
                                        className="portal-btn-icon"
                                        title="Chỉnh sửa học phần"
                                        onClick={() => onEditCourse(course)}
                                    >
                                        <Edit3 size={16} />
                                    </button>
                                    <button
                                        type="button"
                                        className="portal-btn-icon portal-btn-icon--danger"
                                        title="Xóa học phần"
                                        disabled={deletingId === course.id}
                                        onClick={() => handleDelete(course)}
                                    >
                                        <Trash2 size={16} />
                                    </button>
                                </div>

                                <button
                                    type="button"
                                    className="btn-secondary"
                                    style={{ padding: '0.4rem 0.85rem', fontSize: '0.85rem' }}
                                    onClick={() => onSelectCourse(course.id)}
                                >
                                    Chi tiết & CLO
                                    <ChevronRight size={16} style={{ marginLeft: '4px' }} />
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
