import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Download, FileSpreadsheet, Loader2, UploadCloud, X } from 'lucide-react';
import { toast } from 'react-toastify';
import * as api from '@/features/teacher/api';

const MAX_CSV_BYTES = 1024 * 1024;

function escapeCsvCell(value) {
    const text = String(value ?? '');
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function validateCsvFile(file) {
    if (!file) return 'Vui lòng chọn file CSV.';
    if (!file.name.toLowerCase().endsWith('.csv')) return 'Chỉ hỗ trợ file có định dạng .csv.';
    if (file.size > MAX_CSV_BYTES) return 'File CSV vượt quá giới hạn 1MB.';
    return '';
}

export default function CsvImportModal({ categories, onClose, onImported }) {
    const [courses, setCourses] = useState([]);
    const [selectedCourseId, setSelectedCourseId] = useState('');
    const [file, setFile] = useState(null);
    const [dragActive, setDragActive] = useState(false);
    const [importing, setImporting] = useState(false);
    const fileInputRef = useRef(null);

    useEffect(() => {
        let mounted = true;
        api.getCourses({ status: 'active' })
            .then((res) => { if (mounted) setCourses(res?.courses || res?.data || (Array.isArray(res) ? res : [])); })
            .catch((err) => console.error('Lỗi tải học phần trong CSV modal:', err));
        return () => { mounted = false; };
    }, []);

    const selectFile = (nextFile) => {
        const validationError = validateCsvFile(nextFile);
        if (validationError) {
            toast.error(validationError);
            return;
        }
        setFile(nextFile);
    };

    const downloadTemplate = () => {
        const categoryName = categories[0]?.name || 'Danh mục của bạn';
        const sampleCourse = courses[0]?.code || 'CS101';
        const rows = [
            ['question_type', 'content', 'option_A', 'option_B', 'option_C', 'option_D', 'correct', 'category', 'difficulty', 'topic', 'explanation', 'course', 'clo_code', 'bloom_level'],
            ['single_choice', 'HTTP là viết tắt của cụm từ nào?', 'HyperText Transfer Protocol', 'High Transfer Text Process', 'Home Tool Transfer Protocol', 'Hyperlink Text Transfer Page', 'A', categoryName, 'easy', 'Mạng máy tính', 'HTTP là giao thức truyền tải siêu văn bản.', sampleCourse, 'CLO1', 'Remember'],
            ['multiple_choice', 'Chọn các kiểu dữ liệu nguyên trong Java.', 'byte', 'int', 'float', 'String', 'A|B', categoryName, 'medium', 'Java cơ bản', 'byte và int là các kiểu số nguyên.', sampleCourse, 'CLO1:60;CLO2:40', 'Understand'],
        ];
        const content = `\uFEFF${rows.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n')}`;
        const blob = new Blob([content], { type: 'text/csv;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'ezquizzz-question-import-template.csv';
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
    };

    const handleImport = async () => {
        const validationError = validateCsvFile(file);
        if (validationError) {
            toast.error(validationError);
            return;
        }

        setImporting(true);
        try {
            const result = await api.importQuestionsCsv(file, {
                courseId: selectedCourseId || undefined,
            });
            toast.success(result.message || `Đã import ${result.createdCount} câu hỏi.`);
            onImported(result);
        } catch (error) {
            toast.error(error.message || 'Import thất bại.');
        } finally {
            setImporting(false);
        }
    };

    return (
        <div className="qform-overlay" onClick={(event) => event.target === event.currentTarget && onClose()}>
            <div className="qform-modal qcsv-modal" role="dialog" aria-modal="true" aria-labelledby="qcsv-title">
                <div className="qform-modal__head qcsv-head">
                    <div>
                        <h2 id="qcsv-title">Nhập câu hỏi từ CSV</h2>
                        <p>Kiểm tra định dạng và học phần trước khi nhập để tránh lỗi dữ liệu hàng loạt.</p>
                    </div>
                    <button type="button" onClick={onClose} aria-label="Đóng"><X size={19} /></button>
                </div>

                <div className="qform-modal__body qcsv-body">
                    {/* Cột 1: Thao tác chọn học phần & Tải file */}
                    <div className="qcsv-column qcsv-column--action">
                        <div className="qcsv-card qcsv-card--course">
                            <div className="qcsv-card__head">
                                <span className="qcsv-card__badge">Bước 1</span>
                                <strong>Gán vào học phần mục tiêu (Tùy chọn)</strong>
                            </div>
                            <select
                                id="qcsv-course-select"
                                className="qbank-select"
                                value={selectedCourseId}
                                onChange={(e) => setSelectedCourseId(e.target.value)}
                            >
                                <option value="">-- Tự động nhận diện từ cột course trong file CSV --</option>
                                {courses.map((c) => (
                                    <option key={c.id} value={c.id}>
                                        [{c.code}] {c.name}
                                    </option>
                                ))}
                            </select>
                            <small className="qcsv-card__hint">
                                Nếu chọn, câu hỏi sẽ được gán mặc định vào học phần này (trừ khi có cột <code>course</code> ghi khác).
                            </small>
                        </div>

                        <div className="qcsv-card qcsv-card--dropzone">
                            <div className="qcsv-card__head">
                                <span className="qcsv-card__badge">Bước 2</span>
                                <strong>Chọn file CSV dữ liệu câu hỏi</strong>
                            </div>
                            <input
                                ref={fileInputRef}
                                type="file"
                                accept=".csv,text/csv"
                                hidden
                                onChange={(event) => selectFile(event.target.files?.[0])}
                            />
                            <div
                                className={`qcsv-dropzone ${dragActive ? 'is-dragging' : ''} ${file ? 'has-file' : ''}`}
                                role="button"
                                tabIndex={0}
                                aria-label="Chọn file CSV để nhập"
                                onClick={() => fileInputRef.current?.click()}
                                onKeyDown={(event) => {
                                    if (event.key === 'Enter' || event.key === ' ') fileInputRef.current?.click();
                                }}
                                onDragEnter={(event) => { event.preventDefault(); setDragActive(true); }}
                                onDragOver={(event) => event.preventDefault()}
                                onDragLeave={(event) => { event.preventDefault(); setDragActive(false); }}
                                onDrop={(event) => {
                                    event.preventDefault();
                                    setDragActive(false);
                                    selectFile(event.dataTransfer.files?.[0]);
                                }}
                            >
                                {file ? (
                                    <div className="qcsv-file-selected">
                                        <CheckCircle2 size={36} className="qcsv-file-icon" />
                                        <div className="qcsv-file-meta">
                                            <strong>{file.name}</strong>
                                            <span>{Math.max(1, Math.ceil(file.size / 1024))} KB · Sẵn sàng nhập</span>
                                        </div>
                                        <button
                                            type="button"
                                            className="qcsv-file-change-btn"
                                            onClick={(event) => { event.stopPropagation(); setFile(null); }}
                                        >
                                            Chọn file khác
                                        </button>
                                    </div>
                                ) : (
                                    <div className="qcsv-dropzone-prompt">
                                        <UploadCloud size={38} className="qcsv-upload-icon" />
                                        <strong>Kéo thả file CSV vào đây</strong>
                                        <span>hoặc bấm để chọn tệp từ máy tính</span>
                                        <div className="qcsv-file-limits">
                                            <span>Tối đa 500 câu / lần</span>
                                            <span>·</span>
                                            <span>Dung lượng &lt; 1MB</span>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Cột 2: Hướng dẫn cấu trúc & File mẫu */}
                    <div className="qcsv-column qcsv-column--guide">
                        <div className="qcsv-template-card">
                            <div className="qcsv-template-info">
                                <FileSpreadsheet size={22} className="qcsv-template-icon" />
                                <div>
                                    <strong>File mẫu chuẩn hệ thống</strong>
                                    <p>Đầy đủ các cột nội dung, CLO và thang Bloom.</p>
                                </div>
                            </div>
                            <button type="button" className="qcsv-template-btn" onClick={downloadTemplate}>
                                <Download size={14} /> Tải file CSV mẫu (kèm CLO & Bloom)
                            </button>
                        </div>

                        <div className="qcsv-schema-card">
                            <div className="qcsv-schema-title">
                                <strong>Quy cách các cột trong file CSV:</strong>
                            </div>

                            <div className="qcsv-schema-list">
                                <div className="qcsv-schema-item">
                                    <code>question_type</code>
                                    <span><code>single_choice</code>, <code>multiple_choice</code>, <code>true_false</code>, <code>fill_blank</code></span>
                                </div>
                                <div className="qcsv-schema-item">
                                    <code>content</code>
                                    <span>Nội dung câu hỏi (hỗ trợ công thức KaTeX, HTML)</span>
                                </div>
                                <div className="qcsv-schema-item">
                                    <code>option_A...H</code>
                                    <span>Các phương án trả lời từ A đến H</span>
                                </div>
                                <div className="qcsv-schema-item">
                                    <code>correct</code>
                                    <span>
                                        Ghi <code>A</code>; nhiều đáp án dùng <code>A|C</code>.
                                        <span className="qcsv-schema-note"> Không dùng dấu *</span>
                                    </span>
                                </div>
                                <div className="qcsv-schema-item">
                                    <code>category</code>
                                    <span>Tên, slug hoặc ID danh mục đang có quyền</span>
                                </div>
                                <div className="qcsv-schema-item">
                                    <code>course</code>
                                    <span>Mã học phần liên kết (VD: <code>DBS201</code>, <code>CS101</code>)</span>
                                </div>
                                <div className="qcsv-schema-item">
                                    <code>clo_code</code>
                                    <span>Mã CLO đơn (<code>CLO1</code>) hoặc chia tỷ lệ (<code>CLO1:60;CLO2:40</code>)</span>
                                </div>
                                <div className="qcsv-schema-item">
                                    <code>bloom_level</code>
                                    <span><code>Remember</code>, <code>Understand</code>, <code>Apply</code>, <code>Analyze</code>, <code>Evaluate</code>, <code>Create</code></span>
                                </div>
                                <div className="qcsv-schema-item">
                                    <code>difficulty</code>
                                    <span>Độ khó gợi ý (<code>easy</code>, <code>medium</code>, <code>hard</code>)</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="qform-actions qcsv-actions">
                    <button type="button" className="qform-btn qform-btn--cancel" onClick={onClose}>Hủy</button>
                    <button type="button" className="qform-btn qform-btn--save" disabled={!file || importing} onClick={handleImport}>
                        {importing ? <Loader2 size={16} className="teacher-spin" /> : <UploadCloud size={16} />}
                        {importing ? 'Đang nhập dữ liệu...' : 'Nhập câu hỏi'}
                    </button>
                </div>
            </div>
        </div>
    );
}
