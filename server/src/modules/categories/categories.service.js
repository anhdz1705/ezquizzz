const db = require('../../infrastructure/database/pool');

/**
 * Categories module service — SQL chuyển nguyên văn từ teacherController
 * (nhánh teacher) và adminController (nhánh system/admin) trong ARCH-014.
 */

/* ── Teacher scope ── */

function slugify(value = '') {
    const slug = String(value)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/Đ/g, 'D')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 40);

    return slug || `category-${Date.now()}`;
}

async function ensureTeacherCanUseCategory(teacherId, categoryId, connection = db) {
    const [rows] = await connection.query(
        `SELECT id FROM quiz_categories
         WHERE id = ?
           AND is_active = TRUE
           AND (
               scope = 'system'
               OR (scope = 'teacher' AND created_by = ?)
               OR EXISTS (SELECT 1 FROM users u WHERE u.id = ? AND u.role = 'admin')
           )
         LIMIT 1`,
        [categoryId, teacherId, teacherId]
    );

    return rows.length > 0;
}

async function listForTeacher(teacherId, connection = db) {
    const [rows] = await connection.query(
        `SELECT id, slug, name, description, color, icon, scope, created_by AS createdBy,
                CASE WHEN scope = 'teacher' THEN TRUE ELSE FALSE END AS isPersonal
         FROM quiz_categories
         WHERE is_active = TRUE
           AND (scope = 'system' OR (scope = 'teacher' AND created_by = ?))
         ORDER BY FIELD(scope, 'system', 'teacher'), sort_order ASC, name ASC`,
        [teacherId]
    );
    return rows;
}

async function createTeacherCategory(teacherId, { name, description, icon, color = '#059669' }, connection = db) {
    const baseSlug = slugify(name);
    let slug = `teacher-${teacherId}-${baseSlug}`;
    const [duplicated] = await connection.query('SELECT id FROM quiz_categories WHERE slug = ? LIMIT 1', [slug]);
    if (duplicated.length) slug = `teacher-${teacherId}-${baseSlug}-${Date.now()}`;

    const [result] = await connection.query(
        `INSERT INTO quiz_categories (slug, name, description, icon, color, scope, created_by, is_active)
         VALUES (?, ?, ?, ?, ?, 'teacher', ?, TRUE)`,
        [
            slug,
            name.trim(),
            description?.trim() || null,
            icon?.trim() || null,
            color || '#059669',
            teacherId,
        ]
    );

    const [rows] = await connection.query(
        `SELECT id, slug, name, description, color, icon, scope, created_by AS createdBy,
                TRUE AS isPersonal
         FROM quiz_categories
         WHERE id = ?`,
        [result.insertId]
    );

    return rows[0];
}

/* ── System/Admin scope ── */

async function listSystemWithStats(includeInactive, connection = db) {
    const [rows] = await connection.query(`
        SELECT c.id, c.slug, c.name, c.description, c.icon, c.color,
               c.scope, c.created_by, creator.name AS creatorName,
               c.parent_id, p.name AS parentName, c.sort_order, c.is_active, c.created_at,
               COUNT(DISTINCT q.id) AS quiz_count,
               COUNT(DISTINCT ques.id) AS question_count,
               COUNT(DISTINCT qa.id) AS attempt_count
        FROM quiz_categories c
        LEFT JOIN quiz_categories p ON p.id = c.parent_id
        LEFT JOIN users creator ON creator.id = c.created_by
        LEFT JOIN quizzes q ON q.category_id = c.id
        LEFT JOIN questions ques ON ques.category_id = c.id
        LEFT JOIN quiz_attempts qa ON qa.quiz_id = q.id AND qa.status = 'submitted'
        WHERE c.scope = 'system' ${includeInactive ? '' : 'AND c.is_active = TRUE'}
        GROUP BY c.id, creator.name, p.name
        ORDER BY c.sort_order ASC, c.name ASC
    `);
    return rows;
}

async function findSlugConflict(slug, excludeId = null, connection = db) {
    const [rows] = excludeId
        ? await connection.query('SELECT id FROM quiz_categories WHERE slug = ? AND id <> ? LIMIT 1', [slug, excludeId])
        : await connection.query('SELECT id FROM quiz_categories WHERE slug = ? LIMIT 1', [slug]);
    return rows.length > 0;
}

async function insertSystemCategory(fields, connection = db) {
    const [result] = await connection.query(
        `INSERT INTO quiz_categories (slug, name, description, icon, color, scope, created_by, parent_id, sort_order, is_active)
         VALUES (?, ?, ?, ?, ?, 'system', ?, ?, ?, ?)`,
        [
            fields.slug,
            fields.name,
            fields.description,
            fields.icon,
            fields.color,
            fields.createdBy,
            fields.parentId,
            fields.sortOrder,
            fields.isActive,
        ]
    );
    return result.insertId;
}

async function getSystemCategory(categoryId, connection = db) {
    const [rows] = await connection.query(
        "SELECT * FROM quiz_categories WHERE id = ? AND scope = 'system' LIMIT 1",
        [categoryId]
    );
    return rows[0] || null;
}

async function updateSystemCategory(categoryId, fields, connection = db) {
    await connection.query(
        `UPDATE quiz_categories
         SET slug = ?, name = ?, description = ?, icon = ?, color = ?,
             parent_id = ?, sort_order = ?, is_active = ?
         WHERE id = ?`,
        [
            fields.slug,
            fields.name,
            fields.description,
            fields.icon,
            fields.color,
            fields.parentId,
            fields.sortOrder,
            fields.isActive,
            categoryId,
        ]
    );
}

async function getCategoryUsage(categoryId, connection = db) {
    const [usageRows] = await connection.query(`
        SELECT
            (SELECT COUNT(*) FROM quizzes WHERE category_id = ?) AS quiz_count,
            (SELECT COUNT(*) FROM questions WHERE category_id = ?) AS question_count
    `, [categoryId, categoryId]);
    return usageRows[0] || {};
}

async function archiveCategory(categoryId, connection = db) {
    await connection.query('UPDATE quiz_categories SET is_active = FALSE WHERE id = ?', [categoryId]);
}

async function hardDeleteCategory(categoryId, connection = db) {
    await connection.query('DELETE FROM quiz_categories WHERE id = ?', [categoryId]);
}

module.exports = {
    slugify,
    ensureTeacherCanUseCategory,
    listForTeacher,
    createTeacherCategory,
    listSystemWithStats,
    findSlugConflict,
    insertSystemCategory,
    getSystemCategory,
    updateSystemCategory,
    getCategoryUsage,
    archiveCategory,
    hardDeleteCategory,
};
