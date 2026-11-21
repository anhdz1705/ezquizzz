const db = require('../../infrastructure/database/pool');
const {
    ensureTeacherOwnsCourse,
    ensureTeacherCanManageCourseSyllabus,
} = require('./courses.service');

const VALID_DOMAINS = ['cognitive', 'skill', 'attitude'];
const VALID_BLOOMS = ['remember', 'understand', 'apply', 'analyze', 'evaluate', 'create'];

const DEFAULT_CLO_RUBRIC_LEVELS = Object.freeze([
    {
        level: 1,
        code: 'L1',
        label: 'Mức 1 - Chưa đạt',
        min_percent: 0,
        max_percent: 39.99,
        tone: 'danger',
        description: 'Chưa nắm vững kiến thức nền tảng và chưa đáp ứng yêu cầu tối thiểu của chuẩn đầu ra.',
    },
    {
        level: 2,
        code: 'L2',
        label: 'Mức 2 - Đạt tối thiểu',
        min_percent: 40,
        max_percent: 54.99,
        tone: 'warning',
        description: 'Nhận biết được kiến thức cơ bản nhưng vận dụng vào bài toán thực tế còn hạn chế.',
    },
    {
        level: 3,
        code: 'L3',
        label: 'Mức 3 - Đạt chuẩn',
        min_percent: 55,
        max_percent: 79.99,
        tone: 'info',
        description: 'Hiểu rõ và vận dụng tốt kiến thức của chuẩn đầu ra để giải quyết các bài toán chuẩn.',
    },
    {
        level: 4,
        code: 'L4',
        label: 'Mức 4 - Xuất sắc',
        min_percent: 80,
        max_percent: 100,
        tone: 'success',
        description: 'Làm chủ hoàn toàn chuẩn đầu ra, phân tích và giải quyết chính xác các tình huống vận dụng cao.',
    },
]);

function normalizeRubricLevels(rawLevels) {
    let parsed = rawLevels;
    if (typeof parsed === 'string') {
        try {
            parsed = JSON.parse(parsed);
        } catch {
            parsed = null;
        }
    }
    if (!Array.isArray(parsed) || parsed.length < 2) {
        return DEFAULT_CLO_RUBRIC_LEVELS.map((item) => ({ ...item }));
    }
    const tones = ['danger', 'warning', 'info', 'success'];
    return parsed
        .map((item, idx) => {
            const levelNum = Number(item?.level || idx + 1);
            return {
                level: levelNum,
                code: String(item?.code || `L${levelNum}`).trim(),
                label: String(item?.label || `Mức ${levelNum}`).trim(),
                min_percent: Math.max(0, Math.min(100, Number(item?.min_percent ?? 0))),
                max_percent: Math.max(0, Math.min(100, Number(item?.max_percent ?? 100))),
                tone: item?.tone || tones[Math.min(idx, tones.length - 1)],
                description: String(item?.description || '').trim(),
            };
        })
        .sort((a, b) => a.level - b.level);
}

function evaluateRubricLevel(percent, rawLevels = null) {
    if (percent === null || percent === undefined || Number.isNaN(Number(percent))) {
        return null;
    }
    const numeric = Math.max(0, Math.min(100, Number(percent)));
    const levels = normalizeRubricLevels(rawLevels);
    for (let i = levels.length - 1; i >= 0; i -= 1) {
        const lvl = levels[i];
        if (numeric >= lvl.min_percent) {
            return { ...lvl };
        }
    }
    return { ...levels[0] };
}

function computeRubricDistribution(studentPercents = [], rawLevels = null) {
    const levels = normalizeRubricLevels(rawLevels);
    const validPercents = studentPercents.filter(
        (p) => p !== null && p !== undefined && !Number.isNaN(Number(p))
    );
    const total = validPercents.length;
    const counts = new Map(levels.map((l) => [l.level, 0]));

    for (const p of validPercents) {
        const matched = evaluateRubricLevel(p, levels);
        if (matched) {
            counts.set(matched.level, (counts.get(matched.level) || 0) + 1);
        }
    }

    return levels.map((l) => {
        const count = counts.get(l.level) || 0;
        return {
            ...l,
            student_count: count,
            rate_percent: total > 0 ? Math.round((count / total) * 1000) / 10 : 0,
        };
    });
}

async function listCourseClos(teacherId, courseId, { includeInactive = true } = {}) {
    await ensureTeacherOwnsCourse(teacherId, courseId);

    const conds = ['course_id = ?'];
    const vals = [courseId];

    if (!includeInactive) {
        conds.push('is_active = TRUE');
    }

    const [rows] = await db.query(
        `SELECT id, course_id, code, description, domain, bloom_level, level_text,
                is_core, threshold, target, rubric_levels, sort_order, is_active, created_at, updated_at,
                (SELECT COUNT(*) FROM question_clos qc JOIN questions q ON q.id = qc.question_id WHERE qc.clo_id = course_clos.id AND q.status != 'inactive') AS question_count,
                (SELECT COUNT(*) FROM question_clos qc JOIN questions q ON q.id = qc.question_id WHERE qc.clo_id = course_clos.id AND q.status != 'inactive' AND COALESCE(q.review_status, 'approved') = 'approved') AS approved_question_count,
                (SELECT COUNT(*) FROM question_clos qc JOIN questions q ON q.id = qc.question_id WHERE qc.clo_id = course_clos.id AND q.status != 'inactive' AND q.review_status = 'pending_review') AS pending_question_count,
                (SELECT COUNT(*) FROM question_clos qc JOIN questions q ON q.id = qc.question_id WHERE qc.clo_id = course_clos.id AND q.status != 'inactive' AND q.review_status = 'needs_revision') AS revision_question_count,
                (SELECT COUNT(*) FROM component_clo_allocations WHERE clo_id = course_clos.id) AS component_count
         FROM course_clos
         WHERE ${conds.join(' AND ')}
         ORDER BY sort_order ASC, code ASC`,
        vals
    );

    return rows.map((row) => ({
        ...row,
        is_core: Boolean(row.is_core),
        is_active: Boolean(row.is_active),
        threshold: row.threshold !== null ? Number(row.threshold) : null,
        target: row.target !== null ? Number(row.target) : null,
        rubric_levels: normalizeRubricLevels(row.rubric_levels),
        sort_order: Number(row.sort_order || 0),
        question_count: Number(row.question_count || 0),
        approved_question_count: Number(row.approved_question_count || 0),
        pending_question_count: Number(row.pending_question_count || 0),
        revision_question_count: Number(row.revision_question_count || 0),
        component_count: Number(row.component_count || 0),
    }));
}

async function getCloById(teacherId, cloId, { requireManageSyllabus = false } = {}) {
    const [rows] = await db.query(
        `SELECT c.*, cr.created_by AS course_owner_id
         FROM course_clos c
         JOIN courses cr ON cr.id = c.course_id
         WHERE c.id = ?`,
        [cloId]
    );

    if (!rows.length) {
        const error = new Error('Chuẩn đầu ra (CLO) không tồn tại hoặc bạn không có quyền truy cập.');
        error.statusCode = 404;
        error.code = 'CLO_NOT_FOUND';
        throw error;
    }

    const row = rows[0];
    if (requireManageSyllabus) {
        await ensureTeacherCanManageCourseSyllabus(teacherId, row.course_id);
    } else {
        await ensureTeacherOwnsCourse(teacherId, row.course_id);
    }

    return {
        ...row,
        is_core: Boolean(row.is_core),
        is_active: Boolean(row.is_active),
        threshold: row.threshold !== null ? Number(row.threshold) : null,
        target: row.target !== null ? Number(row.target) : null,
        rubric_levels: normalizeRubricLevels(row.rubric_levels),
        sort_order: Number(row.sort_order || 0),
    };
}

async function createClo(teacherId, courseId, data) {
    await ensureTeacherCanManageCourseSyllabus(teacherId, courseId);

    const code = String(data.code || '').trim().toUpperCase();
    const description = String(data.description || '').trim();

    if (!code) {
        const error = new Error('Mã chuẩn đầu ra (CLO) là bắt buộc (ví dụ: CLO1).');
        error.statusCode = 400;
        throw error;
    }
    if (!description) {
        const error = new Error('Nội dung mô tả chuẩn đầu ra là bắt buộc.');
        error.statusCode = 400;
        throw error;
    }

    // CLO-01: Unique code within course
    const [existing] = await db.query(
        'SELECT id FROM course_clos WHERE course_id = ? AND UPPER(code) = ? LIMIT 1',
        [courseId, code]
    );
    if (existing.length) {
        const error = new Error(`Mã chuẩn đầu ra "${code}" đã tồn tại trong học phần này.`);
        error.statusCode = 409;
        error.code = 'CLO_CODE_DUPLICATE';
        throw error;
    }

    const domain = VALID_DOMAINS.includes(data.domain) ? data.domain : 'cognitive';
    const bloomLevel = VALID_BLOOMS.includes(data.bloom_level) ? data.bloom_level : null;
    const levelText = String(data.level_text || '').trim() || null;
    const isCore = Boolean(data.is_core);
    const threshold = data.threshold != null ? Math.max(0, Math.min(100, Number(data.threshold))) : null;
    const target = data.target != null ? Math.max(0, Math.min(100, Number(data.target))) : null;
    const rubricLevelsJson = JSON.stringify(normalizeRubricLevels(data.rubric_levels));

    // Get next sort_order
    const [maxOrderRows] = await db.query(
        'SELECT COALESCE(MAX(sort_order), 0) AS max_order FROM course_clos WHERE course_id = ?',
        [courseId]
    );
    const sortOrder = Number(maxOrderRows[0]?.max_order || 0) + 1;

    const [result] = await db.query(
        `INSERT INTO course_clos (
            course_id, code, description, domain, bloom_level, level_text,
            is_core, threshold, target, rubric_levels, sort_order, is_active
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?::jsonb, ?, TRUE)`,
        [
            courseId,
            code,
            description,
            domain,
            bloomLevel,
            levelText,
            isCore,
            threshold,
            target,
            rubricLevelsJson,
            sortOrder,
        ]
    );

    return getCloById(teacherId, result.insertId);
}

async function updateClo(teacherId, cloId, data) {
    const existing = await getCloById(teacherId, cloId, { requireManageSyllabus: true });
    const updates = [];
    const values = [];

    if (data.code !== undefined) {
        const code = String(data.code || '').trim().toUpperCase();
        if (!code) {
            const error = new Error('Mã chuẩn đầu ra không được để trống.');
            error.statusCode = 400;
            throw error;
        }

        if (code !== existing.code) {
            // Check reference in questions or allocations
            const [refRows] = await db.query(
                `SELECT
                    (SELECT COUNT(*) FROM question_clos WHERE clo_id = ?) AS q_count,
                    (SELECT COUNT(*) FROM component_clo_allocations WHERE clo_id = ?) AS cmp_count`,
                [cloId, cloId]
            );
            const isReferenced = (Number(refRows[0]?.q_count || 0) + Number(refRows[0]?.cmp_count || 0)) > 0;
            if (isReferenced) {
                const error = new Error(`Không thể đổi mã "${existing.code}" vì đã được sử dụng trong câu hỏi hoặc đề thi.`);
                error.statusCode = 409;
                error.code = 'CLO_CODE_LOCKED';
                throw error;
            }

            const [dupRows] = await db.query(
                'SELECT id FROM course_clos WHERE course_id = ? AND UPPER(code) = ? AND id <> ? LIMIT 1',
                [existing.course_id, code, cloId]
            );
            if (dupRows.length) {
                const error = new Error(`Mã chuẩn đầu ra "${code}" đã tồn tại trong học phần này.`);
                error.statusCode = 409;
                error.code = 'CLO_CODE_DUPLICATE';
                throw error;
            }

            updates.push('code = ?');
            values.push(code);
        }
    }

    if (data.description !== undefined) {
        const description = String(data.description || '').trim();
        if (!description) {
            const error = new Error('Nội dung mô tả chuẩn đầu ra không được để trống.');
            error.statusCode = 400;
            throw error;
        }
        updates.push('description = ?');
        values.push(description);
    }

    if (data.domain !== undefined && VALID_DOMAINS.includes(data.domain)) {
        updates.push('domain = ?');
        values.push(data.domain);
    }

    if (data.bloom_level !== undefined) {
        const bloom = VALID_BLOOMS.includes(data.bloom_level) ? data.bloom_level : null;
        updates.push('bloom_level = ?');
        values.push(bloom);
    }

    if (data.level_text !== undefined) {
        updates.push('level_text = ?');
        values.push(String(data.level_text || '').trim() || null);
    }

    if (data.is_core !== undefined) {
        updates.push('is_core = ?');
        values.push(Boolean(data.is_core));
    }

    if (data.threshold !== undefined) {
        const threshold = data.threshold != null ? Math.max(0, Math.min(100, Number(data.threshold))) : null;
        updates.push('threshold = ?');
        values.push(threshold);
    }

    if (data.target !== undefined) {
        const target = data.target != null ? Math.max(0, Math.min(100, Number(data.target))) : null;
        updates.push('target = ?');
        values.push(target);
    }

    if (data.is_active !== undefined) {
        updates.push('is_active = ?');
        values.push(Boolean(data.is_active));
    }

    if (data.rubric_levels !== undefined) {
        updates.push('rubric_levels = ?::jsonb');
        values.push(JSON.stringify(normalizeRubricLevels(data.rubric_levels)));
    }

    if (!updates.length) {
        return existing;
    }

    updates.push('updated_at = CURRENT_TIMESTAMP');
    values.push(cloId);

    await db.query(`UPDATE course_clos SET ${updates.join(', ')} WHERE id = ?`, values);
    return getCloById(teacherId, cloId);
}

async function deleteClo(teacherId, cloId) {
    const existing = await getCloById(teacherId, cloId, { requireManageSyllabus: true });

    // CLO-03: Check if referenced in questions or assessment component allocations
    const [refRows] = await db.query(
        `SELECT
            (SELECT COUNT(*) FROM question_clos WHERE clo_id = ?) AS question_count,
            (SELECT COUNT(*) FROM component_clo_allocations WHERE clo_id = ?) AS component_count`,
        [cloId, cloId]
    );

    const questionCount = Number(refRows[0]?.question_count || 0);
    const componentCount = Number(refRows[0]?.component_count || 0);

    if (questionCount > 0 || componentCount > 0) {
        // Soft delete: toggle is_active to FALSE
        await db.query('UPDATE course_clos SET is_active = FALSE, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [cloId]);
        return {
            deactivated: true,
            message: `CLO "${existing.code}" đang được tham chiếu (${questionCount} câu hỏi, ${componentCount} thành phần đánh giá). Đã chuyển sang trạng thái "Ngừng dùng".`,
        };
    }

    // Completely unreferenced -> safe to hard delete
    await db.query('DELETE FROM course_clos WHERE id = ?', [cloId]);
    return {
        deleted: true,
        message: `Đã xóa chuẩn đầu ra "${existing.code}" thành công.`,
    };
}

async function updateClosOrder(teacherId, courseId, orderedIds = []) {
    await ensureTeacherCanManageCourseSyllabus(teacherId, courseId);
    if (!Array.isArray(orderedIds) || !orderedIds.length) {
        return listCourseClos(teacherId, courseId);
    }

    for (let index = 0; index < orderedIds.length; index++) {
        await db.query(
            'UPDATE course_clos SET sort_order = ? WHERE id = ? AND course_id = ?',
            [index + 1, orderedIds[index], courseId]
        );
    }

    return listCourseClos(teacherId, courseId);
}

module.exports = {
    DEFAULT_CLO_RUBRIC_LEVELS,
    normalizeRubricLevels,
    evaluateRubricLevel,
    computeRubricDistribution,
    listCourseClos,
    getCloById,
    createClo,
    updateClo,
    deleteClo,
    updateClosOrder,
};
