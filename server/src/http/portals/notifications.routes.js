const express = require('express');
const notificationController = require('../../modules/notifications/notifications.controller');
const { protect } = require('../middleware/authMiddleware');
const { validate } = require('../middleware/validate');
const { schemas } = require('../validation/writeSchemas');

const router = express.Router();

router.use(protect);

router.get('/', notificationController.getNotifications);
router.get('/unread-count', notificationController.getUnreadCount);
router.get('/stream', notificationController.streamNotifications);
router.patch('/read-all', validate(schemas.empty), notificationController.markAllAsRead);
router.patch('/:id/read', validate(schemas.empty), notificationController.markAsRead);

module.exports = router;
