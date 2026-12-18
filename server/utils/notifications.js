const Notification = require('../models/Notification')

async function createNotificationOnce(notification) {
  if (!notification.dedupeKey) {
    return Notification.create(notification)
  }

  try {
    return await Notification.findOneAndUpdate(
      { dedupeKey: notification.dedupeKey },
      { $setOnInsert: notification },
      { returnDocument: 'after', upsert: true, setDefaultsOnInsert: true },
    )
  } catch (error) {
    if (error.code !== 11000) throw error
    const existing = await Notification.findOne({ dedupeKey: notification.dedupeKey })
    if (!existing) throw error
    return existing
  }
}

module.exports = { createNotificationOnce }
