const db = require('../../infrastructure/database/pool');
const zalopayPaymentService = require('../../infrastructure/payments/zalopayClient');
const {
    safeJson,
    getPaymentRow,
    isSuccessfulCallbackData,
    applySuccessfulPayment,
} = require('./checkout.service');

// Webhook ZaloPay — move nguyên văn từ paymentController (ARCH-021).
// HỢP ĐỒNG với ZaloPay: body response {return_code, return_message} giữ từng byte;
// return_code 0 = ZaloPay retry, 1 = ghi nhận, 2/-1 = từ chối.

exports.handleZaloPayCallback = async (req, res) => {
    let verified;
    try {
        verified = zalopayPaymentService.verifyZaloPayCallback(req.body || {});
    } catch (error) {
        return res.json({
            return_code: -1,
            return_message: error.message || 'mac not equal',
        });
    }

    const data = verified.data || {};
    const orderId = data.app_trans_id;
    if (!orderId) {
        return res.json({
            return_code: 0,
            return_message: 'Thiếu mã giao dịch.',
        });
    }

    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        const paymentRow = await getPaymentRow(orderId, null, connection, true);
        if (!paymentRow) {
            await connection.rollback();
            return res.json({
                return_code: 0,
                return_message: 'Không tìm thấy giao dịch.',
            });
        }

        if (paymentRow.status === 'success') {
            await connection.query(
                `UPDATE payment_transactions
                 SET raw_callback = ?,
                     updated_at = CURRENT_TIMESTAMP
                 WHERE id = ?`,
                [safeJson(req.body || {}), paymentRow.id]
            );
            await connection.commit();
            return res.json({
                return_code: 1,
                return_message: 'success',
            });
        }

        if (!isSuccessfulCallbackData(data)) {
            await connection.query(
                `UPDATE payment_transactions
                 SET status = 'failed',
                     raw_callback = ?,
                     updated_at = CURRENT_TIMESTAMP
                 WHERE id = ?`,
                [safeJson(req.body || {}), paymentRow.id]
            );
            await connection.commit();
            return res.json({
                return_code: 1,
                return_message: 'success',
            });
        }

        await applySuccessfulPayment(connection, paymentRow, data, 'raw_callback', req.body || {});
        await connection.commit();

        return res.json({
            return_code: 1,
            return_message: 'success',
        });
    } catch (error) {
        if (error.paymentStatusCommitted) {
            await connection.commit();
        } else {
            await connection.rollback();
        }
        console.error('ZaloPay callback processing error:', error.message);
        const shouldRetry = !error.statusCode || error.statusCode >= 500;
        return res.json({
            return_code: shouldRetry ? 0 : 2,
            return_message: error.message || 'callback processing error',
        });
    } finally {
        connection.release();
    }
};
