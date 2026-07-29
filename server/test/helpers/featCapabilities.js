const crypto = require('node:crypto');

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

module.exports = {
    callApi,
    cleanupFeatRecords,
    createTotp,
};
