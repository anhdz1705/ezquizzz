// Facade tạm thời — mailer thật đã chuyển sang src/infrastructure/email/mailer.js (ARCH-007).
// Consumer còn lại: controllers/authController.js (sẽ trỏ thẳng khi tách modules/auth).
module.exports = require('./src/infrastructure/email/mailer');
