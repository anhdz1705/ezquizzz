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
            await pool.query('DELETE FROM class_enrollments');
            await pool.query('DELETE FROM course_classes');
            await pool.query('DELETE FROM course_teacher_assignments');
            await pool.query("DELETE FROM courses WHERE code IN ('AUTH201', 'RBAC202')");
            await pool.query("DELETE FROM academic_semesters WHERE code IN ('HK_AUTH_P2', 'HK_RBAC_G2')");
            await pool.query(
                "DELETE FROM users WHERE email IN ('test_academic_teacher@university.edu.vn', 'test_academic_student@university.edu.vn', 'an.nv@dau.edu.vn', 'binh.tt@dau.edu.vn', 'cuong.lm@dau.edu.vn') OR student_code IN ('SV22CT1099', '2251220988')"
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

    // 3. Direct manual student user creation in /api/admin/users is blocked (provisioned via class roster)
    const studentCode = 'SV22CT1099';
    const directStudentRes = await api('/api/admin/users', {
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
    assert.equal(directStudentRes.status, 400, JSON.stringify(directStudentRes.body));

    // 3b. Provision Student via Class Roster and verify temporary password + MSSV login
    const [semRowsP2] = await pool.query(
        `INSERT INTO academic_semesters (code, name, academic_year, is_active)
         VALUES ('HK_AUTH_P2', 'Học kỳ Auth Phase 2', '2025-2026', TRUE)
         RETURNING id`
    );
    const p2SemesterId = semRowsP2[0]?.id || semRowsP2.insertId;
    const p2CourseRes = await api('/api/teacher/courses', {
        method: 'POST',
        token: fixture.adminToken,
        body: { code: 'AUTH201', name: 'Xác thực Khảo thí', credits: 3 },
    });
    assert.equal(p2CourseRes.status, 201, JSON.stringify(p2CourseRes.body));
    const p2CourseId = p2CourseRes.body.course.id;

    const p2ClassRes = await api('/api/teacher/classes', {
        method: 'POST',
        token: fixture.adminToken,
        body: {
            course_id: p2CourseId,
            semester_id: p2SemesterId,
            teacher_id: fixture.teacherId,
            class_code: '22CT112',
            class_name: 'Lớp Xác thực Khảo thí',
        },
    });
    assert.equal(p2ClassRes.status, 201, JSON.stringify(p2ClassRes.body));
    const p2ClassId = p2ClassRes.body.class?.id || p2ClassRes.body.data?.id;

    const createStudentRes = await api(`/api/teacher/classes/${p2ClassId}/students`, {
        method: 'POST',
        token: fixture.adminToken,
        body: {
            student_code: studentCode,
            full_name: 'Trần Thị Mai',
            email: 'test_academic_student@university.edu.vn',
            cohort_class: '22CT112',
        },
    });
    assert.equal(createStudentRes.status, 201, JSON.stringify(createStudentRes.body));
    const enrolledStudent = createStudentRes.body.student || createStudentRes.body.data;
    assert.ok(enrolledStudent.initial_password);
    assert.equal(enrolledStudent.student_code, studentCode);
    assert.equal(enrolledStudent.cohort_class, '22CT112');

    const studentTempPassword = enrolledStudent.initial_password;
    const studentUserId = enrolledStudent.student_id;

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

    // 4b. Before changing temporary password, student portal endpoints are blocked with 403 PASSWORD_CHANGE_REQUIRED
    const blockedPortalRes = await api('/api/student-dashboard/summary', {
        method: 'GET',
        token: studentToken,
    });
    assert.equal(blockedPortalRes.status, 403, JSON.stringify(blockedPortalRes.body));
    assert.equal(blockedPortalRes.body.code, 'PASSWORD_CHANGE_REQUIRED');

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

test('Goi 2 RBAC hardening: syllabus lock, author/reviewer/instructor separation, cross-course IDOR & locked student protection', async () => {
    let adminCourseId = null;
    let semesterId = null;
    let classId = null;
    try {
        // 1. Admin creates an active semester and an official course
        const [semRows] = await pool.query(
            `INSERT INTO academic_semesters (code, name, academic_year, is_active)
             VALUES ('HK_RBAC_G2', 'Học kỳ RBAC Gói 2', '2025-2026', TRUE)
             RETURNING id`
        );
        semesterId = semRows[0]?.id || semRows.insertId;

        const createCourseRes = await api('/api/teacher/courses', {
            method: 'POST',
            token: fixture.adminToken,
            body: {
                code: 'RBAC202',
                name: 'An toàn Hệ thống Khảo thí',
                credits: 3,
            },
        });
        assert.equal(createCourseRes.status, 201, JSON.stringify(createCourseRes.body));
        adminCourseId = createCourseRes.body.course.id;

        // 2. Admin assigns teacher as 'author', and otherTeacher as 'reviewer' (course-level 'instructor' role is rejected)
        const assignAuthor = await api(`/api/admin/courses/${adminCourseId}/assignments`, {
            method: 'POST',
            token: fixture.adminToken,
            body: {
                teacher_id: fixture.teacherId,
                semester_id: semesterId,
                role: 'author',
            },
        });
        assert.equal(assignAuthor.status, 201, JSON.stringify(assignAuthor.body));
        const authorAssignmentId = assignAuthor.body.data.id;

        const assignInstructor = await api(`/api/admin/courses/${adminCourseId}/assignments`, {
            method: 'POST',
            token: fixture.adminToken,
            body: {
                teacher_id: fixture.teacherId,
                semester_id: semesterId,
                role: 'instructor',
            },
        });
        assert.equal(assignInstructor.status, 400, JSON.stringify(assignInstructor.body));

        const assignReviewer = await api(`/api/admin/courses/${adminCourseId}/assignments`, {
            method: 'POST',
            token: fixture.adminToken,
            body: {
                teacher_id: fixture.otherTeacherId,
                semester_id: semesterId,
                role: 'reviewer',
            },
        });
        assert.equal(assignReviewer.status, 201, JSON.stringify(assignReviewer.body));

        // 2b. Verify notifications sent to both assigned teachers with exact role & link
        const authorNotifRes = await api('/api/notifications', { token: fixture.teacherToken });
        assert.equal(authorNotifRes.status, 200);
        const authorRoleNotif = (authorNotifRes.body.data || []).find(
            (n) => String(n.title || '').includes('Người tạo ngân hàng câu hỏi') && String(n.message || '').includes('RBAC202')
        );
        assert.ok(authorRoleNotif, 'Author teacher must receive role assignment notification');
        assert.equal(authorRoleNotif.link, '/teacher/dashboard?tab=questions');

        const reviewerNotifRes = await api('/api/notifications', { token: fixture.otherTeacherToken });
        assert.equal(reviewerNotifRes.status, 200);
        const reviewerRoleNotif = (reviewerNotifRes.body.data || []).find(
            (n) => String(n.title || '').includes('Người phản biện ngân hàng') && String(n.message || '').includes('RBAC202')
        );
        assert.ok(reviewerRoleNotif, 'Reviewer teacher must receive role assignment notification');
        assert.equal(reviewerRoleNotif.link, '/teacher/dashboard?tab=question-review');

        // 3. Neither assigned author nor reviewer can mutate Admin-created course syllabus/CLOs
        const authorMutateClo = await api(`/api/teacher/courses/${adminCourseId}/clos`, {
            method: 'POST',
            token: fixture.teacherToken,
            body: {
                code: 'CLO1',
                description: 'Attempted unauthorized CLO creation',
                bloom_level: 'understand',
            },
        });
        assert.equal(authorMutateClo.status, 403, JSON.stringify(authorMutateClo.body));
        assert.equal(authorMutateClo.body.code, 'SYLLABUS_MANAGEMENT_FORBIDDEN');

        // 4. Pure reviewer cannot open a class or create a quiz for the course
        const reviewerCreateClass = await api('/api/teacher/classes', {
            method: 'POST',
            token: fixture.otherTeacherToken,
            body: {
                course_id: adminCourseId,
                semester_id: semesterId,
                class_code: 'RBAC202_REV',
                class_name: 'Lớp trái quyền',
            },
        });
        assert.equal(reviewerCreateClass.status, 403, JSON.stringify(reviewerCreateClass.body));

        const reviewerCreateQuiz = await api('/api/teacher/quizzes', {
            method: 'POST',
            token: fixture.otherTeacherToken,
            body: {
                title: 'Đề thi trái quyền Reviewer',
                course_id: adminCourseId,
                duration: 30,
            },
        });
        assert.equal(reviewerCreateQuiz.status, 403, JSON.stringify(reviewerCreateQuiz.body));
        assert.equal(reviewerCreateQuiz.body.code, 'QUIZ_COURSE_FORBIDDEN');

        // 5. Cross-course question takeover via bulk-assign-clo is blocked (IDOR prevention)
        const crossCourseHijack = await api('/api/teacher/questions/bulk-assign-clo', {
            method: 'POST',
            token: fixture.otherTeacherToken,
            body: {
                question_ids: [fixture.questions[0].questionId],
                course_id: adminCourseId,
            },
        });
        assert.equal(crossCourseHijack.status, 403, JSON.stringify(crossCourseHijack.body));

        // 6. Admin opens an official class assigned to teacher, and Admin can revoke the 'author' assignment freely
        const createClassRes = await api('/api/teacher/classes', {
            method: 'POST',
            token: fixture.adminToken,
            body: {
                course_id: adminCourseId,
                semester_id: semesterId,
                teacher_id: fixture.teacherId,
                class_code: 'RBAC202_01',
                class_name: 'Lớp An toàn Hệ thống 01',
            },
        });
        assert.equal(createClassRes.status, 201, JSON.stringify(createClassRes.body));
        classId = createClassRes.body.data?.id || createClassRes.body.class?.id;

        const revokeAuthorRes = await api(`/api/admin/academic/assignments/${authorAssignmentId}`, {
            method: 'DELETE',
            token: fixture.adminToken,
        });
        assert.equal(revokeAuthorRes.status, 200, JSON.stringify(revokeAuthorRes.body));

        // 6b. Verify class-assignment & role-removal notifications for teacher
        const teacherAfterClassAndRevoke = await api('/api/notifications', { token: fixture.teacherToken });
        assert.equal(teacherAfterClassAndRevoke.status, 200);
        const teacherNotifs = teacherAfterClassAndRevoke.body.data || [];
        const classAssignedNotif = teacherNotifs.find(
            (n) => String(n.title || '').includes('RBAC202_01') && n.link === '/teacher/dashboard?tab=classes'
        );
        assert.ok(classAssignedNotif, 'Teacher must receive notification when assigned a new class');
        const revokeNotif = teacherNotifs.find(
            (n) => String(n.title || '').includes('Cập nhật phân công học phần') && n.type === 'warning'
        );
        assert.ok(revokeNotif, 'Teacher must receive warning notification when course role is revoked');

        // 7. After 'author' role is revoked, pure instructor cannot read the course question bank answers
        const instructorReadBank = await api(`/api/teacher/questions?course_id=${adminCourseId}`, {
            method: 'GET',
            token: fixture.teacherToken,
        });
        assert.equal(instructorReadBank.status, 403, JSON.stringify(instructorReadBank.body));
        assert.equal(instructorReadBank.body.code, 'QUESTION_BANK_ACCESS_FORBIDDEN');

        // 8. Teacher enrolls a student, Admin locks the student account, and teacher cannot unlock via reset-password
        const addStudentRes = await api(`/api/teacher/classes/${classId}/students`, {
            method: 'POST',
            token: fixture.teacherToken,
            body: {
                student_code: '2251220988',
                full_name: 'Phạm Văn Khóa',
                email: 'khoa_2251220988@dau.edu.vn',
                cohort_class: '22CT2',
            },
        });
        assert.equal(addStudentRes.status, 201, JSON.stringify(addStudentRes.body));
        const enrollmentId = addStudentRes.body.data.id;
        const enrolledUserId = addStudentRes.body.data.student_id;

        await pool.query("UPDATE users SET status = 'locked' WHERE id = ?", [enrolledUserId]);

        const unlockAttemptRes = await api(
            `/api/teacher/classes/${classId}/students/${enrollmentId}/reset-password`,
            {
                method: 'POST',
                token: fixture.teacherToken,
                body: { mode: 'bypass_code' },
            }
        );
        assert.equal(unlockAttemptRes.status, 403, JSON.stringify(unlockAttemptRes.body));
        assert.equal(unlockAttemptRes.body.code, 'ACCOUNT_LOCKED_BY_ADMIN');

        // 9. Admin reassigns class to otherTeacher -> both new and previous teachers get notified
        const reassignRes = await api(`/api/admin/classes/${classId}/reassign`, {
            method: 'PATCH',
            token: fixture.adminToken,
            body: { teacher_id: fixture.otherTeacherId },
        });
        assert.equal(reassignRes.status, 200, JSON.stringify(reassignRes.body));

        const newTeacherNotifRes = await api('/api/notifications', { token: fixture.otherTeacherToken });
        assert.equal(newTeacherNotifRes.status, 200);
        assert.ok(
            (newTeacherNotifRes.body.data || []).some(
                (n) => String(n.title || '').includes('RBAC202_01') && n.link === '/teacher/dashboard?tab=classes'
            ),
            'Reassigned new teacher must receive class assignment notification'
        );

        const prevTeacherNotifRes = await api('/api/notifications', { token: fixture.teacherToken });
        assert.equal(prevTeacherNotifRes.status, 200);
        assert.ok(
            (prevTeacherNotifRes.body.data || []).some(
                (n) => String(n.title || '').includes('Thay đổi phân công lớp RBAC202_01') && n.type === 'warning'
            ),
            'Previous class teacher must receive reassignment warning notification'
        );
    } finally {
        if (classId) {
            await pool.query("DELETE FROM users WHERE student_code = '2251220988'");
            await pool.query('DELETE FROM course_classes WHERE id = ?', [classId]);
        }
        if (adminCourseId) {
            await pool.query('DELETE FROM courses WHERE id = ?', [adminCourseId]);
        }
        if (semesterId) {
            await pool.query('DELETE FROM academic_semesters WHERE id = ?', [semesterId]);
        }
    }
});
