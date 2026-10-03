const db = require('../../infrastructure/database/pool');

const DEFAULT_PLAN_CODE = 'free';
const PLAN_ORDER_SQL = "FIELD(code, 'free', 'teacher_pro', 'organization'), id";

function getCurrentPeriodBounds(now = new Date()) {
    const start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 1, 0, 0, 0, 0);
    return { start, end };
}

function toDate(value) {
    if (!value) return null;
    return value instanceof Date ? value : new Date(value);
}

function toIso(value) {
    const date = toDate(value);
    return date && !Number.isNaN(date.getTime()) ? date.toISOString() : null;
}

function mapPlan(row = {}) {
    return {
        id: row.id,
        code: row.code,
        name: row.name,
        description: row.description || '',
        priceMonthly: Number(row.price_monthly || 0),
        aiCreditsPerMonth: Number(row.ai_credits_per_month || 0),
        maxAiQuestionsPerRequest: Number(row.max_ai_questions_per_request || 0),
        maxQuizzes: row.max_quizzes === null || row.max_quizzes === undefined ? null : Number(row.max_quizzes),
        maxQuestions: row.max_questions === null || row.max_questions === undefined ? null : Number(row.max_questions),
        maxPublicPracticeQuizzes: row.max_public_practice_quizzes === null || row.max_public_practice_quizzes === undefined ? null : Number(row.max_public_practice_quizzes),
        canExportReports: Boolean(row.can_export_reports),
        canUseAdvancedAnticheat: Boolean(row.can_use_advanced_anticheat),
        canManageOrganization: Boolean(row.can_manage_organization),
    };
}

function mapSubscription(row = {}) {
    const plan = mapPlan(row);
    return {
        planCode: plan.code,
        planName: plan.name,
        priceMonthly: plan.priceMonthly,
        aiCreditsPerMonth: plan.aiCreditsPerMonth,
        remainingCredits: Number(row.remaining_credits || 0),
        bonusCredits: Number(row.bonus_credits || 0),
        usedCredits: Number(row.used_credits || 0),
        maxAiQuestionsPerRequest: plan.maxAiQuestionsPerRequest,
        maxQuizzes: plan.maxQuizzes,
        maxQuestions: plan.maxQuestions,
        maxPublicPracticeQuizzes: plan.maxPublicPracticeQuizzes,
        canExportReports: plan.canExportReports,
        canUseAdvancedAnticheat: plan.canUseAdvancedAnticheat,
        canManageOrganization: plan.canManageOrganization,
        periodStart: toIso(row.period_start),
        periodEnd: toIso(row.period_end),
        status: row.subscription_status || row.status || 'active',
    };
}

function summarizeSubscription(subscription = {}) {
    return {
        planCode: subscription.planCode,
        planName: subscription.planName,
        remainingCredits: Number(subscription.remainingCredits || 0),
        bonusCredits: Number(subscription.bonusCredits || 0),
        usedCredits: Number(subscription.usedCredits || 0),
        aiCreditsPerMonth: Number(subscription.aiCreditsPerMonth || 0),
        maxAiQuestionsPerRequest: Number(subscription.maxAiQuestionsPerRequest || 0),
        maxQuizzes: subscription.maxQuizzes ?? null,
        maxQuestions: subscription.maxQuestions ?? null,
        maxPublicPracticeQuizzes: subscription.maxPublicPracticeQuizzes ?? null,
        canExportReports: Boolean(subscription.canExportReports),
        canUseAdvancedAnticheat: Boolean(subscription.canUseAdvancedAnticheat),
        canManageOrganization: Boolean(subscription.canManageOrganization),
    };
}

function createAiCreditError(statusCode, message, subscription, limitType) {
    const error = new Error(message);
    error.statusCode = statusCode;
    error.code = 'AI_CREDIT_LIMIT_EXCEEDED';
    error.limitType = limitType;
    error.subscription = summarizeSubscription(subscription);
    return error;
}

async function assertTeacher(userId, connection = db) {
    const [rows] = await connection.query('SELECT id, role FROM users WHERE id = ? LIMIT 1', [userId]);
    const user = rows[0];
    if (!user) {
        const error = new Error('Không tìm thấy tài khoản giảng viên.');
        error.statusCode = 404;
        throw error;
    }
    if (user.role !== 'teacher') {
        const error = new Error('Chỉ tài khoản giảng viên mới có thể sử dụng subscription.');
        error.statusCode = 403;
        throw error;
    }
    return user;
}

async function getPlanByCode(planCode, connection = db) {
    const [rows] = await connection.query(
        'SELECT * FROM subscription_plans WHERE code = ? AND is_active = TRUE LIMIT 1',
        [planCode]
    );
    return rows[0] || null;
}

async function getPlanById(planId, connection = db) {
    const [rows] = await connection.query(
        'SELECT * FROM subscription_plans WHERE id = ? AND is_active = TRUE LIMIT 1',
        [planId]
    );
    return rows[0] || null;
}

async function getActiveSubscriptionRow(userId, connection = db) {
    const [rows] = await connection.query(
        `SELECT us.id AS subscription_id,
                us.status AS subscription_status,
                us.started_at,
                us.expires_at,
                p.*
         FROM user_subscriptions us
         JOIN subscription_plans p ON p.id = us.plan_id
         WHERE us.user_id = ?
         LIMIT 1`,
        [userId]
    );

    const row = rows[0];
    if (!row || row.subscription_status !== 'active') return null;
    if (row.expires_at && toDate(row.expires_at) < new Date()) return null;
    return row;
}

async function grantMonthlyCredits(userId, planId, options = {}) {
    const externalConnection = options.connection;
    const connection = externalConnection || await db.getConnection();
    const shouldManageTransaction = !externalConnection;
    const plan = options.plan || await getPlanById(planId, connection);

    if (!plan) {
        const error = new Error('Không tìm thấy gói subscription hợp lệ.');
        error.statusCode = 404;
        throw error;
    }

    const quota = Number(plan.ai_credits_per_month || 0);
    const { start, end } = getCurrentPeriodBounds();

    try {
        if (shouldManageTransaction) await connection.beginTransaction();

        await connection.query(
            `INSERT INTO ai_credit_balances
                 (user_id, monthly_quota, monthly_remaining_credits, remaining_credits,
                  used_credits, period_start, period_end, last_reset_at)
             VALUES (?, ?, ?, ?, 0, ?, ?, CURRENT_TIMESTAMP)
             ON CONFLICT (user_id) DO UPDATE SET
                 monthly_quota = EXCLUDED.monthly_quota,
                 monthly_remaining_credits = EXCLUDED.monthly_remaining_credits,
                 remaining_credits = EXCLUDED.monthly_remaining_credits + ai_credit_balances.bonus_credits,
                 used_credits = 0,
                 period_start = EXCLUDED.period_start,
                 period_end = EXCLUDED.period_end,
                 last_reset_at = CURRENT_TIMESTAMP`,
            [userId, quota, quota, quota, start, end]
        );

        const [balanceRows] = await connection.query(
            `SELECT remaining_credits, bonus_credits
             FROM ai_credit_balances
             WHERE user_id = ?
             LIMIT 1`,
            [userId]
        );
        const balanceAfter = Number(balanceRows[0]?.remaining_credits || quota);
        const bonusCredits = Number(balanceRows[0]?.bonus_credits || 0);

        await connection.query(
            `INSERT INTO ai_credit_transactions
                 (user_id, type, amount, balance_after, reason, reference_type, reference_id, metadata)
             VALUES (?, 'grant', ?, ?, ?, ?, ?, ?)`,
            [
                userId,
                quota,
                balanceAfter,
                options.reason || `Cấp AI Credits tháng cho gói ${plan.name}`,
                options.referenceType || 'subscription_plan',
                options.referenceId || plan.id,
                JSON.stringify(options.metadata || { planCode: plan.code }),
            ]
        );

        if (shouldManageTransaction) await connection.commit();
        return {
            monthlyQuota: quota,
            remainingCredits: balanceAfter,
            bonusCredits,
            usedCredits: 0,
            periodStart: toIso(start),
            periodEnd: toIso(end),
        };
    } catch (error) {
        if (shouldManageTransaction) await connection.rollback();
        throw error;
    } finally {
        if (shouldManageTransaction) connection.release();
    }
}

async function ensureBalanceForPlan(userId, plan, connection = db) {
    const [rows] = await connection.query(
        'SELECT * FROM ai_credit_balances WHERE user_id = ? LIMIT 1',
        [userId]
    );
    const balance = rows[0];
    const planQuota = Number(plan.ai_credits_per_month || 0);
    const periodExpired = !balance?.period_end || toDate(balance.period_end) <= new Date();
    const quotaChanged = balance && Number(balance.monthly_quota || 0) !== planQuota;

    if (!balance || periodExpired || quotaChanged) {
        await grantMonthlyCredits(userId, plan.id, {
            connection,
            plan,
            reason: !balance
                ? `Cấp AI Credits mặc định cho gói ${plan.name}`
                : `Làm mới AI Credits tháng cho gói ${plan.name}`,
            metadata: {
                planCode: plan.code,
                periodReset: Boolean(balance),
                quotaChanged,
            },
        });
    }
}

async function ensureTeacherHasSubscription(userId, options = {}) {
    const externalConnection = options.connection;
    const connection = externalConnection || await db.getConnection();
    const shouldManageTransaction = !externalConnection;

    try {
        if (shouldManageTransaction) await connection.beginTransaction();
        await assertTeacher(userId, connection);

        let subscription = await getActiveSubscriptionRow(userId, connection);
        if (!subscription) {
            const freePlan = await getPlanByCode(DEFAULT_PLAN_CODE, connection);
            if (!freePlan) {
                const error = new Error('Chưa có gói Free. Vui lòng chạy migration subscription.');
                error.statusCode = 500;
                throw error;
            }

            await connection.query(
                `INSERT INTO user_subscriptions (user_id, plan_id, status, started_at, expires_at)
                 VALUES (?, ?, 'active', CURRENT_TIMESTAMP, (CURRENT_TIMESTAMP + INTERVAL '1 month'))
                 ON CONFLICT (user_id) DO UPDATE SET
                     plan_id = EXCLUDED.plan_id,
                     status = 'active',
                     started_at = CURRENT_TIMESTAMP,
                     expires_at = EXCLUDED.expires_at`,
                [userId, freePlan.id]
            );
            subscription = { ...freePlan, subscription_status: 'active' };
        }

        await ensureBalanceForPlan(userId, subscription, connection);
        if (shouldManageTransaction) await connection.commit();
        return subscription;
    } catch (error) {
        if (shouldManageTransaction) await connection.rollback();
        throw error;
    } finally {
        if (shouldManageTransaction) connection.release();
    }
}

async function getTeacherSubscription(userId) {
    await ensureTeacherHasSubscription(userId);

    const [rows] = await db.query(
        `SELECT us.status AS subscription_status,
                p.*,
                b.monthly_quota,
                b.bonus_credits,
                b.remaining_credits,
                b.used_credits,
                b.period_start,
                b.period_end
         FROM user_subscriptions us
         JOIN subscription_plans p ON p.id = us.plan_id
         JOIN ai_credit_balances b ON b.user_id = us.user_id
         WHERE us.user_id = ?
         LIMIT 1`,
        [userId]
    );

    if (!rows.length) {
        const error = new Error('Không tải được subscription của giảng viên.');
        error.statusCode = 500;
        throw error;
    }

    return mapSubscription(rows[0]);
}

async function getTeacherEntitlements(userId, options = {}) {
    const subscription = await ensureTeacherHasSubscription(userId, options);
    return {
        planCode: subscription.code,
        planName: subscription.name,
        maxQuizzes: subscription.max_quizzes === null || subscription.max_quizzes === undefined
            ? null
            : Number(subscription.max_quizzes),
        maxQuestions: subscription.max_questions === null || subscription.max_questions === undefined
            ? null
            : Number(subscription.max_questions),
        maxPublicPracticeQuizzes: subscription.max_public_practice_quizzes === null || subscription.max_public_practice_quizzes === undefined
            ? null
            : Number(subscription.max_public_practice_quizzes),
        canExportReports: Boolean(subscription.can_export_reports),
        canUseAdvancedAnticheat: Boolean(subscription.can_use_advanced_anticheat),
        canManageOrganization: Boolean(subscription.can_manage_organization),
    };
}

async function getSubscriptionPlans() {
    const [rows] = await db.query(
        `SELECT *
         FROM subscription_plans
         WHERE is_active = TRUE
         ORDER BY ${PLAN_ORDER_SQL}`
    );
    return rows.map(mapPlan);
}

async function checkAiCreditAvailability(userId, requestedQuestionCount) {
    const requestedCount = Number(requestedQuestionCount || 0);
    const subscription = await getTeacherSubscription(userId);

    if (!Number.isInteger(requestedCount) || requestedCount < 1) {
        const error = new Error('Số câu hỏi cần sinh không hợp lệ.');
        error.statusCode = 400;
        throw error;
    }

    if (requestedCount > subscription.maxAiQuestionsPerRequest) {
        throw createAiCreditError(
            400,
            `Gói ${subscription.planName} chỉ cho phép sinh tối đa ${subscription.maxAiQuestionsPerRequest} câu mỗi lần.`,
            subscription,
            'max_per_request'
        );
    }

    if (requestedCount > subscription.remainingCredits) {
        throw createAiCreditError(
            403,
            'Bạn không đủ AI Credits để sinh số câu hỏi này. Vui lòng nâng cấp gói.',
            subscription,
            'insufficient_credits'
        );
    }

    return {
        ok: true,
        subscription,
    };
}

async function grantBonusCredits(userId, amount, referenceInfo = {}, options = {}) {
    const creditAmount = Math.max(0, Number(amount) || 0);
    const referenceType = String(referenceInfo.referenceType || '').trim();
    const referenceId = Number(referenceInfo.referenceId);
    if (!Number.isInteger(creditAmount) || creditAmount <= 0) {
        const error = new Error('Số AI Credits thưởng không hợp lệ.');
        error.statusCode = 400;
        throw error;
    }
    if (!referenceType || !Number.isInteger(referenceId) || referenceId <= 0) {
        const error = new Error('Thiếu mã tham chiếu duy nhất cho giao dịch thưởng AI Credits.');
        error.statusCode = 400;
        throw error;
    }

    const externalConnection = options.connection;
    const connection = externalConnection || await db.getConnection();
    const shouldManageTransaction = !externalConnection;

    try {
        if (shouldManageTransaction) await connection.beginTransaction();
        await ensureTeacherHasSubscription(userId, { connection });

        const [balanceRows] = await connection.query(
            `SELECT remaining_credits, bonus_credits
             FROM ai_credit_balances
             WHERE user_id = ?
             LIMIT 1
             FOR UPDATE`,
            [userId]
        );
        if (!balanceRows.length) {
            const error = new Error('Không tìm thấy số dư AI Credits của Giảng viên.');
            error.statusCode = 500;
            throw error;
        }

        const [existingRows] = await connection.query(
            `SELECT id, amount, balance_after
             FROM ai_credit_transactions
             WHERE user_id = ?
               AND type = 'grant'
               AND reference_type = ?
               AND reference_id = ?
             LIMIT 1`,
            [userId, referenceType, referenceId]
        );
        if (existingRows.length) {
            if (shouldManageTransaction) await connection.commit();
            return {
                granted: false,
                amount: Number(existingRows[0].amount || 0),
                remaining: Number(balanceRows[0].remaining_credits || 0),
                bonusCredits: Number(balanceRows[0].bonus_credits || 0),
                transactionId: existingRows[0].id,
            };
        }

        const balanceAfter = Number(balanceRows[0].remaining_credits || 0) + creditAmount;
        const bonusAfter = Number(balanceRows[0].bonus_credits || 0) + creditAmount;
        await connection.query(
            `UPDATE ai_credit_balances
             SET remaining_credits = ?,
                 bonus_credits = ?,
                 updated_at = CURRENT_TIMESTAMP
             WHERE user_id = ?`,
            [balanceAfter, bonusAfter, userId]
        );
        const [transactionResult] = await connection.query(
            `INSERT INTO ai_credit_transactions
                 (user_id, type, amount, balance_after, reason, reference_type, reference_id, metadata)
             VALUES (?, 'grant', ?, ?, ?, ?, ?, ?)`,
            [
                userId,
                creditAmount,
                balanceAfter,
                referenceInfo.reason || 'Thưởng đóng góp quiz cộng đồng',
                referenceType,
                referenceId,
                JSON.stringify(referenceInfo.metadata || {}),
            ]
        );

        if (shouldManageTransaction) await connection.commit();
        return {
            granted: true,
            amount: creditAmount,
            remaining: balanceAfter,
            bonusCredits: bonusAfter,
            transactionId: transactionResult.insertId,
        };
    } catch (error) {
        if (shouldManageTransaction) await connection.rollback();
        throw error;
    } finally {
        if (shouldManageTransaction) connection.release();
    }
}

async function consumeAiCredits(userId, amount, referenceInfo = {}) {
    const creditAmount = Math.max(0, Number(amount) || 0);
    if (creditAmount <= 0) {
        const subscription = await getTeacherSubscription(userId);
        return {
            used: 0,
            remaining: subscription.remainingCredits,
            subscription,
        };
    }

    await ensureTeacherHasSubscription(userId);
    const connection = await db.getConnection();

    try {
        await connection.beginTransaction();

        const [rows] = await connection.query(
            `SELECT b.*,
                    p.name AS plan_name,
                    p.code AS plan_code,
                    p.ai_credits_per_month,
                    p.max_ai_questions_per_request
             FROM ai_credit_balances b
             JOIN user_subscriptions us ON us.user_id = b.user_id AND us.status = 'active'
             JOIN subscription_plans p ON p.id = us.plan_id
             WHERE b.user_id = ?
             LIMIT 1
             FOR UPDATE`,
            [userId]
        );

        const balance = rows[0];
        if (!balance) {
            const error = new Error('Không tìm thấy số dư AI Credits.');
            error.statusCode = 500;
            throw error;
        }

        const remaining = Number(balance.remaining_credits || 0);
        if (remaining < creditAmount) {
            throw createAiCreditError(
                403,
                'Bạn không đủ AI Credits để sinh số câu hỏi này. Vui lòng nâng cấp gói.',
                {
                    planCode: balance.plan_code,
                    planName: balance.plan_name,
                    remainingCredits: remaining,
                    bonusCredits: Number(balance.bonus_credits || 0),
                    usedCredits: Number(balance.used_credits || 0),
                    aiCreditsPerMonth: Number(balance.ai_credits_per_month || 0),
                    maxAiQuestionsPerRequest: Number(balance.max_ai_questions_per_request || 0),
                },
                'insufficient_credits'
            );
        }

        const balanceAfter = remaining - creditAmount;
        const usedAfter = Number(balance.used_credits || 0) + creditAmount;
        const monthlyRemaining = Number(balance.monthly_remaining_credits || 0);
        const monthlyUsed = Math.min(monthlyRemaining, creditAmount);
        const monthlyAfter = monthlyRemaining - monthlyUsed;
        const bonusUsed = creditAmount - monthlyUsed;
        const bonusAfter = Math.max(Number(balance.bonus_credits || 0) - bonusUsed, 0);

        await connection.query(
            `UPDATE ai_credit_balances
             SET remaining_credits = ?,
                 monthly_remaining_credits = ?,
                 bonus_credits = ?,
                 used_credits = ?,
                 updated_at = CURRENT_TIMESTAMP
             WHERE user_id = ?
               AND remaining_credits >= ?`,
            [balanceAfter, monthlyAfter, bonusAfter, usedAfter, userId, creditAmount]
        );

        await connection.query(
            `INSERT INTO ai_credit_transactions
                 (user_id, type, amount, balance_after, reason, reference_type, reference_id, metadata)
             VALUES (?, 'consume', ?, ?, ?, ?, ?, ?)`,
            [
                userId,
                creditAmount,
                balanceAfter,
                referenceInfo.reason || 'AI question generation',
                referenceInfo.referenceType || null,
                referenceInfo.referenceId || null,
                JSON.stringify(referenceInfo.metadata || {}),
            ]
        );

        await connection.commit();
        return {
            used: creditAmount,
            remaining: balanceAfter,
            bonusCredits: bonusAfter,
            usedCredits: usedAfter,
        };
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

async function activatePaidSubscription({ userId, planId, paymentTransactionId, connection: externalConnection, plan: suppliedPlan }) {
    if (!paymentTransactionId) {
        const error = new Error('Thiếu mã giao dịch thanh toán để kích hoạt subscription.');
        error.statusCode = 400;
        throw error;
    }

    const connection = externalConnection || await db.getConnection();
    const shouldManageTransaction = !externalConnection;

    try {
        if (shouldManageTransaction) await connection.beginTransaction();

        await assertTeacher(userId, connection);
        const plan = suppliedPlan || await getPlanById(planId, connection);
        if (!plan) {
            const error = new Error('Gói dịch vụ không tồn tại hoặc đã ngừng hoạt động.');
            error.statusCode = 404;
            throw error;
        }

        await connection.query(
            `INSERT INTO user_subscriptions (user_id, plan_id, status, started_at, expires_at)
             VALUES (?, ?, 'active', CURRENT_TIMESTAMP, (CURRENT_TIMESTAMP + INTERVAL '1 month'))
             ON CONFLICT (user_id) DO UPDATE SET
                 plan_id = EXCLUDED.plan_id,
                 status = 'active',
                 started_at = CURRENT_TIMESTAMP,
                 expires_at = EXCLUDED.expires_at`,
            [userId, plan.id]
        );

        const [existingGrantRows] = await connection.query(
            `SELECT id
             FROM ai_credit_transactions
             WHERE user_id = ?
               AND type = 'grant'
               AND reference_type = 'payment_transaction'
               AND reference_id = ?
             LIMIT 1
             FOR UPDATE`,
            [userId, paymentTransactionId]
        );

        if (!existingGrantRows.length) {
            const quota = Number(plan.ai_credits_per_month || 0);
            const { start, end } = getCurrentPeriodBounds();

            await connection.query(
                `INSERT INTO ai_credit_balances
                     (user_id, monthly_quota, monthly_remaining_credits, remaining_credits,
                      used_credits, period_start, period_end, last_reset_at)
                 VALUES (?, ?, ?, ?, 0, ?, ?, CURRENT_TIMESTAMP)
                 ON CONFLICT (user_id) DO UPDATE SET
                     monthly_quota = EXCLUDED.monthly_quota,
                     monthly_remaining_credits = EXCLUDED.monthly_remaining_credits,
                     remaining_credits = EXCLUDED.monthly_remaining_credits + ai_credit_balances.bonus_credits,
                     used_credits = 0,
                     period_start = EXCLUDED.period_start,
                     period_end = EXCLUDED.period_end,
                     last_reset_at = CURRENT_TIMESTAMP,
                     updated_at = CURRENT_TIMESTAMP`,
                [userId, quota, quota, quota, start, end]
            );

            const [balanceRows] = await connection.query(
                `SELECT remaining_credits
                 FROM ai_credit_balances
                 WHERE user_id = ?
                 LIMIT 1`,
                [userId]
            );
            const balanceAfter = Number(balanceRows[0]?.remaining_credits || quota);

            await connection.query(
                `INSERT INTO ai_credit_transactions
                     (user_id, type, amount, balance_after, reason, reference_type, reference_id, metadata)
                 VALUES (?, 'grant', ?, ?, ?, 'payment_transaction', ?, ?)`,
                [
                    userId,
                    quota,
                    balanceAfter,
                    `Cấp AI Credits cho gói ${plan.name}`,
                    paymentTransactionId,
                    JSON.stringify({
                        planCode: plan.code,
                        planId: plan.id,
                        source: 'subscription_payment',
                    }),
                ]
            );
        }

        const [rows] = await connection.query(
            `SELECT us.status AS subscription_status,
                    p.*,
                    b.monthly_quota,
                    b.bonus_credits,
                    b.remaining_credits,
                    b.used_credits,
                    b.period_start,
                    b.period_end
             FROM user_subscriptions us
             JOIN subscription_plans p ON p.id = us.plan_id
             JOIN ai_credit_balances b ON b.user_id = us.user_id
             WHERE us.user_id = ?
             LIMIT 1`,
            [userId]
        );

        if (shouldManageTransaction) await connection.commit();
        return mapSubscription(rows[0] || { ...plan, subscription_status: 'active' });
    } catch (error) {
        if (shouldManageTransaction) await connection.rollback();
        throw error;
    } finally {
        if (shouldManageTransaction) connection.release();
    }
}

module.exports = {
    getTeacherSubscription,
    getTeacherEntitlements,
    ensureTeacherHasSubscription,
    checkAiCreditAvailability,
    consumeAiCredits,
    grantBonusCredits,
    grantMonthlyCredits,
    getSubscriptionPlans,
    getPlanByCode,
    getPlanById,
    activatePaidSubscription,
    summarizeSubscription,
};
