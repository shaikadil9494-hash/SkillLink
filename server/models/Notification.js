const mongoose = require('mongoose')

const notificationSchema = new mongoose.Schema(
  {
    recipientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    message: { type: String, required: true, trim: true, maxlength: 500 },
    type: {
      type: String,
      enum: [
        'REQUEST_SUBMITTED',
        'REQUEST_ACCEPTED',
        'REQUEST_REJECTED',
        'SCHEDULE_PROPOSED',
        'SCHEDULE_APPROVED',
        'SCHEDULE_REJECTED',
        'CANCELLATION_REQUESTED',
        'CANCELLATION_UPDATED',
        'BOOKING_STATUS_CHANGED',
        'REVIEW_REMINDER',
        'REVIEW_SUBMITTED',
        'CUSTOMER_REGISTERED',
        'WORKER_REGISTERED',
        'WORKER_VERIFICATION_SUBMITTED',
        'WORKER_VERIFICATION_APPROVED',
        'WORKER_VERIFICATION_REJECTED',
      ],
      required: true,
    },
    relatedUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    relatedCategoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', default: null },
    relatedRequestId: { type: mongoose.Schema.Types.ObjectId, ref: 'ServiceRequest', default: null },
    relatedBookingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', default: null },
    relatedReviewId: { type: mongoose.Schema.Types.ObjectId, ref: 'Review', default: null },
    dedupeKey: { type: String, trim: true, maxlength: 180 },
    isRead: { type: Boolean, default: false, index: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
)

notificationSchema.index({ recipientId: 1, createdAt: -1 })
notificationSchema.index({ dedupeKey: 1 }, { unique: true, sparse: true })

module.exports =
  mongoose.models.Notification || mongoose.model('Notification', notificationSchema)
