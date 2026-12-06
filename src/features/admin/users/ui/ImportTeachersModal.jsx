import { useRef, useState } from 'react';
import { toast } from 'react-toastify';
import {
    CheckCircle2,
    Download,
    FileSpreadsheet,
    FileText,
    GraduationCap,
    Loader2,
    Upload,
    X,
} from 'lucide-react';
import {
    downloadTeacherTemplateExcel,
    previewTeacherImportExcel,
    executeTeacherImport,
    downloadTeacherVouchersExcel,
} from '../api/usersApi';

export default function ImportTeachersModal({ isOpen, onClose, onImportSuccess }) {
    const [step, setStep] = useState('upload'); // 'upload' | 'preview' | 'executing' | 'result'
    const [file, setFile] = useState(null);
    const [dragActive, setDragActive] = useState(false);
    const [loading, setLoading] = useState(false);
    const [previewData, setPreviewData] = useState(null);
    const [filterStatus, setFilterStatus] = useState('all'); // 'all' | 'valid' | 'conflict' | 'invalid'
    const [onConflict, setOnConflict] = useState('skip'); // 'skip' | 'update'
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
        setImportResult(null);
        setDownloadingVoucher(false);
    };

    const handleClose = () => {
        resetState();
        onClose();
    };

    const handleDownloadTemplate = async () => {
        try {
            await downloadTeacherTemplateExcel();
            toast.success('Đã tải xuống file mẫu Excel nhập giảng viên.');
        } catch (err) {
            toast.error(err.message || 'Không thể tải file mẫu.');
        }
    };

    const handleFileSelect = async (selectedFile) => {
        if (!selectedFile) return;
        const isXlsx = selectedFile.name.toLowerCase().endsWith('.xlsx');
        if (!isXlsx) {
            toast.error('Vui lòng chọn file bảng tính định dạng Excel (.xlsx).');
            return;
        }

        setFile(selectedFile);
        setLoading(true);
        try {
            const data = await previewTeacherImportExcel(selectedFile);
            setPreviewData(data);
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

    const handleExecuteImport = async () => {
        if (!previewData || !previewData.rows) return;

        const targetRows = previewData.rows.filter(
            (r) => r.status === 'valid' || (onConflict === 'update' && r.status === 'conflict_email')
        );

        if (targetRows.length === 0) {
            toast.warning('Không có dòng giảng viên hợp lệ nào để nạp.');
            return;
        }

        setStep('executing');
        setLoading(true);
        try {
            const result = await executeTeacherImport({
                rows: targetRows,
                onConflict,
                defaultDepartment: '',
            });
            setImportResult(result);
            setStep('result');
            toast.success(result.message || 'Nạp danh sách giảng viên thành công!');
            if (onImportSuccess) onImportSuccess();
        } catch (err) {
            toast.error(err.message || 'Lỗi khi nạp dữ liệu giảng viên.');
            setStep('preview');
        } finally {
            setLoading(false);
        }
    };

    const handleDownloadVouchers = async () => {
        if (!importResult?.credentials?.length) {
            toast.warning('Không có dữ liệu tài khoản để xuất phiếu.');
            return;
        }
        setDownloadingVoucher(true);
        try {
            await downloadTeacherVouchersExcel(importResult.credentials, '');
            toast.success('Đã tải xuống phiếu cấp tài khoản giảng viên.');
        } catch (err) {
            toast.error(err.message || 'Không thể xuất phiếu tài khoản.');
        } finally {
            setDownloadingVoucher(false);
        }
    };

    const filteredRows = (previewData?.rows || []).filter((r) => {
        if (filterStatus === 'all') return true;
        if (filterStatus === 'valid') return r.status === 'valid';
        if (filterStatus === 'conflict') return r.status === 'conflict_email';
        if (filterStatus === 'invalid') return ['invalid', 'duplicate_in_file', 'conflict_role'].includes(r.status);
        return true;
    });

    const actionableCount = previewData
        ? previewData.summary.valid + (onConflict === 'update' ? previewData.summary.conflict : 0)
        : 0;

    return (
        <div
            className="admin-modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-labelledby="import-teachers-modal-title"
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
                    boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.12), 0 10px 10px -5px rgba(0, 0, 0, 0.05)',
                    border: '1px solid #e2e8f0',
                    overflow: 'hidden',
                    transition: 'max-width 0.22s ease',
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
                        gap: 12,
                        backgroundColor: '#fafbfc',
                    }}
                >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div
                            style={{
                                width: 36,
                                height: 36,
                                borderRadius: 9,
                                backgroundColor: '#eef2ff',
                                color: '#4f46e5',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                flexShrink: 0,
                            }}
                        >
                            <GraduationCap size={19} />
                        </div>
                        <div>
                            <h3 id="import-teachers-modal-title" style={{ margin: 0, fontSize: 16, fontWeight: 700, color: '#0f172a' }}>
                                Nạp danh sách Giảng viên từ Excel
                            </h3>
                            <span style={{ fontSize: 12, color: '#64748b' }}>
                                Cấp tài khoản giảng viên hàng loạt &amp; xuất phiếu bàn giao mật khẩu ban đầu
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

                {/* Body */}
                <div style={{ padding: '20px', overflowY: 'auto', flex: 1 }}>
                    {step === 'upload' && (
                        <div>
                            {/* Template Download Banner */}
                            <div
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    flexWrap: 'wrap',
                                    gap: 12,
                                    padding: '12px 16px',
                                    backgroundColor: '#eef2ff',
                                    border: '1px solid #c7d2fe',
                                    borderRadius: 10,
                                    marginBottom: 18,
                                }}
                            >
                                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: '1 1 240px' }}>
                                    <FileText size={18} style={{ color: '#4f46e5', flexShrink: 0 }} />
                                    <div>
                                        <strong style={{ fontSize: 13, color: '#312e81', display: 'block' }}>
                                            Chưa có file mẫu chuẩn cấp tài khoản Giảng viên?
                                        </strong>
                                        <span style={{ fontSize: 11.5, color: '#4338ca' }}>
                                            Tải file Excel mẫu (.xlsx) gồm đầy đủ cột Họ tên, Email công vụ, Khoa/Bộ môn và SĐT.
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
                                        padding: '8px 14px',
                                        backgroundColor: '#4f46e5',
                                        color: '#ffffff',
                                        border: 'none',
                                        borderRadius: 8,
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
                                    border: `2px dashed ${dragActive ? '#4f46e5' : '#cbd5e1'}`,
                                    borderRadius: 12,
                                    padding: '38px 20px',
                                    textAlign: 'center',
                                    backgroundColor: dragActive ? '#eef2ff' : '#f8fafc',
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
                                        backgroundColor: '#e0e7ff',
                                        color: '#4f46e5',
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

                            {/* Rules */}
                            <div style={{ marginTop: 18, fontSize: 12, color: '#64748b', lineHeight: 1.6 }}>
                                <strong style={{ color: '#334155' }}>Quy chuẩn cấp phát tài khoản Giảng viên:</strong>
                                <ul style={{ margin: '5px 0 0 16px', padding: 0 }}>
                                    <li><strong>Họ và tên</strong> và <strong>Email công vụ</strong> (duy nhất) là hai cột bắt buộc.</li>
                                    <li>Hệ thống tự tạo mật khẩu tạm thời dạng <code>GV@xxxxxx</code> và kích hoạt cờ yêu cầu đổi mật khẩu lần đầu.</li>
                                    <li>Các tài khoản email đang thuộc vai trò <code>Admin</code> hoặc <code>Sinh viên</code> được bảo vệ, không bị ghi đè.</li>
                                    <li>Sau khi nạp xong, Quản trị viên tải ngay <strong>Phiếu bàn giao tài khoản (.xlsx)</strong> để gửi cho Khoa/Bộ môn.</li>
                                </ul>
                            </div>
                        </div>
                    )}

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

                            {/* Summary */}
                            <div
                                style={{
                                    display: 'grid',
                                    gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
                                    gap: 10,
                                    marginBottom: 16,
                                }}
                            >
                                <div style={{ padding: '10px 14px', backgroundColor: '#f8fafc', borderRadius: 8, border: '1px solid #e2e8f0' }}>
                                    <span style={{ fontSize: 11.5, color: '#64748b', display: 'block' }}>Tổng số dòng</span>
                                    <strong style={{ fontSize: 18, color: '#0f172a' }}>{previewData.summary.total}</strong>
                                </div>
                                <div style={{ padding: '10px 14px', backgroundColor: '#f0fdf4', borderRadius: 8, border: '1px solid #bbf7d0' }}>
                                    <span style={{ fontSize: 11.5, color: '#166534', display: 'block' }}>Hợp lệ (Tạo mới)</span>
                                    <strong style={{ fontSize: 18, color: '#15803d' }}>{previewData.summary.valid}</strong>
                                </div>
                                <div style={{ padding: '10px 14px', backgroundColor: '#fffbeb', borderRadius: 8, border: '1px solid #fde68a' }}>
                                    <span style={{ fontSize: 11.5, color: '#92400e', display: 'block' }}>Trùng Email GV</span>
                                    <strong style={{ fontSize: 18, color: '#b45309' }}>{previewData.summary.conflict}</strong>
                                </div>
                                <div style={{ padding: '10px 14px', backgroundColor: '#fef2f2', borderRadius: 8, border: '1px solid #fecaca' }}>
                                    <span style={{ fontSize: 11.5, color: '#991b1b', display: 'block' }}>Lỗi / Không hợp lệ</span>
                                    <strong style={{ fontSize: 18, color: '#b91c1c' }}>{previewData.summary.invalid}</strong>
                                </div>
                            </div>

                            {/* Conflict controls — chỉ hiển thị khi file có Email trùng lặp */}
                            {previewData.summary.conflict > 0 && (
                                <div
                                    style={{
                                        display: 'flex',
                                        flexDirection: 'column',
                                        gap: 6,
                                        padding: '10px 14px',
                                        backgroundColor: onConflict === 'update' ? '#eff6ff' : '#fffbeb',
                                        borderRadius: 8,
                                        border: `1px solid ${onConflict === 'update' ? '#bfdbfe' : '#fde68a'}`,
                                        marginBottom: 14,
                                    }}
                                >
                                    <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                                        <span style={{ fontSize: 12.5, fontWeight: 700, color: '#334155' }}>
                                            Phát hiện {previewData.summary.conflict} Email giảng viên đã tồn tại:
                                        </span>
                                        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, cursor: 'pointer', color: '#1e293b' }}>
                                            <input
                                                type="radio"
                                                name="teacherOnConflict"
                                                value="skip"
                                                checked={onConflict === 'skip'}
                                                onChange={() => setOnConflict('skip')}
                                            />
                                            <span>Bỏ qua (Giữ nguyên)</span>
                                        </label>
                                        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, cursor: 'pointer', color: '#1e293b' }}>
                                            <input
                                                type="radio"
                                                name="teacherOnConflict"
                                                value="update"
                                                checked={onConflict === 'update'}
                                                onChange={() => setOnConflict('update')}
                                            />
                                            <span>Cập nhật Họ tên &amp; Khoa/Bộ môn theo file Excel</span>
                                        </label>
                                    </div>
                                    <small style={{ fontSize: 11.5, color: onConflict === 'update' ? '#1d4ed8' : '#92400e' }}>
                                        {onConflict === 'update'
                                            ? `Khi bấm "Tiến hành nạp", hệ thống sẽ ghi đè Họ tên và Khoa/Bộ môn từ file Excel cho ${previewData.summary.conflict} giảng viên trùng Email (không đổi mật khẩu cũ).`
                                            : `${previewData.summary.conflict} giảng viên trùng Email sẽ được bỏ qua, chỉ tạo tài khoản cho ${previewData.summary.valid} giảng viên mới.`}
                                    </small>
                                </div>
                            )}

                            {/* Filter tabs */}
                            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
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
                                            border: filterStatus === tab.key ? '1px solid #4f46e5' : '1px solid #e2e8f0',
                                            backgroundColor: filterStatus === tab.key ? '#eef2ff' : '#ffffff',
                                            color: filterStatus === tab.key ? '#3730a3' : '#64748b',
                                            cursor: 'pointer',
                                        }}
                                    >
                                        {tab.label}
                                    </button>
                                ))}
                            </div>

                            {/* Preview Table */}
                            <div style={{ maxHeight: 320, overflow: 'auto', border: '1px solid #e2e8f0', borderRadius: 8 }}>
                                <table style={{ width: '100%', minWidth: 660, borderCollapse: 'collapse', fontSize: 12.5 }}>
                                    <thead>
                                        <tr style={{ backgroundColor: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                                            <th style={{ padding: '8px 10px', textAlign: 'center', width: 52, color: '#475569' }}>Dòng</th>
                                            <th style={{ padding: '8px 10px', textAlign: 'left', color: '#475569' }}>Họ và tên</th>
                                            <th style={{ padding: '8px 10px', textAlign: 'left', color: '#475569' }}>Email công vụ</th>
                                            <th style={{ padding: '8px 10px', textAlign: 'left', color: '#475569' }}>Khoa / Bộ môn</th>
                                            <th style={{ padding: '8px 10px', textAlign: 'left', width: 190, color: '#475569' }}>Trạng thái</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {filteredRows.map((r) => {
                                            let badgeBg = '#f0fdf4';
                                            let badgeColor = '#15803d';
                                            let badgeBorder = '#bbf7d0';
                                            let statusLabel = 'Hợp lệ';

                                            if (r.status === 'conflict_email') {
                                                if (onConflict === 'update') {
                                                    badgeBg = '#eff6ff';
                                                    badgeColor = '#1d4ed8';
                                                    badgeBorder = '#bfdbfe';
                                                    statusLabel = 'Sẽ cập nhật từ Excel';
                                                } else {
                                                    badgeBg = '#fffbeb';
                                                    badgeColor = '#b45309';
                                                    badgeBorder = '#fde68a';
                                                    statusLabel = 'Đã có (Bỏ qua)';
                                                }
                                            } else if (['invalid', 'duplicate_in_file', 'conflict_role'].includes(r.status)) {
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
                                                        {r.name || '—'}
                                                    </td>
                                                    <td style={{ padding: '7px 10px', color: '#475569' }}>
                                                        {r.email || '—'}
                                                    </td>
                                                    <td style={{ padding: '7px 10px', color: '#475569' }}>
                                                        {r.department || <span style={{ color: '#cbd5e1' }}>Chưa gán</span>}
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
                                                <td colSpan={5} style={{ padding: '24px', textAlign: 'center', color: '#94a3b8' }}>
                                                    Không có giảng viên nào trong bộ lọc này.
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {step === 'executing' && (
                        <div style={{ textAlign: 'center', padding: '50px 20px' }}>
                            <Loader2 size={40} className="teacher-spin" style={{ color: '#4f46e5', margin: '0 auto 16px auto' }} />
                            <h4 style={{ margin: '0 0 8px 0', fontSize: 16, color: '#0f172a' }}>
                                Đang nạp danh sách Giảng viên vào hệ thống...
                            </h4>
                            <p style={{ margin: 0, fontSize: 13, color: '#64748b' }}>
                                Hệ thống đang khởi tạo tài khoản, gán hồ sơ Khoa/Bộ môn và sinh mật khẩu tạm thời an toàn.
                            </p>
                        </div>
                    )}

                    {step === 'result' && importResult && (
                        <div>
                            <div
                                style={{
                                    textAlign: 'center',
                                    padding: '24px 16px',
                                    backgroundColor: '#f0fdf4',
                                    border: '1px solid #bbf7d0',
                                    borderRadius: 12,
                                    marginBottom: 18,
                                }}
                            >
                                <CheckCircle2 size={44} style={{ color: '#16a34a', margin: '0 auto 10px auto' }} />
                                <h4 style={{ margin: '0 0 6px 0', fontSize: 17, color: '#15803d', fontWeight: 700 }}>
                                    Nạp danh sách Giảng viên hoàn tất!
                                </h4>
                                <p style={{ margin: 0, fontSize: 13, color: '#166534' }}>
                                    {importResult.message}
                                </p>
                            </div>

                            <div
                                style={{
                                    padding: '16px 18px',
                                    backgroundColor: '#f8fafc',
                                    border: '1px solid #cbd5e1',
                                    borderRadius: 10,
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    flexWrap: 'wrap',
                                    gap: 12,
                                    marginBottom: 16,
                                }}
                            >
                                <div style={{ flex: '1 1 260px' }}>
                                    <strong style={{ fontSize: 14, color: '#0f172a', display: 'block', marginBottom: 2 }}>
                                        Xuất phiếu bàn giao tài khoản &amp; mật khẩu Giảng viên
                                    </strong>
                                    <span style={{ fontSize: 12, color: '#64748b' }}>
                                        Tệp Excel chứa Email công vụ và mật khẩu tạm thời để bàn giao cho Khoa / Bộ môn.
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

                            <div style={{ maxHeight: 240, overflow: 'auto', border: '1px solid #e2e8f0', borderRadius: 8 }}>
                                <table style={{ width: '100%', minWidth: 620, borderCollapse: 'collapse', fontSize: 12 }}>
                                    <thead>
                                        <tr style={{ backgroundColor: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                                            <th style={{ padding: '7px 10px', textAlign: 'center', width: 40, color: '#475569' }}>#</th>
                                            <th style={{ padding: '7px 10px', textAlign: 'left', color: '#475569' }}>Họ và tên</th>
                                            <th style={{ padding: '7px 10px', textAlign: 'left', color: '#475569' }}>Email công vụ</th>
                                            <th style={{ padding: '7px 10px', textAlign: 'left', color: '#475569' }}>Khoa / Bộ môn</th>
                                            <th style={{ padding: '7px 10px', textAlign: 'left', width: 150, color: '#475569' }}>Mật khẩu tạm</th>
                                            <th style={{ padding: '7px 10px', textAlign: 'center', width: 95, color: '#475569' }}>Trạng thái</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {(importResult.credentials || []).map((c, idx) => (
                                            <tr key={idx} style={{ borderBottom: '1px solid #f1f5f9' }}>
                                                <td style={{ padding: '6px 10px', textAlign: 'center', color: '#94a3b8' }}>{idx + 1}</td>
                                                <td style={{ padding: '6px 10px', fontWeight: 600, color: '#0f172a' }}>{c.name}</td>
                                                <td style={{ padding: '6px 10px', color: '#475569' }}>{c.email}</td>
                                                <td style={{ padding: '6px 10px', color: '#475569' }}>{c.department}</td>
                                                <td style={{ padding: '6px 10px', fontFamily: 'monospace', fontWeight: 600, color: '#4f46e5' }}>
                                                    {c.temporary_password}
                                                </td>
                                                <td style={{ padding: '6px 10px', textAlign: 'center' }}>
                                                    <span
                                                        style={{
                                                            fontSize: 11,
                                                            padding: '2px 7px',
                                                            borderRadius: 4,
                                                            backgroundColor: c.status === 'created' ? '#f0fdf4' : c.status === 'updated' ? '#eff6ff' : '#f8fafc',
                                                            color: c.status === 'created' ? '#15803d' : c.status === 'updated' ? '#1d4ed8' : '#64748b',
                                                            border: `1px solid ${c.status === 'created' ? '#bbf7d0' : c.status === 'updated' ? '#bfdbfe' : '#e2e8f0'}`,
                                                            fontWeight: 600,
                                                        }}
                                                    >
                                                        {c.status === 'created' ? 'Cấp mới' : c.status === 'updated' ? 'Cập nhật' : 'Bỏ qua'}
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

                {/* Footer */}
                {step !== 'executing' && (
                    <div
                        style={{
                            padding: '14px 20px',
                            borderTop: '1px solid #f1f5f9',
                            backgroundColor: '#fafbfc',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            flexWrap: 'wrap',
                            gap: 10,
                        }}
                    >
                        {step === 'preview' ? (
                            <>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setStep('upload');
                                        setPreviewData(null);
                                        setFile(null);
                                    }}
                                    style={{
                                        padding: '8px 14px',
                                        borderRadius: 8,
                                        border: '1px solid #cbd5e1',
                                        backgroundColor: '#ffffff',
                                        color: '#475569',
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
                                            padding: '8px 16px',
                                            borderRadius: 8,
                                            border: '1px solid #cbd5e1',
                                            backgroundColor: '#ffffff',
                                            color: '#475569',
                                            fontSize: 13,
                                            fontWeight: 600,
                                            cursor: 'pointer',
                                        }}
                                    >
                                        Hủy
                                    </button>
                                    <button
                                        type="button"
                                        disabled={actionableCount === 0 || loading}
                                        onClick={handleExecuteImport}
                                        style={{
                                            padding: '8px 18px',
                                            borderRadius: 8,
                                            border: 'none',
                                            backgroundColor: actionableCount === 0 ? '#cbd5e1' : '#4f46e5',
                                            color: '#ffffff',
                                            fontSize: 13,
                                            fontWeight: 700,
                                            cursor: actionableCount === 0 ? 'not-allowed' : 'pointer',
                                        }}
                                    >
                                        {onConflict === 'update' && (previewData?.summary?.conflict || 0) > 0
                                            ? `Tiến hành nạp ${actionableCount} GV (${previewData.summary.valid} mới, ${previewData.summary.conflict} cập nhật)`
                                            : `Tiến hành nạp ${actionableCount} giảng viên`}
                                    </button>
                                </div>
                            </>
                        ) : (
                            <div style={{ marginLeft: 'auto' }}>
                                <button
                                    type="button"
                                    onClick={handleClose}
                                    style={{
                                        padding: '8px 18px',
                                        borderRadius: 8,
                                        border: '1px solid #cbd5e1',
                                        backgroundColor: '#ffffff',
                                        color: '#334155',
                                        fontSize: 13,
                                        fontWeight: 600,
                                        cursor: 'pointer',
                                    }}
                                >
                                    {step === 'result' ? 'Hoàn tất & Đóng' : 'Đóng'}
                                </button>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}
