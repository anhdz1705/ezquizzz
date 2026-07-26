// Facade tạm thời — đã chuyển sang src/modules/subscriptions/subscriptions.service.js (ARCH-016).
// Consumer còn lại: teacherController (AI credits), communityContributionController, paymentController.
module.exports = require('../src/modules/subscriptions/subscriptions.service');
