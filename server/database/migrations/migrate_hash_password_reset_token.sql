-- SEC-001: băm token đặt lại mật khẩu.
--
-- Trước bản vá, users.reset_token lưu token BẢN RÕ và resetPassword tra cứu
-- bằng WHERE reset_token = ?. Bất kỳ ai đọc được database (bản sao lưu rò rỉ,
-- quyền đọc nội bộ) đều chiếm được mọi tài khoản đang có yêu cầu đặt lại.
-- Token xác minh email trong cùng file controller thì đã được băm SHA-256 từ
-- trước — chỉ riêng luồng reset password bị bỏ sót.
--
-- Migration chỉ THÊM cột hash. Cột reset_token bản rõ được giữ lại một nhịp và
-- sẽ xóa ở migration sau, để việc triển khai không làm hỏng các yêu cầu đặt lại
-- đang chờ xử lý. Idempotent, chạy được nhiều lần trên MySQL 8 qua mysql2.

SET @schema_name = DATABASE();

SET @sql = IF(
    EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = @schema_name AND table_name = 'users' AND column_name = 'reset_token_hash'),
    'DO 0',
    'ALTER TABLE users ADD COLUMN reset_token_hash VARCHAR(64) NULL AFTER reset_token'
);
PREPARE reset_token_stmt FROM @sql; EXECUTE reset_token_stmt; DEALLOCATE PREPARE reset_token_stmt;

-- UNIQUE vừa chống trùng token vừa tạo chỉ mục cho đường tra cứu lúc đặt lại
-- mật khẩu. Cột NULL không bị ràng buộc UNIQUE trong MySQL nên nhiều tài khoản
-- không có yêu cầu đặt lại vẫn cùng tồn tại.
SET @sql = IF(
    EXISTS (SELECT 1 FROM information_schema.statistics WHERE table_schema = @schema_name AND table_name = 'users' AND index_name = 'uq_users_reset_token_hash'),
    'DO 0',
    'ALTER TABLE users ADD UNIQUE KEY uq_users_reset_token_hash (reset_token_hash)'
);
PREPARE reset_token_stmt FROM @sql; EXECUTE reset_token_stmt; DEALLOCATE PREPARE reset_token_stmt;

-- Token bản rõ đang chờ xử lý không thể chuyển đổi thành hash (không suy ngược
-- được), và để nguyên thì vẫn là dữ liệu nhạy cảm. Vô hiệu hóa chúng: người
-- dùng chỉ cần yêu cầu lại liên kết đặt lại mật khẩu.
UPDATE users
SET reset_token = NULL,
    reset_token_expiry = NULL
WHERE reset_token IS NOT NULL;
