const express = require('express')
const { body, param, query } = require('express-validator')
const { getWorkerDashboard } = require('../controllers/dashboardController')
const {
  getPublicWorkerRatingSummary,
  getWorkerRatingSummary,
} = require('../controllers/reviewController')
const {
  getWorkerAvailability,
  getWorkerProfile,
  getWorkerProfileImage,
  getWorkerVerificationStatus,
  updateWorkerAvailability,
  updateWorkerProfile,
  updateWorkerServiceLocation,
  updateWorkerServices,
  uploadWorkerProfileImage,
  uploadWorkerVerificationDocuments,
} = require('../controllers/profileController')
const {
  getPublicWorkerProfileImage,
  getWorkerDetails,
  listWorkersByCategory,
  searchWorkers,
} = require('../controllers/workerSearchController')
const authMiddleware = require('../middleware/authMiddleware')
const roleMiddleware = require('../middleware/roleMiddleware')
const workerApprovalMiddleware = require('../middleware/workerApprovalMiddleware')
const validateRequest = require('../middleware/validateRequest')
const {
  uploadProfileImage,
  uploadVerificationDocuments,
} = require('../middleware/uploadMiddleware')

const router = express.Router()
const profileValidation = [
  body('name').optional().trim().notEmpty().isLength({ max: 100 }),
  body('phone')
    .optional()
    .trim()
    .matches(/^\+?[0-9\s()-]{10,20}$/)
    .custom((value) => {
      const digits = value.replace(/\D/g, '').length
      return digits >= 10 && digits <= 15
    }),
  body('address').optional().trim().notEmpty().isLength({ max: 300 }),
  body('city').optional().trim().notEmpty().isLength({ max: 100 }),
  body('state').optional().trim().notEmpty().isLength({ max: 100 }),
  body('pincode').optional().trim().matches(/^(?=.*[A-Za-z0-9])[A-Za-z0-9 -]{4,12}$/),
  body('skills')
    .optional()
    .custom((value) => (
      (Array.isArray(value) && value.length <= 30) ||
      (typeof value === 'string' && value.length <= 1800)
    )),
  body('serviceCategories')
    .optional()
    .custom((value) => (
      (Array.isArray(value) && value.length <= 10) ||
      (typeof value === 'string' && value.length <= 1000)
    )),
  body('serviceCategoryIds').optional().isArray({ max: 10 }),
  body('serviceCategoryIds.*').optional().isMongoId(),
  body('experience').optional().isInt({ min: 0, max: 80 }),
  body('description').optional().trim().isLength({ max: 2000 }),
  body('previousExperience').optional().trim().isLength({ max: 3000 }),
  body('serviceLocation').optional().isObject(),
  body('serviceLocation.label').optional().trim().isLength({ max: 200 }),
  body('serviceLocation.city').optional().trim().isLength({ max: 100 }),
  body('serviceLocation.area').optional().trim().isLength({ max: 150 }),
  body('serviceLocation.areas').optional().isArray({ max: 20 }),
  body('serviceLocation.areas.*').optional().trim().isLength({ max: 150 }),
  body('availability').optional().isObject(),
  body('availability.status').optional().isIn(['AVAILABLE', 'UNAVAILABLE']),
  body('availability.weekdays').optional().isArray({ max: 7 }),
  body('availability.weekdays.*').optional().isIn([
    'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday',
  ]),
  body('availability.startTime').optional({ checkFalsy: true }).matches(/^([01]\d|2[0-3]):[0-5]\d$/),
  body('availability.endTime').optional({ checkFalsy: true }).matches(/^([01]\d|2[0-3]):[0-5]\d$/),
]

const customerOnly = [authMiddleware, roleMiddleware('CUSTOMER')]
const workerOnly = [authMiddleware, roleMiddleware('WORKER')]
const searchValidation = [
  query('q').optional().trim().isLength({ max: 100 }),
  query('name').optional().trim().isLength({ max: 100 }),
  query('city').optional().trim().isLength({ max: 100 }),
  query('area').optional().trim().isLength({ max: 150 }),
  query('skill').optional().trim().isLength({ max: 60 }),
  query('minExperience').optional().isInt({ min: 0, max: 80 }),
  query('maxExperience').optional().isInt({ min: 0, max: 80 }),
  query('availability').optional().isIn(['AVAILABLE', 'UNAVAILABLE']),
  query('sort').optional().isIn(['experienceAsc', 'experienceDesc', 'nameAsc']),
  query('page').optional().isInt({ min: 1, max: 100000 }),
  query('limit').optional().isInt({ min: 1, max: 50 }),
]
const servicesValidation = [
  body('serviceCategoryIds').isArray({ min: 1, max: 10 }),
  body('serviceCategoryIds.*').isMongoId(),
  body('skills').optional().custom((value) => (
    (Array.isArray(value) && value.length <= 30) ||
    (typeof value === 'string' && value.length <= 1800)
  )),
  body('description').optional().trim().notEmpty().isLength({ max: 2000 }),
]
const serviceLocationValidation = [
  body('city').trim().notEmpty().isLength({ max: 100 }),
  body('area').optional().trim().isLength({ max: 150 }),
  body('areas').optional().custom((value) => (
    (Array.isArray(value) && value.length <= 20) ||
    (typeof value === 'string' && value.length <= 1000)
  )),
  body('areas.*').optional().trim().isLength({ max: 150 }),
]
const availabilityValidation = [
  body('status').isIn(['AVAILABLE', 'UNAVAILABLE']),
  body('weekdays').isArray({ max: 7 }),
  body('weekdays.*').isIn([
    'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday',
  ]),
  body('startTime').optional({ checkFalsy: true }).matches(/^([01]\d|2[0-3]):[0-5]\d$/),
  body('endTime').optional({ checkFalsy: true }).matches(/^([01]\d|2[0-3]):[0-5]\d$/),
  body().custom((_, { req }) => {
    const { startTime, endTime } = req.body
    return Boolean(startTime) === Boolean(endTime) && (!startTime || startTime < endTime)
  }).withMessage('Provide both working hours or leave both blank; end time must be later than start time'),
]

router.get(
  '/search',
  ...customerOnly,
  query('categoryId').optional().isMongoId(),
  searchValidation,
  validateRequest,
  searchWorkers,
)
router.get(
  '/categories/:categoryId',
  ...customerOnly,
  param('categoryId').isMongoId(),
  searchValidation,
  validateRequest,
  listWorkersByCategory,
)
router.get('/ratings/summary', ...workerOnly, getWorkerRatingSummary)
router.get('/profile-image/:filename', ...workerOnly, getWorkerProfileImage)
router.get('/availability', ...workerOnly, workerApprovalMiddleware, getWorkerAvailability)
router.get(
  '/:id/profile-image',
  ...customerOnly,
  param('id').isMongoId(),
  validateRequest,
  getPublicWorkerProfileImage,
)
router.get('/dashboard', ...workerOnly, getWorkerDashboard)
router.get(
  '/:id/ratings',
  ...customerOnly,
  param('id').isMongoId(),
  validateRequest,
  getPublicWorkerRatingSummary,
)
router.get('/verification-status', ...workerOnly, getWorkerVerificationStatus)
router.get('/profile', ...workerOnly, getWorkerProfile)
router.get('/services', ...workerOnly, workerApprovalMiddleware, (_req, res) => {
  res.json({ success: true, message: 'Manage your services through the worker services page.' })
})
router.get(
  '/:id',
  ...customerOnly,
  param('id').isMongoId(),
  validateRequest,
  getWorkerDetails,
)

router.use(...workerOnly)
router.put('/profile', profileValidation, validateRequest, updateWorkerProfile)
router.post('/profile-image', uploadProfileImage.single('profileImage'), uploadWorkerProfileImage)
router.post(
  '/verification-documents',
  uploadVerificationDocuments.array('documents', 5),
  uploadWorkerVerificationDocuments,
)
router.put('/services', workerApprovalMiddleware, servicesValidation, validateRequest, updateWorkerServices)
router.put(
  '/service-location',
  workerApprovalMiddleware,
  serviceLocationValidation,
  validateRequest,
  updateWorkerServiceLocation,
)
router.put(
  '/availability',
  workerApprovalMiddleware,
  availabilityValidation,
  validateRequest,
  updateWorkerAvailability,
)

module.exports = router
