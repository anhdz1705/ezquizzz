import { useState, useEffect } from 'react';
import { X, Calendar } from 'lucide-react';
import { toast } from 'react-toastify';
import { createAdminSemester, updateAdminSemester } from '../api/adminAcademicApi';

function inferDefaultSemesterDates(code = '', name = '', academicYear = '2026-2027') {
    const yearMatch = String(academicYear || code || name).match(/(20\d{2})\s*[-–/]\s*(20\d{2})/);
    const startYear = yearMatch ? Number(yearMatch[1]) : new Date().getFullYear();
    const endYear = yearMatch ? Number(yearMatch[2]) : startYear + 1;
    const text = `${code} ${name}`.toLowerCase();
    if (text.includes('hk2') || text.includes('kỳ 2') || text.includes('ki 2')) {
        return { start_date: `${endYear}-02-01`, end_date: `${endYear}-06-30` };
    }
    if (text.includes('hk3') || text.includes('hè') || text.includes('he')) {
        return { start_date: `${endYear}-07-01`, end_date: `${endYear}-08-31` };
    }
    return { start_date: `${startYear}-09-01`, end_date: `${endYear}-01-31` };
}

export default function SemesterModal({ isOpen, onClose, editingSemester = null, onSuccess }) {
    const isEditing = Boolean(editingSemester);
    const [loading, setLoading] = useState(false);
    const [formData, setFormData] = useState({
        code: '',
        name: '',
        academic_year: '',
        start_date: '',
        end_date: '',
        is_active: true,
    });

    useEffect(() => {
        if (editingSemester) {
            const fallbackDates = inferDefaultSemesterDates(
                editingSemester.code,
                editingSemester.name,
                editingSemester.academic_year
            );
            setFormData({
                code: editingSemester.code || '',
                name: editingSemester.name || '',
                academic_year: editingSemester.academic_year || '',
                start_date: editingSemester.start_date
                    ? String(editingSemester.start_date).slice(0, 10)
                    : fallbackDates.start_date,
                end_date: editingSemester.end_date
                    ? String(editingSemester.end_date).slice(0, 10)
                    : fallbackDates.end_date,
                is_active: editingSemester.is_active ?? true,
            });
        } else {
            const fallbackDates = inferDefaultSemesterDates('2026-2027_HK1', 'Học kỳ 1 (2026-2027)', '2026-2027');
            setFormData({
                code: '',
                name: '',
                academic_year: '2026-2027',
                start_date: fallbackDates.start_date,
                end_date: fallbackDates.end_date,
                is_active: true,
            });
        }
    }, [editingSemester, isOpen]);

    if (!isOpen) return null;

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!formData.code.trim()) {
            toast.error('Vui lòng nhập Mã học kỳ.');
            return;
        }
        if (!formData.name.trim()) {
            toast.error('Vui lòng nhập Tên học kỳ.');
            return;
        }
        if (!formData.academic_year.trim()) {
            toast.error('Vui lòng nhập Năm học.');
            return;
        }
        if (formData.start_date && formData.end_date) {
            const startTs = new Date(formData.start_date).getTime();
            const endTs = new Date(formData.end_date).getTime();
            if (!Number.isNaN(startTs) && !Number.isNaN(endTs) && endTs <= startTs) {
                toast.error('Ngày kết thúc học kỳ phải lớn hơn ngày bắt đầu.');
                return;
            }
        }

        setLoading(true);
        try {
            if (isEditing) {
                await updateAdminSemester(editingSemester.id, {
                    code: formData.code.trim(),
                    name: formData.name.trim(),
                    academic_year: formData.academic_year.trim(),
                    start_date: formData.start_date || null,
                    end_date: formData.end_date || null,
                    is_active: Boolean(formData.is_active),
                });
                toast.success('Cập nhật học kỳ thành công!');
            } else {
                await createAdminSemester({
                    code: formData.code.trim(),
                    name: formData.name.trim(),
                    academic_year: formData.academic_year.trim(),
                    start_date: formData.start_date || null,
                    end_date: formData.end_date || null,
                    is_active: Boolean(formData.is_active),
                });
                toast.success('Tạo học kỳ mới thành công!');
            }
            onSuccess();
            onClose();
        } catch (err) {
            toast.error(err.message || 'Thao tác không thành công.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="admin-modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
            <form className="admin-modal" onSubmit={handleSubmit}>
                <div className="admin-modal__head">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <Calendar size={18} style={{ color: '#2563eb' }} />
                        <h3>{isEditing ? 'Chỉnh sửa học kỳ' : 'Thêm học kỳ mới'}</h3>
                    </div>
                    <button type="button" className="admin-icon-btn" onClick={onClose} aria-label="Đóng">
                        <X size={17} />
                    </button>
                </div>

                <div className="admin-modal__body">
                    <div className="admin-form-grid">
                        <div className="admin-field">
                            <label>Mã học kỳ <span style={{ color: '#ef4444' }}>*</span></label>
                            <input
                                className="admin-input"
                                type="text"
                                placeholder="VD: 2026-2027_HK1"
                                value={formData.code}
                                onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                                disabled={isEditing}
                                required
                            />
                        </div>

                        <div className="admin-field">
                            <label>Năm học <span style={{ color: '#ef4444' }}>*</span></label>
                            <input
                                className="admin-input"
                                type="text"
                                placeholder="VD: 2026-2027"
                                value={formData.academic_year}
                                onChange={(e) => setFormData({ ...formData, academic_year: e.target.value })}
                                required
                            />
                        </div>
                    </div>

                    <div className="admin-field">
                        <label>Tên hiển thị học kỳ <span style={{ color: '#ef4444' }}>*</span></label>
                        <input
                            className="admin-input"
                            type="text"
                            placeholder="VD: Học kỳ 1 (2026-2027)"
                            value={formData.name}
                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                            required
                        />
                    </div>

                    <div className="admin-form-grid">
                        <div className="admin-field">
                            <label>Ngày bắt đầu <span style={{ color: '#ef4444' }}>*</span></label>
                            <input
                                className="admin-input"
                                type="date"
                                max={formData.end_date || undefined}
                                value={formData.start_date}
                                onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
                                required
                            />
                        </div>

                        <div className="admin-field">
                            <label>Ngày kết thúc <span style={{ color: '#ef4444' }}>*</span></label>
                            <input
                                className="admin-input"
                                type="date"
                                min={formData.start_date || undefined}
                                value={formData.end_date}
                                onChange={(e) => setFormData({ ...formData, end_date: e.target.value })}
                                required
                            />
                        </div>
                    </div>

                    <div className="admin-field">
                        <label>Trạng thái</label>
                        <select
                            className="admin-select"
                            value={formData.is_active ? 'true' : 'false'}
                            onChange={(e) => setFormData({ ...formData, is_active: e.target.value === 'true' })}
                        >
                            <option value="true">Đang kích hoạt (Cho phép mở lớp và phân công)</option>
                            <option value="false">Đã khóa / Đóng học kỳ</option>
                        </select>
                    </div>
                </div>

                <div className="admin-modal__footer">
                    <button type="button" className="admin-btn admin-btn--secondary" onClick={onClose} disabled={loading}>
                        Hủy
                    </button>
                    <button type="submit" className="admin-btn admin-btn--primary" disabled={loading}>
                        {loading ? 'Đang lưu...' : (isEditing ? 'Lưu thay đổi' : 'Tạo học kỳ')}
                    </button>
                </div>
            </form>
        </div>
    );
}
