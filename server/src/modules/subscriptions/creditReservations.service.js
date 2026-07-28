const { randomUUID } = require('node:crypto');
const db = require('../../infrastructure/database/pool');
const subscriptionService = require('./subscriptions.service');

function createCreditError(message) {
    const error = new Error(message);
    error.statusCode = 403;
    error.code = 'AI_CREDIT_LIMIT_EXCEEDED';
    error.limitType = 'insufficient_credits';
    return error;
}

function parseMetadata(value) {
    if (!value) return {};
    if (typeof value === 'object') return value;
    try {
        return JSON.parse(value);
    } catch {
        return {};
    }
}

async function reserveAiCredits(userId, amount, referenceInfo = {}) {
    const creditAmount = Number(amount);
    if (!Number.isInteger(creditAmount) || creditAmount <= 0) {
        const error = new Error('Số AI Credits cần giữ chỗ không hợp lệ.');
        error.statusCode = 400;
        throw error;
    }

    await subscriptionService.ensureTeacherHasSubscription(userId);
    const connection = await db.getConnection();
    const reservationToken = randomUUID();

    try {
        await connection.beginTransaction();
        const [rows] = await connection.query(
            `SELECT remaining_credits, monthly_remaining_credits, bonus_credits
             FROM ai_credit_balances
             WHERE user_id = ?
             LIMIT 1
             FOR UPDATE`,
            [userId]
        );
        const balance = rows[0];
        const remaining = Number(balance?.remaining_credits || 0);
        if (!balance || remaining < creditAmount) {
            throw createCreditError(
                'Bạn không đủ AI Credits để sinh số câu hỏi này. Vui lòng nâng cấp gói.'
            );
        }

        const monthlyAvailable = Number(balance.monthly_remaining_credits || 0);
        const monthlyReserved = Math.min(monthlyAvailable, creditAmount);
        const bonusReserved = creditAmount - monthlyReserved;
        if (bonusReserved > Number(balance.bonus_credits || 0)) {
            throw createCreditError('Số dư AI Credits không nhất quán. Vui lòng thử lại.');
        }

        await connection.query(
            `UPDATE ai_credit_balances
             SET monthly_remaining_credits = monthly_remaining_credits - ?,
                 bonus_credits = bonus_credits - ?,
                 remaining_credits = remaining_credits - ?,
                 updated_at = CURRENT_TIMESTAMP
             WHERE user_id = ?`,
            [monthlyReserved, bonusReserved, creditAmount, userId]
        );
        await connection.query(
            `INSERT INTO ai_credit_reservations
                (reservation_token, user_id, amount, monthly_reserved, bonus_reserved,
                 reference_type, reference_id, metadata, expires_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, DATE_ADD(CURRENT_TIMESTAMP, INTERVAL 10 MINUTE))`,
            [
                reservationToken,
                userId,
                creditAmount,
                monthlyReserved,
                bonusReserved,
                referenceInfo.referenceType || null,
                referenceInfo.referenceId || null,
                JSON.stringify(referenceInfo.metadata || {}),
            ]
        );
        await connection.commit();
        return {
            reservationToken,
            amount: creditAmount,
            remaining: remaining - creditAmount,
        };
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

async function settleAiCreditReservation(userId, reservationToken, amountUsed, referenceInfo = {}) {
    const used = Number(amountUsed);
    if (!Number.isInteger(used) || used < 0) {
        const error = new Error('Số AI Credits sử dụng không hợp lệ.');
        error.statusCode = 400;
        throw error;
    }

    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();
        const [rows] = await connection.query(
            `SELECT r.*, b.remaining_credits, b.monthly_remaining_credits,
                    b.bonus_credits, b.used_credits
             FROM ai_credit_reservations r
             JOIN ai_credit_balances b ON b.user_id = r.user_id
             WHERE r.reservation_token = ? AND r.user_id = ?
             LIMIT 1
             FOR UPDATE`,
            [reservationToken, userId]
        );
        const reservation = rows[0];
        if (!reservation) {
            const error = new Error('Không tìm thấy giao dịch giữ chỗ AI Credits.');
            error.statusCode = 404;
            throw error;
        }
        if (reservation.status !== 'reserved') {
            const priorMetadata = parseMetadata(reservation.metadata);
            await connection.commit();
            return {
                used: reservation.status === 'settled'
                    ? Number(priorMetadata.usedAmount || reservation.amount || 0)
                    : 0,
                remaining: Number(reservation.remaining_credits || 0),
                status: reservation.status,
            };
        }
        if (used > Number(reservation.amount)) {
            const error = new Error('Không thể quyết toán nhiều hơn số AI Credits đã giữ chỗ.');
            error.statusCode = 409;
            throw error;
        }

        const monthlyUsed = Math.min(used, Number(reservation.monthly_reserved || 0));
        const bonusUsed = used - monthlyUsed;
        const monthlyRefund = Number(reservation.monthly_reserved || 0) - monthlyUsed;
        const bonusRefund = Number(reservation.bonus_reserved || 0) - bonusUsed;
        const refundAmount = monthlyRefund + bonusRefund;
        const balanceAfter = Number(reservation.remaining_credits || 0) + refundAmount;
        const metadata = {
            ...parseMetadata(reservation.metadata),
            ...(referenceInfo.metadata || {}),
            reservedAmount: Number(reservation.amount),
            refundedAmount: refundAmount,
            usedAmount: used,
        };

        await connection.query(
            `UPDATE ai_credit_balances
             SET monthly_remaining_credits = monthly_remaining_credits + ?,
                 bonus_credits = bonus_credits + ?,
                 remaining_credits = remaining_credits + ?,
                 used_credits = used_credits + ?,
                 updated_at = CURRENT_TIMESTAMP
             WHERE user_id = ?`,
            [monthlyRefund, bonusRefund, refundAmount, used, userId]
        );
        await connection.query(
            `UPDATE ai_credit_reservations
             SET status = ?,
                 reference_type = COALESCE(?, reference_type),
                 reference_id = COALESCE(?, reference_id),
                 metadata = ?,
                 settled_at = CURRENT_TIMESTAMP
             WHERE id = ?`,
            [
                used > 0 ? 'settled' : 'refunded',
                referenceInfo.referenceType || null,
                referenceInfo.referenceId || null,
                JSON.stringify(metadata),
                reservation.id,
            ]
        );
        if (used > 0) {
            await connection.query(
                `INSERT INTO ai_credit_transactions
                    (user_id, type, amount, balance_after, reason,
                     reference_type, reference_id, metadata)
                 VALUES (?, 'consume', ?, ?, ?, ?, ?, ?)`,
                [
                    userId,
                    used,
                    balanceAfter,
                    referenceInfo.reason || 'AI question generation',
                    referenceInfo.referenceType || reservation.reference_type || null,
                    referenceInfo.referenceId || reservation.reference_id || null,
                    JSON.stringify(metadata),
                ]
            );
        }
        await connection.commit();
        return {
            used,
            remaining: balanceAfter,
            status: used > 0 ? 'settled' : 'refunded',
            refunded: refundAmount,
        };
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

async function refundAiCreditReservation(userId, reservationToken, referenceInfo = {}) {
    return settleAiCreditReservation(userId, reservationToken, 0, referenceInfo);
}

module.exports = {
    reserveAiCredits,
    settleAiCreditReservation,
    refundAiCreditReservation,
};
