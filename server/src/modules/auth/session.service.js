const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const db = require('../../infrastructure/database/pool');

const ACCESS_TOKEN_TTL = process.env.JWT_ACCESS_TOKEN_TTL || '15m';
const REFRESH_TOKEN_DAYS = Math.max(Number(process.env.JWT_REFRESH_TOKEN_TTL_DAYS || 30), 1);

function hashToken(token) {
    return crypto.createHash('sha256').update(String(token || '')).digest('hex');
}

function createUnauthorizedError(message = 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.') {
    const error = new Error(message);
    error.statusCode = 401;
    return error;
}

function createForbiddenError(message, code) {
    const error = new Error(message);
    error.statusCode = 403;
    error.code = code;
    return error;
}

function getRefreshExpiry() {
    return new Date(Date.now() + REFRESH_TOKEN_DAYS * 24 * 60 * 60 * 1000);
}

function buildAccessTokenPayload(user, sessionId, options = {}) {
    const payload = {
        id: user.id,
        email: user.email,
        role: user.role,
        sessionId,
        tokenVersion: Number(user.token_version || 0),
    };
    if (options.isExamBypass) {
        payload.isExamBypass = true;
    }
    return payload;
}

function signAccessToken(user, sessionId, options = {}) {
    return jwt.sign(
        buildAccessTokenPayload(user, sessionId, options),
        process.env.JWT_SECRET,
        { expiresIn: ACCESS_TOKEN_TTL }
    );
}

function createRefreshTokenParts(sessionId = crypto.randomUUID()) {
    const secret = crypto.randomBytes(48).toString('base64url');
    return {
        sessionId,
        secret,
        token: `${sessionId}.${secret}`,
        hash: hashToken(`${sessionId}.${secret}`),
    };
}

function parseRefreshToken(refreshToken) {
    const [sessionId, secret] = String(refreshToken || '').split('.');
    if (!sessionId || !secret) return null;
    return { sessionId, secret, hash: hashToken(`${sessionId}.${secret}`) };
}

function getRequestMetadata(req = {}) {
    return {
        userAgent: String(req.get?.('user-agent') || '').slice(0, 255) || null,
        ipAddress: String(req.ip || req.headers?.['x-forwarded-for'] || '').slice(0, 64) || null,
    };
}

async function issueAuthSession(user, options = {}) {
    const connection = options.connection || db;
    const sessionId = crypto.randomUUID();
    const refresh = createRefreshTokenParts(sessionId);
    const expiresAt = getRefreshExpiry();
    const metadata = options.requestMetadata || {};
    const tokenVersion = Number(user.token_version || 0);

    await connection.query(
        `INSERT INTO auth_sessions
            (id, user_id, refresh_token_hash, token_version, user_agent, ip_address, expires_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
            sessionId,
            user.id,
            refresh.hash,
            tokenVersion,
            metadata.userAgent || null,
            metadata.ipAddress || null,
            expiresAt,
        ]
    );

    return {
        accessToken: signAccessToken(user, sessionId, options),
        refreshToken: refresh.token,
        refreshExpiresAt: expiresAt,
    };
}

async function rotateRefreshSession(refreshToken, options = {}) {
    const parsed = parseRefreshToken(refreshToken);
    if (!parsed) throw createUnauthorizedError();

    const connection = options.connection || await db.getConnection();
    const shouldManageConnection = !options.connection;
    const metadata = options.requestMetadata || {};
    let transactionOpen = false;

    try {
        if (shouldManageConnection) {
            await connection.beginTransaction();
            transactionOpen = true;
        }

        const [rows] = await connection.query(
            `SELECT s.id AS session_id, s.refresh_token_hash, s.previous_token_hash,
                    (s.previous_token_valid_until IS NOT NULL
                     AND s.previous_token_valid_until > NOW(3)) AS previous_token_still_valid,
                    s.token_version AS session_token_version,
                    s.expires_at, s.revoked_at,
                    u.id, u.name, u.email, u.role, u.status, u.avatar, u.provider,
                    u.token_version, u.email_verified_at,
                    u.student_code, u.cohort_class, u.must_change_password
             FROM auth_sessions s
             JOIN users u ON u.id = s.user_id
             WHERE s.id = ?
             LIMIT 1
             FOR UPDATE`,
            [parsed.sessionId]
        );

        const row = rows[0];
        if (!row) throw createUnauthorizedError();

        const previousTokenStillValid = row.previous_token_hash === parsed.hash
            && Boolean(row.previous_token_still_valid);
        if (row.refresh_token_hash !== parsed.hash && !previousTokenStillValid) {
            await connection.query('UPDATE auth_sessions SET revoked_at = COALESCE(revoked_at, NOW()) WHERE id = ?', [parsed.sessionId]);
            if (shouldManageConnection) {
                await connection.commit();
                transactionOpen = false;
            }
            throw createUnauthorizedError();
        }

        if (row.revoked_at || new Date(row.expires_at).getTime() <= Date.now()) {
            throw createUnauthorizedError();
        }

        if (row.status !== 'active') {
            throw createUnauthorizedError('Tài khoản không còn hoạt động.');
        }

        if (row.role === 'teacher' && !row.email_verified_at) {
            throw createForbiddenError(
                'Vui lòng xác minh email để sử dụng Teacher Portal.',
                'EMAIL_VERIFICATION_REQUIRED'
            );
        }

        if (Number(row.session_token_version || 0) !== Number(row.token_version || 0)) {
            throw createUnauthorizedError();
        }

        let nextRefresh = null;
        let nextExpiresAt = row.expires_at;
        if (previousTokenStillValid) {
            await connection.query(
                `UPDATE auth_sessions
                 SET last_used_at = NOW(),
                     user_agent = COALESCE(?, user_agent),
                     ip_address = COALESCE(?, ip_address)
                 WHERE id = ?`,
                [
                    metadata.userAgent || null,
                    metadata.ipAddress || null,
                    parsed.sessionId,
                ]
            );
        } else {
            nextRefresh = createRefreshTokenParts(parsed.sessionId);
            nextExpiresAt = getRefreshExpiry();
            await connection.query(
                `UPDATE auth_sessions
                 SET previous_token_hash = refresh_token_hash,
                     previous_token_valid_until = DATE_ADD(NOW(3), INTERVAL 10 SECOND),
                     refresh_token_hash = ?,
                     expires_at = ?,
                     last_used_at = NOW(),
                     user_agent = COALESCE(?, user_agent),
                     ip_address = COALESCE(?, ip_address)
                 WHERE id = ?`,
                [
                    nextRefresh.hash,
                    nextExpiresAt,
                    metadata.userAgent || null,
                    metadata.ipAddress || null,
                    parsed.sessionId,
                ]
            );
        }

        const user = {
            id: row.id,
            name: row.name,
            email: row.email,
            role: row.role,
            avatar: row.avatar,
            provider: row.provider,
            token_version: row.token_version,
            email_verified_at: row.email_verified_at,
            student_code: row.student_code || null,
            cohort_class: row.cohort_class || null,
            must_change_password: Boolean(row.must_change_password),
        };

        if (shouldManageConnection) {
            await connection.commit();
            transactionOpen = false;
        }

        return {
            user,
            accessToken: signAccessToken(user, parsed.sessionId),
            refreshToken: nextRefresh?.token || null,
            refreshExpiresAt: nextExpiresAt,
        };
    } catch (error) {
        if (shouldManageConnection && transactionOpen) await connection.rollback();
        throw error;
    } finally {
        if (shouldManageConnection) connection.release();
    }
}

async function verifyAndRefreshFromAccessToken(accessToken, options = {}) {
    if (!accessToken) throw createUnauthorizedError();
    let decoded;
    try {
        decoded = jwt.verify(String(accessToken), process.env.JWT_SECRET);
    } catch {
        throw createUnauthorizedError();
    }

    if (!decoded?.id || !decoded?.sessionId) {
        throw createUnauthorizedError();
    }

    const metadata = options.requestMetadata || {};
    const [rows] = await db.query(
        `SELECT s.id AS session_id, s.token_version AS session_token_version,
                s.expires_at, s.revoked_at,
                u.id, u.name, u.email, u.role, u.status, u.avatar, u.provider,
                u.token_version, u.email_verified_at,
                u.student_code, u.cohort_class, u.must_change_password
         FROM auth_sessions s
         JOIN users u ON u.id = s.user_id
         WHERE s.id = ? AND s.user_id = ?
         LIMIT 1`,
        [decoded.sessionId, decoded.id]
    );

    const row = rows[0];
    if (!row) throw createUnauthorizedError();
    if (row.revoked_at || new Date(row.expires_at).getTime() <= Date.now()) {
        throw createUnauthorizedError();
    }
    if (row.status !== 'active') {
        throw createUnauthorizedError('Tài khoản không còn hoạt động.');
    }
    if (Number(row.session_token_version || 0) !== Number(row.token_version || 0)) {
        throw createUnauthorizedError();
    }

    await db.query(
        `UPDATE auth_sessions
         SET last_used_at = NOW(),
             user_agent = COALESCE(?, user_agent),
             ip_address = COALESCE(?, ip_address)
         WHERE id = ?`,
        [metadata.userAgent || null, metadata.ipAddress || null, decoded.sessionId]
    );

    const user = {
        id: row.id,
        name: row.name,
        email: row.email,
        role: row.role,
        avatar: row.avatar,
        provider: row.provider,
        token_version: row.token_version,
        email_verified_at: row.email_verified_at,
        student_code: row.student_code || null,
        cohort_class: row.cohort_class || null,
        must_change_password: Boolean(row.must_change_password),
    };

    return {
        user,
        accessToken: signAccessToken(user, decoded.sessionId, {
            isExamBypass: Boolean(decoded.isExamBypass),
        }),
        refreshToken: null,
        refreshExpiresAt: row.expires_at,
    };
}

async function revokeSession(sessionId, connection = db) {
    if (!sessionId) return;
    await connection.query(
        'UPDATE auth_sessions SET revoked_at = COALESCE(revoked_at, NOW()) WHERE id = ?',
        [sessionId]
    );
}

async function revokeRefreshToken(refreshToken, connection = db) {
    const parsed = parseRefreshToken(refreshToken);
    if (!parsed) return;
    await revokeSession(parsed.sessionId, connection);
}

async function revokeUserSessions(userId, connection = db) {
    if (!userId) return;
    await connection.query(
        'UPDATE auth_sessions SET revoked_at = COALESCE(revoked_at, NOW()) WHERE user_id = ? AND revoked_at IS NULL',
        [userId]
    );
}

async function listUserSessions(userId, currentSessionId, connection = db) {
    const [rows] = await connection.query(
        `SELECT id, user_agent, ip_address, last_used_at, created_at, expires_at
         FROM auth_sessions
         WHERE user_id = ?
           AND revoked_at IS NULL
           AND expires_at > NOW()
         ORDER BY COALESCE(last_used_at, created_at) DESC`,
        [userId]
    );
    return rows.map((row) => ({
        id: row.id,
        userAgent: row.user_agent,
        ipAddress: row.ip_address,
        lastUsedAt: row.last_used_at,
        createdAt: row.created_at,
        expiresAt: row.expires_at,
        current: row.id === currentSessionId,
    }));
}

async function revokeOwnedSession(userId, sessionId, connection = db) {
    const [result] = await connection.query(
        `UPDATE auth_sessions
         SET revoked_at = COALESCE(revoked_at, NOW())
         WHERE id = ? AND user_id = ? AND revoked_at IS NULL`,
        [sessionId, userId]
    );
    return result.affectedRows;
}

async function revokeOtherSessions(userId, currentSessionId, connection = db) {
    const [result] = await connection.query(
        `UPDATE auth_sessions
         SET revoked_at = COALESCE(revoked_at, NOW())
         WHERE user_id = ? AND id <> ? AND revoked_at IS NULL`,
        [userId, currentSessionId]
    );
    return result.affectedRows;
}

module.exports = {
    ACCESS_TOKEN_TTL,
    REFRESH_TOKEN_DAYS,
    getRequestMetadata,
    issueAuthSession,
    listUserSessions,
    rotateRefreshSession,
    verifyAndRefreshFromAccessToken,
    revokeOtherSessions,
    revokeOwnedSession,
    revokeSession,
    revokeRefreshToken,
    revokeUserSessions,
};
