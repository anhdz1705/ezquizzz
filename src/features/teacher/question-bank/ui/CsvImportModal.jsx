import { useRef, useState } from 'react';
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
    const [file, setFile] = useState(null);
    const [dragActive, setDragActive] = useState(false);
    const [importing, setImporting] = useState(false);
    const fileInputRef = useRef(null);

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
        const rows = [
            ['question_type', 'content', 'option_A', 'option_B', 'option_C', 'option_D', 'correct', 'category', 'difficulty', 'topic', 'explanation'],
            ['single_choice', 'HTTP là viết tắt của cụm từ nào?', 'HyperText Transfer Protocol', 'High Transfer Text Process', 'Home Tool Transfer Protocol', 'Hyperlink Text Transfer Page', 'A', categoryName, 'easy', 'Mạng máy tính', 'HTTP là giao thức truyền tải siêu văn bản.'],
            ['multiple_choice', 'Chọn các kiểu dữ liệu nguyên trong Java.', 'byte', 'int', 'float', 'String', 'A|B', categoryName, 'medium', 'Java cơ bản', 'byte và int là các kiểu số nguyên.'],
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
            const result = await api.importQuestionsCsv(file);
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
                        <p>Kiểm tra định dạng trước khi nhập để tránh lỗi dữ liệu hàng loạt.</p>
                    </div>
                    <button type="button" onClick={onClose} aria-label="Đóng"><X size={19} /></button>
                </div>

                <div className="qform-modal__body qcsv-body">
                    <section className="qcsv-guide">
                        <span className="qcsv-section-icon"><FileSpreadsheet size={20} /></span>
                        <div>
                            <h3>Chuẩn bị dữ liệu</h3>
                            <p>Dùng file mẫu để giữ đúng tên và thứ tự cột.</p>
                        </div>
                        <button type="button" className="qcsv-template-button" onClick={downloadTemplate}>
                            <Download size={16} /> Tải file CSV mẫu
                        </button>
                        <ul>
                            <li><b>question_type:</b> single_choice, multiple_choice, true_false hoặc fill_blank.</li>
                            <li><b>content và option_A…H:</b> nội dung câu hỏi và các phương án.</li>
                            <li><b>correct:</b> ghi A; câu nhiều đáp án dùng A|C. Không dùng dấu * vì backend không hiểu ký hiệu này.</li>
                            <li><b>category:</b> tên, slug hoặc ID danh mục đang được phép sử dụng.</li>
                        </ul>
                        <small>Tối đa 500 câu hỏi và 1MB mỗi lần. Toàn bộ file được nhập trong một giao dịch.</small>
                    </section>

                    <section className="qcsv-upload">
                        <input ref={fileInputRef} type="file" accept=".csv,text/csv" hidden onChange={(event) => selectFile(event.target.files?.[0])} />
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
                                <>
                                    <CheckCircle2 size={30} />
                                    <strong>{file.name}</strong>
                                    <span>{Math.max(1, Math.ceil(file.size / 1024))} KB · Sẵn sàng nhập</span>
                                    <button type="button" onClick={(event) => { event.stopPropagation(); setFile(null); }}>Chọn file khác</button>
                                </>
                            ) : (
                                <>
                                    <UploadCloud size={34} />
                                    <strong>Kéo thả file CSV vào đây</strong>
                                    <span>hoặc bấm để chọn file từ máy tính</span>
                                </>
                            )}
                        </div>
                    </section>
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
