const crypto = require('crypto')
const jwt = require('jsonwebtoken')
const User = require('../models/User')
const WorkerProfile = require('../models/WorkerProfile')
const { notifyAdmins } = require('../utils/adminNotifications')
const { resolveActiveCategories } = require('../utils/serviceCategories')

async function notifyRegistrationAdmins(user, type) {
  try {
    await notifyAdmins({
      title: type === 'CUSTOMER_REGISTERED' ? 'New customer registration' : 'New worker registration',
      message: `${user.name} registered as a ${user.role.toLowerCase()}.`,
      type,
      relatedUserId: user._id,
      dedupeKey: `admin-registration:${user.role.toLowerCase()}:${user._id}`,
    })
  } catch (error) {
    console.error('Unable to notify administrators about a new registration', error)
  }
}

function issueToken(user, res) {
  const token = jwt.sign(
    { sub: user._id.toString(), authVersion: user.authVersion || 0 },
    process.env.JWT_SECRET,
    {
      expiresIn: process.env.JWT_EXPIRES_IN || '7d',
    },
  )
  const { exp } = jwt.decode(token)
  res.cookie('skilllink_token', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    expires: new Date(exp * 1000),
  })
}

function safeUser(user) {
  return user.toSafeJSON()
}

function authResponse(user) {
  return { id: user._id.toString(), name: user.name, email: user.email, role: user.role }
}

async function registerCustomer(req, res, next) {
  try {
    const { name, email, phone, password, address, city, state, pincode } = req.body
    const phoneDigits = phone.replace(/\D/g, '')
    const phonePattern = new RegExp(`^\\D*${phoneDigits.split('').join('\\D*')}\\D*$`)
    if (await User.exists({ phone: phonePattern, email: { $ne: email } })) {
      return res.status(409).json({
        success: false,
        message: 'A customer with this mobile number already exists',
      })
    }

    const user = await User.create({
      name,
      email,
      phone,
      password,
      address,
      city,
      state,
      pincode,
      role: 'CUSTOMER',
    })
    await notifyRegistrationAdmins(user, 'CUSTOMER_REGISTERED')
    res.status(201).json({
      success: true,
      message: 'Customer registration successful. You can now log in.',
      user: safeUser(user),
    })
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ success: false, message: 'An account with this email already exists' })
    }
    next(error)
  }
}

async function registerWorker(req, res, next) {
  let user
  try {
    const { name, email, phone, password, address, city, state, pincode } = req.body
    const { skills: submittedSkills, experience, description } = req.body
    const submittedCategories = req.body.serviceCategoryIds || req.body.serviceCategory
    const categories = await resolveActiveCategories(submittedCategories)
    const skills = (Array.isArray(submittedSkills) ? submittedSkills : String(submittedSkills).split(','))
      .map((skill) => String(skill).trim())
      .filter(Boolean)

    user = await User.create({
      name,
      email,
      phone,
      password,
      address,
      city,
      state,
      pincode,
      role: 'WORKER',
    })
    const profile = await WorkerProfile.create({
      userId: user._id,
      skills,
      serviceCategories: categories.map((category) => category.categoryName),
      serviceCategoryIds: categories.map((category) => category._id),
      experience: Number(experience),
      description,
      verificationStatus: 'PENDING',
    })
    await notifyRegistrationAdmins(user, 'WORKER_REGISTERED')

    res.status(201).json({
      success: true,
      message: 'Your worker registration has been submitted successfully. Please wait for admin verification.',
      user: safeUser(user),
      verificationStatus: profile.verificationStatus,
    })
  } catch (error) {
    if (user) {
      await User.findByIdAndDelete(user._id)
    }
    if (error.code === 11000 && error.keyPattern && error.keyPattern.email) {
      return res.status(409).json({ success: false, message: 'An account with this email already exists' })
    }
    next(error)
  }
}

async function login(req, res, next) {
  try {
    const email = String(req.body.email || '').trim().toLowerCase()
    const password = req.body.password
    const user = await User.findOne({ email }).select('+password +authVersion')
    if (!user || !user.isActive || !(await user.comparePassword(password || ''))) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' })
    }

    issueToken(user, res)
    const responseUser = authResponse(user)
    let verificationStatus
    if (user.role === 'WORKER') {
      const profile = await WorkerProfile.findOne({ userId: user._id }).select('verificationStatus')
      verificationStatus = profile ? profile.verificationStatus : 'PENDING'
    }
    res.json({
      success: true,
      user: responseUser,
      ...(verificationStatus ? { verificationStatus } : {}),
    })
  } catch (error) {
    next(error)
  }
}

function logout(_req, res) {
  res.clearCookie('skilllink_token', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
  })
  res.json({ success: true, message: 'You have been logged out' })
}

function me(req, res) {
  res.json({ success: true, user: authResponse(req.user) })
}

async function forgotPassword(req, res, next) {
  try {
    const email = String(req.body.email || '').trim().toLowerCase()
    const user = await User.findOne({ email })
    if (
      user &&
      process.env.RESET_FLOW_ENABLED === 'true' &&
      process.env.NODE_ENV !== 'production'
    ) {
      const resetToken = crypto.randomBytes(32).toString('hex')
      user.passwordResetToken = crypto.createHash('sha256').update(resetToken).digest('hex')
      user.passwordResetExpires = new Date(Date.now() + 15 * 60 * 1000)
      await user.save()

      const origin = process.env.APP_ORIGIN || 'http://localhost:5173'
      console.info(`Development password reset link for ${user.email}: ${origin}/reset-password?token=${resetToken}`)
    }
    res.json({
      success: true,
      message: 'If an account exists for that email, password reset instructions will be provided.',
    })
  } catch (error) {
    next(error)
  }
}

async function resetPassword(req, res, next) {
  try {
    const hashedToken = crypto.createHash('sha256').update(req.body.token).digest('hex')
    const user = await User.findOne({
      passwordResetToken: hashedToken,
      passwordResetExpires: { $gt: new Date() },
    }).select('+passwordResetToken +passwordResetExpires +password +authVersion')
    if (!user) {
      return res.status(400).json({ success: false, message: 'Reset link is invalid or has expired' })
    }

    user.password = req.body.password
    user.authVersion = (user.authVersion || 0) + 1
    user.passwordResetToken = undefined
    user.passwordResetExpires = undefined
    await user.save()
    res.json({ success: true, message: 'Password reset successful. Please log in.' })
  } catch (error) {
    next(error)
  }
}

module.exports = {
  forgotPassword,
  login,
  logout,
  me,
  registerCustomer,
  registerWorker,
  resetPassword,
}
