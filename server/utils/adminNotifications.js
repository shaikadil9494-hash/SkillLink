const Notification = require('../models/Notification')
const User = require('../models/User')
const { createNotificationOnce } = require('./notifications')

async function notifyAdmins({ title, message, type, relatedUserId = null, relatedCategoryId = null, dedupeKey }) {
  const admins = await User.find({ role: 'ADMIN', isActive: true }).select('_id').lean()
  await Promise.all(admins.map((admin) => createNotificationOnce({
    recipientId: admin._id,
    title,
    message,
    type,
    relatedUserId,
    relatedCategoryId,
    dedupeKey: `${dedupeKey}:${admin._id}`,
  })))
}

async function notifyUser({ recipientId, title, message, type, relatedUserId = null, dedupeKey }) {
  return createNotificationOnce({
    recipientId,
    title,
    message,
    type,
    relatedUserId,
    dedupeKey,
  })
}

module.exports = { notifyAdmins, notifyUser }
