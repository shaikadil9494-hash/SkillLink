const express = require('express')
const { body, param, query } = require('express-validator')
const {
  acceptServiceRequest,
  getWorkerRequest,
  getWorkerRequests,
  proposeRequestSchedule,
  rejectServiceRequest,
} = require('../controllers/workerRequestController')
const authMiddleware = require('../middleware/authMiddleware')
const roleMiddleware = require('../middleware/roleMiddleware')
const validateRequest = require('../middleware/validateRequest')
const workerApprovalMiddleware = require('../middleware/workerApprovalMiddleware')

const router = express.Router()
const workerOnly = [authMiddleware, roleMiddleware('WORKER'), workerApprovalMiddleware]
const requestStatuses = ['PENDING', 'ACCEPTED', 'REJECTED', 'CANCELLED']
const paginationValidation = [
  query('status').optional().custom((value) => (
    String(value).split(',').every((status) => requestStatuses.includes(status))
  )),
  query('page').optional().isInt({ min: 1, max: 100000 }),
  query('limit').optional().isInt({ min: 1, max: 50 }),
]

router.get('/', ...workerOnly, paginationValidation, validateRequest, getWorkerRequests)
router.get(
  '/:id',
  ...workerOnly,
  param('id').isMongoId(),
  validateRequest,
  getWorkerRequest,
)
router.patch(
  '/:id/accept',
  ...workerOnly,
  param('id').isMongoId(),
  body('message').optional().trim().isLength({ max: 1000 }),
  validateRequest,
  acceptServiceRequest,
)
router.patch(
  '/:id/reject',
  ...workerOnly,
  param('id').isMongoId(),
  body('reason').trim().notEmpty().isLength({ max: 500 }),
  validateRequest,
  rejectServiceRequest,
)
router.patch(
  '/:id/propose-schedule',
  ...workerOnly,
  param('id').isMongoId(),
  body('date').matches(/^\d{4}-\d{2}-\d{2}$/),
  body('startTime').matches(/^([01]\d|2[0-3]):[0-5]\d$/),
  body('endTime').matches(/^([01]\d|2[0-3]):[0-5]\d$/),
  body('message').optional().trim().isLength({ max: 1000 }),
  validateRequest,
  proposeRequestSchedule,
)

module.exports = router
