import { useEffect, useState } from 'react';
import { BookOpen, CheckCircle2, Layers, Loader2, Sparkles, Target, X } from 'lucide-react';
import { toast } from 'react-toastify';
import * as api from '@/features/teacher/api';
import { BLOOM_LEVELS } from '@/features/teacher/shared/lib/labels';

export default function BulkAssignCloModal({ selectedIds = [], onClose, onAssigned }) {
    const [courses, setCourses] = useState([]);
    const [clos, setClos] = useState([]);
    const [loadingCourses, setLoadingCourses] = useState(true);
    const [loadingClos, setLoadingClos] = useState(false);
    const [saving, setSaving] = useState(false);

    const [form, setForm] = useState({
        course_id: '',
        clo_id: '',
        bloom_level: '',
    });

    useEffect(() => {
        let mounted = true;
        const fetchCourses = async () => {
            try {
                const res = await api.getCourses({ status: 'active' });
                if (mounted) setCourses(res?.courses || res?.data || (Array.isArray(res) ? res : []));
            } catch (err) {
                console.error('Lỗi tải danh sách học phần:', err);
                toast.error('Không thể tải danh sách học phần.');
            } finally {
                if (mounted) setLoadingCourses(false);
            }
        };
        fetchCourses();
        return () => { mounted = false; };
    }, []);

    const handleCourseChange = async (e) => {
        const nextCourseId = e.target.value;
        setForm({
            course_id: nextCourseId,
            clo_id: '',
            bloom_level: '',
        });
        setClos([]);

        if (!nextCourseId) return;

        setLoadingClos(true);
        try {
            const res = await api.getCourseClos(nextCourseId);
            setClos(res?.clos || res?.data || (Array.isArray(res) ? res : []));
        } catch (err) {
            console.error('Lỗi tải CLO:', err);
            toast.error('Không thể tải danh sách CLO của học phần này.');
        } finally {
            setLoadingClos(false);
        }
    };

    const handleCloChange = (e) => {
        const nextCloId = e.target.value;
        const selectedClo = clos.find((c) => String(c.id) === String(nextCloId));

        setForm((prev) => ({
            ...prev,
            clo_id: nextCloId,
            // Smart default: tự động gán Bloom level theo CLO nếu có
            bloom_level: selectedClo?.bloom_level || prev.bloom_level,
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!form.course_id) {
            toast.error('Vui lòng chọn học phần cần gán.');
            return;
        }

        if (!selectedIds.length) {
            toast.error('Chưa có câu hỏi nào được chọn.');
            return;
        }

        setSaving(true);
        try {
            const payload = {
                question_ids: selectedIds,
                course_id: Number(form.course_id),
                clo_id: form.clo_id ? Number(form.clo_id) : undefined,
                bloom_level: form.bloom_level || undefined,
            };

            const result = await api.bulkAssignClo(payload);
            toast.success(result.message || `Đã cập nhật CLO thành công cho ${selectedIds.length} câu hỏi.`);
            onAssigned?.();
        } catch (err) {
            console.error('Lỗi gán hàng loạt CLO:', err);
            toast.error(err.message || 'Lỗi gán CLO hàng loạt.');
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="qform-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
            <div className="qform-modal qbulk-assign-modal" role="dialog" aria-modal="true" aria-labelledby="qbulk-title">
                <div className="qform-modal__head qbulk-head">
                    <div>
                        <h2 id="qbulk-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <Layers size={20} color="#2563eb" />
                            Gán CLO & Học phần hàng loạt
                        </h2>
                        <p>Đồng bộ chuẩn đầu ra và bậc nhận thức cho các câu hỏi đã chọn trong ngân hàng.</p>
                    </div>
                    <button type="button" onClick={onClose} aria-label="Đóng">
                        <X size={19} />
                    </button>
                </div>

                <form className="qform-modal__body qbulk-body" onSubmit={handleSubmit}>
                    <div className="qbulk-summary-banner">
                        <div className="qbulk-summary-badge">
                            <CheckCircle2 size={18} color="#2563eb" />
                            <span>Đã chọn <strong>{selectedIds.length}</strong> câu hỏi</span>
                        </div>
                        <span className="qbulk-summary-hint">
                            Tất cả câu hỏi này sẽ được cập nhật thuộc tính học phần và chuẩn đầu ra tương ứng.
                        </span>
                    </div>

                    <div className="qform-field" style={{ marginTop: '16px' }}>
                        <label htmlFor="qbulk-course">
                            <BookOpen size={15} style={{ verticalAlign: 'middle', marginRight: '6px' }} />
                            Học phần áp dụng *
                        </label>
                        <select
                            id="qbulk-course"
                            value={form.course_id}
                            onChange={handleCourseChange}
                            disabled={loadingCourses || saving}
                            required
                        >
                            <option value="">{loadingCourses ? '-- Đang tải học phần... --' : '-- Chọn học phần mục tiêu --'}</option>
                            {courses.map((course) => (
                                <option key={course.id} value={course.id}>
                                    [{course.code}] {course.name}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="qform-row" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginTop: '14px' }}>
                        <div className="qform-field">
                            <label htmlFor="qbulk-clo">
                                <Target size={15} style={{ verticalAlign: 'middle', marginRight: '6px' }} />
                                Chuẩn đầu ra (CLO)
                            </label>
                            <select
                                id="qbulk-clo"
                                value={form.clo_id}
                                onChange={handleCloChange}
                                disabled={!form.course_id || loadingClos || saving}
                            >
                                <option value="">
                                    {!form.course_id
                                        ? '-- Hãy chọn học phần trước --'
                                        : loadingClos
                                        ? '-- Đang tải danh sách CLO... --'
                                        : '-- Gán sau / Không thay đổi CLO --'}
                                </option>
                                {clos.map((c) => (
                                    <option key={c.id} value={c.id}>
                                        {c.code} {c.bloom_level ? `(${c.bloom_level})` : ''} - {c.description?.slice(0, 35)}
                                        {c.description?.length > 35 ? '...' : ''}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="qform-field">
                            <label htmlFor="qbulk-bloom">
                                <Sparkles size={15} style={{ verticalAlign: 'middle', marginRight: '6px' }} />
                                Thang đo Bloom
                            </label>
                            <select
                                id="qbulk-bloom"
                                value={form.bloom_level}
                                onChange={(e) => setForm((prev) => ({ ...prev, bloom_level: e.target.value }))}
                                disabled={saving}
                            >
                                <option value="">-- Tự động theo CLO / Giữ nguyên --</option>
                                {BLOOM_LEVELS.map((b) => (
                                    <option key={b.value} value={b.value}>
                                        {b.label}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    {form.clo_id && (
                        <div className="qbulk-smart-hint">
                            <Sparkles size={14} color="#059669" />
                            <span>
                                Gợi ý thông minh: Hệ thống đã tự động liên kết mức Bloom tương ứng theo chuẩn đầu ra vừa chọn. Bạn vẫn có thể điều chỉnh lại nếu cần.
                            </span>
                        </div>
                    )}

                    <div className="qform-actions qbulk-actions" style={{ marginTop: '24px' }}>
                        <button type="button" className="qform-btn qform-btn--cancel" onClick={onClose} disabled={saving}>
                            Hủy
                        </button>
                        <button type="submit" className="qform-btn qform-btn--save" disabled={!form.course_id || saving}>
                            {saving ? <Loader2 size={16} className="teacher-spin" /> : <Layers size={16} />}
                            {saving ? 'Đang cập nhật...' : `Áp dụng cho ${selectedIds.length} câu hỏi`}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
