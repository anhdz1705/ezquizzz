// Facade tạm thời — pool thật đã chuyển sang src/infrastructure/database/pool.js (ARCH-007).
// Giữ nguyên shape module.exports = pool (kèm checkDatabaseConnection/closeDatabasePool)
// cho ~20 consumer legacy; sẽ bị xóa ở PR cleanup cuối.
module.exports = require('./src/infrastructure/database/pool');
