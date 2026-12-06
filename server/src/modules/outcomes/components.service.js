const db = require('../../infrastructure/database/pool');
const {
    ensureTeacherOwnsCourse,
    ensureTeacherCanManageCourseSyllabus,
} = require('./courses.service');
const {
    buildDefaultRubricCriteriaFromClos,
    normalizeRubricCriteria,
    validateRubricCriteria,
} = require('./clos.service');

const VALID_GROUP_TYPES = ['regular', 'midterm', 'final'];
let assessmentComponentSchemaEnsured = false;

async function ensureAssessmentComponentSchema() {
    if (assessmentComponentSchemaEnsured) return;
    try {
        await db.query(
            `ALTER TABLE assessment_components
             ADD COLUMN IF NOT EXISTS is_final_exam BOOLEAN NOT NULL DEFAULT FALSE`
        );
        await db.query(
            `ALTER TABLE assessment_components
             ADD COLUMN IF NOT EXISTS rubric_criteria JSONB DEFAULT NULL`
        );
        assessmentComponentSchemaEnsured = true;
    } catch {
        // Fallback an toàn cho môi trường đã có cột hoặc test mock
    }
}

async function listCourseComponents(teacherId, courseId) {
    await ensureAssessmentComponentSchema();
    await ensureTeacherOwnsCourse(teacherId, courseId);

    const [components] = await db.query(
        `SELECT id, course_id, group_type, name, weight, is_final_exam, rubric_criteria, sort_order, created_at, updated_at,
                (SELECT COUNT(*) FROM quizzes WHERE assessment_component_id = assessment_components.id) AS quiz_count
         FROM assessment_components
         WHERE course_id = ?
         ORDER BY sort_order ASC, id ASC`,
        [courseId]
    );

    const [courseClos] = await db.query(
        `SELECT id, code, description, bloom_level, rubric_levels, is_active
         FROM course_clos
         WHERE course_id = ?
         ORDER BY sort_order ASC, code ASC`,
        [courseId]
    );

    const componentIds = components.map((cmp) => cmp.id);
    let allocations = [];
    if (componentIds.length > 0) {
        const [allocRows] = await db.query(
            `SELECT a.component_id, a.clo_id, a.percent,
                    c.code AS clo_code, c.description AS clo_description, c.is_active AS clo_is_active
             FROM component_clo_allocations a
             JOIN course_clos c ON c.id = a.clo_id
             WHERE a.component_id IN (?)
             ORDER BY c.sort_order ASC`,
            [componentIds]
        );
        allocations = allocRows;
    }

    const allocationsByComponent = new Map();
    for (const alloc of allocations) {
        const cmpId = Number(alloc.component_id);
        if (!allocationsByComponent.has(cmpId)) {
            allocationsByComponent.set(cmpId, []);
        }
        allocationsByComponent.get(cmpId).push({
            clo_id: Number(alloc.clo_id),
            clo_code: alloc.clo_code,
            clo_description: alloc.clo_description,
            clo_is_active: Boolean(alloc.clo_is_active),
            percent: Number(alloc.percent),
        });
    }

    return components.map((cmp) => {
        const cmpAllocs = allocationsByComponent.get(Number(cmp.id)) || [];
        const storedCriteria = normalizeRubricCriteria(cmp.rubric_criteria);
        const effectiveCriteria = storedCriteria || buildDefaultRubricCriteriaFromClos(cmpAllocs, courseClos);
        return {
            ...cmp,
            weight: Number(cmp.weight),
            is_final_exam: Boolean(cmp.is_final_exam),
            sort_order: Number(cmp.sort_order || 0),
            quiz_count: Number(cmp.quiz_count || 0),
            allocations: cmpAllocs,
            rubric_criteria: storedCriteria,
            effective_rubric_criteria: effectiveCriteria,
        };
    });
}

async function getComponentById(teacherId, componentId, { requireManageSyllabus = false } = {}) {
    await ensureAssessmentComponentSchema();
    const [rows] = await db.query(
        `SELECT ac.*, c.created_by AS course_owner_id
         FROM assessment_components ac
         JOIN courses c ON c.id = ac.course_id
         WHERE ac.id = ?`,
        [componentId]
    );

    if (!rows.length) {
        const error = new Error('Thành phần đánh giá không tồn tại hoặc bạn không có quyền truy cập.');
        error.statusCode = 404;
        error.code = 'COMPONENT_NOT_FOUND';
        throw error;
    }

    const component = rows[0];
    if (requireManageSyllabus) {
        await ensureTeacherCanManageCourseSyllabus(teacherId, component.course_id);
    } else {
        await ensureTeacherOwnsCourse(teacherId, component.course_id);
    }

    const [[allocations], [courseClos]] = await Promise.all([
        db.query(
            `SELECT a.component_id, a.clo_id, a.percent,
                    c.code AS clo_code, c.description AS clo_description, c.is_active AS clo_is_active
             FROM component_clo_allocations a
             JOIN course_clos c ON c.id = a.clo_id
             WHERE a.component_id = ?
             ORDER BY c.sort_order ASC`,
            [componentId]
        ),
        db.query(
            `SELECT id, code, description, bloom_level, rubric_levels, is_active
             FROM course_clos
             WHERE course_id = ?
             ORDER BY sort_order ASC, code ASC`,
            [component.course_id]
        ),
    ]);

    const mappedAllocations = allocations.map((alloc) => ({
        clo_id: Number(alloc.clo_id),
        clo_code: alloc.clo_code,
        clo_description: alloc.clo_description,
        clo_is_active: Boolean(alloc.clo_is_active),
        percent: Number(alloc.percent),
    }));
    const storedCriteria = normalizeRubricCriteria(component.rubric_criteria);
    const effectiveCriteria = storedCriteria || buildDefaultRubricCriteriaFromClos(mappedAllocations, courseClos);

    return {
        ...component,
        weight: Number(component.weight),
        is_final_exam: Boolean(component.is_final_exam),
        sort_order: Number(component.sort_order || 0),
        allocations: mappedAllocations,
        rubric_criteria: storedCriteria,
        effective_rubric_criteria: effectiveCriteria,
    };
}

function validateAllocations(allocations = []) {
    if (!Array.isArray(allocations) || allocations.length === 0) {
        return; // Empty allocations are allowed during draft creation
    }

    let sum = 0;
    const cloIds = new Set();

    for (const alloc of allocations) {
        const cloId = Number(alloc.clo_id);
        const percent = Math.round(Number(alloc.percent || 0) * 100) / 100;
        if (!cloId) {
            const error = new Error('CLO trong phân bổ không hợp lệ.');
            error.statusCode = 400;
            throw error;
        }
        if (cloIds.has(cloId)) {
            const error = new Error('Không được phân bổ trùng lặp cùng một CLO trong một thành phần.');
            error.statusCode = 400;
            throw error;
        }
        cloIds.add(cloId);

        if (percent <= 0 || percent > 100) {
            const error = new Error('Tỷ lệ phân bổ CLO phải lớn hơn 0% và không quá 100%.');
            error.statusCode = 400;
            throw error;
        }
        sum += percent;
    }

    // CMP-01: Sum of allocation percentages must equal 100%
    const roundedSum = Math.round(sum * 100) / 100;
    if (Math.abs(roundedSum - 100) > 0.01) {
        const error = new Error(`Phân bổ CLO của thành phần phải bằng 100% (hiện tại: ${roundedSum}%).`);
        error.statusCode = 400;
        error.code = 'COMPONENT_ALLOCATION_SUM_INVALID';
        throw error;
    }
}

async function createComponent(teacherId, courseId, data) {
    await ensureAssessmentComponentSchema();
    await ensureTeacherCanManageCourseSyllabus(teacherId, courseId);

    const name = String(data.name || '').trim();
    if (!name) {
        const error = new Error('Tên thành phần đánh giá là bắt buộc.');
        error.statusCode = 400;
        throw error;
    }

    const [dupRows] = await db.query(
        'SELECT id FROM assessment_components WHERE course_id = ? AND LOWER(TRIM(name)) = LOWER(?) LIMIT 1',
        [courseId, name]
    );
    if (dupRows.length > 0) {
        const error = new Error(`Thành phần đánh giá "${name}" đã tồn tại trong học phần này.`);
        error.statusCode = 409;
        error.code = 'COMPONENT_NAME_DUPLICATE';
        throw error;
    }

    const isFinalExam = Boolean(data.is_final_exam);
    const groupType = VALID_GROUP_TYPES.includes(data.group_type)
        ? data.group_type
        : (isFinalExam ? 'final' : 'regular');
    const resolvedIsFinalExam = isFinalExam && groupType === 'final';
    const weight = Math.round(Number(data.weight || 0) * 100) / 100;
    if (weight <= 0 || weight > 100) {
        const error = new Error('Trọng số thành phần phải lớn hơn 0% và không vượt quá 100%.');
        error.statusCode = 400;
        throw error;
    }

    const [totalWeightRows] = await db.query(
        'SELECT COALESCE(SUM(weight), 0) AS total_weight FROM assessment_components WHERE course_id = ?',
        [courseId]
    );
    const existingTotal = Number(totalWeightRows[0]?.total_weight || 0);
    if (Math.round((existingTotal + weight) * 100) / 100 > 100) {
        const error = new Error(`Tổng trọng số các thành phần đánh giá không được vượt quá 100% (Hiện tại đã có: ${existingTotal}%, thêm ${weight}% sẽ là ${Math.round((existingTotal + weight) * 100) / 100}%).`);
        error.statusCode = 400;
        throw error;
    }

    const allocations = Array.isArray(data.allocations) ? data.allocations : [];
    validateAllocations(allocations);

    // Verify all CLOs belong to course
    if (allocations.length > 0) {
        const cloIds = allocations.map((a) => Number(a.clo_id));
        const [cloRows] = await db.query(
            'SELECT id FROM course_clos WHERE course_id = ? AND id IN (?)',
            [courseId, cloIds]
        );
        if (cloRows.length !== cloIds.length) {
            const error = new Error('Một số CLO phân bổ không thuộc về học phần này.');
            error.statusCode = 400;
            throw error;
        }
    }

    let normalizedCriteriaJson = null;
    if (data.rubric_criteria !== undefined && data.rubric_criteria !== null) {
        const normalizedCriteria = normalizeRubricCriteria(data.rubric_criteria);
        validateRubricCriteria(normalizedCriteria);
        normalizedCriteriaJson = JSON.stringify(normalizedCriteria);
    }

    const [maxOrderRows] = await db.query(
        'SELECT COALESCE(MAX(sort_order), 0) AS max_order FROM assessment_components WHERE course_id = ?',
        [courseId]
    );
    const sortOrder = Number(maxOrderRows[0]?.max_order || 0) + 1;

    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        const [result] = await connection.query(
            `INSERT INTO assessment_components (course_id, group_type, name, weight, is_final_exam, rubric_criteria, sort_order)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [courseId, groupType, name, weight, resolvedIsFinalExam, normalizedCriteriaJson, sortOrder]
        );
        const componentId = result.insertId;

        for (const alloc of allocations) {
            await connection.query(
                `INSERT INTO component_clo_allocations (component_id, clo_id, percent)
                 VALUES (?, ?, ?)`,
                [componentId, Number(alloc.clo_id), Number(alloc.percent)]
            );
        }

        await connection.commit();
        return getComponentById(teacherId, componentId);
    } catch (err) {
        await connection.rollback();
        throw err;
    } finally {
        connection.release();
    }
}

async function updateComponent(teacherId, componentId, data) {
    const existing = await getComponentById(teacherId, componentId, { requireManageSyllabus: true });
    const courseId = existing.course_id;

    const updates = [];
    const values = [];

    if (data.name !== undefined) {
        const name = String(data.name || '').trim();
        if (!name) {
            const error = new Error('Tên thành phần đánh giá không được để trống.');
            error.statusCode = 400;
            throw error;
        }
        const [dupRows] = await db.query(
            'SELECT id FROM assessment_components WHERE course_id = ? AND id <> ? AND LOWER(TRIM(name)) = LOWER(?) LIMIT 1',
            [courseId, componentId, name]
        );
        if (dupRows.length > 0) {
            const error = new Error(`Thành phần đánh giá "${name}" đã tồn tại trong học phần này.`);
            error.statusCode = 409;
            error.code = 'COMPONENT_NAME_DUPLICATE';
            throw error;
        }
        updates.push('name = ?');
        values.push(name);
    }

    const nextGroupType = (data.group_type !== undefined && VALID_GROUP_TYPES.includes(data.group_type))
        ? data.group_type
        : existing.group_type;

    if (data.group_type !== undefined && VALID_GROUP_TYPES.includes(data.group_type)) {
        updates.push('group_type = ?');
        values.push(data.group_type);
    }

    if (data.is_final_exam !== undefined) {
        updates.push('is_final_exam = ?');
        values.push(Boolean(data.is_final_exam) && nextGroupType === 'final');
    } else if (data.group_type !== undefined && nextGroupType !== 'final' && existing.is_final_exam) {
        updates.push('is_final_exam = ?');
        values.push(false);
    }

    if (data.weight !== undefined) {
        const weight = Math.round(Number(data.weight || 0) * 100) / 100;
        if (weight <= 0 || weight > 100) {
            const error = new Error('Trọng số thành phần phải lớn hơn 0% và không vượt quá 100%.');
            error.statusCode = 400;
            throw error;
        }

        const [otherWeightRows] = await db.query(
            'SELECT COALESCE(SUM(weight), 0) AS total_weight FROM assessment_components WHERE course_id = ? AND id <> ?',
            [courseId, componentId]
        );
        const otherTotal = Number(otherWeightRows[0]?.total_weight || 0);
        if (Math.round((otherTotal + weight) * 100) / 100 > 100) {
            const error = new Error(`Tổng trọng số các thành phần đánh giá không được vượt quá 100% (Các thành phần khác: ${otherTotal}%, cập nhật thành ${weight}% sẽ là ${Math.round((otherTotal + weight) * 100) / 100}%).`);
            error.statusCode = 400;
            throw error;
        }

        updates.push('weight = ?');
        values.push(weight);
    }

    if (data.rubric_criteria !== undefined) {
        if (data.rubric_criteria === null) {
            updates.push('rubric_criteria = NULL');
        } else {
            const normalizedCriteria = normalizeRubricCriteria(data.rubric_criteria);
            validateRubricCriteria(normalizedCriteria);
            updates.push('rubric_criteria = ?');
            values.push(JSON.stringify(normalizedCriteria));
        }
    }

    const hasAllocationsUpdate = data.allocations !== undefined;
    if (hasAllocationsUpdate) {
        validateAllocations(data.allocations);
    }

    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        if (updates.length > 0) {
            updates.push('updated_at = CURRENT_TIMESTAMP');
            values.push(componentId);
            await connection.query(
                `UPDATE assessment_components SET ${updates.join(', ')} WHERE id = ?`,
                values
            );
        }

        if (hasAllocationsUpdate) {
            const allocations = Array.isArray(data.allocations) ? data.allocations : [];

            if (allocations.length > 0) {
                const cloIds = allocations.map((a) => Number(a.clo_id));
                const [cloRows] = await connection.query(
                    'SELECT id FROM course_clos WHERE course_id = ? AND id IN (?)',
                    [courseId, cloIds]
                );
                if (cloRows.length !== cloIds.length) {
                    const error = new Error('Một số CLO phân bổ không thuộc về học phần này.');
                    error.statusCode = 400;
                    throw error;
                }
            }

            await connection.query('DELETE FROM component_clo_allocations WHERE component_id = ?', [componentId]);

            for (const alloc of allocations) {
                await connection.query(
                    `INSERT INTO component_clo_allocations (component_id, clo_id, percent)
                     VALUES (?, ?, ?)`,
                    [componentId, Number(alloc.clo_id), Number(alloc.percent)]
                );
            }
        }

        await connection.commit();
        return getComponentById(teacherId, componentId);
    } catch (err) {
        await connection.rollback();
        throw err;
    } finally {
        connection.release();
    }
}

async function deleteComponent(teacherId, componentId) {
    const existing = await getComponentById(teacherId, componentId, { requireManageSyllabus: true });

    // Check if referenced by quizzes
    const [quizRows] = await db.query(
        'SELECT COUNT(*) AS total FROM quizzes WHERE assessment_component_id = ?',
        [componentId]
    );
    const quizCount = Number(quizRows[0]?.total || 0);
    if (quizCount > 0) {
        const error = new Error(`Không thể xóa vì thành phần đang liên kết với ${quizCount} đề thi. Hãy gỡ liên kết trước.`);
        error.statusCode = 409;
        error.code = 'COMPONENT_REFERENCED_BY_QUIZ';
        throw error;
    }

    await db.query('DELETE FROM assessment_components WHERE id = ?', [componentId]);
    return {
        deleted: true,
        message: `Đã xóa thành phần đánh giá "${existing.name}" thành công.`,
    };
}

module.exports = {
    ensureAssessmentComponentSchema,
    listCourseComponents,
    getComponentById,
    createComponent,
    updateComponent,
    deleteComponent,
};
