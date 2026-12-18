const express = require('express')
const { body, param, query } = require('express-validator')
const {
  createCategory,
  getCategory,
  listCategories,
  setCategoryStatus,
  updateCategory,
} = require('../controllers/categoryController')
const authMiddleware = require('../middleware/authMiddleware')
const optionalAuthMiddleware = require('../middleware/optionalAuthMiddleware')
const roleMiddleware = require('../middleware/roleMiddleware')
const validateRequest = require('../middleware/validateRequest')

const router = express.Router()
const createCategoryFields = [
  body('categoryName').trim().notEmpty().isLength({ max: 100 }),
  body('description').optional().trim().isLength({ max: 1000 }),
  body('categoryImage')
    .optional({ checkFalsy: true })
    .trim()
    .isURL({ protocols: ['http', 'https'], require_protocol: true }),
  body('isActive').optional().isBoolean().toBoolean(),
]
const updateCategoryFields = [
  body('categoryName').optional().trim().notEmpty().isLength({ max: 100 }),
  body('description').optional().trim().isLength({ max: 1000 }),
  body('categoryImage')
    .optional({ checkFalsy: true })
    .trim()
    .isURL({ protocols: ['http', 'https'], require_protocol: true }),
]
const adminOnly = [authMiddleware, roleMiddleware('ADMIN')]

router.get(
  '/',
  optionalAuthMiddleware,
  query('search').optional().trim().isLength({ max: 100 }),
  query('includeInactive').optional().isBoolean(),
  validateRequest,
  (req, res, next) => {
    if (req.query.includeInactive === 'true' && req.user?.role !== 'ADMIN') {
      return res.status(403).json({ success: false, message: 'You are not authorized for this resource' })
    }
    return listCategories(req, res, next)
  },
)
router.get('/:id', optionalAuthMiddleware, getCategory)
router.post('/', ...adminOnly, createCategoryFields, validateRequest, createCategory)
router.put(
  '/:id',
  ...adminOnly,
  param('id').isMongoId(),
  ...updateCategoryFields,
  validateRequest,
  updateCategory,
)
router.patch(
  '/:id/status',
  ...adminOnly,
  [
    param('id').isMongoId(),
    body('isActive').isBoolean().toBoolean(),
  ],
  validateRequest,
  setCategoryStatus,
)

module.exports = router
