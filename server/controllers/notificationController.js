const mongoose = require('mongoose')
const Notification = require('../models/Notification')

async function getNotifications(req, res, next) {
  try {
    const page = Number(req.query.page || 1)
    const limit = Number(req.query.limit || 20)
    const filter = { recipientId: req.user._id }
    if (req.query.unreadOnly === 'true') filter.isRead = false
    const [notifications, total, unreadCount] = await Promise.all([
      Notification.find(filter)
        .select('-recipientId')
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate({ path: 'relatedRequestId', select: 'serviceTitle status' })
        .populate({ path: 'relatedBookingId', select: 'serviceTitle status' })
        .populate({ path: 'relatedReviewId', select: 'workerId overallRating' })
        .populate({ path: 'relatedUserId', select: 'name role' })
        .populate({ path: 'relatedCategoryId', select: 'categoryName' }),
      Notification.countDocuments(filter),
      Notification.countDocuments({ recipientId: req.user._id, isRead: false }),
    ])
    res.json({
      success: true,
      notifications,
      unreadCount,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    })
  } catch (error) {
    next(error)
  }
}

async function markNotificationRead(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid notification ID' })
    }
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, recipientId: req.user._id },
      { $set: { isRead: true } },
      { returnDocument: 'after' },
    ).select('-recipientId')
    if (!notification) {
      return res.status(404).json({ success: false, message: 'Notification not found' })
    }
    res.json({ success: true, notification })
  } catch (error) {
    next(error)
  }
}

async function markAllNotificationsRead(req, res, next) {
  try {
    const result = await Notification.updateMany(
      { recipientId: req.user._id, isRead: false },
      { $set: { isRead: true } },
    )
    res.json({ success: true, modifiedCount: result.modifiedCount })
  } catch (error) {
    next(error)
  }
}

module.exports = {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
}
