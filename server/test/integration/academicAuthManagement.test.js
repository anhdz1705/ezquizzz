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
    assert.ok(API_BASE_URL, 'TEST_API_BASE_URL is required.');
    pool = createTestPool();
});

beforeEach(async () => {
    fixture = await createAuthorizationFixture(pool);
});

afterEach(async () => {
    if (pool) {
        try {
            await pool.query(
                "DELETE FROM users WHERE email IN ('test_academic_teacher@university.edu.vn', 'test_academic_student@university.edu.vn', 'an.nv@dau.edu.vn', 'binh.tt@dau.edu.vn', 'cuong.lm@dau.edu.vn')"
            );
        } catch (_err) {
            // best effort
        }
    }
    await cleanupAuthorizationFixture(pool, fixture);
    fixture = null;
});

after(async () => {
    if (pool) await pool.end();
});

async function api(pathname, options = {}) {
    const method = options.method || 'GET';
    const token = options.token;
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;

    const res = await fetch(`${API_BASE_URL}${pathname}`, {
        method,
        headers,
        body: options.body ? JSON.stringify(options.body) : undefined,
    });

    let body = null;
    const text = await res.text();
    try {
        body = JSON.parse(text);
    } catch {
        body = text;
    }

    return { status: res.status, body };
}

test('Phase 2: Admin creates teacher and student, MSSV login, password change & admin reset end-to-end', async () => {
    // 1. Admin creates a new Teacher
    const createTeacherRes = await api('/api/admin/users', {
        method: 'POST',
        token: fixture.adminToken,
        body: {
            role: 'teacher',
            name: 'TS. Nguyễn Văn Toàn',
            email: 'test_academic_teacher@university.edu.vn',
            department: 'Khoa Công nghệ Thông tin',
        },
    });
    assert.equal(createTeacherRes.status, 201, JSON.stringify(createTeacherRes.body));
    assert.ok(createTeacherRes.body.temporaryPassword);
    assert.equal(createTeacherRes.body.user.role, 'teacher');
    assert.equal(createTeacherRes.body.user.must_change_password, true);

    const teacherTempPassword = createTeacherRes.body.temporaryPassword;

    // 2. Teacher logs in with email and temporary password
    const teacherLoginRes = await api('/api/auth/login', {
        method: 'POST',
        body: {
            email: 'test_academic_teacher@university.edu.vn',
            password: teacherTempPassword,
            role: 'teacher',
        },
    });
    assert.equal(teacherLoginRes.status, 200, JSON.stringify(teacherLoginRes.body));
    assert.ok(teacherLoginRes.body.token);
    assert.equal(teacherLoginRes.body.user.must_change_password, true);

    // 3. Admin creates a Student with MSSV and Cohort class
    const studentCode = 'SV22CT1099';
    const createStudentRes = await api('/api/admin/users', {
        method: 'POST',
        token: fixture.adminToken,
        body: {
            role: 'student',
            name: 'Trần Thị Mai',
            email: 'test_academic_student@university.edu.vn',
            student_code: studentCode,
            cohort_class: '22CT112',
        },
    });
    assert.equal(createStudentRes.status, 201, JSON.stringify(createStudentRes.body));
    assert.ok(createStudentRes.body.temporaryPassword);
    assert.equal(createStudentRes.body.user.student_code, studentCode);
    assert.equal(createStudentRes.body.user.cohort_class, '22CT112');
    assert.equal(createStudentRes.body.user.must_change_password, true);

    const studentTempPassword = createStudentRes.body.temporaryPassword;
    const studentUserId = createStudentRes.body.user.id;

    // 4. Student logs in USING MSSV (student_code) instead of email!
    const studentLoginMssvRes = await api('/api/auth/login', {
        method: 'POST',
        body: {
            identifier: studentCode,
            password: studentTempPassword,
            role: 'student',
        },
    });
    assert.equal(studentLoginMssvRes.status, 200, JSON.stringify(studentLoginMssvRes.body));
    assert.ok(studentLoginMssvRes.body.token);
    assert.equal(studentLoginMssvRes.body.user.student_code, studentCode);
    assert.equal(studentLoginMssvRes.body.user.must_change_password, true);

    const studentToken = studentLoginMssvRes.body.token;

    // 5. Student changes password for the first time
    const newStudentPassword = 'NewStudentSecurePassword123!';
    const changePassRes = await api('/api/auth/change-password', {
        method: 'POST',
        token: studentToken,
        body: {
            currentPassword: studentTempPassword,
            newPassword: newStudentPassword,
        },
    });
    assert.equal(changePassRes.status, 200, JSON.stringify(changePassRes.body));
    assert.equal(changePassRes.body.must_change_password, false);

    // 6. Student logs in with the new password
    const studentLoginNewPassRes = await api('/api/auth/login', {
        method: 'POST',
        body: {
            identifier: studentCode,
            password: newStudentPassword,
            role: 'student',
        },
    });
    assert.equal(studentLoginNewPassRes.status, 200);
    assert.equal(studentLoginNewPassRes.body.user.must_change_password, false);

    // 7. Admin resets student password
    const resetRes = await api(`/api/admin/users/${studentUserId}/reset-password`, {
        method: 'POST',
        token: fixture.adminToken,
        body: {},
    });
    assert.equal(resetRes.status, 200, JSON.stringify(resetRes.body));
    assert.ok(resetRes.body.temporaryPassword);
    assert.equal(resetRes.body.must_change_password, true);

    const newTempPassword = resetRes.body.temporaryPassword;

    // 8. Student logs in with newly reset password
    const studentLoginAfterReset = await api('/api/auth/login', {
        method: 'POST',
        body: {
            identifier: studentCode,
            password: newTempPassword,
            role: 'student',
        },
    });
    assert.equal(studentLoginAfterReset.status, 200);
    assert.equal(studentLoginAfterReset.body.user.must_change_password, true);
});

test('Admin batch imports teachers from Excel template, previews, executes, exports vouchers & verifies login', async () => {
    // 1. Download official teacher Excel template (.xlsx)
    const templateRes = await fetch(`${API_BASE_URL}/api/admin/users/teachers/template`, {
        headers: { Authorization: `Bearer ${fixture.adminToken}` },
    });
    assert.equal(templateRes.status, 200);
    const templateBuffer = Buffer.from(await templateRes.arrayBuffer());
    assert.ok(templateBuffer.length > 500, 'Template Excel buffer must not be empty');

    // 2. Upload the downloaded template directly to preview endpoint (contains 3 valid sample teachers)
    const previewRes = await fetch(`${API_BASE_URL}/api/admin/users/teachers/import-preview`, {
        method: 'POST',
        headers: {
            Authorization: `Bearer ${fixture.adminToken}`,
            'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        },
        body: templateBuffer,
    });
    const previewJson = await previewRes.json();
    assert.equal(previewRes.status, 200, JSON.stringify(previewJson));
    assert.equal(previewJson.summary.total, 3);
    assert.equal(previewJson.summary.valid, 3);
    assert.equal(previewJson.summary.invalid, 0);

    // 3. Execute batch import
    const execRes = await api('/api/admin/users/teachers/import-execute', {
        method: 'POST',
        token: fixture.adminToken,
        body: {
            rows: previewJson.rows,
            onConflict: 'skip',
            defaultDepartment: 'Khoa Công nghệ Thông tin',
        },
    });
    assert.equal(execRes.status, 200, JSON.stringify(execRes.body));
    assert.equal(execRes.body.stats.createdCount, 3);
    assert.equal(execRes.body.credentials.length, 3);

    const firstCred = execRes.body.credentials[0];
    assert.ok(firstCred.temporary_password.startsWith('GV@'));

    // 4. Verify newly imported teacher can log in with issued temporary password
    const loginRes = await api('/api/auth/login', {
        method: 'POST',
        body: {
            email: firstCred.email,
            password: firstCred.temporary_password,
            role: 'teacher',
        },
    });
    assert.equal(loginRes.status, 200, JSON.stringify(loginRes.body));
    assert.equal(loginRes.body.user.role, 'teacher');
    assert.equal(loginRes.body.user.must_change_password, true);

    // 5. Re-preview same workbook -> all 3 should now be detected as conflict_email (existing teachers)
    const secondPreviewRes = await fetch(`${API_BASE_URL}/api/admin/users/teachers/import-preview`, {
        method: 'POST',
        headers: {
            Authorization: `Bearer ${fixture.adminToken}`,
            'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        },
        body: templateBuffer,
    });
    const secondPreviewJson = await secondPreviewRes.json();
    assert.equal(secondPreviewRes.status, 200);
    assert.equal(secondPreviewJson.summary.conflict, 3);

    // 6. Export handover vouchers Excel (.xlsx)
    const voucherRes = await fetch(`${API_BASE_URL}/api/admin/users/teachers/export-vouchers`, {
        method: 'POST',
        headers: {
            Authorization: `Bearer ${fixture.adminToken}`,
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            credentials: execRes.body.credentials,
            title: 'PHIẾU BÀN GIAO TÀI KHOẢN GIẢNG VIÊN',
            department: 'Khoa Công nghệ Thông tin',
        }),
    });
    assert.equal(voucherRes.status, 200);
    const voucherBuffer = Buffer.from(await voucherRes.arrayBuffer());
    assert.ok(voucherBuffer.length > 500, 'Voucher Excel buffer must not be empty');
});
