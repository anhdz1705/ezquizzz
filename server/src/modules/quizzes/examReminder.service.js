const db = require('../../infrastructure/database/pool');
const { isQuizResultReleased } = require('../outcomes/gradingPolicy');

let lastScanTimestamp = 0;
const SCAN_THROTTLE_MS = 5 * 60 * 1000; // Tối đa quét 1 lần mỗi 5 phút

/**
 * Quét các ca thi sắp diễn ra và tự động tạo thông báo gửi tới chuông thông báo của sinh viên
 */
async function scanAndSendExamReminders(force = false) {
    try {
        const nowMs = Date.now();
        if (!force && (nowMs - lastScanTimestamp) < SCAN_THROTTLE_MS) {
            return { sentCount: 0, skipped: true };
        }
        lastScanTimestamp = nowMs;

        // Chỉ quét các đề thi ĐÃ CÔNG BỐ (published) có lịch mở trong vòng 24 giờ tới (hoặc đang mở thi trong 2 giờ qua)
        const [quizzes] = await db.query(
            `SELECT q.id, q.title, q.course_id, q.class_id, q.open_time, q.close_time, q.duration,
                    c.code AS course_code, c.name AS course_name,
                    cc.class_code, cc.class_name,
                    COALESCE(
                        u_cls.name,
                        CASE WHEN u_creator.role = 'teacher' THEN u_creator.name ELSE NULL END
                    ) AS teacher_name
             FROM quizzes q
             LEFT JOIN courses c ON c.id = q.course_id
             LEFT JOIN course_classes cc ON cc.id = q.class_id
             LEFT JOIN users u_cls ON u_cls.id = cc.teacher_id
             LEFT JOIN users u_creator ON u_creator.id = q.created_by
             WHERE q.open_time IS NOT NULL
               AND q.open_time > NOW() - INTERVAL '2 hours'
               AND q.open_time <= NOW() + INTERVAL '24 hours'
               AND q.status = 'published'`
        );

        if (!quizzes.length) {
            return { sentCount: 0, remindersProcessed: 0 };
        }

        let sentCount = 0;
        const now = new Date();

        for (const quiz of quizzes) {
            const openTime = new Date(quiz.open_time);
            const diffMs = openTime.getTime() - now.getTime();
            const diffHours = diffMs / (1000 * 60 * 60);

            // Xác định loại nhắc thi
            let reminderType = null;
            let title = '';
            let message = '';

            const formattedTime = openTime.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) + ' ngày ' + openTime.toLocaleDateString('vi-VN');
            const courseLabel = quiz.course_code ? `[${quiz.course_code}]` : '';

            if (diffHours <= 1 && diffHours >= -0.5) {
                // Nhắc khẩn trước 1 giờ
                reminderType = 'exam_reminder_1h';
                title = `[Sắp thi] Ca thi "${quiz.title}" sắp bắt đầu!`;
                message = `Ca thi ${courseLabel} ${quiz.title} sẽ bắt đầu lúc ${formattedTime} (${Math.max(1, Math.round(diffHours * 60))} phút nữa). Hãy kiểm tra thiết bị và sẵn sàng vào phòng thi!`;
            } else if (diffHours <= 24 && diffHours > 1) {
                // Nhắc trước 24 giờ
                reminderType = 'exam_reminder_24h';
                title = `[Nhắc lịch thi] Ca thi "${quiz.title}" trong 24 giờ tới`;
                message = `Bạn có lịch thi môn ${courseLabel} ${quiz.course_name || ''} vào lúc ${formattedTime}. Thời lượng: ${quiz.duration || 45} phút. Chúc bạn ôn tập tốt!`;
            }

            if (!reminderType) continue;

            // Lấy danh sách học viên của lớp hoặc đã tham gia bài thi (loại trừ sinh viên đã nộp bài thi này)
            const [students] = await db.query(
                `SELECT DISTINCT u.id AS student_id
                 FROM users u
                 WHERE u.role = 'student'
                   AND (
                       EXISTS (
                           SELECT 1 FROM class_enrollments ce
                           WHERE ce.class_id = ? AND ce.status = 'enrolled'
                             AND (ce.student_id = u.id OR LOWER(COALESCE(ce.email, '')) = LOWER(u.email))
                       )
                       OR (
                           u.id IN (SELECT qp.student_id FROM quiz_participants qp WHERE qp.quiz_id = ?)
                           AND NOT EXISTS (
                               SELECT 1 FROM class_enrollments ce_blk
                               WHERE ce_blk.class_id = ? AND ce_blk.status IN ('banned', 'withdrawn')
                                 AND (ce_blk.student_id = u.id OR LOWER(COALESCE(ce_blk.email, '')) = LOWER(u.email))
                           )
                       )
                   )
                   AND NOT EXISTS (
                       SELECT 1 FROM quiz_attempts qa
                       WHERE qa.quiz_id = ? AND qa.user_id = u.id AND qa.status = 'submitted'
                   )`,
                [quiz.class_id || 0, quiz.id, quiz.class_id || 0, quiz.id]
            );

            // Trỏ thông báo về tab Lịch thi trên Dashboard để sinh viên duyệt qua quy chế và chuẩn bị vào thi
            const link = `/dashboard?tab=quizzes&quizId=${quiz.id}`;

            for (const s of students) {
                // Kiểm tra xem đã gửi thông báo loại này cho sinh viên và bài thi này chưa
                const [existing] = await db.query(
                    `SELECT id FROM notifications
                     WHERE user_id = ? AND type = ? AND link = ?
                     LIMIT 1`,
                    [s.student_id, reminderType, link]
                );

                if (!existing.length) {
                    await db.query(
                        `INSERT INTO notifications (user_id, title, message, type, link, is_read, created_at)
                         VALUES (?, ?, ?, ?, ?, FALSE, CURRENT_TIMESTAMP)`,
                        [s.student_id, title, message, reminderType, link]
                    );
                    sentCount++;
                }
            }
        }

        return { sentCount, remindersProcessed: quizzes.length };
    } catch (err) {
        console.error('Lỗi khi gửi thông báo nhắc lịch thi tự động:', err);
        return { sentCount: 0, error: err.message };
    }
}

/**
 * Lấy danh sách timeline các ca thi sắp diễn ra dành cho sinh viên
 */
async function getUpcomingExamsTimeline(studentId) {
    const [quizzes] = await db.query(
        `SELECT q.id, q.title, q.description, q.question_count, q.duration,
                q.difficulty,
                COALESCE(q.open_time, qs.open_at) AS open_time,
                COALESCE(q.close_time, qs.close_at) AS close_time,
                q.exam_type, q.quiz_type,
                c.id AS course_id, c.code AS course_code, c.name AS course_name,
                cc.id AS class_id, cc.class_code, cc.class_name,
                ac.name AS component_name,
                COALESCE(
                    u_cls.name,
                    CASE WHEN u_creator.role = 'teacher' THEN u_creator.name ELSE NULL END
                ) AS teacher_name,
                qs.show_result_after, qs.show_explanation,
                COALESCE(q.close_time, qs.close_at) AS close_at,
                qs.fullscreen_mode,
                COALESCE(qs.max_attempts, 1) AS max_attempts,
                qa.id AS attempt_id, qa.status AS attempt_status, qa.score AS attempt_score,
                qa.submitted_at, qa.started_at,
                (SELECT COUNT(*) FROM quiz_attempts qa2
                 WHERE qa2.quiz_id = q.id AND qa2.user_id = ?
                   AND qa2.status IN ('submitted', 'expired', 'invalidated')) AS completed_attempt_count
         FROM quizzes q
         LEFT JOIN courses c ON c.id = q.course_id
         LEFT JOIN course_classes cc ON cc.id = q.class_id
         LEFT JOIN assessment_components ac ON ac.id = q.assessment_component_id
         LEFT JOIN users u_cls ON u_cls.id = cc.teacher_id
         LEFT JOIN users u_creator ON u_creator.id = q.created_by
         LEFT JOIN quiz_settings qs ON qs.quiz_id = q.id
         LEFT JOIN quiz_attempts qa ON qa.quiz_id = q.id AND qa.user_id = ?
         WHERE (
             q.class_id IN (
                 SELECT ce.class_id FROM class_enrollments ce
                 JOIN users ue ON ue.id = ?
                 WHERE ce.status = 'enrolled'
                   AND (ce.student_id = ue.id OR LOWER(COALESCE(ce.email, '')) = LOWER(ue.email))
             )
             OR (
                 (
                     q.id IN (SELECT qp.quiz_id FROM quiz_participants qp WHERE qp.student_id = ?)
                     OR qa.id IS NOT NULL
                 )
                 AND (
                     q.class_id IS NULL
                     OR qa.status = 'submitted'
                     OR NOT EXISTS (
                         SELECT 1 FROM class_enrollments ce_blk
                         JOIN users ue_blk ON ue_blk.id = ?
                         WHERE ce_blk.class_id = q.class_id
                           AND ce_blk.status IN ('banned', 'withdrawn')
                           AND (ce_blk.student_id = ue_blk.id OR LOWER(COALESCE(ce_blk.email, '')) = LOWER(ue_blk.email))
                     )
                 )
             )
         )
         AND q.status = 'published'
         ORDER BY 
            CASE 
                WHEN COALESCE(q.open_time, qs.open_at) IS NOT NULL AND NOW() BETWEEN COALESCE(q.open_time, qs.open_at) AND COALESCE(q.close_time, qs.close_at, NOW() + INTERVAL '1 day') THEN 0
                WHEN COALESCE(q.open_time, qs.open_at) IS NOT NULL AND COALESCE(q.open_time, qs.open_at) > NOW() THEN 1
                ELSE 2
            END,
            COALESCE(q.open_time, qs.open_at, q.created_at) ASC,
            CASE
                WHEN qa.status = 'in_progress' THEN 0
                WHEN qa.status = 'submitted' THEN 1
                ELSE 2
            END,
            COALESCE(qa.submitted_at, qa.started_at) DESC`,
        [studentId, studentId, studentId, studentId, studentId]
    );

    // Khử trùng lặp bài thi khi sinh viên có nhiều lượt làm trên cùng 1 quiz
    const uniqueQuizzes = [];
    const seenQuizIds = new Set();
    for (const row of quizzes) {
        if (seenQuizIds.has(row.id)) continue;
        seenQuizIds.add(row.id);
        uniqueQuizzes.push(row);
    }

    const now = new Date();

    const timeline = uniqueQuizzes
        .map((q) => {
            const openTime = q.open_time ? new Date(q.open_time) : null;
            const closeTime = q.close_time ? new Date(q.close_time) : null;
            const canRevealScore = isQuizResultReleased({
                show_result_after: q.show_result_after,
                show_explanation: q.show_explanation,
                close_at: q.close_at || q.close_time,
            });

            let examStatus = 'open'; // Mặc định mở nếu không cài thời gian
            let countdownSeconds = 0;

            if (openTime && now < openTime) {
                examStatus = 'upcoming'; // Sắp diễn ra
                countdownSeconds = Math.max(0, Math.round((openTime.getTime() - now.getTime()) / 1000));
            } else if (closeTime && now > closeTime) {
                examStatus = 'closed'; // Đã kết thúc
                countdownSeconds = 0;
            } else if (openTime && now >= openTime) {
                examStatus = 'open'; // Đang mở
                if (closeTime) {
                    countdownSeconds = Math.max(0, Math.round((closeTime.getTime() - now.getTime()) / 1000));
                }
            }

            const completedAttemptCount = Number(q.completed_attempt_count || (q.attempt_status === 'submitted' ? 1 : 0));
            const maxAttempts = Number(q.max_attempts ?? 1);
            const hasRemainingAttempts = maxAttempts === 0 || completedAttemptCount < maxAttempts;
            const isCompletedByStudent = completedAttemptCount > 0
                && q.attempt_status !== 'in_progress'
                && !hasRemainingAttempts;

            return {
                id: q.id,
                title: q.title,
                description: q.description,
                questionCount: Number(q.question_count || 0),
                duration: Number(q.duration || 45),
                difficulty: q.difficulty || 'medium',
                openTime: q.open_time,
                closeTime: q.close_time,
                examType: q.exam_type || 'quiz',
                componentName: q.component_name || 'Thường kỳ',
                courseId: q.course_id,
                courseCode: q.course_code || 'HP',
                courseName: q.course_name || 'Học phần',
                classCode: q.class_code || 'Lớp HP',
                className: q.class_name,
                teacherName: q.teacher_name || null,
                examStatus, // 'upcoming' | 'open' | 'closed'
                countdownSeconds,
                isLive: examStatus === 'open',
                fullscreenMode: Boolean(q.fullscreen_mode),
                attemptId: q.attempt_id,
                attemptStatus: q.attempt_status,
                participantStatus: q.attempt_status || null,
                attemptScore: canRevealScore ? q.attempt_score : null,
                canReviewAnswers: canRevealScore,
                submittedAt: q.submitted_at,
                maxAttempts,
                completedAttemptCount,
                hasRemainingAttempts,
                isCompletedByStudent,
            };
        })
        .filter((item) => !item.isCompletedByStudent);

    return timeline;
}

module.exports = {
    scanAndSendExamReminders,
    getUpcomingExamsTimeline,
};
