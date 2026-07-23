const db = require('../db');

const TYPES = new Set(['university', 'college', 'academy', 'institute', 'other']);
const STATUSES = new Set(['active', 'inactive', 'pending', 'rejected']);

function clean(value) {
    return typeof value === 'string' ? value.trim() : value;
}

function cleanLower(value) {
    return clean(value)?.toLowerCase();
}

function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email || '');
}

function isValidDomain(domain) {
    return /^(?!-)([a-z0-9-]+\.)+[a-z]{2,}$/i.test(domain || '');
}

function isValidUrl(url) {
    return /^https?:\/\/[^\s]+\.[^\s]+$/i.test(url || '');
}

function getEmailDomain(email) {
    return cleanLower(email)?.split('@')[1] || '';
}

function normalizeType(type) {
    return TYPES.has(type) ? type : 'university';
}

function normalizePayload(body = {}) {
    return {
        name: clean(body.name),
        short_name: clean(body.shortName || body.short_name),
        institution_code: clean(body.institutionCode || body.institution_code),
        type: normalizeType(clean(body.type)),
        province: clean(body.province),
        website: clean(body.website),
        email_domain: cleanLower(body.emailDomain || body.email_domain),
        source: clean(body.source),
        suggested_by_name: clean(body.suggestedByName || body.suggested_by_name),
        suggested_by_email: cleanLower(body.suggestedByEmail || body.suggested_by_email),
        admin_note: clean(body.adminNote || body.admin_note || body.note),
    };
}

function mapInstitution(row = {}) {
    return {
        id: row.id,
        name: row.name,
        shortName: row.short_name,
        short_name: row.short_name,
        institutionCode: row.institution_code,
        institution_code: row.institution_code,
        type: row.type,
        province: row.province,
        website: row.website,
        emailDomain: row.email_domain,
        email_domain: row.email_domain,
        status: row.status,
        source: row.source,
        suggestedByName: row.suggested_by_name,
        suggested_by_name: row.suggested_by_name,
        suggestedByEmail: row.suggested_by_email,
        suggested_by_email: row.suggested_by_email,
        adminNote: row.admin_note,
        admin_note: row.admin_note,
        createdAt: row.created_at,
        created_at: row.created_at,
        updatedAt: row.updated_at,
        updated_at: row.updated_at,
    };
}

function mapPublicInstitution(row = {}) {
    return {
        id: row.id,
        name: row.name,
        shortName: row.short_name,
        short_name: row.short_name,
        institutionCode: row.institution_code,
        institution_code: row.institution_code,
        type: row.type,
        province: row.province,
        website: row.website,
        emailDomain: row.email_domain,
        email_domain: row.email_domain,
        status: row.status,
    };
}

function buildInstitutionFilters(query = {}, { activeOnly = false } = {}) {
    const conditions = [];
    const values = [];

    if (activeOnly) {
        conditions.push("status = 'active'");
    } else if (query.status && STATUSES.has(query.status)) {
        conditions.push('status = ?');
        values.push(query.status);
    }

    if (query.type && TYPES.has(query.type)) {
        conditions.push('type = ?');
        values.push(query.type);
    }

    if (query.province?.trim()) {
        conditions.push('province LIKE ?');
        values.push(`%${query.province.trim()}%`);
    }

    const keyword = clean(query.keyword || query.q);
    if (keyword) {
        const pattern = `%${keyword}%`;
        conditions.push(`(
            name LIKE ?
            OR short_name LIKE ?
            OR institution_code LIKE ?
            OR province LIKE ?
            OR website LIKE ?
            OR email_domain LIKE ?
        )`);
        values.push(pattern, pattern, pattern, pattern, pattern, pattern);
    }

    return {
        whereSql: conditions.length ? `WHERE ${conditions.join(' AND ')}` : '',
        values,
    };
}

async function getInstitutionForAdmin(id) {
    const [rows] = await db.query('SELECT * FROM education_institutions WHERE id = ? LIMIT 1', [id]);
    return rows[0] || null;
}

async function findDuplicateInstitution({ name, website }, ignoreId = null) {
    const conditions = [];
    const values = [];

    if (name) {
        conditions.push('LOWER(name) = LOWER(?)');
        values.push(name);
    }
    if (website) {
        conditions.push('LOWER(website) = LOWER(?)');
        values.push(website);
    }

    if (!conditions.length) return null;
    if (ignoreId) values.push(Number(ignoreId));

    const [rows] = await db.query(
        `SELECT id, name, website
         FROM education_institutions
         WHERE (${conditions.join(' OR ')}) ${ignoreId ? 'AND id <> ?' : ''}
         LIMIT 1`,
        values
    );
    return rows[0] || null;
}

function validateInstitutionPayload(payload, { requireName = true } = {}) {
    if (requireName && !payload.name) return 'Vui lòng nhập tên cơ sở giáo dục.';
    if (payload.website && !isValidUrl(payload.website)) return 'Website chính thức không hợp lệ.';
    if (payload.email_domain && !isValidDomain(payload.email_domain)) return 'Domain email không hợp lệ.';
    if (payload.suggested_by_email && !isValidEmail(payload.suggested_by_email)) return 'Email người đề xuất không hợp lệ.';
    return null;
}

exports.searchInstitutions = async (req, res, next) => {
    try {
        const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 20);
        const { whereSql, values } = buildInstitutionFilters(req.query, { activeOnly: true });
        const [rows] = await db.query(
            `SELECT id, name, short_name, institution_code, type, province, website, email_domain, status
             FROM education_institutions
             ${whereSql}
             ORDER BY
                CASE WHEN short_name = ? THEN 0 ELSE 1 END,
                name ASC
             LIMIT ?`,
            [...values, clean(req.query.keyword || req.query.q) || '', limit]
        );

        res.json(rows.map(mapPublicInstitution));
    } catch (error) {
        next(error);
    }
};

exports.getInstitution = async (req, res, next) => {
    try {
        const [rows] = await db.query(
            `SELECT id, name, short_name, institution_code, type, province, website, email_domain, status
             FROM education_institutions
             WHERE id = ? AND status = 'active'
             LIMIT 1`,
            [req.params.id]
        );

        if (!rows.length) {
            return res.status(404).json({ message: 'Không tìm thấy cơ sở giáo dục.' });
        }

        res.json({ success: true, data: mapPublicInstitution(rows[0]) });
    } catch (error) {
        next(error);
    }
};

exports.verifyEmailDomain = async (req, res, next) => {
    try {
        const institutionId = Number(req.body?.institutionId || req.body?.institution_id);
        const email = cleanLower(req.body?.email);

        if (!isValidEmail(email)) {
            return res.json({
                success: true,
                status: 'invalid_email',
                message: 'Email không hợp lệ.',
                emailDomain: null,
                institutionDomain: null,
            });
        }

        const [rows] = await db.query(
            `SELECT id, name, email_domain
             FROM education_institutions
             WHERE id = ? AND status = 'active'
             LIMIT 1`,
            [institutionId]
        );

        if (!rows.length) {
            return res.status(404).json({ message: 'Không tìm thấy cơ sở giáo dục.' });
        }

        const institution = rows[0];
        const emailDomain = getEmailDomain(email);
        const institutionDomain = cleanLower(institution.email_domain);

        if (!institutionDomain) {
            return res.json({
                success: true,
                status: 'unknown',
                message: 'Cơ sở giáo dục này chưa có domain email trong hệ thống. Hồ sơ vẫn có thể gửi và admin sẽ kiểm tra thủ công.',
                emailDomain,
                institutionDomain: null,
            });
        }

        const matched = emailDomain === institutionDomain;
        res.json({
            success: true,
            status: matched ? 'matched' : 'mismatched',
            message: matched
                ? 'Email công tác khớp với domain của cơ sở giáo dục đã chọn.'
                : 'Email công tác chưa khớp với domain đã ghi nhận của cơ sở giáo dục. Hồ sơ vẫn có thể gửi nhưng admin sẽ kiểm tra thêm.',
            emailDomain,
            institutionDomain,
        });
    } catch (error) {
        next(error);
    }
};

exports.suggestInstitution = async (req, res, next) => {
    try {
        const payload = normalizePayload(req.body);
        const validationMessage = validateInstitutionPayload(payload);
        if (validationMessage) return res.status(400).json({ message: validationMessage });

        const duplicate = await findDuplicateInstitution(payload);
        if (duplicate) {
            return res.status(409).json({
                message: 'Cơ sở giáo dục này có thể đã tồn tại trong hệ thống. Vui lòng thử tìm lại bằng tên viết tắt, tỉnh/thành phố hoặc domain.',
                duplicate: mapPublicInstitution(duplicate),
            });
        }

        const [result] = await db.query(
            `INSERT INTO education_institutions (
                name, short_name, institution_code, type, province, website, email_domain,
                status, source, suggested_by_name, suggested_by_email, admin_note
             )
             VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?)`,
            [
                payload.name,
                payload.short_name || null,
                payload.institution_code || null,
                payload.type,
                payload.province || null,
                payload.website || null,
                payload.email_domain || null,
                'public_suggestion',
                payload.suggested_by_name || null,
                payload.suggested_by_email || null,
                null,
            ]
        );

        res.status(201).json({
            success: true,
            message: 'Yêu cầu bổ sung cơ sở giáo dục đã được gửi. Admin sẽ kiểm tra và cập nhật danh sách trong thời gian sớm nhất.',
            id: result.insertId,
        });
    } catch (error) {
        next(error);
    }
};

exports.getAdminInstitutions = async (req, res, next) => {
    try {
        const { whereSql, values } = buildInstitutionFilters(req.query);
        const [rows] = await db.query(
            `SELECT id, name, short_name, institution_code, type, province, website, email_domain, status, source,
                    suggested_by_name, suggested_by_email, admin_note, created_at, updated_at
             FROM education_institutions
             ${whereSql}
             ORDER BY FIELD(status, 'pending', 'active', 'inactive', 'rejected'), name ASC`,
            values
        );

        res.json({ success: true, data: rows.map(mapInstitution) });
    } catch (error) {
        next(error);
    }
};

exports.createAdminInstitution = async (req, res, next) => {
    try {
        const payload = normalizePayload(req.body);
        const validationMessage = validateInstitutionPayload(payload);
        if (validationMessage) return res.status(400).json({ message: validationMessage });

        const duplicate = await findDuplicateInstitution(payload);
        if (duplicate) {
            return res.status(409).json({ message: 'Tên hoặc website cơ sở giáo dục đã tồn tại.' });
        }

        const status = STATUSES.has(req.body?.status) ? req.body.status : 'active';
        const [result] = await db.query(
            `INSERT INTO education_institutions (
                name, short_name, institution_code, type, province, website, email_domain,
                status, source, suggested_by_name, suggested_by_email, admin_note
             )
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                payload.name,
                payload.short_name || null,
                payload.institution_code || null,
                payload.type,
                payload.province || null,
                payload.website || null,
                payload.email_domain || null,
                status,
                payload.source || 'admin',
                payload.suggested_by_name || null,
                payload.suggested_by_email || null,
                payload.admin_note || null,
            ]
        );

        res.status(201).json({ success: true, message: 'Đã thêm cơ sở giáo dục.', id: result.insertId });
    } catch (error) {
        next(error);
    }
};

exports.updateAdminInstitution = async (req, res, next) => {
    try {
        const institutionId = Number(req.params.id);
        const existing = await getInstitutionForAdmin(institutionId);
        if (!existing) return res.status(404).json({ message: 'Không tìm thấy cơ sở giáo dục.' });

        const payload = normalizePayload({ ...existing, ...req.body });
        const validationMessage = validateInstitutionPayload(payload);
        if (validationMessage) return res.status(400).json({ message: validationMessage });

        const duplicate = await findDuplicateInstitution(payload, institutionId);
        if (duplicate) return res.status(409).json({ message: 'Tên hoặc website cơ sở giáo dục đã tồn tại.' });

        const status = STATUSES.has(req.body?.status) ? req.body.status : existing.status;
        await db.query(
            `UPDATE education_institutions
             SET name = ?, short_name = ?, institution_code = ?, type = ?, province = ?,
                 website = ?, email_domain = ?, status = ?, source = ?, admin_note = ?
             WHERE id = ?`,
            [
                payload.name,
                payload.short_name || null,
                payload.institution_code || null,
                payload.type,
                payload.province || null,
                payload.website || null,
                payload.email_domain || null,
                status,
                payload.source || null,
                payload.admin_note || null,
                institutionId,
            ]
        );

        res.json({ success: true, message: 'Đã cập nhật cơ sở giáo dục.' });
    } catch (error) {
        next(error);
    }
};

exports.approveInstitution = async (req, res, next) => {
    try {
        const institutionId = Number(req.params.id);
        const adminNote = clean(req.body?.adminNote || req.body?.admin_note);
        const [result] = await db.query(
            `UPDATE education_institutions
             SET status = 'active', admin_note = ?, updated_at = NOW()
             WHERE id = ?`,
            [adminNote || null, institutionId]
        );
        if (!result.affectedRows) return res.status(404).json({ message: 'Không tìm thấy cơ sở giáo dục.' });
        res.json({ success: true, message: 'Đã duyệt cơ sở giáo dục.' });
    } catch (error) {
        next(error);
    }
};

exports.rejectInstitution = async (req, res, next) => {
    try {
        const institutionId = Number(req.params.id);
        const adminNote = clean(req.body?.adminNote || req.body?.admin_note);
        const [result] = await db.query(
            `UPDATE education_institutions
             SET status = 'rejected', admin_note = ?, updated_at = NOW()
             WHERE id = ?`,
            [adminNote || null, institutionId]
        );
        if (!result.affectedRows) return res.status(404).json({ message: 'Không tìm thấy cơ sở giáo dục.' });
        res.json({ success: true, message: 'Đã từ chối cơ sở giáo dục được đề xuất.' });
    } catch (error) {
        next(error);
    }
};

exports.deactivateInstitution = async (req, res, next) => {
    try {
        const institutionId = Number(req.params.id);
        const adminNote = clean(req.body?.adminNote || req.body?.admin_note);
        const [result] = await db.query(
            `UPDATE education_institutions
             SET status = 'inactive', admin_note = COALESCE(?, admin_note), updated_at = NOW()
             WHERE id = ?`,
            [adminNote || null, institutionId]
        );
        if (!result.affectedRows) return res.status(404).json({ message: 'Không tìm thấy cơ sở giáo dục.' });
        res.json({ success: true, message: 'Đã vô hiệu hóa cơ sở giáo dục.' });
    } catch (error) {
        next(error);
    }
};
