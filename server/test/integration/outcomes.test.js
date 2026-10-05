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
