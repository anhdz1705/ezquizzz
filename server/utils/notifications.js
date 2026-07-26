// Facade tạm thời — đã chuyển sang src/modules/notifications/notifications.service.js (ARCH-013).
// Consumer còn lại: teacherController, communityContributionController, studentDashboardController,
// adminController — re-point dần theo từng PR tách module; facade xóa ở PR cleanup cuối.
module.exports = require('../src/modules/notifications/notifications.service');
