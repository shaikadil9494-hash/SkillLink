const express = require('express')
const { body, param, query } = require('express-validator')
const {
  approveVerification,
  getAdminActivityLogs,
  getAdminBooking,
  getAdminBookings,
  getAdminDashboard,
  getAdminRequest,
  getAdminRequests,
  getAdminReviews,
  getCustomer,
  getCustomers,
  getVerification,
  getVerificationDocument,
  getVerificationApplications,
  getVerificationHistory,
  getWorker,
  getWorkerProfileImage,
  getWorkers,
  hideReview,
  rejectVerification,
  restoreReview,
  setCustomerStatus,
  setWorkerStatus,
  verifyWorker,
} = require('../controllers/adminController')
const authMiddleware = require('../middleware/authMiddleware')
const roleMiddleware = require('../middleware/roleMiddleware')
const validateRequest = require('../middleware/validateRequest')

const router = express.Router()
const bookingStatuses = ['PENDING', 'ACCEPTED', 'REJECTED', 'CANCELLED', 'IN_PROGRESS', 'COMPLETED']
const requestStatuses = ['PENDING', 'ACCEPTED', 'REJECTED', 'CANCELLED']
const verificationStatuses = ['PENDING', 'APPROVED', 'REJECTED']
const activityActions = [
  'WORKER_APPROVED',
  'WORKER_REJECTED',
  'CUSTOMER_ACTIVATED',
  'CUSTOMER_DEACTIVATED',
  'WORKER_ACTIVATED',
  'WORKER_DEACTIVATED',
  'CATEGORY_CREATED',
  'CATEGORY_UPDATED',
  'CATEGORY_ACTIVATED',
  'CATEGORY_DEACTIVATED',
  'REVIEW_HIDDEN',
  'REVIEW_RESTORED',
]
const dateRange = [
  query('from').optional().isISO8601(),
  query('to')
    .optional()
    .isISO8601()
    .custom((value, { req }) => !req.query.from || new Date(req.query.from) <= new Date(value))
    .withMessage('The from date must be on or before the to date'),
]
const pagination = [
  query('page').optional().isInt({ min: 1, max: 100000 }),
  query('limit').optional().isInt({ min: 1, max: 50 }),
  query('order').optional().isIn(['asc', 'desc']),
]
const searchQuery = query('q').optional().trim().isLength({ max: 100 })
const bookingFilters = [
  ...pagination,
  searchQuery,
  query('status').optional().isIn(bookingStatuses),
  query('categoryId').optional().isMongoId(),
  ...dateRange,
]
const requestFilters = [
  ...pagination,
  searchQuery,
  query('status').optional().isIn(requestStatuses),
  query('categoryId').optional().isMongoId(),
  ...dateRange,
]
const reviewFilters = [
  ...pagination,
  searchQuery,
  query('rating').optional().isInt({ min: 1, max: 5 }),
  query('visibility').optional().isIn(['visible', 'hidden']),
  ...dateRange,
]
const adminOnly = [authMiddleware, roleMiddleware('ADMIN')]

router.use(...adminOnly)

router.get('/dashboard', getAdminDashboard)

router.get(
  '/customers',
  [...pagination, searchQuery, query('status').optional().isIn(['active', 'inactive']), query('sortBy').optional().isIn(['name', 'email', 'createdAt'])],
  validateRequest,
  getCustomers,
)
router.get('/customers/:id', param('id').isMongoId(), validateRequest, getCustomer)
router.patch(
  '/customers/:id/status',
  param('id').isMongoId(),
  body('isActive').isBoolean().toBoolean(),
  validateRequest,
  setCustomerStatus,
)

router.get(
  '/workers',
  [
    ...pagination,
    searchQuery,
    query('verificationStatus').optional().isIn(verificationStatuses),
    query('accountStatus').optional().isIn(['active', 'inactive']),
    query('categoryId').optional().isMongoId(),
    query('city').optional().trim().isLength({ max: 100 }),
    query('sortBy').optional().isIn(['createdAt', 'updatedAt', 'experience']),
  ],
  validateRequest,
  getWorkers,
)
router.get('/workers/:id/profile-image', param('id').isMongoId(), validateRequest, (req, res, next) => {
  req.params.workerId = req.params.id
  return getWorkerProfileImage(req, res, next)
})
router.get('/workers/:id', param('id').isMongoId(), validateRequest, getWorker)
router.patch(
  '/workers/:id/status',
  param('id').isMongoId(),
  body('isActive').isBoolean().toBoolean(),
  validateRequest,
  setWorkerStatus,
)

router.get('/verifications/pending', pagination, validateRequest, getVerificationApplications)
router.get(
  '/verifications/history',
  [
    ...pagination,
    query('workerId').optional().isMongoId(),
    query('verificationStatus').optional().isIn(['APPROVED', 'REJECTED']),
    ...dateRange,
  ],
  validateRequest,
  getVerificationHistory,
)
router.get(
  '/verifications/:workerId/documents/:filename',
  param('workerId').isMongoId(),
  param('filename').matches(/^[\da-f-]+\.(pdf|jpg|jpeg|png)$/i),
  validateRequest,
  getVerificationDocument,
)
router.get(
  '/verifications/:workerId',
  param('workerId').isMongoId(),
  validateRequest,
  getVerification,
)
router.patch(
  '/verifications/:workerId/approve',
  param('workerId').isMongoId(),
  validateRequest,
  approveVerification,
)
router.patch(
  '/verifications/:workerId/reject',
  param('workerId').isMongoId(),
  body('reason').trim().notEmpty().isLength({ max: 500 }),
  validateRequest,
  rejectVerification,
)

router.get('/bookings', bookingFilters, validateRequest, getAdminBookings)
router.get('/bookings/:id', param('id').isMongoId(), validateRequest, getAdminBooking)
router.get('/requests', requestFilters, validateRequest, getAdminRequests)
router.get('/requests/:id', param('id').isMongoId(), validateRequest, getAdminRequest)

router.get('/reviews', reviewFilters, validateRequest, getAdminReviews)
router.patch(
  '/reviews/:id/hide',
  param('id').isMongoId(),
  body('reason').trim().notEmpty().isLength({ max: 500 }),
  validateRequest,
  hideReview,
)
router.patch(
  '/reviews/:id/restore',
  param('id').isMongoId(),
  body('reason').trim().notEmpty().isLength({ max: 500 }),
  validateRequest,
  restoreReview,
)

router.get(
  '/activity-logs',
  [
    ...pagination,
    query('action').optional().isIn(activityActions),
    query('entityType').optional().isIn(['CUSTOMER', 'WORKER', 'WORKER_PROFILE', 'CATEGORY', 'REVIEW']),
    ...dateRange,
  ],
  validateRequest,
  getAdminActivityLogs,
)

router.put(
  '/workers/:id/verify',
  [
    param('id').isMongoId().withMessage('Invalid worker profile ID'),
    body('verificationStatus')
      .isIn(['APPROVED', 'REJECTED'])
      .withMessage('Verification status must be APPROVED or REJECTED'),
    body('reason')
      .if((_value, { req }) => req.body.verificationStatus === 'REJECTED')
      .trim()
      .notEmpty()
      .withMessage('A reason is required when rejecting a worker')
      .isLength({ max: 500 })
      .withMessage('Rejection reason must be at most 500 characters'),
    body('reason').optional().trim().isLength({ max: 500 }),
  ],
  validateRequest,
  verifyWorker,
)

module.exports = router
