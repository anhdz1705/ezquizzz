const db = require('../../infrastructure/database/pool');
const subscriptionService = require('../subscriptions/subscriptions.service');
const subscriptionPolicy = require('../subscriptions/policy');
const { captureVersionSnapshot } = require('./reviews.service');
const {
    safeCreateNotification,
    safeNotifyAdmins,
    safeNotifyStudents,
} = require('../notifications/notifications.service');

/**
 * Community contributions service — business rule + SQL chuyển NGUYÊN VĂN từ
 * communityContributionController (ARCH-017). Lỗi nghiệp vụ được throw với
 * statusCode; controller map thành response giữ nguyên message cũ.
 * Transaction giữ hand-rolled như bản gốc (FOR UPDATE row-lock).
 */

const COMMUNITY_STATUSES = new Set(['pending', 'approved', 'rejected', 'withdrawn']);
const MIN_COMMUNITY_QUESTIONS = 3;
const configuredReward = Number(process.env.COMMUNITY_APPROVAL_REWARD_CREDITS);
const COMMUNITY_APPROVAL_REWARD_CREDITS = Number.isInteger(configuredReward) && configuredReward > 0
    ? configuredReward
    : 5;

function clean(value, maxLength = 1000) {
    return String(value || '').trim().slice(0, maxLength);
}

function httpError(statusCode, message) {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
}

async function getQuizQuality(connection, quizId, teacherId = null) {
    const teacherCheckSql = teacherId !== null
        ? '(q.created_by IS NULL OR q.created_by <> ?)'
        : 'FALSE';
    const params = teacherId !== null ? [teacherId, quizId] : [quizId];
    const [rows] = await connection.query(
        `SELECT COUNT(DISTINCT qq.question_id) AS questionCount,
                COALESCE(SUM(
                    CASE
                        WHEN q.id IS NULL
                          OR q.status <> 'active'
                          OR ${teacherCheckSql}
                          OR (
                              q.question_type = 'fill_blank'
                              AND (
                                  COALESCE(option_stats.optionCount, 0) < 1
                                  OR COALESCE(option_stats.correctCount, 0) < 1
                              )
                          )
                          OR (
                              q.question_type = 'multiple_choice'
                              AND (
                                  COALESCE(option_stats.optionCount, 0) < 2
                                  OR COALESCE(option_stats.correctCount, 0) < 2
                              )
                          )
                          OR (
                              q.question_type = 'true_false'
                              AND (
                                  COALESCE(option_stats.optionCount, 0) <> 2
                                  OR COALESCE(option_stats.correctCount, 0) <> 1
                              )
                          )
                          OR (
                              COALESCE(q.question_type, 'single_choice') NOT IN ('fill_blank', 'multiple_choice', 'true_false')
                              AND (
                                  COALESCE(option_stats.optionCount, 0) < 2
                                  OR COALESCE(option_stats.correctCount, 0) <> 1
                              )
                          )
                        THEN 1 ELSE 0
                    END
                ), 0) AS invalidQuestionCount
         FROM quiz_questions qq
         LEFT JOIN questions q ON q.id = qq.question_id
         LEFT JOIN (
             SELECT question_id,
                    COUNT(*) AS optionCount,
                    SUM(CASE WHEN is_correct = TRUE THEN 1 ELSE 0 END) AS correctCount
             FROM question_options
             GROUP BY question_id
         ) option_stats ON option_stats.question_id = qq.question_id
         WHERE qq.quiz_id = ?`,
        params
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
        return 'Mỗi câu hỏi phải đang hoạt động và có đáp án hợp lệ theo từng loại câu hỏi.';
    }
    return null;
}

function isSnapshotQuestionValid(question) {
    const options = Array.isArray(question.options) ? question.options : [];
    const type = question.question_type || question.questionType || (options.length === 1 ? 'fill_blank' : 'single_choice');
    const correctCount = options.filter((option) => !!(option.isCorrect ?? option.is_correct)).length;

    if (type === 'fill_blank') {
        return options.length >= 1 && correctCount >= 1;
    }
    if (type === 'multiple_choice') {
        return options.length >= 2 && correctCount >= 2;
    }
    if (type === 'true_false') {
        return options.length === 2 && correctCount === 1;
    }
    return options.length >= 2 && correctCount === 1;
}

function getSnapshotQuality(snapshot = {}) {
    const questions = Array.isArray(snapshot.questions) ? snapshot.questions : [];
    return {
        questionCount: questions.length,
        invalidQuestionCount: questions.filter((question) => !isSnapshotQuestionValid(question)).length,
    };
}

async function writeActivity(connection, meta, action, quizId, details = {}) {
    await connection.query(
        `INSERT INTO activity_logs
            (user_id, action, target_type, target_id, details, ip_address, user_agent)
         VALUES (?, ?, 'quiz', ?, ?, ?, ?)`,
        [
            meta.userId || null,
            action,
            quizId,
            JSON.stringify(details),
            meta.ipAddress || null,
            meta.userAgent || null,
        ]
    );
}

async function listTeacherContributions(teacherId) {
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
         GROUP BY q.id, c.name
         ORDER BY FIELD(q.community_status, 'pending', 'rejected', 'approved', 'withdrawn', 'none'),
                  COALESCE(q.community_submitted_at, q.updated_at) DESC`,
        [teacherId]
    );
    return rows;
}

async function submitContribution(teacherId, quizId, submissionNote, meta) {
    let connection;
    let quizTitle;

    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        const [rows] = await connection.query(
            `SELECT id, title, status, community_status, community_version,
                    content_version, created_by
             FROM quizzes
             WHERE id = ? AND created_by = ?
             FOR UPDATE`,
            [quizId, teacherId]
        );
        if (!rows.length) {
            await connection.rollback();
            throw httpError(404, 'Không tìm thấy quiz.');
        }

        const quiz = rows[0];
        if (quiz.community_status === 'pending') {
            await connection.rollback();
            throw httpError(409, 'Quiz này đang chờ Admin duyệt.');
        }
        if (quiz.community_status === 'approved') {
            await connection.rollback();
            throw httpError(409, 'Quiz này đã được duyệt cho cộng đồng.');
        }

        const quality = await getQuizQuality(connection, quizId, teacherId);
        const qualityError = getQualityError(quality);
        if (qualityError) {
            await connection.rollback();
            throw httpError(400, qualityError);
        }

        let submissionVersion = Math.max(Number(quiz.content_version || 1), 1);
        const [existingSnapshotRows] = await connection.query(
            `SELECT id
             FROM quiz_versions
             WHERE quiz_id = ? AND version_number = ?
             LIMIT 1`,
            [quizId, submissionVersion]
        );
        if (existingSnapshotRows.length) submissionVersion += 1;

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
                 community_reviewed_by = NULL,
                 community_submission_version = ?,
                 content_version = ?
             WHERE id = ? AND created_by = ?`,
            [quality.questionCount, submissionNote, submissionVersion, submissionVersion, quizId, teacherId]
        );
        await captureVersionSnapshot(
            connection,
            { ...quiz, content_version: submissionVersion },
            0,
            { versionNumber: submissionVersion }
        );
        await writeActivity(connection, meta, 'community_quiz_submitted', quizId, {
            title: quiz.title,
            submissionVersion,
        });
        await connection.commit();
        quizTitle = quiz.title;
    } catch (error) {
        if (connection) await connection.rollback();
        throw error;
    } finally {
        if (connection) connection.release();
    }

    await safeNotifyAdmins({
        title: 'Quiz cộng đồng mới chờ duyệt',
        message: `Giảng viên đã gửi quiz "${quizTitle}" để đóng góp cho cộng đồng.`,
        type: 'info',
        link: '/admin/dashboard?tab=community',
    });
}

async function withdrawContribution(teacherId, quizId, meta) {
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
            throw httpError(404, 'Không tìm thấy quiz.');
        }
        if (rows[0].community_status === 'none' || rows[0].community_status === 'withdrawn') {
            await connection.rollback();
            throw httpError(400, 'Quiz này chưa được gửi đóng góp.');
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
        await writeActivity(connection, meta, 'community_quiz_withdrawn', quizId, { title: rows[0].title });
        await connection.commit();
    } catch (error) {
        if (connection) await connection.rollback();
        throw error;
    } finally {
        if (connection) connection.release();
    }
}

async function listAdminContributions({ status, search, limit, offset }) {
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
             GROUP BY q.id, c.name, u.id, u.name, u.email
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

    return {
        rows,
        total: Number(countRows[0]?.total || 0),
        statusRows,
    };
}

async function getContributionDetail(quizId) {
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
    if (!quizRows.length) return null;

    const liveQuiz = quizRows[0];
    const submissionVersion = Number(liveQuiz.community_submission_version || 0);
    if (submissionVersion > 0) {
        const [snapshotRows] = await db.query(
            `SELECT snapshot
             FROM quiz_versions
             WHERE quiz_id = ? AND version_number = ?
             LIMIT 1`,
            [quizId, submissionVersion]
        );
        if (snapshotRows.length) {
            const snapshot = typeof snapshotRows[0].snapshot === 'string'
                ? JSON.parse(snapshotRows[0].snapshot)
                : snapshotRows[0].snapshot;
            const snapshotQuiz = snapshot?.quiz || {};
            return {
                quiz: {
                    ...liveQuiz,
                    ...snapshotQuiz,
                    community_status: liveQuiz.community_status,
                    community_submission_version: submissionVersion,
                    community_submitted_at: liveQuiz.community_submitted_at,
                    community_admin_note: liveQuiz.community_admin_note,
                    teacherName: liveQuiz.teacherName,
                    teacherEmail: liveQuiz.teacherEmail,
                    reviewerName: liveQuiz.reviewerName,
                },
                settings: {
                    shuffle_questions: snapshotQuiz.shuffle_questions,
                    shuffle_options: snapshotQuiz.shuffle_options,
                    max_attempts: snapshotQuiz.max_attempts,
                    show_result_after: snapshotQuiz.show_result_after,
                    show_explanation: snapshotQuiz.show_explanation,
                },
                questions: Array.isArray(snapshot?.questions) ? snapshot.questions : [],
            };
        }
    }

    const [[questionRows], [optionRows], [settingRows]] = await Promise.all([
        db.query(
            `SELECT q.id, q.content, q.topic, q.difficulty, q.question_type AS questionType, q.question_type, q.explanation,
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

    return {
        quiz: quizRows[0],
        settings: settingRows[0] || {},
        questions,
    };
}

async function approveContribution(quizId, adminNote, adminId, meta, expectedSubmissionVersion) {
    let connection;
    let outcome;

    try {
        connection = await db.getConnection();
        await connection.beginTransaction();
        const [rows] = await connection.query(
            `SELECT id, title, created_by, community_status,
                    community_reward_credits, community_reward_granted_at,
                    community_version, community_submission_version
             FROM quizzes WHERE id = ? FOR UPDATE`,
            [quizId]
        );
        if (!rows.length || rows[0].community_status === 'none') {
            await connection.rollback();
            throw httpError(404, 'Không tìm thấy đóng góp quiz.');
        }
        if (rows[0].community_status !== 'pending') {
            await connection.rollback();
            throw httpError(409, 'Chỉ có thể duyệt quiz đang chờ kiểm duyệt.');
        }

        const submissionVersion = Number(rows[0].community_submission_version || 0);
        if (
            !Number.isInteger(Number(expectedSubmissionVersion))
            || Number(expectedSubmissionVersion) !== submissionVersion
        ) {
            await connection.rollback();
            throw httpError(409, 'Bản gửi duyệt đã thay đổi. Vui lòng tải lại nội dung trước khi duyệt.');
        }
        const [snapshotRows] = await connection.query(
            `SELECT snapshot
             FROM quiz_versions
             WHERE quiz_id = ? AND version_number = ?
             LIMIT 1`,
            [quizId, submissionVersion]
        );
        if (!snapshotRows.length) {
            await connection.rollback();
            throw httpError(409, 'Không tìm thấy snapshot gửi duyệt. Giảng viên cần gửi lại quiz.');
        }
        const snapshot = typeof snapshotRows[0].snapshot === 'string'
            ? JSON.parse(snapshotRows[0].snapshot)
            : snapshotRows[0].snapshot;
        const quality = getSnapshotQuality(snapshot);
        const qualityError = getQualityError(quality);
        if (qualityError) {
            await connection.rollback();
            throw httpError(400, qualityError);
        }
        await subscriptionPolicy.assertCanPublishPractice(rows[0].created_by, { connection });

        const rewardEligible = !rows[0].community_reward_granted_at;
        const nextVersion = submissionVersion;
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
                        approvedBy: adminId,
                    },
                },
                { connection }
            );
        }

        await connection.query(
            `INSERT INTO quiz_settings (quiz_id, show_result_after, show_explanation)
             VALUES (?, 'immediately', TRUE)
             ON CONFLICT (quiz_id) DO UPDATE SET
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
                adminId,
                nextVersion,
                rewardEligible,
                Number(reward.amount || COMMUNITY_APPROVAL_REWARD_CREDITS),
                rewardEligible,
                quizId,
            ]
        );
        await writeActivity(connection, meta, 'community_quiz_approved', quizId, {
            title: rows[0].title,
            rewardCredits: reward.granted ? Number(reward.amount || 0) : 0,
            immediateFeedback: true,
            communityVersion: nextVersion,
        });
        await connection.commit();

        outcome = { reward, nextVersion, title: rows[0].title, teacherId: rows[0].created_by };
    } catch (error) {
        if (connection) await connection.rollback();
        throw error;
    } finally {
        if (connection) connection.release();
    }

    const { reward, title, teacherId } = outcome;
    await safeCreateNotification(teacherId, {
        title: reward.granted
            ? `Quiz cộng đồng được duyệt · +${reward.amount} AI Credits`
            : 'Quiz cộng đồng đã được duyệt lại',
        message: reward.granted
            ? `Quiz "${title}" đã được công khai và bạn nhận ${reward.amount} AI Credits thưởng.`
            : `Quiz "${title}" đã được duyệt lại và tiếp tục công khai cho cộng đồng.`,
        type: 'success',
        link: '/teacher/dashboard?tab=contributions',
    });
    await safeNotifyStudents({
        title: 'Quiz ôn tập mới từ cộng đồng',
        message: `Quiz "${title}" vừa được thêm vào thư viện miễn phí. Bạn có thể xem kết quả và bảng xếp hạng ngay sau khi làm.`,
        type: 'quiz',
        link: '/dashboard?tab=practice',
    });

    return outcome;
}

async function rejectContribution(quizId, adminNote, adminId, meta) {
    let connection;
    let outcome;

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
            throw httpError(404, 'Không tìm thấy đóng góp quiz.');
        }
        if (rows[0].community_status !== 'pending') {
            await connection.rollback();
            throw httpError(409, 'Chỉ có thể từ chối quiz đang chờ kiểm duyệt.');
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
            [adminNote, adminId, quizId]
        );
        await writeActivity(connection, meta, 'community_quiz_rejected', quizId, { title: rows[0].title, adminNote });
        await connection.commit();

        outcome = { title: rows[0].title, teacherId: rows[0].created_by };
    } catch (error) {
        if (connection) await connection.rollback();
        throw error;
    } finally {
        if (connection) connection.release();
    }

    await safeCreateNotification(outcome.teacherId, {
        title: 'Quiz cộng đồng cần chỉnh sửa',
        message: `Quiz "${outcome.title}" chưa được duyệt: ${adminNote}`,
        type: 'warning',
        link: '/teacher/dashboard?tab=contributions',
    });
}

module.exports = {
    COMMUNITY_STATUSES,
    MIN_COMMUNITY_QUESTIONS,
    COMMUNITY_APPROVAL_REWARD_CREDITS,
    clean,
    listTeacherContributions,
    submitContribution,
    withdrawContribution,
    listAdminContributions,
    getContributionDetail,
    approveContribution,
    rejectContribution,
};
