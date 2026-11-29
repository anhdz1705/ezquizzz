import { useState, useEffect, useMemo, useRef } from 'react';
import { X, UserCheck, FileEdit, ClipboardCheck, Search, Check, ChevronDown } from 'lucide-react';
import { toast } from 'react-toastify';
import { assignTeacherToCourse, getAvailableTeachers, formatSemesterLabel } from '../api/adminAcademicApi';

const SPECIALIZED_ROLES = [
    {
        key: 'author',
        label: 'Người tạo ngân hàng đề',
        icon: FileEdit,
        color: '#1d4ed8',
        bg: '#eff6ff',
        border: '#93c5fd',
    },
    {
        key: 'reviewer',
        label: 'Người phản biện ngân hàng',
        icon: ClipboardCheck,
        color: '#b45309',
        bg: '#fffbeb',
        border: '#fcd34d',
    },
];

export default function AssignTeacherModal({
    isOpen,
    onClose,
    courses = [],
    semesters = [],
    existingAssignments = [],
    defaultCourseId = null,
    defaultSemesterId = null,
    onSuccess,
}) {
    const [teachers, setTeachers] = useState([]);
    const [loadingTeachers, setLoadingTeachers] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [teacherSearch, setTeacherSearch] = useState('');
    const [dropdownOpen, setDropdownOpen] = useState(false);
    const comboboxRef = useRef(null);

    const [formData, setFormData] = useState({
        course_id: '',
        semester_id: '',
        teacher_ids: [],
        selectedRoles: ['author'],
    });

    useEffect(() => {
        if (isOpen) {
            setTeacherSearch('');
            setDropdownOpen(false);
            setFormData({
                course_id: defaultCourseId ? String(defaultCourseId) : (courses[0]?.id ? String(courses[0].id) : ''),
                semester_id: defaultSemesterId ? String(defaultSemesterId) : (semesters[0]?.id ? String(semesters[0].id) : ''),
                teacher_ids: [],
                selectedRoles: ['author'],
            });

            const fetchTeachers = async () => {
                setLoadingTeachers(true);
                try {
                    const res = await getAvailableTeachers();
                    const list = res.teachers || res || [];
                    setTeachers(list);
                } catch (err) {
                    toast.error(err.message || 'Không thể tải danh sách giảng viên.');
                } finally {
                    setLoadingTeachers(false);
                }
            };
            fetchTeachers();
        }
    }, [isOpen, defaultCourseId, defaultSemesterId, courses, semesters]);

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

    const existingRolesByTeacher = useMemo(() => {
        const map = new Map();
        existingAssignments
            .filter(
                (a) =>
                    String(a.course_id) === String(formData.course_id)
                    && String(a.semester_id) === String(formData.semester_id)
                    && (a.role === 'author' || a.role === 'reviewer')
            )
            .forEach((a) => {
                const key = String(a.teacher_id);
                if (!map.has(key)) map.set(key, []);
                if (!map.get(key).includes(a.role)) {
                    map.get(key).push(a.role);
                }
            });
        return map;
    }, [existingAssignments, formData.course_id, formData.semester_id]);

    const selectedTeachers = useMemo(
        () =>
            formData.teacher_ids
                .map((idStr) => teachers.find((t) => String(t.id) === String(idStr)))
                .filter(Boolean),
        [formData.teacher_ids, teachers]
    );

    const matchingTeachers = useMemo(() => {
        const q = teacherSearch.trim().toLowerCase();
        const list = teachers.filter((t) => {
            if (formData.teacher_ids.includes(String(t.id))) return false;
            if (!q) return true;
            return (
                (t.name && t.name.toLowerCase().includes(q))
                || (t.email && t.email.toLowerCase().includes(q))
                || (t.department && t.department.toLowerCase().includes(q))
            );
        });
        return list.slice(0, 6);
    }, [teachers, teacherSearch, formData.teacher_ids]);

    if (!isOpen) return null;

    const addOrToggleTeacher = (teacherIdStr) => {
        setFormData((prev) => {
            const exists = prev.teacher_ids.includes(teacherIdStr);
            const nextIds = exists
                ? prev.teacher_ids.filter((id) => id !== teacherIdStr)
                : [...prev.teacher_ids, teacherIdStr];
            return { ...prev, teacher_ids: nextIds };
        });
        setTeacherSearch('');
        setDropdownOpen(false);
    };

    const removeSelectedTeacher = (teacherIdStr) => {
        setFormData((prev) => ({
            ...prev,
            teacher_ids: prev.teacher_ids.filter((id) => id !== teacherIdStr),
        }));
    };

    const toggleRole = (roleKey) => {
        setFormData((prev) => {
            const exists = prev.selectedRoles.includes(roleKey);
            if (exists && prev.selectedRoles.length === 1) {
                return prev;
            }
            const nextRoles = exists
                ? prev.selectedRoles.filter((r) => r !== roleKey)
                : [...prev.selectedRoles, roleKey];
            return { ...prev, selectedRoles: nextRoles };
        });
    };

    const allSelectedAlreadyExist =
        formData.teacher_ids.length > 0
        && formData.selectedRoles.length > 0
        && formData.teacher_ids.every((tId) => {
            const assigned = existingRolesByTeacher.get(String(tId)) || [];
            return formData.selectedRoles.every((r) => assigned.includes(r));
        });

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!formData.course_id) {
            toast.error('Vui lòng chọn Học phần.');
            return;
        }
        if (!formData.semester_id) {
            toast.error('Vui lòng chọn Học kỳ.');
            return;
        }
        if (!formData.teacher_ids.length) {
            toast.error('Vui lòng tìm và chọn ít nhất một Giảng viên.');
            return;
        }
        if (!formData.selectedRoles.length) {
            toast.error('Vui lòng chọn nhiệm vụ phân công.');
            return;
        }
        if (allSelectedAlreadyExist) {
            toast.error('Giảng viên đã chọn đã có nhiệm vụ này trong học kỳ.');
            return;
        }

        setSubmitting(true);
        try {
            const numericIds = formData.teacher_ids.map((id) => Number(id));
            await assignTeacherToCourse(Number(formData.course_id), {
                teacher_id: numericIds[0],
                teacher_ids: numericIds,
                semester_id: Number(formData.semester_id),
                role: formData.selectedRoles[0],
                roles: formData.selectedRoles,
            });
            toast.success(
                numericIds.length > 1
                    ? `Đã phân công ${numericIds.length} giảng viên thành công!`
                    : 'Đã phân công giảng viên thành công!'
            );
            onSuccess();
            onClose();
        } catch (err) {
            toast.error(err.message || 'Phân công giảng viên thất bại.');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="admin-modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
            <form
                className="admin-modal"
                style={{ maxWidth: 540, overflow: 'visible' }}
                onSubmit={handleSubmit}
            >
                <div className="admin-modal__head">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <UserCheck size={18} style={{ color: '#2563eb' }} />
                        <h3 style={{ margin: 0 }}>Phân công Ngân hàng đề Học phần</h3>
                    </div>
                    <button type="button" className="admin-icon-btn" onClick={onClose} aria-label="Đóng">
                        <X size={17} />
                    </button>
                </div>

                <div className="admin-modal__body" style={{ overflow: 'visible', padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: 14 }}>
                    <div className="admin-form-grid" style={{ marginBottom: 0 }}>
                        <div className="admin-field" style={{ marginBottom: 0 }}>
                            <label>Học phần <span style={{ color: '#ef4444' }}>*</span></label>
                            <select
                                className="admin-select"
                                value={formData.course_id}
                                onChange={(e) => setFormData({ ...formData, course_id: e.target.value })}
                                required
                            >
                                <option value="">-- Chọn học phần --</option>
                                {courses.map((c) => (
                                    <option key={c.id} value={c.id}>
                                        [{c.code}] {c.name}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="admin-field" style={{ marginBottom: 0 }}>
                            <label>Học kỳ áp dụng <span style={{ color: '#ef4444' }}>*</span></label>
                            <select
                                className="admin-select"
                                value={formData.semester_id}
                                onChange={(e) => setFormData({ ...formData, semester_id: e.target.value })}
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
                    </div>

                    {/* Tìm & chọn nhanh giảng viên (Autocomplete + Chips, không dùng danh sách cuộn dài) */}
                    <div className="admin-field" style={{ marginBottom: 0, position: 'relative' }} ref={comboboxRef}>
                        <label>
                            Giảng viên được phân công <span style={{ color: '#ef4444' }}>*</span>
                        </label>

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
                                        addOrToggleTeacher(String(matchingTeachers[0].id));
                                    }
                                }}
                                placeholder={
                                    loadingTeachers
                                        ? 'Đang tải danh sách giảng viên...'
                                        : 'Gõ tên, email hoặc bộ môn để tìm và chọn giảng viên...'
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

                            {/* Danh sách gợi ý nổi gọn nhẹ (neo trực tiếp dưới ô tìm kiếm, tự đóng ngay khi chọn) */}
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
                                        zIndex: 50,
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
                                            const isSelected = formData.teacher_ids.includes(idStr);
                                            const assigned = existingRolesByTeacher.get(idStr) || [];
                                            return (
                                                <button
                                                    key={t.id}
                                                    type="button"
                                                    onClick={() => addOrToggleTeacher(idStr)}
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
                                                            {t.department && (
                                                                <span style={{ fontSize: 11, color: '#64748b', fontWeight: 500 }}>
                                                                    · {t.department}
                                                                </span>
                                                            )}
                                                        </div>
                                                        <div style={{ fontSize: 11.5, color: '#64748b' }}>{t.email}</div>
                                                    </div>

                                                    <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexShrink: 0 }}>
                                                        {assigned.includes('author') && (
                                                            <span style={{ fontSize: 10.5, fontWeight: 700, padding: '1px 6px', borderRadius: 999, background: '#dbeafe', color: '#1d4ed8' }}>
                                                                Đã tạo đề
                                                            </span>
                                                        )}
                                                        {assigned.includes('reviewer') && (
                                                            <span style={{ fontSize: 10.5, fontWeight: 700, padding: '1px 6px', borderRadius: 999, background: '#fef3c7', color: '#b45309' }}>
                                                                Đã phản biện
                                                            </span>
                                                        )}
                                                        {isSelected && (
                                                            <span style={{ width: 20, height: 20, borderRadius: '50%', background: '#2563eb', color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                                                                <Check size={12} />
                                                            </span>
                                                        )}
                                                    </div>
                                                </button>
                                            );
                                        })
                                    )}
                                </div>
                            )}
                        </div>

                        {/* Các thẻ Chip giảng viên đã chọn */}
                        {selectedTeachers.length > 0 && (
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                                {selectedTeachers.map((t) => (
                                    <span
                                        key={t.id}
                                        style={{
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: 6,
                                            padding: '4px 10px',
                                            borderRadius: 999,
                                            background: '#eff6ff',
                                            border: '1px solid #bfdbfe',
                                            color: '#1e3a8a',
                                            fontSize: 12,
                                            fontWeight: 650,
                                        }}
                                    >
                                        <span>{t.name}</span>
                                        <button
                                            type="button"
                                            onClick={() => removeSelectedTeacher(String(t.id))}
                                            aria-label={`Bỏ chọn ${t.name}`}
                                            style={{
                                                border: 0,
                                                background: 'none',
                                                color: '#3b82f6',
                                                cursor: 'pointer',
                                                padding: 0,
                                                display: 'inline-flex',
                                                alignItems: 'center',
                                            }}
                                        >
                                            <X size={13} />
                                        </button>
                                    </span>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Nhiệm vụ phân công: 2 ô ngang hàng gọn gàng trên 1 dòng */}
                    <div className="admin-field" style={{ marginBottom: 0 }}>
                        <label>Nhiệm vụ phân công <span style={{ color: '#ef4444' }}>*</span></label>
                        <div className="admin-assign-roles-grid">
                            {SPECIALIZED_ROLES.map((roleOpt) => {
                                const RoleIcon = roleOpt.icon;
                                const isChecked = formData.selectedRoles.includes(roleOpt.key);

                                return (
                                    <label
                                        key={roleOpt.key}
                                        style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: 8,
                                            padding: '10px 12px',
                                            borderRadius: 9,
                                            border: `1.5px solid ${isChecked ? roleOpt.border : '#e2e8f0'}`,
                                            background: isChecked ? roleOpt.bg : '#ffffff',
                                            cursor: 'pointer',
                                            transition: 'all 0.14s ease',
                                        }}
                                    >
                                        <input
                                            type="checkbox"
                                            checked={isChecked}
                                            onChange={() => toggleRole(roleOpt.key)}
                                            style={{ margin: 0 }}
                                        />
                                        <RoleIcon size={15} style={{ color: roleOpt.color, flexShrink: 0 }} />
                                        <strong style={{ fontSize: 12.5, color: isChecked ? roleOpt.color : '#1e293b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                            {roleOpt.label}
                                        </strong>
                                    </label>
                                );
                            })}
                        </div>
                    </div>
                </div>

                <div className="admin-modal__footer">
                    <button type="button" className="admin-btn admin-btn--secondary" onClick={onClose} disabled={submitting}>
                        Hủy
                    </button>
                    <button
                        type="submit"
                        className="admin-btn admin-btn--primary"
                        disabled={submitting || loadingTeachers || formData.teacher_ids.length === 0 || allSelectedAlreadyExist}
                    >
                        {submitting
                            ? 'Đang lưu...'
                            : formData.teacher_ids.length > 1
                                ? `Phân công (${formData.teacher_ids.length})`
                                : 'Xác nhận phân công'}
                    </button>
                </div>
            </form>
        </div>
    );
}
