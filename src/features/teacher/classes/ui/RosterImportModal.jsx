import { useState, useRef } from 'react';
import {
    X,
    FileSpreadsheet,
    Download,
    UploadCloud,
    CheckCircle2,
    AlertTriangle,
    Loader2,
} from 'lucide-react';
import { toast } from 'react-toastify';
import { importRosterExcel, downloadRosterTemplateExcel } from '../api/classesApi';

export default function RosterImportModal({ isOpen, onClose, classData, onSuccess }) {
    const [file, setFile] = useState(null);
    const [isDragging, setIsDragging] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [downloadingTemplate, setDownloadingTemplate] = useState(false);
    const [importResult, setImportResult] = useState(null);
    const fileInputRef = useRef(null);

    if (!isOpen || !classData) return null;

    const handleDownloadTemplate = async () => {
        setDownloadingTemplate(true);
        try {
            await downloadRosterTemplateExcel(classData?.class_code || '');
            toast.success('Đã tải file Excel mẫu danh sách sinh viên lớp học phần (.xlsx).');
        } catch (err) {
            toast.error(err.message || 'Không thể tải file mẫu.');
        } finally {
            setDownloadingTemplate(false);
        }
    };

    const handleDragOver = (e) => {
        e.preventDefault();
        setIsDragging(true);
    };

    const handleDragLeave = (e) => {
        e.preventDefault();
        setIsDragging(false);
    };

    const handleDrop = (e) => {
        e.preventDefault();
        setIsDragging(false);
        if (e.dataTransfer.files && e.dataTransfer.files[0]) {
            validateAndSetFile(e.dataTransfer.files[0]);
        }
    };

    const handleFileSelect = (e) => {
        if (e.target.files && e.target.files[0]) {
            validateAndSetFile(e.target.files[0]);
        }
    };

    const validateAndSetFile = (selectedFile) => {
        if (!selectedFile.name.toLowerCase().endsWith('.xlsx')) {
            toast.error('Hệ thống chỉ hỗ trợ file Microsoft Excel định dạng .xlsx.');
            return;
        }
        if (selectedFile.size > 5 * 1024 * 1024) {
            toast.error('Kích thước file tối đa cho phép là 5MB.');
            return;
        }
        setFile(selectedFile);
        setImportResult(null);
    };

    const handleUpload = async () => {
        if (!file) {
            toast.error('Vui lòng chọn file danh sách Excel (.xlsx).');
            return;
        }

        setUploading(true);
        try {
            const res = await importRosterExcel(classData.id, file);
            setImportResult(res);
            toast.success(res.message || 'Nạp danh sách sinh viên thành công!');
            if (onSuccess) onSuccess();
        } catch (err) {
            toast.error(err.message || 'Nạp danh sách thất bại.');
        } finally {
            setUploading(false);
        }
    };

    const handleClose = () => {
        setFile(null);
        setImportResult(null);
        onClose();
    };

    const summary = importResult?.summary || importResult || {};
    const totalProcessed = summary.totalProcessed ?? importResult?.total_in_class ?? 0;
    const importedCount = summary.importedCount ?? importResult?.inserted ?? 0;
    const updatedCount = summary.updatedCount ?? importResult?.updated ?? 0;
    const linkedAccountsCount = summary.linkedAccountsCount ?? importResult?.auto_linked_count ?? 0;
    const autoCreatedCount = summary.autoCreatedCount ?? 0;
    const rowErrors = Array.isArray(summary.errors)
        ? summary.errors
        : Array.isArray(importResult?.errors)
            ? importResult.errors
            : [];

    return (
        <div className="qform-overlay" onClick={(e) => e.target === e.currentTarget && handleClose()}>
            <div className="class-modal" role="dialog" aria-modal="true" style={{ width: 'min(620px, calc(100vw - 28px))', maxWidth: 620 }}>
                <div className="class-modal-head">
                    <div className="class-modal-head__info">
                        <div className="class-modal-head__icon" style={{ background: '#ecfdf5', color: '#059669' }}>
                            <FileSpreadsheet size={18} />
                        </div>
                        <div>
                            <h3>Nạp danh sách sinh viên bằng Excel (.xlsx)</h3>
                            <p>
                                Lớp: <strong style={{ color: '#2563eb' }}>{classData.class_code}</strong> - {classData.class_name} ({classData.semester_name})
                            </p>
                        </div>
                    </div>
                    <button type="button" className="class-modal-close-btn" onClick={handleClose} aria-label="Đóng">
                        <X size={17} />
                    </button>
                </div>

                <div className="class-modal-body" style={{ padding: '18px 20px', gap: 14 }}>
                    {!importResult ? (
                        <>
                            <div className="roster-template-strip">
                                <div className="roster-template-info">
                                    <FileSpreadsheet size={20} style={{ color: '#16a34a', flexShrink: 0 }} />
                                    <div>
                                        <strong>Chưa có file mẫu chuẩn?</strong>
                                        <span>
                                            Tải file mẫu riêng cho lớp <strong>{classData.class_code}</strong> (MSSV: <code>225122xxxx</code>, Email: <code>ten_mssv@dau.edu.vn</code>, Lớp mặc định lấy từ lớp đã tạo).
                                        </span>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    className="roster-template-download-btn"
                                    onClick={handleDownloadTemplate}
                                    disabled={downloadingTemplate}
                                >
                                    <Download size={13} />
                                    <span>{downloadingTemplate ? 'Đang tải...' : 'Tải file mẫu (.xlsx)'}</span>
                                </button>
                            </div>

                            <div
                                className={`roster-dropzone-box ${isDragging ? 'is-dragging' : ''} ${file ? 'has-file' : ''}`}
                                onDragOver={handleDragOver}
                                onDragLeave={handleDragLeave}
                                onDrop={handleDrop}
                                onClick={() => fileInputRef.current?.click()}
                            >
                                <input
                                    type="file"
                                    ref={fileInputRef}
                                    style={{ display: 'none' }}
                                    accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                                    onChange={handleFileSelect}
                                />

                                {!file ? (
                                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
                                        <div style={{ width: 44, height: 44, borderRadius: 10, background: '#eff6ff', color: '#2563eb', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                            <UploadCloud size={24} />
                                        </div>
                                        <strong style={{ fontSize: 14, color: '#0f172a' }}>
                                            Kéo thả file .xlsx vào đây hoặc bấm để chọn file
                                        </strong>
                                        <span style={{ fontSize: 12, color: '#64748b' }}>
                                            Chỉ hỗ trợ Microsoft Excel (.xlsx), dung lượng tối đa 5MB
                                        </span>
                                    </div>
                                ) : (
                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '4px 8px', gap: 8, flexWrap: 'wrap' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                            <div style={{ width: 36, height: 36, borderRadius: 8, background: '#dcfce7', color: '#16a34a', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                                <FileSpreadsheet size={20} />
                                            </div>
                                            <div style={{ textAlign: 'left' }}>
                                                <strong style={{ fontSize: 13, color: '#0f172a', display: 'block' }}>{file.name}</strong>
                                                <span style={{ fontSize: 11.5, color: '#64748b' }}>
                                                    {(file.size / 1024).toFixed(1)} KB · Sẵn sàng nạp
                                                </span>
                                            </div>
                                        </div>
                                        <button
                                            type="button"
                                            className="class-btn class-btn--cancel"
                                            style={{ height: 28, padding: '0 8px', fontSize: 11.5 }}
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                setFile(null);
                                            }}
                                        >
                                            Đổi file
                                        </button>
                                    </div>
                                )}
                            </div>
                        </>
                    ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 16px', background: '#ecfdf5', borderRadius: 8, border: '1px solid #a7f3d0' }}>
                                <CheckCircle2 size={22} style={{ color: '#059669', flexShrink: 0 }} />
                                <div>
                                    <strong style={{ color: '#065f46', fontSize: 14, display: 'block' }}>Nạp danh sách sinh viên thành công!</strong>
                                    <span style={{ color: '#047857', fontSize: 12 }}>
                                        Đã xử lý <strong>{totalProcessed}</strong> hồ sơ sinh viên hợp lệ từ file Excel ({autoCreatedCount} tài khoản mới được cấp tự động).
                                    </span>
                                </div>
                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 10 }}>
                                <div style={{ background: '#f8fafc', padding: '10px 12px', borderRadius: 8, border: '1px solid #e2e8f0', textAlign: 'center' }}>
                                    <span style={{ fontSize: 11.5, color: '#64748b' }}>Thêm mới</span>
                                    <strong style={{ fontSize: 18, color: '#059669', display: 'block', marginTop: 2 }}>+{importedCount}</strong>
                                </div>
                                <div style={{ background: '#f8fafc', padding: '10px 12px', borderRadius: 8, border: '1px solid #e2e8f0', textAlign: 'center' }}>
                                    <span style={{ fontSize: 11.5, color: '#64748b' }}>Cập nhật</span>
                                    <strong style={{ fontSize: 18, color: '#2563eb', display: 'block', marginTop: 2 }}>{updatedCount}</strong>
                                </div>
                                <div style={{ background: '#f8fafc', padding: '10px 12px', borderRadius: 8, border: '1px solid #e2e8f0', textAlign: 'center' }}>
                                    <span style={{ fontSize: 11.5, color: '#64748b' }}>Đã liên kết TK</span>
                                    <strong style={{ fontSize: 18, color: '#7c3aed', display: 'block', marginTop: 2 }}>{linkedAccountsCount}</strong>
                                </div>
                            </div>

                            {rowErrors.length > 0 && (
                                <div style={{ background: '#fffbeb', padding: 12, borderRadius: 8, border: '1px solid #fde68a' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#b45309', fontWeight: 650, fontSize: 12, marginBottom: 6 }}>
                                        <AlertTriangle size={15} />
                                        Cảnh báo dòng dữ liệu ({summary.errorsCount ?? rowErrors.length} lỗi):
                                    </div>
                                    <ul style={{ margin: 0, paddingLeft: 18, fontSize: 11.5, color: '#92400e', maxHeight: 110, overflowY: 'auto' }}>
                                        {rowErrors.map((err, idx) => (
                                            <li key={idx}>
                                                {typeof err === 'string' ? err : `Dòng ${err.row}: ${err.message}`}
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            )}
                        </div>
                    )}
                </div>

                <div className="class-modal-footer">
                    {!importResult ? (
                        <>
                            <button type="button" className="class-btn class-btn--cancel" onClick={handleClose} disabled={uploading}>
                                Hủy bỏ
                            </button>
                            <button
                                type="button"
                                className="class-btn class-btn--primary"
                                onClick={handleUpload}
                                disabled={!file || uploading}
                            >
                                {uploading ? (
                                    <>
                                        <Loader2 size={14} className="spinning" />
                                        <span>Đang nạp file...</span>
                                    </>
                                ) : (
                                    <>
                                        <UploadCloud size={14} />
                                        <span>Tiến hành nạp danh sách</span>
                                    </>
                                )}
                            </button>
                        </>
                    ) : (
                        <button type="button" className="class-btn class-btn--primary" onClick={handleClose}>
                            Hoàn tất &amp; Đóng
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}
