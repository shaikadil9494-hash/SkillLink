const mongoose = require('mongoose')
const Booking = require('../models/Booking')
const Notification = require('../models/Notification')
const Review = require('../models/Review')
const User = require('../models/User')
const WorkerProfile = require('../models/WorkerProfile')
const { createNotificationOnce } = require('../utils/notifications')
const { getRatingSummaries, getRatingSummary } = require('../utils/reviewUtils')

const reviewEditWindowMs = 14 * 24 * 60 * 60 * 1000

function pagination(req) {
  const page = Number(req.query.page || 1)
  const limit = Number(req.query.limit || 10)
  return { page, limit }
}

function canEditReview(review, customerId) {
  const ownerId = review.customerId?._id || review.customerId
  return String(ownerId) === String(customerId) &&
    Date.now() - review.createdAt.getTime() <= reviewEditWindowMs
}

function populatedReview(query) {
  return query
    .populate({ path: 'customerId', select: 'name' })
    .populate({ path: 'workerId', select: 'name' })
    .populate({ path: 'categoryId', select: 'categoryName' })
    .populate({ path: 'bookingId', select: 'serviceTitle status createdAt' })
}

async function submitReview(req, res, next) {
  try {
    const booking = await Booking.findOne({
      _id: req.body.bookingId,
      customerId: req.user._id,
    }).select('customerId workerId categoryId status')
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Completed booking not found for this customer' })
    }
    if (!booking.workerId || booking.workerId.equals(booking.customerId)) {
      return res.status(400).json({ success: false, message: 'You cannot review your own account' })
    }
    if (booking.status !== 'COMPLETED') {
      return res.status(409).json({ success: false, message: 'Only completed bookings can be reviewed' })
    }

    let review
    try {
      review = await Review.create({
        customerId: req.user._id,
        workerId: booking.workerId,
        bookingId: booking._id,
        categoryId: booking.categoryId,
        overallRating: req.body.overallRating,
        serviceQuality: req.body.serviceQuality,
        professionalism: req.body.professionalism,
        communication: req.body.communication,
        punctuality: req.body.punctuality,
        reviewText: req.body.reviewText,
      })
    } catch (error) {
      if (error.code !== 11000) throw error
      return res.status(409).json({ success: false, message: 'This booking already has a review' })
    }

    await Promise.all([
      createNotificationOnce({
        recipientId: booking.workerId,
        title: 'New customer review',
        message: `${req.user.name} reviewed a completed service.`,
        type: 'REVIEW_SUBMITTED',
        relatedBookingId: booking._id,
        relatedReviewId: review._id,
        dedupeKey: `review-submitted:${review._id}`,
      }),
      Notification.updateOne(
        {
          recipientId: req.user._id,
          relatedBookingId: booking._id,
          type: 'REVIEW_REMINDER',
        },
        { $set: { isRead: true } },
      ),
    ])

    const result = await populatedReview(Review.findById(review._id))
    res.status(201).json({ success: true, review: result })
  } catch (error) {
    next(error)
  }
}

async function getMyReviews(req, res, next) {
  try {
    const { page, limit } = pagination(req)
    const filter = { customerId: req.user._id }
    const [reviews, total] = await Promise.all([
      populatedReview(
        Review.find(filter)
          .sort({ updatedAt: -1, _id: -1 })
          .skip((page - 1) * limit)
          .limit(limit),
      ),
      Review.countDocuments(filter),
    ])
    const summaries = await getRatingSummaries(reviews.map((review) => review.workerId?._id).filter(Boolean))
    res.json({
      success: true,
      reviews: reviews.map((review) => ({
        ...review.toObject(),
        workerCurrentRating: summaries.get(review.workerId._id.toString()) || null,
        canEdit: canEditReview(review, req.user._id),
      })),
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    })
  } catch (error) {
    next(error)
  }
}

async function getWorkerReviews(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.workerId)) {
      return res.status(400).json({ success: false, message: 'Invalid worker ID' })
    }
    if (req.user.role === 'WORKER' && req.params.workerId !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'You can only view your own worker reviews' })
    }
    const worker = await User.findOne({
      _id: req.params.workerId,
      role: 'WORKER',
      isActive: true,
    }).select('_id')
    if (!worker) {
      return res.status(404).json({ success: false, message: 'Worker not found' })
    }
    if (req.user.role === 'CUSTOMER') {
      const profile = await WorkerProfile.findOne({
        userId: worker._id,
        verificationStatus: 'APPROVED',
      }).select('_id')
      if (!profile) {
        return res.status(404).json({ success: false, message: 'Worker not found' })
      }
    }

    const { page, limit } = pagination(req)
    const filter = { workerId: worker._id, isVisible: true }
    const [reviews, total, ratingSummary] = await Promise.all([
      populatedReview(
        Review.find(filter)
          .sort({ createdAt: -1, _id: -1 })
          .skip((page - 1) * limit)
          .limit(limit),
      ),
      Review.countDocuments(filter),
      getRatingSummary(worker._id),
    ])
    res.json({
      success: true,
      ratingSummary,
      reviews,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    })
  } catch (error) {
    next(error)
  }
}

async function getReviewForBooking(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.bookingId)) {
      return res.status(400).json({ success: false, message: 'Invalid booking ID' })
    }
    const ownerField = req.user.role === 'CUSTOMER' ? 'customerId' : 'workerId'
    const booking = await Booking.findOne({
      _id: req.params.bookingId,
      [ownerField]: req.user._id,
    })
      .select('customerId workerId categoryId serviceTitle status createdAt')
      .populate({ path: 'workerId', select: 'name' })
      .populate({ path: 'categoryId', select: 'categoryName' })
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' })
    }
    const review = await populatedReview(
      Review.findOne({
        bookingId: booking._id,
        ...(req.user.role === 'CUSTOMER' ? { customerId: req.user._id } : { isVisible: true }),
      }),
    )
    res.json({
      success: true,
      booking: {
        id: booking._id,
        serviceTitle: booking.serviceTitle,
        status: booking.status,
        worker: booking.workerId,
        category: booking.categoryId,
        createdAt: booking.createdAt,
      },
      review: review
        ? { ...review.toObject(), canEdit: canEditReview(review, req.user._id) }
        : null,
    })
  } catch (error) {
    next(error)
  }
}

async function getReviewById(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid review ID' })
    }
    const review = await populatedReview(Review.findById(req.params.id))
    if (!review) {
      return res.status(404).json({ success: false, message: 'Review not found' })
    }
    const isOwner = review.customerId._id.equals(req.user._id)
    const isWorker = review.workerId._id.equals(req.user._id)
    if (!review.isVisible && !isOwner && !isWorker) {
      return res.status(404).json({ success: false, message: 'Review not found' })
    }
    res.json({
      success: true,
      review: {
        ...review.toObject(),
        canEdit: isOwner && canEditReview(review, req.user._id),
      },
    })
  } catch (error) {
    next(error)
  }
}

async function updateReview(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid review ID' })
    }
    const review = await Review.findOne({
      _id: req.params.id,
      customerId: req.user._id,
    })
    if (!review) {
      return res.status(404).json({ success: false, message: 'Review not found' })
    }
    if (Date.now() - review.createdAt.getTime() > reviewEditWindowMs) {
      return res.status(409).json({ success: false, message: 'Reviews can only be edited within 14 days of submission' })
    }

    const booking = await Booking.findOne({
      _id: review.bookingId,
      customerId: req.user._id,
      workerId: review.workerId,
      status: 'COMPLETED',
    }).select('_id')
    if (!booking) {
      return res.status(409).json({ success: false, message: 'The completed booking associated with this review could not be verified' })
    }

    for (const field of [
      'overallRating',
      'serviceQuality',
      'professionalism',
      'communication',
      'punctuality',
      'reviewText',
    ]) {
      if (req.body[field] !== undefined) review[field] = req.body[field]
    }
    await review.save()
    const result = await populatedReview(Review.findById(review._id))
    res.json({
      success: true,
      review: {
        ...result.toObject(),
        canEdit: canEditReview(result, req.user._id),
      },
    })
  } catch (error) {
    next(error)
  }
}

async function getWorkerRatingSummary(req, res, next) {
  try {
    const summary = await getRatingSummary(req.user._id)
    const latestReviews = await populatedReview(
      Review.find({ workerId: req.user._id, isVisible: true })
        .sort({ createdAt: -1, _id: -1 })
        .limit(5),
    )
    res.json({ success: true, ratingSummary: summary, latestReviews })
  } catch (error) {
    next(error)
  }
}

async function getPublicWorkerRatingSummary(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid worker ID' })
    }
    const worker = await User.findOne({
      _id: req.params.id,
      role: 'WORKER',
      isActive: true,
    }).select('_id')
    const profile = worker && await WorkerProfile.findOne({
      userId: worker._id,
      verificationStatus: 'APPROVED',
    }).select('_id')
    if (!worker || !profile) {
      return res.status(404).json({ success: false, message: 'Worker not found' })
    }
    const [ratingSummary, latestReviews] = await Promise.all([
      getRatingSummary(worker._id),
      populatedReview(
        Review.find({ workerId: worker._id, isVisible: true })
          .sort({ createdAt: -1, _id: -1 })
          .limit(5),
      ),
    ])
    res.json({ success: true, ratingSummary, latestReviews })
  } catch (error) {
    next(error)
  }
}

module.exports = {
  getMyReviews,
  getPublicWorkerRatingSummary,
  getReviewById,
  getReviewForBooking,
  getWorkerRatingSummary,
  getWorkerReviews,
  submitReview,
  updateReview,
}
