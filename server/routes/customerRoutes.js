const express = require('express')
const { body } = require('express-validator')
const { getCustomerDashboard } = require('../controllers/dashboardController')
const {
  getCustomerProfile,
  updateCustomerProfile,
} = require('../controllers/profileController')
const authMiddleware = require('../middleware/authMiddleware')
const roleMiddleware = require('../middleware/roleMiddleware')
const validateRequest = require('../middleware/validateRequest')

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
]

router.use(authMiddleware, roleMiddleware('CUSTOMER'))
router.get('/dashboard', getCustomerDashboard)
router.get('/profile', getCustomerProfile)
router.put('/profile', profileValidation, validateRequest, updateCustomerProfile)

module.exports = router
