import { useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import {
    AlertTriangle,
    CheckCircle2,
    ClipboardCheck,
    ExternalLink,
    FileUp,
    Loader2,
    Mail,
    RefreshCw,
    Search,
    XCircle,
} from 'lucide-react';
import {
    getTeacherVerificationStatus,
    supplementTeacherVerificationRequest,
} from '../../services/teacherRequestService';
import { toBackendUrl } from '../../services/apiConfig';

const STATUS_META = {
    pending: { label: 'Chờ xét duyệt', className: 'status-pending' },
    under_review: { label: 'Đang xem xét', className: 'status-review' },
    need_more_info: { label: 'Cần bổ sung', className: 'status-more' },
    approved: { label: 'Đã duyệt', className: 'status-approved' },
    rejected: { label: 'Đã từ chối', className: 'status-rejected' },
};

const LEVEL_LABEL = {
    high: 'Cao',
    medium: 'Trung bình',
    low: 'Thấp',
};

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ALLOWED_FILE_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];

function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function formatDate(value) {
    if (!value) return 'Chưa có';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return 'Chưa có';
    return date.toLocaleString('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
}

function StatusBadge({ status }) {
    const meta = STATUS_META[status] || STATUS_META.pending;
    return <span className={`teacher-status-badge ${meta.className}`}>{meta.label}</span>;
}

function ScoreBreakdown({ breakdown }) {
    if (!breakdown?.items?.length) return null;
    return (
        <section className="teacher-status-card">
            <div className="teacher-status-section-head">
                <h2>Đánh giá xác thực</h2>
                <span>{breakdown.score || 0}/100 · {LEVEL_LABEL[breakdown.level] || 'Thấp'}</span>
            </div>
            <div className="teacher-status-score-list">
                {breakdown.items.map((item) => (
                    <div key={item.key} className={item.passed ? 'passed' : 'failed'}>
                        {item.passed ? <CheckCircle2 size={15} /> : <XCircle size={15} />}
                        <span>{item.label}</span>
                        <strong>+{item.points}/{item.maxPoints}</strong>
                    </div>
                ))}
            </div>
            {breakdown.recommendation && (
                <p className="teacher-status-note">{breakdown.recommendation}</p>
            )}
        </section>
    );
}

export default function TeacherRequestStatusPage() {
    const [email, setEmail] = useState('');
    const [request, setRequest] = useState(null);
    const [loading, setLoading] = useState(false);
    const [supplementing, setSupplementing] = useState(false);
    const [evidenceFile, setEvidenceFile] = useState(null);
    const [supplement, setSupplement] = useState({
        phone: '',
        department: '',
        teachingFields: '',
        publicProfileUrl: '',
        reason: '',
    });

    const loadStatus = async (event) => {
        event?.preventDefault();
        const value = email.trim().toLowerCase();
        if (!isValidEmail(value)) {
            toast.error('Vui lòng nhập email công tác hợp lệ.');
            return;
        }

        setLoading(true);
        try {
            const result = await getTeacherVerificationStatus(value);
            setRequest(result.request);
            setSupplement({
                phone: result.request?.phone || '',
                department: result.request?.department || '',
                teachingFields: result.request?.teachingFields || '',
                publicProfileUrl: result.request?.publicProfileUrl || '',
                reason: result.request?.reason || '',
            });
        } catch (error) {
            setRequest(null);
            toast.error(error.message);
        } finally {
            setLoading(false);
        }
    };

    const updateSupplement = (field, value) => {
        setSupplement((current) => ({ ...current, [field]: value }));
    };

    const chooseFile = (event) => {
        const file = event.target.files?.[0];
        if (!file) {
            setEvidenceFile(null);
            return;
        }
        if (!ALLOWED_FILE_TYPES.includes(file.type)) {
            toast.error('File minh chứng chỉ hỗ trợ PDF, JPG, JPEG hoặc PNG.');
            event.target.value = '';
            return;
        }
        if (file.size > MAX_FILE_SIZE) {
            toast.error('Dung lượng file tối đa là 5MB.');
            event.target.value = '';
            return;
        }
        setEvidenceFile(file);
    };

    const submitSupplement = async (event) => {
        event.preventDefault();
        if (!request?.id) return;
        if (!evidenceFile && !supplement.publicProfileUrl.trim() && !supplement.reason.trim()) {
            toast.error('Vui lòng bổ sung file, link hồ sơ hoặc lý do cập nhật.');
            return;
        }

        setSupplementing(true);
        try {
            await supplementTeacherVerificationRequest(request.id, {
                ...supplement,
                email: request.workEmail || email,
            }, evidenceFile);
            toast.success('Hồ sơ đã được bổ sung và chuyển lại trạng thái chờ xét duyệt.');
            setEvidenceFile(null);
            await loadStatus();
        } catch (error) {
            toast.error(error.message);
        } finally {
            setSupplementing(false);
        }
    };

    const evidenceUrl = toBackendUrl(request?.evidenceFileUrl);
    const status = STATUS_META[request?.status] || STATUS_META.pending;

    return (
        <main className="teacher-status-page">
            <section className="teacher-status-shell">
                <div className="teacher-status-header">
                    <div>
                        <span className="teacher-status-kicker"><ClipboardCheck size={15} /> Teacher Verification</span>
                        <h1>Tra cứu hồ sơ xác minh giảng viên</h1>
                        <p>Nhập email công tác để xem trạng thái duyệt hồ sơ và bổ sung thông tin khi admin yêu cầu.</p>
                    </div>
                    <Link to="/teacher/register" className="teacher-status-link">Gửi hồ sơ mới</Link>
                </div>

                <form className="teacher-status-search" onSubmit={loadStatus}>
                    <div>
                        <label>Email công tác</label>
                        <div className="teacher-status-input">
                            <Mail size={16} />
                            <input
                                type="email"
                                value={email}
                                onChange={(event) => setEmail(event.target.value)}
                                placeholder="teacher@university.edu.vn"
                            />
                        </div>
                    </div>
                    <button type="submit" disabled={loading}>
                        {loading ? <Loader2 size={16} className="spin" /> : <Search size={16} />}
                        {loading ? 'Đang tra cứu...' : 'Tra cứu'}
                    </button>
                </form>

                {request && (
                    <div className="teacher-status-grid">
                        <section className="teacher-status-card teacher-status-card--summary">
                            <div className="teacher-status-section-head">
                                <h2>{request.fullName || 'Hồ sơ giảng viên'}</h2>
                                <StatusBadge status={request.status} />
                            </div>
                            <div className="teacher-status-meta">
                                <div><span>Email</span><strong>{request.workEmail}</strong></div>
                                <div><span>Cơ sở giáo dục</span><strong>{request.institutionNameSnapshot || request.institutionName || 'Chưa có'}</strong></div>
                                <div><span>Khoa / Bộ môn</span><strong>{request.department || 'Chưa có'}</strong></div>
                                <div><span>Ngày cập nhật</span><strong>{formatDate(request.updatedAt || request.createdAt)}</strong></div>
                            </div>
                            {request.adminNote && (
                                <div className={`teacher-status-message ${request.status === 'need_more_info' ? 'warning' : ''}`}>
                                    <AlertTriangle size={16} />
                                    <span>{request.adminNote}</span>
                                </div>
                            )}
                            <div className="teacher-status-actions">
                                {evidenceUrl && (
                                    <a href={evidenceUrl} target="_blank" rel="noreferrer">
                                        File minh chứng <ExternalLink size={14} />
                                    </a>
                                )}
                                {request.publicProfileUrl && (
                                    <a href={request.publicProfileUrl} target="_blank" rel="noreferrer">
                                        Hồ sơ công khai <ExternalLink size={14} />
                                    </a>
                                )}
                            </div>
                        </section>

                        <ScoreBreakdown breakdown={request.verificationBreakdown} />

                        {request.status === 'need_more_info' && (
                            <form className="teacher-status-card teacher-status-card--full" onSubmit={submitSupplement}>
                                <div className="teacher-status-section-head">
                                    <h2>Bổ sung hồ sơ</h2>
                                    <span>Trạng thái sau khi gửi: Chờ xét duyệt</span>
                                </div>
                                <div className="teacher-status-form-grid">
                                    <label>
                                        Số điện thoại
                                        <input value={supplement.phone} onChange={(event) => updateSupplement('phone', event.target.value)} />
                                    </label>
                                    <label>
                                        Khoa / Bộ môn
                                        <input value={supplement.department} onChange={(event) => updateSupplement('department', event.target.value)} />
                                    </label>
                                    <label className="full">
                                        Lĩnh vực giảng dạy
                                        <input value={supplement.teachingFields} onChange={(event) => updateSupplement('teachingFields', event.target.value)} />
                                    </label>
                                    <label className="full">
                                        Link hồ sơ công khai
                                        <input value={supplement.publicProfileUrl} onChange={(event) => updateSupplement('publicProfileUrl', event.target.value)} placeholder="https://..." />
                                    </label>
                                    <label className="full">
                                        Lý do / nội dung bổ sung
                                        <textarea value={supplement.reason} onChange={(event) => updateSupplement('reason', event.target.value)} />
                                    </label>
                                    <label className="full teacher-status-file">
                                        <FileUp size={16} />
                                        <span>{evidenceFile ? evidenceFile.name : 'Upload lại file minh chứng nếu cần'}</span>
                                        <input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={chooseFile} />
                                    </label>
                                </div>
                                <div className="teacher-status-footer">
                                    <button type="button" className="secondary" onClick={loadStatus}>
                                        <RefreshCw size={15} /> Tải lại
                                    </button>
                                    <button type="submit" disabled={supplementing}>
                                        {supplementing ? <Loader2 size={15} className="spin" /> : <CheckCircle2 size={15} />}
                                        {supplementing ? 'Đang gửi...' : 'Gửi bổ sung'}
                                    </button>
                                </div>
                            </form>
                        )}

                        {request.status !== 'need_more_info' && (
                            <section className="teacher-status-card teacher-status-card--full">
                                <div className="teacher-status-section-head">
                                    <h2>Hướng xử lý</h2>
                                    <span>{status.label}</span>
                                </div>
                                <p className="teacher-status-note">
                                    {request.status === 'approved'
                                        ? 'Hồ sơ đã được duyệt. Nếu là tài khoản mới, vui lòng kiểm tra email công tác để thiết lập mật khẩu.'
                                        : request.status === 'rejected'
                                            ? 'Hồ sơ chưa được duyệt. Bạn có thể xem ghi chú admin và gửi hồ sơ mới khi đã chuẩn bị lại minh chứng.'
                                            : 'Hồ sơ đang trong hàng chờ xử lý. Hệ thống sẽ phản hồi qua email công tác khi có kết quả.'}
                                </p>
                            </section>
                        )}
                    </div>
                )}
            </section>

            <style>{`
                .teacher-status-page {
                    min-height: calc(100vh - 84px);
                    padding: 28px 18px 42px;
                    background: #f4f7fb;
                    color: #0f172a;
                }

                .teacher-status-shell {
                    width: min(1040px, 100%);
                    margin: 0 auto;
                    display: grid;
                    gap: 16px;
                }

                .teacher-status-header,
                .teacher-status-search,
                .teacher-status-card {
                    background: #ffffff;
                    border: 1px solid #e2e8f0;
                    border-radius: 8px;
                    box-shadow: 0 14px 34px rgba(15, 23, 42, 0.055);
                }

                .teacher-status-header {
                    display: flex;
                    align-items: flex-start;
                    justify-content: space-between;
                    gap: 18px;
                    padding: 22px;
                }

                .teacher-status-kicker {
                    display: inline-flex;
                    align-items: center;
                    gap: 7px;
                    margin-bottom: 8px;
                    color: #047857;
                    font-size: 12px;
                    font-weight: 850;
                    text-transform: uppercase;
                }

                .teacher-status-header h1 {
                    margin: 0;
                    font-size: 24px;
                    line-height: 1.25;
                }

                .teacher-status-header p {
                    max-width: 620px;
                    margin: 8px 0 0;
                    color: #64748b;
                    font-size: 14px;
                    line-height: 1.6;
                }

                .teacher-status-link,
                .teacher-status-search button,
                .teacher-status-footer button {
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    gap: 8px;
                    min-height: 38px;
                    padding: 9px 14px;
                    border: 1px solid #0f9f7a;
                    border-radius: 8px;
                    background: #059669;
                    color: #ffffff;
                    font-size: 13px;
                    font-weight: 850;
                    text-decoration: none;
                    cursor: pointer;
                }

                .teacher-status-search {
                    display: grid;
                    grid-template-columns: minmax(0, 1fr) auto;
                    gap: 12px;
                    align-items: end;
                    padding: 16px;
                }

                .teacher-status-search label,
                .teacher-status-form-grid label {
                    display: grid;
                    gap: 6px;
                    color: #334155;
                    font-size: 13px;
                    font-weight: 800;
                }

                .teacher-status-input {
                    position: relative;
                }

                .teacher-status-input svg {
                    position: absolute;
                    left: 12px;
                    top: 50%;
                    transform: translateY(-50%);
                    color: #94a3b8;
                }

                .teacher-status-input input,
                .teacher-status-form-grid input,
                .teacher-status-form-grid textarea {
                    width: 100%;
                    min-height: 40px;
                    padding: 10px 12px;
                    border: 1px solid #dbe3ef;
                    border-radius: 8px;
                    color: #0f172a;
                    font-size: 13px;
                    outline: none;
                }

                .teacher-status-input input {
                    padding-left: 38px;
                }

                .teacher-status-form-grid textarea {
                    min-height: 92px;
                    resize: vertical;
                    line-height: 1.5;
                }

                .teacher-status-grid {
                    display: grid;
                    grid-template-columns: minmax(0, 1.1fr) minmax(320px, 0.9fr);
                    gap: 16px;
                }

                .teacher-status-card {
                    display: grid;
                    gap: 14px;
                    padding: 18px;
                }

                .teacher-status-card--full {
                    grid-column: 1 / -1;
                }

                .teacher-status-section-head {
                    display: flex;
                    justify-content: space-between;
                    align-items: flex-start;
                    gap: 12px;
                }

                .teacher-status-section-head h2 {
                    margin: 0;
                    font-size: 17px;
                    line-height: 1.3;
                }

                .teacher-status-section-head span {
                    color: #64748b;
                    font-size: 12px;
                    font-weight: 800;
                }

                .teacher-status-badge {
                    display: inline-flex;
                    align-items: center;
                    min-height: 26px;
                    padding: 4px 10px;
                    border-radius: 999px;
                    font-size: 12px;
                    font-weight: 850;
                    white-space: nowrap;
                }

                .status-pending { color: #92400e; background: #fef3c7; }
                .status-review { color: #075985; background: #e0f2fe; }
                .status-more { color: #9a3412; background: #ffedd5; }
                .status-approved { color: #047857; background: #d1fae5; }
                .status-rejected { color: #b91c1c; background: #fee2e2; }

                .teacher-status-meta {
                    display: grid;
                    grid-template-columns: repeat(2, minmax(0, 1fr));
                    gap: 10px;
                }

                .teacher-status-meta div {
                    padding: 10px;
                    background: #f8fafc;
                    border: 1px solid #edf1f7;
                    border-radius: 8px;
                }

                .teacher-status-meta span {
                    display: block;
                    margin-bottom: 4px;
                    color: #64748b;
                    font-size: 12px;
                    font-weight: 800;
                }

                .teacher-status-meta strong {
                    display: block;
                    color: #0f172a;
                    font-size: 13px;
                    line-height: 1.45;
                    overflow-wrap: anywhere;
                }

                .teacher-status-message {
                    display: flex;
                    gap: 8px;
                    padding: 11px 12px;
                    border-radius: 8px;
                    background: #f8fafc;
                    border: 1px solid #edf1f7;
                    color: #334155;
                    font-size: 13px;
                    line-height: 1.5;
                }

                .teacher-status-message.warning {
                    color: #9a3412;
                    background: #fff7ed;
                    border-color: #fed7aa;
                }

                .teacher-status-actions {
                    display: flex;
                    flex-wrap: wrap;
                    gap: 10px;
                }

                .teacher-status-actions a {
                    display: inline-flex;
                    align-items: center;
                    gap: 6px;
                    color: #2563eb;
                    font-size: 13px;
                    font-weight: 800;
                    text-decoration: none;
                }

                .teacher-status-score-list {
                    display: grid;
                    gap: 8px;
                }

                .teacher-status-score-list div {
                    display: grid;
                    grid-template-columns: 18px minmax(0, 1fr) auto;
                    gap: 8px;
                    align-items: center;
                    padding: 9px 10px;
                    border: 1px solid #edf1f7;
                    border-radius: 8px;
                    background: #f8fafc;
                    font-size: 13px;
                }

                .teacher-status-score-list .passed svg { color: #059669; }
                .teacher-status-score-list .failed svg { color: #dc2626; }
                .teacher-status-score-list span { color: #334155; }
                .teacher-status-score-list strong { color: #0f172a; font-size: 12px; }

                .teacher-status-note {
                    margin: 0;
                    color: #475569;
                    font-size: 13px;
                    line-height: 1.6;
                }

                .teacher-status-form-grid {
                    display: grid;
                    grid-template-columns: repeat(2, minmax(0, 1fr));
                    gap: 12px;
                }

                .teacher-status-form-grid .full {
                    grid-column: 1 / -1;
                }

                .teacher-status-file {
                    position: relative;
                    display: flex !important;
                    align-items: center;
                    gap: 8px !important;
                    min-height: 42px;
                    padding: 10px 12px;
                    border: 1px dashed #94a3b8;
                    border-radius: 8px;
                    color: #475569;
                    background: #f8fafc;
                    cursor: pointer;
                }

                .teacher-status-file input {
                    position: absolute;
                    inset: 0;
                    opacity: 0;
                    cursor: pointer;
                }

                .teacher-status-footer {
                    display: flex;
                    justify-content: flex-end;
                    gap: 10px;
                }

                .teacher-status-footer .secondary {
                    color: #334155;
                    background: #ffffff;
                    border-color: #dbe3ef;
                }

                button:disabled {
                    opacity: .65;
                    cursor: not-allowed;
                }

                .spin {
                    animation: teacher-status-spin .9s linear infinite;
                }

                @keyframes teacher-status-spin {
                    to { transform: rotate(360deg); }
                }

                @media (max-width: 860px) {
                    .teacher-status-header,
                    .teacher-status-search {
                        grid-template-columns: 1fr;
                    }

                    .teacher-status-header {
                        display: grid;
                    }

                    .teacher-status-grid,
                    .teacher-status-meta,
                    .teacher-status-form-grid {
                        grid-template-columns: 1fr;
                    }

                    .teacher-status-form-grid .full {
                        grid-column: auto;
                    }
                }
            `}</style>
        </main>
    );
}
