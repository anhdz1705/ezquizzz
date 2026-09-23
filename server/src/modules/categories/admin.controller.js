const categoriesService = require('./categories.service');
const { logActivity } = require('../../shared/activityLog');

// HTTP shell cho Admin — logic điều phối, status code và message tiếng Việt
// giữ nguyên văn từ adminController cũ; SQL nằm trong categories.service.

function toNumber(value) {
    return Number(value || 0);
}

// Slugify riêng của admin (slice 50 — KHÁC bản teacher slice 40, giữ nguyên).
function slugify(value = '') {
    const slug = String(value)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/Đ/g, 'D')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 50);

    return slug || `category-${Date.now()}`;
}

exports.getCategories = async (req, res, next) => {
    try {
        const includeInactive = req.query.includeInactive === 'true';
        const rows = await categoriesService.listSystemWithStats(includeInactive);

        res.json({
            success: true,
            data: rows.map((row) => ({
                ...row,
                is_active: !!row.is_active,
                quiz_count: toNumber(row.quiz_count),
                question_count: toNumber(row.question_count),
                attempt_count: toNumber(row.attempt_count),
            })),
        });
    } catch (error) {
        next(error);
    }
};

exports.createCategory = async (req, res, next) => {
    try {
        const {
            name,
            description,
            icon,
            color = '#2563eb',
            parent_id,
            sort_order = 0,
            is_active = true,
        } = req.body;

        if (!name?.trim()) {
            return res.status(400).json({ message: 'Tên danh mục không được để trống.' });
        }

        const slug = slugify(req.body.slug || name);
        if (await categoriesService.findSlugConflict(slug)) {
            return res.status(409).json({ message: 'Slug danh mục đã tồn tại.' });
        }

        const insertId = await categoriesService.insertSystemCategory({
            slug,
            name: name.trim(),
            description: description?.trim() || null,
            icon: icon?.trim() || null,
            color: color || '#2563eb',
            createdBy: req.user?.id || null,
            parentId: parent_id || null,
            sortOrder: Number(sort_order) || 0,
            isActive: is_active ? 1 : 0,
        });

        await logActivity(req, 'category_created', 'category', insertId, { slug, name: name.trim() });
        res.status(201).json({
            success: true,
            message: 'Đã thêm danh mục mới.',
            data: { id: insertId, slug },
        });
    } catch (error) {
        next(error);
    }
};

exports.updateCategory = async (req, res, next) => {
    try {
        const categoryId = Number(req.params.id);
        const existing = await categoriesService.getSystemCategory(categoryId);
        if (!existing) {
            return res.status(404).json({ message: 'Không tìm thấy danh mục.' });
        }

        const name = req.body.name !== undefined ? req.body.name?.trim() : existing.name;
        if (!name) {
            return res.status(400).json({ message: 'Tên danh mục không được để trống.' });
        }

        const slug = req.body.slug !== undefined ? slugify(req.body.slug || name) : existing.slug;
        if (await categoriesService.findSlugConflict(slug, categoryId)) {
            return res.status(409).json({ message: 'Slug danh mục đã tồn tại.' });
        }

        const parentId = req.body.parent_id !== undefined ? (req.body.parent_id || null) : existing.parent_id;
        if (Number(parentId) === categoryId) {
            return res.status(400).json({ message: 'Danh mục cha không thể là chính danh mục hiện tại.' });
        }

        await categoriesService.updateSystemCategory(categoryId, {
            slug,
            name,
            description: req.body.description !== undefined ? (req.body.description?.trim() || null) : existing.description,
            icon: req.body.icon !== undefined ? (req.body.icon?.trim() || null) : existing.icon,
            color: req.body.color || existing.color,
            parentId,
            sortOrder: req.body.sort_order !== undefined ? (Number(req.body.sort_order) || 0) : existing.sort_order,
            isActive: req.body.is_active !== undefined ? (req.body.is_active ? 1 : 0) : existing.is_active,
        });

        await logActivity(req, 'category_updated', 'category', categoryId, { slug, name });
        res.json({ success: true, message: 'Đã cập nhật danh mục.' });
    } catch (error) {
        next(error);
    }
};

exports.deleteCategory = async (req, res, next) => {
    try {
        const categoryId = Number(req.params.id);
        const existing = await categoriesService.getSystemCategory(categoryId);
        if (!existing) {
            return res.status(404).json({ message: 'Không tìm thấy danh mục.' });
        }

        const usage = await categoriesService.getCategoryUsage(categoryId);
        const hasUsage = toNumber(usage.quiz_count) + toNumber(usage.question_count) > 0;

        if (hasUsage) {
            await categoriesService.archiveCategory(categoryId);
            await logActivity(req, 'category_archived', 'category', categoryId, {
                name: existing.name,
                quiz_count: toNumber(usage.quiz_count),
                question_count: toNumber(usage.question_count),
            });
            return res.json({
                success: true,
                softDeleted: true,
                message: 'Danh mục đang có dữ liệu nên đã được chuyển sang trạng thái ẩn.',
            });
        }

        await categoriesService.hardDeleteCategory(categoryId);
        await logActivity(req, 'category_deleted', 'category', categoryId, { name: existing.name, slug: existing.slug });
        res.json({ success: true, softDeleted: false, message: 'Đã xóa danh mục.' });
    } catch (error) {
        next(error);
    }
};
