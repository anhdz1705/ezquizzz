const db = require('./pool');

/**
 * Chạy `work(connection)` trong một transaction: begin → work → commit,
 * rollback + rethrow khi lỗi, luôn release connection.
 *
 * Quy tắc áp dụng (ADR-0001): chỉ chuyển các site hand-rolled sang helper này
 * trong commit follow-up của PR tách module, chỉ với path đã có integration
 * test phủ, và chỉ với shape all-or-nothing (không có res.status() trả về
 * giữa transaction — các shape đó cần chuyển sang throw error có statusCode
 * một cách CÓ CHỦ ĐÍCH trước).
 */
async function withTransaction(work, pool = db) {
    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();
        const result = await work(connection);
        await connection.commit();
        return result;
    } catch (error) {
        try {
            await connection.rollback();
        } catch {
            // Ưu tiên ném lỗi gốc; lỗi rollback không được che nó.
        }
        throw error;
    } finally {
        connection.release();
    }
}

module.exports = { withTransaction };
