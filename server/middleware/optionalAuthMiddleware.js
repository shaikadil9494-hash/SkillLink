const authMiddleware = require('./authMiddleware')

function optionalAuthMiddleware(req, res, next) {
  const hasCookie = Boolean(req.cookies && req.cookies.skilllink_token)
  const authorization = req.get('authorization') || ''
  if (!hasCookie && !authorization.startsWith('Bearer ')) return next()
  return authMiddleware(req, res, next)
}

module.exports = optionalAuthMiddleware
