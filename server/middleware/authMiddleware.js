const jwt = require('jsonwebtoken')
const User = require('../models/User')

function getToken(req) {
  const cookieToken = req.cookies && req.cookies.skilllink_token
  const authorization = req.get('authorization')
  const bearerToken =
    authorization && authorization.startsWith('Bearer ')
      ? authorization.slice(7)
      : null
  return cookieToken || bearerToken
}

async function authMiddleware(req, res, next) {
  const token = getToken(req)
  if (!token) {
    return res.status(401).json({ success: false, message: 'Authentication required' })
  }

  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    return next(new Error('JWT_SECRET must be at least 32 characters long'))
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET)
    const user = await User.findById(payload.sub).select('+authVersion')
    if (!user || !user.isActive) {
      return res.status(401).json({ success: false, message: 'Invalid authentication' })
    }
    if ((payload.authVersion || 0) !== (user.authVersion || 0)) {
      return res.status(401).json({ success: false, message: 'Invalid authentication' })
    }

    req.user = user
    next()
  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      return res.status(401).json({ success: false, message: 'Invalid or expired token' })
    }
    next(error)
  }
}

module.exports = authMiddleware
