const db = require('../../infrastructure/database/pool');

// Read-model helpers cho dashboard học viên — move nguyên văn từ
// controllers/studentDashboardController.js (ARCH-019). formatDuration và
// buildFeedbackGate vẫn được attempt engine legacy import lại tới ARCH-022.

const sortMap = {
    recommended: 'participants DESC, q.created_at DESC',
    duration: 'q.duration ASC, q.created_at DESC',
    rating: 'participants DESC, q.created_at DESC',
};

function formatDuration(seconds = 0) {
    const minutes = Math.floor(seconds / 60);
    const remainSeconds = seconds % 60;
    return `${String(minutes).padStart(2, '0')}:${String(remainSeconds).padStart(2, '0')}`;
}

function formatStudyTime(seconds = 0) {
    const totalMinutes = Math.max(Math.round(Number(seconds || 0) / 60), 0);
    if (totalMinutes < 60) return `${totalMinutes} phút`;

    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    return minutes > 0 ? `${hours}h ${minutes}m` : `${hours} giờ`;
}

function toDateKey(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return null;
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function calculateStudyStreak(rows = []) {
    const studiedDates = new Set(rows.map((row) => toDateKey(row.studyDate)).filter(Boolean));
    if (studiedDates.size === 0) return 0;

    const cursor = new Date();
    cursor.setHours(0, 0, 0, 0);

    if (!studiedDates.has(toDateKey(cursor))) {
        cursor.setDate(cursor.getDate() - 1);
    }

    let streak = 0;
    while (studiedDates.has(toDateKey(cursor))) {
        streak += 1;
        cursor.setDate(cursor.getDate() - 1);
    }

    return streak;
}

function canShowAttemptFeedback(settings = {}) {
    const showExplanation = settings.show_explanation === undefined || settings.show_explanation === null
        ? true
        : !!settings.show_explanation;
    if (!showExplanation) return false;

    const showResultAfter = settings.show_result_after || 'immediately';
    if (showResultAfter === 'never') return false;
    if (showResultAfter === 'after_close') {
        if (!settings.close_at) return false;
        const closeAt = new Date(settings.close_at).getTime();
        return Number.isFinite(closeAt) && closeAt <= Date.now();
    }

    return true;
}

function buildFeedbackGate(settings = {}) {
    const canReviewAnswers = canShowAttemptFeedback(settings);
    return {
        canReviewAnswers,
        feedbackStatus: canReviewAnswers ? 'released' : 'pending_teacher_review',
        feedbackMessage: canReviewAnswers
            ? 'Kết quả và đáp án đã được công bố.'
            : 'Bài làm đã được ghi nhận. Giảng viên đang giữ phần điểm và đáp án để rà soát, vui lòng quay lại sau.',
    };
}

function mapQuiz(row) {
    const questions = Number(row.questions || 0);
    const savedAnswerCount = Number(row.savedAnswerCount || 0);
    const submittedAttempts = Number(row.submittedAttempts || 0);
    const inProgressAttemptId = row.inProgressAttemptId ? Number(row.inProgressAttemptId) : null;
    const bestScore = row.bestScore !== undefined && row.bestScore !== null ? Math.round(Number(row.bestScore)) : null;
    const latestScore = row.latestScore !== undefined && row.latestScore !== null ? Math.round(Number(row.latestScore)) : null;
    const isNew = Number(row.isNew || 0) === 1;

    let learningStatus = 'todo';
    if (inProgressAttemptId) learningStatus = 'in_progress';
    else if (submittedAttempts > 0) learningStatus = 'completed';
    else if (isNew) learningStatus = 'new';

    const progress = learningStatus === 'completed'
        ? 100
        : learningStatus === 'in_progress' && questions > 0
            ? Math.min(Math.round((savedAnswerCount / questions) * 100), 95)
            : 0;

    const statusLabelMap = {
        todo: 'Cần làm',
        in_progress: 'Đang làm dở',
        completed: 'Đã hoàn thành',
        new: 'Mới',
    };

    const actionLabelMap = {
        todo: 'Làm bài',
        in_progress: 'Tiếp tục',
        completed: 'Làm lại',
        new: 'Bắt đầu',
    };

    const statusDescriptionMap = {
        todo: 'Sẵn sàng bắt đầu',
        in_progress: `${savedAnswerCount}/${questions} câu đã lưu`,
        completed: `Điểm tốt nhất ${bestScore ?? latestScore ?? 0}%`,
        new: 'Vừa được mở',
    };

    return {
        id: row.id,
        title: row.title,
        description: row.description,
        category: row.category,
        categoryName: row.categoryName,
        categorySlug: row.categorySlug || null,
        questions,
        duration: Number(row.duration || 0),
        difficulty: row.difficulty,
        rating: Number(row.rating || 4.0),
        passRate: Number(row.passRate || 0),
        participants: Number(row.participants || 0),
        accent: row.accent || '#2563eb',
        progress,
        savedAnswerCount,
        learningStatus,
        statusLabel: statusLabelMap[learningStatus],
        actionLabel: actionLabelMap[learningStatus],
        statusDescription: statusDescriptionMap[learningStatus],
        inProgressAttemptId,
        submittedAttempts,
        bestScore,
        latestScore,
        completedAt: row.completedAt || null,
        startedAt: row.startedAt || null,
        isNew,
        classId: row.class_id || null,
        classCode: row.classCode || null,
        className: row.className || null,
        semesterCode: row.semesterCode || null,
        semesterName: row.semesterName || null,
        examType: row.exam_type || 'quiz',
        openTime: row.open_time || null,
        closeTime: row.close_time || null,
        isStrictRoster: row.is_strict_roster !== false,
    };
}

function toSafeNumber(value, fallback = 0) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
}

function normalizeText(value, fallback = '') {
    if (value === undefined || value === null) return fallback;
    return String(value).trim();
}

function normalizePracticeSort(value) {
    const sort = normalizeText(value, 'newest');
    const orderMap = {
        newest: 'q.created_at DESC',
        recent: 'q.created_at DESC',
        popular: 'attemptCount DESC, q.created_at DESC',
        rating: 'rating DESC, reviewCount DESC, q.created_at DESC',
        title: 'q.title ASC, q.created_at DESC',
        duration: 'q.duration ASC, q.created_at DESC',
    };
    return orderMap[sort] || orderMap.newest;
}

function buildPracticePayload(row) {
    const questions = toSafeNumber(row.totalQuestions ?? row.questions);
    const duration = toSafeNumber(row.durationMinutes ?? row.duration);
    const participants = toSafeNumber(row.attemptCount ?? row.participants);
    const averageScore = row.averageScore === null || row.averageScore === undefined
        ? null
        : Math.round(toSafeNumber(row.averageScore));
    const rating = toSafeNumber(row.rating, 0);
    const reviewCount = toSafeNumber(row.reviewCount, 0);
    const quizVersion = Math.max(toSafeNumber(row.quizVersion, 1), 1);
    const base = mapQuiz({
        ...row,
        category: row.category ?? row.categoryId,
        questions,
        duration,
        participants,
        rating,
        passRate: row.passRate ?? row.passingScore,
    });

    return {
        ...base,
        category: row.category ?? row.categoryId ?? null,
        categoryId: row.categoryId ?? row.category ?? null,
        categoryName: row.categoryName || 'Ôn tập',
        description: row.description || '',
        teacherName: row.teacherName || 'Cộng đồng',
        questions,
        totalQuestions: questions,
        duration,
        durationMinutes: duration,
        difficulty: row.difficulty || 'medium',
        passRate: toSafeNumber(row.passRate ?? row.passingScore),
        participants,
        attemptCount: participants,
        averageScore,
        rating,
        reviewCount,
        quizVersion,
        versionLabel: `v${quizVersion}`,
        quizType: 'practice',
        accessType: 'public',
        canStart: true,
        createdAt: row.createdAt || row.created_at || null,
    };
}

function getQuizStatusSelect() {
    return `
        (SELECT qa.id FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.user_id = ? AND qa.quiz_version = q.content_version AND qa.status = 'in_progress' ORDER BY qa.started_at DESC LIMIT 1) AS inProgressAttemptId,
        (SELECT qa.started_at FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.user_id = ? AND qa.quiz_version = q.content_version AND qa.status = 'in_progress' ORDER BY qa.started_at DESC LIMIT 1) AS startedAt,
        (SELECT COUNT(*) FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.user_id = ? AND qa.quiz_version = q.content_version AND qa.status = 'submitted') AS submittedAttempts,
        (SELECT MAX(qa.score) FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.user_id = ? AND qa.quiz_version = q.content_version AND qa.status = 'submitted') AS bestScore,
        (SELECT qa.score FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.user_id = ? AND qa.quiz_version = q.content_version AND qa.status = 'submitted' ORDER BY qa.submitted_at DESC LIMIT 1) AS latestScore,
        (SELECT qa.submitted_at FROM quiz_attempts qa WHERE qa.quiz_id = q.id AND qa.user_id = ? AND qa.quiz_version = q.content_version AND qa.status = 'submitted' ORDER BY qa.submitted_at DESC LIMIT 1) AS completedAt,
        (SELECT COUNT(DISTINCT aa.question_id)
           FROM attempt_answers aa
           JOIN quiz_attempts qa ON qa.id = aa.attempt_id
           WHERE qa.quiz_id = q.id
             AND qa.user_id = ?
             AND qa.quiz_version = q.content_version
             AND qa.status = 'in_progress'
            AND aa.selected_option_id IS NOT NULL) AS savedAnswerCount,
        CASE WHEN q.created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY) THEN 1 ELSE 0 END AS isNew
    `;
}

function getQuizStatusParams(studentId) {
    return Array.from({ length: 7 }, () => studentId);
}

async function getCategoriesWithAll() {
    const [rows] = await db.query(
        `SELECT id, slug, name AS label, color
         FROM quiz_categories
         WHERE is_active = TRUE
         ORDER BY sort_order ASC, name ASC`
    );

    return [
        { id: 'all', slug: 'all', label: 'Tất cả', color: '#2563eb' },
        ...rows,
    ];
}

module.exports = {
    sortMap,
    formatDuration,
    formatStudyTime,
    calculateStudyStreak,
    buildFeedbackGate,
    mapQuiz,
    toSafeNumber,
    normalizeText,
    normalizePracticeSort,
    buildPracticePayload,
    getQuizStatusSelect,
    getQuizStatusParams,
    getCategoriesWithAll,
};
