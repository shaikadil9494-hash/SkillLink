const cookieParser = require('cookie-parser')
const cors = require('cors')
const express = require('express')
const adminRoutes = require('./routes/adminRoutes')
const authRoutes = require('./routes/authRoutes')
const bookingRoutes = require('./routes/bookingRoutes')
const categoryRoutes = require('./routes/categoryRoutes')
const customerRoutes = require('./routes/customerRoutes')
const notificationRoutes = require('./routes/notificationRoutes')
const requestRoutes = require('./routes/requestRoutes')
const reviewRoutes = require('./routes/reviewRoutes')
const workerRequestRoutes = require('./routes/workerRequestRoutes')
const workerRoutes = require('./routes/workerRoutes')

const app = express()
app.disable('x-powered-by')
const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) return callback(null, true)
      const error = new Error('Origin is not allowed by CORS')
      error.status = 403
      return callback(error)
    },
    credentials: true,
  }),
)
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader('Referrer-Policy', 'no-referrer')
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
  next()
})
app.use(express.json({ limit: '1mb' }))
app.use(express.urlencoded({ extended: true, limit: '1mb' }))
app.use(cookieParser())

app.get('/api/health', (_req, res) => {
  res.json({ success: true, message: 'SkillLink API is running' })
})
app.use('/api/auth', authRoutes)
app.use('/api/categories', categoryRoutes)
app.use('/api/requests', requestRoutes)
app.use('/api/reviews', reviewRoutes)
app.use('/api/worker/requests', workerRequestRoutes)
app.use('/api/bookings', bookingRoutes)
app.use('/api/notifications', notificationRoutes)
app.use('/api/customer', customerRoutes)
app.use('/api/customers', customerRoutes)
app.use('/api/worker', workerRoutes)
app.use('/api/workers', workerRoutes)
app.use('/api/admin', adminRoutes)

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  })
})

app.use((error, _req, res, _next) => {
  const status =
    error.name === 'ValidationError' || error.name === 'MulterError'
      ? 400
      : error.status || 500
  if (status >= 500) {
    if (process.env.NODE_ENV === 'production') {
      console.error('API request failed', { name: error.name, code: error.code, status })
    } else {
      console.error(error)
    }
  }
  res.status(status).json({
    success: false,
    message: status === 500 ? 'Internal server error' : error.message,
  })
})

module.exports = app
