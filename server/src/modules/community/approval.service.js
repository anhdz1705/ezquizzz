const db = require('../../infrastructure/database/pool');

/**
 * Community approval invalidation — domain logic của module community.
 * Chuyển nguyên văn từ controllers/communityContributionController.js (ARCH-014)
 * để cắt import controller-to-controller (teacherController từng import 2 hàm này
 * trực tiếp từ controller). Được modules/questions + modules/quizzes gọi khi
 * teacher sửa nội dung đã được duyệt công khai.
 */

async function invalidateQuizApproval(quizId, connection = db) {
    const [result] = await connection.query(
        `UPDATE quizzes
         SET community_status = 'rejected',
             access_type = 'private',
             join_enabled = FALSE,
             community_admin_note = 'Nội dung đã thay đổi sau khi gửi duyệt. Vui lòng gửi lại bản mới.',
             community_reviewed_at = NULL,
             community_reviewed_by = NULL,
             community_submission_version = NULL
         WHERE id = ? AND community_status IN ('pending', 'approved')`,
        [quizId]
    );
    return result.affectedRows > 0;
}

async function invalidateQuestionApprovals(questionId, teacherId, connection = db) {
    const [result] = await connection.query(
        `UPDATE quizzes q
         JOIN quiz_questions qq ON qq.quiz_id = q.id
         SET q.community_status = 'rejected',
             q.access_type = 'private',
             q.join_enabled = FALSE,
             q.community_admin_note = 'Câu hỏi đã thay đổi sau khi gửi duyệt. Vui lòng gửi lại bản mới.',
             q.community_reviewed_at = NULL,
             q.community_reviewed_by = NULL,
             q.community_submission_version = NULL
         WHERE qq.question_id = ?
           AND q.created_by = ?
           AND q.community_status IN ('pending', 'approved')`,
        [questionId, teacherId]
    );
    return result.affectedRows;
}

module.exports = {
    invalidateQuizApproval,
    invalidateQuestionApprovals,
};
