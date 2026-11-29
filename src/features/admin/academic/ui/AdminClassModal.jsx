import { useState, useEffect, useMemo, useRef } from 'react';
import { X, Layers, Search, Check, ChevronDown, UserCheck } from 'lucide-react';
import { toast } from 'react-toastify';
import {
    createAdminClass,
    updateAdminClass,
    getAvailableTeachers,
    formatSemesterLabel,
} from '../api/adminAcademicApi';

export default function AdminClassModal({
    isOpen,
    onClose,
    editingClass = null,
    courses = [],
    semesters = [],
    defaultCourseId = null,
    defaultSemesterId = null,
    onSuccess,
}) {
    const isEditing = Boolean(editingClass);
    const [teachers, setTeachers] = useState([]);
    const [loadingTeachers, setLoadingTeachers] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [teacherSearch, setTeacherSearch] = useState('');
    const [dropdownOpen, setDropdownOpen] = useState(false);
    const comboboxRef = useRef(null);

    const [formData, setFormData] = useState({
        class_code: '',
        class_name: '',
        course_id: '',
        semester_id: '',
        teacher_id: '',
        room: '',
        schedule_desc: '',
        status: 'active',
    });

    useEffect(() => {
        if (isOpen && !isEditing) {
            setLoadingTeachers(true);
            getAvailableTeachers()
                .then((res) => {
                    const list = res.teachers || res || [];
                    setTeachers(list);
                })
                .catch((err) => {
                    console.error('Failed to load teachers:', err);
                })
                .finally(() => {
                    setLoadingTeachers(false);
                });
        }
    }, [isOpen, isEditing]);

    useEffect(() => {
        if (!isOpen) return;
        setTeacherSearch('');
        setDropdownOpen(false);
        if (editingClass) {
            setFormData({
                class_code: editingClass.class_code || '',
                class_name: editingClass.class_name || '',
                course_id: editingClass.course_id ? String(editingClass.course_id) : '',
                semester_id: editingClass.semester_id ? String(editingClass.semester_id) : '',
                teacher_id: editingClass.teacher_id ? String(editingClass.teacher_id) : '',
                room: editingClass.room || '',
                schedule_desc: editingClass.schedule_desc || '',
                status: editingClass.status || 'active',
            });
        } else {
            const semId = defaultSemesterId || (semesters[0]?.id ? String(semesters[0].id) : '');
            const cId = defaultCourseId || (courses[0]?.id ? String(courses[0].id) : '');
            setFormData({
                class_code: '',
                class_name: '',
                course_id: cId,
                semester_id: semId,
                teacher_id: '',
                room: '',
                schedule_desc: '',
                status: 'active',
            });
        }
    }, [editingClass, isOpen, defaultCourseId, defaultSemesterId, courses, semesters]);

    useEffect(() => {
        if (!dropdownOpen) return undefined;
        const handleClickOutside = (event) => {
            if (comboboxRef.current && !comboboxRef.current.contains(event.target)) {
                setDropdownOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [dropdownOpen]);

    const selectedTeacher = useMemo(
        () => teachers.find((t) => String(t.id) === String(formData.teacher_id)) || null,
        [teachers, formData.teacher_id]
    );

    const matchingTeachers = useMemo(() => {
        const q = teacherSearch.trim().toLowerCase();
        const list = teachers.filter((t) => {
            if (!q) return true;
            return (
                (t.name && t.name.toLowerCase().includes(q))
                || (t.email && t.email.toLowerCase().includes(q))
                || (t.department && t.department.toLowerCase().includes(q))
                || (t.school && t.school.toLowerCase().includes(q))
            );
        });
        return list.slice(0, 6);
    }, [teachers, teacherSearch]);

    if (!isOpen) return null;

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData((prev) => ({ ...prev, [name]: value }));
    };

    const handleSelectTeacher = (teacherIdStr) => {
        setFormData((prev) => ({ ...prev, teacher_id: teacherIdStr }));
        setTeacherSearch('');
        setDropdownOpen(false);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        const classCode = formData.class_code.trim();
        const className = formData.class_name.trim();

        if (!classCode) {
            toast.error('Vui lòng nhập Mã lớp học phần (VD: DBS201.01).');
            return;
        }
        if (!className) {
            toast.error('Vui lòng nhập Tên lớp học phần.');
            return;
        }
        if (!formData.course_id) {
            toast.error('Vui lòng chọn Học phần.');
            return;
        }
        if (!formData.semester_id) {
            toast.error('Vui lòng chọn Học kỳ.');
            return;
        }
        if (!isEditing && !formData.teacher_id) {
            toast.error('Vui lòng tìm và chọn Giảng viên giảng dạy lớp học phần.');
            return;
        }

        setSubmitting(true);
        try {
            if (isEditing) {
                await updateAdminClass(editingClass.id, {
                    class_code: classCode,
                    class_name: className,
                    room: formData.room.trim() || null,
                    schedule_desc: formData.schedule_desc.trim() || null,
                    status: formData.status,
                });
                toast.success(`Cập nhật lớp học phần ${classCode} thành công!`);
            } else {
                await createAdminClass({
                    class_code: classCode,
                    class_name: className,
                    course_id: Number(formData.course_id),
                    semester_id: Number(formData.semester_id),
                    teacher_id: Number(formData.teacher_id),
                    room: formData.room.trim() || null,
                    schedule_desc: formData.schedule_desc.trim() || null,
                });
                toast.success(`Tạo lớp học phần ${classCode} và phân công giảng viên thành công!`);
            }
            onSuccess();
            onClose();
        } catch (err) {
            toast.error(err.message || 'Lưu lớp học phần thất bại.');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="admin-modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
            <form
                className="admin-modal admin-modal--wide"
                style={{ maxWidth: 580, overflow: 'visible' }}
                onSubmit={handleSubmit}
            >
                <div className="admin-modal__head">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <Layers size={18} style={{ color: '#2563eb' }} />
                        <h3 style={{ margin: 0 }}>
                            {isEditing ? 'Chỉnh sửa thông tin Lớp học phần' : 'Tạo Lớp học phần & Phân công Giảng dạy'}
                        </h3>
                    </div>
                    <button type="button" className="admin-icon-btn" onClick={onClose} aria-label="Đóng">
                        <X size={17} />
                    </button>
                </div>

                <div
                    className="admin-modal__body"
                    style={{ overflow: 'visible', padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: 12 }}
                >
                    <div className="admin-form-grid" style={{ marginBottom: 0 }}>
                        <div className="admin-field" style={{ marginBottom: 0 }}>
                            <label htmlFor="modal_semester_id">
                                Học kỳ & Năm học <span style={{ color: '#ef4444' }}>*</span>
                            </label>
                            <select
                                id="modal_semester_id"
                                className="admin-select"
                                name="semester_id"
                                value={formData.semester_id}
                                onChange={handleChange}
                                disabled={isEditing}
                                required
                            >
                                <option value="">-- Chọn học kỳ --</option>
                                {semesters.map((s) => (
                                    <option key={s.id} value={s.id}>
                                        {formatSemesterLabel(s)}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div className="admin-field" style={{ marginBottom: 0 }}>
                            <label htmlFor="modal_course_id">
                                Học phần đào tạo <span style={{ color: '#ef4444' }}>*</span>
                            </label>
                            <select
                                id="modal_course_id"
                                className="admin-select"
                                name="course_id"
                                value={formData.course_id}
                                onChange={handleChange}
                                disabled={isEditing}
                                required
                            >
                                <option value="">-- Chọn học phần --</option>
                                {courses.map((c) => (
                                    <option key={c.id} value={c.id}>
                                        [{c.code}] {c.name} ({c.credits} TC)
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div className="admin-form-grid" style={{ marginBottom: 0 }}>
                        <div className="admin-field" style={{ marginBottom: 0 }}>
                            <label htmlFor="modal_class_code">
                                Mã lớp học phần <span style={{ color: '#ef4444' }}>*</span>
                            </label>
                            <input
                                id="modal_class_code"
                                className="admin-input"
                                type="text"
                                name="class_code"
                                value={formData.class_code}
                                onChange={handleChange}
                                placeholder="VD: DBS201.01, SE1801"
                                required
                            />
                        </div>
                        <div className="admin-field" style={{ marginBottom: 0 }}>
                            <label htmlFor="modal_class_name">
                                Tên lớp học phần <span style={{ color: '#ef4444' }}>*</span>
                            </label>
                            <input
                                id="modal_class_name"
                                className="admin-input"
                                type="text"
                                name="class_name"
                                value={formData.class_name}
                                onChange={handleChange}
                                placeholder="VD: Hệ cơ sở dữ liệu - Nhóm 01"
                                required
                            />
                        </div>
                    </div>

                    {/* Giảng viên phụ trách lớp học phần: Tìm kiếm chọn nhanh khi Tạo mới, khóa chỉ đọc khi Sửa lớp */}
                    {isEditing ? (
                        <div
                            className="admin-field"
                            style={{
                                marginBottom: 0,
                                background: '#f8fafc',
                                padding: '10px 12px',
                                borderRadius: 9,
                                border: '1px solid #e2e8f0',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                flexWrap: 'wrap',
                                gap: 8,
                            }}
                        >
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                                <UserCheck size={16} style={{ color: '#2563eb', flexShrink: 0 }} />
                                <div style={{ minWidth: 0 }}>
                                    <div style={{ fontSize: 11.5, color: '#64748b', fontWeight: 600 }}>
                                        Giảng viên phụ trách giảng dạy
                                    </div>
                                    <div style={{ fontSize: 13, fontWeight: 700, color: '#0f172a' }}>
                                        {editingClass?.teacher_name || 'Chưa phân công'}
                                        {editingClass?.teacher_email && (
                                            <span style={{ fontSize: 11.5, fontWeight: 500, color: '#64748b', marginLeft: 6 }}>
                                                ({editingClass.teacher_email})
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </div>
                            <span
                                style={{
                                    fontSize: 11,
                                    fontWeight: 650,
                                    color: '#1d4ed8',
                                    background: '#eff6ff',
                                    border: '1px solid #bfdbfe',
                                    padding: '3px 8px',
                                    borderRadius: 999,
                                }}
                            >
                                Đổi GV tại nút Điều chuyển ngoài danh sách lớp
                            </span>
                        </div>
                    ) : (
                        <div className="admin-field" style={{ marginBottom: 0, position: 'relative' }} ref={comboboxRef}>
                            <label htmlFor="modal_teacher_search">
                                Giảng viên phụ trách giảng dạy (01 GV / lớp) <span style={{ color: '#ef4444' }}>*</span>
                            </label>

                            {selectedTeacher ? (
                                <div
                                    style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                        gap: 8,
                                        padding: '8px 12px',
                                        borderRadius: 8,
                                        background: '#eff6ff',
                                        border: '1px solid #bfdbfe',
                                    }}
                                >
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                                        <UserCheck size={15} style={{ color: '#1d4ed8', flexShrink: 0 }} />
                                        <div style={{ fontSize: 12.5, color: '#1e3a8a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                            <strong>{selectedTeacher.name}</strong>
                                            <span style={{ color: '#475569', marginLeft: 6, fontSize: 11.5 }}>
                                                ({selectedTeacher.email})
                                            </span>
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setFormData((prev) => ({ ...prev, teacher_id: '' }));
                                            setDropdownOpen(true);
                                        }}
                                        aria-label="Đổi giảng viên khác"
                                        style={{
                                            border: '1px solid #bfdbfe',
                                            background: '#ffffff',
                                            color: '#1d4ed8',
                                            borderRadius: 6,
                                            cursor: 'pointer',
                                            padding: '2px 8px',
                                            fontSize: 11.5,
                                            fontWeight: 650,
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: 4,
                                            flexShrink: 0,
                                        }}
                                    >
                                        <span>Đổi GV</span>
                                        <X size={12} />
                                    </button>
                                </div>
                            ) : (
                                <div style={{ position: 'relative' }}>
                                    <Search
                                        size={14}
                                        style={{
                                            position: 'absolute',
                                            left: 11,
                                            top: '50%',
                                            transform: 'translateY(-50%)',
                                            color: '#94a3b8',
                                            pointerEvents: 'none',
                                        }}
                                    />
                                    <input
                                        id="modal_teacher_search"
                                        type="text"
                                        className="admin-input"
                                        value={teacherSearch}
                                        onFocus={() => setDropdownOpen(true)}
                                        onChange={(e) => {
                                            setTeacherSearch(e.target.value);
                                            setDropdownOpen(true);
                                        }}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter' && dropdownOpen && matchingTeachers.length > 0) {
                                                e.preventDefault();
                                                handleSelectTeacher(String(matchingTeachers[0].id));
                                            }
                                        }}
                                        placeholder={
                                            loadingTeachers
                                                ? 'Đang tải danh sách giảng viên...'
                                                : 'Gõ tên, email hoặc bộ môn để tìm giảng viên đứng lớp...'
                                        }
                                        disabled={loadingTeachers}
                                        style={{ paddingLeft: 32, paddingRight: 30 }}
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setDropdownOpen((prev) => !prev)}
                                        aria-label="Mở danh sách gợi ý giảng viên"
                                        style={{
                                            position: 'absolute',
                                            right: 6,
                                            top: '50%',
                                            transform: 'translateY(-50%)',
                                            border: 0,
                                            background: 'none',
                                            color: '#64748b',
                                            cursor: 'pointer',
                                            padding: 4,
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                        }}
                                    >
                                        <ChevronDown size={15} />
                                    </button>

                                    {dropdownOpen && !loadingTeachers && (
                                        <div
                                            style={{
                                                position: 'absolute',
                                                top: 'calc(100% + 4px)',
                                                left: 0,
                                                right: 0,
                                                background: '#ffffff',
                                                border: '1px solid #cbd5e1',
                                                borderRadius: 10,
                                                boxShadow: '0 12px 28px rgba(15, 23, 42, 0.14)',
                                                zIndex: 60,
                                                overflow: 'hidden',
                                            }}
                                        >
                                            {matchingTeachers.length === 0 ? (
                                                <div style={{ padding: '10px 12px', fontSize: 12.5, color: '#64748b', textAlign: 'center' }}>
                                                    Không tìm thấy giảng viên phù hợp.
                                                </div>
                                            ) : (
                                                matchingTeachers.map((t) => {
                                                    const idStr = String(t.id);
                                                    const isSelected = String(formData.teacher_id) === idStr;
                                                    const deptLabel = t.department || t.school || '';
                                                    return (
                                                        <button
                                                            key={t.id}
                                                            type="button"
                                                            onClick={() => handleSelectTeacher(idStr)}
                                                            style={{
                                                                width: '100%',
                                                                display: 'flex',
                                                                alignItems: 'center',
                                                                justifyContent: 'space-between',
                                                                gap: 8,
                                                                padding: '8px 12px',
                                                                border: 0,
                                                                borderBottom: '1px solid #f1f5f9',
                                                                background: isSelected ? '#eff6ff' : '#ffffff',
                                                                textAlign: 'left',
                                                                cursor: 'pointer',
                                                            }}
                                                        >
                                                            <div style={{ minWidth: 0 }}>
                                                                <div style={{ fontSize: 12.5, fontWeight: 650, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 6 }}>
                                                                    <span>{t.name}</span>
                                                                    {deptLabel && (
                                                                        <span style={{ fontSize: 11, color: '#64748b', fontWeight: 500 }}>
                                                                            · {deptLabel}
                                                                        </span>
                                                                    )}
                                                                </div>
                                                                <div style={{ fontSize: 11.5, color: '#64748b' }}>{t.email}</div>
                                                            </div>

                                                            {isSelected && (
                                                                <span style={{ width: 20, height: 20, borderRadius: '50%', background: '#2563eb', color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                                                    <Check size={12} />
                                                                </span>
                                                            )}
                                                        </button>
                                                    );
                                                })
                                            )}
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    )}

                    <div className="admin-form-grid" style={{ marginBottom: 0 }}>
                        <div className="admin-field" style={{ marginBottom: 0 }}>
                            <label htmlFor="modal_room">Phòng học</label>
                            <input
                                id="modal_room"
                                className="admin-input"
                                type="text"
                                name="room"
                                value={formData.room}
                                onChange={handleChange}
                                placeholder="VD: A2-301, LAB-02"
                            />
                        </div>
                        <div className="admin-field" style={{ marginBottom: 0 }}>
                            <label htmlFor="modal_schedule_desc">Lịch học / Ca học</label>
                            <input
                                id="modal_schedule_desc"
                                className="admin-input"
                                type="text"
                                name="schedule_desc"
                                value={formData.schedule_desc}
                                onChange={handleChange}
                                placeholder="VD: Thứ 2 (tiết 1-3)"
                            />
                        </div>
                        {isEditing && (
                            <div className="admin-field" style={{ marginBottom: 0, gridColumn: '1 / -1' }}>
                                <label htmlFor="modal_status">Trạng thái lớp học phần</label>
                                <select
                                    id="modal_status"
                                    className="admin-select"
                                    name="status"
                                    value={formData.status}
                                    onChange={handleChange}
                                >
                                    <option value="active">Đang mở (active)</option>
                                    <option value="completed">Đã kết thúc</option>
                                </select>
                            </div>
                        )}
                    </div>
                </div>

                <div className="admin-modal__footer">
                    <button
                        type="button"
                        className="admin-btn admin-btn--secondary"
                        onClick={onClose}
                        disabled={submitting}
                    >
                        Hủy bỏ
                    </button>
                    <button
                        type="submit"
                        className="admin-btn admin-btn--primary"
                        disabled={submitting || (!isEditing && !formData.teacher_id)}
                    >
                        {submitting ? 'Đang lưu...' : (isEditing ? 'Lưu thay đổi' : 'Tạo lớp học phần')}
                    </button>
                </div>
            </form>
        </div>
    );
}
