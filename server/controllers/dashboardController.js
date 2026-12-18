const Booking = require('../models/Booking')
const Notification = require('../models/Notification')
const Review = require('../models/Review')
const User = require('../models/User')
const WorkerProfile = require('../models/WorkerProfile')
const { getRatingSummary } = require('../utils/reviewUtils')

function ownerFilter(fields, userId) {
  const ids = [userId, userId.toString()]
  return { $or: fields.flatMap((field) => ids.map((id) => ({ [field]: id }))) }
}

function getActivityTitle(item, fallback) {
  return item.title || item.serviceTitle || item.category || fallback
}

async function getRecentActivity(collectionName, filter, kind) {
  const collection = User.db.collection(collectionName)
  const entries = await collection
    .find(filter, {
      projection: {
        title: 1,
        serviceTitle: 1,
        category: 1,
        status: 1,
        createdAt: 1,
        updatedAt: 1,
      },
    })
    .sort({ updatedAt: -1, createdAt: -1 })
    .limit(5)
    .toArray()

  return entries.map((item) => ({
    id: item._id.toString(),
    kind,
    title: getActivityTitle(item, kind === 'booking' ? 'Booking activity' : 'Service request'),
    status: item.status || 'PENDING',
    date: item.updatedAt || item.createdAt || null,
  }))
}

async function getCustomerDashboard(req, res, next) {
  try {
    const userId = req.user._id
    const requestFilter = ownerFilter(['customerId', 'customer', 'userId'], userId)
    const requests = User.db.collection('servicerequests')
    const [
      totalRequests,
      pendingRequests,
      totalBookings,
      acceptedBookings,
      completedServices,
      cancelledBookings,
      reviewsSubmitted,
      reviewedBookingIds,
      recentRequests,
      recentActivityBookings,
      recentBookings,
      recentNotifications,
    ] = await Promise.all([
      requests.countDocuments(requestFilter),
      requests.countDocuments({ $and: [requestFilter, { status: 'PENDING' }] }),
      Booking.countDocuments({ customerId: userId }),
      Booking.countDocuments({ customerId: userId, status: { $in: ['ACCEPTED', 'IN_PROGRESS'] } }),
      Booking.countDocuments({ customerId: userId, status: 'COMPLETED' }),
      Booking.countDocuments({ customerId: userId, status: 'CANCELLED' }),
      Review.countDocuments({ customerId: userId }),
      Review.distinct('bookingId', { customerId: userId }),
      getRecentActivity('servicerequests', requestFilter, 'request'),
      getRecentActivity('bookings', { customerId: userId }, 'booking'),
      Booking.find({ customerId: userId })
        .select('workerId categoryId serviceTitle status confirmedSchedule preferredSchedule createdAt updatedAt')
        .sort({ updatedAt: -1 })
        .limit(5)
        .populate({ path: 'workerId', select: 'name' })
        .populate({ path: 'categoryId', select: 'categoryName' })
        .lean(),
      Notification.find({ recipientId: userId })
        .select('title message type isRead createdAt relatedBookingId relatedReviewId')
        .sort({ createdAt: -1 })
        .limit(5)
        .populate({ path: 'relatedBookingId', select: 'serviceTitle status' })
        .populate({ path: 'relatedReviewId', select: 'overallRating' })
        .lean(),
    ])
    const awaitingReviewBookings = await Booking.find({
      customerId: userId,
      status: 'COMPLETED',
    _id: { $nin: reviewedBookingIds },
    })
    .select('workerId categoryId serviceTitle confirmedSchedule createdAt updatedAt')
      .sort({ updatedAt: -1 })
      .limit(5)
      .populate({ path: 'workerId', select: 'name' })
      .populate({ path: 'categoryId', select: 'categoryName' })
      .lean()
    const recentBookingReviews = recentBookings.length
      ? await Review.find({ bookingId: { $in: recentBookings.map((booking) => booking._id) } })
        .select('bookingId _id overallRating updatedAt')
        .lean()
      : []
    const reviewByBooking = new Map(
      recentBookingReviews.map((review) => [review.bookingId.toString(), review]),
    )
    const recentBookingsWithReview = recentBookings.map((booking) => ({
      ...booking,
      review: reviewByBooking.get(booking._id.toString()) || null,
    }))
    const recentActivity = [...recentRequests, ...recentActivityBookings]
      .sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0))
      .slice(0, 5)

    res.json({
      success: true,
      profile: req.user.toSafeJSON(),
      stats: {
        totalRequests,
        pendingRequests,
        acceptedBookings,
        completedBookings: completedServices,
        totalBookings,
        completedServices,
        cancelledBookings,
        reviewsSubmitted,
        bookingsAwaitingReview: Math.max(0, completedServices - reviewsSubmitted),
      },
      recentActivity,
      recentBookings: recentBookingsWithReview,
      recentNotifications,
      pendingReviewReminders: awaitingReviewBookings,
    })
  } catch (error) {
    next(error)
  }
}

function getProfileCompletion(user, profile) {
  const checks = [
    user.name,
    user.email,
    user.phone,
    user.address,
    user.city,
    user.state,
    user.pincode,
    profile.serviceCategories.length > 0,
    profile.skills.length > 0,
    Number.isFinite(profile.experience),
    profile.description,
    profile.serviceLocation && profile.serviceLocation.label,
    profile.availability && profile.availability.weekdays.length > 0,
    profile.availability && profile.availability.startTime && profile.availability.endTime,
  ]
  const complete = checks.filter((value) => value === true || (typeof value === 'string' && value.trim())).length
  return Math.round((complete / checks.length) * 100)
}

async function getWorkerDashboard(req, res, next) {
  try {
    const userId = req.user._id
    const profile = await WorkerProfile.findOne({ userId })
    if (!profile) {
      return res.status(404).json({ success: false, message: 'Worker profile not found' })
    }

    const requestFilter = ownerFilter(['workerId', 'worker', 'userId'], userId)
    const requests = User.db.collection('servicerequests')
    const today = new Date().toISOString().slice(0, 10)
    const [
      totalRequests,
      pendingRequests,
      acceptedBookings,
      completedJobs,
      cancelledBookings,
      recentRequests,
      recentBookingActivity,
      ratingSummary,
      latestReviews,
      recentNotifications,
      bookingStatusSummary,
      upcomingBookings,
      recentCompletedJobs,
    ] = await Promise.all([
      requests.countDocuments(requestFilter),
      requests.countDocuments({ $and: [requestFilter, { status: 'PENDING' }] }),
      Booking.countDocuments({ workerId: userId, status: { $in: ['ACCEPTED', 'IN_PROGRESS'] } }),
      Booking.countDocuments({ workerId: userId, status: 'COMPLETED' }),
      Booking.countDocuments({ workerId: userId, status: 'CANCELLED' }),
      getRecentActivity('servicerequests', requestFilter, 'request'),
      getRecentActivity('bookings', { workerId: userId }, 'booking'),
      getRatingSummary(userId),
      Review.find({ workerId: userId, isVisible: true })
        .select('customerId categoryId bookingId overallRating serviceQuality professionalism communication punctuality reviewText createdAt')
        .sort({ createdAt: -1 })
        .limit(5)
        .populate({ path: 'customerId', select: 'name' })
        .populate({ path: 'categoryId', select: 'categoryName' })
        .populate({ path: 'bookingId', select: 'serviceTitle' })
        .lean(),
      Notification.find({ recipientId: userId })
        .select('title message type isRead createdAt relatedBookingId relatedReviewId')
        .sort({ createdAt: -1 })
        .limit(5)
        .populate({ path: 'relatedBookingId', select: 'serviceTitle status' })
        .populate({ path: 'relatedReviewId', select: 'overallRating' })
        .lean(),
      Booking.aggregate([
        { $match: { workerId: userId } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      Booking.find({
        workerId: userId,
        status: 'ACCEPTED',
        'confirmedSchedule.date': { $gte: today },
      })
        .select('customerId categoryId serviceTitle confirmedSchedule status')
        .sort({ 'confirmedSchedule.date': 1, 'confirmedSchedule.startTime': 1 })
        .limit(5)
        .populate({ path: 'customerId', select: 'name' })
        .populate({ path: 'categoryId', select: 'categoryName' })
        .lean(),
      Booking.find({ workerId: userId, status: 'COMPLETED' })
        .select('categoryId serviceTitle confirmedSchedule updatedAt')
        .sort({ updatedAt: -1 })
        .limit(5)
        .populate({ path: 'categoryId', select: 'categoryName' })
        .lean(),
    ])
    const statusCounts = Object.fromEntries(
      bookingStatusSummary.map(({ _id, count }) => [_id, count]),
    )

    res.json({
      success: true,
      profile: {
        user: req.user.toSafeJSON(),
        workerProfile: profile,
      },
      stats: {
        totalRequests,
        pendingRequests,
        acceptedBookings,
        completedJobs,
        totalCompletedJobs: completedJobs,
        cancelledBookings,
        averageRating: ratingSummary.averageOverallRating,
        totalReviews: ratingSummary.totalReviews,
      },
      ratingSummary,
      latestReviews,
      bookingStatusSummary: statusCounts,
      upcomingBookings,
      recentCompletedJobs,
      recentNotifications,
      profileCompletion: getProfileCompletion(req.user, profile),
      recentActivity: [...recentRequests, ...recentBookingActivity]
        .sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0))
        .slice(0, 5),
    })
  } catch (error) {
    next(error)
  }
}

module.exports = {
  getCustomerDashboard,
  getWorkerDashboard,
}
