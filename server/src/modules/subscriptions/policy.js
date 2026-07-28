const db = require('../../infrastructure/database/pool');
const subscriptionService = require('./subscriptions.service');

function getConnection(options = {}) {
    return options.connection || db;
}

function normalizeLimit(value) {
    if (value === null || value === undefined || value === '') return null;
    const numericValue = Number(value);
    return Number.isFinite(numericValue) && numericValue >= 0 ? numericValue : null;
}

function createEntitlementError(message, entitlements, limitType) {
    const error = new Error(message);
    error.statusCode = 403;
    error.code = 'SUBSCRIPTION_ENTITLEMENT_REQUIRED';
    error.limitType = limitType;
    error.subscription = entitlements;
    return error;
}

async function getEntitlements(teacherId, options = {}) {
    return subscriptionService.getTeacherEntitlements(teacherId, {
        connection: getConnection(options),
    });
}

function assertWithinLimit({ currentCount, amount = 1, limit, message, entitlements, limitType }) {
    const safeLimit = normalizeLimit(limit);
    if (safeLimit === null) return;

    if (Number(currentCount || 0) + Number(amount || 0) > safeLimit) {
        throw createEntitlementError(message, entitlements, limitType);
    }
}

async function assertCanCreateQuiz(teacherId, options = {}) {
    const connection = getConnection(options);
    const entitlements = await getEntitlements(teacherId, options);
    const [rows] = await connection.query(
        `SELECT COUNT(*) AS total
         FROM quizzes
         WHERE created_by = ? AND status <> 'archived'`,
        [teacherId]
    );

    assertWithinLimit({
        currentCount: Number(rows[0]?.total || 0),
        amount: Number(options.amount || 1),
        limit: entitlements.maxQuizzes,
        entitlements,
        limitType: 'max_quizzes',
        message: `Goi ${entitlements.planName} da dat gioi han so luong quiz. Vui long nang cap goi de tao them.`,
    });

    return entitlements;
}

async function assertCanCreateQuestion(teacherId, amount = 1, options = {}) {
    const connection = getConnection(options);
    const entitlements = await getEntitlements(teacherId, options);
    const [rows] = await connection.query(
        `SELECT COUNT(*) AS total
         FROM questions
         WHERE created_by = ?
           AND status = 'active'`,
        [teacherId]
    );

    assertWithinLimit({
        currentCount: Number(rows[0]?.total || 0),
        amount: Number(amount || 1),
        limit: entitlements.maxQuestions,
        entitlements,
        limitType: 'max_questions',
        message: `Goi ${entitlements.planName} da dat gioi han so luong cau hoi. Vui long nang cap goi de tao them.`,
    });

    return entitlements;
}

async function assertCanPublishPractice(teacherId, options = {}) {
    const connection = getConnection(options);
    const entitlements = await getEntitlements(teacherId, options);
    const [rows] = await connection.query(
        `SELECT COUNT(*) AS total
         FROM quizzes
         WHERE created_by = ?
           AND quiz_type = 'practice'
           AND access_type = 'public'
           AND community_status = 'approved'
           AND status = 'published'`,
        [teacherId]
    );

    assertWithinLimit({
        currentCount: Number(rows[0]?.total || 0),
        amount: Number(options.amount || 1),
        limit: entitlements.maxPublicPracticeQuizzes,
        entitlements,
        limitType: 'max_public_practice_quizzes',
        message: `Goi ${entitlements.planName} da dat gioi han quiz cong dong cong khai. Vui long nang cap goi de cong khai them.`,
    });

    return entitlements;
}

async function assertCanUseAdvancedAnticheat(teacherId, options = {}) {
    const entitlements = await getEntitlements(teacherId, options);
    if (!entitlements.canUseAdvancedAnticheat) {
        throw createEntitlementError(
            `Goi ${entitlements.planName} chua ho tro chong gian lan nang cao.`,
            entitlements,
            'can_use_advanced_anticheat'
        );
    }
    return entitlements;
}

async function assertCanExportReport(teacherId, options = {}) {
    const entitlements = await getEntitlements(teacherId, options);
    if (!entitlements.canExportReports) {
        throw createEntitlementError(
            `Goi ${entitlements.planName} chua ho tro xuat bao cao.`,
            entitlements,
            'can_export_reports'
        );
    }
    return entitlements;
}

module.exports = {
    assertCanCreateQuiz,
    assertCanCreateQuestion,
    assertCanPublishPractice,
    assertCanUseAdvancedAnticheat,
    assertCanUseAdvancedAntiCheat: assertCanUseAdvancedAnticheat,
    assertCanExportReport,
};
