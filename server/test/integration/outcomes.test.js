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
    if (pool && fixture) {
        try {
            await pool.query(
                'DELETE FROM quiz_attempts WHERE quiz_id IN (SELECT id FROM quizzes WHERE created_by = ?)',
                [fixture.teacherId]
            );
            await pool.query('DELETE FROM questions WHERE created_by = ?', [fixture.teacherId]);
            await pool.query('DELETE FROM quizzes WHERE created_by = ?', [fixture.teacherId]);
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

test('CLO & Course Lifecycle: course CRUD, CLO management, component allocations and alignment calculation', async () => {
    // 1. Create a course (DBS201)
    const createCourseRes = await request('/api/teacher/courses', {
        method: 'POST',
        body: {
            code: 'DBS201',
            name: 'Hệ cơ sở dữ liệu',
            name_en: 'Database Systems',
            credits: 3,
            academic_term: '2026-2027_HK1',
            student_threshold: 50,
            class_target: 70,
        },
    });
    assert.equal(createCourseRes.status, 201);
    assert.equal(createCourseRes.body.success, true);
    const course = createCourseRes.body.course;
    assert.equal(course.code, 'DBS201');

    // 2. Add CLO1, CLO2, CLO3
    const clo1Res = await request(`/api/teacher/courses/${course.id}/clos`, {
        method: 'POST',
        body: {
            code: 'CLO1',
            description: 'Hiểu các khái niệm cơ bản về mô hình CSDL quan hệ.',
            domain: 'cognitive',
            bloom_level: 'understand',
            level_text: 'C2',
            is_core: true,
        },
    });
    assert.equal(clo1Res.status, 201);
    const clo1 = clo1Res.body.clo;
    assert.equal(clo1.code, 'CLO1');

    const clo2Res = await request(`/api/teacher/courses/${course.id}/clos`, {
        method: 'POST',
        body: {
            code: 'CLO2',
            description: 'Vận dụng ngôn ngữ SQL để truy vấn và thao tác dữ liệu.',
            domain: 'cognitive',
            bloom_level: 'apply',
            level_text: 'C3',
            is_core: true,
        },
    });
    assert.equal(clo2Res.status, 201);
    const clo2 = clo2Res.body.clo;

    const clo3Res = await request(`/api/teacher/courses/${course.id}/clos`, {
        method: 'POST',
        body: {
            code: 'CLO3',
            description: 'Phân tích và thiết kế mô hình dữ liệu chuẩn hóa 3NF.',
            domain: 'cognitive',
            bloom_level: 'analyze',
            level_text: 'C4',
            is_core: false,
        },
    });
    assert.equal(clo3Res.status, 201);
    const clo3 = clo3Res.body.clo;

    // 3. Test Reorder CLOs
    const reorderRes = await request(`/api/teacher/courses/${course.id}/clos/order`, {
        method: 'PUT',
        body: {
            orderedIds: [clo3.id, clo1.id, clo2.id],
        },
    });
    assert.equal(reorderRes.status, 200);
    assert.equal(reorderRes.body.success, true);
    assert.equal(reorderRes.body.clos[0].id, clo3.id);
    assert.equal(reorderRes.body.clos[1].id, clo1.id);
    assert.equal(reorderRes.body.clos[2].id, clo2.id);

    // 4. Duplicate CLO code in the same course should be rejected with 409 Conflict (Rule CLO-01)
    const dupCloRes = await request(`/api/teacher/courses/${course.id}/clos`, {
        method: 'POST',
        body: {
            code: 'CLO1',
            description: 'Trùng mã CLO1',
        },
    });
    assert.equal(dupCloRes.status, 409);

    // 5. Assessment component allocations must sum to 100% (Rule CMP-01)
    const invalidCompRes = await request(`/api/teacher/courses/${course.id}/components`, {
        method: 'POST',
        body: {
            name: 'Bài tập',
            group_type: 'regular',
            weight: 20,
            allocations: [
                { clo_id: clo1.id, percent: 50 },
                { clo_id: clo2.id, percent: 40 }, // sum = 90% != 100%
            ],
        },
    });
    assert.equal(invalidCompRes.status, 400);

    // 5. Create valid assessment components (Institutional test case DBS201)
    // Component 1: Chuyên cần (Weight 10%, CLO1 = 100%)
    const comp1Res = await request(`/api/teacher/courses/${course.id}/components`, {
        method: 'POST',
        body: {
            name: 'Chuyên cần',
            group_type: 'regular',
            weight: 10,
            allocations: [{ clo_id: clo1.id, percent: 100 }],
        },
    });
    assert.equal(comp1Res.status, 201);

    // Component 2: Thi giữa kỳ (Weight 40%, CLO1 = 25%, CLO2 = 75%)
    const comp2Res = await request(`/api/teacher/courses/${course.id}/components`, {
        method: 'POST',
        body: {
            name: 'Thi giữa kỳ',
            group_type: 'midterm',
            weight: 40,
            allocations: [
                { clo_id: clo1.id, percent: 25 },
                { clo_id: clo2.id, percent: 75 },
            ],
        },
    });
    assert.equal(comp2Res.status, 201);

    // Component 3: Thi cuối kỳ (Weight 50%, CLO3 = 100%)
    const comp3Res = await request(`/api/teacher/courses/${course.id}/components`, {
        method: 'POST',
        body: {
            name: 'Thi cuối kỳ',
            group_type: 'final',
            weight: 50,
            allocations: [{ clo_id: clo3.id, percent: 100 }],
        },
    });
    assert.equal(comp3Res.status, 201);

    // 6. Get Alignment Matrix & Verify Formula
    // W_1 = 10 * 1.0 + 40 * 0.25 = 10 + 10 = 20%
    // W_2 = 40 * 0.75 = 30%
    // W_3 = 50 * 1.0 = 50%
    // Total = 20 + 30 + 50 = 100%
    const alignRes = await request(`/api/teacher/courses/${course.id}/alignment`);
    assert.equal(alignRes.status, 200);
    const alignment = alignRes.body.alignment;
    assert.equal(alignment.totalCourseWeight, 100);
    assert.equal(alignment.warnings.length, 0);

    const w1 = alignment.cloSummaries[clo1.id].effectiveWeight;
    const w2 = alignment.cloSummaries[clo2.id].effectiveWeight;
    const w3 = alignment.cloSummaries[clo3.id].effectiveWeight;
    assert.equal(w1, 20);
    assert.equal(w2, 30);
    assert.equal(w3, 50);

    // 7. Verify student cannot access teacher course routes (403 Forbidden)
    const studentAccessRes = await request(`/api/teacher/courses/${course.id}`, {
        token: fixture.token, // fixture.token is student
    });
    assert.equal(studentAccessRes.status, 403);

    // 8. Verify other teacher cannot access this teacher's course (404 Not Found)
    const otherTeacherRes = await request(`/api/teacher/courses/${course.id}`, {
        token: fixture.otherTeacherToken,
    });
    assert.equal(otherTeacherRes.status, 404);
});

test('Phase 3: Quiz creation with assessment component, QZ-01 publish guard, 6-col matrix, and immutable snapshot', async () => {
    // 1. Create Course & 2 CLOs
    const courseRes = await request('/api/teacher/courses', {
        method: 'POST',
        body: {
            code: 'CS301',
            name: 'Cấu trúc dữ liệu & Giải thuật',
            credits: 3,
            academic_term: '2026.1',
        },
    });
    assert.equal(courseRes.status, 201);
    const course = courseRes.body.course;

    const clo1Res = await request(`/api/teacher/courses/${course.id}/clos`, {
        method: 'POST',
        body: { code: 'CLO1', description: 'Hiểu các CTDL cơ bản', bloom_level: 'understand' },
    });
    const clo1 = clo1Res.body.clo;

    const clo2Res = await request(`/api/teacher/courses/${course.id}/clos`, {
        method: 'POST',
        body: { code: 'CLO2', description: 'Vận dụng các giải thuật sắp xếp', bloom_level: 'apply' },
    });
    const clo2 = clo2Res.body.clo;

    // 2. Create Assessment Component: Midterm (Weight 40%, Allocations: CLO1: 50%, CLO2: 50%)
    const compRes = await request(`/api/teacher/courses/${course.id}/components`, {
        method: 'POST',
        body: {
            name: 'Thi giữa kỳ',
            group_type: 'midterm',
            weight: 40,
            allocations: [
                { clo_id: clo1.id, percent: 50 },
                { clo_id: clo2.id, percent: 50 },
            ],
        },
    });
    assert.equal(compRes.status, 201);
    const component = compRes.body.component;

    // 3. Create Questions with CLO labels
    const q1Res = await request('/api/teacher/questions', {
        method: 'POST',
        body: {
            category_id: fixture.categoryId,
            content: 'Câu hỏi kiểm tra CLO1: Danh sách liên kết là gì?',
            question_type: 'single_choice',
            difficulty: 'easy',
            course_id: course.id,
            bloom_level: 'understand',
            clos: [{ clo_id: clo1.id, weight: 100 }],
            options: [
                { option_text: 'Cấu trúc dữ liệu tuyến tính', is_correct: true },
                { option_text: 'Cấu trúc dữ liệu phi tuyến', is_correct: false },
            ],
        },
    });
    assert.equal(q1Res.status, 201);
    const q1Id = q1Res.body.questionId;

    const q2Res = await request('/api/teacher/questions', {
        method: 'POST',
        body: {
            category_id: fixture.categoryId,
            content: 'Câu hỏi kiểm tra CLO2: Độ phức tạp của QuickSort là gì?',
            question_type: 'single_choice',
            difficulty: 'medium',
            course_id: course.id,
            bloom_level: 'apply',
            clos: [{ clo_id: clo2.id, weight: 100 }],
            options: [
                { option_text: 'O(N log N) trung bình', is_correct: true },
                { option_text: 'O(N^2) tốt nhất', is_correct: false },
            ],
        },
    });
    assert.equal(q2Res.status, 201);
    const q2Id = q2Res.body.questionId;

    // 4. Create Quiz in Draft linked to course and component
    const createQuizRes = await request('/api/teacher/quizzes', {
        method: 'POST',
        body: {
            title: 'Đề thi giữa kỳ CS301',
            category_id: fixture.categoryId,
            duration: 30,
            passing_score: 60,
            status: 'draft',
            course_id: course.id,
            assessment_component_id: component.id,
        },
    });
    assert.equal(createQuizRes.status, 201);
    const quizId = createQuizRes.body.quizId;

    // 5. Assign ONLY Question 1 to quiz (CLO2 is missing!)
    const setQuestions1Res = await request(`/api/teacher/quizzes/${quizId}/questions`, {
        method: 'PUT',
        body: {
            questionIds: [q1Id],
        },
    });
    assert.equal(setQuestions1Res.status, 200);

    // 6. Test QZ-01: Try to publish quiz missing CLO2 -> MUST FAIL with 400 and CLO_PUBLISH_GUARD_FAILED
    const publishFailRes = await request(`/api/teacher/quizzes/${quizId}`, {
        method: 'PATCH',
        body: {
            status: 'published',
        },
    });
    assert.equal(publishFailRes.status, 400);
    assert.equal(publishFailRes.body.code, 'CLO_PUBLISH_GUARD_FAILED');
    assert.ok(publishFailRes.body.message.includes('CLO2'), 'Error message should mention missing CLO2');

    // 7. Add Question 2 to quiz so both CLO1 and CLO2 are covered
    const setQuestions2Res = await request(`/api/teacher/quizzes/${quizId}/questions`, {
        method: 'PUT',
        body: {
            questionIds: [q1Id, q2Id],
        },
    });
    assert.equal(setQuestions2Res.status, 200);

    // 8. Test 6-Column CLO Matrix API (US056)
    const matrixRes = await request(`/api/teacher/quizzes/${quizId}/clo-matrix`);
    assert.equal(matrixRes.status, 200);
    const matrixData = matrixRes.body.data;
    assert.equal(matrixData.matrix.length, 2);
    assert.equal(matrixData.summary.isFullyCovered, true);
    assert.equal(matrixData.summary.missingCount, 0);

    const mRow1 = matrixData.matrix.find((r) => r.cloCode === 'CLO1');
    const mRow2 = matrixData.matrix.find((r) => r.cloCode === 'CLO2');
    assert.ok(mRow1);
    assert.ok(mRow2);
    assert.equal(mRow1.status, 'covered');
    assert.equal(mRow2.status, 'covered');
    assert.equal(mRow1.allocatedWeight, 50);
    assert.equal(mRow1.weightPercent, 50);
    assert.ok(mRow1.questionNumbers.includes('1'));

    // 9. Publish Quiz now -> MUST SUCCEED (200)
    const publishSuccessRes = await request(`/api/teacher/quizzes/${quizId}`, {
        method: 'PATCH',
        body: {
            status: 'published',
        },
    });
    assert.equal(publishSuccessRes.status, 200);

    // 10. Student starts attempt
    const startRes = await request(`/api/student-dashboard/quiz/${quizId}/start`, {
        method: 'POST',
        token: fixture.token, // student token
    });
    assert.equal(startRes.status, 200);
    const attemptId = startRes.body.attemptId;
    assert.ok(attemptId);

    // NFR11 check: questions returned to student during exam MUST NOT leak CLO or Bloom
    const questionsPayload = startRes.body.questions || [];
    assert.equal(questionsPayload.length, 2);
    for (const q of questionsPayload) {
        assert.equal(q.cloSnapshot, undefined);
        assert.equal(q.bloomLevel, undefined);
        assert.equal(q.clo_snapshot, undefined);
        assert.equal(q.bloom_level, undefined);
    }

    // Immutable Snapshot DB verification
    const [configSnapshots] = await pool.query(
        'SELECT course_id, assessment_component_id FROM attempt_config_snapshots WHERE attempt_id = ?',
        [attemptId]
    );
    assert.equal(configSnapshots.length, 1);
    assert.equal(configSnapshots[0].course_id, course.id);
    assert.equal(configSnapshots[0].assessment_component_id, component.id);

    const [questionSnapshots] = await pool.query(
        'SELECT original_question_id, bloom_level, clo_snapshot FROM attempt_question_snapshots WHERE attempt_id = ? ORDER BY display_order ASC',
        [attemptId]
    );
    assert.equal(questionSnapshots.length, 2);
    const qSnap1 = questionSnapshots.find((s) => Number(s.original_question_id) === Number(q1Id));
    assert.ok(qSnap1);
    assert.equal(qSnap1.bloom_level, 'understand');
    const cloSnapObj = typeof qSnap1.clo_snapshot === 'string' ? JSON.parse(qSnap1.clo_snapshot) : qSnap1.clo_snapshot;
    assert.ok(Array.isArray(cloSnapObj));
    assert.equal(cloSnapObj[0].code, 'CLO1');
});
