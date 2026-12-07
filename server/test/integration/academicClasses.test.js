const assert = require('node:assert/strict');
const { after, afterEach, before, beforeEach, test } = require('node:test');
const ExcelJS = require('exceljs');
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
    if (pool && fixture) {
        try {
            await pool.query('DELETE FROM quiz_attempts WHERE quiz_id IN (SELECT id FROM quizzes WHERE created_by = ?)', [fixture.teacherId]);
            await pool.query('DELETE FROM quiz_participants WHERE quiz_id IN (SELECT id FROM quizzes WHERE created_by = ?)', [fixture.teacherId]);
            await pool.query('DELETE FROM quizzes WHERE created_by = ?', [fixture.teacherId]);
            await pool.query('DELETE FROM questions WHERE created_by = ?', [fixture.teacherId]);
            await pool.query('DELETE FROM class_enrollments');
            await pool.query('DELETE FROM course_classes');
            await pool.query('DELETE FROM course_teacher_assignments');
            await pool.query('DELETE FROM academic_semesters WHERE code LIKE \'TEST_%\'');
            await pool.query('DELETE FROM courses WHERE created_by = ?', [fixture.teacherId]);
        } catch (_err) {
            // best-effort cleanup
        }
    }
    await cleanupAuthorizationFixture(pool, fixture);
    fixture = null;
});

after(async () => {
    if (pool) await pool.end();
});

async function request(pathname, options = {}) {
    const method = options.method || 'GET';
    const token = options.token === undefined ? fixture.teacherToken : options.token;
    const headers = {};

    if (token) headers.Authorization = `Bearer ${token}`;
    if (options.contentType) {
        headers['Content-Type'] = options.contentType;
    } else if (options.body !== undefined && !(options.body instanceof Buffer)) {
        headers['Content-Type'] = 'application/json';
    }

    const body = options.body instanceof Buffer
        ? options.body
        : options.body === undefined
            ? undefined
            : JSON.stringify(options.body);

    const response = await fetch(`${API_BASE_URL}${pathname}`, {
        method,
        headers,
        body,
    });
    const text = await response.text();
    let parsedBody = null;
    if (text) {
        try {
            parsedBody = JSON.parse(text);
        } catch {
            parsedBody = text;
        }
    }

    return { status: response.status, headers: response.headers, body: parsedBody, text };
}

test('Academic Lifecycle: Semesters, Assignments, Classes and Student Roster Management', async () => {
    // 1. Admin creates an academic semester
    const createSemesterRes = await request('/api/admin/semesters', {
        method: 'POST',
        token: fixture.adminToken,
        body: {
            code: 'TEST_2025_1',
            name: 'Học kỳ 1 năm học 2024 - 2025',
            academic_year: '2024-2025',
            start_date: '2024-09-01',
            end_date: '2025-01-15',
            is_active: true,
        },
    });
    assert.equal(createSemesterRes.status, 201);
    assert.equal(createSemesterRes.body.success, true);
    const semester = createSemesterRes.body.semester;
    assert.equal(semester.code, 'TEST_2025_1');

    // 2. Teacher creates a course
    const createCourseRes = await request('/api/teacher/courses', {
        method: 'POST',
        token: fixture.teacherToken,
        body: {
            code: 'TEST_CS101',
            name: 'Lập trình Cơ bản C++',
            credits: 3,
        },
    });
    assert.equal(createCourseRes.status, 201);
    const course = createCourseRes.body.course;

    // 3. Admin assigns teacher to course in semester
    const assignRes = await request(`/api/admin/courses/${course.id}/assignments`, {
        method: 'POST',
        token: fixture.adminToken,
        body: {
            teacher_id: fixture.teacherId,
            semester_id: semester.id,
            role: 'author',
        },
    });
    assert.equal(assignRes.status, 201);
    assert.equal(assignRes.body.success, true);

    // 4. Teacher lists active semesters
    const teacherSemestersRes = await request('/api/teacher/semesters', {
        token: fixture.teacherToken,
    });
    assert.equal(teacherSemestersRes.status, 200);
    const semestersList = teacherSemestersRes.body.semesters;
    assert.ok(semestersList.some((s) => s.id === semester.id));

    // 5. Admin creates a course class and assigns teacher
    const createClassRes = await request('/api/teacher/classes', {
        method: 'POST',
        token: fixture.adminToken,
        body: {
            course_id: course.id,
            semester_id: semester.id,
            teacher_id: fixture.teacherId,
            class_code: 'TEST_CS101_01',
            class_name: 'Lớp Lập trình C++ - Nhóm 01',
            room: 'A2-301',
            schedule_desc: 'Thứ 2, Tiết 1-3',
        },
    });
    assert.equal(createClassRes.status, 201);
    const courseClass = createClassRes.body.class;
    assert.equal(courseClass.class_code, 'TEST_CS101_01');

    // 6. Teacher adds a student manually (testing Vietnamese gender 'Nam')
    const studentEmail = `student-${fixture.suffix}@integration.test`;
    const addStudentRes = await request(`/api/teacher/classes/${courseClass.id}/students`, {
        method: 'POST',
        token: fixture.teacherToken,
        body: {
            student_code: 'SV2024001',
            full_name: 'Nguyen Van An',
            email: studentEmail, // Matches registered fixture student!
            gender: 'Nam',
            cohort_class: 'K18_CNTT1',
        },
    });
    assert.equal(addStudentRes.status, 201);
    const studentEnrollment = addStudentRes.body.student;
    assert.equal(studentEnrollment.is_linked, true);
    assert.equal(studentEnrollment.gender, 'male');
    assert.equal(Number(studentEnrollment.student_id), Number(fixture.studentId));

    // 6b. Update student with Vietnamese gender 'Nữ'
    const updateStudentRes = await request(`/api/teacher/classes/${courseClass.id}/students/${studentEnrollment.id}`, {
        method: 'PATCH',
        token: fixture.teacherToken,
        body: {
            gender: 'Nữ',
        },
    });
    assert.equal(updateStudentRes.status, 200);
    assert.equal(updateStudentRes.body.student.gender, 'female');

    // 7. Teacher queries students in class
    const getStudentsRes = await request(`/api/teacher/classes/${courseClass.id}/students`, {
        token: fixture.teacherToken,
    });
    assert.equal(getStudentsRes.status, 200);
    assert.equal(getStudentsRes.body.students.length, 1);
    assert.equal(getStudentsRes.body.students[0].student_code, 'SV2024001');
    assert.equal(getStudentsRes.body.students[0].gender, 'female');

    // 8. Teacher downloads excel roster template
    const templateRes = await request('/api/teacher/classes/roster/template', {
        token: fixture.teacherToken,
    });
    assert.equal(templateRes.status, 200);
    assert.ok(templateRes.headers.get('content-type').includes('spreadsheetml'));

    // 9. Teacher imports roster via Excel file
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Danh sách');
    // Header row
    ws.addRow(['STT', 'Mã sinh viên', 'Họ và tên', 'Email', 'Ngày sinh', 'Giới tính', 'Lớp sinh hoạt', 'Ghi chú']);
    // Rows
    ws.addRow([1, 'SV2024001', 'Nguyen Van An', studentEmail, '2004-05-15', 'Nam', 'K18_CNTT1', '']);
    ws.addRow([2, 'SV2024002', 'Tran Thi Bich', 'bich.tran@univ.edu.vn', '2004-08-20', 'Nữ', 'K18_CNTT2', '']);
    ws.addRow([3, 'SV2024003', 'Le Hoang Nam', 'nam.le@univ.edu.vn', '2004-11-10', 'Nam', 'K18_CNTT1', '']);

    const excelBuffer = await wb.xlsx.writeBuffer();
    const importRes = await request(`/api/teacher/classes/${courseClass.id}/roster/import`, {
        method: 'POST',
        token: fixture.teacherToken,
        contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        body: Buffer.from(excelBuffer),
    });
    assert.equal(importRes.status, 200);
    assert.equal(importRes.body.success, true);
    assert.equal(importRes.body.summary.totalProcessed, 3);
    assert.equal(importRes.body.summary.importedCount, 2);
    assert.equal(importRes.body.summary.updatedCount, 1);
    assert.equal(importRes.body.summary.autoCreatedCount, 2);
    assert.equal(importRes.body.summary.existingLinkedCount, 1);
    assert.equal(importRes.body.summary.linkedAccountsCount, 3);

    // 10. Verify class detail reflects student counts (all 3 students linked)
    const classDetailRes = await request(`/api/teacher/classes/${courseClass.id}`, {
        token: fixture.teacherToken,
    });
    assert.equal(classDetailRes.status, 200);
    assert.equal(classDetailRes.body.class.student_count, 3);
    assert.equal(classDetailRes.body.class.linked_students_count, 3);

    // 11. Teacher exports credentials handout workbook (.xlsx)
    const credentialsRes = await request(`/api/teacher/classes/${courseClass.id}/roster/credentials`, {
        token: fixture.teacherToken,
    });
    assert.equal(credentialsRes.status, 200);
    assert.ok(credentialsRes.headers.get('content-type').includes('spreadsheetml'));
    assert.ok(credentialsRes.headers.get('content-disposition').includes('Phieu_ban_giao_tai_khoan_'));

    // 12. Teacher resets temporary password for a student
    const studentListRes = await request(`/api/teacher/classes/${courseClass.id}/students`, {
        token: fixture.teacherToken,
    });
    assert.equal(studentListRes.status, 200);
    const targetStudent = studentListRes.body.students.find((s) => s.student_code === 'SV2024002');
    assert.ok(targetStudent);

    const resetRes = await request(`/api/teacher/classes/${courseClass.id}/students/${targetStudent.id}/reset-password`, {
        method: 'POST',
        token: fixture.teacherToken,
        body: {},
    });
    assert.equal(resetRes.status, 200);
    assert.equal(resetRes.body.success, true);
    assert.ok(resetRes.body.student.new_temporary_password.startsWith('Sv@'));

    // 13. Student logs in with MSSV and new temporary password
    const studentLoginRes = await request('/api/auth/login', {
        method: 'POST',
        token: null,
        body: {
            identifier: 'SV2024002',
            password: resetRes.body.student.new_temporary_password,
        },
    });
    assert.equal(studentLoginRes.status, 200);
    assert.equal(studentLoginRes.body.user.must_change_password, true);

    // 13b. Student activates personal system-wide password (must_change_password -> false)
    const personalPassword = 'PersonalPass@2026';
    const activateRes = await request('/api/auth/change-password', {
        method: 'POST',
        token: studentLoginRes.body.token,
        body: {
            currentPassword: resetRes.body.student.new_temporary_password,
            newPassword: personalPassword,
        },
    });
    assert.equal(activateRes.status, 200);
    assert.equal(activateRes.body.must_change_password, false);

    // 13c. Teacher is FORBIDDEN from overwriting an activated student's personal password
    const forbiddenOverwriteRes = await request(`/api/teacher/classes/${courseClass.id}/students/${targetStudent.id}/reset-password`, {
        method: 'POST',
        token: fixture.teacherToken,
        body: { mode: 'initial_password' },
    });
    assert.equal(forbiddenOverwriteRes.status, 403);
    assert.equal(forbiddenOverwriteRes.body.code, 'ACCOUNT_ALREADY_ACTIVATED');

    // 13d. Teacher issues a 6-digit One-time Exam Bypass Code (15 minutes, single use)
    const bypassIssueRes = await request(`/api/teacher/classes/${courseClass.id}/students/${targetStudent.id}/reset-password`, {
        method: 'POST',
        token: fixture.teacherToken,
        body: { mode: 'bypass_code' },
    });
    assert.equal(bypassIssueRes.status, 200);
    assert.equal(bypassIssueRes.body.mode, 'bypass_code');
    assert.match(bypassIssueRes.body.student.bypass_code, /^\d{6}$/);

    // 13e. Student logs into exam session using the 6-digit bypass code
    const bypassLoginRes = await request('/api/auth/login', {
        method: 'POST',
        token: null,
        body: {
            identifier: 'SV2024002',
            password: bypassIssueRes.body.student.bypass_code,
            loginMode: 'bypass_code',
        },
    });
    assert.equal(bypassLoginRes.status, 200);
    assert.equal(bypassLoginRes.body.user.is_exam_bypass_session, true);
    assert.equal(bypassLoginRes.body.user.must_change_password, false);

    // 13f. Reusing the same One-time Exam Bypass Code a second time is rejected (401)
    const bypassReuseRes = await request('/api/auth/login', {
        method: 'POST',
        token: null,
        body: {
            identifier: 'SV2024002',
            password: bypassIssueRes.body.student.bypass_code,
            loginMode: 'bypass_code',
        },
    });
    assert.equal(bypassReuseRes.status, 401);

    // 13g. Student's personal system-wide password remains intact after bypass login
    const intactPersonalLoginRes = await request('/api/auth/login', {
        method: 'POST',
        token: null,
        body: {
            identifier: 'SV2024002',
            password: personalPassword,
        },
    });
    assert.equal(intactPersonalLoginRes.status, 200);
    assert.equal(intactPersonalLoginRes.body.user.must_change_password, false);

    // 14. Admin views all classes
    const adminClassesRes = await request('/api/admin/classes', {
        token: fixture.adminToken,
    });
    assert.equal(adminClassesRes.status, 200);
    assert.ok(adminClassesRes.body.classes.some((c) => c.id === courseClass.id));

    // 15. Admin reassigns class teacher
    // Create a second teacher user
    const [secondTeacher] = await pool.query(
        `INSERT INTO users (name, email, password, role, status, email_verified_at)
         VALUES ('Teacher Two', 'teacher2@test.com', 'dummy_hash', 'teacher', 'active', CURRENT_TIMESTAMP)
         RETURNING id`
    );
    const newTeacherId = Array.isArray(secondTeacher) && secondTeacher[0] ? secondTeacher[0].id : secondTeacher.insertId;

    const reassignRes = await request(`/api/admin/classes/${courseClass.id}/reassign`, {
        method: 'PATCH',
        token: fixture.adminToken,
        body: {
            teacher_id: newTeacherId,
        },
    });
    assert.equal(reassignRes.status, 200);
    assert.equal(reassignRes.body.success, true);
    assert.equal(Number(reassignRes.body.class.teacher_id), Number(newTeacherId));

    // 16. Admin deletes course with linked classes -> safely archived to protect integrity
    const deleteCourseWithClassesRes = await request(`/api/teacher/courses/${course.id}`, {
        method: 'DELETE',
        token: fixture.adminToken,
    });
    assert.equal(deleteCourseWithClassesRes.status, 200);
    assert.equal(deleteCourseWithClassesRes.body.success, true);
    assert.equal(deleteCourseWithClassesRes.body.archived, true);
    assert.ok(deleteCourseWithClassesRes.body.message.includes('lớp học phần'));

    // 17. Admin creates an empty course and hard-deletes it
    const createEmptyCourseRes = await request('/api/teacher/courses', {
        method: 'POST',
        token: fixture.adminToken,
        body: {
            code: 'TEST_EMPTY_01',
            name: 'Học phần thử nghiệm xóa',
            credits: 2,
        },
    });
    assert.equal(createEmptyCourseRes.status, 201);
    const emptyCourseId = createEmptyCourseRes.body.course.id;

    const deleteEmptyCourseRes = await request(`/api/teacher/courses/${emptyCourseId}`, {
        method: 'DELETE',
        token: fixture.adminToken,
    });
    assert.equal(deleteEmptyCourseRes.status, 200);
    assert.equal(deleteEmptyCourseRes.body.success, true);
    assert.equal(deleteEmptyCourseRes.body.deleted, true);
});

test('Class-Scoped Exam Ban: banning student in Class A blocks Class A exams only and leaves Class B intact', async () => {
    const semRes = await request('/api/admin/semesters', {
        method: 'POST',
        token: fixture.adminToken,
        body: {
            code: 'TEST_BAN_2026',
            name: 'Học kỳ kiểm thử Cấm thi',
            academic_year: '2026-2027',
            start_date: '2026-09-01',
            end_date: '2027-01-15',
            is_active: true,
        },
    });
    assert.equal(semRes.status, 201);
    const semester = semRes.body.semester;

    // Create 2 distinct courses & classes for the same student
    const courseARes = await request('/api/teacher/courses', {
        method: 'POST',
        token: fixture.teacherToken,
        body: { code: 'TEST_BAN_A', name: 'Môn học A', credits: 3 },
    });
    const courseBRes = await request('/api/teacher/courses', {
        method: 'POST',
        token: fixture.teacherToken,
        body: { code: 'TEST_BAN_B', name: 'Môn học B', credits: 3 },
    });
    assert.equal(courseARes.status, 201);
    assert.equal(courseBRes.status, 201);
    const courseA = courseARes.body.course;
    const courseB = courseBRes.body.course;

    const classARes = await request('/api/teacher/classes', {
        method: 'POST',
        token: fixture.adminToken,
        body: {
            course_id: courseA.id,
            semester_id: semester.id,
            teacher_id: fixture.teacherId,
            class_code: 'TEST_CLS_A',
            class_name: 'Lớp A (Sẽ cấm thi)',
        },
    });
    const classBRes = await request('/api/teacher/classes', {
        method: 'POST',
        token: fixture.adminToken,
        body: {
            course_id: courseB.id,
            semester_id: semester.id,
            teacher_id: fixture.teacherId,
            class_code: 'TEST_CLS_B',
            class_name: 'Lớp B (Bình thường)',
        },
    });
    assert.equal(classARes.status, 201);
    assert.equal(classBRes.status, 201);
    const classA = classARes.body.class;
    const classB = classBRes.body.class;

    // Enroll same student in BOTH Class A and Class B
    const studentEmail = `student-${fixture.suffix}@integration.test`;
    const enrollARes = await request(`/api/teacher/classes/${classA.id}/students`, {
        method: 'POST',
        token: fixture.teacherToken,
        body: {
            student_code: 'SV2026BAN',
            full_name: 'Nguyen Van An',
            email: studentEmail,
            cohort_class: 'K20_CNTT',
        },
    });
    const enrollBRes = await request(`/api/teacher/classes/${classB.id}/students`, {
        method: 'POST',
        token: fixture.teacherToken,
        body: {
            student_code: 'SV2026BAN',
            full_name: 'Nguyen Van An',
            email: studentEmail,
            cohort_class: 'K20_CNTT',
        },
    });
    assert.equal(enrollARes.status, 201, JSON.stringify(enrollARes.body));
    assert.equal(enrollBRes.status, 201, JSON.stringify(enrollBRes.body));
    const enrollA = enrollARes.body.student;

    // Reuse fixture approved question and create 2 published quizzes (Class A & Class B)
    const questionId = fixture.questions[0].questionId;
    await pool.query("UPDATE questions SET review_status = 'approved' WHERE id = ?", [questionId]);

    const quizARes = await request('/api/teacher/quizzes', {
        method: 'POST',
        token: fixture.teacherToken,
        body: {
            title: 'Đề thi Lớp A',
            category_id: fixture.categoryId,
            course_id: courseA.id,
            class_id: classA.id,
            duration: 15,
            passing_score: 50,
            status: 'draft',
            is_strict_roster: false,
        },
    });
    const quizBRes = await request('/api/teacher/quizzes', {
        method: 'POST',
        token: fixture.teacherToken,
        body: {
            title: 'Đề thi Lớp B',
            category_id: fixture.categoryId,
            course_id: courseB.id,
            class_id: classB.id,
            duration: 15,
            passing_score: 50,
            status: 'draft',
            is_strict_roster: false,
        },
    });
    assert.equal(quizARes.status, 201, JSON.stringify(quizARes.body));
    assert.equal(quizBRes.status, 201, JSON.stringify(quizBRes.body));
    const quizAId = quizARes.body.quizId;
    const quizBId = quizBRes.body.quizId;

    await request(`/api/teacher/quizzes/${quizAId}/questions`, {
        method: 'PUT',
        token: fixture.teacherToken,
        body: { questionIds: [questionId] },
    });
    await request(`/api/teacher/quizzes/${quizBId}/questions`, {
        method: 'PUT',
        token: fixture.teacherToken,
        body: { questionIds: [questionId] },
    });
    const pubARes = await request(`/api/teacher/quizzes/${quizAId}`, {
        method: 'PATCH',
        token: fixture.teacherToken,
        body: { status: 'published' },
    });
    const pubBRes = await request(`/api/teacher/quizzes/${quizBId}`, {
        method: 'PATCH',
        token: fixture.teacherToken,
        body: { status: 'published' },
    });
    assert.equal(pubARes.status, 200, JSON.stringify(pubARes.body));
    assert.equal(pubBRes.status, 200, JSON.stringify(pubBRes.body));

    // Pre-join student into Quiz A AND generate join code to prove ban overrides both
    await pool.query(
        'INSERT INTO quiz_participants (quiz_id, student_id) VALUES (?, ?) ON CONFLICT DO NOTHING',
        [quizAId, fixture.studentId]
    );
    const joinCodeRes = await request(`/api/teacher/quizzes/${quizAId}/join-code`, {
        method: 'POST',
        token: fixture.teacherToken,
        body: { rotate: true },
    });
    assert.equal(joinCodeRes.status, 200);
    const joinCodeA = joinCodeRes.body.joinCode;

    // 1. Teacher bans student in Class A ONLY
    const banRes = await request(`/api/teacher/classes/${classA.id}/students/${enrollA.id}`, {
        method: 'PATCH',
        token: fixture.teacherToken,
        body: {
            status: 'banned',
            ban_reason: 'Vắng quá 20% số buổi học',
        },
    });
    assert.equal(banRes.status, 200, JSON.stringify(banRes.body));
    assert.equal(banRes.body.student.status, 'banned');
    assert.equal(banRes.body.student.ban_reason, 'Vắng quá 20% số buổi học');
    assert.ok(banRes.body.student.banned_at);

    // 2. Verify Class B enrollment is untouched
    const classBStudentsRes = await request(`/api/teacher/classes/${classB.id}/students`, {
        token: fixture.teacherToken,
    });
    assert.equal(classBStudentsRes.status, 200);
    assert.equal(classBStudentsRes.body.students[0].status, 'enrolled');
    assert.equal(classBStudentsRes.body.students[0].ban_reason, null);

    // 3. Student is BLOCKED from Class A quiz (detail, start, join lookup, join by code)
    const detailARes = await request(`/api/student-dashboard/quiz/${quizAId}`, {
        token: fixture.token,
    });
    assert.equal(detailARes.status, 403);
    assert.equal(detailARes.body.code, 'EXAM_BANNED');
    assert.ok(detailARes.body.message.includes('Vắng quá 20%'));

    const startARes = await request(`/api/student-dashboard/quiz/${quizAId}/start`, {
        method: 'POST',
        token: fixture.token,
        body: {},
    });
    assert.equal(startARes.status, 403);
    assert.equal(startARes.body.code, 'EXAM_BANNED');

    const joinCodeService = require('../../src/modules/quizzes/joinCode.service');
    const lookupPayload = joinCodeService.buildJoinLookupPayload(
        {
            id: quizAId,
            title: 'Đề thi Lớp A',
            joinEnabled: 1,
            status: 'published',
            accessType: 'code',
            classId: classA.id,
            isStrictRoster: 0,
        },
        null,
        true,
        { isBanned: true, enrollmentStatus: 'banned', banReason: 'Vắng quá 20% số buổi học' }
    );
    assert.equal(lookupPayload.canJoin, false);
    assert.equal(lookupPayload.joinStatus.code, 'EXAM_BANNED');

    const joinARes = await request('/api/student-dashboard/join', {
        method: 'POST',
        token: fixture.token,
        body: { code: joinCodeA },
    });
    assert.equal(joinARes.status, 403);
    assert.equal(joinARes.body.code, 'EXAM_BANNED');

    // 4. Student Portal my-quizzes shows Class A as banned and Class B as normal
    const myQuizzesRes = await request('/api/student-dashboard/my-quizzes', {
        token: fixture.token,
    });
    assert.equal(myQuizzesRes.status, 200);
    const myQuizA = myQuizzesRes.body.data.find((q) => Number(q.id) === Number(quizAId));
    const myQuizB = myQuizzesRes.body.data.find((q) => Number(q.id) === Number(quizBId));
    assert.ok(myQuizA, 'Banned quiz should still appear in my-quizzes with banned status');
    assert.equal(myQuizA.isBanned, true);
    assert.equal(myQuizA.enrollmentStatus, 'banned');
    assert.equal(myQuizA.banReason, 'Vắng quá 20% số buổi học');
    assert.ok(myQuizB);
    assert.equal(myQuizB.isBanned, false);
    assert.equal(myQuizB.enrollmentStatus, 'enrolled');

    // 5. Student CAN still take Class B quiz normally!
    const detailBRes = await request(`/api/student-dashboard/quiz/${quizBId}`, {
        token: fixture.token,
    });
    assert.equal(detailBRes.status, 200, JSON.stringify(detailBRes.body));

    const startBRes = await request(`/api/student-dashboard/quiz/${quizBId}/start`, {
        method: 'POST',
        token: fixture.token,
        body: {},
    });
    assert.equal(startBRes.status, 200, JSON.stringify(startBRes.body));

    // 6. Teacher unbans student in Class A -> access immediately restored
    const unbanRes = await request(`/api/teacher/classes/${classA.id}/students/${enrollA.id}`, {
        method: 'PATCH',
        token: fixture.teacherToken,
        body: { status: 'enrolled' },
    });
    assert.equal(unbanRes.status, 200);
    assert.equal(unbanRes.body.student.status, 'enrolled');
    assert.equal(unbanRes.body.student.ban_reason, null);

    const startAAfterUnban = await request(`/api/student-dashboard/quiz/${quizAId}/start`, {
        method: 'POST',
        token: fixture.token,
        body: {},
    });
    assert.equal(startAAfterUnban.status, 200, JSON.stringify(startAAfterUnban.body));

    // 7. Reject legacy/removed 'exempt' status
    const exemptRes = await request(`/api/teacher/classes/${classA.id}/students/${enrollA.id}`, {
        method: 'PATCH',
        token: fixture.teacherToken,
        body: { status: 'exempt' },
    });
    assert.equal(exemptRes.status, 400);

    // 8. Marking student 'withdrawn' in Class A blocks resume/start/detail/join and hides from my-quizzes
    const withdrawRes = await request(`/api/teacher/classes/${classA.id}/students/${enrollA.id}`, {
        method: 'PATCH',
        token: fixture.teacherToken,
        body: { status: 'withdrawn' },
    });
    assert.equal(withdrawRes.status, 200, JSON.stringify(withdrawRes.body));
    assert.equal(withdrawRes.body.student.status, 'withdrawn');

    const detailAfterWithdraw = await request(`/api/student-dashboard/quiz/${quizAId}`, {
        token: fixture.token,
    });
    assert.equal(detailAfterWithdraw.status, 403);
    assert.equal(detailAfterWithdraw.body.code, 'ENROLLMENT_WITHDRAWN');

    const startAfterWithdraw = await request(`/api/student-dashboard/quiz/${quizAId}/start`, {
        method: 'POST',
        token: fixture.token,
        body: {},
    });
    assert.equal(startAfterWithdraw.status, 403);
    assert.equal(startAfterWithdraw.body.code, 'ENROLLMENT_WITHDRAWN');

    const joinAfterWithdraw = await request('/api/student-dashboard/join', {
        method: 'POST',
        token: fixture.token,
        body: { code: joinCodeA },
    });
    assert.equal(joinAfterWithdraw.status, 403);
    assert.equal(joinAfterWithdraw.body.code, 'ENROLLMENT_WITHDRAWN');

    const myQuizzesAfterWithdraw = await request('/api/student-dashboard/my-quizzes', {
        token: fixture.token,
    });
    assert.equal(myQuizzesAfterWithdraw.status, 200);
    assert.equal(
        myQuizzesAfterWithdraw.body.data.some((q) => Number(q.id) === Number(quizAId)),
        false,
        'Withdrawn class quiz without submitted attempt should be hidden from my-quizzes'
    );
});

