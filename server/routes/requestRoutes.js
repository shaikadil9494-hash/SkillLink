const express = require('express')
const { body, param, query } = require('express-validator')
const {
  cancelCustomerRequest,
  createServiceRequest,
  getCustomerRequest,
  getMyRequests,
} = require('../controllers/requestController')
const authMiddleware = require('../middleware/authMiddleware')
const roleMiddleware = require('../middleware/roleMiddleware')
const validateRequest = require('../middleware/validateRequest')

const router = express.Router()
const customerOnly = [authMiddleware, roleMiddleware('CUSTOMER')]
const requestStatuses = ['PENDING', 'ACCEPTED', 'REJECTED', 'CANCELLED']
const paginationValidation = [
  query('status').optional().custom((value) => (
    String(value).split(',').every((status) => requestStatuses.includes(status))
  )),
  query('page').optional().isInt({ min: 1, max: 100000 }),
  query('limit').optional().isInt({ min: 1, max: 50 }),
]
const createValidation = [
  body('workerId').isMongoId(),
  body('categoryId').isMongoId(),
  body('serviceTitle').trim().notEmpty().isLength({ max: 120 }),
  body('description').trim().notEmpty().isLength({ max: 3000 }),
  body('preferredDate').matches(/^\d{4}-\d{2}-\d{2}$/),
  body('preferredTime').matches(/^([01]\d|2[0-3]):[0-5]\d$/),
  body('preferredEndTime').matches(/^([01]\d|2[0-3]):[0-5]\d$/),
  body('serviceAddress').trim().notEmpty().isLength({ max: 300 }),
  body('city').trim().notEmpty().isLength({ max: 100 }),
  body('area').trim().notEmpty().isLength({ max: 150 }),
  body('pincode').trim().matches(/^(?=.*[A-Za-z0-9])[A-Za-z0-9 -]{4,12}$/),
  body('additionalInstructions').optional().trim().isLength({ max: 2000 }),
  body('idempotencyKey').isUUID('4'),
]

router.post('/', ...customerOnly, createValidation, validateRequest, createServiceRequest)
router.get('/my-requests', ...customerOnly, paginationValidation, validateRequest, getMyRequests)
router.get(
  '/:id',
  ...customerOnly,
  param('id').isMongoId(),
  validateRequest,
  getCustomerRequest,
)
router.patch(
  '/:id/cancel',
  ...customerOnly,
  param('id').isMongoId(),
  body('reason').optional().trim().isLength({ max: 500 }),
  validateRequest,
  cancelCustomerRequest,
)

module.exports = router
