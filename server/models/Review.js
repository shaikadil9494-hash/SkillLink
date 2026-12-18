const mongoose = require('mongoose')

function isRating(value) {
  return Number.isInteger(value) && value >= 1 && value <= 5
}

const moderationActionSchema = new mongoose.Schema(
  {
    action: { type: String, enum: ['HIDDEN', 'RESTORED'], required: true },
    adminId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    reason: { type: String, trim: true, maxlength: 500, required: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true },
)

const reviewSchema = new mongoose.Schema(
  {
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    workerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    bookingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      required: true,
      unique: true,
      index: true,
    },
    categoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true },
    overallRating: { type: Number, required: true, validate: [isRating, 'Rating must be an integer from 1 to 5'] },
    serviceQuality: { type: Number, required: true, validate: [isRating, 'Rating must be an integer from 1 to 5'] },
    professionalism: { type: Number, required: true, validate: [isRating, 'Rating must be an integer from 1 to 5'] },
    communication: { type: Number, required: true, validate: [isRating, 'Rating must be an integer from 1 to 5'] },
    punctuality: { type: Number, required: true, validate: [isRating, 'Rating must be an integer from 1 to 5'] },
    reviewText: { type: String, required: true, trim: true, minlength: 10, maxlength: 2000 },
    reviewImages: [{ type: String, maxlength: 500 }],
    isVisible: { type: Boolean, default: true, index: true },
    moderationHistory: { type: [moderationActionSchema], default: [] },
  },
  { timestamps: true },
)

reviewSchema.index({ workerId: 1, isVisible: 1, createdAt: -1 })
reviewSchema.index({ customerId: 1, createdAt: -1 })

module.exports = mongoose.models.Review || mongoose.model('Review', reviewSchema)
