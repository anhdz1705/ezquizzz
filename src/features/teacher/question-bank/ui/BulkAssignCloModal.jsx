import { useEffect, useMemo, useState } from 'react';
import {
    AlertTriangle,
    BookOpen,
    CheckCircle2,
    Layers,
    Loader2,
    Sparkles,
    Target,
    X,
} from 'lucide-react';
import { toast } from 'react-toastify';
import * as api from '@/features/teacher/api';
import { getBloomInfo } from '@/features/teacher/shared/lib/labels';

export default function BulkAssignCloModal({
    selectedIds = [],
    selectedQuestions = [],
    onClose,
    onAssigned,
}) {
    const [courses, setCourses] = useState([]);
    const [clos, setClos] = useState([]);
    const [loadingCourses, setLoadingCourses] = useState(true);
    const [loadingClos, setLoadingClos] = useState(false);
    const [saving, setSaving] = useState(false);

    // Helper lấy an toàn các trường
    const getQuestionCourseId = (q) => q?.course_id ?? q?.courseId ?? null;
    const getQuestionCloId = (q) => q?.clo?.clo_id ?? q?.clos?.[0]?.clo_id ?? null;

    // 1. Kiểm tra xem tất cả các câu hỏi được chọn có cùng chung 1 học phần hay không.
    // Điều kiện:
    // - Có câu hỏi được chọn
    // - Tất cả mọi câu hỏi đều đã được gán học phần (không có câu nào chưa gán / null)
    // - Tất cả mọi câu hỏi đều có chung đúng 1 mã học phần (id)
    // => Nếu lệch (có câu chưa gán, hoặc nhiều học phần khác nhau) thì trả về null (không chọn sẵn).
    const commonCourseId = useMemo(() => {
        if (!selectedQuestions || selectedQuestions.length === 0) return null;
        const firstCourseId = getQuestionCourseId(selectedQuestions[0]);
        if (!firstCourseId) return null; // Câu đầu tiên chưa gán học phần -> lệch
        const isHomogeneous = selectedQuestions.every((q) => {
            const cId = getQuestionCourseId(q);
            return cId && String(cId) === String(firstCourseId);
        });
        return isHomogeneous ? firstCourseId : null;
    }, [selectedQuestions]);

    // Tìm tên học phần chung nếu TẤT CẢ các câu hỏi đều thuộc cùng một học phần đó
    const commonCourseInfo = useMemo(() => {
        if (!commonCourseId) return null;
        const qMatch = (selectedQuestions || []).find((q) => String(getQuestionCourseId(q)) === String(commonCourseId));
        return qMatch && (qMatch.courseCode || qMatch.courseName)
            ? { code: qMatch.courseCode, name: qMatch.courseName }
            : null;
    }, [commonCourseId, selectedQuestions]);

    // 2. Xác định xem tất cả câu hỏi có chung CLO hay không (tất cả đều có CLO và chung 1 CLO)
    const commonCloId = useMemo(() => {
        if (!selectedQuestions || selectedQuestions.length === 0) return '';
        const firstCloId = getQuestionCloId(selectedQuestions[0]);
        if (!firstCloId) return '';
        const isHomogeneous = selectedQuestions.every((q) => {
            const cId = getQuestionCloId(q);
            return cId && String(cId) === String(firstCloId);
        });
        return isHomogeneous ? String(firstCloId) : '';
    }, [selectedQuestions]);

    // Danh sách các course_id khác nhau trong số các câu ĐÃ ĐƯỢC GÁN
    const assignedCourseIds = useMemo(() => {
        return [...new Set((selectedQuestions || []).map((q) => getQuestionCourseId(q)).filter(Boolean))];
    }, [selectedQuestions]);

    const [form, setForm] = useState({
        course_id: commonCourseId ? String(commonCourseId) : '',
        clo_id: commonCloId ? String(commonCloId) : '',
    });

    // 1. Tải danh sách tất cả học phần hoạt động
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

    // 2. Nếu đã có commonCourseId, tự động tải ngay danh sách CLO của học phần đó
    useEffect(() => {
        if (!form.course_id) {
            setClos([]);
            return;
        }

        let mounted = true;
        setLoadingClos(true);
        api.getCourseClos(form.course_id)
            .then((res) => {
                if (mounted) {
                    const cloList = res?.clos || res?.data || (Array.isArray(res) ? res : []);
                    setClos(cloList.filter((c) => c.is_active !== false));
                }
            })
            .catch((err) => {
                console.error('Lỗi tải CLO:', err);
                toast.error('Không thể tải danh sách CLO của học phần này.');
            })
            .finally(() => {
                if (mounted) setLoadingClos(false);
            });

        return () => { mounted = false; };
    }, [form.course_id]);

    const selectedClo = useMemo(
        () => clos.find((c) => String(c.id) === String(form.clo_id)) || null,
        [clos, form.clo_id]
    );
    const inheritedBloomInfo = selectedClo?.bloom_level ? getBloomInfo(selectedClo.bloom_level) : null;

    const handleCourseChange = (e) => {
        const nextCourseId = e.target.value;
        setForm({
            course_id: nextCourseId,
            clo_id: '',
        });
    };

    const handleCloChange = (e) => {
        const nextCloId = e.target.value;
        setForm((prev) => ({
            ...prev,
            clo_id: nextCloId,
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!form.course_id) {
            toast.error('Vui lòng chọn học phần cần áp dụng.');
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
            };

            if (form.clo_id === 'remove') {
                payload.clo_id = null; // Gỡ bỏ CLO
            } else if (form.clo_id) {
                payload.clo_id = Number(form.clo_id);
            }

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
                        <h2 id="qbulk-title">
                            <Target size={19} color="#2563eb" />
                            Thiết lập Chuẩn đầu ra (CLO)
                        </h2>
                        <p>Liên kết học phần và chuẩn đầu ra (bậc Bloom tự động kế thừa theo CLO).</p>
                    </div>
                    <button type="button" onClick={onClose} aria-label="Đóng">
                        <X size={19} />
                    </button>
                </div>

                <form className="qform-modal__body qbulk-body" onSubmit={handleSubmit}>
                    {/* Compact Status Strip */}
                    <div className="qbulk-strip">
                        <div className="qbulk-pill qbulk-pill--count">
                            <CheckCircle2 size={15} />
                            <span>Đã chọn <strong>{selectedIds.length}</strong> câu hỏi</span>
                        </div>
                        {commonCourseInfo && (
                            <div className="qbulk-pill qbulk-pill--course" title="Học phần tự động phát hiện">
                                <BookOpen size={13} />
                                <span>[{commonCourseInfo.code}] {commonCourseInfo.name}</span>
                            </div>
                        )}
                    </div>

                    {/* Cảnh báo nếu các câu hỏi thuộc nhiều học phần khác nhau */}
                    {assignedCourseIds.length > 1 && (
                        <div className="qbulk-warn-strip">
                            <AlertTriangle size={15} />
                            <span>
                                Các câu hỏi được chọn đang thuộc nhiều học phần khác nhau. Chọn học phần bên dưới sẽ chuyển toàn bộ về cùng một học phần.
                            </span>
                        </div>
                    )}

                    {/* Học phần áp dụng */}
                    <div className="qform-field" style={{ marginBottom: '14px' }}>
                        <label htmlFor="qbulk-course" className="qbulk-field-label">
                            <BookOpen size={14} />
                            <span>Học phần áp dụng <span className="qbulk-required">*</span></span>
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

                    {/* Chuẩn đầu ra CLO (bậc Bloom tự động kế thừa theo CLO) */}
                    <div className="qform-field" style={{ marginBottom: '10px' }}>
                        <label htmlFor="qbulk-clo" className="qbulk-field-label">
                            <Target size={14} />
                            <span>Chuẩn đầu ra (CLO)</span>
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
                                    : '-- Giữ nguyên / Không thay đổi CLO --'}
                            </option>
                            <option value="remove" style={{ color: '#dc2626' }}>
                                Gỡ bỏ liên kết CLO (Không gán CLO nào)
                            </option>
                            {clos.map((c) => {
                                const bInfo = c.bloom_level ? getBloomInfo(c.bloom_level) : null;
                                return (
                                    <option key={c.id} value={c.id}>
                                        {c.code}{bInfo ? ` (${bInfo.shortLabel || bInfo.label})` : ''} - {c.description?.slice(0, 48)}
                                        {c.description?.length > 48 ? '...' : ''}
                                    </option>
                                );
                            })}
                        </select>
                    </div>

                    {selectedClo && (
                        <div className="qbulk-smart-hint">
                            <Sparkles size={13} />
                            <span>
                                Bậc nhận thức Bloom tự động kế thừa từ <strong>{selectedClo.code}</strong>:{' '}
                                <strong>{inheritedBloomInfo ? inheritedBloomInfo.label : 'Chưa gắn bậc Bloom'}</strong>.
                            </span>
                        </div>
                    )}

                    <div className="qform-actions qbulk-actions">
                        <button type="button" className="qform-btn qform-btn--cancel" onClick={onClose} disabled={saving}>
                            Hủy
                        </button>
                        <button type="submit" className="qform-btn qform-btn--save" disabled={!form.course_id || saving}>
                            {saving ? <Loader2 size={15} className="teacher-spin" /> : <Layers size={15} />}
                            <span>{saving ? 'Đang lưu...' : `Áp dụng cho ${selectedIds.length} câu hỏi`}</span>
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
