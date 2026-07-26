const categoriesService = require('./categories.service');

// HTTP shell — status code + message tiếng Việt giữ nguyên văn từ teacherController cũ.

exports.getCategories = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const rows = await categoriesService.listForTeacher(teacherId);
        res.json({ success: true, data: rows });
    } catch (error) { next(error); }
};

exports.createCategory = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const { name, description, icon, color = '#059669' } = req.body || {};

        if (!name?.trim()) {
            return res.status(400).json({ message: 'Tên danh mục không được để trống.' });
        }

        const category = await categoriesService.createTeacherCategory(teacherId, {
            name,
            description,
            icon,
            color,
        });

        res.status(201).json({
            success: true,
            message: 'Đã tạo danh mục cá nhân.',
            data: category,
        });
    } catch (error) { next(error); }
};
