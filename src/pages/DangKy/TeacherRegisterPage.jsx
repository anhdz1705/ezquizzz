import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import {
    Building2,
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    FileCheck2,
    FileText,
    Globe2,
    Loader2,
    Mail,
    Plus,
    RotateCcw,
    School,
    Search,
    Send,
    ShieldCheck,
    Upload,
    UserRound,
    X,
} from 'lucide-react';
import {
    sendTeacherVerificationCode,
    submitTeacherVerificationRequest,
    verifyTeacherWorkEmail,
} from '../../services/teacherRequestService';
import {
    searchInstitutions,
    suggestInstitution,
    verifyInstitutionEmailDomain,
} from '../../services/institutionService';

const STEPS = [
    { id: 1, title: 'Thông tin cá nhân', icon: UserRound },
    { id: 2, title: 'Công tác và chuyên môn', icon: Building2 },
    { id: 3, title: 'Minh chứng xác thực', icon: FileText },
    { id: 4, title: 'Xác nhận hồ sơ', icon: FileCheck2 },
];

const ACADEMIC_DEGREES = ['Cử nhân', 'Kỹ sư', 'Thạc sĩ', 'Tiến sĩ', 'Phó Giáo sư', 'Giáo sư', 'Khác'];
const POSITIONS = ['Giảng viên', 'Trợ giảng', 'Giảng viên thỉnh giảng', 'Cán bộ đào tạo', 'Trưởng bộ môn', 'Khác'];
const PERSONAL_DOMAINS = new Set(['gmail.com', 'googlemail.com', 'yahoo.com', 'yahoo.com.vn', 'outlook.com', 'hotmail.com', 'live.com', 'icloud.com', 'me.com']);
const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ALLOWED_FILE_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];

const initialForm = {
    fullName: '',
    phone: '',
    workEmail: '',
    otp: '',
    institution: '',
    institutionId: '',
    institutionNameSnapshot: '',
    institutionDomainSnapshot: '',
    department: '',
    teacherCode: '',
    academicDegree: '',
    position: '',
    teachingFields: '',
    publicProfileUrl: '',
    reason: '',
    commitmentAccepted: false,
};

function getEmailDomain(email) {
    return String(email || '').trim().toLowerCase().split('@')[1] || '';
}

function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isPersonalEmail(email) {
    return PERSONAL_DOMAINS.has(getEmailDomain(email));
}

function formatBytes(size) {
    if (!size) return '0 KB';
    return `${(size / 1024 / 1024).toFixed(2)} MB`;
}

export default function TeacherRegisterPage() {
    const [step, setStep] = useState(1);
    const [form, setForm] = useState(initialForm);
    const [evidenceFile, setEvidenceFile] = useState(null);
    const [selectedInstitution, setSelectedInstitution] = useState(null);
    const [institutionDomainCheck, setInstitutionDomainCheck] = useState(null);
    const [emailVerified, setEmailVerified] = useState(false);
    const [verifiedEmail, setVerifiedEmail] = useState('');
    const [domainStatus, setDomainStatus] = useState('');
    const [submitted, setSubmitted] = useState(false);
    const [loading, setLoading] = useState({ otp: false, verify: false, submit: false, domain: false });

    const currentStep = STEPS.find((item) => item.id === step);

    const update = (field, value) => {
        if (field === 'workEmail' && value.trim().toLowerCase() !== verifiedEmail) {
            setEmailVerified(false);
            setDomainStatus('');
            setInstitutionDomainCheck(null);
        }
        setForm((current) => ({ ...current, [field]: value }));
    };

    const handleInstitutionSelect = (institution) => {
        setSelectedInstitution(institution);
        setInstitutionDomainCheck(null);
        setForm((current) => ({
            ...current,
            institution: institution?.name || '',
            institutionId: institution?.id || '',
            institutionNameSnapshot: institution?.name || '',
            institutionDomainSnapshot: institution?.emailDomain || institution?.email_domain || '',
        }));
    };

    useEffect(() => {
        const email = form.workEmail.trim().toLowerCase();
        if (!selectedInstitution?.id || !email) {
            setInstitutionDomainCheck(null);
            return undefined;
        }

        const timer = setTimeout(async () => {
            setLoading((current) => ({ ...current, domain: true }));
            try {
                const result = await verifyInstitutionEmailDomain(selectedInstitution.id, email);
                setInstitutionDomainCheck(result);
            } catch (error) {
                setInstitutionDomainCheck({
                    status: 'error',
                    message: error.message || 'Không kiểm tra được domain email của cơ sở giáo dục.',
                });
            } finally {
                setLoading((current) => ({ ...current, domain: false }));
            }
        }, 300);

        return () => clearTimeout(timer);
    }, [form.workEmail, selectedInstitution?.id]);

    const validateStep = (targetStep = step) => {
        if (targetStep === 1) {
            if (!form.fullName.trim()) return 'Vui lòng nhập họ và tên.';
            if (!/^[\p{L}\s'.-]{2,}$/u.test(form.fullName.trim())) return 'Họ và tên không hợp lệ.';
            if (!/^[0-9+\-\s()]{9,20}$/.test(form.phone.trim())) return 'Số điện thoại không hợp lệ.';
            if (!isValidEmail(form.workEmail.trim())) return 'Email công tác không hợp lệ.';
            if (isPersonalEmail(form.workEmail)) return 'Email công tác không được là Gmail, Yahoo, Outlook, Hotmail hoặc email cá nhân phổ biến.';
            if (!emailVerified) return 'Vui lòng xác minh email công tác trước khi tiếp tục.';
        }

        if (targetStep === 2) {
            if (!form.institutionId || !selectedInstitution) return 'Vui lòng chọn cơ sở giáo dục nơi công tác từ danh sách.';
            if (!form.institution.trim()) return 'Vui lòng nhập trường hoặc đơn vị công tác.';
            if (!form.department.trim()) return 'Vui lòng nhập khoa hoặc bộ môn.';
            if (!form.academicDegree) return 'Vui lòng chọn trình độ chuyên môn.';
            if (!form.position) return 'Vui lòng chọn vị trí công tác.';
            if (!form.teachingFields.trim()) return 'Vui lòng nhập lĩnh vực giảng dạy.';
        }

        if (targetStep === 3) {
            if (!evidenceFile && !form.publicProfileUrl.trim()) return 'Vui lòng upload tài liệu minh chứng hoặc nhập link hồ sơ công khai.';
            if (form.publicProfileUrl.trim() && !/^https?:\/\/\S+\.\S+/i.test(form.publicProfileUrl.trim())) return 'Link hồ sơ công khai không hợp lệ.';
            if (!form.reason.trim() || form.reason.trim().length < 10) return 'Lý do yêu cầu tài khoản cần có ít nhất 10 ký tự.';
        }

        if (targetStep === 4) {
            for (let index = 1; index <= 3; index += 1) {
                const error = validateStep(index);
                if (error) return error;
            }
            if (!form.commitmentAccepted) return 'Vui lòng tick checkbox cam kết trước khi gửi hồ sơ.';
        }

        return '';
    };

    const canSubmit = !validateStep(4);

    const goNext = () => {
        const error = validateStep(step);
        if (error) {
            toast.error(error);
            return;
        }
        setStep((current) => Math.min(current + 1, 4));
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const goBack = () => {
        setStep((current) => Math.max(current - 1, 1));
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const handleSendOtp = async () => {
        const email = form.workEmail.trim().toLowerCase();
        if (!isValidEmail(email)) {
            toast.error('Email công tác không hợp lệ.');
            return;
        }
        if (isPersonalEmail(email)) {
            toast.error('Vui lòng dùng email công tác thay vì email cá nhân phổ biến.');
            return;
        }

        setLoading((current) => ({ ...current, otp: true }));
        try {
            const result = await sendTeacherVerificationCode(email);
            setDomainStatus(result.domainStatus || '');
            toast.success(result.message || 'Mã xác minh đã được gửi.');
        } catch (error) {
            toast.error(error.message);
        } finally {
            setLoading((current) => ({ ...current, otp: false }));
        }
    };

    const handleVerifyEmail = async (overrideOtp = null) => {
        const email = form.workEmail.trim().toLowerCase();
        const currentOtp = (typeof overrideOtp === 'string' ? overrideOtp : form.otp).trim();
        if (!/^\d{6}$/.test(currentOtp)) {
            toast.error('Vui lòng nhập mã OTP 6 chữ số.');
            return;
        }

        setLoading((current) => ({ ...current, verify: true }));
        try {
            const result = await verifyTeacherWorkEmail(email, currentOtp);
            setEmailVerified(true);
            setVerifiedEmail(email);
            toast.success(result.message || 'Email công tác đã được xác minh.');
        } catch (error) {
            toast.error(error.message);
        } finally {
            setLoading((current) => ({ ...current, verify: false }));
        }
    };

    const handleFileChange = (file) => {
        if (!file) {
            setEvidenceFile(null);
            return;
        }
        if (!ALLOWED_FILE_TYPES.includes(file.type)) {
            toast.error('Tài liệu minh chứng chỉ hỗ trợ PDF, JPG, JPEG hoặc PNG.');
            return;
        }
        if (file.size > MAX_FILE_SIZE) {
            toast.error('Dung lượng tài liệu minh chứng tối đa là 5MB.');
            return;
        }
        setEvidenceFile(file);
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        const error = validateStep(4);
        if (error) {
            toast.error(error);
            return;
        }

        setLoading((current) => ({ ...current, submit: true }));
        try {
            const payload = {
                fullName: form.fullName.trim(),
                phone: form.phone.trim(),
                workEmail: form.workEmail.trim().toLowerCase(),
                institution: selectedInstitution?.name || form.institution.trim(),
                institutionId: form.institutionId,
                institutionNameSnapshot: selectedInstitution?.name || form.institutionNameSnapshot,
                institutionDomainSnapshot: selectedInstitution?.emailDomain || selectedInstitution?.email_domain || form.institutionDomainSnapshot,
                department: form.department.trim(),
                teacherCode: form.teacherCode.trim(),
                academicDegree: form.academicDegree,
                position: form.position,
                teachingFields: form.teachingFields.trim(),
                publicProfileUrl: form.publicProfileUrl.trim(),
                reason: form.reason.trim(),
                commitmentAccepted: form.commitmentAccepted ? 'true' : 'false',
            };
            const result = await submitTeacherVerificationRequest(payload, evidenceFile);
            toast.success(result.message || 'Hồ sơ xác minh giảng viên của bạn đã được gửi thành công.');
            setSubmitted(true);
        } catch (error) {
            toast.error(error.message);
        } finally {
            setLoading((current) => ({ ...current, submit: false }));
        }
    };

    const reviewRows = [
        ['Họ và tên', form.fullName],
        ['Số điện thoại', form.phone],
        ['Email công tác', form.workEmail],
        ['Trường / Đơn vị', selectedInstitution?.name || form.institution],
        ['Domain email của trường', selectedInstitution?.emailDomain || selectedInstitution?.email_domain || 'Chưa có'],
        ['Khoa / Bộ môn', form.department],
        ['Mã giảng viên', form.teacherCode || 'Không cung cấp'],
        ['Trình độ chuyên môn', form.academicDegree],
        ['Vị trí công tác', form.position],
        ['Lĩnh vực giảng dạy', form.teachingFields],
        ['Tài liệu minh chứng', evidenceFile ? `${evidenceFile.name} (${formatBytes(evidenceFile.size)})` : 'Không upload'],
        ['Link hồ sơ công khai', form.publicProfileUrl || 'Không cung cấp'],
        ['Lý do yêu cầu', form.reason],
    ];

    if (submitted) {
        return (
            <main className="teacher-register-page teacher-register-page--success">
                <section className="teacher-success-card">
                    <div className="teacher-success-icon"><CheckCircle2 size={34} /></div>
                    <h1>Hồ sơ đã được gửi</h1>
                    <p>
                        Hồ sơ xác minh giảng viên của bạn đã được gửi thành công. Hệ thống sẽ kiểm tra thông tin và phản hồi qua email công tác trong thời gian sớm nhất.
                    </p>
                    <div className="teacher-success-actions">
                        <Link to="/teacher-request/status" className="teacher-primary-link">Theo dõi hồ sơ</Link>
                        <Link to="/teacher/login" className="teacher-secondary-link">Về trang đăng nhập</Link>
                    </div>
                </section>
                <TeacherRegisterStyles />
            </main>
        );
    }

    return (
        <main className="teacher-register-page">
            <aside className="teacher-register-side">
                <div>
                    <div className="teacher-side-badge"><ShieldCheck size={16} /> Teacher Verification Workflow</div>
                    <h1>Đăng ký Giảng viên</h1>
                    <p>
                        Gửi hồ sơ xác minh bằng email công tác, thông tin chuyên môn và tài liệu minh chứng. Quản trị viên sẽ kiểm tra điểm xác thực trước khi cấp quyền.
                    </p>
                </div>
                <div className="teacher-side-steps">
                    {STEPS.map((item) => {
                        const Icon = item.icon;
                        const active = item.id === step;
                        const done = item.id < step;
                        return (
                            <div key={item.id} className={`teacher-side-step ${active ? 'is-active' : ''} ${done ? 'is-done' : ''}`}>
                                <span>{done ? <CheckCircle2 size={18} /> : <Icon size={18} />}</span>
                                <strong>{item.title}</strong>
                            </div>
                        );
                    })}
                </div>
            </aside>

            <section className="teacher-register-main">
                <div className="teacher-register-card">
                    <div className="teacher-register-breadcrumb">
                        <Link to="/teacher/login">Đăng nhập</Link>
                        <span>/</span>
                        <strong>Hồ sơ xác minh giảng viên</strong>
                    </div>

                    <div className="teacher-register-head">
                        <div>
                            <span>Bước {step}/4</span>
                            <h2>{currentStep.title}</h2>
                        </div>
                    </div>

                    <div className="teacher-stepper">
                        {STEPS.map((item) => (
                            <button
                                key={item.id}
                                type="button"
                                className={item.id === step ? 'is-active' : item.id < step ? 'is-done' : ''}
                                onClick={() => {
                                    if (item.id < step) setStep(item.id);
                                }}
                            >
                                {item.id < step ? <CheckCircle2 size={16} /> : item.id}
                            </button>
                        ))}
                    </div>

                    <form onSubmit={handleSubmit}>
                        {step === 1 && (
                            <div className="teacher-form-grid">
                                <label>
                                    <FieldLabel required>Họ và tên</FieldLabel>
                                    <input value={form.fullName} onChange={(event) => update('fullName', event.target.value)} placeholder="Nguyễn Văn A" />
                                </label>
                                <label>
                                    <FieldLabel required>Số điện thoại</FieldLabel>
                                    <input value={form.phone} onChange={(event) => update('phone', event.target.value)} placeholder="0901234567" />
                                </label>
                                <label>
                                    <FieldLabel required>Email công tác</FieldLabel>
                                    <div className="teacher-inline-control">
                                        <input type="email" value={form.workEmail} onChange={(event) => update('workEmail', event.target.value)} placeholder="teacher@university.edu.vn" />
                                        <button type="button" onClick={handleSendOtp} disabled={loading.otp || emailVerified}>
                                            <Mail size={15} />
                                            {loading.otp ? 'Đang gửi...' : 'Gửi mã'}
                                        </button>
                                    </div>
                                </label>
                                <label>
                                    <FieldLabel required>Mã OTP</FieldLabel>
                                    <div className="teacher-inline-control" style={{ alignItems: 'center', gap: 16 }}>
                                        <input 
                                            value={form.otp} 
                                            onChange={(event) => {
                                                const val = event.target.value.replace(/\D/g, '').slice(0, 6);
                                                update('otp', val);
                                                if (val.length === 6 && !emailVerified && !loading.verify) {
                                                    handleVerifyEmail(val);
                                                }
                                            }}
                                            placeholder="------" 
                                            inputMode="numeric"
                                            disabled={emailVerified || loading.verify}
                                            style={{
                                                maxWidth: 140,
                                                textAlign: 'center',
                                                letterSpacing: form.otp ? '6px' : 'normal',
                                                fontWeight: 700,
                                                fontFamily: 'monospace',
                                            }}
                                        />
                                        {loading.verify && (
                                            <div style={{ display: 'flex', alignItems: 'center', color: '#64748b', fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap' }}>
                                                Đang xác minh...
                                            </div>
                                        )}
                                        {emailVerified && (
                                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#059669', fontSize: 14, fontWeight: 600, whiteSpace: 'nowrap' }}>
                                                <CheckCircle2 size={18} /> Đã xác minh
                                            </div>
                                        )}
                                    </div>
                                </label>
                                {domainStatus && (
                                    <div className="teacher-form-wide">
                                        <div className={`teacher-status ${domainStatus === 'recognized' ? 'teacher-status--success' : 'teacher-status--warning'}`}>
                                            {domainStatus === 'recognized' && <CheckCircle2 size={16} />}
                                            {domainStatus === 'recognized' ? 'Domain email thuộc nhóm giáo dục hoặc đã được công nhận.' : 'Domain email chưa có trong danh sách trường, admin sẽ kiểm tra kỹ hơn.'}
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        {step === 2 && (
                            <div className="teacher-form-grid">
                                <div className="teacher-form-wide">
                                    <FieldLabel required>Trường / Đơn vị công tác</FieldLabel>
                                    <InstitutionSearchSelect
                                        value={selectedInstitution}
                                        workEmail={form.workEmail}
                                        onChange={handleInstitutionSelect}
                                    />
                                    {(loading.domain || institutionDomainCheck) && (
                                        <div className={`teacher-status ${institutionDomainCheck?.status === 'matched'
                                                ? 'teacher-status--success'
                                                : 'teacher-status--warning'
                                            }`}>
                                            {loading.domain && <Loader2 size={15} className="teacher-spin" />}
                                            {!loading.domain && institutionDomainCheck?.status === 'matched' && <CheckCircle2 size={16} />}
                                            {loading.domain ? 'Đang kiểm tra domain email...' : institutionDomainCheck?.message}
                                        </div>
                                    )}
                                </div>
                                <label>
                                    <FieldLabel required>Khoa / Bộ môn</FieldLabel>
                                    <input value={form.department} onChange={(event) => update('department', event.target.value)} placeholder="Khoa Công nghệ thông tin" />
                                </label>
                                <label>
                                    <FieldLabel>Mã giảng viên</FieldLabel>
                                    <input value={form.teacherCode} onChange={(event) => update('teacherCode', event.target.value)} placeholder="GV2024001" />
                                </label>
                                <label>
                                    <FieldLabel required>Trình độ chuyên môn</FieldLabel>
                                    <select value={form.academicDegree} onChange={(event) => update('academicDegree', event.target.value)}>
                                        <option value="">Chọn trình độ</option>
                                        {ACADEMIC_DEGREES.map((item) => <option key={item} value={item}>{item}</option>)}
                                    </select>
                                </label>
                                <label>
                                    <FieldLabel required>Vị trí công tác</FieldLabel>
                                    <select value={form.position} onChange={(event) => update('position', event.target.value)}>
                                        <option value="">Chọn vị trí</option>
                                        {POSITIONS.map((item) => <option key={item} value={item}>{item}</option>)}
                                    </select>
                                </label>
                                <label>
                                    <FieldLabel required>Lĩnh vực giảng dạy</FieldLabel>
                                    <input value={form.teachingFields} onChange={(event) => update('teachingFields', event.target.value)} placeholder="Lập trình web, Cơ sở dữ liệu" />
                                </label>
                            </div>
                        )}

                        {step === 3 && (
                            <div className="teacher-form-grid">
                                <div className="teacher-form-wide teacher-upload-box">
                                    <label htmlFor="teacher-evidence">
                                        <Upload size={20} />
                                        <strong>{evidenceFile ? evidenceFile.name : 'Upload tài liệu minh chứng'}</strong>
                                        <small>PDF, JPG, JPEG, PNG. Dung lượng tối đa 5MB.</small>
                                        <span>Thẻ giảng viên, giấy xác nhận công tác, quyết định hoặc hợp đồng giảng dạy.</span>
                                    </label>
                                    <input id="teacher-evidence" type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" onChange={(event) => handleFileChange(event.target.files?.[0])} />
                                    {evidenceFile && <button type="button" onClick={() => setEvidenceFile(null)}>Bỏ file đã chọn</button>}
                                </div>
                                <label className="teacher-form-wide">
                                    <FieldLabel>Link hồ sơ công khai trên website trường</FieldLabel>
                                    <input value={form.publicProfileUrl} onChange={(event) => update('publicProfileUrl', event.target.value)} placeholder="https://school.edu.vn/faculty/nguyen-van-a" />
                                </label>
                                <label className="teacher-form-wide">
                                    <FieldLabel required>Lý do yêu cầu tài khoản giảng viên</FieldLabel>
                                    <textarea value={form.reason} onChange={(event) => update('reason', event.target.value)} rows={4} placeholder="Mô tả nhu cầu tạo đề thi, quản lý lớp học hoặc tổ chức kiểm tra trực tuyến..." />
                                </label>
                            </div>
                        )}

                        {step === 4 && (
                            <div className="teacher-review">
                                <div className="teacher-review-list">
                                    {reviewRows.map(([label, value]) => (
                                        <div key={label}>
                                            <span>{label}</span>
                                            <strong>{value || 'Chưa nhập'}</strong>
                                        </div>
                                    ))}
                                </div>
                                <label className="teacher-commitment">
                                    <input type="checkbox" checked={form.commitmentAccepted} onChange={(event) => update('commitmentAccepted', event.target.checked)} />
                                    <span>Tôi cam kết các thông tin cung cấp là chính xác và chịu trách nhiệm về hồ sơ đăng ký này.</span>
                                </label>
                            </div>
                        )}

                        <div className="teacher-form-actions">
                            {step > 1 ? (
                                <button type="button" className="teacher-secondary-button" onClick={goBack}>
                                    <ChevronLeft size={17} />
                                    Quay lại
                                </button>
                            ) : <span />}

                            {step < 4 ? (
                                <button type="button" className="teacher-primary-button" onClick={goNext}>
                                    Tiếp tục
                                    <ChevronRight size={17} />
                                </button>
                            ) : (
                                <button type="submit" className="teacher-primary-button" disabled={!canSubmit || loading.submit}>
                                    <Send size={17} />
                                    {loading.submit ? 'Đang gửi hồ sơ...' : 'Gửi hồ sơ xác minh'}
                                </button>
                            )}
                        </div>
                    </form>
                </div>
            </section>
            <TeacherRegisterStyles />
        </main>
    );
}

function FieldLabel({ children, required = false }) {
    return (
        <span className="teacher-label-text">
            {children}
            {required && <span className="teacher-required">*</span>}
        </span>
    );
}

const INSTITUTION_TYPES = {
    university: 'Đại học',
    college: 'Cao đẳng',
    academy: 'Học viện',
    institute: 'Viện',
    other: 'Khác',
};

function InstitutionSearchSelect({ value, onChange, workEmail }) {
    const [keyword, setKeyword] = useState('');
    const [results, setResults] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [suggestOpen, setSuggestOpen] = useState(false);
    const [suggesting, setSuggesting] = useState(false);
    const [suggestForm, setSuggestForm] = useState({
        name: '',
        shortName: '',
        type: 'university',
        province: '',
        website: '',
        emailDomain: '',
        note: '',
    });

    useEffect(() => {
        if (value?.id) return undefined;
        const timer = setTimeout(async () => {
            setLoading(true);
            try {
                const data = await searchInstitutions(keyword.trim(), 10);
                setResults(Array.isArray(data) ? data : data.data || []);
                setError('');
            } catch (err) {
                setError(err.message || 'Không tải được danh sách cơ sở giáo dục.');
                setResults([]);
            } finally {
                setLoading(false);
            }
        }, 300);

        return () => clearTimeout(timer);
    }, [keyword, value?.id]);

    const updateSuggest = (field, nextValue) => {
        setSuggestForm((current) => ({ ...current, [field]: nextValue }));
    };

    const submitSuggestion = async () => {
        if (!suggestForm.name.trim()) {
            toast.error('Vui lòng nhập tên cơ sở giáo dục cần bổ sung.');
            return;
        }

        setSuggesting(true);
        try {
            const result = await suggestInstitution({
                ...suggestForm,
                suggestedByEmail: workEmail,
            });
            toast.success(result.message || 'Yêu cầu bổ sung cơ sở giáo dục đã được gửi.');
            setSuggestOpen(false);
            setSuggestForm({
                name: '',
                shortName: '',
                type: 'university',
                province: '',
                website: '',
                emailDomain: '',
                note: '',
            });
        } catch (err) {
            toast.error(err.message);
        } finally {
            setSuggesting(false);
        }
    };

    if (value?.id) {
        const domain = value.emailDomain || value.email_domain;
        return (
            <div className="institution-selected-card">
                <div className="institution-selected-card__head">
                    <span><School size={16} /></span>
                    <div>
                        <strong>{value.name}</strong>
                        <small>{[value.shortName || value.short_name, INSTITUTION_TYPES[value.type], value.province].filter(Boolean).join(' · ')}</small>
                    </div>
                </div>
                <div className="institution-selected-card__meta">
                    {value.website && (
                        <a href={value.website} target="_blank" rel="noreferrer">
                            <Globe2 size={14} /> {value.website}
                        </a>
                    )}
                    <span><Mail size={14} /> {domain || 'Chưa có domain email'}</span>
                </div>
                <button type="button" onClick={() => onChange(null)}>
                    <RotateCcw size={14} />
                    Đổi cơ sở giáo dục
                </button>
            </div>
        );
    }

    return (
        <div className="institution-search">
            <div className="institution-search__box">
                <Search size={16} />
                <input
                    value={keyword}
                    onChange={(event) => setKeyword(event.target.value)}
                    placeholder="Tìm theo tên trường, viết tắt, tỉnh/thành hoặc domain"
                />
                {loading && <Loader2 size={16} className="teacher-spin" />}
            </div>

            <div className="institution-results">
                {results.map((institution) => {
                    const domain = institution.emailDomain || institution.email_domain;
                    return (
                        <button key={institution.id} type="button" onClick={() => onChange(institution)}>
                            <span>
                                <strong>{institution.name}</strong>
                                <small>
                                    {[institution.shortName || institution.short_name, institution.province].filter(Boolean).join(' · ') || 'Cơ sở giáo dục'}
                                </small>
                            </span>
                            <em>{institution.website || domain || INSTITUTION_TYPES[institution.type]}</em>
                        </button>
                    );
                })}

                {!loading && !results.length && (
                    <div className="institution-empty">
                        <strong>Không tìm thấy cơ sở giáo dục của bạn?</strong>
                        <button type="button" onClick={() => setSuggestOpen(true)}>
                            <Plus size={14} />
                            Gửi yêu cầu bổ sung
                        </button>
                    </div>
                )}
            </div>

            {error && <div className="teacher-status teacher-status--warning">{error}</div>}

            {suggestOpen && (
                <div className="teacher-modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setSuggestOpen(false)}>
                    <div className="teacher-modal">
                        <div className="teacher-modal__head">
                            <h3>Yêu cầu bổ sung cơ sở giáo dục</h3>
                            <button type="button" onClick={() => setSuggestOpen(false)} aria-label="Đóng">
                                <X size={16} />
                            </button>
                        </div>
                        <div className="teacher-modal__body">
                            <div className="teacher-form-grid">
                                <label className="teacher-form-wide">
                                    <FieldLabel required>Tên cơ sở giáo dục</FieldLabel>
                                    <input value={suggestForm.name} onChange={(event) => updateSuggest('name', event.target.value)} />
                                </label>
                                <label>
                                    <FieldLabel>Tên viết tắt</FieldLabel>
                                    <input value={suggestForm.shortName} onChange={(event) => updateSuggest('shortName', event.target.value)} />
                                </label>
                                <label>
                                    <FieldLabel>Loại hình</FieldLabel>
                                    <select value={suggestForm.type} onChange={(event) => updateSuggest('type', event.target.value)}>
                                        {Object.entries(INSTITUTION_TYPES).map(([key, label]) => (
                                            <option key={key} value={key}>{label}</option>
                                        ))}
                                    </select>
                                </label>
                                <label>
                                    <FieldLabel>Tỉnh/thành phố</FieldLabel>
                                    <input value={suggestForm.province} onChange={(event) => updateSuggest('province', event.target.value)} />
                                </label>
                                <label>
                                    <FieldLabel>Website chính thức</FieldLabel>
                                    <input value={suggestForm.website} onChange={(event) => updateSuggest('website', event.target.value)} placeholder="https://example.edu.vn" />
                                </label>
                                <label className="teacher-form-wide">
                                    <FieldLabel>Email domain nếu biết</FieldLabel>
                                    <input value={suggestForm.emailDomain} onChange={(event) => updateSuggest('emailDomain', event.target.value)} placeholder="example.edu.vn" />
                                </label>
                                <label className="teacher-form-wide">
                                    <FieldLabel>Ghi chú</FieldLabel>
                                    <textarea value={suggestForm.note} onChange={(event) => updateSuggest('note', event.target.value)} rows={3} />
                                </label>
                            </div>
                        </div>
                        <div className="teacher-modal__footer">
                            <button type="button" className="teacher-secondary-button" onClick={() => setSuggestOpen(false)}>Hủy</button>
                            <button type="button" className="teacher-primary-button" disabled={suggesting} onClick={submitSuggestion}>
                                {suggesting ? <Loader2 size={15} className="teacher-spin" /> : <Plus size={15} />}
                                {suggesting ? 'Đang gửi...' : 'Gửi yêu cầu bổ sung'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

function TeacherRegisterStyles() {
    return (
        <style>{`
            .teacher-register-page {
                min-height: calc(100vh - 72px);
                display: grid;
                grid-template-columns: minmax(300px, 0.36fr) minmax(0, 1fr);
                background: #f5f7fb;
                color: #1a1a2e;
                font-family: var(--font-sans, 'Inter', system-ui, sans-serif);
            }

            .teacher-register-side {
                display: flex;
                flex-direction: column;
                justify-content: flex-start;
                gap: 24px;
                padding: 44px 38px 28px 48px;
                background: linear-gradient(145deg, #047857 0%, #0f9487 48%, #0e7490 100%);
                color: #ffffff;
            }

            .teacher-side-badge {
                width: fit-content;
                display: inline-flex;
                align-items: center;
                gap: 8px;
                padding: 6px 10px;
                border: 1px solid rgba(255, 255, 255, 0.24);
                border-radius: 8px;
                background: rgba(255, 255, 255, 0.12);
                font-size: 11.5px;
                font-weight: 800;
            }

            .teacher-register-side h1 {
                margin: 18px 0 10px;
                color: #ffffff;
                font-size: 28px;
                line-height: 1.15;
                font-weight: 850;
            }

            .teacher-register-side p {
                max-width: 380px;
                margin: 0;
                color: rgba(255, 255, 255, 0.78);
                font-size: 13.5px;
                line-height: 1.65;
            }

            .teacher-side-steps {
                display: grid;
                gap: 9px;
                margin-top: clamp(34px, 18vh, 150px);
            }

            .teacher-side-step {
                display: flex;
                align-items: center;
                gap: 10px;
                min-height: 42px;
                padding: 9px 11px;
                border: 1px solid rgba(255, 255, 255, 0.14);
                border-radius: 8px;
                background: rgba(255, 255, 255, 0.08);
                color: rgba(255, 255, 255, 0.72);
                font-size: 12.5px;
                font-weight: 800;
            }

            .teacher-side-step span {
                width: 27px;
                height: 27px;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                border-radius: 8px;
                background: rgba(255, 255, 255, 0.12);
            }

            .teacher-side-step.is-active,
            .teacher-side-step.is-done {
                color: #ffffff;
                background: rgba(255, 255, 255, 0.16);
            }

            .teacher-register-main {
                display: flex;
                justify-content: center;
                align-items: flex-start;
                padding: 24px 24px;
            }

            .teacher-register-card {
                width: min(920px, 100%);
                align-self: flex-start;
                background: #ffffff;
                border: 1px solid #e2e8f0;
                border-radius: 8px;
                box-shadow: 0 18px 48px rgba(15, 23, 42, 0.075);
                padding: 22px 26px;
            }

            .teacher-register-breadcrumb {
                display: flex;
                align-items: center;
                gap: 8px;
                margin-bottom: 14px;
                color: #94a3b8;
                font-size: 12.5px;
            }

            .teacher-register-breadcrumb a {
                color: #64748b;
                text-decoration: none;
                font-weight: 700;
            }

            .teacher-register-breadcrumb strong {
                color: #059669;
            }

            .teacher-register-head {
                display: flex;
                justify-content: space-between;
                gap: 16px;
                margin-bottom: 14px;
            }

            .teacher-register-head span {
                color: #059669;
                font-size: 11.5px;
                font-weight: 850;
                text-transform: uppercase;
            }

            .teacher-register-head h2 {
                margin: 4px 0 0;
                color: #0f172a;
                font-size: 21px;
                line-height: 1.2;
                font-weight: 850;
            }

            .teacher-stepper {
                display: grid;
                grid-template-columns: repeat(4, minmax(0, 1fr));
                gap: 10px;
                margin-bottom: 18px;
            }

            .teacher-stepper button {
                min-height: 34px;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                border: 1px solid #e2e8f0;
                border-radius: 8px;
                background: #f8fafc;
                color: #64748b;
                font: inherit;
                font-size: 14px;
                font-weight: 850;
            }

            .teacher-stepper button.is-active {
                color: #ffffff;
                background: #059669;
                border-color: #059669;
            }

            .teacher-stepper button.is-done {
                color: #047857;
                background: #ecfdf5;
                border-color: #bbf7d0;
                cursor: pointer;
            }

            .teacher-form-grid {
                display: grid;
                grid-template-columns: repeat(2, minmax(0, 1fr));
                gap: 13px 14px;
            }

            .teacher-form-grid label {
                display: flex;
                flex-direction: column;
                gap: 6px;
                color: #334155;
                font-size: 12.5px;
                font-weight: 800;
            }

            .teacher-label-text {
                display: inline-flex;
                align-items: center;
                gap: 4px;
                min-height: 16px;
                color: #334155;
                line-height: 1.2;
            }

            .teacher-required {
                color: #ef4444;
                font-weight: 900;
            }

            .teacher-form-grid input,
            .teacher-form-grid select,
            .teacher-form-grid textarea {
                width: 100%;
                min-height: 38px;
                padding: 8px 12px;
                color: #0f172a;
                background: #ffffff;
                border: 1px solid #dbe3ef;
                border-radius: 8px;
                outline: none;
                font: inherit;
                font-size: 13.5px;
            }

            .teacher-form-grid textarea {
                resize: vertical;
                line-height: 1.45;
            }

            .teacher-form-grid input:focus,
            .teacher-form-grid select:focus,
            .teacher-form-grid textarea:focus {
                border-color: #059669;
                box-shadow: 0 0 0 3px rgba(5, 150, 105, 0.1);
            }

            .teacher-form-wide {
                grid-column: 1 / -1;
            }

            .teacher-inline-control {
                display: grid;
                grid-template-columns: minmax(0, 1fr) auto;
                gap: 9px;
            }

            .teacher-inline-control button,
            .teacher-upload-box button {
                min-height: 38px;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                gap: 7px;
                padding: 0 13px;
                border: 1px solid #0d9488;
                border-radius: 8px;
                background: #ecfdf5;
                color: #047857;
                cursor: pointer;
                font: inherit;
                font-size: 12.5px;
                font-weight: 850;
                white-space: nowrap;
            }

            .teacher-inline-control button:disabled {
                cursor: not-allowed;
                opacity: 0.58;
            }

            .teacher-status {
                grid-column: 1 / -1;
                display: flex;
                align-items: center;
                gap: 8px;
                min-height: 34px;
                padding: 8px 11px;
                border-radius: 8px;
                font-size: 12.5px;
                font-weight: 750;
            }

            .teacher-status--success {
                color: #047857;
                background: #ecfdf5;
                border: 1px solid #bbf7d0;
            }

            .teacher-status--warning {
                color: #92400e;
                background: #fffbeb;
                border: 1px solid #fde68a;
            }

            .teacher-spin {
                animation: teacher-spin 0.85s linear infinite;
            }

            @keyframes teacher-spin {
                to { transform: rotate(360deg); }
            }

            .teacher-form-wide > .teacher-label-text {
                margin-bottom: 6px;
            }

            .institution-search {
                position: relative;
                display: grid;
                gap: 9px;
            }

            .institution-search__box {
                position: relative;
                display: flex;
                align-items: center;
            }

            .institution-search__box svg:first-child {
                position: absolute;
                left: 12px;
                color: #94a3b8;
                pointer-events: none;
            }

            .institution-search__box input {
                padding-left: 38px;
                padding-right: 38px;
            }

            .institution-search__box .teacher-spin {
                position: absolute;
                right: 12px;
                color: #059669;
            }

            .institution-results {
                max-height: 252px;
                overflow-y: auto;
                display: grid;
                gap: 7px;
                padding: 8px;
                background: #ffffff;
                border: 1px solid #e2e8f0;
                border-radius: 8px;
                box-shadow: 0 12px 28px rgba(15, 23, 42, 0.06);
            }

            .institution-results > button {
                display: grid;
                grid-template-columns: minmax(0, 1fr) auto;
                gap: 12px;
                align-items: center;
                padding: 10px 11px;
                color: #334155;
                background: #f8fafc;
                border: 1px solid transparent;
                border-radius: 8px;
                cursor: pointer;
                text-align: left;
                font: inherit;
            }

            .institution-results > button:hover {
                background: #ecfdf5;
                border-color: #bbf7d0;
            }

            .institution-results strong,
            .institution-selected-card strong {
                display: block;
                color: #0f172a;
                font-size: 13px;
                line-height: 1.35;
            }

            .institution-results small,
            .institution-selected-card small {
                display: block;
                margin-top: 3px;
                color: #64748b;
                font-size: 11.5px;
                font-weight: 700;
            }

            .institution-results em {
                max-width: 220px;
                color: #047857;
                font-size: 11.5px;
                font-style: normal;
                font-weight: 800;
                overflow-wrap: anywhere;
                text-align: right;
            }

            .institution-empty {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 12px;
                padding: 10px;
                color: #64748b;
                background: #f8fafc;
                border-radius: 8px;
                font-size: 12.5px;
            }

            .institution-empty button,
            .institution-selected-card button,
            .teacher-modal__head button {
                min-height: 34px;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                gap: 7px;
                padding: 0 11px;
                color: #047857;
                background: #ecfdf5;
                border: 1px solid #99f6e4;
                border-radius: 8px;
                cursor: pointer;
                font: inherit;
                font-size: 12px;
                font-weight: 850;
                white-space: nowrap;
            }

            .institution-selected-card {
                display: grid;
                gap: 10px;
                padding: 12px;
                background: #f8fafc;
                border: 1px solid #dbe3ef;
                border-radius: 8px;
            }

            .institution-selected-card__head {
                display: flex;
                gap: 10px;
                align-items: flex-start;
            }

            .institution-selected-card__head > span {
                width: 32px;
                height: 32px;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                flex: 0 0 auto;
                color: #047857;
                background: #ecfdf5;
                border-radius: 8px;
            }

            .institution-selected-card__meta {
                display: flex;
                flex-wrap: wrap;
                gap: 8px 12px;
                color: #64748b;
                font-size: 12px;
                font-weight: 750;
            }

            .institution-selected-card__meta a,
            .institution-selected-card__meta span {
                display: inline-flex;
                align-items: center;
                gap: 5px;
                color: #64748b;
                text-decoration: none;
                overflow-wrap: anywhere;
            }

            .teacher-modal-backdrop {
                position: fixed;
                inset: 0;
                z-index: 60;
                display: flex;
                align-items: center;
                justify-content: center;
                padding: 18px;
                background: rgba(15, 23, 42, 0.38);
            }

            .teacher-modal {
                width: min(620px, 100%);
                max-height: calc(100vh - 48px);
                overflow-y: auto;
                background: #ffffff;
                border: 1px solid #e2e8f0;
                border-radius: 8px;
                box-shadow: 0 24px 70px rgba(15, 23, 42, 0.22);
            }

            .teacher-modal__head,
            .teacher-modal__footer {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 12px;
                padding: 14px 16px;
                border-bottom: 1px solid #edf1f7;
            }

            .teacher-modal__head h3 {
                margin: 0;
                color: #0f172a;
                font-size: 16px;
                font-weight: 850;
            }

            .teacher-modal__head button {
                width: 34px;
                padding: 0;
                color: #334155;
                background: #ffffff;
                border-color: #dbe3ef;
            }

            .teacher-modal__body {
                padding: 16px;
            }

            .teacher-modal__footer {
                justify-content: flex-end;
                border-top: 1px solid #edf1f7;
                border-bottom: 0;
            }

            .teacher-upload-box {
                display: grid;
                gap: 9px;
            }

            .teacher-upload-box label {
                min-height: 124px;
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                gap: 6px;
                padding: 16px;
                color: #334155;
                background: #f8fafc;
                border: 1px dashed #94a3b8;
                border-radius: 8px;
                text-align: center;
                cursor: pointer;
            }

            .teacher-upload-box label strong {
                color: #0f172a;
                font-size: 13.5px;
            }

            .teacher-upload-box label small,
            .teacher-upload-box label span {
                max-width: 520px;
                color: #64748b;
                font-size: 11.5px;
                line-height: 1.4;
            }

            .teacher-upload-box input[type='file'] {
                display: none;
            }

            .teacher-review {
                display: grid;
                gap: 12px;
            }

            .teacher-review-list {
                display: grid;
                grid-template-columns: repeat(3, minmax(0, 1fr));
                gap: 8px;
            }

            .teacher-review-list div {
                min-height: 54px;
                padding: 9px 10px;
                background: #f8fafc;
                border: 1px solid #e2e8f0;
                border-radius: 8px;
            }

            .teacher-review-list span {
                display: block;
                color: #64748b;
                font-size: 11.5px;
                font-weight: 800;
            }

            .teacher-review-list strong {
                display: block;
                margin-top: 4px;
                color: #0f172a;
                font-size: 12.5px;
                line-height: 1.35;
                overflow-wrap: anywhere;
            }

            .teacher-commitment {
                display: grid;
                grid-template-columns: 18px minmax(0, 1fr);
                gap: 9px;
                align-items: start;
                padding: 10px 12px;
                color: #334155;
                background: #ecfdf5;
                border: 1px solid #bbf7d0;
                border-radius: 8px;
                font-size: 12.5px;
                font-weight: 750;
                line-height: 1.45;
            }

            .teacher-commitment input {
                margin-top: 3px;
                width: 16px;
                height: 16px;
                accent-color: #059669;
            }

            .teacher-form-actions {
                display: flex;
                justify-content: space-between;
                gap: 12px;
                margin-top: 16px;
            }

            .teacher-primary-button,
            .teacher-secondary-button,
            .teacher-primary-link,
            .teacher-secondary-link {
                min-height: 38px;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                gap: 8px;
                padding: 9px 15px;
                border-radius: 8px;
                cursor: pointer;
                font: inherit;
                font-size: 13.5px;
                font-weight: 850;
                text-decoration: none;
            }

            .teacher-primary-button,
            .teacher-primary-link {
                color: #ffffff;
                background: linear-gradient(90deg, #059669, #0891b2);
                border: 1px solid #059669;
            }

            .teacher-primary-button:disabled {
                cursor: not-allowed;
                opacity: 0.55;
            }

            .teacher-secondary-button,
            .teacher-secondary-link {
                color: #334155;
                background: #ffffff;
                border: 1px solid #dbe3ef;
            }

            .teacher-register-page--success {
                display: flex;
                align-items: center;
                justify-content: center;
                padding: 40px 20px;
                background: #f0fdf4;
            }

            .teacher-success-card {
                width: min(520px, 100%);
                padding: 42px 34px;
                background: #ffffff;
                border: 1px solid #e2e8f0;
                border-radius: 8px;
                box-shadow: 0 14px 36px rgba(15, 23, 42, 0.07);
                text-align: center;
            }

            .teacher-success-icon {
                width: 72px;
                height: 72px;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                color: #ffffff;
                background: linear-gradient(135deg, #059669, #0891b2);
                border-radius: 50%;
                margin-bottom: 18px;
            }

            .teacher-success-card h1 {
                margin: 0 0 10px;
                color: #0f172a;
                font-size: 24px;
                font-weight: 850;
            }

            .teacher-success-card p {
                margin: 0;
                color: #64748b;
                font-size: 14px;
                line-height: 1.7;
            }

            .teacher-success-actions {
                display: flex;
                justify-content: center;
                flex-wrap: wrap;
                gap: 10px;
                margin-top: 26px;
            }

            @media (max-width: 940px) {
                .teacher-register-page {
                    grid-template-columns: 1fr;
                }

                .teacher-register-side {
                    padding: 28px 22px;
                }

                .teacher-side-steps {
                    grid-template-columns: repeat(2, minmax(0, 1fr));
                    margin-top: 12px;
                }
            }

            @media (max-width: 640px) {
                .teacher-register-main {
                    padding: 18px 12px;
                }

                .teacher-register-card {
                    padding: 20px;
                }

                .teacher-form-grid,
                .teacher-review-list,
                .teacher-side-steps {
                    grid-template-columns: 1fr;
                }

                .teacher-inline-control {
                    grid-template-columns: 1fr;
                }

                .teacher-form-actions {
                    flex-direction: column;
                }

                .teacher-form-actions span,
                .teacher-form-actions button {
                    width: 100%;
                }
            }
        `}</style>
    );
}
