const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const db = require('../../infrastructure/database/pool');
const { sendResetEmail, sendEmailVerificationEmail } = require('../../infrastructure/email/mailer');
const authSessionService = require('./session.service');
const twoFactorService = require('./twoFactor.service');
const { logActivity } = require('../../shared/activityLog');
const { validatePassword } = require('../../shared/passwordPolicy');

const FRONTEND_URL = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/+$/, '');
const LOGIN_ROLES = new Set(['student', 'teacher', 'admin']);
const REFRESH_COOKIE_NAME = 'ezquizz_refresh';
const configuredEmailVerificationTtl = Number(process.env.EMAIL_VERIFICATION_TTL_HOURS || 24);
const EMAIL_VERIFICATION_TTL_HOURS = Number.isFinite(configuredEmailVerificationTtl)
    && configuredEmailVerificationTtl >= 1
    ? configuredEmailVerificationTtl
    : 24;

function normalizeEmail(email) {
    return String(email || '').trim().toLowerCase();
}

function normalizeRole(role) {
    return String(role || '').trim().toLowerCase();
}

function isValidEmail(email) {
    return email.length <= 255 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function createEmailVerificationToken() {
    if (process.env.NODE_ENV === 'test' && process.env.TEST_EMAIL_VERIFICATION_TOKEN) {
        return process.env.TEST_EMAIL_VERIFICATION_TOKEN;
    }
    return crypto.randomBytes(32).toString('hex');
}

function hashOneTimeToken(token) {
    return crypto.createHash('sha256').update(String(token || '')).digest('hex');
}

async function verifyAndConsumeExamBypassCode(user, candidateCode) {
    const cleanCode = String(candidateCode || '').trim();
    if (!user || user.role !== 'student' || !user.reset_token || !/^\d{6}$/.test(cleanCode)) {
        return { valid: false };
    }

    let parsed;
    try {
        parsed = JSON.parse(user.reset_token);
    } catch {
        return { valid: false };
    }

    if (!parsed || typeof parsed.h !== 'string' || typeof parsed.exp !== 'number') {
        return { valid: false };
    }

    if (Date.now() > parsed.exp) {
        return { valid: false, reason: 'expired' };
    }

    const candidateHash = hashOneTimeToken(cleanCode);
    const expectedBuf = Buffer.from(parsed.h, 'utf8');
    const actualBuf = Buffer.from(candidateHash, 'utf8');
    if (expectedBuf.length !== actualBuf.length || !crypto.timingSafeEqual(expectedBuf, actualBuf)) {
        return { valid: false };
    }

    const [updateResult] = await db.query(
        'UPDATE users SET reset_token = NULL, last_login_at = NOW() WHERE id = ? AND reset_token = ?',
        [user.id, user.reset_token]
    );
    if (!updateResult || updateResult.affectedRows !== 1) {
        return { valid: false };
    }

    return {
        valid: true,
        classId: parsed.cid || null,
        issuedBy: parsed.by || null,
    };
}

// SEC-001: mọi lý do đăng nhập thất bại phải trả về CÙNG một phản hồi. Trước bản
// vá, "Email khong ton tai" khác với "Mat khau khong chinh xac", và
// forgot-password trả 404 cho email lạ nhưng 200 cho email có thật — cả hai đều
// là oracle cho phép dò sạch danh sách email đã đăng ký.
const INVALID_CREDENTIALS_MESSAGE = 'Email hoặc mật khẩu không đúng.';

// Hash bcrypt của một chuỗi không ai dùng. So sánh với nó khi không tìm thấy tài
// khoản để thời gian phản hồi không tiết lộ email có tồn tại hay không (nhánh
// có tài khoản luôn tốn ~60-100ms cho bcrypt.compare).
const DUMMY_PASSWORD_HASH = '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy';

async function equalizeFailureTiming(password) {
    try {
        await bcrypt.compare(String(password || ''), DUMMY_PASSWORD_HASH);
    } catch {
        // Chỉ để cân bằng thời gian; lỗi ở đây không ảnh hưởng kết quả.
    }
}

function getEmailVerificationExpiry() {
    return new Date(Date.now() + EMAIL_VERIFICATION_TTL_HOURS * 60 * 60 * 1000);
}

async function deliverEmailVerification(email, token) {
    const verificationLink = `${FRONTEND_URL}/verify-email?token=${encodeURIComponent(token)}`;
    try {
        await sendEmailVerificationEmail(email, verificationLink);
        return true;
    } catch {
        return false;
    }
}

function getRefreshCookieOptions() {
    const requestedSameSite = String(process.env.COOKIE_SAME_SITE || '').trim().toLowerCase();
    const isCrossOriginProd = process.env.NODE_ENV === 'production' && !FRONTEND_URL.includes('localhost');
    const defaultSameSite = isCrossOriginProd ? 'none' : 'lax';
    const sameSite = ['lax', 'strict', 'none'].includes(requestedSameSite)
        ? requestedSameSite
        : defaultSameSite;
    const secure = process.env.NODE_ENV === 'production' || sameSite === 'none';

    return {
        httpOnly: true,
        secure,
        sameSite,
        maxAge: authSessionService.REFRESH_TOKEN_DAYS * 24 * 60 * 60 * 1000,
        path: '/api/auth',
    };
}

function setRefreshCookie(res, refreshToken) {
    res.cookie(REFRESH_COOKIE_NAME, refreshToken, getRefreshCookieOptions());
}

function clearRefreshCookie(res) {
    res.clearCookie(REFRESH_COOKIE_NAME, {
        ...getRefreshCookieOptions(),
        maxAge: undefined,
    });
}

function getCookie(req, name) {
    const cookieHeader = String(req.headers?.cookie || '');
    return cookieHeader
        .split(';')
        .map((part) => part.trim())
        .filter(Boolean)
        .reduce((value, part) => {
            if (value) return value;
            const index = part.indexOf('=');
            if (index === -1) return value;
            const key = part.slice(0, index).trim();
            if (key !== name) return value;
            try {
                return decodeURIComponent(part.slice(index + 1));
            } catch {
                return part.slice(index + 1);
            }
        }, null);
}

function formatAuthUser(user, extras = {}) {
    return {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        student_code: user.student_code || null,
        cohort_class: user.cohort_class || null,
        must_change_password: Boolean(user.must_change_password),
        avatar: user.avatar || null,
        provider: user.provider || 'local',
        emailVerified: Boolean(user.email_verified_at),
        ...extras,
    };
}

function isPublicRegistrationAllowed() {
    if (process.env.ALLOW_PUBLIC_REGISTRATION === 'false') return false;
    if (process.env.ALLOW_PUBLIC_REGISTRATION === 'true') return true;
    return process.env.NODE_ENV === 'test';
}

async function respondWithSession(req, res, user, options = {}) {
    const session = await authSessionService.issueAuthSession(user, {
        requestMetadata: authSessionService.getRequestMetadata(req),
        isExamBypass: Boolean(options.userExtras?.is_exam_bypass_session),
    });
    setRefreshCookie(res, session.refreshToken);
    return res.status(options.statusCode || 200).json({
        ...(options.message ? { message: options.message } : {}),
        token: session.accessToken,
        refreshToken: session.refreshToken,
        user: formatAuthUser(user, options.userExtras),
    });
}

exports.login = async (req, res, next) => {
    const rawIdentifier = String(req.body?.identifier || req.body?.email || '').trim();
    const email = normalizeEmail(rawIdentifier);
    const studentCode = rawIdentifier.toUpperCase();
    const requestedRole = normalizeRole(req.body?.role || 'student');
    const password = req.body?.password;
    const loginMode = req.body?.loginMode === 'bypass_code' ? 'bypass_code' : 'password';

    if (!LOGIN_ROLES.has(requestedRole)) {
        return res.status(400).json({ message: 'Loại tài khoản đăng nhập không hợp lệ.' });
    }

    try {
        const [rows] = await db.query(
            'SELECT * FROM users WHERE (LOWER(email) = ? OR UPPER(COALESCE(student_code, \'\')) = ?) LIMIT 1',
            [email, studentCode]
        );
        const user = rows[0];

        if (loginMode === 'bypass_code') {
            const invalidBypassMessage = 'Mã cứu hộ phòng thi không hợp lệ, đã hết hạn (15 phút) hoặc đã được sử dụng.';
            if (!user || user.role !== 'student' || requestedRole !== 'student') {
                await equalizeFailureTiming(password);
                return res.status(401).json({ message: invalidBypassMessage });
            }
            if (user.status === 'locked') {
                return res.status(403).json({ message: 'Tài khoản đã bị khóa. Vui lòng liên hệ quản trị viên.' });
            }
            if (user.status === 'inactive') {
                return res.status(403).json({ message: 'Tài khoản chưa được kích hoạt.' });
            }

            const bypassCheck = await verifyAndConsumeExamBypassCode(user, password);
            if (!bypassCheck.valid) {
                await equalizeFailureTiming(password);
                return res.status(401).json({ message: invalidBypassMessage });
            }

            await logActivity(req, 'student_exam_bypass_login', 'user', user.id, {
                class_id: bypassCheck.classId,
                issued_by: bypassCheck.issuedBy,
            });

            return respondWithSession(req, res, user, {
                message: 'Đăng nhập bằng Mã cứu hộ phòng thi thành công.',
                userExtras: {
                    must_change_password: false,
                    is_exam_bypass_session: true,
                },
            });
        }

        // SEC-001: bốn nhánh dưới đây đều là "không chứng minh được danh tính" —
        // email lạ, sai vai trò, tài khoản chỉ đăng nhập bằng Google, hoặc sai
        // mật khẩu. Chúng phải KHÔNG phân biệt được với nhau từ phía client, cả
        // về nội dung lẫn thời gian phản hồi.
        if (!user || user.role !== requestedRole || !user.password || user.provider === 'google') {
            await equalizeFailureTiming(password);
            return res.status(401).json({ message: INVALID_CREDENTIALS_MESSAGE });
        }

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            // Hỗ trợ thêm trường hợp sinh viên nhập trực tiếp Mã cứu hộ 6 số vào ô mật khẩu
            if (user.role === 'student' && /^\d{6}$/.test(String(password || '').trim()) && user.status === 'active') {
                const fallbackBypass = await verifyAndConsumeExamBypassCode(user, password);
                if (fallbackBypass.valid) {
                    await logActivity(req, 'student_exam_bypass_login', 'user', user.id, {
                        class_id: fallbackBypass.classId,
                        issued_by: fallbackBypass.issuedBy,
                    });
                    return respondWithSession(req, res, user, {
                        message: 'Đăng nhập bằng Mã cứu hộ phòng thi thành công.',
                        userExtras: {
                            must_change_password: false,
                            is_exam_bypass_session: true,
                        },
                    });
                }
            }
            return res.status(401).json({ message: INVALID_CREDENTIALS_MESSAGE });
        }

        // Chỉ sau khi mật khẩu ĐÚNG mới tiết lộ trạng thái tài khoản: người dùng
        // hợp lệ cần biết vì sao bị chặn, còn kẻ dò thì không học được gì.
        if (user.status === 'locked') {
            return res.status(403).json({ message: 'Tài khoản đã bị khóa. Vui lòng liên hệ quản trị viên.' });
        }
        if (user.status === 'inactive') {
            return res.status(403).json({ message: 'Tài khoản chưa được kích hoạt.' });
        }

        if (user.role === 'teacher' && !user.email_verified_at) {
            return res.status(403).json({
                code: 'EMAIL_VERIFICATION_REQUIRED',
                message: 'Vui lòng xác minh email trước khi đăng nhập Cổng Giảng viên.',
            });
        }

        if (user.role === 'admin') {
            const twoFactor = await twoFactorService.getConfiguration(user.id);
            if (twoFactor?.enabled_at) {
                return res.status(202).json({
                    requiresTwoFactor: true,
                    challengeToken: twoFactorService.createLoginChallenge(user),
                    message: 'Nhập mã xác thực từ ứng dụng TOTP.',
                });
            }
        }

        await db.query('UPDATE users SET last_login_at = NOW() WHERE id = ?', [user.id]);
        return respondWithSession(req, res, user);
    } catch (error) {
        next(error);
    }
};

exports.verifyAdminTwoFactorLogin = async (req, res) => {
    try {
        const challenge = twoFactorService.verifyLoginChallenge(req.body?.challengeToken);
        const [rows] = await db.query(
            `SELECT * FROM users
             WHERE id = ?
               AND role = 'admin'
               AND status = 'active'
               AND token_version = ?
             LIMIT 1`,
            [challenge.userId, challenge.tokenVersion]
        );
        const user = rows[0];
        if (!user) return res.status(401).json({ message: 'Phiên xác thực không hợp lệ.' });
        const valid = await twoFactorService.verifyAndConsume(user.id, req.body?.code);
        if (!valid) {
            return res.status(401).json({ message: 'Mã xác thực không hợp lệ hoặc đã được sử dụng.' });
        }
        await db.query('UPDATE users SET last_login_at = NOW() WHERE id = ?', [user.id]);
        return respondWithSession(req, res, user);
    } catch {
        return res.status(401).json({ message: 'Phiên xác thực đã hết hạn hoặc không hợp lệ.' });
    }
};

exports.getTwoFactorStatus = async (req, res, next) => {
    try {
        const configuration = await twoFactorService.getConfiguration(req.user.id);
        res.json({ success: true, enabled: !!configuration?.enabled_at });
    } catch (error) {
        next(error);
    }
};

exports.setupTwoFactor = async (req, res, next) => {
    try {
        const setup = await twoFactorService.beginSetup(req.user);
        await logActivity(req, 'admin_2fa_setup_started', 'user', req.user.id);
        res.json({ success: true, ...setup });
    } catch (error) {
        next(error);
    }
};

exports.enableTwoFactor = async (req, res, next) => {
    try {
        if (!await twoFactorService.enable(req.user.id, req.body?.code)) {
            return res.status(400).json({ message: 'Mã xác thực không hợp lệ.' });
        }
        await logActivity(req, 'admin_2fa_enabled', 'user', req.user.id);
        res.json({ success: true, message: 'Đã bật xác thực hai lớp.' });
    } catch (error) {
        next(error);
    }
};

exports.disableTwoFactor = async (req, res, next) => {
    try {
        if (!await twoFactorService.disable(req.user.id, req.body?.code)) {
            return res.status(400).json({ message: 'Mã xác thực không hợp lệ.' });
        }
        await logActivity(req, 'admin_2fa_disabled', 'user', req.user.id);
        res.json({ success: true, message: 'Đã tắt xác thực hai lớp.' });
    } catch (error) {
        next(error);
    }
};

exports.getSessions = async (req, res, next) => {
    try {
        const sessions = await authSessionService.listUserSessions(
            req.user.id,
            req.user.sessionId
        );
        res.json({ success: true, data: sessions });
    } catch (error) {
        next(error);
    }
};

exports.revokeSession = async (req, res, next) => {
    try {
        const affected = await authSessionService.revokeOwnedSession(
            req.user.id,
            req.params.id
        );
        if (!affected) return res.status(404).json({ message: 'Không tìm thấy phiên đăng nhập.' });
        if (req.params.id === req.user.sessionId) clearRefreshCookie(res);
        res.json({ success: true, revokedCurrentSession: req.params.id === req.user.sessionId });
    } catch (error) {
        next(error);
    }
};

exports.revokeOtherSessions = async (req, res, next) => {
    try {
        const revokedCount = await authSessionService.revokeOtherSessions(
            req.user.id,
            req.user.sessionId
        );
        res.json({ success: true, revokedCount });
    } catch (error) {
        next(error);
    }
};

exports.register = async (req, res, next) => {
    if (!isPublicRegistrationAllowed()) {
        return res.status(403).json({
            code: 'PUBLIC_REGISTRATION_DISABLED',
            message: 'Hệ thống khảo thí đại học không mở đăng ký tự do. Tài khoản giảng viên và sinh viên do Phòng Đào tạo & Khảo thí cấp phát.',
        });
    }
    const { password } = req.body || {};
    const name = String(req.body?.name || '').trim();
    const email = normalizeEmail(req.body?.email);
    const role = normalizeRole(req.body?.role || 'student');
    let connection;

    if (role !== 'student') {
        return res.status(400).json({
            message: 'Endpoint đăng ký công khai chỉ tạo tài khoản sinh viên.',
        });
    }
    if (!name || !email) {
        return res.status(400).json({ message: 'Vui lòng nhập đầy đủ họ tên và email.' });
    }
    const passwordCheck = validatePassword(password);
    if (!passwordCheck.valid) {
        return res.status(400).json({ message: passwordCheck.message });
    }

    try {
        const [existing] = await db.query('SELECT id FROM users WHERE email = ?', [email]);
        if (existing.length > 0) {
            return res.status(400).json({ message: 'Email này đã được sử dụng.' });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        connection = await db.getConnection();
        await connection.beginTransaction();

        const [result] = await connection.query(
            'INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)',
            [name, email, hashedPassword, 'student']
        );

        const user = {
            id: result.insertId,
            name,
            email,
            role: 'student',
            avatar: null,
            provider: 'local',
            token_version: 0,
            email_verified_at: null,
        };
        const session = await authSessionService.issueAuthSession(user, {
            connection,
            requestMetadata: authSessionService.getRequestMetadata(req),
        });

        await connection.commit();
        if (session.refreshToken) setRefreshCookie(res, session.refreshToken);
        return res.status(201).json({
            message: 'Đăng ký thành công',
            token: session.accessToken,
            user: formatAuthUser(user),
        });
    } catch (error) {
        if (connection) await connection.rollback();
        if (error.code === 'ER_DUP_ENTRY' || error.code === '23505') {
            return res.status(409).json({ message: 'Email này đã được sử dụng.' });
        }
        next(error);
    } finally {
        if (connection) connection.release();
    }
};

exports.registerTeacher = async (req, res, next) => {
    if (!isPublicRegistrationAllowed()) {
        return res.status(403).json({
            code: 'PUBLIC_REGISTRATION_DISABLED',
            message: 'Hệ thống khảo thí đại học không mở đăng ký tự do. Tài khoản giảng viên do Phòng Đào tạo & Khảo thí cấp phát.',
        });
    }
    const { password } = req.body || {};
    const name = String(req.body?.name || '').trim();
    const email = normalizeEmail(req.body?.email);
    let connection;

    if (!name || name.length > 100 || !isValidEmail(email)) {
        return res.status(400).json({
            message: 'Vui lòng nhập họ tên hợp lệ và email đúng định dạng.',
        });
    }
    const passwordCheck = validatePassword(password);
    if (!passwordCheck.valid) {
        return res.status(400).json({ message: passwordCheck.message });
    }

    try {
        const hashedPassword = await bcrypt.hash(password, 10);
        const verificationToken = createEmailVerificationToken();
        const verificationTokenHash = hashOneTimeToken(verificationToken);

        connection = await db.getConnection();
        await connection.beginTransaction();

        const [result] = await connection.query(
            `INSERT INTO users
                (name, email, password, role, email_verification_token_hash, email_verification_expires_at)
             VALUES (?, ?, ?, 'teacher', ?, ?)`,
            [
                name,
                email,
                hashedPassword,
                verificationTokenHash,
                getEmailVerificationExpiry(),
            ]
        );
        await connection.query(
            'INSERT INTO teacher_profiles (user_id) VALUES (?)',
            [result.insertId]
        );
        await connection.commit();

        const emailSent = await deliverEmailVerification(email, verificationToken);
        return res.status(201).json({
            message: emailSent
                ? 'Đăng ký thành công. Vui lòng kiểm tra email để xác minh tài khoản.'
                : 'Tài khoản đã được tạo. Vui lòng yêu cầu gửi lại email xác minh.',
            email,
            emailSent,
            requiresEmailVerification: true,
        });
    } catch (error) {
        if (connection) await connection.rollback();
        if (error.code === 'ER_DUP_ENTRY' || error.code === '23505') {
            return res.status(409).json({ message: 'Email này đã được sử dụng.' });
        }
        next(error);
    } finally {
        if (connection) connection.release();
    }
};

exports.verifyEmail = async (req, res, next) => {
    const token = String(req.body?.token || '').trim();
    let connection;

    if (!token || token.length > 512) {
        return res.status(400).json({ message: 'Mã xác minh email không hợp lệ.' });
    }

    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        const [rows] = await connection.query(
            `SELECT id, name, email, role, status, avatar, provider, token_version,
                    email_verified_at, email_verification_expires_at
             FROM users
             WHERE email_verification_token_hash = ?
             LIMIT 1
             FOR UPDATE`,
            [hashOneTimeToken(token)]
        );
        const user = rows[0];

        if (
            !user
            || user.role !== 'teacher'
            || user.email_verified_at
            || !user.email_verification_expires_at
            || new Date(user.email_verification_expires_at).getTime() <= Date.now()
        ) {
            await connection.rollback();
            return res.status(400).json({
                message: 'Liên kết xác minh không hợp lệ, đã hết hạn hoặc đã được sử dụng.',
            });
        }
        if (user.status !== 'active') {
            await connection.rollback();
            return res.status(403).json({ message: 'Tài khoản không còn hoạt động.' });
        }

        await connection.query(
            `UPDATE users
             SET email_verified_at = NOW(),
                 email_verification_token_hash = NULL,
                 email_verification_expires_at = NULL
             WHERE id = ?`,
            [user.id]
        );
        user.email_verified_at = new Date();

        const session = await authSessionService.issueAuthSession(user, {
            connection,
            requestMetadata: authSessionService.getRequestMetadata(req),
        });
        await connection.commit();

        setRefreshCookie(res, session.refreshToken);
        return res.json({
            message: 'Xác minh email thành công.',
            token: session.accessToken,
            user: formatAuthUser(user),
        });
    } catch (error) {
        if (connection) await connection.rollback();
        next(error);
    } finally {
        if (connection) connection.release();
    }
};

exports.resendEmailVerification = async (req, res, next) => {
    const email = normalizeEmail(req.body?.email);
    const genericResponse = {
        message: 'Nếu tài khoản hợp lệ và chưa xác minh, email mới sẽ được gửi.',
    };

    if (!isValidEmail(email)) {
        return res.status(400).json({ message: 'Email không hợp lệ.' });
    }

    try {
        const [rows] = await db.query(
            `SELECT id
             FROM users
             WHERE email = ?
               AND role = 'teacher'
               AND status = 'active'
               AND email_verified_at IS NULL
             LIMIT 1`,
            [email]
        );
        if (!rows[0]) return res.json(genericResponse);

        const verificationToken = createEmailVerificationToken();
        await db.query(
            `UPDATE users
             SET email_verification_token_hash = ?,
                 email_verification_expires_at = ?
             WHERE id = ? AND email_verified_at IS NULL`,
            [
                hashOneTimeToken(verificationToken),
                getEmailVerificationExpiry(),
                rows[0].id,
            ]
        );
        await deliverEmailVerification(email, verificationToken);
        return res.json(genericResponse);
    } catch (error) {
        next(error);
    }
};

exports.forgotPassword = async (req, res, next) => {
    const email = normalizeEmail(req.body?.email);
    // SEC-001: luôn trả cùng một phản hồi dù email có tồn tại hay không — trước
    // đây 404 với email lạ và 200 với email có thật là oracle dò tài khoản
    // không cần đăng nhập. Mẫu này lấy từ resendEmailVerification vốn đã đúng.
    const genericResponse = {
        message: 'Nếu email tồn tại trong hệ thống, liên kết đặt lại mật khẩu sẽ được gửi tới hộp thư của bạn.',
    };

    try {
        const [rows] = await db.query('SELECT * FROM users WHERE email = ?', [email]);
        const user = rows[0];
        if (!user) return res.json(genericResponse);

        const resetToken = crypto.randomBytes(32).toString('hex');
        // Rút từ 30 xuống 15 phút: cửa sổ khai thác hẹp hơn mà vẫn đủ cho người
        // dùng mở hộp thư.
        const tokenExpiry = new Date(Date.now() + 15 * 60000);

        // Chỉ băm mới được lưu; token bản rõ chỉ tồn tại trong email gửi đi.
        await db.query(
            'UPDATE users SET reset_token = NULL, reset_token_hash = ?, reset_token_expiry = ? WHERE id = ?',
            [hashOneTimeToken(resetToken), tokenExpiry, user.id]
        );

        const resetLink = `${FRONTEND_URL}/reset-password?token=${resetToken}`;
        try {
            await sendResetEmail(email, resetLink);
        } catch {
            // Không để lỗi gửi mail biến thành tín hiệu phân biệt email tồn tại.
        }

        res.json(genericResponse);
    } catch (error) {
        next(error);
    }
};

exports.resetPassword = async (req, res, next) => {
    const { token, newPassword } = req.body;
    let connection;

    // SEC-001: trước bản vá luồng này KHÔNG kiểm mật khẩu mới, nên đặt được mật
    // khẩu 1 ký tự và phá vỡ policy của mọi luồng khác.
    const passwordCheck = validatePassword(newPassword);
    if (!passwordCheck.valid) {
        return res.status(400).json({ message: passwordCheck.message });
    }

    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        const tokenHash = hashOneTimeToken(token);
        const [rows] = await connection.query(
            'SELECT id FROM users WHERE reset_token_hash = ? AND reset_token_expiry > NOW() LIMIT 1 FOR UPDATE',
            [tokenHash]
        );
        if (rows.length === 0) {
            await connection.rollback();
            return res.status(400).json({ message: 'Liên kết đã hết hạn hoặc không hợp lệ.' });
        }

        const hashedPassword = await bcrypt.hash(newPassword, 10);
        const [result] = await connection.query(
            `UPDATE users
             SET password = ?,
                 provider = CASE WHEN provider = 'google' THEN 'local' ELSE provider END,
                 token_version = token_version + 1,
                 must_change_password = FALSE,
                 reset_token = NULL,
                 reset_token_hash = NULL,
                 reset_token_expiry = NULL
             WHERE id = ? AND reset_token_hash = ? AND reset_token_expiry > NOW()`,
            [hashedPassword, rows[0].id, tokenHash]
        );

        if (result.affectedRows !== 1) {
            await connection.rollback();
            return res.status(400).json({ message: 'Liên kết đã hết hạn hoặc không hợp lệ.' });
        }

        await connection.query(
            'UPDATE class_enrollments SET initial_password = NULL WHERE student_id = ?',
            [rows[0].id]
        );
        await authSessionService.revokeUserSessions(rows[0].id, connection);
        await connection.commit();

        res.json({ message: 'Đặt lại mật khẩu thành công.' });
    } catch (error) {
        if (connection) await connection.rollback();
        next(error);
    } finally {
        if (connection) connection.release();
    }
};

function extractRefreshToken(req) {
    const fromCookie = getCookie(req, REFRESH_COOKIE_NAME);
    if (fromCookie) return fromCookie;
    const fromHeader = String(req.headers?.['x-refresh-token'] || '').trim();
    if (fromHeader) return fromHeader;
    const fromBody = String(req.body?.refreshToken || '').trim();
    if (fromBody) return fromBody;
    return null;
}

function extractBearerToken(req) {
    const authHeader = String(req.headers?.authorization || '').trim();
    if (!authHeader.toLowerCase().startsWith('bearer ')) return null;
    return authHeader.slice(7).trim() || null;
}

exports.refresh = async (req, res, next) => {
    try {
        const refreshToken = extractRefreshToken(req);
        let session;
        if (refreshToken) {
            try {
                session = await authSessionService.rotateRefreshSession(refreshToken, {
                    requestMetadata: authSessionService.getRequestMetadata(req),
                });
            } catch (refreshErr) {
                const bearerToken = extractBearerToken(req);
                if (bearerToken) {
                    session = await authSessionService.verifyAndRefreshFromAccessToken(bearerToken, {
                        requestMetadata: authSessionService.getRequestMetadata(req),
                    });
                } else {
                    throw refreshErr;
                }
            }
        } else {
            const bearerToken = extractBearerToken(req);
            session = await authSessionService.verifyAndRefreshFromAccessToken(bearerToken, {
                requestMetadata: authSessionService.getRequestMetadata(req),
            });
        }

        if (session.refreshToken) setRefreshCookie(res, session.refreshToken);
        return res.json({
            token: session.accessToken,
            ...(session.refreshToken ? { refreshToken: session.refreshToken } : {}),
            user: formatAuthUser(session.user),
        });
    } catch (error) {
        clearRefreshCookie(res);
        if (error.statusCode === 401 || error.statusCode === 403) {
            return res.status(error.statusCode).json({
                ...(error.code ? { code: error.code } : {}),
                message: error.message || 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.',
            });
        }
        next(error);
    }
};

exports.logout = async (req, res, next) => {
    try {
        const refreshToken = extractRefreshToken(req);
        await authSessionService.revokeRefreshToken(refreshToken);
        clearRefreshCookie(res);
        res.json({ success: true });
    } catch (error) {
        next(error);
    }
};

exports.changePassword = async (req, res, next) => {
    try {
        const userId = req.user.id;
        const { currentPassword, newPassword } = req.body;

        const [rows] = await db.query('SELECT * FROM users WHERE id = ? LIMIT 1', [userId]);
        const user = rows[0];
        if (!user || !user.password) {
            return res.status(404).json({ message: 'Người dùng không tồn tại.' });
        }

        const isMatch = await bcrypt.compare(currentPassword, user.password);
        if (!isMatch) {
            return res.status(400).json({ message: 'Mật khẩu hiện tại không chính xác.' });
        }

        const passwordPolicy = validatePassword(newPassword);
        if (!passwordPolicy.valid) {
            return res.status(400).json({ message: passwordPolicy.message });
        }

        const hashedPassword = await bcrypt.hash(newPassword, 10);
        await db.query(
            'UPDATE users SET password = ?, must_change_password = FALSE, updated_at = NOW() WHERE id = ?',
            [hashedPassword, userId]
        );
        await db.query(
            `UPDATE class_enrollments
             SET student_id = ?,
                 initial_password = NULL,
                 updated_at = CURRENT_TIMESTAMP
             WHERE student_id = ?
                OR LOWER(email) = LOWER(?)
                OR (
                    ? <> ''
                    AND LOWER(student_code) = LOWER(?)
                )`,
            [userId, userId, user.email || '', String(user.student_code || '').trim(), String(user.student_code || '').trim()]
        );

        if (req.user?.sessionId) {
            await authSessionService.revokeOtherSessions(userId, req.user.sessionId);
        }

        await logActivity(req, 'password_changed', 'user', userId, {
            reason: 'user_initiated_or_first_time',
        });

        res.json({
            success: true,
            message: 'Đổi mật khẩu thành công. Mật khẩu mới đã được kích hoạt.',
            must_change_password: false,
        });
    } catch (error) {
        next(error);
    }
};
