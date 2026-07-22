const db = require('../db');
const {
    safeCreateNotification,
    safeNotifyAdmins,
    safeNotifyStudents,
} = require('../utils/notifications');
const subscriptionService = require('../services/subscriptionService');
const subscriptionPolicy = require('../services/subscriptionPolicy');

const COMMUNITY_STATUSES = new Set(['pending', 'approved', 'rejected', 'withdrawn']);
const MIN_COMMUNITY_QUESTIONS = 3;
const configuredReward = Number(process.env.COMMUNITY_APPROVAL_REWARD_CREDITS);
const COMMUNITY_APPROVAL_REWARD_CREDITS = Number.isInteger(configuredReward) && configuredReward > 0
    ? configuredReward
    : 5;

function clean(value, maxLength = 1000) {
    return String(value || '').trim().slice(0, maxLength);
}

async function getQuizQuality(connection, quizId, teacherId = null) {
    const [rows] = await connection.query(
        `SELECT COUNT(DISTINCT qq.question_id) AS questionCount,
                COALESCE(SUM(
                    CASE
                        WHEN q.id IS NULL
                          OR q.status <> 'active'
                          OR (? IS NOT NULL AND (q.created_by IS NULL OR q.created_by <> ?))
                          OR COALESCE(option_stats.optionCount, 0) < 2
                          OR COALESCE(option_stats.correctCount, 0) < 1
                        THEN 1 ELSE 0
                    END
                ), 0) AS invalidQuestionCount
         FROM quiz_questions qq
         LEFT JOIN questions q ON q.id = qq.question_id
         LEFT JOIN (
             SELECT question_id,
                    COUNT(*) AS optionCount,
                    SUM(is_correct = TRUE) AS correctCount
             FROM question_options
             GROUP BY question_id
         ) option_stats ON option_stats.question_id = qq.question_id
         WHERE qq.quiz_id = ?`,
        [teacherId, teacherId, quizId]
    );

    return {
        questionCount: Number(rows[0]?.questionCount || 0),
        invalidQuestionCount: Number(rows[0]?.invalidQuestionCount || 0),
    };
}

function getQualityError(quality) {
    if (quality.questionCount < MIN_COMMUNITY_QUESTIONS) {
        return `Quiz cần ít nhất ${MIN_COMMUNITY_QUESTIONS} câu hỏi trước khi gửi duyệt.`;
    }
    if (quality.invalidQuestionCount > 0) {
        return 'Mỗi câu hỏi phải đang hoạt động, có ít nhất 2 đáp án và ít nhất 1 đáp án đúng.';
    }
    return null;
}

async function writeActivity(connection, req, action, quizId, details = {}) {
    await connection.query(
        `INSERT INTO activity_logs
            (user_id, action, target_type, target_id, details, ip_address, user_agent)
         VALUES (?, ?, 'quiz', ?, ?, ?, ?)`,
        [
            req.user?.id || null,
            action,
            quizId,
            JSON.stringify(details),
            req.ip || null,
            req.get('user-agent')?.slice(0, 500) || null,
        ]
    );
}

async function invalidateQuizApproval(quizId, connection = db) {
    const [result] = await connection.query(
        `UPDATE quizzes
         SET community_status = 'pending',
             access_type = 'private',
             join_enabled = FALSE,
             community_admin_note = NULL,
             community_reviewed_at = NULL,
             community_reviewed_by = NULL,
             community_submitted_at = CURRENT_TIMESTAMP
         WHERE id = ? AND community_status = 'approved'`,
        [quizId]
    );
    return result.affectedRows > 0;
}

async function invalidateQuestionApprovals(questionId, teacherId, connection = db) {
    const [result] = await connection.query(
        `UPDATE quizzes q
         JOIN quiz_questions qq ON qq.quiz_id = q.id
         SET q.community_status = 'pending',
             q.access_type = 'private',
             q.join_enabled = FALSE,
             q.community_admin_note = NULL,
             q.community_reviewed_at = NULL,
             q.community_reviewed_by = NULL,
             q.community_submitted_at = CURRENT_TIMESTAMP
         WHERE qq.question_id = ?
           AND q.created_by = ?
           AND q.community_status = 'approved'`,
        [questionId, teacherId]
    );
    return result.affectedRows;
}

exports.getTeacherContributions = async (req, res, next) => {
    try {
        const teacherId = req.user.id;
        const [rows] = await db.query(
            `SELECT q.id, q.title, q.description, q.difficulty, q.duration, q.status,
                    q.quiz_type AS quizType, q.access_type AS accessType,
                    q.community_status AS communityStatus,
                    q.community_submission_note AS submissionNote,
                    q.community_admin_note AS adminNote,
                     q.community_submitted_at AS submittedAt,
                     q.community_reviewed_at AS reviewedAt,
                     q.community_reward_credits AS rewardCredits,
                     q.community_reward_granted_at AS rewardGrantedAt,
                     q.updated_at AS updatedAt,
                    c.name AS categoryName,
                    COUNT(DISTINCT qq.question_id) AS questionCount,
                    COUNT(DISTINCT CASE WHEN qa.status = 'submitted' THEN qa.id END) AS attemptCount
             FROM quizzes q
             JOIN quiz_categories c ON c.id = q.category_id
             LEFT JOIN quiz_questions qq ON qq.quiz_id = q.id
             LEFT JOIN quiz_attempts qa ON qa.quiz_id = q.id
             WHERE q.created_by = ?
             GROUP BY q.id
             ORDER BY FIELD(q.community_status, 'pending', 'rejected', 'approved', 'withdrawn', 'none'),
                      COALESCE(q.community_submitted_at, q.updated_at) DESC`,
            [teacherId]
        );

        const stats = rows.reduce((result, row) => {
            const status = row.communityStatus || 'none';
            result.total += 1;
            result[status] = (result[status] || 0) + 1;
            return result;
        }, { total: 0, none: 0, pending: 0, approved: 0, rejected: 0, withdrawn: 0 });

        res.json({
            success: true,
            data: rows,
            stats,
            minimumQuestions: MIN_COMMUNITY_QUESTIONS,
            approvalRewardCredits: COMMUNITY_APPROVAL_REWARD_CREDITS,
        });
    } catch (error) {
        next(error);
    }
};

exports.submitContribution = async (req, res, next) => {
    const teacherId = req.user.id;
    const quizId = Number(req.params.quizId);
    const submissionNote = clean(req.body?.submissionNote, 500) || null;
    let connection;

    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        const [rows] = await connection.query(
            `SELECT id, title, status, community_status
             FROM quizzes
             WHERE id = ? AND created_by = ?
             FOR UPDATE`,
            [quizId, teacherId]
        );
        if (!rows.length) {
            await connection.rollback();
            return res.status(404).json({ message: 'Không tìm thấy quiz.' });
        }

        const quiz = rows[0];
        if (quiz.community_status === 'pending') {
            await connection.rollback();
            return res.status(409).json({ message: 'Quiz này đang chờ Admin duyệt.' });
        }
        if (quiz.community_status === 'approved') {
            await connection.rollback();
            return res.status(409).json({ message: 'Quiz này đã được duyệt cho cộng đồng.' });
        }

        const quality = await getQuizQuality(connection, quizId, teacherId);
        const qualityError = getQualityError(quality);
        if (qualityError) {
            await connection.rollback();
            return res.status(400).json({ message: qualityError });
        }

        await connection.query(
            `UPDATE quizzes
             SET quiz_type = 'practice',
                 access_type = 'private',
                 join_enabled = FALSE,
                 question_count = ?,
                 status = CASE WHEN status = 'archived' THEN 'draft' ELSE status END,
                 community_status = 'pending',
                 community_submission_note = ?,
                 community_admin_note = NULL,
                 community_submitted_at = CURRENT_TIMESTAMP,
                 community_reviewed_at = NULL,
                 community_reviewed_by = NULL
             WHERE id = ? AND created_by = ?`,
            [quality.questionCount, submissionNote, quizId, teacherId]
        );
        await writeActivity(connection, req, 'community_quiz_submitted', quizId, { title: quiz.title });
        await connection.commit();

        await safeNotifyAdmins({
            title: 'Quiz cộng đồng mới chờ duyệt',
            message: `Giảng viên đã gửi quiz "${quiz.title}" để đóng góp cho cộng đồng.`,
            type: 'info',
            link: '/admin/dashboard?tab=community',
        });

        res.json({ success: true, message: 'Đã gửi quiz cho Admin kiểm duyệt.', communityStatus: 'pending' });
    } catch (error) {
        if (connection) await connection.rollback();
        next(error);
    } finally {
        if (connection) connection.release();
    }
};

exports.withdrawContribution = async (req, res, next) => {
    const teacherId = req.user.id;
    const quizId = Number(req.params.quizId);
    let connection;

    try {
        connection = await db.getConnection();
        await connection.beginTransaction();
        const [rows] = await connection.query(
            `SELECT id, title, community_status
             FROM quizzes
             WHERE id = ? AND created_by = ?
             FOR UPDATE`,
            [quizId, teacherId]
        );
        if (!rows.length) {
            await connection.rollback();
            return res.status(404).json({ message: 'Không tìm thấy quiz.' });
        }
        if (rows[0].community_status === 'none' || rows[0].community_status === 'withdrawn') {
            await connection.rollback();
            return res.status(400).json({ message: 'Quiz này chưa được gửi đóng góp.' });
        }

        await connection.query(
            `UPDATE quizzes
             SET community_status = 'withdrawn',
                 access_type = 'private',
                 join_enabled = FALSE,
                 community_admin_note = NULL,
                 community_reviewed_at = NULL,
                 community_reviewed_by = NULL
             WHERE id = ? AND created_by = ?`,
            [quizId, teacherId]
        );
        await writeActivity(connection, req, 'community_quiz_withdrawn', quizId, { title: rows[0].title });
        await connection.commit();

        res.json({ success: true, message: 'Đã rút quiz khỏi thư viện cộng đồng.', communityStatus: 'withdrawn' });
    } catch (error) {
        if (connection) await connection.rollback();
        next(error);
    } finally {
        if (connection) connection.release();
    }
};

exports.getAdminContributions = async (req, res, next) => {
    try {
        const requestedStatus = clean(req.query.status, 30) || 'pending';
        const status = requestedStatus === 'all' ? null : requestedStatus;
        if (status && !COMMUNITY_STATUSES.has(status)) {
            return res.status(400).json({ message: 'Trạng thái đóng góp không hợp lệ.' });
        }
        const search = clean(req.query.search, 120);
        const page = Math.max(Number(req.query.page) || 1, 1);
        const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 50);
        const offset = (page - 1) * limit;
        const conditions = ["q.community_status <> 'none'"];
        const params = [];

        if (status) {
            conditions.push('q.community_status = ?');
            params.push(status);
        }
        if (search) {
            conditions.push('(q.title LIKE ? OR u.name LIKE ? OR u.email LIKE ?)');
            const keyword = `%${search}%`;
            params.push(keyword, keyword, keyword);
        }

        const where = conditions.join(' AND ');
        const [[countRows], [rows], [statusRows]] = await Promise.all([
            db.query(
                `SELECT COUNT(*) AS total
                 FROM quizzes q JOIN users u ON u.id = q.created_by
                 WHERE ${where}`,
                params
            ),
            db.query(
                `SELECT q.id, q.title, q.description, q.difficulty, q.duration,
                        q.community_status AS communityStatus,
                        q.community_submission_note AS submissionNote,
                        q.community_admin_note AS adminNote,
                         q.community_submitted_at AS submittedAt,
                         q.community_reviewed_at AS reviewedAt,
                         q.community_reward_credits AS rewardCredits,
                         q.community_reward_granted_at AS rewardGrantedAt,
                         q.access_type AS accessType,
                        c.name AS categoryName,
                        u.id AS teacherId, u.name AS teacherName, u.email AS teacherEmail,
                        COUNT(DISTINCT qq.question_id) AS questionCount
                 FROM quizzes q
                 JOIN users u ON u.id = q.created_by
                 JOIN quiz_categories c ON c.id = q.category_id
                 LEFT JOIN quiz_questions qq ON qq.quiz_id = q.id
                 WHERE ${where}
                 GROUP BY q.id
                 ORDER BY COALESCE(q.community_submitted_at, q.updated_at) DESC
                 LIMIT ? OFFSET ?`,
                [...params, limit, offset]
            ),
            db.query(
                `SELECT community_status AS status, COUNT(*) AS total
                 FROM quizzes
                 WHERE community_status <> 'none'
                 GROUP BY community_status`
            ),
        ]);

        const stats = statusRows.reduce((result, row) => {
            result[row.status] = Number(row.total || 0);
            return result;
        }, { pending: 0, approved: 0, rejected: 0, withdrawn: 0 });
        const total = Number(countRows[0]?.total || 0);
        res.json({
            success: true,
            data: rows,
            stats,
            approvalRewardCredits: COMMUNITY_APPROVAL_REWARD_CREDITS,
            pagination: { page, limit, total, totalPages: Math.max(Math.ceil(total / limit), 1) },
        });
    } catch (error) {
        next(error);
    }
};

exports.getAdminContributionDetail = async (req, res, next) => {
    try {
        const quizId = Number(req.params.quizId);
        const [quizRows] = await db.query(
            `SELECT q.*, c.name AS categoryName,
                    u.name AS teacherName, u.email AS teacherEmail,
                    reviewer.name AS reviewerName
             FROM quizzes q
             JOIN users u ON u.id = q.created_by
             JOIN quiz_categories c ON c.id = q.category_id
             LEFT JOIN users reviewer ON reviewer.id = q.community_reviewed_by
             WHERE q.id = ? AND q.community_status <> 'none'
             LIMIT 1`,
            [quizId]
        );
        if (!quizRows.length) return res.status(404).json({ message: 'Không tìm thấy đóng góp quiz.' });

        const [[questionRows], [optionRows], [settingRows]] = await Promise.all([
            db.query(
                `SELECT q.id, q.content, q.topic, q.difficulty, q.explanation,
                        qq.order_number AS orderNumber
                 FROM quiz_questions qq
                 JOIN questions q ON q.id = qq.question_id
                 WHERE qq.quiz_id = ?
                 ORDER BY qq.order_number, qq.id`,
                [quizId]
            ),
            db.query(
                `SELECT qo.question_id AS questionId, qo.id, qo.option_text AS optionText,
                        qo.is_correct AS isCorrect, qo.sort_order AS sortOrder
                 FROM question_options qo
                 JOIN quiz_questions qq ON qq.question_id = qo.question_id
                 WHERE qq.quiz_id = ?
                 ORDER BY qq.order_number, qo.sort_order`,
                [quizId]
            ),
            db.query('SELECT * FROM quiz_settings WHERE quiz_id = ? LIMIT 1', [quizId]),
        ]);

        const optionsByQuestion = optionRows.reduce((result, option) => {
            if (!result[option.questionId]) result[option.questionId] = [];
            result[option.questionId].push({ ...option, isCorrect: !!option.isCorrect });
            return result;
        }, {});
        const questions = questionRows.map((question) => ({
            ...question,
            options: optionsByQuestion[question.id] || [],
        }));

        res.json({
            success: true,
            data: {
                ...quizRows[0],
                approvalRewardCredits: COMMUNITY_APPROVAL_REWARD_CREDITS,
                settings: settingRows[0] || {},
                questions,
            },
        });
    } catch (error) {
        next(error);
    }
};

exports.approveContribution = async (req, res, next) => {
    const quizId = Number(req.params.quizId);
    const adminNote = clean(req.body?.adminNote, 1000) || null;
    let connection;

    try {
        connection = await db.getConnection();
        await connection.beginTransaction();
        const [rows] = await connection.query(
            `SELECT id, title, created_by, community_status,
                    community_reward_credits, community_reward_granted_at,
                    community_version
             FROM quizzes WHERE id = ? FOR UPDATE`,
            [quizId]
        );
        if (!rows.length || rows[0].community_status === 'none') {
            await connection.rollback();
            return res.status(404).json({ message: 'Không tìm thấy đóng góp quiz.' });
        }
        if (rows[0].community_status !== 'pending') {
            await connection.rollback();
            return res.status(409).json({ message: 'Chỉ có thể duyệt quiz đang chờ kiểm duyệt.' });
        }

        const quality = await getQuizQuality(connection, quizId, rows[0].created_by);
        const qualityError = getQualityError(quality);
        if (qualityError) {
            await connection.rollback();
            return res.status(400).json({ message: qualityError });
        }
        await subscriptionPolicy.assertCanPublishPractice(rows[0].created_by, { connection });

        const rewardEligible = !rows[0].community_reward_granted_at;
        const currentVersion = Math.max(Number(rows[0].community_version || 1), 1);
        const nextVersion = rewardEligible ? currentVersion : currentVersion + 1;
        let reward = {
            granted: false,
            amount: Number(rows[0].community_reward_credits || 0),
            remaining: null,
        };
        if (rewardEligible) {
            reward = await subscriptionService.grantBonusCredits(
                rows[0].created_by,
                COMMUNITY_APPROVAL_REWARD_CREDITS,
                {
                    reason: `Thưởng duyệt quiz cộng đồng: ${rows[0].title}`,
                    referenceType: 'community_quiz_approval',
                    referenceId: quizId,
                    metadata: {
                        quizId,
                        quizTitle: rows[0].title,
                        approvedBy: req.user.id,
                    },
                },
                { connection }
            );
        }

        await connection.query(
            `INSERT INTO quiz_settings (quiz_id, show_result_after, show_explanation)
             VALUES (?, 'immediately', TRUE)
             ON DUPLICATE KEY UPDATE
                 show_result_after = 'immediately',
                 show_explanation = TRUE`,
            [quizId]
        );

        await connection.query(
            `UPDATE quizzes
             SET quiz_type = 'practice',
                 access_type = 'public',
                 status = 'published',
                 join_enabled = FALSE,
                 question_count = ?,
                 community_status = 'approved',
                 community_admin_note = ?,
                 community_reviewed_at = CURRENT_TIMESTAMP,
                 community_reviewed_by = ?,
                 community_version = ?,
                 community_reward_credits = CASE WHEN ? THEN ? ELSE community_reward_credits END,
                 community_reward_granted_at = CASE WHEN ? THEN CURRENT_TIMESTAMP ELSE community_reward_granted_at END
             WHERE id = ?`,
            [
                quality.questionCount,
                adminNote,
                req.user.id,
                nextVersion,
                rewardEligible,
                Number(reward.amount || COMMUNITY_APPROVAL_REWARD_CREDITS),
                rewardEligible,
                quizId,
            ]
        );
        await writeActivity(connection, req, 'community_quiz_approved', quizId, {
            title: rows[0].title,
            rewardCredits: reward.granted ? Number(reward.amount || 0) : 0,
            immediateFeedback: true,
            communityVersion: nextVersion,
        });
        await connection.commit();

        await safeCreateNotification(rows[0].created_by, {
            title: reward.granted
                ? `Quiz cộng đồng được duyệt · +${reward.amount} AI Credits`
                : 'Quiz cộng đồng đã được duyệt lại',
            message: reward.granted
                ? `Quiz "${rows[0].title}" đã được công khai và bạn nhận ${reward.amount} AI Credits thưởng.`
                : `Quiz "${rows[0].title}" đã được duyệt lại và tiếp tục công khai cho cộng đồng.`,
            type: 'success',
            link: '/teacher/dashboard?tab=contributions',
        });
        await safeNotifyStudents({
            title: 'Quiz ôn tập mới từ cộng đồng',
            message: `Quiz "${rows[0].title}" vừa được thêm vào thư viện miễn phí. Bạn có thể xem kết quả và bảng xếp hạng ngay sau khi làm.`,
            type: 'quiz',
            link: '/dashboard?tab=practice',
        });

        res.json({
            success: true,
            message: reward.granted
                ? `Đã duyệt, công khai quiz và thưởng ${reward.amount} AI Credits cho Giảng viên.`
                : 'Đã duyệt lại và công khai quiz. Phần thưởng của quiz này đã được cấp trước đó.',
            rewardGranted: reward.granted,
            rewardCredits: reward.granted ? Number(reward.amount || 0) : 0,
            creditBalance: reward.remaining,
            communityVersion: nextVersion,
            resultPolicy: {
                showResultAfter: 'immediately',
                showExplanation: true,
                leaderboardAfterSubmit: true,
            },
        });
    } catch (error) {
        if (connection) await connection.rollback();
        next(error);
    } finally {
        if (connection) connection.release();
    }
};

exports.rejectContribution = async (req, res, next) => {
    const quizId = Number(req.params.quizId);
    const adminNote = clean(req.body?.adminNote, 1000);
    if (!adminNote) return res.status(400).json({ message: 'Vui lòng nhập lý do từ chối.' });
    let connection;

    try {
        connection = await db.getConnection();
        await connection.beginTransaction();
        const [rows] = await connection.query(
            `SELECT id, title, created_by, community_status
             FROM quizzes WHERE id = ? FOR UPDATE`,
            [quizId]
        );
        if (!rows.length || rows[0].community_status === 'none') {
            await connection.rollback();
            return res.status(404).json({ message: 'Không tìm thấy đóng góp quiz.' });
        }
        if (rows[0].community_status !== 'pending') {
            await connection.rollback();
            return res.status(409).json({ message: 'Chỉ có thể từ chối quiz đang chờ kiểm duyệt.' });
        }

        await connection.query(
            `UPDATE quizzes
             SET community_status = 'rejected',
                 access_type = 'private',
                 join_enabled = FALSE,
                 community_admin_note = ?,
                 community_reviewed_at = CURRENT_TIMESTAMP,
                 community_reviewed_by = ?
             WHERE id = ?`,
            [adminNote, req.user.id, quizId]
        );
        await writeActivity(connection, req, 'community_quiz_rejected', quizId, { title: rows[0].title, adminNote });
        await connection.commit();

        await safeCreateNotification(rows[0].created_by, {
            title: 'Quiz cộng đồng cần chỉnh sửa',
            message: `Quiz "${rows[0].title}" chưa được duyệt: ${adminNote}`,
            type: 'warning',
            link: '/teacher/dashboard?tab=contributions',
        });

        res.json({ success: true, message: 'Đã từ chối quiz và gửi lý do cho Giảng viên.' });
    } catch (error) {
        if (connection) await connection.rollback();
        next(error);
    } finally {
        if (connection) connection.release();
    }
};

exports.invalidateQuizApproval = invalidateQuizApproval;
exports.invalidateQuestionApprovals = invalidateQuestionApprovals;
exports.MIN_COMMUNITY_QUESTIONS = MIN_COMMUNITY_QUESTIONS;
exports.COMMUNITY_APPROVAL_REWARD_CREDITS = COMMUNITY_APPROVAL_REWARD_CREDITS;
