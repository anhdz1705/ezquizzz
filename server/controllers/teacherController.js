const db = require('../db');
const Joi = require('joi');
const bcrypt = require('bcryptjs');

const TEACHER_DEFAULT_PASSWORD = 'Teacher@123';

const teacherProfileSchema = Joi.object({
    name: Joi.string().trim().min(2).max(100).required().messages({
        'string.empty': 'Vui lòng nhập họ tên.',
        'string.min': 'Họ tên phải có ít nhất 2 ký tự.',
        'string.max': 'Họ tên không được vượt quá 100 ký tự.',
        'any.required': 'Vui lòng nhập họ tên.',
    }),
    phone: Joi.string().trim().pattern(/^0(3|5|7|8|9)\d{8}$/).allow('', null).messages({
        'string.pattern.base': 'Số điện thoại không hợp lệ. Vui lòng nhập số 10 chữ số bắt đầu bằng 03, 05, 07, 08 hoặc 09.',
    }),
    bio: Joi.string().trim().max(500).allow('', null).messages({
        'string.max': 'Giới thiệu không được vượt quá 500 ký tự.',
    }),
    password: Joi.string().allow('', null),
    newPassword: Joi.string().min(8).max(72).allow('', null).messages({
        'string.min': 'Mật khẩu mới cần tối thiểu 8 ký tự.',
        'string.max': 'Mật khẩu mới không được vượt quá 72 ký tự.',
    }),
}).unknown(false);

async function getTeacherProfileData(teacherId, fallback = {}) {
    const [rows] = await db.query(`
        SELECT u.id, u.name, u.email, u.avatar, u.password,
               p.phone, p.bio, p.institution, p.department, p.title, p.employee_id
        FROM users u
        LEFT JOIN teacher_profiles p ON p.user_id = u.id
        WHERE u.id = ?
    `, [teacherId]);

    const row = rows[0] || {
        id: teacherId,
        name: fallback.name,
        email: fallback.email,
        avatar: fallback.avatar || null,
        password: null,
    };
    const isDefaultPassword = row.password
        ? await bcrypt.compare(TEACHER_DEFAULT_PASSWORD, row.password)
        : false;
    const profile = { ...row };
    delete profile.password;
    return { ...profile, isDefaultPassword };
}

// ─── Dashboard Stats ────────────────────────────────
exports.getDashboardStats = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const [[quizStats], [questionStats], [attemptStats], [recentQuizzes]] = await Promise.all([
            db.query(`SELECT COUNT(*) AS total, SUM(status='published') AS published, SUM(status='draft') AS draft FROM quizzes WHERE created_by = ?`, [teacherId]),
            db.query(`SELECT COUNT(*) AS total FROM questions WHERE created_by = ? AND status = 'active'`, [teacherId]),
            db.query(`SELECT COUNT(*) AS total, COALESCE(ROUND(AVG(a.score),1),0) AS avgScore, COUNT(DISTINCT a.user_id) AS uniqueStudents FROM quiz_attempts a JOIN quizzes q ON q.id = a.quiz_id WHERE q.created_by = ? AND a.status = 'submitted'`, [teacherId]),
            db.query(`SELECT q.id, q.title, q.status, q.difficulty, q.question_count, q.created_at, c.name AS categoryName, (SELECT COUNT(*) FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.status='submitted') AS attempts, (SELECT COALESCE(ROUND(AVG(qa.score),1),0) FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.status='submitted') AS avgScore FROM quizzes q JOIN quiz_categories c ON c.id = q.category_id WHERE q.created_by = ? ORDER BY q.updated_at DESC LIMIT 5`, [teacherId]),
        ]);
        const qs = quizStats[0] || {};
        const qn = questionStats[0] || {};
        const at = attemptStats[0] || {};
        res.json({
            success: true,
            stats: { quizzes: Number(qs.total||0), published: Number(qs.published||0), drafts: Number(qs.draft||0), questions: Number(qn.total||0), attempts: Number(at.total||0), avgScore: Number(at.avgScore||0), students: Number(at.uniqueStudents||0) },
            recentQuizzes: recentQuizzes,
        });
    } catch (error) { next(error); }
};

// ─── Categories ─────────────────────────────────────
exports.getCategories = async (req, res, next) => {
    try {
        const [rows] = await db.query(`SELECT id, slug, name, color, icon FROM quiz_categories WHERE is_active = TRUE ORDER BY sort_order ASC, name ASC`);
        res.json({ success: true, data: rows });
    } catch (error) { next(error); }
};

// ─── Questions CRUD ─────────────────────────────────
exports.getQuestions = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const { search = '', category = 'all', difficulty = 'all', status = 'active' } = req.query;
        const page = Math.max(Number(req.query.page) || 1, 1);
        const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 50);
        const offset = (page - 1) * limit;
        const conds = ['q.created_by = ?'];
        const vals = [teacherId];

        if (status && status !== 'all') { conds.push('q.status = ?'); vals.push(status); }
        if (search.trim()) { const kw = `%${search.trim()}%`; conds.push('q.content LIKE ?'); vals.push(kw); }
        if (category && category !== 'all') { conds.push('q.category_id = ?'); vals.push(category); }
        if (difficulty && difficulty !== 'all') { conds.push('q.difficulty = ?'); vals.push(difficulty); }

        const where = conds.join(' AND ');
        const [[countRow], [rows]] = await Promise.all([
            db.query(`SELECT COUNT(*) AS total FROM questions q WHERE ${where}`, vals),
            db.query(`SELECT q.id, q.content, q.category_id, c.name AS categoryName, c.color AS categoryColor, q.topic, q.difficulty, q.explanation, q.status, q.created_at, (SELECT COUNT(*) FROM question_options WHERE question_id = q.id) AS optionCount, (SELECT COUNT(*) FROM question_options WHERE question_id = q.id AND is_correct = TRUE) AS correctCount FROM questions q JOIN quiz_categories c ON c.id = q.category_id WHERE ${where} ORDER BY q.created_at DESC LIMIT ? OFFSET ?`, [...vals, limit, offset]),
        ]);
        const total = Number(countRow[0]?.total || 0);
        res.json({ success: true, data: rows, pagination: { page, limit, total, totalPages: Math.max(Math.ceil(total / limit), 1) } });
    } catch (error) { next(error); }
};

exports.getQuestion = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const [qRows] = await db.query(`SELECT q.*, c.name AS categoryName FROM questions q JOIN quiz_categories c ON c.id = q.category_id WHERE q.id = ? AND q.created_by = ?`, [req.params.id, teacherId]);
        if (!qRows.length) return res.status(404).json({ message: 'Không tìm thấy câu hỏi.' });
        const [options] = await db.query(`SELECT id, option_text, is_correct, sort_order FROM question_options WHERE question_id = ? ORDER BY sort_order ASC`, [req.params.id]);
        res.json({ success: true, data: { ...qRows[0], options } });
    } catch (error) { next(error); }
};

exports.createQuestion = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const { content, category_id, topic, difficulty, explanation, options } = req.body;
        if (!content?.trim()) return res.status(400).json({ message: 'Nội dung câu hỏi không được để trống.' });
        if (!category_id) return res.status(400).json({ message: 'Vui lòng chọn danh mục.' });
        if (!options || options.length < 2) return res.status(400).json({ message: 'Cần ít nhất 2 đáp án.' });
        const hasCorrect = options.some(o => o.is_correct);
        if (!hasCorrect) return res.status(400).json({ message: 'Phải có ít nhất 1 đáp án đúng.' });

        const [result] = await db.query(`INSERT INTO questions (content, category_id, topic, difficulty, explanation, created_by) VALUES (?, ?, ?, ?, ?, ?)`, [content.trim(), category_id, topic?.trim() || null, difficulty || 'medium', explanation?.trim() || null, teacherId]);
        const questionId = result.insertId;

        for (let i = 0; i < options.length; i++) {
            await db.query(`INSERT INTO question_options (question_id, option_text, is_correct, sort_order) VALUES (?, ?, ?, ?)`, [questionId, options[i].option_text, options[i].is_correct ? 1 : 0, i + 1]);
        }
        res.status(201).json({ success: true, message: 'Tạo câu hỏi thành công.', questionId });
    } catch (error) { next(error); }
};

exports.updateQuestion = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const { content, category_id, topic, difficulty, explanation, options } = req.body;
        const [existing] = await db.query(`SELECT id FROM questions WHERE id = ? AND created_by = ?`, [req.params.id, teacherId]);
        if (!existing.length) return res.status(404).json({ message: 'Không tìm thấy câu hỏi.' });

        await db.query(`UPDATE questions SET content = ?, category_id = ?, topic = ?, difficulty = ?, explanation = ? WHERE id = ?`, [content?.trim(), category_id, topic?.trim() || null, difficulty || 'medium', explanation?.trim() || null, req.params.id]);

        if (options && options.length >= 2) {
            await db.query(`DELETE FROM question_options WHERE question_id = ?`, [req.params.id]);
            for (let i = 0; i < options.length; i++) {
                await db.query(`INSERT INTO question_options (question_id, option_text, is_correct, sort_order) VALUES (?, ?, ?, ?)`, [req.params.id, options[i].option_text, options[i].is_correct ? 1 : 0, i + 1]);
            }
        }
        res.json({ success: true, message: 'Cập nhật câu hỏi thành công.' });
    } catch (error) { next(error); }
};

exports.deleteQuestion = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const [existing] = await db.query(`SELECT id FROM questions WHERE id = ? AND created_by = ?`, [req.params.id, teacherId]);
        if (!existing.length) return res.status(404).json({ message: 'Không tìm thấy câu hỏi.' });
        await db.query(`UPDATE questions SET status = 'inactive' WHERE id = ?`, [req.params.id]);
        res.json({ success: true, message: 'Đã xóa câu hỏi.' });
    } catch (error) { next(error); }
};

// ─── Quizzes CRUD ───────────────────────────────────
exports.getQuizzes = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const page = Math.max(Number(req.query.page) || 1, 1);
        const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 50);
        const offset = (page - 1) * limit;

        const [[countRow], [rows]] = await Promise.all([
            db.query(`SELECT COUNT(*) AS total FROM quizzes WHERE created_by = ?`, [teacherId]),
            db.query(`
                SELECT q.id, q.title, q.category_id, c.name AS categoryName, q.difficulty, 
                       q.question_count, q.duration, q.status, q.created_at,
                       (SELECT COUNT(*) FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.status='submitted') AS attempts
                FROM quizzes q 
                JOIN quiz_categories c ON c.id = q.category_id 
                WHERE q.created_by = ? 
                ORDER BY q.created_at DESC 
                LIMIT ? OFFSET ?
            `, [teacherId, limit, offset]),
        ]);
        const total = Number(countRow[0]?.total || 0);
        res.json({ success: true, data: rows, pagination: { page, limit, total, totalPages: Math.max(Math.ceil(total / limit), 1) } });
    } catch (error) { next(error); }
};

exports.getQuiz = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const quizId = req.params.id;
        const [qRows] = await db.query(`SELECT q.*, c.name AS categoryName FROM quizzes q JOIN quiz_categories c ON c.id = q.category_id WHERE q.id = ? AND q.created_by = ?`, [quizId, teacherId]);
        if (!qRows.length) return res.status(404).json({ message: 'Không tìm thấy bài thi.' });
        
        const [settings] = await db.query(`SELECT * FROM quiz_settings WHERE quiz_id = ?`, [quizId]);
        const [questions] = await db.query(`
            SELECT q.id, q.content, q.difficulty, qq.order_number, qq.score 
            FROM quiz_questions qq 
            JOIN questions q ON q.id = qq.question_id 
            WHERE qq.quiz_id = ? 
            ORDER BY qq.order_number ASC
        `, [quizId]);

        res.json({ success: true, data: { ...qRows[0], settings: settings[0] || {}, questions } });
    } catch (error) { next(error); }
};

exports.createQuiz = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const { title, description, category_id, difficulty, duration, passing_score, status, settings } = req.body;
        
        if (!title?.trim()) return res.status(400).json({ message: 'Tên bài thi không được để trống.' });
        if (!category_id) return res.status(400).json({ message: 'Vui lòng chọn danh mục.' });

        const [result] = await db.query(`
            INSERT INTO quizzes (title, description, category_id, difficulty, duration, passing_score, status, created_by) 
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `, [title.trim(), description?.trim() || null, category_id, difficulty || 'medium', duration || 20, passing_score || 60, status || 'draft', teacherId]);
        
        const quizId = result.insertId;

        // Save settings
        const { shuffle_questions = false, shuffle_options = false, max_attempts = 0, show_explanation = true } = settings || {};
        await db.query(`
            INSERT INTO quiz_settings (quiz_id, shuffle_questions, shuffle_options, max_attempts, show_explanation) 
            VALUES (?, ?, ?, ?, ?)
        `, [quizId, shuffle_questions ? 1 : 0, shuffle_options ? 1 : 0, max_attempts, show_explanation ? 1 : 0]);

        res.status(201).json({ success: true, message: 'Tạo bài thi thành công.', quizId });
    } catch (error) { next(error); }
};

exports.updateQuiz = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const quizId = req.params.id;
        const { title, description, category_id, difficulty, duration, passing_score, status, settings } = req.body;
        
        const [existing] = await db.query(`SELECT id FROM quizzes WHERE id = ? AND created_by = ?`, [quizId, teacherId]);
        if (!existing.length) return res.status(404).json({ message: 'Không tìm thấy bài thi.' });

        await db.query(`
            UPDATE quizzes 
            SET title = COALESCE(?, title), description = ?, category_id = COALESCE(?, category_id), 
                difficulty = COALESCE(?, difficulty), duration = COALESCE(?, duration), 
                passing_score = COALESCE(?, passing_score), status = COALESCE(?, status) 
            WHERE id = ?
        `, [title?.trim(), description?.trim() || null, category_id, difficulty, duration, passing_score, status, quizId]);

        if (settings) {
            const { shuffle_questions, shuffle_options, max_attempts, show_explanation } = settings;
            await db.query(`
                UPDATE quiz_settings 
                SET shuffle_questions = COALESCE(?, shuffle_questions),
                    shuffle_options = COALESCE(?, shuffle_options),
                    max_attempts = COALESCE(?, max_attempts),
                    show_explanation = COALESCE(?, show_explanation)
                WHERE quiz_id = ?
            `, [
                shuffle_questions !== undefined ? (shuffle_questions ? 1 : 0) : null,
                shuffle_options !== undefined ? (shuffle_options ? 1 : 0) : null,
                max_attempts !== undefined ? max_attempts : null,
                show_explanation !== undefined ? (show_explanation ? 1 : 0) : null,
                quizId
            ]);
        }

        res.json({ success: true, message: 'Cập nhật bài thi thành công.' });
    } catch (error) { next(error); }
};

exports.deleteQuiz = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const quizId = req.params.id;
        const [existing] = await db.query(`SELECT id FROM quizzes WHERE id = ? AND created_by = ?`, [quizId, teacherId]);
        if (!existing.length) return res.status(404).json({ message: 'Không tìm thấy bài thi.' });

        await db.query(`DELETE FROM quizzes WHERE id = ?`, [quizId]);
        res.json({ success: true, message: 'Đã xóa bài thi.' });
    } catch (error) { next(error); }
};

exports.updateQuizQuestions = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const quizId = req.params.id;
        const { questionIds } = req.body;

        if (!Array.isArray(questionIds)) return res.status(400).json({ message: 'Danh sách câu hỏi không hợp lệ.' });

        const [existing] = await db.query(`SELECT id FROM quizzes WHERE id = ? AND created_by = ?`, [quizId, teacherId]);
        if (!existing.length) return res.status(404).json({ message: 'Không tìm thấy bài thi.' });

        await db.query(`DELETE FROM quiz_questions WHERE quiz_id = ?`, [quizId]);
        
        for (let i = 0; i < questionIds.length; i++) {
            await db.query(`INSERT INTO quiz_questions (quiz_id, question_id, order_number) VALUES (?, ?, ?)`, [quizId, questionIds[i], i + 1]);
        }

        await db.query(`UPDATE quizzes SET question_count = ? WHERE id = ?`, [questionIds.length, quizId]);

        res.json({ success: true, message: 'Cập nhật câu hỏi thành công.' });
    } catch (error) { next(error); }
};

// ─── Reports ────────────────────────────────────────
exports.getReports = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const [rows] = await db.query(`
            SELECT q.id, q.title, q.status,
                   COUNT(a.id) AS total_attempts,
                   COALESCE(ROUND(AVG(a.score), 1), 0) AS average_score,
                   SUM(CASE WHEN a.result = 'passed' THEN 1 ELSE 0 END) AS passed_attempts
            FROM quizzes q
            LEFT JOIN quiz_attempts a ON a.quiz_id = q.id AND a.status = 'submitted'
            WHERE q.created_by = ?
            GROUP BY q.id
            ORDER BY q.created_at DESC
        `, [teacherId]);
        res.json({ success: true, data: rows });
    } catch (error) { next(error); }
};

exports.getQuizAttempts = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const quizId = req.params.id;

        const [quiz] = await db.query('SELECT id FROM quizzes WHERE id = ? AND created_by = ?', [quizId, teacherId]);
        if (!quiz.length) return res.status(404).json({ message: 'Không tìm thấy bài thi.' });

        const [attempts] = await db.query(`
            SELECT a.id, u.name, u.email, a.score, a.time_taken_seconds, a.result, a.submitted_at
            FROM quiz_attempts a
            JOIN users u ON u.id = a.user_id
            WHERE a.quiz_id = ? AND a.status = 'submitted'
            ORDER BY a.submitted_at DESC
        `, [quizId]);
        res.json({ success: true, data: attempts });
    } catch (error) { next(error); }
};

// ─── Profile ────────────────────────────────────────
exports.getProfile = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const profile = await getTeacherProfileData(teacherId, req.user);
        res.json({ success: true, data: profile });
    } catch (error) { next(error); }
};

exports.updateProfile = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const { error, value } = teacherProfileSchema.validate(req.body || {}, {
            abortEarly: true,
            stripUnknown: true,
        });
        if (error) {
            return res.status(400).json({ message: error.details[0].message });
        }

        const { name, phone, bio, password, newPassword } = value;
        let hashedPassword = null;

        if (newPassword) {
            if (!password) {
                return res.status(400).json({ message: 'Vui lòng nhập mật khẩu hiện tại để đổi mật khẩu.' });
            }

            const [user] = await db.query('SELECT password FROM users WHERE id = ?', [teacherId]);
            if (user[0]?.password) {
                const isMatch = await bcrypt.compare(password, user[0].password);
                if (!isMatch) return res.status(400).json({ message: 'Mật khẩu cũ không đúng.' });
            }
            hashedPassword = await bcrypt.hash(newPassword, 10);
        }

        await db.query(`UPDATE users SET name = ? WHERE id = ?`, [name, teacherId]);

        await db.query(`
            INSERT INTO teacher_profiles (user_id, phone, bio) VALUES (?, ?, ?)
            ON DUPLICATE KEY UPDATE phone = VALUES(phone), bio = VALUES(bio)
        `, [teacherId, phone || null, bio || null]);

        if (hashedPassword) {
            await db.query('UPDATE users SET password = ? WHERE id = ?', [hashedPassword, teacherId]);
        }

        const profile = await getTeacherProfileData(teacherId, req.user);
        res.json({ success: true, message: 'Cập nhật hồ sơ thành công.', data: profile, profile });
    } catch (error) { next(error); }
};
