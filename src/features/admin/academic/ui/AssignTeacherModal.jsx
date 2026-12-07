import { useState, useEffect, useMemo, useRef } from 'react';
import { X, UserCheck, FileEdit, ClipboardCheck, Search, Check, ChevronDown } from 'lucide-react';
import { toast } from 'react-toastify';
import { assignTeacherToCourse, getAvailableTeachers, getCourseAssignments } from '../api/adminAcademicApi';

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
    const [modalAssignments, setModalAssignments] = useState(existingAssignments);
    const [loadingTeachers, setLoadingTeachers] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [teacherSearch, setTeacherSearch] = useState('');
    const [dropdownOpen, setDropdownOpen] = useState(false);
    const comboboxRef = useRef(null);

    const [formData, setFormData] = useState({
        course_id: '',
        semester_id: '',
        teacher_id: '',
        role: 'author',
    });

    useEffect(() => {
        if (isOpen) {
            setTeacherSearch('');
            setDropdownOpen(false);
            setFormData({
                course_id: defaultCourseId ? String(defaultCourseId) : (courses[0]?.id ? String(courses[0].id) : ''),
                semester_id: defaultSemesterId ? String(defaultSemesterId) : (semesters[0]?.id ? String(semesters[0].id) : ''),
                teacher_id: '',
                role: 'author',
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

    useEffect(() => {
        if (!isOpen || !formData.course_id) {
            setModalAssignments(existingAssignments);
            return undefined;
        }
        if (defaultCourseId && String(formData.course_id) === String(defaultCourseId)) {
            setModalAssignments(existingAssignments);
            return undefined;
        }
        let cancelled = false;
        getCourseAssignments(formData.course_id)
            .then((res) => {
                if (!cancelled) {
                    setModalAssignments(res.assignments || res || []);
                }
            })
            .catch(() => {
                if (!cancelled) setModalAssignments([]);
            });
        return () => {
            cancelled = true;
        };
    }, [isOpen, formData.course_id, defaultCourseId, existingAssignments]);

    const existingRolesByTeacher = useMemo(() => {
        const map = new Map();
        modalAssignments
            .filter(
                (a) =>
                    String(a.course_id) === String(formData.course_id)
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
    }, [modalAssignments, formData.course_id]);

    const selectedTeacher = useMemo(
        () => teachers.find((t) => String(t.id) === String(formData.teacher_id)) || null,
        [formData.teacher_id, teachers]
    );

    const matchingTeachers = useMemo(() => {
        const q = teacherSearch.trim().toLowerCase();
        const list = teachers.filter((t) => {
            if (!q) return true;
            return (
                (t.name && t.name.toLowerCase().includes(q))
                || (t.email && t.email.toLowerCase().includes(q))
                || (t.department && t.department.toLowerCase().includes(q))
            );
        });
        return list.slice(0, 8);
    }, [teachers, teacherSearch]);

    if (!isOpen) return null;

    const selectSingleTeacher = (teacherIdStr) => {
        const assigned = existingRolesByTeacher.get(String(teacherIdStr)) || [];
        if (assigned.length > 0) {
            const roleText = assigned.includes('author') ? 'Người tạo ngân hàng đề' : 'Người phản biện ngân hàng';
            toast.warning(`Giảng viên này đã đảm nhận vai trò "${roleText}" trong học phần này.`);
            return;
        }
        setFormData((prev) => ({
            ...prev,
            teacher_id: String(teacherIdStr),
        }));
        setTeacherSearch('');
        setDropdownOpen(false);
    };

    const selectedTeacherAssignedRoles = formData.teacher_id
        ? (existingRolesByTeacher.get(String(formData.teacher_id)) || [])
        : [];

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!formData.course_id) {
            toast.error('Vui lòng chọn Học phần.');
            return;
        }
        if (!formData.teacher_id) {
            toast.error('Vui lòng chọn 01 Giảng viên để phân công.');
            return;
        }
        if (!formData.role) {
            toast.error('Vui lòng chọn nhiệm vụ phân công.');
            return;
        }
        if (selectedTeacherAssignedRoles.length > 0) {
            toast.error('Giảng viên đã có vai trò trong Hội đồng Ngân hàng đề của học phần này (không thể kiêm nhiệm cả 2 vai trò).');
            return;
        }

        setSubmitting(true);
        try {
            const numericId = Number(formData.teacher_id);
            const payload = {
                teacher_id: numericId,
                role: formData.role,
            };
            if (formData.semester_id) {
                payload.semester_id = Number(formData.semester_id);
            }
            await assignTeacherToCourse(Number(formData.course_id), payload);
            toast.success('Đã phân công giảng viên thành công!');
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
                    <div className="admin-field" style={{ marginBottom: 0 }}>
                        <label>Học phần (01 Ngân hàng đề dùng chung các khóa) <span style={{ color: '#ef4444' }}>*</span></label>
                        <select
                            className="admin-select"
                            value={formData.course_id}
                            onChange={(e) => setFormData({ ...formData, course_id: e.target.value, teacher_id: '' })}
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

                    {/* Tìm & chọn 01 giảng viên (chặn chọn giảng viên đã có vai trò trong môn) */}
                    <div className="admin-field" style={{ marginBottom: 0, position: 'relative' }} ref={comboboxRef}>
                        <label>
                            Giảng viên được phân công (01 giảng viên / lần) <span style={{ color: '#ef4444' }}>*</span>
                        </label>

                        {selectedTeacher ? (
                            <div
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    gap: 10,
                                    padding: '8px 12px',
                                    borderRadius: 9,
                                    background: '#eff6ff',
                                    border: '1.5px solid #93c5fd',
                                }}
                            >
                                <div style={{ minWidth: 0 }}>
                                    <div style={{ fontSize: 13, fontWeight: 700, color: '#1e3a8a' }}>
                                        {selectedTeacher.name}
                                        {selectedTeacher.department ? (
                                            <span style={{ fontSize: 11.5, fontWeight: 500, color: '#475569' }}>
                                                {' '}· {selectedTeacher.department}
                                            </span>
                                        ) : null}
                                    </div>
                                    <div style={{ fontSize: 11.5, color: '#475569' }}>{selectedTeacher.email}</div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setFormData((prev) => ({ ...prev, teacher_id: '' }))}
                                    style={{
                                        border: '1px solid #bfdbfe',
                                        background: '#ffffff',
                                        color: '#1d4ed8',
                                        borderRadius: 6,
                                        padding: '4px 9px',
                                        fontSize: 11.5,
                                        fontWeight: 650,
                                        cursor: 'pointer',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: 4,
                                        flexShrink: 0,
                                    }}
                                >
                                    <X size={13} /> Đổi GV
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
                                            const availableFirst = matchingTeachers.find(
                                                (t) => (existingRolesByTeacher.get(String(t.id)) || []).length === 0
                                            );
                                            if (availableFirst) {
                                                selectSingleTeacher(String(availableFirst.id));
                                            }
                                        }
                                    }}
                                    placeholder={
                                        loadingTeachers
                                            ? 'Đang tải danh sách giảng viên...'
                                            : 'Gõ tên, email hoặc bộ môn để chọn 01 giảng viên...'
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
                                                const assigned = existingRolesByTeacher.get(idStr) || [];
                                                const isAlreadyAssigned = assigned.length > 0;
                                                return (
                                                    <button
                                                        key={t.id}
                                                        type="button"
                                                        disabled={isAlreadyAssigned}
                                                        onClick={() => selectSingleTeacher(idStr)}
                                                        style={{
                                                            width: '100%',
                                                            display: 'flex',
                                                            alignItems: 'center',
                                                            justifyContent: 'space-between',
                                                            gap: 8,
                                                            padding: '8px 12px',
                                                            border: 0,
                                                            borderBottom: '1px solid #f1f5f9',
                                                            background: isAlreadyAssigned ? '#f8fafc' : '#ffffff',
                                                            opacity: isAlreadyAssigned ? 0.65 : 1,
                                                            textAlign: 'left',
                                                            cursor: isAlreadyAssigned ? 'not-allowed' : 'pointer',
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
                                                                <span style={{ fontSize: 10.5, fontWeight: 700, padding: '2px 7px', borderRadius: 999, background: '#dbeafe', color: '#1d4ed8' }}>
                                                                    Đã là Người tạo đề
                                                                </span>
                                                            )}
                                                            {assigned.includes('reviewer') && (
                                                                <span style={{ fontSize: 10.5, fontWeight: 700, padding: '2px 7px', borderRadius: 999, background: '#fef3c7', color: '#b45309' }}>
                                                                    Đã là Người phản biện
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
                        )}
                    </div>

                    {/* Nhiệm vụ phân công: Radio chọn 1 trong 2 vai trò (không kiêm nhiệm cả 2 trên cùng môn) */}
                    <div className="admin-field" style={{ marginBottom: 0 }}>
                        <label>Nhiệm vụ phân công (Độc lập biên soạn &amp; phản biện) <span style={{ color: '#ef4444' }}>*</span></label>
                        <div className="admin-assign-roles-grid">
                            {SPECIALIZED_ROLES.map((roleOpt) => {
                                const RoleIcon = roleOpt.icon;
                                const isChecked = formData.role === roleOpt.key;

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
                                            type="radio"
                                            name="assignment-role"
                                            checked={isChecked}
                                            onChange={() => setFormData((prev) => ({ ...prev, role: roleOpt.key }))}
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
                        disabled={submitting || loadingTeachers || !formData.teacher_id || selectedTeacherAssignedRoles.length > 0}
                    >
                        {submitting ? 'Đang lưu...' : 'Xác nhận phân công'}
                    </button>
                </div>
            </form>
        </div>
    );
}
