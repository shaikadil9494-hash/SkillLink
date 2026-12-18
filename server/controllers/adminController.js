const fs = require('fs')
const path = require('path')
const mongoose = require('mongoose')
const AdminActivityLog = require('../models/AdminActivityLog')
const Booking = require('../models/Booking')
const Category = require('../models/Category')
const Review = require('../models/Review')
const ServiceRequest = require('../models/ServiceRequest')
const User = require('../models/User')
const WorkerProfile = require('../models/WorkerProfile')
const { logAdminActivity } = require('../utils/adminActivity')
const { notifyUser } = require('../utils/adminNotifications')
const { emptyRatingSummary, getRatingSummaries, getRatingSummary } = require('../utils/reviewUtils')
const { profileImageDirectory, verificationDirectory } = require('../middleware/uploadMiddleware')

const verificationStatuses = ['PENDING', 'APPROVED', 'REJECTED']

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function pagination(query) {
  const page = Number(query.page || 1)
  const limit = Number(query.limit || 20)
  return { page, limit, skip: (page - 1) * limit }
}

function sortDirection(query) {
  return query.order === 'asc' ? 1 : -1
}

function safeUser(user) {
  if (!user) return null
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    address: user.address,
    city: user.city,
    state: user.state,
    pincode: user.pincode,
    isActive: user.isActive,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  }
}

function pageResult(page, limit, total) {
  return { page, limit, total, pages: Math.ceil(total / limit) }
}

function workerDocumentUrl(workerId, filename) {
  return `/api/admin/verifications/${workerId}/documents/${encodeURIComponent(filename)}`
}

function serializeVerification(profile) {
  const value = profile.toObject()
  value.user = safeUser(value.userId)
  delete value.userId
  value.verificationDocuments = (value.verificationDocuments || []).map((filename) => ({
    filename,
    url: workerDocumentUrl(value.user.id, filename),
  }))
  return value
}

function serializeWorker(profile, ratingSummary) {
  const value = profile.toObject()
  value.user = safeUser(value.userId)
  delete value.userId
  delete value.verificationDocuments
  value.ratingSummary = ratingSummary
  return value
}

function objectIdFromQuery(value) {
  return value && mongoose.isValidObjectId(value) ? new mongoose.Types.ObjectId(value) : null
}

function addDateRange(filter, query) {
  if (!query.from && !query.to) return
  filter.createdAt = {}
  if (query.from) filter.createdAt.$gte = new Date(query.from)
  if (query.to) {
    const end = new Date(query.to)
    if (/^\d{4}-\d{2}-\d{2}$/.test(query.to)) end.setUTCHours(23, 59, 59, 999)
    filter.createdAt.$lte = end
  }
}

async function getAdminDashboard(_req, res, next) {
  try {
    const [
      totalUsers,
      activeUsers,
      totalCustomers,
      totalWorkers,
      inactiveUsers,
      verificationCounts,
      categoryStats,
      requestCounts,
      bookingCounts,
      reviewStats,
      recentRegistrations,
      recentVerifications,
      recentBookings,
      recentReviews,
      recentActivity,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ isActive: true }),
      User.countDocuments({ role: 'CUSTOMER' }),
      User.countDocuments({ role: 'WORKER' }),
      User.countDocuments({ isActive: false }),
      WorkerProfile.aggregate([
        { $group: { _id: '$verificationStatus', count: { $sum: 1 } } },
      ]),
      Category.aggregate([
        { $group: { _id: '$isActive', count: { $sum: 1 } } },
      ]),
      ServiceRequest.aggregate([
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      Booking.aggregate([
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      Review.aggregate([
        { $match: { isVisible: true } },
        { $group: { _id: null, total: { $sum: 1 }, average: { $avg: '$overallRating' } } },
      ]),
      User.find({ role: { $in: ['CUSTOMER', 'WORKER'] } })
        .select('name email role isActive createdAt')
        .sort({ createdAt: -1 })
        .limit(6)
        .lean(),
      WorkerProfile.find()
        .select('userId verificationStatus verificationReason updatedAt createdAt')
        .sort({ updatedAt: -1 })
        .limit(6)
        .populate({ path: 'userId', select: 'name email isActive' })
        .lean(),
      Booking.find()
        .select('serviceTitle status customerId workerId categoryId createdAt confirmedSchedule')
        .sort({ createdAt: -1 })
        .limit(6)
        .populate({ path: 'customerId', select: 'name' })
        .populate({ path: 'workerId', select: 'name' })
        .populate({ path: 'categoryId', select: 'categoryName' })
        .lean(),
      Review.find()
        .select('workerId customerId bookingId overallRating reviewText isVisible createdAt')
        .sort({ createdAt: -1 })
        .limit(6)
        .populate({ path: 'workerId', select: 'name' })
        .populate({ path: 'customerId', select: 'name' })
        .populate({ path: 'bookingId', select: 'serviceTitle' })
        .lean(),
      AdminActivityLog.find()
        .sort({ createdAt: -1, _id: -1 })
        .limit(8)
        .populate({ path: 'adminId', select: 'name' })
        .lean(),
    ])
    const counts = (rows) => Object.fromEntries(rows.map(({ _id, count }) => [_id, count]))
    const verification = counts(verificationCounts)
    const categories = counts(categoryStats)
    const requests = counts(requestCounts)
    const bookings = counts(bookingCounts)
    const ratings = reviewStats[0] || { total: 0, average: 0 }

    res.json({
      success: true,
      stats: {
        totalUsers,
        totalCustomers,
        totalWorkers,
        activeUsers,
        inactiveUsers,
        pendingVerifications: verification.PENDING || 0,
        approvedWorkers: verification.APPROVED || 0,
        rejectedWorkers: verification.REJECTED || 0,
        totalCategories: (categories.true || 0) + (categories.false || 0),
        activeCategories: categories.true || 0,
        inactiveCategories: categories.false || 0,
        totalServiceRequests: Object.values(requests).reduce((sum, count) => sum + count, 0),
        pendingRequests: requests.PENDING || 0,
        acceptedRequests: requests.ACCEPTED || 0,
        rejectedRequests: requests.REJECTED || 0,
        cancelledRequests: requests.CANCELLED || 0,
        totalBookings: Object.values(bookings).reduce((sum, count) => sum + count, 0),
        acceptedBookings: bookings.ACCEPTED || 0,
        rejectedBookings: bookings.REJECTED || 0,
        cancelledBookings: bookings.CANCELLED || 0,
        completedBookings: bookings.COMPLETED || 0,
        inProgressBookings: bookings.IN_PROGRESS || 0,
        totalReviews: ratings.total,
        averagePlatformRating: Math.round((ratings.average || 0) * 10) / 10,
      },
      recentRegistrations,
      recentVerifications,
      recentBookings,
      recentReviews,
      recentActivity,
    })
  } catch (error) {
    next(error)
  }
}

async function getCustomers(req, res, next) {
  try {
    const { page, limit, skip } = pagination(req.query)
    const filter = { role: 'CUSTOMER' }
    if (req.query.status === 'active') filter.isActive = true
    if (req.query.status === 'inactive') filter.isActive = false
    if (req.query.q) {
      const regex = new RegExp(escapeRegex(req.query.q.trim()), 'i')
      filter.$or = [{ name: regex }, { email: regex }, { phone: regex }]
    }
    const sortField = ['name', 'email', 'createdAt'].includes(req.query.sortBy)
      ? req.query.sortBy
      : 'createdAt'
    const [customers, total] = await Promise.all([
      User.find(filter)
        .select('name email phone role address city state pincode isActive createdAt updatedAt')
        .sort({ [sortField]: sortDirection(req.query) })
        .skip(skip)
        .limit(limit),
      User.countDocuments(filter),
    ])
    res.json({
      success: true,
      customers: customers.map(safeUser),
      pagination: pageResult(page, limit, total),
    })
  } catch (error) {
    next(error)
  }
}

async function getCustomer(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid customer ID' })
    }
    const customer = await User.findOne({ _id: req.params.id, role: 'CUSTOMER' })
      .select('name email phone role address city state pincode isActive createdAt updatedAt')
    if (!customer) return res.status(404).json({ success: false, message: 'Customer not found' })

    const bookings = await Booking.find({ customerId: customer._id })
      .select('serviceTitle status categoryId workerId createdAt confirmedSchedule')
      .sort({ createdAt: -1 })
      .limit(20)
      .populate({ path: 'workerId', select: 'name' })
      .populate({ path: 'categoryId', select: 'categoryName' })
      .lean()
    res.json({ success: true, customer: safeUser(customer), bookings })
  } catch (error) {
    next(error)
  }
}

async function setCustomerStatus(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid customer ID' })
    }
    const customer = await User.findOne({ _id: req.params.id, role: 'CUSTOMER' })
      .select('name email phone role address city state pincode isActive createdAt updatedAt')
    if (!customer) return res.status(404).json({ success: false, message: 'Customer not found' })
    const previousValue = { isActive: customer.isActive }
    const nextStatus = req.body.isActive
    if (previousValue.isActive !== nextStatus) {
      customer.isActive = nextStatus
      await customer.save()
      await logAdminActivity({
        adminId: req.user._id,
        action: nextStatus ? 'CUSTOMER_ACTIVATED' : 'CUSTOMER_DEACTIVATED',
        entityType: 'CUSTOMER',
        entityId: customer._id,
        description: `${customer.name} was ${nextStatus ? 'activated' : 'deactivated'}.`,
        previousValue,
        newValue: { isActive: nextStatus },
      })
    }
    res.json({ success: true, customer: safeUser(customer) })
  } catch (error) {
    next(error)
  }
}

async function getWorkers(req, res, next) {
  try {
    const { page, limit, skip } = pagination(req.query)
    const filter = {}
    const userFilter = { role: 'WORKER' }
    let matchingUsers = null
    if (req.query.accountStatus) {
      userFilter.isActive = req.query.accountStatus === 'active'
      matchingUsers = await User.find(userFilter).distinct('_id')
      filter.userId = { $in: matchingUsers }
    }
    if (req.query.verificationStatus) filter.verificationStatus = req.query.verificationStatus
    if (req.query.categoryId) filter.serviceCategoryIds = req.query.categoryId
    if (req.query.city) {
      filter['serviceLocation.city'] = new RegExp(escapeRegex(req.query.city.trim()), 'i')
    }
    if (req.query.q) {
      const regex = new RegExp(escapeRegex(req.query.q.trim()), 'i')
      const searchUserFilter = {
        ...userFilter,
        $or: [{ name: regex }, { email: regex }, { phone: regex }],
      }
      matchingUsers = await User.find(searchUserFilter).distinct('_id')
      const searchFilter = {
        $or: [{ skills: regex }, { userId: { $in: matchingUsers } }],
      }
      filter.$and = [...(filter.$and || []), searchFilter]
    }

    const sortField = ['createdAt', 'updatedAt', 'experience'].includes(req.query.sortBy)
      ? req.query.sortBy
      : 'createdAt'
    const [profiles, total] = await Promise.all([
      WorkerProfile.find(filter)
        .sort({ [sortField]: sortDirection(req.query) })
        .skip(skip)
        .limit(limit)
        .populate({
          path: 'userId',
          select: 'name email phone role isActive createdAt updatedAt',
          match: { role: 'WORKER' },
        })
        .populate({ path: 'serviceCategoryIds', select: 'categoryName isActive' }),
      WorkerProfile.countDocuments(filter),
    ])
    const visibleProfiles = profiles.filter((profile) => profile.userId)
    const ratingSummaries = await getRatingSummaries(visibleProfiles.map((profile) => profile.userId._id))
    res.json({
      success: true,
      workers: visibleProfiles.map((profile) => serializeWorker(
        profile,
        ratingSummaries.get(profile.userId._id.toString()) || emptyRatingSummary(),
      )),
      pagination: pageResult(page, limit, total),
    })
  } catch (error) {
    next(error)
  }
}

async function getWorker(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid worker ID' })
    }
    const profile = await WorkerProfile.findOne({ userId: req.params.id })
      .populate({
        path: 'userId',
        select: 'name email phone role address city state pincode isActive createdAt updatedAt',
        match: { role: 'WORKER' },
      })
      .populate({ path: 'serviceCategoryIds', select: 'categoryName isActive' })
      .populate({ path: 'verificationHistory.adminId', select: 'name email' })
    if (!profile || !profile.userId) {
      return res.status(404).json({ success: false, message: 'Worker not found' })
    }
    const [ratingSummary, latestReviews, bookings] = await Promise.all([
      getRatingSummary(profile.userId._id),
      Review.find({ workerId: profile.userId._id })
        .sort({ createdAt: -1 })
        .limit(10)
        .populate({ path: 'customerId', select: 'name' })
        .populate({ path: 'categoryId', select: 'categoryName' })
        .populate({ path: 'bookingId', select: 'serviceTitle status' })
        .lean(),
      Booking.find({ workerId: profile.userId._id })
        .sort({ createdAt: -1 })
        .limit(20)
        .select('serviceTitle status customerId categoryId createdAt confirmedSchedule')
        .populate({ path: 'customerId', select: 'name' })
        .populate({ path: 'categoryId', select: 'categoryName' })
        .lean(),
    ])
    const worker = serializeWorker(profile, ratingSummary)
    worker.verificationDocuments = (profile.verificationDocuments || []).map((filename) => ({
      filename,
      url: workerDocumentUrl(profile.userId._id, filename),
    }))
    worker.verificationHistory = profile.verificationHistory
    res.json({ success: true, worker, latestReviews, bookings })
  } catch (error) {
    next(error)
  }
}

async function setWorkerStatus(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid worker ID' })
    }
    const worker = await User.findOne({ _id: req.params.id, role: 'WORKER' })
      .select('name email phone role address city state pincode isActive createdAt updatedAt')
    if (!worker) return res.status(404).json({ success: false, message: 'Worker not found' })
    const previousValue = { isActive: worker.isActive }
    const nextStatus = req.body.isActive
    if (previousValue.isActive !== nextStatus) {
      worker.isActive = nextStatus
      await worker.save()
      await logAdminActivity({
        adminId: req.user._id,
        action: nextStatus ? 'WORKER_ACTIVATED' : 'WORKER_DEACTIVATED',
        entityType: 'WORKER',
        entityId: worker._id,
        description: `${worker.name} was ${nextStatus ? 'activated' : 'deactivated'}.`,
        previousValue,
        newValue: { isActive: nextStatus },
      })
    }
    res.json({ success: true, worker: safeUser(worker) })
  } catch (error) {
    next(error)
  }
}

async function getVerificationApplications(req, res, next) {
  try {
    const { page, limit, skip } = pagination(req.query)
    const filter = { verificationStatus: 'PENDING' }
    const [profiles, total] = await Promise.all([
      WorkerProfile.find(filter)
        .sort({ createdAt: 1 })
        .skip(skip)
        .limit(limit)
        .populate({
          path: 'userId',
          select: 'name email phone role isActive createdAt',
          match: { role: 'WORKER' },
        })
        .populate({ path: 'serviceCategoryIds', select: 'categoryName' }),
      WorkerProfile.countDocuments(filter),
    ])
    res.json({
      success: true,
      applications: profiles.filter((profile) => profile.userId).map(serializeVerification),
      pagination: pageResult(page, limit, total),
    })
  } catch (error) {
    next(error)
  }
}

async function getVerification(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.workerId)) {
      return res.status(400).json({ success: false, message: 'Invalid worker ID' })
    }
    const profile = await WorkerProfile.findOne({ userId: req.params.workerId })
      .populate({
        path: 'userId',
        select: 'name email phone role address city state pincode isActive createdAt',
        match: { role: 'WORKER' },
      })
      .populate({ path: 'serviceCategoryIds', select: 'categoryName' })
      .populate({ path: 'verificationHistory.adminId', select: 'name email' })
    if (!profile || !profile.userId) {
      return res.status(404).json({ success: false, message: 'Worker verification application not found' })
    }
    res.json({ success: true, application: serializeVerification(profile) })
  } catch (error) {
    next(error)
  }
}

async function getVerificationHistory(req, res, next) {
  try {
    const { page, limit } = pagination(req.query)
    const from = req.query.from ? new Date(req.query.from) : null
    const to = req.query.to ? new Date(req.query.to) : null
    const profiles = await WorkerProfile.find({
      'verificationHistory.0': { $exists: true },
      ...(req.query.workerId ? { userId: req.query.workerId } : {}),
    })
      .select('userId verificationHistory')
      .populate({ path: 'userId', select: 'name email' })
      .populate({ path: 'verificationHistory.adminId', select: 'name email' })
      .lean()
    const history = profiles.flatMap((profile) => (
      profile.userId
        ? profile.verificationHistory.map((decision) => ({
          ...decision,
          worker: profile.userId,
        }))
        : []
    )).filter((decision) => {
      if (req.query.verificationStatus && decision.toStatus !== req.query.verificationStatus) return false
      if (from && decision.decidedAt < from) return false
      if (to && decision.decidedAt > to) return false
      return true
    }).sort((left, right) => new Date(right.decidedAt) - new Date(left.decidedAt))
    const total = history.length
    res.json({
      success: true,
      history: history.slice((page - 1) * limit, page * limit),
      pagination: pageResult(page, limit, total),
    })
  } catch (error) {
    next(error)
  }
}

async function decideVerification(req, res, next, toStatus, profileId = null) {
  try {
    const workerId = profileId || req.params.workerId
    if (!mongoose.isValidObjectId(workerId)) {
      return res.status(400).json({ success: false, message: 'Invalid worker ID' })
    }
    const profile = await WorkerProfile.findOne(profileId ? { _id: workerId } : { userId: workerId })
    if (!profile) return res.status(404).json({ success: false, message: 'Worker verification application not found' })
    const user = await User.findOne({ _id: profile.userId, role: 'WORKER' }).select('name email')
    if (!user) return res.status(404).json({ success: false, message: 'Worker account not found' })
    if (profile.verificationStatus !== 'PENDING') {
      return res.status(409).json({
        success: false,
        message: 'Only pending worker applications can be approved or rejected',
      })
    }
    const reason = toStatus === 'REJECTED' ? String(req.body.reason || '').trim() : ''
    if (toStatus === 'REJECTED' && !reason) {
      return res.status(400).json({ success: false, message: 'A reason is required when rejecting a worker' })
    }

    const previousStatus = profile.verificationStatus
    profile.verificationStatus = toStatus
    profile.verificationReason = reason
    profile.verificationHistory.push({
      fromStatus: previousStatus,
      toStatus,
      adminId: req.user._id,
      reason,
      decidedAt: new Date(),
    })
    await profile.save()
    await logAdminActivity({
      adminId: req.user._id,
      action: toStatus === 'APPROVED' ? 'WORKER_APPROVED' : 'WORKER_REJECTED',
      entityType: 'WORKER_PROFILE',
      entityId: profile._id,
      description: `${user.name} was ${toStatus.toLowerCase()} by an administrator.`,
      previousValue: { verificationStatus: previousStatus },
      newValue: { verificationStatus: toStatus },
      reason,
    })
    try {
      await notifyUser({
        recipientId: user._id,
        title: `Worker verification ${toStatus.toLowerCase()}`,
        message: toStatus === 'APPROVED'
          ? 'Your worker profile has been approved and is eligible for customer search.'
          : `Your worker profile was rejected. Reason: ${reason}`,
        type: toStatus === 'APPROVED'
          ? 'WORKER_VERIFICATION_APPROVED'
          : 'WORKER_VERIFICATION_REJECTED',
        relatedUserId: user._id,
        dedupeKey: `worker-verification:${profile._id}:${profile.verificationHistory.at(-1)._id}`,
      })
    } catch (notificationError) {
      console.error('Unable to create worker verification notification', notificationError)
    }
    res.json({
      success: true,
      workerId: user._id,
      verificationStatus: profile.verificationStatus,
      verificationReason: profile.verificationReason,
    })
  } catch (error) {
    next(error)
  }
}

async function approveVerification(req, res, next) {
  return decideVerification(req, res, next, 'APPROVED')
}

async function rejectVerification(req, res, next) {
  return decideVerification(req, res, next, 'REJECTED')
}

async function verifyWorker(req, res, next) {
  return decideVerification(req, res, next, req.body.verificationStatus, req.params.id)
}

function sendPrivateFile(directory, filename, res, next) {
  res.sendFile(path.join(directory, filename), (error) => {
    if (error) next(error)
  })
}

async function getVerificationDocument(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.workerId)) {
      return res.status(400).json({ success: false, message: 'Invalid worker ID' })
    }
    const filename = req.params.filename
    if (!/^[\da-f-]+\.(pdf|jpg|jpeg|png)$/i.test(filename) || path.basename(filename) !== filename) {
      return res.status(404).json({ success: false, message: 'Verification document not found' })
    }
    const profile = await WorkerProfile.findOne({
      userId: req.params.workerId,
      verificationDocuments: filename,
    }).select('_id')
    if (!profile) return res.status(404).json({ success: false, message: 'Verification document not found' })
    const filePath = path.join(verificationDirectory, filename)
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ success: false, message: 'Verification document file not found' })
    }
    sendPrivateFile(verificationDirectory, filename, res, next)
  } catch (error) {
    next(error)
  }
}

async function getWorkerProfileImage(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.workerId)) {
      return res.status(400).json({ success: false, message: 'Invalid worker ID' })
    }
    const profile = await WorkerProfile.findOne({ userId: req.params.workerId }).select('profileImage')
    const filename = profile?.profileImage
    if (!filename || !/^[\da-f-]+\.(jpg|jpeg|png|webp)$/i.test(filename)) {
      return res.status(404).json({ success: false, message: 'Worker profile image not found' })
    }
    const filePath = path.join(profileImageDirectory, filename)
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ success: false, message: 'Worker profile image not found' })
    }
    sendPrivateFile(profileImageDirectory, filename, res, next)
  } catch (error) {
    next(error)
  }
}

async function getAdminBookings(req, res, next) {
  try {
    const { page, limit, skip } = pagination(req.query)
    const filter = {}
    if (req.query.status) filter.status = req.query.status
    if (req.query.categoryId) filter.categoryId = req.query.categoryId
    addDateRange(filter, req.query)
    if (req.query.q) {
      const regex = new RegExp(escapeRegex(req.query.q.trim()), 'i')
      const matchingUsers = await User.find({
        role: { $in: ['CUSTOMER', 'WORKER'] },
        $or: [{ name: regex }, { email: regex }, { phone: regex }],
      }).distinct('_id')
      const alternatives = [
        { serviceTitle: regex },
        { customerId: { $in: matchingUsers } },
        { workerId: { $in: matchingUsers } },
      ]
      const id = objectIdFromQuery(req.query.q)
      if (id) alternatives.push({ _id: id })
      filter.$or = alternatives
    }
    const direction = sortDirection(req.query)
    const [bookings, total] = await Promise.all([
      Booking.find(filter)
        .sort({ createdAt: direction, _id: direction })
        .skip(skip)
        .limit(limit)
        .populate({ path: 'customerId', select: 'name email phone isActive' })
        .populate({ path: 'workerId', select: 'name email phone isActive' })
        .populate({ path: 'categoryId', select: 'categoryName' }),
      Booking.countDocuments(filter),
    ])
    res.json({ success: true, bookings, pagination: pageResult(page, limit, total) })
  } catch (error) {
    next(error)
  }
}

async function getAdminBooking(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid booking ID' })
    }
    const booking = await Booking.findById(req.params.id)
      .populate({ path: 'customerId', select: 'name email phone address city state pincode isActive' })
      .populate({ path: 'workerId', select: 'name email phone isActive' })
      .populate({ path: 'categoryId', select: 'categoryName' })
      .populate({ path: 'statusHistory.updatedBy', select: 'name role' })
      .populate({ path: 'serviceRequestId' })
    if (!booking) return res.status(404).json({ success: false, message: 'Booking not found' })
    res.json({ success: true, booking })
  } catch (error) {
    next(error)
  }
}

async function getAdminRequests(req, res, next) {
  try {
    const { page, limit, skip } = pagination(req.query)
    const filter = {}
    if (req.query.status) filter.status = req.query.status
    if (req.query.categoryId) filter.categoryId = req.query.categoryId
    addDateRange(filter, req.query)
    if (req.query.q) {
      const regex = new RegExp(escapeRegex(req.query.q.trim()), 'i')
      const matchingUsers = await User.find({
        role: { $in: ['CUSTOMER', 'WORKER'] },
        $or: [{ name: regex }, { email: regex }, { phone: regex }],
      }).distinct('_id')
      const alternatives = [
        { serviceTitle: regex },
        { customerId: { $in: matchingUsers } },
        { workerId: { $in: matchingUsers } },
      ]
      const id = objectIdFromQuery(req.query.q)
      if (id) alternatives.push({ _id: id })
      filter.$or = alternatives
    }
    const direction = sortDirection(req.query)
    const [requests, total] = await Promise.all([
      ServiceRequest.find(filter)
        .sort({ createdAt: direction, _id: direction })
        .skip(skip)
        .limit(limit)
        .populate({ path: 'customerId', select: 'name email phone isActive' })
        .populate({ path: 'workerId', select: 'name email phone isActive' })
        .populate({ path: 'categoryId', select: 'categoryName' })
        .populate({ path: 'bookingId', select: 'status confirmedSchedule' }),
      ServiceRequest.countDocuments(filter),
    ])
    res.json({ success: true, requests, pagination: pageResult(page, limit, total) })
  } catch (error) {
    next(error)
  }
}

async function getAdminRequest(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid service request ID' })
    }
    const request = await ServiceRequest.findById(req.params.id)
      .populate({ path: 'customerId', select: 'name email phone address city state pincode isActive' })
      .populate({ path: 'workerId', select: 'name email phone isActive' })
      .populate({ path: 'categoryId', select: 'categoryName' })
      .populate({ path: 'statusHistory.updatedBy', select: 'name role' })
      .populate({ path: 'bookingId', select: 'status confirmedSchedule statusHistory' })
    if (!request) return res.status(404).json({ success: false, message: 'Service request not found' })
    res.json({ success: true, request })
  } catch (error) {
    next(error)
  }
}

async function getAdminReviews(req, res, next) {
  try {
    const { page, limit, skip } = pagination(req.query)
    const filter = {}
    if (req.query.rating) filter.overallRating = Number(req.query.rating)
    if (req.query.visibility === 'visible') filter.isVisible = true
    if (req.query.visibility === 'hidden') filter.isVisible = false
    addDateRange(filter, req.query)
    if (req.query.q) {
      const regex = new RegExp(escapeRegex(req.query.q.trim()), 'i')
      const workers = await User.find({ role: 'WORKER', name: regex }).distinct('_id')
      filter.workerId = { $in: workers }
    }
    const [reviews, total] = await Promise.all([
      Review.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .populate({ path: 'customerId', select: 'name' })
        .populate({ path: 'workerId', select: 'name' })
        .populate({ path: 'categoryId', select: 'categoryName' })
        .populate({ path: 'bookingId', select: 'serviceTitle status createdAt' })
        .populate({ path: 'moderationHistory.adminId', select: 'name' }),
      Review.countDocuments(filter),
    ])
    res.json({ success: true, reviews, pagination: pageResult(page, limit, total) })
  } catch (error) {
    next(error)
  }
}

async function moderateReview(req, res, next, isVisible) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid review ID' })
    }
    const reason = String(req.body.reason || '').trim()
    if (!reason) return res.status(400).json({ success: false, message: 'A moderation reason is required' })
    const review = await Review.findById(req.params.id)
    if (!review) return res.status(404).json({ success: false, message: 'Review not found' })
    if (review.isVisible === isVisible) {
      return res.status(409).json({
        success: false,
        message: `Review is already ${isVisible ? 'visible' : 'hidden'}`,
      })
    }

    const previousValue = { isVisible: review.isVisible }
    review.isVisible = isVisible
    review.moderationHistory.push({
      action: isVisible ? 'RESTORED' : 'HIDDEN',
      adminId: req.user._id,
      reason,
    })
    await review.save()
    await logAdminActivity({
      adminId: req.user._id,
      action: isVisible ? 'REVIEW_RESTORED' : 'REVIEW_HIDDEN',
      entityType: 'REVIEW',
      entityId: review._id,
      description: `Review ${review._id} was ${isVisible ? 'restored' : 'hidden'}.`,
      previousValue,
      newValue: { isVisible },
      reason,
    })
    res.json({ success: true, review: { id: review._id, isVisible: review.isVisible } })
  } catch (error) {
    next(error)
  }
}

async function hideReview(req, res, next) {
  return moderateReview(req, res, next, false)
}

async function restoreReview(req, res, next) {
  return moderateReview(req, res, next, true)
}

async function getAdminActivityLogs(req, res, next) {
  try {
    const { page, limit, skip } = pagination(req.query)
    const filter = {}
    if (req.query.action) filter.action = req.query.action
    if (req.query.entityType) filter.entityType = req.query.entityType
    addDateRange(filter, req.query)
    const [logs, total] = await Promise.all([
      AdminActivityLog.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .populate({ path: 'adminId', select: 'name email' }),
      AdminActivityLog.countDocuments(filter),
    ])
    res.json({ success: true, activityLogs: logs, pagination: pageResult(page, limit, total) })
  } catch (error) {
    next(error)
  }
}

module.exports = {
  approveVerification,
  getAdminActivityLogs,
  getAdminBooking,
  getAdminBookings,
  getAdminDashboard,
  getAdminRequest,
  getAdminRequests,
  getAdminReviews,
  getCustomer,
  getCustomers,
  getVerification,
  getVerificationDocument,
  getVerificationApplications,
  getVerificationHistory,
  getWorker,
  getWorkerProfileImage,
  getWorkers,
  hideReview,
  rejectVerification,
  restoreReview,
  setCustomerStatus,
  setWorkerStatus,
  verifyWorker,
}
