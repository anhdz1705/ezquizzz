const crypto = require('crypto');
const fs = require('fs/promises');
const path = require('path');
const db = require('../db');

const DEFAULT_STUDENT_ID = 3;
const MAX_AVATAR_SIZE = 2 * 1024 * 1024;
const AVATAR_DIR = path.join(__dirname, '..', 'uploads', 'avatars');
const allowedAvatarTypes = {
    'image/jpeg': '.jpg',
    'image/png': '.png',
    'image/webp': '.webp',
};

const difficultyMap = {
    easy: 'Dễ',
    medium: 'Trung bình',
    hard: 'Khó',
};

const sortMap = {
    recommended: 'q.progress DESC, q.rating DESC',
    duration: 'q.duration ASC, q.rating DESC',
    rating: 'q.rating DESC, q.participants DESC',
};

async function getStudentId(req) {
    const providedId = Number(req.query.userId || req.user?.id);
    if (providedId) return providedId;

    const [rows] = await db.query('SELECT id FROM users WHERE email = ? LIMIT 1', ['student@ezquizzz.vn']);
    return rows[0]?.id || DEFAULT_STUDENT_ID;
}

function formatDuration(seconds = 0) {
    const minutes = Math.floor(seconds / 60);
    const remainSeconds = seconds % 60;
    return `${String(minutes).padStart(2, '0')}:${String(remainSeconds).padStart(2, '0')}`;
}

function getBaseUrl(req) {
    return `${req.protocol}://${req.get('host')}`;
}

function getPublicAvatarUrl(req, avatarUrl) {
    if (!avatarUrl) return null;
    if (/^https?:\/\//i.test(avatarUrl)) return avatarUrl;
    return `${getBaseUrl(req)}${avatarUrl}`;
}

async function getProfile(studentId, req) {
    const [rows] = await db.query(
        `SELECT u.id, u.name, u.email, u.role, u.avatar,
                p.phone, p.school, p.major, p.bio,
                DATE_FORMAT(COALESCE(p.join_date, DATE(u.created_at)), '%d/%m/%Y') AS joinDate,
                p.avatar_url AS avatarUrl
         FROM users u
         LEFT JOIN student_profiles p ON p.user_id = u.id
         WHERE u.id = ?
         LIMIT 1`,
        [studentId]
    );

    if (!rows[0]) return null;
    return {
        ...rows[0],
        avatarUrl: getPublicAvatarUrl(req, rows[0].avatarUrl || rows[0].avatar),
    };
}

async function readRequestBody(req, maxBytes) {
    const chunks = [];
    let size = 0;

    for await (const chunk of req) {
        size += chunk.length;
        if (size > maxBytes) {
            const error = new Error('File ảnh vượt quá dung lượng 2MB.');
            error.statusCode = 413;
            throw error;
        }
        chunks.push(chunk);
    }

    return Buffer.concat(chunks);
}

function parseMultipartBody(buffer, boundary) {
    const body = buffer.toString('latin1');
    const parts = body.split(`--${boundary}`);
    const fields = {};
    let file = null;

    parts.forEach((part) => {
        if (!part || part === '--\r\n' || part === '--') return;
        const headerEnd = part.indexOf('\r\n\r\n');
        if (headerEnd === -1) return;

        const rawHeaders = part.slice(0, headerEnd);
        let content = part.slice(headerEnd + 4);
        if (content.endsWith('\r\n')) content = content.slice(0, -2);
        if (content.endsWith('--')) content = content.slice(0, -2);

        const nameMatch = rawHeaders.match(/name="([^"]+)"/);
        if (!nameMatch) return;

        const fieldName = nameMatch[1];
        const fileNameMatch = rawHeaders.match(/filename="([^"]*)"/);
        const typeMatch = rawHeaders.match(/Content-Type:\s*([^\r\n]+)/i);

        if (fileNameMatch && fileNameMatch[1]) {
            file = {
                fieldName,
                originalName: fileNameMatch[1],
                mimeType: typeMatch?.[1]?.trim() || 'application/octet-stream',
                buffer: Buffer.from(content, 'latin1'),
            };
        } else {
            fields[fieldName] = Buffer.from(content, 'latin1').toString('utf8').trim();
        }
    });

    return { fields, file };
}

function mapQuiz(row) {
    return {
        id: row.id,
        title: row.title,
        description: row.description,
        category: row.category,
        categoryName: row.categoryName,
        questions: Number(row.questions),
        duration: Number(row.duration),
        difficulty: row.difficulty,
        rating: Number(row.rating),
        passRate: Number(row.passRate),
        participants: Number(row.participants),
        progress: Number(row.progress),
        accent: row.accent,
    };
}

async function getCategoriesWithAll() {
    const [rows] = await db.query(
        `SELECT id, name AS label, color
         FROM quiz_categories
         ORDER BY sort_order ASC, name ASC`
    );

    return [
        { id: 'all', label: 'Tất cả', color: '#2563eb' },
        ...rows,
    ];
}

exports.getSummary = async (req, res, next) => {
    try {
        const studentId = await getStudentId(req);

        const [
            [quizStatsRows],
            [attemptStatsRows],
            [recommendedRows],
            [trendRows],
            [activityRows],
            profileRows,
        ] = await Promise.all([
            db.query(
                `SELECT COUNT(*) AS totalQuizzes,
                        COALESCE(SUM(duration), 0) AS totalDuration,
                        COALESCE(ROUND(AVG(progress)), 0) AS averageReady
                 FROM quizzes
                 WHERE is_published = TRUE`
            ),
            db.query(
                `SELECT COUNT(*) AS totalAttempts,
                        COALESCE(ROUND(AVG(score)), 0) AS averageScore,
                        SUM(CASE WHEN status = 'Đạt' THEN 1 ELSE 0 END) AS passedAttempts
                 FROM quiz_attempts
                 WHERE user_id = ?`,
                [studentId]
            ),
            db.query(
                `SELECT q.id, q.title, q.description, q.category_id AS category, c.name AS categoryName,
                        q.question_count AS questions, q.duration, q.difficulty,
                        q.rating, q.passing_score AS passRate, q.participants, q.progress, q.accent
                 FROM quizzes q
                 JOIN quiz_categories c ON c.id = q.category_id
                 WHERE q.is_published = TRUE
                 ORDER BY q.progress DESC, q.rating DESC
                 LIMIT 1`
            ),
            db.query(
                `SELECT CONCAT('T', MONTH(completed_at)) AS month,
                        ROUND(AVG(score)) AS score,
                        LEAST(85, 56 + COUNT(*) * 4) AS target,
                        MIN(completed_at) AS firstDate
                 FROM quiz_attempts
                 WHERE user_id = ?
                 GROUP BY YEAR(completed_at), MONTH(completed_at)
                 ORDER BY firstDate ASC`,
                [studentId]
            ),
            db.query(
                `SELECT a.quiz_id AS id, q.title, DATE_FORMAT(a.completed_at, '%d/%m/%Y') AS date,
                        a.score, a.status
                 FROM quiz_attempts a
                 JOIN quizzes q ON q.id = a.quiz_id
                 WHERE a.user_id = ?
                 ORDER BY a.completed_at DESC
                 LIMIT 4`,
                [studentId]
            ),
            getProfile(studentId, req),
        ]);

        const quizStats = quizStatsRows[0] || {};
        const attemptStats = attemptStatsRows[0] || {};
        const averageScore = Number(attemptStats.averageScore || 0);
        const averageReady = Number(quizStats.averageReady || 0);
        const totalAttempts = Number(attemptStats.totalAttempts || 0);
        const passedAttempts = Number(attemptStats.passedAttempts || 0);

        res.json({
            success: true,
            stats: [
                {
                    icon: 'list',
                    label: 'Bài thi khả dụng',
                    value: Number(quizStats.totalQuizzes || 0),
                    detail: `${Number(quizStats.totalDuration || 0)} phút nội dung`,
                    tone: 'blue',
                },
                {
                    icon: 'score',
                    label: 'Điểm trung bình',
                    value: `${averageScore}%`,
                    detail: totalAttempts > 0 ? `${totalAttempts} lượt làm đã ghi nhận` : 'Chưa có lượt làm',
                    tone: 'green',
                },
                {
                    icon: 'streak',
                    label: 'Bài đã đạt',
                    value: passedAttempts,
                    detail: totalAttempts > 0 ? `${passedAttempts}/${totalAttempts} bài đạt yêu cầu` : 'Bắt đầu luyện tập',
                    tone: 'orange',
                },
                {
                    icon: 'rank',
                    label: 'Mức sẵn sàng',
                    value: `${averageReady}%`,
                    detail: 'Dựa trên thư viện hiện có',
                    tone: 'violet',
                },
            ],
            recommendedQuiz: recommendedRows[0] ? mapQuiz(recommendedRows[0]) : null,
            learningTrend: trendRows.map((row) => ({
                month: row.month,
                score: Number(row.score),
                target: Number(row.target),
            })),
            recentActivities: activityRows,
            profile: profileRows || null,
        });
    } catch (error) {
        next(error);
    }
};

exports.updateProfile = async (req, res, next) => {
    try {
        const studentId = await getStudentId(req);
        const { name, email, phone, school, major, bio } = req.body;

        if (!name?.trim()) {
            return res.status(400).json({ message: 'Họ tên không được để trống.' });
        }

        if (!email?.trim()) {
            return res.status(400).json({ message: 'Email không được để trống.' });
        }

        const [duplicated] = await db.query(
            'SELECT id FROM users WHERE email = ? AND id <> ? LIMIT 1',
            [email.trim(), studentId]
        );

        if (duplicated.length > 0) {
            return res.status(409).json({ message: 'Email này đã được sử dụng bởi tài khoản khác.' });
        }

        await db.query(
            'UPDATE users SET name = ?, email = ? WHERE id = ?',
            [name.trim(), email.trim(), studentId]
        );

        await db.query(
            `INSERT INTO student_profiles (user_id, phone, school, major, bio, join_date)
             VALUES (?, ?, ?, ?, ?, COALESCE((SELECT current_profile.join_date FROM (SELECT join_date FROM student_profiles WHERE user_id = ?) AS current_profile), CURRENT_DATE))
             ON DUPLICATE KEY UPDATE
                phone = VALUES(phone),
                school = VALUES(school),
                major = VALUES(major),
                bio = VALUES(bio)`,
            [
                studentId,
                phone?.trim() || null,
                school?.trim() || null,
                major?.trim() || null,
                bio?.trim() || null,
                studentId,
            ]
        );

        res.json({
            success: true,
            message: 'Cập nhật hồ sơ thành công.',
            profile: await getProfile(studentId, req),
        });
    } catch (error) {
        next(error);
    }
};

exports.uploadAvatar = async (req, res, next) => {
    try {
        const contentType = req.headers['content-type'] || '';
        const boundary = contentType.match(/boundary=(?:"([^"]+)"|([^;]+))/i)?.[1] || contentType.match(/boundary=(?:"([^"]+)"|([^;]+))/i)?.[2];

        if (!boundary) {
            return res.status(400).json({ message: 'Thiếu multipart boundary.' });
        }

        const body = await readRequestBody(req, MAX_AVATAR_SIZE + 1024 * 128);
        const { fields, file } = parseMultipartBody(body, boundary);
        const studentId = Number(fields.userId) || await getStudentId(req);

        if (!file || file.fieldName !== 'avatar') {
            return res.status(400).json({ message: 'Vui lòng chọn ảnh đại diện.' });
        }

        if (!allowedAvatarTypes[file.mimeType]) {
            return res.status(400).json({ message: 'Chỉ hỗ trợ JPG, PNG hoặc WebP.' });
        }

        if (file.buffer.length > MAX_AVATAR_SIZE) {
            return res.status(413).json({ message: 'Dung lượng ảnh tối đa là 2MB.' });
        }

        await fs.mkdir(AVATAR_DIR, { recursive: true });

        const filename = `${studentId}-${Date.now()}-${crypto.randomBytes(8).toString('hex')}${allowedAvatarTypes[file.mimeType]}`;
        const filePath = path.join(AVATAR_DIR, filename);
        const publicPath = `/uploads/avatars/${filename}`;

        await fs.writeFile(filePath, file.buffer);

        await db.query(
            `INSERT INTO student_profiles (user_id, avatar_url, join_date)
             VALUES (?, ?, CURRENT_DATE)
             ON DUPLICATE KEY UPDATE avatar_url = VALUES(avatar_url)`,
            [studentId, publicPath]
        );

        await db.query(
            'UPDATE users SET avatar = ? WHERE id = ?',
            [publicPath, studentId]
        );

        res.json({
            success: true,
            message: 'Cập nhật ảnh đại diện thành công.',
            avatarUrl: getPublicAvatarUrl(req, publicPath),
            profile: await getProfile(studentId, req),
        });
    } catch (error) {
        next(error);
    }
};

exports.getQuizzes = async (req, res, next) => {
    try {
        const {
            tuKhoa = '',
            danhMuc = 'all',
            doKho = 'all',
            sapXep = 'recommended',
        } = req.query;

        const page = Math.max(Number(req.query.page) || 1, 1);
        const limit = Math.min(Math.max(Number(req.query.limit) || 4, 1), 24);
        const offset = (page - 1) * limit;
        const conditions = ['q.is_published = TRUE'];
        const values = [];

        if (tuKhoa.trim()) {
            const keyword = `%${tuKhoa.trim()}%`;
            conditions.push('(q.title LIKE ? OR q.description LIKE ? OR c.name LIKE ?)');
            values.push(keyword, keyword, keyword);
        }

        if (danhMuc && danhMuc !== 'all') {
            conditions.push('q.category_id = ?');
            values.push(danhMuc);
        }

        if (doKho && doKho !== 'all' && difficultyMap[doKho]) {
            conditions.push('q.difficulty = ?');
            values.push(difficultyMap[doKho]);
        }

        const whereSql = conditions.join(' AND ');
        const orderSql = sortMap[sapXep] || sortMap.recommended;

        const [quizRows, countRows, categories] = await Promise.all([
            db.query(
                `SELECT q.id, q.title, q.description, q.category_id AS category, c.name AS categoryName,
                        q.question_count AS questions, q.duration, q.difficulty,
                        q.rating, q.passing_score AS passRate, q.participants, q.progress, q.accent
                 FROM quizzes q
                 JOIN quiz_categories c ON c.id = q.category_id
                 WHERE ${whereSql}
                 ORDER BY ${orderSql}
                 LIMIT ? OFFSET ?`,
                [...values, limit, offset]
            ),
            db.query(
                `SELECT COUNT(*) AS total
                 FROM quizzes q
                 JOIN quiz_categories c ON c.id = q.category_id
                 WHERE ${whereSql}`,
                values
            ),
            getCategoriesWithAll(),
        ]);

        const totalItems = Number(countRows[0][0]?.total || 0);
        const totalPages = Math.max(Math.ceil(totalItems / limit), 1);

        res.json({
            success: true,
            categories,
            data: quizRows[0].map(mapQuiz),
            pagination: {
                currentPage: page,
                pageSize: limit,
                totalPages,
                totalItems,
                hasPrev: page > 1,
                hasNext: page < totalPages,
            },
        });
    } catch (error) {
        next(error);
    }
};

exports.getHistory = async (req, res, next) => {
    try {
        const studentId = await getStudentId(req);

        const [historyRows, statsRows] = await Promise.all([
            db.query(
                `SELECT a.id AS attemptId, a.quiz_id AS id, q.title,
                        DATE_FORMAT(a.completed_at, '%d/%m/%Y') AS date,
                        a.score,
                        a.correct_answers AS correct,
                        a.total_questions AS total,
                        a.time_taken_seconds AS durationSeconds,
                        a.status
                 FROM quiz_attempts a
                 JOIN quizzes q ON q.id = a.quiz_id
                 WHERE a.user_id = ?
                 ORDER BY a.completed_at DESC`,
                [studentId]
            ),
            db.query(
                `SELECT COUNT(*) AS totalAttempts,
                        SUM(CASE WHEN status = 'Đạt' THEN 1 ELSE 0 END) AS passedAttempts,
                        COALESCE(ROUND(AVG(score)), 0) AS averageScore,
                        COALESCE(MAX(score), 0) AS bestScore
                 FROM quiz_attempts
                 WHERE user_id = ?`,
                [studentId]
            ),
        ]);

        const attempts = historyRows[0].map((row) => ({
            ...row,
            duration: formatDuration(Number(row.durationSeconds)),
        }));

        res.json({
            success: true,
            data: attempts,
            stats: {
                totalAttempts: Number(statsRows[0][0]?.totalAttempts || 0),
                passedAttempts: Number(statsRows[0][0]?.passedAttempts || 0),
                averageScore: Number(statsRows[0][0]?.averageScore || 0),
                bestScore: Number(statsRows[0][0]?.bestScore || 0),
            },
        });
    } catch (error) {
        next(error);
    }
};
