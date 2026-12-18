const express = require('express')
const { body, param, query } = require('express-validator')
const {
  approveSchedule,
  cancelBooking,
  completeBooking,
  getBooking,
  getBookingHistory,
  getBookingTracking,
  getCustomerBookings,
  getWorkerBookings,
  rejectSchedule,
  startBooking,
} = require('../controllers/bookingController')
const authMiddleware = require('../middleware/authMiddleware')
const roleMiddleware = require('../middleware/roleMiddleware')
const validateRequest = require('../middleware/validateRequest')

const router = express.Router()
const allowedUsers = [authMiddleware, roleMiddleware('CUSTOMER', 'WORKER')]
const customerOnly = [authMiddleware, roleMiddleware('CUSTOMER')]
const workerOnly = [authMiddleware, roleMiddleware('WORKER')]
const statuses = ['PENDING', 'ACCEPTED', 'REJECTED', 'CANCELLED', 'IN_PROGRESS', 'COMPLETED']
const listValidation = [
  query('status').optional().custom((value) => (
    String(value).split(',').every((status) => statuses.includes(status))
  )),
  query('page').optional().isInt({ min: 1, max: 100000 }),
  query('limit').optional().isInt({ min: 1, max: 50 }),
]
const idValidation = param('id').isMongoId()
const messageValidation = body('message').optional().trim().isLength({ max: 1000 })

router.get('/customer', ...customerOnly, listValidation, validateRequest, getCustomerBookings)
router.get('/worker', ...workerOnly, listValidation, validateRequest, getWorkerBookings)
router.get('/:id/tracking', ...allowedUsers, idValidation, validateRequest, getBookingTracking)
router.get('/:id/history', ...allowedUsers, idValidation, validateRequest, getBookingHistory)
router.get('/:id', ...allowedUsers, idValidation, validateRequest, getBooking)
router.patch(
  '/:id/approve-schedule',
  ...customerOnly,
  idValidation,
  validateRequest,
  approveSchedule,
)
router.patch(
  '/:id/reject-schedule',
  ...customerOnly,
  idValidation,
  body('reason').optional().trim().isLength({ max: 500 }),
  validateRequest,
  rejectSchedule,
)
router.patch(
  '/:id/start',
  ...workerOnly,
  idValidation,
  messageValidation,
  validateRequest,
  startBooking,
)
router.patch(
  '/:id/complete',
  ...workerOnly,
  idValidation,
  messageValidation,
  validateRequest,
  completeBooking,
)
router.patch(
  '/:id/cancel',
  ...allowedUsers,
  idValidation,
  body('reason').optional().trim().isLength({ max: 500 }),
  body('decision').optional().isIn(['APPROVE', 'REJECT']),
  validateRequest,
  cancelBooking,
)

module.exports = router
