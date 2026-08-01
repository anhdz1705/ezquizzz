const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const bcrypt = require('bcryptjs');

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function decodeBase32(value) {
    let bits = '';
    for (const character of value) {
        bits += BASE32_ALPHABET.indexOf(character).toString(2).padStart(5, '0');
    }
    const bytes = [];
    for (let index = 0; index + 8 <= bits.length; index += 8) {
        bytes.push(parseInt(bits.slice(index, index + 8), 2));
    }
    return Buffer.from(bytes);
}

function createTotp(secret, offset = 0) {
    const counter = Math.floor(Date.now() / 30000) + offset;
    const buffer = Buffer.alloc(8);
    buffer.writeBigUInt64BE(BigInt(counter));
    const digest = crypto.createHmac('sha1', decodeBase32(secret)).update(buffer).digest();
    const dynamicOffset = digest[digest.length - 1] & 0x0f;
    return String((digest.readUInt32BE(dynamicOffset) & 0x7fffffff) % 1000000)
        .padStart(6, '0');
}

async function callApi(pathname, token, options = {}) {
    const headers = { ...(options.headers || {}) };
    if (token) headers.Authorization = `Bearer ${token}`;
    if (!headers['Content-Type'] && typeof options.body === 'string') {
        headers['Content-Type'] = 'application/json';
    }
    const response = await fetch(
        `${process.env.TEST_API_BASE_URL}${pathname}`,
        { ...options, headers }
    );
    const text = await response.text();
    return {
        response,
        body: text ? JSON.parse(text) : null,
    };
}

async function cleanupFeatRecords(pool, fixture) {
    await pool.query(
        'DELETE FROM quizzes WHERE created_by = ? AND id <> ?',
        [fixture.teacherId, fixture.quizId]
    );
    await pool.query(
        'DELETE FROM questions WHERE created_by = ? AND id NOT IN (?)',
        [fixture.teacherId, fixture.questions.map((question) => question.questionId)]
    );
}

async function verifyAdminTotpFlow(pool, fixture) {
    const password = 'StrongAdminPassword123!';
    await pool.query(
        'UPDATE users SET password = ? WHERE id = ?',
        [await bcrypt.hash(password, 10), fixture.adminId]
    );

    const [setup, repeatedSetup] = await Promise.all([
        callApi('/api/auth/2fa/setup', fixture.adminToken, {
            method: 'POST',
            body: '{}',
        }),
        callApi('/api/auth/2fa/setup', fixture.adminToken, {
            method: 'POST',
            body: '{}',
        }),
    ]);
    assert.equal(setup.response.status, 200, JSON.stringify(setup.body));
    assert.equal(repeatedSetup.response.status, 200, JSON.stringify(repeatedSetup.body));
    assert.equal(repeatedSetup.body.secret, setup.body.secret);

    const enrollmentCode = createTotp(setup.body.secret);
    const enabledResponses = await Promise.all([
        callApi('/api/auth/2fa/enable', fixture.adminToken, {
            method: 'POST',
            body: JSON.stringify({ code: enrollmentCode }),
        }),
        callApi('/api/auth/2fa/enable', fixture.adminToken, {
            method: 'POST',
            body: JSON.stringify({ code: enrollmentCode }),
        }),
    ]);
    assert.deepEqual(
        enabledResponses.map(({ response }) => response.status),
        [200, 200]
    );

    const protectedSetup = await callApi('/api/auth/2fa/setup', fixture.adminToken, {
        method: 'POST',
        body: '{}',
    });
    assert.equal(protectedSetup.response.status, 409);

    const login = await callApi('/api/auth/login', null, {
        method: 'POST',
        body: JSON.stringify({
            email: `admin-${fixture.authorizationSuffix}@authorization.test`,
            password,
            role: 'admin',
        }),
    });
    assert.equal(login.response.status, 202, JSON.stringify(login.body));
    assert.equal(login.body.requiresTwoFactor, true);

    const loginPayload = {
        challengeToken: login.body.challengeToken,
        code: enrollmentCode,
    };
    const verified = await callApi('/api/auth/2fa/verify-login', null, {
        method: 'POST',
        body: JSON.stringify(loginPayload),
    });
    assert.equal(verified.response.status, 200, JSON.stringify(verified.body));
    assert.equal(verified.body.user.role, 'admin');

    const replayed = await callApi('/api/auth/2fa/verify-login', null, {
        method: 'POST',
        body: JSON.stringify(loginPayload),
    });
    assert.equal(replayed.response.status, 401);

    const extraSessionId = crypto.randomUUID();
    await pool.query(
        `INSERT INTO auth_sessions
            (id, user_id, refresh_token_hash, token_version, expires_at)
         VALUES (?, ?, ?, 0, DATE_ADD(NOW(), INTERVAL 1 DAY))`,
        [extraSessionId, fixture.studentId, crypto.randomBytes(32).toString('hex')]
    );
    const sessions = await callApi('/api/auth/sessions', fixture.token);
    assert.equal(sessions.response.status, 200);
    assert.equal(sessions.body.data.length, 2);
    const revoked = await callApi('/api/auth/sessions/others', fixture.token, {
        method: 'DELETE',
        body: '{}',
    });
    assert.equal(revoked.response.status, 200);
    assert.equal(revoked.body.revokedCount, 1);
}

module.exports = {
    callApi,
    cleanupFeatRecords,
    createTotp,
    verifyAdminTotpFlow,
};
