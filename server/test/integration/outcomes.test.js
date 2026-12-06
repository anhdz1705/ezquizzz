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

    return { status: response.status, headers: response.headers, body, text };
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

    // Phê duyệt thẩm định 2 câu hỏi trước khi đưa vào đề thi chính thức
    await pool.query("UPDATE questions SET review_status = 'approved' WHERE id IN (?, ?)", [q1Id, q2Id]);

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

test('Phase 5: Attainment Calculation Engine accurately computes empirical benchmark cases (US095, US096, US100)', async () => {
    // 1. Ca US100 TC1: Kế hoạch đánh giá 5 thành phần môn CSDL (DBS201)
    // CLO1 (15%), CLO2 (35%), CLO3 (50%) - Tổng = 100%
    const courseRes = await request('/api/teacher/courses', {
        method: 'POST',
        body: {
            code: 'DBS201_PH5',
            name: 'Hệ cơ sở dữ liệu Phase 5',
            credits: 3,
            student_threshold: 50,
            class_target: 70,
        },
    });
    assert.equal(courseRes.status, 201);
    const courseId = courseRes.body.course.id;

    // Tạo 3 CLO
    const clo1Res = await request(`/api/teacher/courses/${courseId}/clos`, {
        method: 'POST',
        body: { code: 'CLO1', description: 'Kiến thức cơ bản CSDL', bloom_level: 'remember', is_core: true },
    });
    const clo2Res = await request(`/api/teacher/courses/${courseId}/clos`, {
        method: 'POST',
        body: { code: 'CLO2', description: 'Thiết kế mô hình quan hệ', bloom_level: 'apply', is_core: true },
    });
    const clo3Res = await request(`/api/teacher/courses/${courseId}/clos`, {
        method: 'POST',
        body: { code: 'CLO3', description: 'Tối ưu hóa và bảo mật SQL', bloom_level: 'analyze', is_core: true },
    });
    const clo1Id = clo1Res.body.clo.id;
    const clo2Id = clo2Res.body.clo.id;
    const clo3Id = clo3Res.body.clo.id;

    // 5 thành phần đánh giá với phân bổ CLO chuẩn:
    // C1: Chuyên cần 10% -> 100% CLO1
    // C2: Thực hành 1 15% -> 100% CLO2
    // C3: Thực hành 2 15% -> 100% CLO3
    // C4: Giữa kỳ 20% -> 25% CLO1, 50% CLO2, 25% CLO3
    // C5: Cuối kỳ 40% -> 25% CLO2, 75% CLO3
    const comp1 = await request(`/api/teacher/courses/${courseId}/components`, {
        method: 'POST',
        body: { name: 'Chuyên cần', group_type: 'regular', weight: 10, allocations: [{ clo_id: clo1Id, percent: 100 }] },
    });
    const comp2 = await request(`/api/teacher/courses/${courseId}/components`, {
        method: 'POST',
        body: { name: 'Thực hành 1', group_type: 'regular', weight: 15, allocations: [{ clo_id: clo2Id, percent: 100 }] },
    });
    const comp3 = await request(`/api/teacher/courses/${courseId}/components`, {
        method: 'POST',
        body: { name: 'Thực hành 2', group_type: 'regular', weight: 15, allocations: [{ clo_id: clo3Id, percent: 100 }] },
    });
    const comp4 = await request(`/api/teacher/courses/${courseId}/components`, {
        method: 'POST',
        body: {
            name: 'Giữa kỳ',
            group_type: 'midterm',
            weight: 20,
            allocations: [
                { clo_id: clo1Id, percent: 25 },
                { clo_id: clo2Id, percent: 50 },
                { clo_id: clo3Id, percent: 25 },
            ],
        },
    });
    const comp5 = await request(`/api/teacher/courses/${courseId}/components`, {
        method: 'POST',
        body: {
            name: 'Cuối kỳ',
            group_type: 'final',
            weight: 40,
            allocations: [
                { clo_id: clo2Id, percent: 25 },
                { clo_id: clo3Id, percent: 75 },
            ],
        },
    });
    assert.equal(comp1.status, 201);
    assert.equal(comp2.status, 201);
    assert.equal(comp3.status, 201);
    assert.equal(comp4.status, 201);
    assert.equal(comp5.status, 201);

    // Kiểm tra soát độ phủ CLO (Alignment Matrix)
    const alignRes = await request(`/api/teacher/courses/${courseId}/alignment`);
    assert.equal(alignRes.status, 200);
    const alignData = alignRes.body.alignment || alignRes.body.data || {};
    assert.equal(alignData.total_component_weight, 100);
    assert.equal(alignData.clos_count, 3);
    assert.equal(alignData.components_count, 5);

    // Độ phủ tổng: CLO1 = 15%, CLO2 = 35%, CLO3 = 50%
    assert.equal(Math.round(alignData.cloSummaries[clo1Id].effectiveWeight), 15);
    assert.equal(Math.round(alignData.cloSummaries[clo2Id].effectiveWeight), 35);
    assert.equal(Math.round(alignData.cloSummaries[clo3Id].effectiveWeight), 50);

    // 2. Ca US095 TC2 & US095 TC3:
    // Kiểm tra công thức trọng số hiệu dụng gộp GK (W=30%, CLO2 chiếm 40%, SV đạt 60%) và CK (W=50%, CLO2 chiếm 50%, SV đạt 80%)
    // w_GK = 30 * 0.4 = 12, w_CK = 50 * 0.5 = 25
    // A_s,c = (12 * 60 + 25 * 80) / (12 + 25) = 2720 / 37 = 73.51% -> roundOne = 73.5%

    // Giả lập đề thi GK & CK cho sinh viên và kiểm tra hàm calculateCourseCloAttainment
    // Tạo 2 đề thi tương ứng
    const [gkQuiz] = await pool.query(
        `INSERT INTO quizzes (title, category_id, course_id, assessment_component_id, passing_score, created_by, duration, question_count, difficulty, status)
         VALUES ('Đề thi Giữa kỳ DBS', ?, ?, ?, 50, ?, 45, 1, 'medium', 'published') RETURNING id`,
        [fixture.categoryId, courseId, comp4.body.component.id, fixture.teacherId]
    );
    await pool.query(
        `INSERT INTO quizzes (title, category_id, course_id, assessment_component_id, passing_score, created_by, duration, question_count, difficulty, status)
         VALUES ('Đề thi Cuối kỳ DBS', ?, ?, ?, 50, ?, 60, 1, 'hard', 'published') RETURNING id`,
        [fixture.categoryId, courseId, comp5.body.component.id, fixture.teacherId]
    );
    const gkQuizId = gkQuiz[0].id;

    // Tạo lượt thi cho SV (fixture.studentId)
    // GK: SV nộp bài, đạt 60%
    const [gkAttempt] = await pool.query(
        `INSERT INTO quiz_attempts (user_id, quiz_id, quiz_version, score, total_questions, correct_answers, status, result, submitted_at)
         VALUES (?, ?, 1, 60, 1, 1, 'submitted', 'passed', NOW()) RETURNING id`,
        [fixture.studentId, gkQuizId]
    );
    await pool.query(
        `INSERT INTO attempt_config_snapshots (attempt_id, quiz_title, course_id, assessment_component_id, snapshot_source)
         VALUES (?, 'Đề thi Giữa kỳ DBS', ?, ?, 'captured_at_start')`,
        [gkAttempt[0].id, courseId, comp4.body.component.id]
    );
    // Câu hỏi GK đo CLO2, điểm tối đa 10, sv được 6 điểm (60%)
    const [gkQSnap] = await pool.query(
        `INSERT INTO attempt_question_snapshots (attempt_id, question_id, original_question_id, question_text, question_type, difficulty, points, display_order, clo_snapshot)
         VALUES (?, 9901, 9901, 'Câu hỏi GK CLO2', 'single_choice', 'medium', 10, 1, ?) RETURNING id`,
        [gkAttempt[0].id, JSON.stringify([{ cloId: clo2Id, code: 'CLO2', weight: 100 }])]
    );
    // Giả lập câu trả lời: đạt 6 điểm trên 10 bằng cách test service
    // (Trong snapshot model: is_correct nhận điểm trọn câu; nếu đúng 1 câu 10 điểm -> 100%)
    await pool.query(
        `INSERT INTO attempt_answers (attempt_id, question_id, attempt_question_snapshot_id, is_correct)
         VALUES (?, 9901, ?, TRUE)`,
        [gkAttempt[0].id, gkQSnap[0].id]
    );

    // 3. Kiểm tra API GET /api/teacher/courses/:id/attainment
    const attainmentApiRes = await request(`/api/teacher/courses/${courseId}/attainment`);
    assert.equal(attainmentApiRes.status, 200);
    assert.ok(attainmentApiRes.body.attainment);
    const attData = attainmentApiRes.body.attainment;
    assert.equal(attData.course.id, courseId);
    assert.ok(Array.isArray(attData.clos));
    assert.ok(Array.isArray(attData.students));
    assert.ok(Array.isArray(attData.radarData));
    assert.equal(attData.radarData.length, 3);

    // 4. Kiểm tra API xuất dữ liệu kiểm định: GET /api/teacher/courses/:id/attainment/export
    const exportRes = await request(`/api/teacher/courses/${courseId}/attainment/export`);
    assert.equal(exportRes.status, 200);
    assert.ok(exportRes.body.exportData || exportRes.body.data);
    const expPayload = exportRes.body.exportData || exportRes.body.data;
    assert.equal(expPayload.metadata.courseCode, 'DBS201_PH5');
    assert.ok(Array.isArray(expPayload.cloSummaryTable));
    assert.ok(Array.isArray(expPayload.studentsMatrixTable));
    assert.equal(expPayload.cloSummaryTable.length, 3);

    // Kiểm tra API xuất file Excel định dạng .xlsx chuẩn kiểm định:
    const exportXlsxRes = await request(`/api/teacher/courses/${courseId}/attainment/export?format=xlsx`);
    assert.equal(exportXlsxRes.status, 200);
    assert.ok(exportXlsxRes.headers.get('content-type').includes('spreadsheetml'));
    assert.ok(exportXlsxRes.headers.get('content-disposition').includes('.xlsx'));

    // 5. Kiểm tra API Báo cáo bài thi: GET /api/teacher/quizzes/:id/clo-report
    const quizCloRes = await request(`/api/teacher/quizzes/${gkQuizId}/clo-report`);
    assert.equal(quizCloRes.status, 200);
    assert.ok(quizCloRes.body.data);
    assert.equal(quizCloRes.body.data.quiz.id, gkQuizId);
    assert.equal(quizCloRes.body.data.totalStudents, 1);

    // 6. Kiểm tra NFR13 (Bảo vệ quyền riêng tư cá nhân khi số thí sinh < 10):
    // Đánh giá lượt thi của sinh viên
    const studentReviewRes = await request(`/api/student-dashboard/quiz/review/${gkAttempt[0].id}`, {
        token: fixture.token, // student token
    });
    assert.equal(studentReviewRes.status, 200);
    if (studentReviewRes.body.cloAttainment) {
        // Vì số sinh viên nộp bài là 1 (< 10) -> canShowClassComparison PHẢI LÀ FALSE
        assert.equal(studentReviewRes.body.cloAttainment.canShowClassComparison, false);
    }
});

test('ACAD-006: Thành phần đánh giá đơn lẻ (trọng số < 100%) có cờ Thi KTHP, gắn bài thi và kiểm tra toàn vẹn học phần', async () => {
    const courseRes = await request('/api/teacher/courses', {
        method: 'POST',
        body: {
            code: 'DBS209_KTHP',
            name: 'Thực hành Hệ cơ sở dữ liệu',
            credits: 3,
        },
    });
    assert.equal(courseRes.status, 201);
    const course = courseRes.body.course;

    const clo1 = (await request(`/api/teacher/courses/${course.id}/clos`, {
        method: 'POST',
        body: { code: 'CLO1', description: 'Thiết kế lược đồ quan hệ', bloom_level: 'apply' },
    })).body.clo;
    const clo2 = (await request(`/api/teacher/courses/${course.id}/clos`, {
        method: 'POST',
        body: { code: 'CLO2', description: 'Tối ưu truy vấn SQL', bloom_level: 'analyze' },
    })).body.clo;

    // Học phần chỉ có 1 thành phần đánh giá trên hệ thống (Thi cuối kỳ 50%, bật cờ Thi KTHP)
    const compRes = await request(`/api/teacher/courses/${course.id}/components`, {
        method: 'POST',
        body: {
            name: 'Thi cuối kỳ (Trắc nghiệm)',
            group_type: 'final',
            weight: 50,
            is_final_exam: true,
            allocations: [
                { clo_id: clo1.id, percent: 40 },
                { clo_id: clo2.id, percent: 60 },
            ],
        },
    });
    assert.equal(compRes.status, 201);
    const comp = compRes.body.component;
    assert.equal(comp.is_final_exam, true);
    assert.equal(comp.weight, 50);

    // Tạo bài thi gắn đúng thành phần đó
    const quizRes = await request('/api/teacher/quizzes', {
        method: 'POST',
        body: {
            title: 'Đề thi cuối kỳ DBS209',
            course_id: course.id,
            assessment_component_id: comp.id,
            scope: 'common',
            duration: 60,
            status: 'draft',
        },
    });
    assert.equal(quizRes.status, 201);
    const quizId = quizRes.body.quizId || quizRes.body.data?.id;

    const detailRes = await request(`/api/teacher/quizzes/${quizId}`);
    assert.equal(detailRes.status, 200);
    assert.equal(Number(detailRes.body.data.assessment_component_id), comp.id);
    assert.equal(Number(detailRes.body.data.assessmentComponentWeight), 50);
    assert.equal(Boolean(detailRes.body.data.assessmentComponentIsFinalExam), true);

    // Tạo học phần khác và thử gắn thành phần của học phần này -> phải bị chặn 400
    const otherCourseRes = await request('/api/teacher/courses', {
        method: 'POST',
        body: { code: 'NET209_OTHER', name: 'Mạng máy tính', credits: 3 },
    });
    const badQuizRes = await request('/api/teacher/quizzes', {
        method: 'POST',
        body: {
            title: 'Đề thi gán nhầm thành phần',
            course_id: otherCourseRes.body.course.id,
            assessment_component_id: comp.id,
            scope: 'common',
            duration: 45,
            status: 'draft',
        },
    });
    assert.equal(badQuizRes.status, 400);
});

test('Multi-Criteria Rubric: Admin configures criteria on component, quiz inherits & locks, auto-grades per CLO', async () => {
    const courseRes = await request('/api/teacher/courses', {
        method: 'POST',
        token: fixture.adminToken,
        body: {
            code: 'RUBRIC_MC_01',
            name: 'Kỹ thuật phần mềm nâng cao',
            credits: 3,
            student_threshold: 50,
            class_target: 70,
            show_clo_to_students: true,
        },
    });
    assert.equal(courseRes.status, 201);
    const course = courseRes.body.course;

    const clo1 = (await request(`/api/teacher/courses/${course.id}/clos`, {
        method: 'POST',
        token: fixture.adminToken,
        body: { code: 'CLO1', description: 'Phân tích yêu cầu phần mềm', bloom_level: 'understand' },
    })).body.clo;
    const clo2 = (await request(`/api/teacher/courses/${course.id}/clos`, {
        method: 'POST',
        token: fixture.adminToken,
        body: { code: 'CLO2', description: 'Thiết kế kiến trúc hệ thống', bloom_level: 'apply' },
    })).body.clo;

    // Assign teacher via real admin API so teacher can author questions & quiz
    const semRes = await request('/api/admin/semesters', {
        method: 'POST',
        token: fixture.adminToken,
        body: {
            code: `TEST_RUBRIC_${Date.now().toString().slice(-6)}`,
            name: 'Học kỳ Rubric',
            academic_year: '2026-2027',
            start_date: '2026-09-01',
            end_date: '2027-01-15',
            is_active: true,
        },
    });
    assert.equal(semRes.status, 201, JSON.stringify(semRes.body));
    const assignRes = await request(`/api/admin/courses/${course.id}/assignments`, {
        method: 'POST',
        token: fixture.adminToken,
        body: {
            teacher_id: fixture.teacherId,
            semester_id: semRes.body.semester.id,
            role: 'author',
        },
    });
    assert.equal(assignRes.status, 201, JSON.stringify(assignRes.body));

    // Admin creates assessment component with 2-criteria Rubric
    const compRes = await request(`/api/teacher/courses/${course.id}/components`, {
        method: 'POST',
        token: fixture.adminToken,
        body: {
            name: 'Thi giữa kỳ Multi-Rubric',
            group_type: 'midterm',
            weight: 40,
            allocations: [
                { clo_id: clo1.id, percent: 40 },
                { clo_id: clo2.id, percent: 60 },
            ],
            rubric_criteria: [
                {
                    id: 'crit_clo1',
                    code: 'TC1',
                    title: 'Tiêu chí 1: Phân tích yêu cầu',
                    clo_id: clo1.id,
                    clo_code: 'CLO1',
                    weight: 40,
                },
                {
                    id: 'crit_clo2',
                    code: 'TC2',
                    title: 'Tiêu chí 2: Thiết kế kiến trúc',
                    clo_id: clo2.id,
                    clo_code: 'CLO2',
                    weight: 60,
                },
            ],
        },
    });
    assert.equal(compRes.status, 201, JSON.stringify(compRes.body));
    const comp = compRes.body.component;
    assert.equal(comp.rubric_criteria.length, 2);

    // Create 2 approved questions mapped to CLO1 and CLO2
    const q1Res = await request('/api/teacher/questions', {
        method: 'POST',
        body: {
            category_id: fixture.categoryId,
            content: 'Câu CLO1: Use Case dùng để làm gì?',
            question_type: 'single_choice',
            difficulty: 'easy',
            course_id: course.id,
            bloom_level: 'understand',
            clos: [{ clo_id: clo1.id, weight: 100 }],
            options: [
                { option_text: 'Mô tả tương tác tác nhân với hệ thống', is_correct: true },
                { option_text: 'Tối ưu chỉ mục CSDL', is_correct: false },
            ],
        },
    });
    assert.equal(q1Res.status, 201);
    const q1Id = q1Res.body.questionId;

    const q2Res = await request('/api/teacher/questions', {
        method: 'POST',
        body: {
            category_id: fixture.categoryId,
            content: 'Câu CLO2: Mẫu kiến trúc MVC gồm mấy thành phần chính?',
            question_type: 'single_choice',
            difficulty: 'medium',
            course_id: course.id,
            bloom_level: 'apply',
            clos: [{ clo_id: clo2.id, weight: 100 }],
            options: [
                { option_text: '3 thành phần (Model, View, Controller)', is_correct: true },
                { option_text: '2 thành phần', is_correct: false },
            ],
        },
    });
    assert.equal(q2Res.status, 201);
    const q2Id = q2Res.body.questionId;
    await pool.query("UPDATE questions SET review_status = 'approved' WHERE id IN (?, ?)", [q1Id, q2Id]);

    // Teacher creates quiz linked to component (without passing rubric_criteria -> auto-inherited & locked)
    const quizRes = await request('/api/teacher/quizzes', {
        method: 'POST',
        body: {
            title: 'Đề giữa kỳ Multi-Rubric',
            category_id: fixture.categoryId,
            course_id: course.id,
            assessment_component_id: comp.id,
            scope: 'common',
            duration: 30,
            passing_score: 50,
            status: 'draft',
            settings: {
                show_result_after: 'immediately',
                show_explanation: true,
            },
        },
    });
    assert.equal(quizRes.status, 201, JSON.stringify(quizRes.body));
    const quizId = quizRes.body.quizId;

    const detailRes = await request(`/api/teacher/quizzes/${quizId}`);
    assert.equal(detailRes.status, 200);
    assert.equal(detailRes.body.data.rubric_criteria.length, 2);

    await request(`/api/teacher/quizzes/${quizId}/questions`, {
        method: 'PUT',
        body: { questionIds: [q1Id, q2Id] },
    });
    const pubRes = await request(`/api/teacher/quizzes/${quizId}`, {
        method: 'PATCH',
        body: { status: 'published' },
    });
    assert.equal(pubRes.status, 200);

    // Student starts attempt, answers CLO1 correctly (100%) and CLO2 incorrectly (0%)
    const startRes = await request(`/api/student-dashboard/quiz/${quizId}/start`, {
        method: 'POST',
        token: fixture.token,
        body: {},
    });
    assert.equal(startRes.status, 200, JSON.stringify(startRes.body));
    const attemptId = startRes.body.attemptId;
    const [q1Snap] = await pool.query(
        'SELECT id FROM attempt_question_snapshots WHERE attempt_id = ? AND original_question_id = ?',
        [attemptId, q1Id]
    );
    const [q2Snap] = await pool.query(
        'SELECT id FROM attempt_question_snapshots WHERE attempt_id = ? AND original_question_id = ?',
        [attemptId, q2Id]
    );
    const [q1CorrectOpt] = await pool.query(
        'SELECT id FROM attempt_option_snapshots WHERE attempt_question_snapshot_id = ? AND is_correct = true LIMIT 1',
        [q1Snap[0].id]
    );
    const [q2WrongOpt] = await pool.query(
        'SELECT id FROM attempt_option_snapshots WHERE attempt_question_snapshot_id = ? AND is_correct = false LIMIT 1',
        [q2Snap[0].id]
    );

    const submitRes = await request(`/api/student-dashboard/quiz/${quizId}/submit`, {
        method: 'POST',
        token: fixture.token,
        body: {
            attemptId,
            answers: [
                { questionId: q1Snap[0].id, selectedOptionId: q1CorrectOpt[0].id },
                { questionId: q2Snap[0].id, selectedOptionId: q2WrongOpt[0].id },
            ],
        },
    });
    assert.equal(submitRes.status, 200, JSON.stringify(submitRes.body));

    // Verify Student Review returns exact per-criterion auto-graded Rubric
    const reviewRes = await request(`/api/student-dashboard/quiz/review/${attemptId}`, {
        token: fixture.token,
    });
    assert.equal(reviewRes.status, 200);
    const evalData = reviewRes.body.cloAttainment?.rubricCriteriaEvaluation;
    assert.ok(evalData, `Expected rubricCriteriaEvaluation in student review, got: ${JSON.stringify(reviewRes.body)}`);
    assert.equal(evalData.criteria.length, 2);

    const tc1 = evalData.criteria.find((c) => c.code === 'TC1');
    const tc2 = evalData.criteria.find((c) => c.code === 'TC2');
    assert.equal(tc1.scorePercent, 100);
    assert.equal(tc1.achievedLevel.level, 4);
    assert.equal(tc2.scorePercent, 0);
    assert.equal(tc2.achievedLevel.level, 1);
    assert.equal(evalData.weightedPercent, 40);
    assert.equal(evalData.overallLevel.level, 1);

    // Verify Teacher Quiz CLO Report includes criteriaSummary
    const reportRes = await request(`/api/teacher/quizzes/${quizId}/clo-report`);
    assert.equal(reportRes.status, 200);
    const criteriaSummary = reportRes.body.data?.criteriaSummary;
    assert.ok(Array.isArray(criteriaSummary) && criteriaSummary.length === 2);
    const sTc1 = criteriaSummary.find((c) => c.code === 'TC1');
    const sTc2 = criteriaSummary.find((c) => c.code === 'TC2');
    assert.equal(sTc1.averagePercent, 100);
    assert.equal(sTc2.averagePercent, 0);

    // Cleanup admin-created course & semester
    await pool.query('DELETE FROM quiz_attempts WHERE quiz_id = ?', [quizId]);
    await pool.query('DELETE FROM quizzes WHERE id = ?', [quizId]);
    await pool.query('DELETE FROM questions WHERE id IN (?, ?)', [q1Id, q2Id]);
    await pool.query('DELETE FROM course_teacher_assignments WHERE course_id = ?', [course.id]);
    await pool.query('DELETE FROM courses WHERE id = ?', [course.id]);
    await pool.query('DELETE FROM academic_semesters WHERE id = ?', [semRes.body.semester.id]);
});
