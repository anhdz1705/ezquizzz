const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const https = require('https');
const db = require('../db');
const { sendResetEmail, sendEmailVerificationEmail } = require('../mailer');
const { OAuth2Client } = require('google-auth-library');
const authSessionService = require('../services/authSessionService');

const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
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

function isVerifiedGoogleEmail(payload) {
    return payload?.email_verified === true || payload?.email_verified === 'true';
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
    return {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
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
        avatar: user.avatar || null,
        provider: user.provider || 'local',
        emailVerified: Boolean(user.email_verified_at),
        ...extras,
    };
}

async function respondWithSession(req, res, user, options = {}) {
    const session = await authSessionService.issueAuthSession(user, {
        requestMetadata: authSessionService.getRequestMetadata(req),
    });
    setRefreshCookie(res, session.refreshToken);
    return res.status(options.statusCode || 200).json({
        ...(options.message ? { message: options.message } : {}),
        token: session.accessToken,
        user: formatAuthUser(user, options.userExtras),
    });
}

async function getGooglePayload(credential) {
    if (!credential || typeof credential !== 'string') {
        throw new Error('Google credential is missing');
    }

    if (credential.split('.').length === 3) {
        const ticket = await client.verifyIdToken({
            idToken: credential,
            audience: process.env.GOOGLE_CLIENT_ID,
        });
        return ticket.getPayload();
    }

    return new Promise((resolve, reject) => {
        const request = https.request('https://www.googleapis.com/oauth2/v3/userinfo', {
            headers: { Authorization: `Bearer ${credential}` },
        }, (response) => {
            let data = '';
            response.on('data', (chunk) => { data += chunk; });
            response.on('end', () => {
                if (response.statusCode !== 200) {
                    reject(new Error('Google token is invalid'));
                    return;
                }

                try {
                    resolve(JSON.parse(data));
                } catch {
                    reject(new Error('Google profile is invalid'));
                }
            });
        });
        request.on('error', reject);
        request.end();
    });
}

exports.login = async (req, res, next) => {
    const email = normalizeEmail(req.body?.email);
    const requestedRole = normalizeRole(req.body?.role || 'student');
    const password = req.body?.password;

    if (!LOGIN_ROLES.has(requestedRole)) {
        return res.status(400).json({ message: 'Loai tai khoan dang nhap khong hop le.' });
    }

    try {
        const [rows] = await db.query('SELECT * FROM users WHERE email = ?', [email]);
        if (rows.length === 0) {
            return res.status(401).json({ message: 'Email khong ton tai.' });
        }

        const user = rows[0];
        if (user.role !== requestedRole) {
            return res.status(401).json({ message: 'Email hoac mat khau khong dung voi loai tai khoan nay.' });
        }
        if (user.status === 'locked') {
            return res.status(403).json({ message: 'Tai khoan da bi khoa. Vui long lien he quan tri vien.' });
        }
        if (user.status === 'inactive') {
            return res.status(403).json({ message: 'Tai khoan chua duoc kich hoat.' });
        }
        if (!user.password || user.provider === 'google') {
            return res.status(401).json({
                message: 'Tai khoan nay chua thiet lap mat khau dang nhap bang email. Vui long dung Google hoac dat lai mat khau.',
            });
        }

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(401).json({ message: 'Mat khau khong chinh xac.' });
        }

        if (user.role === 'teacher' && !user.email_verified_at) {
            return res.status(403).json({
                code: 'EMAIL_VERIFICATION_REQUIRED',
                message: 'Vui long xac minh email truoc khi dang nhap Teacher Portal.',
            });
        }

        await db.query('UPDATE users SET last_login_at = NOW() WHERE id = ?', [user.id]);
        return respondWithSession(req, res, user);
    } catch (error) {
        next(error);
    }
};

exports.googleLogin = async (req, res) => {
    const { credential } = req.body || {};
    try {
        const payload = await getGooglePayload(credential);
        const email = normalizeEmail(payload?.email);
        const googleId = String(payload?.sub || '').trim();

        if (!email || !googleId || !isVerifiedGoogleEmail(payload)) {
            return res.status(401).json({ message: 'Tai khoan Google chua duoc xac thuc email.' });
        }

        const [googleUsers] = await db.query('SELECT * FROM users WHERE google_id = ? LIMIT 1', [googleId]);
        const [emailUsers] = await db.query('SELECT * FROM users WHERE email = ? LIMIT 1', [email]);

        if (googleUsers.length > 0 && emailUsers.length > 0 && googleUsers[0].id !== emailUsers[0].id) {
            return res.status(409).json({ message: 'Google account is linked to another user.' });
        }

        let user = googleUsers[0] || emailUsers[0];
        if (user && user.google_id && user.google_id !== googleId) {
            return res.status(409).json({ message: 'Email is linked to another Google account.' });
        }

        if (user && user.role !== 'student') {
            return res.status(403).json({ message: 'Dang nhap Google hien chi danh cho tai khoan Hoc vien.' });
        }

        if (!user) {
            const [result] = await db.query(
                `INSERT INTO users
                    (name, email, password, role, provider, google_id, email_verified_at)
                 VALUES (?, ?, NULL, ?, ?, ?, NOW())`,
                [payload.name || email.split('@')[0], email, 'student', 'google', googleId]
            );
            user = {
                id: result.insertId,
                name: payload.name || email.split('@')[0],
                email,
                password: null,
                role: 'student',
                provider: 'google',
                google_id: googleId,
                status: 'active',
                avatar: null,
                token_version: 0,
                email_verified_at: new Date(),
            };
        } else if (user.provider === 'google' || !user.password) {
            await db.query(
                'UPDATE users SET google_id = ?, provider = ?, password = NULL WHERE id = ?',
                [googleId, 'google', user.id]
            );
            user = { ...user, google_id: googleId, provider: 'google', password: null };
        } else if (user.google_id !== googleId) {
            await db.query('UPDATE users SET google_id = ? WHERE id = ?', [googleId, user.id]);
            user = { ...user, google_id: googleId };
        }

        if (user.status === 'locked') {
            return res.status(403).json({ message: 'Tai khoan da bi khoa.' });
        }
        if (user.status === 'inactive') {
            return res.status(403).json({ message: 'Tai khoan chua duoc kich hoat.' });
        }

        await db.query('UPDATE users SET last_login_at = NOW() WHERE id = ?', [user.id]);
        return respondWithSession(req, res, user);
    } catch {
        res.status(401).json({ message: 'Xac thuc Google that bai.' });
    }
};

exports.register = async (req, res, next) => {
    const { password } = req.body || {};
    const name = String(req.body?.name || '').trim();
    const email = normalizeEmail(req.body?.email);
    const role = normalizeRole(req.body?.role || 'student');
    let connection;

    if (role !== 'student') {
        return res.status(400).json({
            message: 'Endpoint dang ky cong khai nay chi tao tai khoan hoc vien.',
        });
    }
    if (!name || !email || !password || password.length < 6) {
        return res.status(400).json({ message: 'Vui long nhap day du thong tin va mat khau co it nhat 6 ky tu.' });
    }

    try {
        const [existing] = await db.query('SELECT id FROM users WHERE email = ?', [email]);
        if (existing.length > 0) {
            return res.status(400).json({ message: 'Email nay da duoc su dung.' });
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
        setRefreshCookie(res, session.refreshToken);
        return res.status(201).json({
            message: 'Dang ky thanh cong',
            token: session.accessToken,
            user: formatAuthUser(user),
        });
    } catch (error) {
        if (connection) await connection.rollback();
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ message: 'Email nay da duoc su dung.' });
        }
        next(error);
    } finally {
        if (connection) connection.release();
    }
};

exports.registerTeacher = async (req, res, next) => {
    const { password } = req.body || {};
    const name = String(req.body?.name || '').trim();
    const email = normalizeEmail(req.body?.email);
    let connection;

    if (
        !name
        || name.length > 100
        || !isValidEmail(email)
        || typeof password !== 'string'
        || password.length < 6
    ) {
        return res.status(400).json({
            message: 'Vui long nhap day du thong tin va mat khau co it nhat 6 ky tu.',
        });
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
                ? 'Dang ky thanh cong. Vui long kiem tra email de xac minh tai khoan.'
                : 'Tai khoan da duoc tao. Vui long yeu cau gui lai email xac minh.',
            email,
            emailSent,
            requiresEmailVerification: true,
        });
    } catch (error) {
        if (connection) await connection.rollback();
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ message: 'Email nay da duoc su dung.' });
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
        return res.status(400).json({ message: 'Token xac minh email khong hop le.' });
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
                message: 'Lien ket xac minh khong hop le, da het han hoac da duoc su dung.',
            });
        }
        if (user.status !== 'active') {
            await connection.rollback();
            return res.status(403).json({ message: 'Tai khoan khong con hoat dong.' });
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
            message: 'Xac minh email thanh cong.',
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
        message: 'Neu tai khoan hop le va chua xac minh, email moi se duoc gui.',
    };

    if (!isValidEmail(email)) {
        return res.status(400).json({ message: 'Email khong hop le.' });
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
    try {
        const [rows] = await db.query('SELECT * FROM users WHERE email = ?', [email]);
        if (rows.length === 0) {
            return res.status(404).json({ message: 'Khong tim thay tai khoan voi email nay.' });
        }

        const user = rows[0];
        const resetToken = crypto.randomBytes(32).toString('hex');
        const tokenExpiry = new Date(Date.now() + 30 * 60000);

        await db.query('UPDATE users SET reset_token = ?, reset_token_expiry = ? WHERE id = ?', [resetToken, tokenExpiry, user.id]);

        const resetLink = `${FRONTEND_URL}/reset-password?token=${resetToken}`;
        await sendResetEmail(email, resetLink);

        res.json({ message: 'Lien ket dat lai mat khau da duoc gui den email cua ban.' });
    } catch (error) {
        next(error);
    }
};

exports.resetPassword = async (req, res, next) => {
    const { token, newPassword } = req.body;
    let connection;

    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        const [rows] = await connection.query(
            'SELECT id FROM users WHERE reset_token = ? AND reset_token_expiry > NOW() LIMIT 1 FOR UPDATE',
            [token]
        );
        if (rows.length === 0) {
            await connection.rollback();
            return res.status(400).json({ message: 'Lien ket da het han hoac khong hop le.' });
        }

        const hashedPassword = await bcrypt.hash(newPassword, 10);
        const [result] = await connection.query(
            `UPDATE users
             SET password = ?,
                 provider = CASE WHEN provider = 'google' THEN 'local' ELSE provider END,
                 token_version = token_version + 1,
                 reset_token = NULL,
                 reset_token_expiry = NULL
             WHERE id = ? AND reset_token = ? AND reset_token_expiry > NOW()`,
            [hashedPassword, rows[0].id, token]
        );

        if (result.affectedRows !== 1) {
            await connection.rollback();
            return res.status(400).json({ message: 'Lien ket da het han hoac khong hop le.' });
        }

        await authSessionService.revokeUserSessions(rows[0].id, connection);
        await connection.commit();

        res.json({ message: 'Dat lai mat khau thanh cong.' });
    } catch (error) {
        if (connection) await connection.rollback();
        next(error);
    } finally {
        if (connection) connection.release();
    }
};

exports.refresh = async (req, res, next) => {
    try {
        const refreshToken = getCookie(req, REFRESH_COOKIE_NAME);
        const session = await authSessionService.rotateRefreshSession(refreshToken, {
            requestMetadata: authSessionService.getRequestMetadata(req),
        });

        setRefreshCookie(res, session.refreshToken);
        return res.json({
            token: session.accessToken,
            user: formatAuthUser(session.user),
        });
    } catch (error) {
        clearRefreshCookie(res);
        if (error.statusCode === 401 || error.statusCode === 403) {
            return res.status(error.statusCode).json({
                ...(error.code ? { code: error.code } : {}),
                message: error.message || 'Phien dang nhap khong hop le hoac da het han.',
            });
        }
        next(error);
    }
};

exports.logout = async (req, res, next) => {
    try {
        const refreshToken = getCookie(req, REFRESH_COOKIE_NAME);
        await authSessionService.revokeRefreshToken(refreshToken);
        clearRefreshCookie(res);
        res.json({ success: true });
    } catch (error) {
        next(error);
    }
};
