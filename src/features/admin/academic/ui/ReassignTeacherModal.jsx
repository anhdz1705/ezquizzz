import { useState, useEffect, useMemo, useRef } from 'react';
import { X, UserCheck, Search, Check, ChevronDown } from 'lucide-react';
import { toast } from 'react-toastify';
import { reassignAdminClass, getAvailableTeachers } from '../api/adminAcademicApi';

export default function ReassignTeacherModal({
    isOpen,
    onClose,
    targetClass = null,
    onSuccess,
}) {
    const [teachers, setTeachers] = useState([]);
    const [loadingTeachers, setLoadingTeachers] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [selectedTeacherId, setSelectedTeacherId] = useState('');
    const [teacherSearch, setTeacherSearch] = useState('');
    const [dropdownOpen, setDropdownOpen] = useState(false);
    const comboboxRef = useRef(null);

    useEffect(() => {
        if (isOpen && targetClass) {
            setSelectedTeacherId('');
            setTeacherSearch('');
            setDropdownOpen(false);
            setLoadingTeachers(true);
            getAvailableTeachers()
                .then((res) => {
                    const list = res.teachers || res || [];
                    setTeachers(list);
                })
                .catch((err) => {
                    toast.error(err.message || 'Không thể tải danh sách giảng viên.');
                })
                .finally(() => {
                    setLoadingTeachers(false);
                });
        }
    }, [isOpen, targetClass]);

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
        () => teachers.find((t) => String(t.id) === String(selectedTeacherId)) || null,
        [teachers, selectedTeacherId]
    );

    const matchingTeachers = useMemo(() => {
        const q = teacherSearch.trim().toLowerCase();
        const list = teachers.filter((t) => {
            if (targetClass && Number(t.id) === Number(targetClass.teacher_id)) {
                return false;
            }
            if (!q) return true;
            return (
                (t.name && t.name.toLowerCase().includes(q))
                || (t.email && t.email.toLowerCase().includes(q))
                || (t.department && t.department.toLowerCase().includes(q))
                || (t.school && t.school.toLowerCase().includes(q))
            );
        });
        return list.slice(0, 6);
    }, [teachers, teacherSearch, targetClass]);

    if (!isOpen || !targetClass) return null;

    const handleSelectTeacher = (teacherIdStr) => {
        setSelectedTeacherId(teacherIdStr);
        setTeacherSearch('');
        setDropdownOpen(false);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!selectedTeacherId) {
            toast.error('Vui lòng tìm và chọn Giảng viên mới.');
            return;
        }
        if (Number(selectedTeacherId) === Number(targetClass.teacher_id)) {
            toast.warning('Giảng viên được chọn đang là người phụ trách lớp này.');
            return;
        }

        setSubmitting(true);
        try {
            await reassignAdminClass(targetClass.id, selectedTeacherId);
            toast.success(
                `Đã điều chuyển lớp ${targetClass.class_code} sang giảng viên ${selectedTeacher ? selectedTeacher.name : ''} thành công!`
            );
            if (onSuccess) onSuccess();
            onClose();
        } catch (err) {
            toast.error(err.message || 'Điều chuyển giảng viên không thành công.');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="admin-modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
            <form
                className="admin-modal"
                onSubmit={handleSubmit}
                style={{ maxWidth: 500, overflow: 'visible' }}
            >
                <div className="admin-modal__head">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <UserCheck size={18} style={{ color: '#2563eb' }} />
                        <h3 style={{ margin: 0 }}>Điều chuyển Giảng viên Lớp học phần</h3>
                    </div>
                    <button type="button" className="admin-icon-btn" onClick={onClose} aria-label="Đóng">
                        <X size={17} />
                    </button>
                </div>

                <div
                    className="admin-modal__body"
                    style={{ overflow: 'visible', padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: 14 }}
                >
                    {/* Thông tin lớp & Giảng viên hiện tại */}
                    <div
                        style={{
                            background: '#f8fafc',
                            border: '1px solid #e2e8f0',
                            borderRadius: 9,
                            padding: '10px 12px',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 6,
                        }}
                    >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                <span className="admin-academic-code-pill" style={{ fontSize: 12 }}>{targetClass.class_code}</span>
                                <strong style={{ fontSize: 13.5, color: '#0f172a' }}>{targetClass.class_name}</strong>
                            </div>
                            <span style={{ fontSize: 11.5, color: '#64748b' }}>
                                {targetClass.course_code} • {targetClass.semester_name}
                            </span>
                        </div>
                        <div
                            style={{
                                paddingTop: 6,
                                borderTop: '1px dashed #cbd5e1',
                                fontSize: 12,
                                color: '#334155',
                                display: 'flex',
                                alignItems: 'center',
                                gap: 6,
                                flexWrap: 'wrap',
                            }}
                        >
                            <span style={{ color: '#64748b' }}>Đang phụ trách:</span>
                            <strong style={{ color: '#1e3a8a' }}>{targetClass.teacher_name || 'Chưa phân công'}</strong>
                            {targetClass.teacher_email && (
                                <span style={{ color: '#64748b', fontSize: 11.5 }}>({targetClass.teacher_email})</span>
                            )}
                        </div>
                    </div>

                    {/* Tìm & chọn nhanh Giảng viên mới */}
                    <div className="admin-field" style={{ marginBottom: 0, position: 'relative' }} ref={comboboxRef}>
                        <label htmlFor="reassign_teacher_search">
                            Giảng viên mới tiếp nhận lớp <span style={{ color: '#ef4444' }}>*</span>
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
                                        setSelectedTeacherId('');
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
                                    id="reassign_teacher_search"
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
                                            : 'Gõ tên, email hoặc bộ môn để tìm giảng viên...'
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
                                                const isSelected = String(selectedTeacherId) === idStr;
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
                </div>

                <div className="admin-modal__footer">
                    <button type="button" className="admin-btn admin-btn--secondary" onClick={onClose} disabled={submitting}>
                        Hủy
                    </button>
                    <button
                        type="submit"
                        className="admin-btn admin-btn--primary"
                        disabled={submitting || loadingTeachers || !selectedTeacherId || Number(selectedTeacherId) === Number(targetClass.teacher_id)}
                    >
                        {submitting ? 'Đang điều chuyển...' : 'Xác nhận điều chuyển'}
                    </button>
                </div>
            </form>
        </div>
    );
}
