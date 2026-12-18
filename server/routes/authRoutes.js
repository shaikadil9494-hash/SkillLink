const express = require('express')
const { rateLimit } = require('express-rate-limit')
const {
  forgotPassword,
  login,
  logout,
  me,
  registerCustomer,
  registerWorker,
  resetPassword,
} = require('../controllers/authController')
const authMiddleware = require('../middleware/authMiddleware')
const validateRequest = require('../middleware/validateRequest')
const { body } = require('express-validator')
const { passwordRule, registrationFields, workerFields } = require('../utils/validators')

const router = express.Router()
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { success: false, message: 'Too many login attempts. Try again in 15 minutes.' },
})
const resetLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
})

const passwordConfirmation = body('confirmPassword')
  .custom((value, { req }) => value === req.body.password)
  .withMessage('Passwords do not match')

router.post(
  '/register',
  [...registrationFields, passwordConfirmation],
  validateRequest,
  registerCustomer,
)
router.post(
  '/register-worker',
  [...registrationFields, passwordConfirmation, ...workerFields],
  validateRequest,
  registerWorker,
)
router.post(
  '/login',
  loginLimiter,
  [
    body('email').trim().isEmail().withMessage('Enter a valid email address').normalizeEmail(),
    body('password').isString().notEmpty().withMessage('Password is required'),
  ],
  validateRequest,
  login,
)
router.post(
  '/logout',
  logout,
)
router.get('/me', authMiddleware, me)
router.post(
  '/forgot-password',
  resetLimiter,
  [body('email').trim().isEmail().withMessage('Enter a valid email address').normalizeEmail()],
  validateRequest,
  forgotPassword,
)
router.post(
  '/reset-password',
  resetLimiter,
  [
    body('token').isHexadecimal().isLength({ min: 64, max: 64 }).withMessage('A valid reset token is required'),
    passwordRule,
    passwordConfirmation,
  ],
  validateRequest,
  resetPassword,
)

module.exports = router
