const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const db = require('../../infrastructure/database/pool');

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const CHALLENGE_TTL = '5m';

function getEncryptionKey() {
    return crypto.createHash('sha256')
        .update(`${process.env.JWT_SECRET}:admin-totp`)
        .digest();
}

function encodeBase32(buffer) {
    let bits = '';
    for (const byte of buffer) bits += byte.toString(2).padStart(8, '0');
    let output = '';
    for (let index = 0; index < bits.length; index += 5) {
        output += BASE32_ALPHABET[parseInt(bits.slice(index, index + 5).padEnd(5, '0'), 2)];
    }
    return output;
}

function decodeBase32(value) {
    const clean = String(value || '').toUpperCase().replace(/=+$/g, '').replace(/\s+/g, '');
    let bits = '';
    for (const character of clean) {
        const index = BASE32_ALPHABET.indexOf(character);
        if (index === -1) throw new Error('Invalid base32 secret.');
        bits += index.toString(2).padStart(5, '0');
    }
    const bytes = [];
    for (let index = 0; index + 8 <= bits.length; index += 8) {
        bytes.push(parseInt(bits.slice(index, index + 8), 2));
    }
    return Buffer.from(bytes);
}

function encryptSecret(secret) {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', getEncryptionKey(), iv);
    const encrypted = Buffer.concat([cipher.update(secret, 'utf8'), cipher.final()]);
    return [
        iv.toString('base64url'),
        cipher.getAuthTag().toString('base64url'),
        encrypted.toString('base64url'),
    ].join('.');
}

function decryptSecret(payload) {
    const [iv, tag, encrypted] = String(payload || '').split('.');
    if (!iv || !tag || !encrypted) throw new Error('Invalid encrypted TOTP secret.');
    const decipher = crypto.createDecipheriv(
        'aes-256-gcm',
        getEncryptionKey(),
        Buffer.from(iv, 'base64url')
    );
    decipher.setAuthTag(Buffer.from(tag, 'base64url'));
    return Buffer.concat([
        decipher.update(Buffer.from(encrypted, 'base64url')),
        decipher.final(),
    ]).toString('utf8');
}

function generateCode(secret, counter) {
    const counterBuffer = Buffer.alloc(8);
    counterBuffer.writeBigUInt64BE(BigInt(counter));
    const digest = crypto.createHmac('sha1', decodeBase32(secret))
        .update(counterBuffer)
        .digest();
    const offset = digest[digest.length - 1] & 0x0f;
    const numeric = (digest.readUInt32BE(offset) & 0x7fffffff) % 1000000;
    return String(numeric).padStart(6, '0');
}

function findValidCounter(secret, code, now = Date.now()) {
    const normalizedCode = String(code || '').replace(/\s+/g, '');
    if (!/^\d{6}$/.test(normalizedCode)) return null;
    const currentCounter = Math.floor(now / 30000);
    for (let offset = -1; offset <= 1; offset += 1) {
        const counter = currentCounter + offset;
        const expected = Buffer.from(generateCode(secret, counter));
        const actual = Buffer.from(normalizedCode);
        if (expected.length === actual.length && crypto.timingSafeEqual(expected, actual)) {
            return counter;
        }
    }
    return null;
}

async function getConfiguration(userId, connection = db) {
    const [rows] = await connection.query(
        `SELECT user_id, secret_ciphertext, enabled_at, last_used_counter
         FROM admin_two_factor
         WHERE user_id = ?
         LIMIT 1`,
        [userId]
    );
    return rows[0] || null;
}

async function getLockedConfiguration(connection, userId) {
    const [users] = await connection.query(
        `SELECT id
         FROM users
         WHERE id = ? AND role = 'admin'
         LIMIT 1
         FOR UPDATE`,
        [userId]
    );
    if (!users[0]) return null;

    const [rows] = await connection.query(
        `SELECT secret_ciphertext, enabled_at, last_used_counter
         FROM admin_two_factor
         WHERE user_id = ?
         LIMIT 1
         FOR UPDATE`,
        [userId]
    );
    return rows[0] || null;
}

async function beginSetup(user) {
    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();
        const configuration = await getLockedConfiguration(connection, user.id);
        if (configuration?.enabled_at) {
            const error = new Error('Xác thực hai lớp đã được bật. Hãy tắt trước khi thiết lập lại.');
            error.statusCode = 409;
            throw error;
        }

        const secret = configuration
            ? decryptSecret(configuration.secret_ciphertext)
            : encodeBase32(crypto.randomBytes(20));
        if (!configuration) {
            await connection.query(
                `INSERT INTO admin_two_factor
                    (user_id, secret_ciphertext, enabled_at, last_used_counter)
                 VALUES (?, ?, NULL, NULL)`,
                [user.id, encryptSecret(secret)]
            );
        }
        await connection.commit();

        const issuer = process.env.TWO_FACTOR_ISSUER || 'QuizzOnline';
        const label = `${issuer}:${user.email}`;
        return {
            secret,
            otpauthUri: `otpauth://totp/${encodeURIComponent(label)}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&digits=6&period=30`,
        };
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

async function verifyAndConsume(userId, code, { requireEnabled = true } = {}) {
    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();
        const config = await getLockedConfiguration(connection, userId);
        if (!config || (requireEnabled && !config.enabled_at)) {
            await connection.rollback();
            return false;
        }
        const counter = findValidCounter(decryptSecret(config.secret_ciphertext), code);
        if (counter === null || counter <= Number(config.last_used_counter ?? -1)) {
            await connection.rollback();
            return false;
        }
        await connection.query(
            'UPDATE admin_two_factor SET last_used_counter = ? WHERE user_id = ?',
            [counter, userId]
        );
        await connection.commit();
        return true;
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

async function enable(userId, code) {
    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();
        const configuration = await getLockedConfiguration(connection, userId);
        if (!configuration) {
            await connection.rollback();
            return false;
        }
        if (configuration.enabled_at) {
            await connection.commit();
            return true;
        }

        const counter = findValidCounter(decryptSecret(configuration.secret_ciphertext), code);
        if (counter === null) {
            await connection.rollback();
            return false;
        }
        await connection.query(
            `UPDATE admin_two_factor
             SET enabled_at = NOW(), last_used_counter = NULL
             WHERE user_id = ?`,
            [userId]
        );
        await connection.commit();
        return true;
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

async function disable(userId, code) {
    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();
        const configuration = await getLockedConfiguration(connection, userId);
        if (!configuration?.enabled_at) {
            await connection.rollback();
            return false;
        }
        const counter = findValidCounter(decryptSecret(configuration.secret_ciphertext), code);
        if (counter === null || counter <= Number(configuration.last_used_counter ?? -1)) {
            await connection.rollback();
            return false;
        }
        await connection.query('DELETE FROM admin_two_factor WHERE user_id = ?', [userId]);
        await connection.commit();
        return true;
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

function createLoginChallenge(user) {
    return jwt.sign(
        {
            userId: user.id,
            tokenVersion: Number(user.token_version || 0),
            purpose: 'admin-2fa-login',
        },
        process.env.JWT_SECRET,
        { expiresIn: CHALLENGE_TTL }
    );
}

function verifyLoginChallenge(token) {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    if (payload?.purpose !== 'admin-2fa-login' || !payload.userId) {
        throw new Error('Invalid two-factor challenge.');
    }
    return {
        userId: Number(payload.userId),
        tokenVersion: Number(payload.tokenVersion || 0),
    };
}

module.exports = {
    beginSetup,
    createLoginChallenge,
    disable,
    enable,
    getConfiguration,
    verifyAndConsume,
    verifyLoginChallenge,
};
