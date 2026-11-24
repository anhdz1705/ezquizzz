import { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import {
    Calendar,
    CalendarPlus,
    Clock3,
    GraduationCap,
    Loader2,
    ShieldCheck,
    X,
} from 'lucide-react';
import * as api from '@/features/teacher/api';

function toDateTimeLocal(value) {
    if (!value) return '';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    const offsetMs = date.getTimezoneOffset() * 60 * 1000;
    return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}

function toApiDateTime(value) {
    if (!value) return null;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export default function ScheduleCommonQuizModal({ quiz, onClose, onScheduled }) {
    const [classes, setClasses] = useState([]);
    const [loadingClasses, setLoadingClasses] = useState(true);
    const [saving, setSaving] = useState(false);

    const [form, setForm] = useState({
        class_id: '',
        title: quiz?.title ? `${quiz.title} - ` : '',
        duration: Number(quiz?.duration || 60),
        open_time: toDateTimeLocal(quiz?.open_time || quiz?.settings?.open_at),
        close_time: toDateTimeLocal(quiz?.close_time || quiz?.settings?.close_at),
        exam_type: quiz?.exam_type || 'midterm',
        is_strict_roster: true,
    });

    const quizCourseId = quiz?.course_id;
    const quizTitle = quiz?.title;

    const loadTeacherClasses = useCallback(async () => {
        setLoadingClasses(true);
        try {
            const res = await api.getTeacherClasses(quizCourseId ? { course_id: quizCourseId } : {});
            const list = res?.classes || res?.data || (Array.isArray(res) ? res : []);
            // Lọc ra các lớp thuộc học phần của đề thi chung này
            const courseClasses = quizCourseId
                ? list.filter((cls) => String(cls.course_id) === String(quizCourseId))
                : list;
            setClasses(courseClasses);
            if (courseClasses.length > 0) {
                const firstCls = courseClasses[0];
                setForm((prev) => ({
                    ...prev,
                    class_id: String(firstCls.id),
                    title: `${quizTitle || 'Bài thi'} - ${firstCls.class_code}`,
                }));
            }
        } catch (err) {
            toast.error(err.message || 'Không thể tải danh sách lớp học phần.');
        } finally {
            setLoadingClasses(false);
        }
    }, [quizCourseId, quizTitle]);

    useEffect(() => {
        loadTeacherClasses();
    }, [loadTeacherClasses]);

    const handleClassChange = (e) => {
        const nextClassId = e.target.value;
        const selectedCls = classes.find((c) => String(c.id) === String(nextClassId));
        setForm((prev) => ({
            ...prev,
            class_id: nextClassId,
            title: selectedCls ? `${quiz?.title || 'Bài thi'} - ${selectedCls.class_code}` : prev.title,
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!form.class_id) {
            toast.error('Vui lòng chọn lớp học phần cần xếp lịch thi.');
            return;
        }
        if (!form.title.trim()) {
            toast.error('Vui lòng nhập tên bài thi cho lớp.');
            return;
        }

        const openAt = toApiDateTime(form.open_time);
        const closeAt = toApiDateTime(form.close_time);

        if (openAt && closeAt && new Date(openAt).getTime() >= new Date(closeAt).getTime()) {
            toast.error('Thời gian đóng bài phải sau thời gian mở bài.');
            return;
        }

        setSaving(true);
        try {
            await api.scheduleCommonQuiz(quiz.id, {
                class_id: Number(form.class_id),
                title: form.title.trim(),
                duration: Number(form.duration) || 60,
                open_time: openAt,
                close_time: closeAt,
                exam_type: form.exam_type,
                is_strict_roster: !!form.is_strict_roster,
            });

            toast.success('Đã lên lịch bài thi cho lớp thành công! Sinh viên lớp đã nhận được thông báo.');
            onScheduled?.();
            onClose();
        } catch (err) {
            toast.error(err.message || 'Lỗi khi lên lịch thi cho lớp.');
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="qform-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
            <div className="twizard-modal" style={{ maxWidth: '620px' }}>
                <div className="twizard-head">
                    <div className="twizard-head__info">
                        <span className="twizard-head__badge" style={{ background: '#ede9fe', color: '#6d28d9' }}>
                            <CalendarPlus size={13} />
                            Đề thi chung của môn
                        </span>
                        <h2>Lên lịch thi cho Lớp học phần</h2>
                        <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#64748b' }}>
                            Tạo ca thi cho lớp của bạn từ cấu trúc đề chung <strong>{quiz?.title}</strong>
                        </p>
                    </div>
                    <button type="button" className="twizard-head__close-btn" onClick={onClose} aria-label="Đóng">
                        <X size={18} />
                    </button>
                </div>

                <form onSubmit={handleSubmit} style={{ padding: '20px 24px' }}>
                    <div className="twizard-field" style={{ marginBottom: '16px' }}>
                        <label>
                            Lớp học phần phụ trách *
                            {loadingClasses && <Loader2 size={13} className="teacher-spin" style={{ marginLeft: 6 }} />}
                        </label>
                        {loadingClasses ? (
                            <div style={{ padding: '8px 12px', color: '#64748b', fontSize: '13px' }}>Đang nạp danh sách lớp...</div>
                        ) : classes.length === 0 ? (
                            <div style={{ padding: '12px', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: '8px', color: '#b45309', fontSize: '13px' }}>
                                Học phần này hiện chưa có lớp học phần nào được khởi tạo. Vui lòng tạo lớp học phần và nạp danh sách sinh viên trước khi xếp lịch thi.
                            </div>
                        ) : (
                            <select
                                name="class_id"
                                value={form.class_id}
                                onChange={handleClassChange}
                                required
                                style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '14px' }}
                            >
                                {classes.map((cls) => (
                                    <option key={cls.id} value={cls.id}>
                                        [{cls.class_code}] {cls.class_name || cls.name} ({cls.student_count || 0} sinh viên)
                                    </option>
                                ))}
                            </select>
                        )}
                    </div>

                    <div className="twizard-field" style={{ marginBottom: '16px' }}>
                        <label>Tên bài thi cho lớp *</label>
                        <input
                            type="text"
                            value={form.title}
                            onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                            placeholder="Ví dụ: Thi giữa kỳ - Lớp CNTT01"
                            required
                            style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '14px' }}
                        />
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px', marginBottom: '16px' }}>
                        <div className="twizard-field">
                            <label><Clock3 size={14} style={{ marginRight: 4, verticalAlign: 'middle' }} /> Thời lượng (phút) *</label>
                            <input
                                type="number"
                                min="1"
                                max="300"
                                value={form.duration}
                                onChange={(e) => setForm((prev) => ({ ...prev, duration: e.target.value }))}
                                required
                                style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '14px' }}
                            />
                        </div>
                        <div className="twizard-field">
                            <label><GraduationCap size={14} style={{ marginRight: 4, verticalAlign: 'middle' }} /> Kỳ thi</label>
                            <select
                                value={form.exam_type}
                                onChange={(e) => setForm((prev) => ({ ...prev, exam_type: e.target.value }))}
                                style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '14px' }}
                            >
                                <option value="midterm">Thi giữa kỳ</option>
                                <option value="final">Thi kết thúc học phần</option>
                                <option value="quiz">Kiểm tra thường xuyên</option>
                                <option value="practice">Ôn tập / Thi thử</option>
                            </select>
                        </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px', marginBottom: '16px' }}>
                        <div className="twizard-field">
                            <label><Calendar size={14} style={{ marginRight: 4, verticalAlign: 'middle' }} /> Thời gian mở đề</label>
                            <input
                                type="datetime-local"
                                value={form.open_time}
                                onChange={(e) => setForm((prev) => ({ ...prev, open_time: e.target.value }))}
                                style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '14px' }}
                            />
                        </div>
                        <div className="twizard-field">
                            <label><Calendar size={14} style={{ marginRight: 4, verticalAlign: 'middle' }} /> Thời gian đóng đề</label>
                            <input
                                type="datetime-local"
                                value={form.close_time}
                                onChange={(e) => setForm((prev) => ({ ...prev, close_time: e.target.value }))}
                                style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '14px' }}
                            />
                        </div>
                    </div>

                    <div style={{ marginBottom: '20px', padding: '12px 14px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
                        <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '13px', fontWeight: 600, color: '#334155' }}>
                            <input
                                type="checkbox"
                                checked={form.is_strict_roster}
                                onChange={(e) => setForm((prev) => ({ ...prev, is_strict_roster: e.target.checked }))}
                            />
                            <ShieldCheck size={16} style={{ color: '#059669' }} />
                            Kiểm soát danh sách sinh viên lớp (Chỉ SV có trong lớp mới được vào thi)
                        </label>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', paddingTop: '14px', borderTop: '1px solid #e2e8f0' }}>
                        <button
                            type="button"
                            className="teacher-btn-secondary"
                            onClick={onClose}
                            disabled={saving}
                        >
                            Hủy bỏ
                        </button>
                        <button
                            type="submit"
                            className="teacher-btn-primary"
                            disabled={saving || loadingClasses || classes.length === 0}
                            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                        >
                            {saving ? <Loader2 size={16} className="teacher-spin" /> : <CalendarPlus size={16} />}
                            {saving ? 'Đang tạo ca thi...' : 'Xác nhận lên lịch thi'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
