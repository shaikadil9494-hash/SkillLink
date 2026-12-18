const express = require('express')
const { body, param, query } = require('express-validator')
const {
  getMyReviews,
  getReviewById,
  getReviewForBooking,
  getWorkerReviews,
  submitReview,
  updateReview,
} = require('../controllers/reviewController')
const authMiddleware = require('../middleware/authMiddleware')
const roleMiddleware = require('../middleware/roleMiddleware')
const validateRequest = require('../middleware/validateRequest')

const router = express.Router()
const customerOnly = [authMiddleware, roleMiddleware('CUSTOMER')]
const reviewReaders = [authMiddleware, roleMiddleware('CUSTOMER', 'WORKER')]
const listValidation = [
  query('page').optional().isInt({ min: 1, max: 100000 }),
  query('limit').optional().isInt({ min: 1, max: 50 }),
]
const ratingFields = [
  'overallRating',
  'serviceQuality',
  'professionalism',
  'communication',
  'punctuality',
]
const createValidation = [
  body('bookingId').isMongoId(),
  ...ratingFields.map((field) => body(field).isInt({ min: 1, max: 5 })),
  body('reviewText').trim().isLength({ min: 10, max: 2000 }),
]
const updateValidation = [
  ...ratingFields.map((field) => body(field).optional().isInt({ min: 1, max: 5 })),
  body('reviewText').optional().trim().isLength({ min: 10, max: 2000 }),
  body().custom((_, { req }) => ratingFields.some((field) => req.body[field] !== undefined) ||
    req.body.reviewText !== undefined).withMessage('Provide at least one review field to update'),
]

router.post('/', ...customerOnly, createValidation, validateRequest, submitReview)
router.get('/my-reviews', ...customerOnly, listValidation, validateRequest, getMyReviews)
router.get(
  '/worker/:workerId',
  ...reviewReaders,
  param('workerId').isMongoId(),
  listValidation,
  validateRequest,
  getWorkerReviews,
)
router.get(
  '/booking/:bookingId',
  ...reviewReaders,
  param('bookingId').isMongoId(),
  validateRequest,
  getReviewForBooking,
)
router.get('/:id', ...reviewReaders, param('id').isMongoId(), validateRequest, getReviewById)
router.put(
  '/:id',
  ...customerOnly,
  param('id').isMongoId(),
  updateValidation,
  validateRequest,
  updateReview,
)

module.exports = router
