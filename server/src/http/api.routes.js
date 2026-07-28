/**
 * Danh sách mount CÓ THỨ TỰ của toàn bộ API router.
 *
 * THỨ TỰ LÀ HỢP ĐỒNG: serverBootstrap.test.js snapshot từng layer của Express
 * (thứ tự mount, regex prefix, số route mỗi router) và đối chiếu 93 route với
 * test/contracts/apiRouteManifest.js. Thêm/bớt/đảo thứ tự mục nào ở đây đều
 * phải cập nhật contract test một cách CÓ CHỦ ĐÍCH trong cùng PR.
 */
const authRoutes = require('./portals/auth.routes');
const contactRoutes = require('./portals/contact.routes');
const notificationRoutes = require('./portals/notifications.routes');
const adminRoutes = require('./portals/admin.routes');
const joinRoutes = require('./portals/join.routes');
const studentDashboardRoutes = require('./portals/studentDashboard.routes');
const teacherRoutes = require('./portals/teacher.routes');
const paymentRoutes = require('./portals/payments.routes');

const API_ROUTE_MOUNTS = Object.freeze([
    Object.freeze({ prefix: '/api/auth', router: authRoutes }),
    Object.freeze({ prefix: '/api/contact', router: contactRoutes }),
    Object.freeze({ prefix: '/api/notifications', router: notificationRoutes }),
    Object.freeze({ prefix: '/api/admin', router: adminRoutes }),
    Object.freeze({ prefix: '/api/join', router: joinRoutes }),
    Object.freeze({ prefix: '/api/student-dashboard', router: studentDashboardRoutes }),
    Object.freeze({ prefix: '/api/teacher', router: teacherRoutes }),
    Object.freeze({ prefix: '/api/payments', router: paymentRoutes }),
]);

module.exports = {
    API_ROUTE_MOUNTS,
};
