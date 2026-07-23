const assert = require('node:assert/strict');
const { after, afterEach, before, beforeEach, test } = require('node:test');
const { createTestPool } = require('../helpers/testDatabase');
const {
    cleanupAuthorizationFixture,
    createAuthorizationFixture,
} = require('../helpers/authorizationFixture');

const API_BASE_URL = process.env.TEST_API_BASE_URL;

let pool;
let fixture;

before(() => {
    assert.ok(API_BASE_URL, 'TEST_API_BASE_URL is required. Run tests through npm run test:integration.');
    pool = createTestPool();
});

beforeEach(async () => {
    fixture = await createAuthorizationFixture(pool);
});

afterEach(async () => {
    await cleanupAuthorizationFixture(pool, fixture);
    fixture = null;
});

after(async () => {
    if (pool) await pool.end();
});

async function request(pathname, options = {}) {
    const method = options.method || 'GET';
    const token = options.token === undefined ? fixture.token : options.token;
    const headers = {};

    if (token) headers.Authorization = `Bearer ${token}`;
    if (options.body !== undefined) headers['Content-Type'] = 'application/json';

    const response = await fetch(`${API_BASE_URL}${pathname}`, {
        method,
        headers,
        body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
    const text = await response.text();
    let body = null;
    if (text) {
        try {
            body = JSON.parse(text);
        } catch {
            body = text;
        }
    }

    return { status: response.status, body };
}

test('student cannot call teacher API', async () => {
    const response = await request('/api/teacher/dashboard');
    assert.equal(response.status, 403, JSON.stringify(response.body));
});

test('student cannot call admin API', async () => {
    const response = await request('/api/admin/users');
    assert.equal(response.status, 403, JSON.stringify(response.body));
});

test('teacher cannot call admin API', async () => {
    const response = await request('/api/admin/users', { token: fixture.teacherToken });
    assert.equal(response.status, 403, JSON.stringify(response.body));
});

test('student cannot review another student attempt', async () => {
    const response = await request(
        `/api/student-dashboard/quiz/review/${fixture.otherStudentAttemptId}`
    );
    assert.equal(response.status, 404, JSON.stringify(response.body));
    assert.equal(response.body?.attempt, undefined);
});

test('teacher cannot update a quiz owned by another teacher', async () => {
    const replacementTitle = `Unauthorized ${fixture.suffix}`;
    const response = await request(`/api/teacher/quizzes/${fixture.quizId}`, {
        method: 'PATCH',
        token: fixture.otherTeacherToken,
        body: { title: replacementTitle },
    });
    assert.equal(response.status, 404, JSON.stringify(response.body));

    const [rows] = await pool.query('SELECT title FROM quizzes WHERE id = ?', [fixture.quizId]);
    assert.notEqual(rows[0].title, replacementTitle);
});

test('teacher cannot read results for a quiz owned by another teacher', async () => {
    const response = await request(`/api/teacher/reports/${fixture.quizId}/attempts`, {
        token: fixture.otherTeacherToken,
    });
    assert.equal(response.status, 404, JSON.stringify(response.body));
    assert.equal(response.body?.data, undefined);
});

test('public user receives 401 from protected endpoint', async () => {
    const response = await request('/api/student-dashboard/summary', { token: null });
    assert.equal(response.status, 401, JSON.stringify(response.body));
});

test('valid token role claim cannot override database role', async () => {
    const response = await request('/api/teacher/dashboard', {
        token: fixture.spoofedTeacherToken,
    });
    assert.equal(response.status, 403, JSON.stringify(response.body));
});

test('revoked session receives 401', async () => {
    await pool.query(
        'UPDATE auth_sessions SET revoked_at = NOW() WHERE id = ?',
        [fixture.studentSessionId]
    );

    const response = await request('/api/student-dashboard/summary');
    assert.equal(response.status, 401, JSON.stringify(response.body));
});

test('public registration cannot create an admin account', async () => {
    const email = `admin-registration-${fixture.suffix}@authorization.test`;
    const response = await request('/api/auth/register', {
        method: 'POST',
        token: null,
        body: {
            name: 'Unauthorized Admin',
            email,
            password: 'StrongPassword123!',
            role: 'admin',
        },
    });
    assert.equal(response.status, 400, JSON.stringify(response.body));

    const [rows] = await pool.query('SELECT id FROM users WHERE email = ?', [email]);
    assert.equal(rows.length, 0);
});

test('changing notification resource id cannot read another user notification', async () => {
    const response = await request(`/api/notifications/${fixture.notificationId}/read`, {
        method: 'PATCH',
    });
    assert.equal(response.status, 404, JSON.stringify(response.body));

    const [rows] = await pool.query(
        'SELECT is_read FROM notifications WHERE id = ?',
        [fixture.notificationId]
    );
    assert.equal(Number(rows[0].is_read), 0);
});

test('correct student, teacher and admin roles keep access to their APIs', async () => {
    const [studentResponse, teacherResponse, adminResponse] = await Promise.all([
        request('/api/student-dashboard/summary'),
        request('/api/teacher/dashboard', { token: fixture.teacherToken }),
        request('/api/admin/users', { token: fixture.adminToken }),
    ]);

    assert.equal(studentResponse.status, 200, JSON.stringify(studentResponse.body));
    assert.equal(teacherResponse.status, 200, JSON.stringify(teacherResponse.body));
    assert.equal(adminResponse.status, 200, JSON.stringify(adminResponse.body));
});

test('teacher request status is private to the authenticated teacher email', async () => {
    const publicResponse = await request(
        `/api/teacher-requests/status?email=teacher-${fixture.suffix}@integration.test`,
        { token: null }
    );
    assert.equal(publicResponse.status, 401, JSON.stringify(publicResponse.body));

    const ownerResponse = await request('/api/teacher-requests/status', {
        token: fixture.teacherToken,
    });
    assert.equal(ownerResponse.status, 200, JSON.stringify(ownerResponse.body));
    assert.equal(ownerResponse.body.request.id, fixture.teacherRequestId);

    const foreignResponse = await request(
        `/api/teacher-requests/status?email=teacher-${fixture.suffix}@integration.test`,
        { token: fixture.otherTeacherToken }
    );
    assert.equal(foreignResponse.status, 403, JSON.stringify(foreignResponse.body));
    assert.equal(foreignResponse.body?.request, undefined);
});

test('teacher cannot supplement another teacher request by changing URL id', async () => {
    const response = await request(
        `/api/teacher-requests/${fixture.teacherRequestId}/supplement`,
        {
            method: 'PUT',
            token: fixture.otherTeacherToken,
            body: { phone: '0911111111' },
        }
    );
    assert.equal(response.status, 404, JSON.stringify(response.body));

    const [rows] = await pool.query(
        'SELECT phone, status FROM teacher_requests WHERE id = ?',
        [fixture.teacherRequestId]
    );
    assert.equal(rows[0].phone, '0900000000');
    assert.equal(rows[0].status, 'need_more_info');
});

test('teacher can supplement a request owned by the session email', async () => {
    const response = await request(
        `/api/teacher-requests/${fixture.teacherRequestId}/supplement`,
        {
            method: 'PUT',
            token: fixture.teacherToken,
            body: {
                email: `teacher-${fixture.suffix}@integration.test`,
                phone: '0922222222',
                reason: 'Added the requested ownership evidence.',
            },
        }
    );
    assert.equal(response.status, 200, JSON.stringify(response.body));

    const [rows] = await pool.query(
        'SELECT phone, status FROM teacher_requests WHERE id = ?',
        [fixture.teacherRequestId]
    );
    assert.equal(rows[0].phone, '0922222222');
    assert.equal(rows[0].status, 'pending');
});

test('public institution APIs do not expose private moderation metadata', async () => {
    const institutionId = fixture.institutionIds[0];
    const detailResponse = await request(`/api/institutions/${institutionId}`, { token: null });
    assert.equal(detailResponse.status, 200, JSON.stringify(detailResponse.body));

    const data = detailResponse.body.data;
    assert.equal(data.id, institutionId);
    assert.equal(data.suggestedByName, undefined);
    assert.equal(data.suggestedByEmail, undefined);
    assert.equal(data.adminNote, undefined);
    assert.equal(data.source, undefined);

    const searchResponse = await request(
        `/api/institutions/search?keyword=${encodeURIComponent(fixture.authorizationSuffix)}`,
        { token: null }
    );
    assert.equal(searchResponse.status, 200, JSON.stringify(searchResponse.body));
    assert.equal(searchResponse.body.length, 1);
    assert.equal(searchResponse.body[0].suggestedByEmail, undefined);
    assert.equal(searchResponse.body[0].adminNote, undefined);
    assert.equal(searchResponse.body[0].source, undefined);
});

test('public institution suggestion cannot set admin-controlled metadata', async () => {
    const name = `Public Authorization Suggestion ${fixture.suffix}`;
    const response = await request('/api/institutions/suggest', {
        method: 'POST',
        token: null,
        body: {
            name,
            type: 'college',
            source: 'admin',
            adminNote: 'Pretend this was approved by an admin',
            suggestedByName: 'Public User',
            suggestedByEmail: `public-${fixture.suffix}@authorization.test`,
        },
    });
    assert.equal(response.status, 201, JSON.stringify(response.body));
    fixture.institutionIds.push(response.body.id);

    const [rows] = await pool.query(
        'SELECT status, source, admin_note FROM education_institutions WHERE id = ?',
        [response.body.id]
    );
    assert.equal(rows[0].status, 'pending');
    assert.equal(rows[0].source, 'public_suggestion');
    assert.equal(rows[0].admin_note, null);
});
