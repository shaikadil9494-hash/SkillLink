const express = require('express')
const { param, query } = require('express-validator')
const {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} = require('../controllers/notificationController')
const authMiddleware = require('../middleware/authMiddleware')
const roleMiddleware = require('../middleware/roleMiddleware')
const validateRequest = require('../middleware/validateRequest')

const router = express.Router()
router.use(authMiddleware, roleMiddleware('CUSTOMER', 'WORKER', 'ADMIN'))
router.get(
  '/',
  query('page').optional().isInt({ min: 1, max: 100000 }),
  query('limit').optional().isInt({ min: 1, max: 50 }),
  query('unreadOnly').optional().isBoolean(),
  validateRequest,
  getNotifications,
)
router.patch('/read-all', markAllNotificationsRead)
router.patch('/:id/read', param('id').isMongoId(), validateRequest, markNotificationRead)

module.exports = router
