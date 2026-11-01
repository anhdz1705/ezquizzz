import { useEffect, useRef, useState } from 'react';
import {
    Check,
    CheckCircle2,
    CloudUpload,
    Download,
    FileSpreadsheet,
    Loader2,
    X,
} from 'lucide-react';
import { toast } from 'react-toastify';
import * as api from '@/features/teacher/api';

const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5MB

const SCHEMA_COLUMNS = [
    { key: 'course_code', desc: 'Mã học phần (nếu để trống sẽ dùng Học phần mục tiêu chọn bên trái)' },
    { key: 'content *', desc: 'Nội dung câu hỏi (bắt buộc, hỗ trợ công thức LaTeX $...$)' },
    { key: 'question_type', desc: 'single_choice (mặc định), multiple_choice, true_false, fill_blank' },
    { key: 'option_A..D *', desc: 'Các phương án lựa chọn (hỗ trợ mở rộng tối đa tới option_H)' },
    { key: 'correct *', desc: 'Ký tự đáp án đúng: A, A|C (nhiều đáp án). Không dùng dấu * trong phương án' },
    { key: 'clo', desc: 'Mã CLO hoặc trọng số: VD CLO1 hoặc CLO1:60, CLO2:40' },
    { key: 'bloom_level', desc: 'Thang Bloom: remember (C1) → create (C6), tự suy từ CLO nếu trống' },
    { key: 'difficulty', desc: 'Độ khó: easy (Dễ), medium (Trung bình), hard (Khó)' },
    { key: 'explanation', desc: 'Lời giải / giải thích chi tiết sau khi nộp bài (tùy chọn)' },
];

function formatFileSize(bytes = 0) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function ExcelImportModal({
    courses: initialCourses = [],
    defaultCourseId = '',
    onClose,
    onImported,
}) {
    const [courses, setCourses] = useState(initialCourses);
    const [courseId, setCourseId] = useState(() => {
        if (defaultCourseId && defaultCourseId !== 'all' && defaultCourseId !== 'unassigned') {
            return String(defaultCourseId);
        }
        return initialCourses[0]?.id ? String(initialCourses[0].id) : '';
    });
    const [file, setFile] = useState(null);
    const [isDragging, setIsDragging] = useState(false);
    const [downloadingTemplate, setDownloadingTemplate] = useState(false);
    const [importing, setImporting] = useState(false);
    const fileInputRef = useRef(null);

    useEffect(() => {
        if (initialCourses.length > 0) {
            setCourses(initialCourses);
            if (!courseId && initialCourses[0]?.id) {
                setCourseId(String(initialCourses[0].id));
            }
            return undefined;
        }
        let mounted = true;
        api.getCourses({ status: 'active' })
            .then((res) => {
                if (!mounted) return;
                const list = res?.courses || res?.data || (Array.isArray(res) ? res : []);
                setCourses(list);
                setCourseId((prev) => prev || (list[0]?.id ? String(list[0].id) : ''));
            })
            .catch((err) => console.error('Failed to load courses for Excel import:', err));
        return () => { mounted = false; };
    }, [initialCourses, courseId]);

    const validateAndSelectFile = (candidate) => {
        if (!candidate) return;
        if (!String(candidate.name || '').toLowerCase().endsWith('.xlsx')) {
            toast.error('Hệ thống chỉ hỗ trợ file Microsoft Excel định dạng .xlsx.');
            return;
        }
        if (candidate.size > MAX_FILE_BYTES) {
            toast.error('Dung lượng file Excel tối đa cho phép là 5MB.');
            return;
        }
        setFile(candidate);
    };

    const handleDownloadTemplate = async () => {
        setDownloadingTemplate(true);
        try {
            await api.downloadQuestionImportTemplate();
            toast.success('Đã tải file Excel mẫu nhập câu hỏi (.xlsx).');
        } catch (error) {
            toast.error(error.message || 'Không thể tải file Excel mẫu.');
        } finally {
            setDownloadingTemplate(false);
        }
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        if (!courseId) {
            toast.error('Vui lòng chọn học phần mục tiêu cho đợt nhập câu hỏi.');
            return;
        }
        if (!file) {
            toast.error('Vui lòng chọn file Excel (.xlsx) cần nhập.');
            return;
        }

        setImporting(true);
        try {
            const result = await api.importQuestionsExcel(file, { courseId: Number(courseId) });
            const draftCount = Number(result?.draftCount || 0);
            const createdCount = Number(result?.createdCount || 0);
            if (draftCount > 0) {
                toast.success(
                    `Đã nhập ${createdCount} câu hỏi từ Excel (${draftCount} câu chuyển vào hàng đợi chờ Chủ nhiệm học phần duyệt).`
                );
            } else {
                toast.success(result?.message || `Đã nhập thành công ${createdCount} câu hỏi từ file Excel.`);
            }
            if (onImported) onImported(result);
        } catch (error) {
            toast.error(error.message || 'Không thể nhập câu hỏi từ file Excel.');
        } finally {
            setImporting(false);
        }
    };

    const selectedCourse = courses.find((c) => String(c.id) === String(courseId));
    const isInstructorProposal = selectedCourse?.assignment_role === 'instructor';

    return (
        <div className="qform-overlay" onClick={(e) => e.target === e.currentTarget && !importing && onClose()}>
            <div className="qform-modal qcsv-modal" role="dialog" aria-modal="true" aria-labelledby="qexcel-title">
                <div className="qform-modal__head qcsv-head">
                    <div>
                        <h2 id="qexcel-title">Nhập câu hỏi từ Microsoft Excel (.xlsx)</h2>
                        <p>Tải mẫu chuẩn 2 sheet của hệ thống, điền câu hỏi gắn CLO &amp; thang Bloom rồi tải lên ngân hàng học phần.</p>
                    </div>
                    <button type="button" onClick={onClose} disabled={importing} aria-label="Đóng">
                        <X size={19} />
                    </button>
                </div>

                <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', minHeight: 0, flex: 1 }}>
                    <div className="qform-modal__body qcsv-body">
                        <div className="qcsv-column">
                            <div className="qcsv-card qcsv-card--course">
                                <div className="qcsv-card__head">
                                    <span className="qcsv-card__badge">Bước 1</span>
                                    <strong>Chọn học phần mục tiêu *</strong>
                                </div>
                                <div className="qform-field" style={{ marginTop: 2 }}>
                                    <label htmlFor="qexcel-course" className="sr-only">Học phần mục tiêu *</label>
                                    <select
                                        id="qexcel-course"
                                        aria-label="Học phần mục tiêu"
                                        value={courseId}
                                        onChange={(e) => setCourseId(e.target.value)}
                                        required
                                        style={{
                                            width: '100%',
                                            minHeight: 38,
                                            padding: '7px 11px',
                                            borderRadius: 8,
                                            border: '1px solid #cbd5e1',
                                            fontSize: '13px',
                                            fontWeight: 500,
                                            color: '#0f172a',
                                            background: '#fff',
                                        }}
                                    >
                                        <option value="">-- Chọn học phần đào tạo --</option>
                                        {courses.map((course) => (
                                            <option key={course.id} value={course.id}>
                                                [{course.code}] {course.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <span className="qcsv-card__hint">
                                    {isInstructorProposal
                                        ? 'Bạn đang là GV Giảng dạy ở học phần này — câu hỏi nhập lên sẽ vào Hàng đợi đề xuất chờ Chủ nhiệm học phần duyệt.'
                                        : 'Áp dụng cho toàn bộ dòng trong sheet Excel (trừ khi dòng có chỉ định cột course_code riêng).'}
                                </span>
                            </div>

                            <div className="qcsv-card qcsv-card--dropzone">
                                <div className="qcsv-card__head">
                                    <span className="qcsv-card__badge">Bước 2</span>
                                    <strong>Tải lên file dữ liệu (.xlsx) *</strong>
                                </div>
                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                                    hidden
                                    onChange={(e) => {
                                        validateAndSelectFile(e.target.files?.[0]);
                                        e.target.value = '';
                                    }}
                                />
                                <div
                                    className={`qcsv-dropzone ${isDragging ? 'is-dragging' : ''} ${file ? 'has-file' : ''}`}
                                    role="button"
                                    tabIndex={0}
                                    aria-label="Chọn hoặc kéo thả file Excel (.xlsx)"
                                    onClick={() => fileInputRef.current?.click()}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter' || e.key === ' ') {
                                            e.preventDefault();
                                            fileInputRef.current?.click();
                                        }
                                    }}
                                    onDragEnter={(e) => { e.preventDefault(); setIsDragging(true); }}
                                    onDragOver={(e) => e.preventDefault()}
                                    onDragLeave={(e) => { e.preventDefault(); setIsDragging(false); }}
                                    onDrop={(e) => {
                                        e.preventDefault();
                                        setIsDragging(false);
                                        validateAndSelectFile(e.dataTransfer.files?.[0]);
                                    }}
                                >
                                    {file ? (
                                        <div className="qcsv-file-selected">
                                            <CheckCircle2 size={30} className="qcsv-file-icon" />
                                            <div className="qcsv-file-meta">
                                                <strong>{file.name}</strong>
                                                <span>{formatFileSize(file.size)} · Sẵn sàng kiểm tra &amp; nạp</span>
                                            </div>
                                            <button
                                                type="button"
                                                className="qcsv-file-change-btn"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    fileInputRef.current?.click();
                                                }}
                                            >
                                                Đổi file Excel khác
                                            </button>
                                        </div>
                                    ) : (
                                        <div className="qcsv-dropzone-prompt">
                                            <CloudUpload size={30} className="qcsv-upload-icon" />
                                            <strong>Kéo thả file Excel vào đây hoặc bấm để chọn</strong>
                                            <span>Đọc trực tiếp Sheet đầu tiên (Danh sách câu hỏi)</span>
                                            <div className="qcsv-file-limits">
                                                Chỉ nhận định dạng <strong>.xlsx</strong> · Tối đa 5MB · 500 câu/lần
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                        <div className="qcsv-column">
                            <div className="qcsv-template-card">
                                <div className="qcsv-template-info">
                                    <FileSpreadsheet size={24} className="qcsv-template-icon" />
                                    <div>
                                        <strong>File Excel mẫu chuẩn 2 Sheet</strong>
                                        <p>Gồm câu hỏi mẫu từng loại &amp; danh mục Mã học phần / Mã CLO của bạn.</p>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    className="qcsv-template-btn"
                                    onClick={handleDownloadTemplate}
                                    disabled={downloadingTemplate}
                                >
                                    {downloadingTemplate ? <Loader2 size={14} className="teacher-spin" /> : <Download size={14} />}
                                    <span>Tải file Excel mẫu</span>
                                </button>
                            </div>

                            <div className="qcsv-schema-card">
                                <div className="qcsv-schema-title">
                                    <strong>Cấu trúc cột chuẩn trong Sheet Excel</strong>
                                </div>
                                <div className="qcsv-schema-list">
                                    {SCHEMA_COLUMNS.map((col) => (
                                        <div key={col.key} className="qcsv-schema-item">
                                            <code>{col.key}</code>
                                            <span>{col.desc}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="qform-actions qcsv-actions">
                        <button type="button" className="qform-btn qform-btn--cancel" onClick={onClose} disabled={importing}>
                            Hủy
                        </button>
                        <button
                            type="submit"
                            className="qform-btn qform-btn--save"
                            disabled={importing || !file || !courseId}
                        >
                            {importing ? <Loader2 size={16} className="teacher-spin" /> : <Check size={16} />}
                            {importing ? 'Đang kiểm tra & nạp...' : 'Nhập câu hỏi từ Excel'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

