const { logger } = require('../../shared/logger');

// SEC-001: trước bản vá middleware này trả `stack: err.stack` ra client bất cứ
// khi nào NODE_ENV !== 'production' — mà NODE_ENV chưa từng xuất hiện trong .env
// lẫn .env.example, nên nhánh 'production' KHÔNG BAO GIỜ chạy. Client nhận được
// đường dẫn file tuyệt đối, cấu trúc thư mục và nguyên văn lỗi MySQL.
//
// Nguyên tắc mới: an toàn mặc định. Stack chỉ đi vào log máy chủ; client nhận
// một requestId để đối chiếu khi báo lỗi.

// Lỗi MySQL nguyên bản lộ tên bảng, tên cột và ràng buộc. Ánh xạ sang thông báo
// tiếng Việt an toàn; mọi mã không có ở đây rơi về thông báo chung.
const DATABASE_ERROR_MESSAGES = {
    ER_DUP_ENTRY: 'Dữ liệu đã tồn tại trong hệ thống.',
    '23505': 'Dữ liệu đã tồn tại trong hệ thống.',
    ER_NO_REFERENCED_ROW: 'Dữ liệu tham chiếu không tồn tại.',
    ER_NO_REFERENCED_ROW_2: 'Dữ liệu tham chiếu không tồn tại.',
    ER_ROW_IS_REFERENCED: 'Không thể xóa vì dữ liệu đang được sử dụng ở nơi khác.',
    ER_ROW_IS_REFERENCED_2: 'Không thể xóa vì dữ liệu đang được sử dụng ở nơi khác.',
    '23503': 'Dữ liệu tham chiếu không tồn tại hoặc đang được sử dụng ở nơi khác.',
    ER_DATA_TOO_LONG: 'Dữ liệu nhập vào vượt quá độ dài cho phép.',
    '22001': 'Dữ liệu nhập vào vượt quá độ dài cho phép.',
    ER_BAD_NULL_ERROR: 'Thiếu thông tin bắt buộc.',
    '23502': 'Thiếu thông tin bắt buộc.',
    ER_LOCK_WAIT_TIMEOUT: 'Hệ thống đang bận xử lý yêu cầu khác. Vui lòng thử lại.',
    ER_LOCK_DEADLOCK: 'Hệ thống đang bận xử lý yêu cầu khác. Vui lòng thử lại.',
    '40P01': 'Hệ thống đang bận xử lý yêu cầu khác. Vui lòng thử lại.',
    '55P03': 'Hệ thống đang bận xử lý yêu cầu khác. Vui lòng thử lại.',
    ECONNREFUSED: 'Không kết nối được cơ sở dữ liệu. Vui lòng thử lại sau.',
    PROTOCOL_CONNECTION_LOST: 'Kết nối cơ sở dữ liệu bị gián đoạn. Vui lòng thử lại.',
};

const DATABASE_ERROR_STATUS_CODES = {
    ER_DUP_ENTRY: 409,
    '23505': 409,
    ER_NO_REFERENCED_ROW: 400,
    ER_NO_REFERENCED_ROW_2: 400,
    ER_ROW_IS_REFERENCED: 409,
    ER_ROW_IS_REFERENCED_2: 409,
    '23503': 409,
    ER_DATA_TOO_LONG: 400,
    '22001': 400,
    ER_BAD_NULL_ERROR: 400,
    '23502': 400,
};

const GENERIC_MESSAGE = 'Lỗi server, vui lòng thử lại sau.';

function resolveClientMessage(err, statusCode) {
    if (DATABASE_ERROR_MESSAGES[err?.code]) {
        return DATABASE_ERROR_MESSAGES[err.code];
    }
    // Lỗi 4xx do chính ứng dụng ném ra mang thông điệp đã viết cho người dùng.
    // Lỗi 5xx thì message là chi tiết nội bộ — không được lọt ra ngoài.
    if (statusCode < 500 && err?.message) {
        return err.message;
    }
    return GENERIC_MESSAGE;
}

const errorHandler = (err, req, res, next) => { // eslint-disable-line no-unused-vars
    const statusCode = err?.statusCode || DATABASE_ERROR_STATUS_CODES[err?.code] || 500;
    const requestId = req?.requestId;

    logger.error('http_request_failed', {
        requestId,
        method: req?.method,
        route: req?.originalUrl,
        userId: req?.user?.id || null,
        statusCode,
        code: err?.code || null,
        message: err?.message || null,
        stack: err?.stack || null,
    });

    res.status(statusCode).json({
        message: resolveClientMessage(err, statusCode),
        // Giữ mã lỗi ứng dụng vì frontend phân nhánh theo nó
        // (ví dụ EMAIL_VERIFICATION_REQUIRED, ATTEMPT_EXPIRED).
        ...(err?.code && statusCode < 500 ? { code: err.code } : {}),
        requestId,
    });
};

module.exports = errorHandler;
