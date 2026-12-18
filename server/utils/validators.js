const { body } = require('express-validator')

const passwordRule = body('password')
  .isString()
  .withMessage('Password is required')
  .isLength({ min: 8, max: 128 })
  .withMessage('Password must be 8–128 characters')
  .matches(/[a-z]/)
  .withMessage('Password must include a lowercase letter')
  .matches(/[A-Z]/)
  .withMessage('Password must include an uppercase letter')
  .matches(/[0-9]/)
  .withMessage('Password must include a number')
  .matches(/[^A-Za-z0-9]/)
  .withMessage('Password must include a symbol')

const registrationFields = [
  body('name').trim().notEmpty().withMessage('Full name is required').isLength({ max: 100 }),
  body('email').trim().isEmail().withMessage('Enter a valid email address').normalizeEmail(),
  body('phone')
    .trim()
    .matches(/^\+?[0-9\s()-]{10,20}$/)
    .withMessage('Enter a valid mobile number'),
  body('phone').custom((value) => {
    const digits = String(value).replace(/\D/g, '').length
    return digits >= 10 && digits <= 15
  }).withMessage('Mobile number must contain 10 to 15 digits'),
  passwordRule,
  body('address').trim().notEmpty().withMessage('Address is required').isLength({ max: 300 }),
  body('city').trim().notEmpty().withMessage('City is required').isLength({ max: 100 }),
  body('state').trim().notEmpty().withMessage('State is required').isLength({ max: 100 }),
  body('pincode')
    .trim()
    .matches(/^(?=.*[A-Za-z0-9])[A-Za-z0-9 -]{4,12}$/)
    .withMessage('Enter a valid pincode'),
]

const workerFields = [
  body('serviceCategoryIds')
    .custom((value, { req }) => {
      if (value === undefined) {
        return typeof req.body.serviceCategory === 'string' && req.body.serviceCategory.trim().length > 0
      }
      return Array.isArray(value) && value.length > 0 && value.length <= 10
    })
    .withMessage('Select between 1 and 10 service categories'),
  body('serviceCategoryIds.*')
    .optional()
    .isMongoId()
    .withMessage('Each service category must be a valid category ID'),
  body('serviceCategory').optional().trim().notEmpty().isLength({ max: 100 }),
  body('skills')
    .custom((value) => {
      const skills = Array.isArray(value) ? value : String(value || '').split(',')
      return skills.map((skill) => String(skill).trim()).filter(Boolean).length > 0
    })
    .withMessage('Add at least one skill'),
  body('experience').isInt({ min: 0, max: 80 }).withMessage('Experience must be between 0 and 80 years'),
  body('description')
    .trim()
    .notEmpty()
    .withMessage('Service description is required')
    .isLength({ max: 2000 }),
]

module.exports = { passwordRule, registrationFields, workerFields }
