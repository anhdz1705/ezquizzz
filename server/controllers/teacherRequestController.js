const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const fs = require('fs/promises');
const path = require('path');
const db = require('../db');
const {
    sendTeacherApprovalEmail,
    sendTeacherRejectionEmail,
    sendTeacherVerificationCodeEmail,
    sendTeacherRequestReceivedEmail,
    sendTeacherMoreInfoEmail,
} = require('../mailer');
const { addTeacherRequestClient, broadcastTeacherRequestsChanged } = require('../realtime');
const { safeCreateNotification, safeNotifyAdmins } = require('../utils/notifications');

const FRONTEND_URL = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/+$/, '');
const TEACHER_LOGIN_URL = process.env.TEACHER_LOGIN_URL || `${FRONTEND_URL}/teacher/login`;
const PASSWORD_SETUP_TOKEN_TTL_MINUTES = Number(process.env.TEACHER_PASSWORD_SETUP_TOKEN_TTL_MINUTES || 24 * 60);
const OTP_TTL_MINUTES = Number(process.env.TEACHER_VERIFICATION_OTP_TTL_MINUTES || 10);
const MAX_EVIDENCE_SIZE = 5 * 1024 * 1024;
const REQUIRED_EVIDENCE_SCORE = 20;
const EVIDENCE_DIR = path.join(__dirname, '..', 'uploads', 'teacher-evidence');

function getPublicAvatarUrl(req, avatarUrl) {
    if (!avatarUrl) return null;
    if (/^https?:\/\//i.test(avatarUrl)) return avatarUrl;
    const baseUrl = req ? `${req.protocol}://${req.get('host')}` : '';
    return baseUrl ? `${baseUrl}${avatarUrl}` : avatarUrl;
}

const PERSONAL_EMAIL_DOMAINS = new Set([
    'gmail.com',
    'googlemail.com',
    'yahoo.com',
    'yahoo.com.vn',
    'outlook.com',
    'hotmail.com',
    'live.com',
    'icloud.com',
    'me.com',
    'aol.com',
    'proton.me',
    'protonmail.com',
]);

const ACADEMIC_DEGREES = new Set([
    'Cử nhân',
    'Kỹ sư',
    'Thạc sĩ',
    'Tiến sĩ',
    'Phó Giáo sư',
    'Giáo sư',
    'Khác',
]);

const TEACHER_POSITIONS = new Set([
    'Giảng viên',
    'Trợ giảng',
    'Giảng viên thỉnh giảng',
    'Cán bộ đào tạo',
    'Trưởng bộ môn',
    'Khác',
]);

const ACTIONABLE_STATUSES = new Set(['pending', 'under_review', 'need_more_info']);
const REQUEST_STATUSES = new Set(['pending', 'under_review', 'need_more_info', 'approved', 'rejected']);
const VERIFICATION_LEVELS = new Set(['high', 'medium', 'low']);

const ALLOWED_EVIDENCE_TYPES = {
    'application/pdf': '.pdf',
    'image/jpeg': '.jpg',
    'image/jpg': '.jpg',
    'image/png': '.png',
};

const ALLOWED_EVIDENCE_EXTENSIONS = new Set(['.pdf', '.jpg', '.jpeg', '.png']);

function clean(value) {
    return typeof value === 'string' ? value.trim() : value;
}

function cleanLower(value) {
    return clean(value)?.toLowerCase();
}

function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email || '');
}

function getEmailDomain(email) {
    return cleanLower(email)?.split('@')[1] || '';
}

function isPersonalEmailDomain(domain) {
    return PERSONAL_EMAIL_DOMAINS.has(cleanLower(domain));
}

function isEducationDomain(domain) {
    const value = cleanLower(domain);
    return value.endsWith('.edu.vn') || value.endsWith('.edu');
}

function parseBoolean(value) {
    if (typeof value === 'boolean') return value;
    return ['true', '1', 'yes', 'on'].includes(String(value || '').toLowerCase());
}

function hashVerificationCode(email, code) {
    const salt = process.env.JWT_SECRET || 'ezquizzz-teacher-verification';
    return crypto
        .createHash('sha256')
        .update(`${cleanLower(email)}:${String(code).trim()}:${salt}`)
        .digest('hex');
}

function generateOtp() {
    return crypto.randomInt(100000, 1000000).toString();
}

async function readRequestBody(req, maxBytes) {
    const chunks = [];
    let size = 0;

    for await (const chunk of req) {
        size += chunk.length;
        if (size > maxBytes) {
            const error = new Error('Dung lượng tài liệu minh chứng tối đa là 5MB.');
            error.statusCode = 413;
            throw error;
        }
        chunks.push(chunk);
    }

    return Buffer.concat(chunks);
}

function parseMultipartBody(buffer, boundary) {
    const body = buffer.toString('latin1');
    const parts = body.split(`--${boundary}`);
    const fields = {};
    let file = null;

    parts.forEach((part) => {
        if (!part || part === '--\r\n' || part === '--') return;
        const headerEnd = part.indexOf('\r\n\r\n');
        if (headerEnd === -1) return;

        const rawHeaders = part.slice(0, headerEnd);
        let content = part.slice(headerEnd + 4);
        if (content.endsWith('\r\n')) content = content.slice(0, -2);
        if (content.endsWith('--')) content = content.slice(0, -2);

        const nameMatch = rawHeaders.match(/name="([^"]+)"/);
        if (!nameMatch) return;

        const fieldName = nameMatch[1];
        const fileNameMatch = rawHeaders.match(/filename="([^"]*)"/);
        const typeMatch = rawHeaders.match(/Content-Type:\s*([^\r\n]+)/i);

        if (fileNameMatch && fileNameMatch[1]) {
            file = {
                fieldName,
                originalName: Buffer.from(fileNameMatch[1], 'latin1').toString('utf8'),
                mimeType: typeMatch?.[1]?.trim().toLowerCase() || 'application/octet-stream',
                buffer: Buffer.from(content, 'latin1'),
            };
        } else {
            fields[fieldName] = Buffer.from(content, 'latin1').toString('utf8').trim();
        }
    });

    return { fields, file };
}

async function parseSubmissionPayload(req) {
    const contentType = req.headers['content-type'] || '';
    if (!contentType.toLowerCase().includes('multipart/form-data')) {
        return { fields: req.body || {}, file: null };
    }

    const boundary = contentType.match(/boundary=(?:"([^"]+)"|([^;]+))/i)?.[1]
        || contentType.match(/boundary=(?:"([^"]+)"|([^;]+))/i)?.[2];

    if (!boundary) {
        const error = new Error('Thiếu multipart boundary.');
        error.statusCode = 400;
        throw error;
    }

    const body = await readRequestBody(req, MAX_EVIDENCE_SIZE + 256 * 1024);
    return parseMultipartBody(body, boundary);
}

function sanitizeFilename(value = 'evidence') {
    return path
        .basename(value, path.extname(value))
        .replace(/[^a-zA-Z0-9_-]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 60) || 'evidence';
}

async function saveEvidenceFile(file) {
    if (!file) return null;
    if (file.fieldName !== 'evidenceFile') {
        const error = new Error('Trường upload tài liệu không hợp lệ.');
        error.statusCode = 400;
        throw error;
    }

    if (file.buffer.length > MAX_EVIDENCE_SIZE) {
        const error = new Error('Dung lượng tài liệu minh chứng tối đa là 5MB.');
        error.statusCode = 413;
        throw error;
    }

    const originalExtension = path.extname(file.originalName || '').toLowerCase();
    const extension = ALLOWED_EVIDENCE_TYPES[file.mimeType] || originalExtension;
    if (!ALLOWED_EVIDENCE_TYPES[file.mimeType] && !ALLOWED_EVIDENCE_EXTENSIONS.has(originalExtension)) {
        const error = new Error('Tài liệu minh chứng chỉ hỗ trợ PDF, JPG, JPEG hoặc PNG.');
        error.statusCode = 400;
        throw error;
    }

    await fs.mkdir(EVIDENCE_DIR, { recursive: true });
    const filename = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}-${sanitizeFilename(file.originalName)}${extension}`;
    const filePath = path.join(EVIDENCE_DIR, filename);
    await fs.writeFile(filePath, file.buffer);

    return `/uploads/teacher-evidence/${filename}`;
}

function normalizeSubmissionBody(body = {}) {
    const workEmail = cleanLower(body.workEmail || body.work_email || body.email);
    const academicDegree = clean(body.academicDegree || body.academic_degree || body.degree || body.title);
    const position = clean(body.position || body.title || body.jobTitle);
    const teacherCode = clean(body.teacherCode || body.teacher_code || body.employee_id || body.employeeId);
    const institutionId = Number(body.institutionId || body.institution_id) || null;
    const institutionNameSnapshot = clean(body.institutionNameSnapshot || body.institution_name_snapshot);
    const institutionDomainSnapshot = cleanLower(body.institutionDomainSnapshot || body.institution_domain_snapshot);

    return {
        full_name: clean(body.fullName || body.full_name || body.name),
        phone: clean(body.phone),
        work_email: workEmail,
        email: workEmail,
        institution: clean(body.institution || institutionNameSnapshot || body.school),
        institution_id: institutionId,
        institution_name_snapshot: institutionNameSnapshot,
        institution_domain_snapshot: institutionDomainSnapshot,
        department: clean(body.department || body.subject),
        teacher_code: teacherCode,
        employee_id: teacherCode,
        academic_degree: academicDegree,
        position,
        title: position || academicDegree,
        teaching_fields: clean(body.teachingFields || body.teaching_fields || body.specialization),
        public_profile_url: clean(body.publicProfileUrl || body.public_profile_url),
        reason: clean(body.reason),
        commitment_accepted: parseBoolean(body.commitmentAccepted || body.commitment_accepted),
    };
}

function validateCommonSubmission(request, { strict = false } = {}) {
    const requiredFields = [
        ['full_name', 'Vui lòng nhập họ và tên.'],
        ['phone', 'Vui lòng nhập số điện thoại.'],
        ['work_email', 'Vui lòng nhập email công tác.'],
        ['institution', 'Vui lòng nhập trường hoặc đơn vị công tác.'],
        ['department', 'Vui lòng nhập khoa hoặc bộ môn.'],
    ];

    if (strict) {
        requiredFields.push(
            ['academic_degree', 'Vui lòng chọn trình độ chuyên môn.'],
            ['position', 'Vui lòng chọn vị trí công tác.'],
            ['teaching_fields', 'Vui lòng nhập lĩnh vực giảng dạy.'],
            ['reason', 'Vui lòng nhập lý do yêu cầu tài khoản giảng viên.']
        );
    } else {
        requiredFields.push(['title', 'Vui lòng nhập chức danh hoặc vị trí công tác.']);
    }

    const missing = requiredFields.find(([field]) => !request[field]);
    if (missing) return missing[1];

    if (!/^[\p{L}\s'.-]{2,}$/u.test(request.full_name)) {
        return 'Họ và tên không hợp lệ.';
    }
    if (!/^[0-9+\-\s()]{9,20}$/.test(request.phone || '')) {
        return 'Số điện thoại không hợp lệ.';
    }
    if (!isValidEmail(request.work_email)) {
        return 'Email công tác không hợp lệ.';
    }

    const domain = getEmailDomain(request.work_email);
    if (isPersonalEmailDomain(domain)) {
        return 'Vui lòng sử dụng email công tác, không dùng Gmail, Yahoo, Outlook, Hotmail hoặc email cá nhân phổ biến.';
    }

    if (strict && request.academic_degree && !ACADEMIC_DEGREES.has(request.academic_degree)) {
        return 'Trình độ chuyên môn không hợp lệ.';
    }
    if (strict && request.position && !TEACHER_POSITIONS.has(request.position)) {
        return 'Vị trí công tác không hợp lệ.';
    }
    if (strict && request.reason.length < 10) {
        return 'Lý do yêu cầu cần có ít nhất 10 ký tự.';
    }
    if (strict && !request.commitment_accepted) {
        return 'Vui lòng xác nhận cam kết thông tin hồ sơ.';
    }
    if (request.public_profile_url && !/^https?:\/\/\S+\.\S+/i.test(request.public_profile_url)) {
        return 'Link hồ sơ công khai không hợp lệ.';
    }

    return null;
}

async function getDomainInfo(domain) {
    const value = cleanLower(domain);
    const [domainRows] = await db.query(
        `SELECT institution_name, domain, status
         FROM institution_domains
         WHERE LOWER(domain) = ?
         LIMIT 1`,
        [value]
    ).catch(() => [[]]);
    const [institutionRows] = await db.query(
        `SELECT name AS institution_name, email_domain AS domain, status
         FROM education_institutions
         WHERE LOWER(email_domain) = ? AND status = 'active'
         LIMIT 1`,
        [value]
    ).catch(() => [[]]);

    const matched = domainRows[0] || institutionRows[0] || null;
    const recognized = !!matched && matched.status === 'active';
    const educationDomain = isEducationDomain(value);

    return {
        domain: value,
        matched,
        recognized: recognized || educationDomain,
        domainStatus: recognized || educationDomain ? 'recognized' : 'unrecognized',
        institutionName: matched?.institution_name || null,
        source: recognized ? 'institution_domains' : educationDomain ? 'education_domain' : 'unrecognized',
    };
}

async function getActiveInstitution(institutionId) {
    if (!institutionId) return null;
    const [rows] = await db.query(
        `SELECT id, name, short_name, type, province, website, email_domain, status
         FROM education_institutions
         WHERE id = ? AND status = 'active'
         LIMIT 1`,
        [institutionId]
    );
    return rows[0] || null;
}

async function isEmailVerified(email) {
    const [rows] = await db.query(
        `SELECT id
         FROM teacher_email_verifications
         WHERE email = ? AND verified = TRUE
         ORDER BY created_at DESC
         LIMIT 1`,
        [cleanLower(email)]
    );
    return rows.length > 0;
}

function getVerificationLevel(score) {
    if (score >= 80) return 'high';
    if (score >= 50) return 'medium';
    return 'low';
}

function getDomainComparison(email, institutionDomain) {
    if (!isValidEmail(email)) {
        return {
            status: 'invalid_email',
            emailDomain: '',
            institutionDomain: cleanLower(institutionDomain) || '',
        };
    }

    const emailDomain = getEmailDomain(email);
    const institutionDomains = String(institutionDomain || '')
        .toLowerCase()
        .split(/[,\s;]+/)
        .map((item) => item.trim())
        .filter(Boolean);

    if (!institutionDomains.length) {
        return { status: 'unknown', emailDomain, institutionDomain: '' };
    }

    return {
        status: institutionDomains.includes(emailDomain) ? 'matched' : 'mismatched',
        emailDomain,
        institutionDomain: institutionDomains.join(', '),
    };
}

function buildSelectedInstitution(row = {}) {
    const id = row.selected_institution_id || row.institution_id;
    if (!id) return null;

    return {
        id,
        name: row.selected_institution_name || row.institution_name_snapshot || row.institution,
        shortName: row.selected_institution_short_name || row.selected_institution_shortName || null,
        type: row.selected_institution_type || null,
        province: row.selected_institution_province || null,
        website: row.selected_institution_website || null,
        emailDomain: row.selected_institution_email_domain || row.institution_domain_snapshot || null,
        email_domain: row.selected_institution_email_domain || row.institution_domain_snapshot || null,
        status: row.selected_institution_status || null,
    };
}

function getVerificationRecommendation(score, items) {
    const failedKeys = new Set(items.filter((item) => !item.passed).map((item) => item.key));
    if (score >= 80) {
        return 'Hồ sơ có độ tin cậy cao, admin nên đối chiếu nhanh minh chứng trước khi duyệt.';
    }
    if (score >= 50) {
        if (failedKeys.has('domain_match')) {
            return 'Hồ sơ có độ tin cậy trung bình, nên kiểm tra kỹ domain email và minh chứng trước khi duyệt.';
        }
        return 'Hồ sơ có độ tin cậy trung bình, admin nên xem minh chứng và ghi chú trước khi quyết định.';
    }
    return 'Hồ sơ có độ tin cậy thấp, nên yêu cầu bổ sung minh chứng hoặc link hồ sơ công khai trước khi duyệt.';
}

function calculateTeacherVerificationScore({
    request = {},
    emailVerified,
    evidenceFileUrl,
    selectedInstitution,
    domainMatchStatus,
} = {}) {
    const workEmail = request.work_email || request.workEmail || request.email || '';
    const institution = selectedInstitution || buildSelectedInstitution(request);
    const institutionDomain = cleanLower(
        institution?.email_domain
        || institution?.emailDomain
        || request.institution_domain_snapshot
        || request.institutionDomainSnapshot
    );
    const domainComparison = getDomainComparison(workEmail, institutionDomain);
    const finalDomainMatchStatus = domainMatchStatus || domainComparison.status;
    const finalEmailVerified = emailVerified !== undefined ? !!emailVerified : !!request.email_verified;
    const emailDomain = domainComparison.emailDomain || getEmailDomain(workEmail);
    const selectedActiveInstitution = !!institution?.id && (!institution.status || institution.status === 'active');
    const finalEvidenceFileUrl = evidenceFileUrl !== undefined
        ? evidenceFileUrl
        : (request.evidence_file_url || request.evidenceFileUrl || request.document_url);

    const items = [
        {
            key: 'email_verified',
            label: 'Email công tác đã xác minh OTP',
            passed: finalEmailVerified,
            points: finalEmailVerified ? 30 : 0,
            maxPoints: 30,
        },
        {
            key: 'non_personal_email',
            label: 'Email không thuộc domain cá nhân phổ biến',
            passed: !!emailDomain && !isPersonalEmailDomain(emailDomain),
            points: !!emailDomain && !isPersonalEmailDomain(emailDomain) ? 10 : 0,
            maxPoints: 10,
        },
        {
            key: 'selected_institution',
            label: 'Đã chọn cơ sở giáo dục từ danh sách',
            passed: selectedActiveInstitution,
            points: selectedActiveInstitution ? 10 : 0,
            maxPoints: 10,
        },
        {
            key: 'domain_match',
            label: 'Domain email khớp cơ sở giáo dục',
            passed: finalDomainMatchStatus === 'matched',
            points: finalDomainMatchStatus === 'matched' ? 20 : 0,
            maxPoints: 20,
        },
        {
            key: 'teacher_code',
            label: 'Có mã giảng viên',
            passed: !!(request.teacher_code || request.teacherCode || request.employee_id),
            points: request.teacher_code || request.teacherCode || request.employee_id ? 10 : 0,
            maxPoints: 10,
        },
        {
            key: 'evidence_file',
            label: 'Có file minh chứng',
            passed: !!finalEvidenceFileUrl,
            points: finalEvidenceFileUrl ? 20 : 0,
            maxPoints: 20,
        },
        {
            key: 'public_profile',
            label: 'Có link hồ sơ công khai',
            passed: !!(request.public_profile_url || request.publicProfileUrl),
            points: request.public_profile_url || request.publicProfileUrl ? 10 : 0,
            maxPoints: 10,
        },
    ];

    const rawScore = items.reduce((sum, item) => sum + item.points, 0);
    const score = Math.min(rawScore, 100);
    const level = getVerificationLevel(score);

    return {
        score,
        level,
        items,
        rawScore,
        domainMatchStatus: finalDomainMatchStatus,
        emailDomain,
        institutionDomain: domainComparison.institutionDomain || institutionDomain || '',
        recommendation: getVerificationRecommendation(score, items),
    };
}

function mapRequestRow(row = {}) {
    const workEmail = row.work_email || row.email;
    const academicDegree = row.academic_degree || row.title;
    const position = row.position || row.title;
    const teacherCode = row.teacher_code || row.employee_id;
    const createdAt = row.created_at || row.submitted_at;
    const adminNote = row.admin_note || row.review_note;
    const selectedInstitution = buildSelectedInstitution(row);
    const verificationBreakdown = calculateTeacherVerificationScore({
        request: { ...row, work_email: workEmail, academic_degree: academicDegree, position, teacher_code: teacherCode },
        selectedInstitution,
        emailVerified: !!row.email_verified,
        evidenceFileUrl: row.evidence_file_url,
    });

    return {
        ...row,
        email: workEmail,
        work_email: workEmail,
        academic_degree: academicDegree,
        position,
        teacher_code: teacherCode,
        verification_score: verificationBreakdown.score,
        verification_level: verificationBreakdown.level,
        email_verified: !!row.email_verified,
        commitment_accepted: !!row.commitment_accepted,
        created_at: createdAt,
        admin_note: adminNote,
        selectedInstitution,
        fullName: row.full_name,
        workEmail,
        academicDegree,
        teacherCode,
        teachingFields: row.teaching_fields,
        institutionDomain: row.institution_domain,
        institutionId: row.institution_id,
        institutionNameSnapshot: row.institution_name_snapshot,
        institutionDomainSnapshot: row.institution_domain_snapshot,
        institutionName: row.institution_name_snapshot || row.institution,
        emailVerified: !!row.email_verified,
        domainMatchStatus: verificationBreakdown.domainMatchStatus,
        emailDomain: verificationBreakdown.emailDomain,
        verificationScore: verificationBreakdown.score,
        verificationLevel: verificationBreakdown.level,
        verificationBreakdown,
        publicProfileUrl: row.public_profile_url,
        evidenceFileUrl: row.evidence_file_url,
        commitmentAccepted: !!row.commitment_accepted,
        adminNote,
        createdAt,
        updatedAt: row.updated_at,
        teacherAvatar: row.teacher_avatar || null,
    };
}

function getRequestEmail(request) {
    return request.work_email || request.email;
}

function getRequestPosition(request) {
    return request.position || request.title || request.academic_degree || 'Giảng viên';
}

function getRequestTeacherCode(request) {
    return request.teacher_code || request.employee_id || null;
}

async function writeActivity(connection, req, action, targetType, targetId, details = {}) {
    await connection.query(
        `INSERT INTO activity_logs (user_id, action, target_type, target_id, details, ip_address, user_agent)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
            req.user?.id || null,
            action,
            targetType,
            targetId || null,
            JSON.stringify(details),
            req.ip || null,
            req.get('user-agent')?.slice(0, 500) || null,
        ]
    );
}

async function logEmailActivity(req, action, requestId, details = {}) {
    try {
        await db.query(
            `INSERT INTO activity_logs (user_id, action, target_type, target_id, details, ip_address, user_agent)
             VALUES (?, ?, 'teacher_request', ?, ?, ?, ?)`,
            [
                req.user?.id || null,
                action,
                requestId,
                JSON.stringify(details),
                req.ip || null,
                req.get('user-agent')?.slice(0, 500) || null,
            ]
        );
    } catch (error) {
        console.error('Email activity log error:', error.message);
    }
}

async function createPasswordSetupLink(connection, userId) {
    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + PASSWORD_SETUP_TOKEN_TTL_MINUTES * 60 * 1000);
    await connection.query(
        'UPDATE users SET reset_token = ?, reset_token_expiry = ? WHERE id = ?',
        [token, expiresAt, userId]
    );
    return `${FRONTEND_URL}/reset-password?token=${token}`;
}

async function sendApprovalEmail({ request, setPasswordUrl }) {
    return sendTeacherApprovalEmail({
        toEmail: getRequestEmail(request),
        fullName: request.full_name,
        setPasswordUrl,
        loginUrl: TEACHER_LOGIN_URL,
        institution: request.institution,
        department: request.department,
        title: getRequestPosition(request),
    });
}

async function sendRejectionEmail({ request, reviewNote }) {
    return sendTeacherRejectionEmail({
        toEmail: getRequestEmail(request),
        fullName: request.full_name,
        reviewNote,
        institution: request.institution,
        department: request.department,
        title: getRequestPosition(request),
    });
}

async function getTeacherRequestActivities(requestId) {
    try {
        const [rows] = await db.query(
            `SELECT al.id, al.action, al.details, al.created_at, u.name AS actor_name
             FROM activity_logs al
             LEFT JOIN users u ON u.id = al.user_id
             WHERE al.target_type = 'teacher_request' AND al.target_id = ?
             ORDER BY al.created_at DESC
             LIMIT 20`,
            [requestId]
        );

        return rows.map((row) => ({
            id: row.id,
            action: row.action,
            actorName: row.actor_name,
            details: row.details,
            createdAt: row.created_at,
        }));
    } catch (error) {
        console.error('Teacher request activity query error:', error.message);
        return [];
    }
}

async function handleSubmitRequest(req, res, next, { strict = false } = {}) {
    try {
        const { fields, file } = await parseSubmissionPayload(req);
        const request = normalizeSubmissionBody(fields);
        const selectedInstitution = request.institution_id ? await getActiveInstitution(request.institution_id) : null;
        if (request.institution_id && !selectedInstitution) {
            return res.status(400).json({ message: 'Cơ sở giáo dục đã chọn không hợp lệ hoặc chưa được kích hoạt.' });
        }
        if (selectedInstitution) {
            request.institution = selectedInstitution.name;
            request.institution_name_snapshot = selectedInstitution.name;
            request.institution_domain_snapshot = cleanLower(selectedInstitution.email_domain);
        }

        const validationMessage = validateCommonSubmission(request, { strict });
        if (validationMessage) return res.status(400).json({ message: validationMessage });

        const domainInfo = await getDomainInfo(getEmailDomain(request.work_email));
        const emailVerified = await isEmailVerified(request.work_email);
        if (strict && !emailVerified) {
            return res.status(400).json({ message: 'Vui lòng xác minh email công tác trước khi gửi hồ sơ.' });
        }

        const [existingUsers] = await db.query('SELECT id FROM users WHERE email = ? LIMIT 1', [request.work_email]);
        if (existingUsers.length > 0) {
            return res.status(400).json({ message: 'Email này đã tồn tại trong hệ thống.' });
        }

        const [existingReqs] = await db.query(
            `SELECT id
             FROM teacher_requests
             WHERE (email = ? OR work_email = ?)
               AND status IN ('pending', 'under_review', 'need_more_info')
             LIMIT 1`,
            [request.work_email, request.work_email]
        );
        if (existingReqs.length > 0) {
            return res.status(400).json({ message: 'Bạn đã gửi hồ sơ trước đó, vui lòng chờ quản trị viên xử lý.' });
        }

        const evidenceFileUrl = file ? await saveEvidenceFile(file) : null;
        if (strict && !evidenceFileUrl && !request.public_profile_url) {
            return res.status(400).json({ message: 'Vui lòng upload tài liệu minh chứng hoặc nhập link hồ sơ công khai.' });
        }

        const verification = calculateTeacherVerificationScore({
            emailVerified,
            request,
            evidenceFileUrl,
            selectedInstitution,
        });
        const verificationScore = verification.score;
        const verificationLevel = verification.level;

        const [result] = await db.query(
            `INSERT INTO teacher_requests (
                full_name, email, work_email, phone, institution,
                institution_id, institution_name_snapshot, institution_domain_snapshot,
                department,
                title, academic_degree, position, teaching_fields,
                employee_id, teacher_code, institution_domain, email_verified,
                verification_score, verification_level, public_profile_url,
                evidence_file_url, reason, commitment_accepted, status,
                submitted_at, created_at, updated_at
             )
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', NOW(), NOW(), NOW())`,
            [
                request.full_name,
                request.work_email,
                request.work_email,
                request.phone || null,
                request.institution,
                request.institution_id || null,
                request.institution_name_snapshot || request.institution || null,
                request.institution_domain_snapshot || null,
                request.department,
                request.title,
                request.academic_degree || null,
                request.position || request.title,
                request.teaching_fields || null,
                request.employee_id || null,
                request.teacher_code || null,
                domainInfo.domain,
                emailVerified ? 1 : 0,
                verificationScore,
                verificationLevel,
                request.public_profile_url || null,
                evidenceFileUrl,
                request.reason || null,
                request.commitment_accepted ? 1 : 0,
            ]
        );

        broadcastTeacherRequestsChanged({ action: 'submitted', requestId: result.insertId });
        await safeNotifyAdmins({
            title: 'Hồ sơ xác minh giảng viên mới',
            message: `${request.full_name} từ ${request.institution} đang chờ duyệt hồ sơ giảng viên.`,
            type: 'system',
            link: '/admin/dashboard?tab=requests',
        });

        let emailSent = false;
        let emailError = null;
        try {
            await sendTeacherRequestReceivedEmail({
                toEmail: request.work_email,
                fullName: request.full_name,
                verificationScore,
                verificationLevel,
            });
            emailSent = true;
        } catch (mailError) {
            emailError = mailError.message;
            await logEmailActivity(req, 'teacher_request_received_email_failed', result.insertId, {
                email: request.work_email,
                error: mailError.message,
            });
        }

        res.status(201).json({
            success: true,
            message: 'Hồ sơ xác minh giảng viên của bạn đã được gửi thành công. Hệ thống sẽ kiểm tra thông tin và phản hồi qua email công tác trong thời gian sớm nhất.',
            requestId: result.insertId,
            verificationScore,
            verificationLevel,
            verificationBreakdown: verification,
            domainStatus: domainInfo.domainStatus,
            emailSent,
            emailError,
        });
    } catch (error) {
        next(error);
    }
}

exports.sendVerificationCode = async (req, res, next) => {
    try {
        const email = cleanLower(req.body?.email);
        if (!isValidEmail(email)) {
            return res.status(400).json({ message: 'Email công tác không hợp lệ.' });
        }

        const domain = getEmailDomain(email);
        if (isPersonalEmailDomain(domain)) {
            return res.status(400).json({ message: 'Vui lòng sử dụng email công tác, không dùng email cá nhân phổ biến.' });
        }

        const [existingUsers] = await db.query('SELECT id FROM users WHERE email = ? LIMIT 1', [email]);
        if (existingUsers.length > 0) {
            return res.status(400).json({ message: 'Email này đã tồn tại trong hệ thống.' });
        }

        const domainInfo = await getDomainInfo(domain);
        const code = generateOtp();
        const codeHash = hashVerificationCode(email, code);
        const expiresAt = new Date(Date.now() + OTP_TTL_MINUTES * 60 * 1000);

        await db.query(
            `INSERT INTO teacher_email_verifications (email, code, expires_at, verified, created_at)
             VALUES (?, ?, ?, FALSE, NOW())`,
            [email, codeHash, expiresAt]
        );

        await sendTeacherVerificationCodeEmail({
            toEmail: email,
            code,
            expiresInMinutes: OTP_TTL_MINUTES,
        });

        res.json({
            success: true,
            message: 'Mã xác minh đã được gửi đến email công tác.',
            domainStatus: domainInfo.domainStatus,
            institutionName: domainInfo.institutionName,
        });
    } catch (error) {
        next(error);
    }
};

exports.verifyEmail = async (req, res, next) => {
    try {
        const email = cleanLower(req.body?.email);
        const code = clean(req.body?.code);

        if (!isValidEmail(email) || !/^\d{6}$/.test(code || '')) {
            return res.status(400).json({ message: 'Email hoặc mã OTP không hợp lệ.' });
        }

        const codeHash = hashVerificationCode(email, code);
        const [rows] = await db.query(
            `SELECT id
             FROM teacher_email_verifications
             WHERE email = ? AND code = ? AND expires_at > NOW()
             ORDER BY created_at DESC
             LIMIT 1`,
            [email, codeHash]
        );

        if (!rows.length) {
            return res.status(400).json({ message: 'Mã OTP không đúng hoặc đã hết hạn.' });
        }

        await db.query(
            `UPDATE teacher_email_verifications
             SET verified = CASE WHEN id = ? THEN TRUE ELSE verified END
             WHERE email = ?`,
            [rows[0].id, email]
        );

        res.json({
            success: true,
            message: 'Email công tác đã được xác minh.',
        });
    } catch (error) {
        next(error);
    }
};

exports.submitRequest = (req, res, next) => handleSubmitRequest(req, res, next, { strict: false });

exports.submitVerificationRequest = (req, res, next) => handleSubmitRequest(req, res, next, { strict: true });

function toPublicRequestStatus(request) {
    return {
        id: request.id,
        fullName: request.full_name || request.fullName,
        workEmail: request.work_email || request.workEmail,
        phone: request.phone,
        institutionName: request.institutionName,
        institutionNameSnapshot: request.institutionNameSnapshot,
        department: request.department,
        teachingFields: request.teaching_fields || request.teachingFields,
        publicProfileUrl: request.public_profile_url || request.publicProfileUrl,
        evidenceFileUrl: request.evidence_file_url || request.evidenceFileUrl,
        reason: request.reason,
        status: request.status,
        adminNote: request.admin_note || request.adminNote,
        verificationScore: request.verificationScore,
        verificationLevel: request.verificationLevel,
        verificationBreakdown: request.verificationBreakdown,
        createdAt: request.createdAt || request.created_at,
        updatedAt: request.updatedAt || request.updated_at,
        teacherAvatar: request.teacherAvatar,
    };
}

exports.getRequestStatus = async (req, res, next) => {
    try {
        const authenticatedEmail = cleanLower(req.user?.email);
        const requestedEmail = cleanLower(req.query?.email || req.body?.email);
        if (!isValidEmail(authenticatedEmail)) {
            return res.status(401).json({ message: 'Phiên đăng nhập không có email hợp lệ.' });
        }
        if (requestedEmail && requestedEmail !== authenticatedEmail) {
            return res.status(403).json({ message: 'Bạn không có quyền xem hồ sơ của tài khoản khác.' });
        }

        const [rows] = await db.query(
            `
            SELECT tr.*,
                   COALESCE(tr.work_email, tr.email) AS work_email,
                   COALESCE(tr.academic_degree, tr.title) AS academic_degree,
                   COALESCE(tr.position, tr.title) AS position,
                   COALESCE(tr.teacher_code, tr.employee_id) AS teacher_code,
                   COALESCE(tr.admin_note, tr.review_note) AS admin_note,
                   COALESCE(tr.created_at, tr.submitted_at) AS created_at,
                   u.avatar AS teacher_avatar,
                   ei.id AS selected_institution_id,
                   ei.name AS selected_institution_name,
                   ei.short_name AS selected_institution_short_name,
                   ei.type AS selected_institution_type,
                   ei.province AS selected_institution_province,
                   ei.website AS selected_institution_website,
                   ei.email_domain AS selected_institution_email_domain,
                   ei.status AS selected_institution_status
            FROM teacher_requests tr
            LEFT JOIN education_institutions ei ON ei.id = tr.institution_id
            LEFT JOIN users u ON u.email = COALESCE(tr.work_email, tr.email)
            WHERE LOWER(COALESCE(tr.work_email, tr.email)) = ?
            ORDER BY COALESCE(tr.updated_at, tr.created_at, tr.submitted_at) DESC
            LIMIT 1
            `,
            [authenticatedEmail]
        );

        if (!rows.length) {
            return res.status(404).json({ message: 'Không tìm thấy hồ sơ xác minh theo email này.' });
        }

        const mapped = mapRequestRow(rows[0]);
        mapped.teacherAvatar = getPublicAvatarUrl(req, mapped.teacherAvatar);

        res.json({
            success: true,
            request: toPublicRequestStatus(mapped),
        });
    } catch (error) {
        next(error);
    }
};

exports.supplementRequest = async (req, res, next) => {
    const requestId = Number(req.params.id);
    let connection;

    try {
        if (!requestId) {
            return res.status(400).json({ message: 'Mã hồ sơ không hợp lệ.' });
        }

        const { fields, file } = await parseSubmissionPayload(req);
        const email = cleanLower(fields.workEmail || fields.work_email || fields.email);
        const phone = clean(fields.phone);
        const department = clean(fields.department);
        const teachingFields = clean(fields.teachingFields || fields.teaching_fields);
        const publicProfileUrl = clean(fields.publicProfileUrl || fields.public_profile_url);
        const reason = clean(fields.reason);
        const authenticatedEmail = cleanLower(req.user?.email);

        if (!isValidEmail(authenticatedEmail)) {
            return res.status(401).json({ message: 'Phiên đăng nhập không có email hợp lệ.' });
        }
        if (email && !isValidEmail(email)) {
            return res.status(400).json({ message: 'Email công tác không hợp lệ.' });
        }
        if (email && email !== authenticatedEmail) {
            return res.status(403).json({ message: 'Bạn không có quyền cập nhật hồ sơ của tài khoản khác.' });
        }
        if (phone && !/^[0-9+\-\s()]{9,20}$/.test(phone)) {
            return res.status(400).json({ message: 'Số điện thoại không hợp lệ.' });
        }
        if (publicProfileUrl && !/^https?:\/\/\S+\.\S+/i.test(publicProfileUrl)) {
            return res.status(400).json({ message: 'Link hồ sơ công khai không hợp lệ.' });
        }

        connection = await db.getConnection();
        await connection.beginTransaction();

        const [rows] = await connection.query(
            `SELECT tr.*,
                    ei.id AS selected_institution_id,
                    ei.name AS selected_institution_name,
                    ei.short_name AS selected_institution_short_name,
                    ei.type AS selected_institution_type,
                    ei.province AS selected_institution_province,
                    ei.website AS selected_institution_website,
                    ei.email_domain AS selected_institution_email_domain,
                    ei.status AS selected_institution_status
             FROM teacher_requests tr
             LEFT JOIN education_institutions ei ON ei.id = tr.institution_id
             WHERE tr.id = ?
               AND LOWER(COALESCE(tr.work_email, tr.email)) = ?
             FOR UPDATE`,
            [requestId, authenticatedEmail]
        );

        if (!rows.length) {
            await connection.rollback();
            return res.status(404).json({ message: 'Không tìm thấy hồ sơ xác minh.' });
        }

        const existing = rows[0];
        const existingEmail = cleanLower(getRequestEmail(existing));
        if (existing.status !== 'need_more_info') {
            await connection.rollback();
            return res.status(400).json({ message: 'Chỉ hồ sơ đang cần bổ sung mới được cập nhật.' });
        }

        const newEvidenceFileUrl = file ? await saveEvidenceFile(file) : null;
        const updatedRequest = {
            ...existing,
            phone: phone || existing.phone,
            department: department || existing.department,
            teaching_fields: teachingFields || existing.teaching_fields,
            public_profile_url: publicProfileUrl || existing.public_profile_url,
            reason: reason || existing.reason,
            evidence_file_url: newEvidenceFileUrl || existing.evidence_file_url,
        };
        const selectedInstitution = buildSelectedInstitution(existing);
        const verification = calculateTeacherVerificationScore({
            request: updatedRequest,
            selectedInstitution,
            emailVerified: !!existing.email_verified,
            evidenceFileUrl: updatedRequest.evidence_file_url,
        });

        await connection.query(
            `UPDATE teacher_requests
             SET phone = ?,
                 department = ?,
                 teaching_fields = ?,
                 public_profile_url = ?,
                 evidence_file_url = ?,
                 reason = ?,
                 verification_score = ?,
                 verification_level = ?,
                 status = 'pending',
                 updated_at = NOW()
             WHERE id = ?`,
            [
                updatedRequest.phone || null,
                updatedRequest.department || null,
                updatedRequest.teaching_fields || null,
                updatedRequest.public_profile_url || null,
                updatedRequest.evidence_file_url || null,
                updatedRequest.reason || null,
                verification.score,
                verification.level,
                requestId,
            ]
        );

        await writeActivity(connection, req, 'teacher_request_supplemented', 'teacher_request', requestId, {
            email: existingEmail,
            updatedFields: {
                phone: !!phone,
                department: !!department,
                teachingFields: !!teachingFields,
                publicProfileUrl: !!publicProfileUrl,
                reason: !!reason,
                evidenceFile: !!newEvidenceFileUrl,
            },
        });

        await connection.commit();
        broadcastTeacherRequestsChanged({ action: 'supplemented', requestId });
        await safeNotifyAdmins({
            title: 'Hồ sơ giảng viên đã được bổ sung',
            message: `${existing.full_name} đã cập nhật hồ sơ xác minh và chờ xét duyệt lại.`,
            type: 'system',
            link: '/admin/dashboard?tab=requests',
        });

        res.json({
            success: true,
            message: 'Hồ sơ đã được bổ sung và chuyển lại trạng thái chờ xét duyệt.',
            requestId,
            status: 'pending',
            verificationScore: verification.score,
            verificationLevel: verification.level,
            verificationBreakdown: verification,
        });
    } catch (error) {
        if (connection) await connection.rollback();
        next(error);
    } finally {
        if (connection) connection.release();
    }
};

exports.getAllRequests = async (req, res, next) => {
    try {
        const { status, verificationLevel, keyword } = req.query || {};
        const conditions = [];
        const values = [];

        if (status && REQUEST_STATUSES.has(status)) {
            conditions.push('tr.status = ?');
            values.push(status);
        }
        if (verificationLevel && VERIFICATION_LEVELS.has(verificationLevel)) {
            conditions.push('tr.verification_level = ?');
            values.push(verificationLevel);
        }
        if (keyword?.trim()) {
            const pattern = `%${keyword.trim()}%`;
            conditions.push(`(
                tr.full_name LIKE ?
                OR COALESCE(tr.work_email, tr.email) LIKE ?
                OR tr.institution LIKE ?
                OR tr.institution_name_snapshot LIKE ?
                OR tr.department LIKE ?
            )`);
            values.push(pattern, pattern, pattern, pattern, pattern);
        }

        const whereSql = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
        const [rows] = await db.query(
            `
            SELECT tr.*,
                   COALESCE(tr.work_email, tr.email) AS work_email,
                   COALESCE(tr.academic_degree, tr.title) AS academic_degree,
                   COALESCE(tr.position, tr.title) AS position,
                   COALESCE(tr.teacher_code, tr.employee_id) AS teacher_code,
                   COALESCE(tr.admin_note, tr.review_note) AS admin_note,
                   COALESCE(tr.created_at, tr.submitted_at) AS created_at,
                   reviewer.name AS reviewed_by_name,
                   teacher.status AS teacher_status,
                   ei.id AS selected_institution_id,
                   ei.name AS selected_institution_name,
                   ei.short_name AS selected_institution_short_name,
                   ei.type AS selected_institution_type,
                   ei.province AS selected_institution_province,
                   ei.website AS selected_institution_website,
                   ei.email_domain AS selected_institution_email_domain,
                   ei.status AS selected_institution_status
            FROM teacher_requests tr
            LEFT JOIN users reviewer ON reviewer.id = tr.reviewed_by
            LEFT JOIN users teacher ON teacher.id = tr.user_id
            LEFT JOIN education_institutions ei ON ei.id = tr.institution_id
            ${whereSql}
            ORDER BY FIELD(tr.status, 'pending', 'under_review', 'need_more_info', 'approved', 'rejected'),
                     COALESCE(tr.created_at, tr.submitted_at) DESC
            `,
            values
        );
        res.json(rows.map(row => {
            const mapped = mapRequestRow(row);
            mapped.teacherAvatar = getPublicAvatarUrl(req, mapped.teacherAvatar);
            return mapped;
        }));
    } catch (error) {
        next(error);
    }
};

exports.getRequestById = async (req, res, next) => {
    try {
        const [rows] = await db.query(
            `
            SELECT tr.*,
                   COALESCE(tr.work_email, tr.email) AS work_email,
                   COALESCE(tr.academic_degree, tr.title) AS academic_degree,
                   COALESCE(tr.position, tr.title) AS position,
                   COALESCE(tr.teacher_code, tr.employee_id) AS teacher_code,
                   COALESCE(tr.admin_note, tr.review_note) AS admin_note,
                   COALESCE(tr.created_at, tr.submitted_at) AS created_at,
                   reviewer.name AS reviewed_by_name,
                   teacher.status AS teacher_status,
                   teacher.avatar AS teacher_avatar,
                   ei.id AS selected_institution_id,
                   ei.name AS selected_institution_name,
                   ei.short_name AS selected_institution_short_name,
                   ei.type AS selected_institution_type,
                   ei.province AS selected_institution_province,
                   ei.website AS selected_institution_website,
                   ei.email_domain AS selected_institution_email_domain,
                   ei.status AS selected_institution_status
            FROM teacher_requests tr
            LEFT JOIN users reviewer ON reviewer.id = tr.reviewed_by
            LEFT JOIN users teacher ON teacher.id = tr.user_id
            LEFT JOIN education_institutions ei ON ei.id = tr.institution_id
            WHERE tr.id = ?
            LIMIT 1
            `,
            [req.params.id]
        );

        if (!rows.length) {
            return res.status(404).json({ message: 'Không tìm thấy hồ sơ giảng viên.' });
        }

        const request = mapRequestRow(rows[0]);
        request.teacherAvatar = getPublicAvatarUrl(req, request.teacherAvatar);
        const activityHistory = await getTeacherRequestActivities(req.params.id);
        let domainStatus = 'unrecognized';
        let recognizedInstitution = null;
        const institutionDomain = request.institution_domain_snapshot || request.institution_domain;
        if (institutionDomain) {
            const domainInfo = await getDomainInfo(institutionDomain);
            domainStatus = domainInfo.domainStatus;
            recognizedInstitution = domainInfo.institutionName;
        }

        res.json({
            success: true,
            data: {
                ...request,
                domainStatus,
                recognizedInstitution,
                domainMatchStatus: request.domainMatchStatus,
                verificationBreakdown: request.verificationBreakdown,
                activityHistory,
            },
        });
    } catch (error) {
        next(error);
    }
};

exports.streamRequests = (req, res) => {
    res.set({
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
    });
    res.flushHeaders?.();
    res.write('event: connected\ndata: {"success":true}\n\n');

    const removeClient = addTeacherRequestClient(res);
    const keepAlive = setInterval(() => {
        res.write(': ping\n\n');
    }, 25000);

    req.on('close', () => {
        clearInterval(keepAlive);
        removeClient();
    });
};

exports.approveRequest = async (req, res, next) => {
    const { id } = req.params;
    const note = clean(req.body?.adminNote || req.body?.admin_note || req.body?.review_note || req.body?.reason);
    let connection;

    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        const [reqRows] = await connection.query('SELECT * FROM teacher_requests WHERE id = ? FOR UPDATE', [id]);
        if (!reqRows.length) {
            await connection.rollback();
            return res.status(404).json({ message: 'Không tìm thấy hồ sơ.' });
        }

        const request = reqRows[0];
        if (!ACTIONABLE_STATUSES.has(request.status)) {
            await connection.rollback();
            return res.status(400).json({ message: 'Hồ sơ này đã được xử lý.' });
        }

        const requestEmail = getRequestEmail(request);
        const [existingUsers] = await connection.query(
            'SELECT id, role, status FROM users WHERE email = ? LIMIT 1',
            [requestEmail]
        );

        let teacherUserId;
        let createdUser = false;
        let setPasswordUrl = null;

        if (existingUsers.length) {
            const existing = existingUsers[0];
            if (existing.role !== 'teacher') {
                await connection.rollback();
                return res.status(409).json({ message: 'Email này đã thuộc về một tài khoản không phải giảng viên.' });
            }
            teacherUserId = existing.id;
            if (existing.status !== 'active') {
                await connection.query('UPDATE users SET status = "active" WHERE id = ?', [teacherUserId]);
            }
        } else {
            const randomPassword = crypto.randomBytes(48).toString('hex');
            const hashedPassword = await bcrypt.hash(randomPassword, 10);
            const [userResult] = await connection.query(
                `INSERT INTO users (name, email, password, role, status)
                 VALUES (?, ?, ?, 'teacher', 'active')`,
                [request.full_name, requestEmail, hashedPassword]
            );
            teacherUserId = userResult.insertId;
            createdUser = true;
            setPasswordUrl = await createPasswordSetupLink(connection, teacherUserId);
        }

        await connection.query(
            `INSERT INTO teacher_profiles (user_id, phone, institution, department, title, employee_id, specialization)
             VALUES (?, ?, ?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE
                phone = VALUES(phone),
                institution = VALUES(institution),
                department = VALUES(department),
                title = VALUES(title),
                employee_id = VALUES(employee_id),
                specialization = VALUES(specialization)`,
            [
                teacherUserId,
                request.phone || null,
                request.institution_name_snapshot || request.institution,
                request.department,
                getRequestPosition(request),
                getRequestTeacherCode(request),
                request.teaching_fields || null,
            ]
        );

        const finalNote = note || 'Đã xác minh thông tin và cấp quyền giảng viên.';
        await connection.query(
            `UPDATE teacher_requests
             SET status = 'approved',
                 user_id = ?,
                 admin_note = ?,
                 review_note = ?,
                 reviewed_by = ?,
                 reviewed_at = NOW(),
                 updated_at = NOW()
             WHERE id = ?`,
            [teacherUserId, finalNote, finalNote, req.user?.id || null, id]
        );

        await writeActivity(connection, req, 'teacher_request_approved', 'teacher_request', id, {
            teacherUserId,
            email: requestEmail,
            createdUser,
            verificationScore: request.verification_score,
            verificationLevel: request.verification_level,
        });

        await connection.commit();
        broadcastTeacherRequestsChanged({ action: 'approved', requestId: Number(id) });
        await safeCreateNotification(teacherUserId, {
            title: 'Hồ sơ giảng viên đã được duyệt',
            message: createdUser
                ? 'Tài khoản giảng viên của bạn đã được tạo. Vui lòng kiểm tra email để thiết lập mật khẩu.'
                : 'Tài khoản giảng viên của bạn đã được kích hoạt trên EZQuizzz.',
            type: 'success',
            link: '/teacher/dashboard?tab=profile',
        });

        let emailSent = false;
        let emailError = null;
        try {
            await sendApprovalEmail({
                request,
                setPasswordUrl,
            });
            emailSent = true;
            await logEmailActivity(req, 'teacher_approval_email_sent', id, { email: requestEmail });
        } catch (mailError) {
            emailError = mailError.message;
            await logEmailActivity(req, 'teacher_approval_email_failed', id, {
                email: requestEmail,
                error: mailError.message,
            });
        }

        const baseMessage = createdUser
            ? 'Đã duyệt hồ sơ và tạo tài khoản giảng viên.'
            : 'Đã duyệt hồ sơ và kích hoạt tài khoản giảng viên hiện có.';

        res.json({
            success: true,
            message: emailSent ? `${baseMessage} Email thông báo đã được gửi.` : baseMessage,
            passwordSetupRequired: createdUser,
            emailSent,
            emailError,
        });
    } catch (error) {
        if (connection) await connection.rollback();
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ message: 'Email này đã tồn tại trong hệ thống.' });
        }
        next(error);
    } finally {
        if (connection) connection.release();
    }
};

exports.rejectRequest = async (req, res, next) => {
    const { id } = req.params;
    const note = clean(req.body?.reason || req.body?.adminNote || req.body?.admin_note || req.body?.review_note);
    let connection;

    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        const [reqRows] = await connection.query('SELECT * FROM teacher_requests WHERE id = ? FOR UPDATE', [id]);
        if (!reqRows.length) {
            await connection.rollback();
            return res.status(404).json({ message: 'Không tìm thấy hồ sơ.' });
        }

        const request = reqRows[0];
        if (!ACTIONABLE_STATUSES.has(request.status)) {
            await connection.rollback();
            return res.status(400).json({ message: 'Hồ sơ này đã được xử lý.' });
        }

        const finalNote = note || 'Thông tin hồ sơ chưa đáp ứng điều kiện cấp tài khoản giảng viên.';
        await connection.query(
            `UPDATE teacher_requests
             SET status = 'rejected',
                 admin_note = ?,
                 review_note = ?,
                 reviewed_by = ?,
                 reviewed_at = NOW(),
                 updated_at = NOW()
             WHERE id = ?`,
            [finalNote, finalNote, req.user?.id || null, id]
        );

        await writeActivity(connection, req, 'teacher_request_rejected', 'teacher_request', id, {
            email: getRequestEmail(request),
            note: finalNote,
        });

        await connection.commit();
        broadcastTeacherRequestsChanged({ action: 'rejected', requestId: Number(id) });
        if (request.user_id) {
            await safeCreateNotification(request.user_id, {
                title: 'Hồ sơ giảng viên chưa được duyệt',
                message: finalNote,
                type: 'warning',
                link: '/teacher/register',
            });
        }

        let emailSent = false;
        let emailError = null;
        try {
            await sendRejectionEmail({ request, reviewNote: finalNote });
            emailSent = true;
            await logEmailActivity(req, 'teacher_rejection_email_sent', id, { email: getRequestEmail(request) });
        } catch (mailError) {
            emailError = mailError.message;
            await logEmailActivity(req, 'teacher_rejection_email_failed', id, {
                email: getRequestEmail(request),
                error: mailError.message,
            });
        }

        res.json({
            success: true,
            message: emailSent
                ? 'Đã từ chối hồ sơ và gửi email lý do cho người đăng ký.'
                : 'Đã từ chối hồ sơ nhưng email chưa gửi được.',
            emailSent,
            emailError,
        });
    } catch (error) {
        if (connection) await connection.rollback();
        next(error);
    } finally {
        if (connection) connection.release();
    }
};

exports.requestMoreInfo = async (req, res, next) => {
    const { id } = req.params;
    const note = clean(req.body?.adminNote || req.body?.admin_note || req.body?.reason || req.body?.review_note);
    let connection;

    try {
        if (!note) {
            return res.status(400).json({ message: 'Vui lòng nhập nội dung cần bổ sung.' });
        }

        connection = await db.getConnection();
        await connection.beginTransaction();

        const [reqRows] = await connection.query('SELECT * FROM teacher_requests WHERE id = ? FOR UPDATE', [id]);
        if (!reqRows.length) {
            await connection.rollback();
            return res.status(404).json({ message: 'Không tìm thấy hồ sơ.' });
        }

        const request = reqRows[0];
        if (!ACTIONABLE_STATUSES.has(request.status)) {
            await connection.rollback();
            return res.status(400).json({ message: 'Hồ sơ này đã được xử lý.' });
        }

        await connection.query(
            `UPDATE teacher_requests
             SET status = 'need_more_info',
                 admin_note = ?,
                 review_note = ?,
                 reviewed_by = ?,
                 reviewed_at = NOW(),
                 updated_at = NOW()
             WHERE id = ?`,
            [note, note, req.user?.id || null, id]
        );

        await writeActivity(connection, req, 'teacher_request_more_info_requested', 'teacher_request', id, {
            email: getRequestEmail(request),
            note,
        });

        await connection.commit();
        broadcastTeacherRequestsChanged({ action: 'need_more_info', requestId: Number(id) });
        if (request.user_id) {
            await safeCreateNotification(request.user_id, {
                title: 'Hồ sơ giảng viên cần bổ sung thông tin',
                message: note,
                type: 'warning',
                link: '/teacher/login',
            });
        }

        let emailSent = false;
        let emailError = null;
        try {
            await sendTeacherMoreInfoEmail({
                toEmail: getRequestEmail(request),
                fullName: request.full_name,
                adminNote: note,
                institution: request.institution,
                department: request.department,
                title: getRequestPosition(request),
            });
            emailSent = true;
            await logEmailActivity(req, 'teacher_more_info_email_sent', id, { email: getRequestEmail(request) });
        } catch (mailError) {
            emailError = mailError.message;
            await logEmailActivity(req, 'teacher_more_info_email_failed', id, {
                email: getRequestEmail(request),
                error: mailError.message,
            });
        }

        res.json({
            success: true,
            message: emailSent
                ? 'Đã yêu cầu bổ sung thông tin và gửi email cho người đăng ký.'
                : 'Đã chuyển hồ sơ sang trạng thái cần bổ sung nhưng email chưa gửi được.',
            emailSent,
            emailError,
        });
    } catch (error) {
        if (connection) await connection.rollback();
        next(error);
    } finally {
        if (connection) connection.release();
    }
};

exports.sendWelcomeEmail = async (req, res, next) => {
    const { id } = req.params;
    const resetPassword = req.body?.resetPassword !== false;

    try {
        const [rows] = await db.query(
            `SELECT tr.*, COALESCE(tr.work_email, tr.email) AS work_email, u.id AS teacher_user_id, u.email AS user_email
             FROM teacher_requests tr
             LEFT JOIN users u ON u.id = tr.user_id
             WHERE tr.id = ?
             LIMIT 1`,
            [id]
        );

        if (!rows.length) {
            return res.status(404).json({ message: 'Không tìm thấy hồ sơ.' });
        }

        const request = rows[0];
        if (request.status !== 'approved') {
            return res.status(400).json({ message: 'Chỉ có thể gửi email cho hồ sơ đã được duyệt.' });
        }

        if (!request.user_id) {
            return res.status(400).json({ message: 'Hồ sơ đã duyệt nhưng chưa liên kết với tài khoản giảng viên.' });
        }

        let setPasswordUrl = null;
        if (resetPassword) {
            await db.query('UPDATE users SET status = "active" WHERE id = ?', [request.user_id]);
            setPasswordUrl = await createPasswordSetupLink(db, request.user_id);
        }

        await sendApprovalEmail({ request, setPasswordUrl });
        await logEmailActivity(req, 'teacher_approval_email_resent', id, {
            email: getRequestEmail(request),
            resetPassword,
        });

        res.json({
            success: true,
            message: resetPassword
                ? 'Đã gửi email thiết lập mật khẩu cho giảng viên.'
                : 'Đã gửi email chào mừng cho giảng viên.',
            emailSent: true,
            passwordSetupRequired: resetPassword,
        });
    } catch (error) {
        await logEmailActivity(req, 'teacher_approval_email_failed', id, { error: error.message });
        next(error);
    }
};
