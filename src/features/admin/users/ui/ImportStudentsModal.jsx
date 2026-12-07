import { useState, useRef } from 'react';
import { toast } from 'react-toastify';
import {
    AlertCircle,
    AlertTriangle,
    CheckCircle2,
    Download,
    FileSpreadsheet,
    FileText,
    Loader2,
    Upload,
    Users,
    X,
} from 'lucide-react';
import {
    downloadStudentTemplateExcel,
    previewStudentImportExcel,
    executeStudentImport,
    downloadStudentVouchersExcel,
} from '../api/usersApi';

export default function ImportStudentsModal({ isOpen, onClose, onImportSuccess }) {
    const [step, setStep] = useState('upload'); // 'upload' | 'preview' | 'executing' | 'result'
    const [file, setFile] = useState(null);
    const [dragActive, setDragActive] = useState(false);
    const [loading, setLoading] = useState(false);
    const [previewData, setPreviewData] = useState(null);
    const [filterStatus, setFilterStatus] = useState('all'); // 'all' | 'valid' | 'conflict' | 'invalid'
    const [onConflict, setOnConflict] = useState('skip'); // 'skip' | 'update'
    const [defaultCohortClass, setDefaultCohortClass] = useState('');
    const [importResult, setImportResult] = useState(null);
    const [downloadingVoucher, setDownloadingVoucher] = useState(false);

    const fileInputRef = useRef(null);

    if (!isOpen) return null;

    const resetState = () => {
        setStep('upload');
        setFile(null);
        setLoading(false);
        setPreviewData(null);
        setFilterStatus('all');
        setOnConflict('skip');
        setDefaultCohortClass('');
        setImportResult(null);
        setDownloadingVoucher(false);
    };

    const handleClose = () => {
        resetState();
        onClose();
    };

    // Download Sample Template
    const handleDownloadTemplate = async () => {
        try {
            await downloadStudentTemplateExcel();
            toast.success('Đã tải xuống file mẫu Excel nhập sinh viên.');
        } catch (err) {
            toast.error(err.message || 'Không thể tải file mẫu.');
        }
    };

    // File Selection & Drag-drop
    const handleFileSelect = async (selectedFile) => {
        if (!selectedFile) return;
        const validExtensions = ['.xlsx'];
        const isMatch = validExtensions.some((ext) => selectedFile.name.toLowerCase().endsWith(ext));
        if (!isMatch) {
            toast.error('Vui lòng chọn file bảng tính định dạng Excel (.xlsx).');
            return;
        }

        setFile(selectedFile);
        setLoading(true);

        try {
            const data = await previewStudentImportExcel(selectedFile);
            setPreviewData(data);
            if (data.cohortClasses && data.cohortClasses.length === 1) {
                setDefaultCohortClass(data.cohortClasses[0]);
            }
            setStep('preview');
        } catch (err) {
            toast.error(err.message || 'Không thể kiểm tra file Excel.');
            setFile(null);
        } finally {
            setLoading(false);
        }
    };

    const handleDrag = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (e.type === 'dragenter' || e.type === 'dragover') {
            setDragActive(true);
        } else if (e.type === 'dragleave') {
            setDragActive(false);
        }
    };

    const handleDrop = (e) => {
        e.preventDefault();
        e.stopPropagation();
        setDragActive(false);
        if (e.dataTransfer.files && e.dataTransfer.files[0]) {
            handleFileSelect(e.dataTransfer.files[0]);
        }
    };

    // Execute Import
    const handleExecuteImport = async () => {
        if (!previewData || !previewData.rows) return;

        // Rows to send: only valid or (conflict if update)
        const validRows = previewData.rows.filter(
            (r) => r.status === 'valid' || (onConflict === 'update' && (r.status === 'conflict_mssv' || r.status === 'conflict_email'))
        );

        if (validRows.length === 0) {
            toast.warning('Không có dòng sinh viên hợp lệ nào để nạp.');
            return;
        }

        setStep('executing');
        setLoading(true);

        try {
            const result = await executeStudentImport({
                rows: validRows,
                onConflict,
                defaultCohortClass: defaultCohortClass.trim(),
            });

            setImportResult(result);
            setStep('result');
            toast.success(result.message || 'Nạp danh sách sinh viên thành công!');
            if (onImportSuccess) onImportSuccess();
        } catch (err) {
            toast.error(err.message || 'Lỗi khi nạp dữ liệu sinh viên.');
            setStep('preview');
        } finally {
            setLoading(false);
        }
    };

    // Download Vouchers
    const handleDownloadVouchers = async () => {
        if (!importResult || !importResult.credentials || importResult.credentials.length === 0) {
            toast.warning('Không có dữ liệu tài khoản để xuất phiếu.');
            return;
        }

        setDownloadingVoucher(true);
        try {
            await downloadStudentVouchersExcel(
                importResult.credentials,
                defaultCohortClass || 'K22'
            );
            toast.success('Đã tải xuống phiếu cấp tài khoản sinh viên.');
        } catch (err) {
            toast.error(err.message || 'Không thể xuất phiếu tài khoản.');
        } finally {
            setDownloadingVoucher(false);
        }
    };

    // Filter preview rows
    const filteredRows = (previewData?.rows || []).filter((r) => {
        if (filterStatus === 'all') return true;
        if (filterStatus === 'valid') return r.status === 'valid';
        if (filterStatus === 'conflict') return r.status === 'conflict_mssv' || r.status === 'conflict_email';
        if (filterStatus === 'invalid') return r.status === 'invalid' || r.status === 'duplicate_in_file';
        return true;
    });

    return (
        <div
            className="admin-modal-backdrop"
            style={{
                position: 'fixed',
                inset: 0,
                backgroundColor: 'rgba(15, 23, 42, 0.65)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                zIndex: 1050,
                padding: '1rem',
                backdropFilter: 'blur(3px)',
            }}
            onClick={(e) => {
                if (e.target === e.currentTarget && step !== 'executing') handleClose();
            }}
        >
            <div
                className="admin-modal-card"
                style={{
                    backgroundColor: '#ffffff',
                    borderRadius: 14,
                    width: '100%',
                    maxWidth: step === 'preview' || step === 'result' ? 920 : 620,
                    maxHeight: '90vh',
                    display: 'flex',
                    flexDirection: 'column',
                    boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
                    border: '1px solid #e2e8f0',
                    overflow: 'hidden',
                    transition: 'all 0.25s ease',
                }}
            >
                {/* Header */}
                <div
                    style={{
                        padding: '16px 20px',
                        borderBottom: '1px solid #f1f5f9',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        backgroundColor: '#fafbfc',
                    }}
                >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div
                            style={{
                                width: 34,
                                height: 34,
                                borderRadius: 8,
                                backgroundColor: '#eff6ff',
                                color: '#2563eb',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                            }}
                        >
                            <FileSpreadsheet size={19} />
                        </div>
                        <div>
                            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: '#0f172a' }}>
                                Nạp danh sách sinh viên từ Excel
                            </h3>
                            <span style={{ fontSize: 12, color: '#64748b' }}>
                                Cấp tài khoản hàng loạt & xuất phiếu bàn giao mật khẩu ban đầu
                            </span>
                        </div>
                    </div>
                    {step !== 'executing' && (
                        <button
                            type="button"
                            onClick={handleClose}
                            style={{
                                background: 'none',
                                border: 'none',
                                color: '#94a3b8',
                                cursor: 'pointer',
                                padding: 6,
                                borderRadius: 6,
                                display: 'flex',
                            }}
                            aria-label="Đóng"
                        >
                            <X size={18} />
                        </button>
                    )}
                </div>

                {/* Body Content */}
                <div style={{ padding: '20px', overflowY: 'auto', flex: 1 }}>
                    {/* STEP 1: UPLOAD */}
                    {step === 'upload' && (
                        <div>
                            {/* Download template banner */}
                            <div
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    padding: '12px 16px',
                                    backgroundColor: '#f0f9ff',
                                    border: '1px solid #bae6fd',
                                    borderRadius: 8,
                                    marginBottom: 18,
                                }}
                            >
                                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                    <FileText size={18} style={{ color: '#0284c7' }} />
                                    <div>
                                        <strong style={{ fontSize: 13, color: '#0369a1', display: 'block' }}>
                                            Chưa có file mẫu chuẩn của nhà trường?
                                        </strong>
                                        <span style={{ fontSize: 11.5, color: '#0284c7' }}>
                                            Tải file mẫu Excel (.xlsx) gồm đầy đủ cột tiêu đề và hướng dẫn định dạng.
                                        </span>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={handleDownloadTemplate}
                                    style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: 6,
                                        padding: '7px 13px',
                                        backgroundColor: '#0284c7',
                                        color: '#ffffff',
                                        border: 'none',
                                        borderRadius: 6,
                                        fontSize: 12.5,
                                        fontWeight: 600,
                                        cursor: 'pointer',
                                        whiteSpace: 'nowrap',
                                    }}
                                >
                                    <Download size={14} />
                                    <span>Tải file mẫu Excel</span>
                                </button>
                            </div>

                            {/* Drop Zone */}
                            <div
                                onDragEnter={handleDrag}
                                onDragLeave={handleDrag}
                                onDragOver={handleDrag}
                                onDrop={handleDrop}
                                onClick={() => fileInputRef.current?.click()}
                                style={{
                                    border: `2px dashed ${dragActive ? '#2563eb' : '#cbd5e1'}`,
                                    borderRadius: 12,
                                    padding: '40px 20px',
                                    textAlign: 'center',
                                    backgroundColor: dragActive ? '#f0f7ff' : '#f8fafc',
                                    cursor: 'pointer',
                                    transition: 'all 0.2s ease',
                                }}
                            >
                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept=".xlsx, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                                    style={{ display: 'none' }}
                                    onChange={(e) => {
                                        if (e.target.files && e.target.files[0]) {
                                            handleFileSelect(e.target.files[0]);
                                        }
                                    }}
                                />
                                <div
                                    style={{
                                        width: 52,
                                        height: 52,
                                        borderRadius: '50%',
                                        backgroundColor: '#e0f2fe',
                                        color: '#0284c7',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        margin: '0 auto 14px auto',
                                    }}
                                >
                                    {loading ? <Loader2 size={24} className="teacher-spin" /> : <Upload size={24} />}
                                </div>
                                <strong style={{ display: 'block', fontSize: 14.5, color: '#1e293b', marginBottom: 4 }}>
                                    {loading ? 'Đang phân tích file Excel...' : 'Kéo thả file Excel vào đây, hoặc bấm để chọn file'}
                                </strong>
                                <span style={{ fontSize: 12.5, color: '#64748b' }}>
                                    Hỗ trợ định dạng Excel (.xlsx) chuẩn Microsoft Office (Tối đa 10MB)
                                </span>
                            </div>

                            {/* Notes */}
                            <div style={{ marginTop: 18, fontSize: 12, color: '#64748b', lineHeight: 1.6 }}>
                                <strong style={{ color: '#334155' }}>Quy tắc tự động của hệ thống:</strong>
                                <ul style={{ margin: '4px 0 0 16px', padding: 0 }}>
                                    <li>MSSV (gồm 10 chữ số, 6 số đầu giống nhau, VD: <code>2251220067</code>) và Họ tên sinh viên là bắt buộc.</li>
                                    <li>Mỗi sinh viên mới sẽ được tạo mật khẩu tạm thời ngẫu nhiên an toàn.</li>
                                    <li>Cờ <code>must_change_password</code> sẽ được bật để sinh viên đổi mật khẩu ở lần đầu đăng nhập.</li>
                                    <li>Nếu cột Email để trống, hệ thống sẽ tự sinh email theo chuẩn: <code>ten_mssv@dau.edu.vn</code> (VD: <code>anh_2251220067@dau.edu.vn</code>).</li>
                                </ul>
                            </div>
                        </div>
                    )}

                    {/* STEP 2: PREVIEW */}
                    {step === 'preview' && previewData && (
                        <div>
                            {file && (
                                <div
                                    style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: 8,
                                        padding: '8px 12px',
                                        backgroundColor: '#f8fafc',
                                        border: '1px solid #e2e8f0',
                                        borderRadius: 8,
                                        marginBottom: 14,
                                        fontSize: 12.5,
                                        color: '#334155',
                                    }}
                                >
                                    <FileSpreadsheet size={16} style={{ color: '#059669', flexShrink: 0 }} />
                                    <span>
                                        Tệp đã chọn: <strong>{file.name}</strong>
                                    </span>
                                    <span style={{ color: '#94a3b8', fontSize: 11.5 }}>
                                        ({(file.size / 1024).toFixed(1)} KB)
                                    </span>
                                </div>
                            )}

                            {/* Summary bar */}
                            <div
                                style={{
                                    display: 'grid',
                                    gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
                                    gap: 10,
                                    marginBottom: 16,
                                }}
                            >
                                <div
                                    style={{
                                        padding: '10px 14px',
                                        backgroundColor: '#f8fafc',
                                        borderRadius: 8,
                                        border: '1px solid #e2e8f0',
                                    }}
                                >
                                    <span style={{ fontSize: 11.5, color: '#64748b', display: 'block' }}>Tổng số dòng</span>
                                    <strong style={{ fontSize: 18, color: '#0f172a' }}>{previewData.summary.total}</strong>
                                </div>
                                <div
                                    style={{
                                        padding: '10px 14px',
                                        backgroundColor: '#f0fdf4',
                                        borderRadius: 8,
                                        border: '1px solid #bbf7d0',
                                    }}
                                >
                                    <span style={{ fontSize: 11.5, color: '#166534', display: 'block' }}>Hợp lệ (Tạo mới)</span>
                                    <strong style={{ fontSize: 18, color: '#15803d' }}>{previewData.summary.valid}</strong>
                                </div>
                                <div
                                    style={{
                                        padding: '10px 14px',
                                        backgroundColor: '#fffbeb',
                                        borderRadius: 8,
                                        border: '1px solid #fde68a',
                                    }}
                                >
                                    <span style={{ fontSize: 11.5, color: '#92400e', display: 'block' }}>Trùng lặp (Đã có)</span>
                                    <strong style={{ fontSize: 18, color: '#b45309' }}>{previewData.summary.conflict}</strong>
                                </div>
                                <div
                                    style={{
                                        padding: '10px 14px',
                                        backgroundColor: '#fef2f2',
                                        borderRadius: 8,
                                        border: '1px solid #fecaca',
                                    }}
                                >
                                    <span style={{ fontSize: 11.5, color: '#991b1b', display: 'block' }}>Lỗi (Không nạp)</span>
                                    <strong style={{ fontSize: 18, color: '#b91c1c' }}>{previewData.summary.invalid}</strong>
                                </div>
                            </div>

                            {/* Conflict & Class controls */}
                            <div
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    padding: '12px 16px',
                                    backgroundColor: '#f8fafc',
                                    borderRadius: 8,
                                    border: '1px solid #e2e8f0',
                                    marginBottom: 14,
                                    flexWrap: 'wrap',
                                    gap: 12,
                                }}
                            >
                                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                    <span style={{ fontSize: 13, fontWeight: 600, color: '#334155' }}>
                                        Khi gặp sinh viên đã có tài khoản:
                                    </span>
                                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, cursor: 'pointer' }}>
                                        <input
                                            type="radio"
                                            name="onConflict"
                                            value="skip"
                                            checked={onConflict === 'skip'}
                                            onChange={() => setOnConflict('skip')}
                                        />
                                        <span>Bỏ qua (Giữ nguyên)</span>
                                    </label>
                                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, cursor: 'pointer' }}>
                                        <input
                                            type="radio"
                                            name="onConflict"
                                            value="update"
                                            checked={onConflict === 'update'}
                                            onChange={() => setOnConflict('update')}
                                        />
                                        <span>Cập nhật Họ tên & Lớp sinh hoạt</span>
                                    </label>
                                </div>

                                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                    <label htmlFor="defaultCohort" style={{ fontSize: 12.5, color: '#475569', fontWeight: 500 }}>
                                        Lớp mặc định:
                                    </label>
                                    <input
                                        id="defaultCohort"
                                        type="text"
                                        placeholder="VD: 22CT1"
                                        value={defaultCohortClass}
                                        onChange={(e) => setDefaultCohortClass(e.target.value.toUpperCase())}
                                        style={{
                                            padding: '4px 8px',
                                            fontSize: 12,
                                            border: '1px solid #cbd5e1',
                                            borderRadius: 6,
                                            width: 100,
                                            textTransform: 'uppercase',
                                        }}
                                    />
                                </div>
                            </div>

                            {/* Filter tabs */}
                            <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
                                {[
                                    { key: 'all', label: `Tất cả (${previewData.summary.total})` },
                                    { key: 'valid', label: `Hợp lệ (${previewData.summary.valid})` },
                                    { key: 'conflict', label: `Trùng lặp (${previewData.summary.conflict})` },
                                    { key: 'invalid', label: `Lỗi (${previewData.summary.invalid})` },
                                ].map((tab) => (
                                    <button
                                        key={tab.key}
                                        type="button"
                                        onClick={() => setFilterStatus(tab.key)}
                                        style={{
                                            padding: '4px 10px',
                                            fontSize: 12,
                                            fontWeight: 600,
                                            borderRadius: 6,
                                            border: filterStatus === tab.key ? '1px solid #2563eb' : '1px solid #e2e8f0',
                                            backgroundColor: filterStatus === tab.key ? '#eff6ff' : '#ffffff',
                                            color: filterStatus === tab.key ? '#1d4ed8' : '#64748b',
                                            cursor: 'pointer',
                                        }}
                                    >
                                        {tab.label}
                                    </button>
                                ))}
                            </div>

                            {/* Table */}
                            <div style={{ maxHeight: 320, overflowY: 'auto', overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: 8 }}>
                                <table style={{ width: '100%', minWidth: 680, borderCollapse: 'collapse', fontSize: 12.5 }}>
                                    <thead>
                                        <tr style={{ backgroundColor: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                                            <th style={{ padding: '8px 10px', textAlign: 'center', width: 50, color: '#475569' }}>Dòng</th>
                                            <th style={{ padding: '8px 10px', textAlign: 'left', width: 120, color: '#475569' }}>MSSV</th>
                                            <th style={{ padding: '8px 10px', textAlign: 'left', color: '#475569' }}>Họ và tên</th>
                                            <th style={{ padding: '8px 10px', textAlign: 'left', width: 110, color: '#475569' }}>Lớp sinh hoạt</th>
                                            <th style={{ padding: '8px 10px', textAlign: 'left', width: 200, color: '#475569' }}>Email</th>
                                            <th style={{ padding: '8px 10px', textAlign: 'left', width: 170, color: '#475569' }}>Trạng thái</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {filteredRows.map((r) => {
                                            let badgeBg = '#f0fdf4';
                                            let badgeColor = '#15803d';
                                            let badgeBorder = '#bbf7d0';
                                            let statusLabel = 'Hợp lệ';

                                            if (r.status === 'conflict_mssv' || r.status === 'conflict_email') {
                                                badgeBg = '#fffbeb';
                                                badgeColor = '#b45309';
                                                badgeBorder = '#fde68a';
                                                statusLabel = onConflict === 'update' ? 'Cập nhật' : 'Đã có (Bỏ qua)';
                                            } else if (r.status === 'invalid' || r.status === 'duplicate_in_file') {
                                                badgeBg = '#fef2f2';
                                                badgeColor = '#b91c1c';
                                                badgeBorder = '#fecaca';
                                                statusLabel = r.message;
                                            }

                                            return (
                                                <tr key={r.rowIndex} style={{ borderBottom: '1px solid #f1f5f9' }}>
                                                    <td style={{ padding: '7px 10px', textAlign: 'center', color: '#94a3b8' }}>
                                                        {r.rowIndex}
                                                    </td>
                                                    <td style={{ padding: '7px 10px', fontWeight: 600, color: '#0f172a' }}>
                                                        {r.student_code || '—'}
                                                    </td>
                                                    <td style={{ padding: '7px 10px', color: '#1e293b' }}>
                                                        {r.name || '—'}
                                                    </td>
                                                    <td style={{ padding: '7px 10px', color: '#475569' }}>
                                                        {r.cohort_class || defaultCohortClass || <span style={{ color: '#cbd5e1' }}>Chưa có</span>}
                                                    </td>
                                                    <td style={{ padding: '7px 10px', color: '#64748b' }}>
                                                        {r.email || <span style={{ color: '#94a3b8', fontStyle: 'italic' }}>Tự động sinh</span>}
                                                    </td>
                                                    <td style={{ padding: '7px 10px' }}>
                                                        <span
                                                            style={{
                                                                display: 'inline-block',
                                                                padding: '2px 8px',
                                                                borderRadius: 4,
                                                                fontSize: 11.5,
                                                                fontWeight: 600,
                                                                backgroundColor: badgeBg,
                                                                color: badgeColor,
                                                                border: `1px solid ${badgeBorder}`,
                                                            }}
                                                        >
                                                            {statusLabel}
                                                        </span>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                        {filteredRows.length === 0 && (
                                            <tr>
                                                <td colSpan={6} style={{ padding: '24px', textAlign: 'center', color: '#94a3b8' }}>
                                                    Không có sinh viên nào trong bộ lọc này.
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {/* STEP 3: EXECUTING */}
                    {step === 'executing' && (
                        <div style={{ textAlign: 'center', padding: '50px 20px' }}>
                            <Loader2 size={40} className="teacher-spin" style={{ color: '#2563eb', margin: '0 auto 16px auto' }} />
                            <h4 style={{ margin: '0 0 8px 0', fontSize: 16, color: '#0f172a' }}>
                                Đang nạp danh sách sinh viên vào hệ thống...
                            </h4>
                            <p style={{ margin: 0, fontSize: 13, color: '#64748b' }}>
                                Hệ thống đang tạo tài khoản, sinh mật khẩu tạm thời và gán lớp sinh hoạt. Vui lòng không đóng trình duyệt.
                            </p>
                        </div>
                    )}

                    {/* STEP 4: RESULT */}
                    {step === 'result' && importResult && (
                        <div>
                            {/* Success Banner */}
                            <div
                                style={{
                                    textAlign: 'center',
                                    padding: '24px 16px',
                                    backgroundColor: '#f0fdf4',
                                    border: '1px solid #bbf7d0',
                                    borderRadius: 12,
                                    marginBottom: 20,
                                }}
                            >
                                <CheckCircle2 size={44} style={{ color: '#16a34a', margin: '0 auto 10px auto' }} />
                                <h4 style={{ margin: '0 0 6px 0', fontSize: 17, color: '#15803d', fontWeight: 700 }}>
                                    Nạp danh sách sinh viên hoàn tất!
                                </h4>
                                <p style={{ margin: 0, fontSize: 13, color: '#166534' }}>
                                    {importResult.message}
                                </p>
                            </div>

                            {/* Download Voucher Hero CTA */}
                            <div
                                style={{
                                    padding: '18px 20px',
                                    backgroundColor: '#f8fafc',
                                    border: '1px solid #cbd5e1',
                                    borderRadius: 10,
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    marginBottom: 16,
                                }}
                            >
                                <div>
                                    <strong style={{ fontSize: 14, color: '#0f172a', display: 'block', marginBottom: 2 }}>
                                        Xuất phiếu bàn giao tài khoản & mật khẩu sinh viên
                                    </strong>
                                    <span style={{ fontSize: 12, color: '#64748b' }}>
                                        File Excel gồm danh sách sinh viên kèm mật khẩu ban đầu để bàn giao cho lớp/cố vấn học tập.
                                    </span>
                                </div>
                                <button
                                    type="button"
                                    onClick={handleDownloadVouchers}
                                    disabled={downloadingVoucher}
                                    style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: 8,
                                        padding: '10px 18px',
                                        backgroundColor: '#16a34a',
                                        color: '#ffffff',
                                        border: 'none',
                                        borderRadius: 8,
                                        fontSize: 13.5,
                                        fontWeight: 600,
                                        cursor: downloadingVoucher ? 'not-allowed' : 'pointer',
                                        boxShadow: '0 2px 4px rgba(22, 163, 74, 0.25)',
                                    }}
                                >
                                    {downloadingVoucher ? <Loader2 size={16} className="teacher-spin" /> : <Download size={16} />}
                                    <span>Tải phiếu tài khoản (.xlsx)</span>
                                </button>
                            </div>

                            {/* Summary table of created accounts */}
                            <div style={{ maxHeight: 220, overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: 8 }}>
                                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                                    <thead>
                                        <tr style={{ backgroundColor: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                                            <th style={{ padding: '6px 10px', textAlign: 'center', width: 40, color: '#475569' }}>#</th>
                                            <th style={{ padding: '6px 10px', textAlign: 'left', width: 110, color: '#475569' }}>MSSV</th>
                                            <th style={{ padding: '6px 10px', textAlign: 'left', color: '#475569' }}>Họ và tên</th>
                                            <th style={{ padding: '6px 10px', textAlign: 'left', width: 100, color: '#475569' }}>Lớp</th>
                                            <th style={{ padding: '6px 10px', textAlign: 'left', width: 150, color: '#475569' }}>Mật khẩu tạm</th>
                                            <th style={{ padding: '6px 10px', textAlign: 'center', width: 90, color: '#475569' }}>Trạng thái</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {(importResult.credentials || []).map((c, idx) => (
                                            <tr key={idx} style={{ borderBottom: '1px solid #f1f5f9' }}>
                                                <td style={{ padding: '6px 10px', textAlign: 'center', color: '#94a3b8' }}>{idx + 1}</td>
                                                <td style={{ padding: '6px 10px', fontWeight: 600, color: '#0f172a' }}>{c.student_code}</td>
                                                <td style={{ padding: '6px 10px', color: '#1e293b' }}>{c.name}</td>
                                                <td style={{ padding: '6px 10px', color: '#475569' }}>{c.cohort_class}</td>
                                                <td style={{ padding: '6px 10px', fontFamily: 'monospace', fontWeight: 600, color: '#2563eb' }}>
                                                    {c.temporary_password}
                                                </td>
                                                <td style={{ padding: '6px 10px', textAlign: 'center' }}>
                                                    <span
                                                        style={{
                                                            fontSize: 11,
                                                            padding: '2px 6px',
                                                            borderRadius: 4,
                                                            backgroundColor: c.status === 'created' ? '#f0fdf4' : '#f8fafc',
                                                            color: c.status === 'created' ? '#15803d' : '#64748b',
                                                            border: `1px solid ${c.status === 'created' ? '#bbf7d0' : '#e2e8f0'}`,
                                                            fontWeight: 600,
                                                        }}
                                                    >
                                                        {c.status === 'created' ? 'Cấp mới' : (c.status === 'updated' ? 'Cập nhật' : 'Bỏ qua')}
                                                    </span>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}
                </div>

                {/* Footer Controls */}
                <div
                    style={{
                        padding: '14px 20px',
                        borderTop: '1px solid #f1f5f9',
                        backgroundColor: '#fafbfc',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                    }}
                >
                    {step === 'upload' && (
                        <div style={{ display: 'flex', justifyContent: 'flex-end', width: '100%' }}>
                            <button
                                type="button"
                                onClick={handleClose}
                                style={{
                                    padding: '8px 16px',
                                    backgroundColor: '#ffffff',
                                    color: '#475569',
                                    border: '1px solid #cbd5e1',
                                    borderRadius: 8,
                                    fontSize: 13,
                                    fontWeight: 600,
                                    cursor: 'pointer',
                                }}
                            >
                                Hủy bỏ
                            </button>
                        </div>
                    )}

                    {step === 'preview' && (
                        <>
                            <button
                                type="button"
                                onClick={() => {
                                    setFile(null);
                                    setPreviewData(null);
                                    setStep('upload');
                                }}
                                style={{
                                    padding: '8px 14px',
                                    backgroundColor: '#ffffff',
                                    color: '#475569',
                                    border: '1px solid #cbd5e1',
                                    borderRadius: 8,
                                    fontSize: 13,
                                    fontWeight: 600,
                                    cursor: 'pointer',
                                }}
                            >
                                Chọn file khác
                            </button>
                            <div style={{ display: 'flex', gap: 10 }}>
                                <button
                                    type="button"
                                    onClick={handleClose}
                                    style={{
                                        padding: '8px 14px',
                                        backgroundColor: '#ffffff',
                                        color: '#475569',
                                        border: '1px solid #cbd5e1',
                                        borderRadius: 8,
                                        fontSize: 13,
                                        fontWeight: 600,
                                        cursor: 'pointer',
                                    }}
                                >
                                    Đóng
                                </button>
                                <button
                                    type="button"
                                    onClick={handleExecuteImport}
                                    disabled={((previewData.summary.valid || 0) + (onConflict === 'update' ? (previewData.summary.conflict || 0) : 0)) === 0}
                                    style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: 6,
                                        padding: '8px 18px',
                                        backgroundColor: '#2563eb',
                                        color: '#ffffff',
                                        border: 'none',
                                        borderRadius: 8,
                                        fontSize: 13,
                                        fontWeight: 600,
                                        cursor: (previewData.summary.valid === 0 && onConflict !== 'update') ? 'not-allowed' : 'pointer',
                                        opacity: (previewData.summary.valid === 0 && onConflict !== 'update') ? 0.6 : 1,
                                    }}
                                >
                                    <Users size={15} />
                                    <span>
                                        Xác nhận nạp ({onConflict === 'update' ? previewData.summary.valid + previewData.summary.conflict : previewData.summary.valid} sinh viên)
                                    </span>
                                </button>
                            </div>
                        </>
                    )}

                    {step === 'result' && (
                        <div style={{ display: 'flex', justifyContent: 'flex-end', width: '100%' }}>
                            <button
                                type="button"
                                onClick={handleClose}
                                style={{
                                    padding: '8px 20px',
                                    backgroundColor: '#2563eb',
                                    color: '#ffffff',
                                    border: 'none',
                                    borderRadius: 8,
                                    fontSize: 13,
                                    fontWeight: 600,
                                    cursor: 'pointer',
                                }}
                            >
                                Hoàn tất & Đóng
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
