// Facade tạm thời — đã chuyển sang src/modules/community/reviews.service.js (ARCH-017).
// Consumer còn lại: studentDashboardController (chuyển ở PR attempts); xóa ở cleanup.
module.exports = require('../src/modules/community/reviews.service');
