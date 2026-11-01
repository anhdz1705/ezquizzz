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

async function registerUnverifiedTeacher(label = 'teacher') {
    const email = `${label}-${fixture.authorizationSuffix}@authorization.test`;
    const response = await request('/api/auth/register/teacher', {
        method: 'POST',
        token: null,
        body: {
            name: `Authorization Teacher ${label}`,
            email,
            password: 'StrongPassword123!',
            role: 'admin',
        },
    });

    const [rows] = await pool.query(
        `SELECT id, role, email_verified_at, email_verification_token_hash
         FROM users
         WHERE email = ?`,
        [email]
    );
    if (rows[0]) fixture.extraUserIds.push(rows[0].id);
    return { email, response, user: rows[0] };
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

test('teacher report overview supports date windows and course/class metadata', async () => {
    const response = await request('/api/teacher/reports?period=7d', {
        token: fixture.teacherToken,
    });
    assert.equal(response.status, 200, JSON.stringify(response.body));
    assert.equal(response.body?.summary?.range?.period, '7d');
    assert.equal(response.body?.summary?.trendLabels?.attemptsCount, 'so với 7 ngày trước');

    const quizReport = response.body?.data?.find((item) => Number(item.id) === Number(fixture.quizId));
    assert.ok(quizReport, JSON.stringify(response.body));
    assert.ok(Object.prototype.hasOwnProperty.call(quizReport, 'course_id'));
    assert.ok(Object.prototype.hasOwnProperty.call(quizReport, 'class_id'));
    assert.equal(Object.prototype.hasOwnProperty.call(quizReport, 'category_name'), false);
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

test('teacher registration assigns teacher role and requires email verification', async () => {
    const registration = await registerUnverifiedTeacher('registration');

    assert.equal(registration.response.status, 201, JSON.stringify(registration.response.body));
    assert.equal(registration.response.body?.requiresEmailVerification, true);
    assert.equal(registration.response.body?.token, undefined);
    assert.equal(registration.user?.role, 'teacher');
    assert.equal(registration.user?.email_verified_at, null);
    assert.ok(registration.user?.email_verification_token_hash);
});

test('unverified teacher cannot log in', async () => {
    const registration = await registerUnverifiedTeacher('unverified');
    assert.equal(registration.response.status, 201, JSON.stringify(registration.response.body));

    const loginResponse = await request('/api/auth/login', {
        method: 'POST',
        token: null,
        body: {
            email: registration.email,
            password: 'StrongPassword123!',
            role: 'teacher',
        },
    });

    assert.equal(loginResponse.status, 403, JSON.stringify(loginResponse.body));
    assert.equal(loginResponse.body?.code, 'EMAIL_VERIFICATION_REQUIRED');

    await pool.query(
        'UPDATE users SET email_verified_at = NULL WHERE id = ?',
        [fixture.teacherId]
    );
    const protectedResponse = await request('/api/teacher/dashboard', {
        token: fixture.teacherToken,
    });
    assert.equal(protectedResponse.status, 403, JSON.stringify(protectedResponse.body));
    assert.equal(protectedResponse.body?.code, 'EMAIL_VERIFICATION_REQUIRED');
});

test('verified teacher receives a session and can access Teacher Portal API', async () => {
    const registration = await registerUnverifiedTeacher('verified');
    assert.equal(registration.response.status, 201, JSON.stringify(registration.response.body));

    const verificationResponse = await request('/api/auth/verify-email', {
        method: 'POST',
        token: null,
        body: { token: process.env.TEST_EMAIL_VERIFICATION_TOKEN },
    });
    assert.equal(verificationResponse.status, 200, JSON.stringify(verificationResponse.body));
    assert.equal(verificationResponse.body?.user?.role, 'teacher');
    assert.equal(verificationResponse.body?.user?.emailVerified, true);
    assert.ok(verificationResponse.body?.token);

    const teacherResponse = await request('/api/teacher/dashboard', {
        token: verificationResponse.body.token,
    });
    assert.equal(teacherResponse.status, 200, JSON.stringify(teacherResponse.body));

    const [rows] = await pool.query(
        `SELECT email_verified_at, email_verification_token_hash, email_verification_expires_at
         FROM users
         WHERE id = ?`,
        [registration.user.id]
    );
    assert.ok(rows[0].email_verified_at);
    assert.equal(rows[0].email_verification_token_hash, null);
    assert.equal(rows[0].email_verification_expires_at, null);

    const reusedTokenResponse = await request('/api/auth/verify-email', {
        method: 'POST',
        token: null,
        body: { token: process.env.TEST_EMAIL_VERIFICATION_TOKEN },
    });
    assert.equal(reusedTokenResponse.status, 400, JSON.stringify(reusedTokenResponse.body));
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

    const weeklyComparison = teacherResponse.body?.stats?.weeklyComparison;
    assert.ok(weeklyComparison, 'teacher dashboard must expose weekly comparison context');
    for (const metric of ['quizzes', 'questions', 'students', 'attempts', 'avgScore']) {
        assert.equal(typeof weeklyComparison[metric]?.current, 'number');
        assert.equal(typeof weeklyComparison[metric]?.previous, 'number');
    }
});

test('retired teacher verification endpoints return 404', async () => {
    const retiredEndpoints = [
        { method: 'POST', path: '/api/teacher-requests/send-verification-code', token: null },
        { method: 'POST', path: '/api/teacher-requests/verify-email', token: null },
        { method: 'POST', path: '/api/teacher-requests/submit', token: null },
        { method: 'POST', path: '/api/teacher-requests', token: null },
        { method: 'GET', path: '/api/teacher-requests/status', token: fixture.teacherToken },
        { method: 'PUT', path: '/api/teacher-requests/1/supplement', token: fixture.teacherToken },
        { method: 'GET', path: '/api/admin/teacher-requests', token: fixture.adminToken },
        { method: 'GET', path: '/api/admin/teacher-requests/stream', token: fixture.adminToken },
        { method: 'GET', path: '/api/admin/teacher-requests/1', token: fixture.adminToken },
        { method: 'PUT', path: '/api/admin/teacher-requests/1/approve', token: fixture.adminToken },
        { method: 'PUT', path: '/api/admin/teacher-requests/1/reject', token: fixture.adminToken },
        { method: 'PUT', path: '/api/admin/teacher-requests/1/request-more-info', token: fixture.adminToken },
    ];

    for (const endpoint of retiredEndpoints) {
        const response = await request(endpoint.path, {
            method: endpoint.method,
            token: endpoint.token,
            body: endpoint.method === 'GET' ? undefined : {},
        });
        assert.equal(
            response.status,
            404,
            `${endpoint.method} ${endpoint.path}: ${JSON.stringify(response.body)}`
        );
    }
});

test('retired institution endpoints return 404', async () => {
    const retiredEndpoints = [
        { method: 'GET', path: '/api/institutions/search', token: null },
        { method: 'POST', path: '/api/institutions/verify-email-domain', token: null },
        { method: 'POST', path: '/api/institutions/suggest', token: null },
        { method: 'GET', path: '/api/institutions/1', token: null },
        { method: 'GET', path: '/api/admin/institutions', token: fixture.adminToken },
        { method: 'POST', path: '/api/admin/institutions', token: fixture.adminToken },
        { method: 'PUT', path: '/api/admin/institutions/1', token: fixture.adminToken },
        { method: 'PUT', path: '/api/admin/institutions/1/approve', token: fixture.adminToken },
        { method: 'PUT', path: '/api/admin/institutions/1/reject', token: fixture.adminToken },
        { method: 'PUT', path: '/api/admin/institutions/1/deactivate', token: fixture.adminToken },
    ];

    for (const endpoint of retiredEndpoints) {
        const response = await request(endpoint.path, {
            method: endpoint.method,
            token: endpoint.token,
            body: endpoint.method === 'GET' ? undefined : {},
        });
        assert.equal(
            response.status,
            404,
            `${endpoint.method} ${endpoint.path}: ${JSON.stringify(response.body)}`
        );
    }
});
