const mongoose = require('mongoose')
const Booking = require('../models/Booking')
const Category = require('../models/Category')
const Notification = require('../models/Notification')
const ServiceRequest = require('../models/ServiceRequest')
const User = require('../models/User')
const WorkerProfile = require('../models/WorkerProfile')
const {
  makeStatusHistory,
  validateAvailability,
  validateSchedule,
  withWorkerScheduleLock,
} = require('../utils/bookingUtils')
const { createNotificationOnce } = require('../utils/notifications')

function requestQuery(req, ownerField) {
  const filter = { [ownerField]: req.user._id }
  if (req.query.status) {
    const statuses = req.query.status.split(',')
    filter.status = statuses.length === 1 ? statuses[0] : { $in: statuses }
  }
  const page = Number(req.query.page || 1)
  const limit = Number(req.query.limit || 10)
  return { filter, page, limit }
}

function sameRequest(existing, body) {
  return existing.workerId.toString() === body.workerId &&
    existing.categoryId.toString() === body.categoryId &&
    existing.serviceTitle === body.serviceTitle.trim() &&
    existing.description === body.description.trim() &&
    existing.preferredDate === body.preferredDate &&
    existing.preferredTime === body.preferredTime &&
    existing.preferredEndTime === body.preferredEndTime &&
    existing.serviceAddress === body.serviceAddress.trim() &&
    existing.city === body.city.trim() &&
    existing.area === body.area.trim() &&
    existing.pincode === body.pincode.trim() &&
    existing.additionalInstructions === (body.additionalInstructions || '').trim()
}

function populateCustomerRequest(query) {
  return query
    .populate({ path: 'workerId', select: 'name' })
    .populate({ path: 'categoryId', select: 'categoryName' })
    .populate({ path: 'workerProfileId', select: 'profileImage' })
}

async function createServiceRequest(req, res, next) {
  try {
    const {
      workerId,
      categoryId,
      serviceTitle,
      description,
      preferredDate,
      preferredTime,
      preferredEndTime,
      serviceAddress,
      city,
      area,
      pincode,
      additionalInstructions = '',
      idempotencyKey,
    } = req.body
    const existing = await ServiceRequest.findOne({
      customerId: req.user._id,
      idempotencyKey,
    })
    if (existing) {
      if (!sameRequest(existing, req.body)) {
        return res.status(409).json({
          success: false,
          message: 'This request key has already been used for a different service request',
        })
      }
      const request = await populateCustomerRequest(
        ServiceRequest.findById(existing._id),
      )
      return res.status(200).json({ success: true, request, duplicate: true })
    }

    const schedule = validateSchedule(preferredDate, preferredTime, preferredEndTime)
    const [worker, profile, category] = await Promise.all([
      User.findOne({ _id: workerId, role: 'WORKER', isActive: true }).select('_id name'),
      WorkerProfile.findOne({ userId: workerId, verificationStatus: 'APPROVED' })
        .select('serviceCategoryIds availability'),
      Category.findOne({ _id: categoryId, isActive: true }).select('_id categoryName'),
    ])
    if (!worker || !profile) {
      return res.status(404).json({ success: false, message: 'Approved worker not found' })
    }
    if (!category || !profile.serviceCategoryIds.some((id) => id.equals(category._id))) {
      return res.status(400).json({
        success: false,
        message: 'Choose a service category offered by this worker',
      })
    }
    validateAvailability(profile, schedule)

    let request
    try {
      request = await ServiceRequest.create({
        customerId: req.user._id,
        workerId: worker._id,
        workerProfileId: profile._id,
        categoryId: category._id,
        serviceTitle,
        description,
        preferredDate: schedule.date,
        preferredTime: schedule.startTime,
        preferredEndTime: schedule.endTime,
        serviceAddress,
        city,
        area,
        pincode,
        additionalInstructions,
        idempotencyKey,
        status: 'PENDING',
        statusHistory: [{
          from: null,
          to: 'PENDING',
          updatedBy: req.user._id,
          message: 'Service request submitted',
        }],
      })
    } catch (error) {
      if (error.code !== 11000) throw error
      const duplicate = await ServiceRequest.findOne({
        customerId: req.user._id,
        idempotencyKey,
      })
      if (!duplicate) throw error
      if (!sameRequest(duplicate, req.body)) {
        return res.status(409).json({
          success: false,
          message: 'This request key has already been used for a different service request',
        })
      }
      const duplicateRequest = await populateCustomerRequest(
        ServiceRequest.findById(duplicate._id),
      )
      return res.status(200).json({ success: true, request: duplicateRequest, duplicate: true })
    }

    await Notification.create([
      {
        recipientId: worker._id,
        title: 'New service request',
        message: `${req.user.name} requested ${serviceTitle}`,
        type: 'REQUEST_SUBMITTED',
        relatedRequestId: request._id,
      },
      {
        recipientId: req.user._id,
        title: 'Request submitted',
        message: `Your request for ${serviceTitle} was sent to ${worker.name}`,
        type: 'REQUEST_SUBMITTED',
        relatedRequestId: request._id,
      },
    ])
    request = await populateCustomerRequest(ServiceRequest.findById(request._id))
    res.status(201).json({ success: true, request })
  } catch (error) {
    next(error)
  }
}

async function getMyRequests(req, res, next) {
  try {
    const { filter, page, limit } = requestQuery(req, 'customerId')
    const [requests, total] = await Promise.all([
      populateCustomerRequest(
        ServiceRequest.find(filter)
          .sort({ createdAt: -1, _id: -1 })
          .skip((page - 1) * limit)
          .limit(limit),
      ),
      ServiceRequest.countDocuments(filter),
    ])
    res.json({
      success: true,
      requests,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    })
  } catch (error) {
    next(error)
  }
}

async function getCustomerRequest(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid request ID' })
    }
    const request = await populateCustomerRequest(
      ServiceRequest.findOne({ _id: req.params.id, customerId: req.user._id }),
    )
    if (!request) {
      return res.status(404).json({ success: false, message: 'Service request not found' })
    }
    res.json({ success: true, request })
  } catch (error) {
    next(error)
  }
}

async function cancelCustomerRequest(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid request ID' })
    }
    const reason = String(req.body.reason || '').trim()
    const current = await ServiceRequest.findOne({
      _id: req.params.id,
      customerId: req.user._id,
    }).select('workerId')
    if (!current) {
      return res.status(404).json({ success: false, message: 'Service request not found' })
    }

    return await withWorkerScheduleLock(
      current.workerId,
      async () => {
        const updated = await ServiceRequest.findOneAndUpdate(
          { _id: req.params.id, customerId: req.user._id, status: 'PENDING' },
          {
            $set: { status: 'CANCELLED' },
            $push: {
              statusHistory: {
                from: 'PENDING',
                to: 'CANCELLED',
                updatedBy: req.user._id,
                message: reason || 'Cancelled by customer',
              },
            },
          },
          { returnDocument: 'after' },
        )
        if (!updated) {
          const existing = await ServiceRequest.findOne({
            _id: req.params.id,
            customerId: req.user._id,
          }).select('status')
          if (!existing) {
            return res.status(404).json({ success: false, message: 'Service request not found' })
          }
          return res.status(409).json({
            success: false,
            message: 'Only a pending service request can be cancelled here',
          })
        }

        await Booking.updateOne(
          { serviceRequestId: updated._id, status: 'PENDING' },
          {
            $set: { status: 'CANCELLED' },
            $push: {
              statusHistory: makeStatusHistory(
                req.user,
                'PENDING',
                'CANCELLED',
                reason || 'Original service request cancelled',
                'BOOKING_CANCELLED',
              ),
            },
          },
        )
        await createNotificationOnce({
          recipientId: updated.workerId,
          title: 'Service request cancelled',
          message: `${req.user.name} cancelled ${updated.serviceTitle}`,
          type: 'CANCELLATION_UPDATED',
          relatedRequestId: updated._id,
          relatedBookingId: updated.bookingId,
          dedupeKey: `request-cancelled:${updated._id}`,
        })
        const request = await populateCustomerRequest(ServiceRequest.findById(updated._id))
        return res.json({ success: true, request })
      },
      { requireApproved: false },
    )
  } catch (error) {
    next(error)
  }
}

module.exports = {
  cancelCustomerRequest,
  createServiceRequest,
  getCustomerRequest,
  getMyRequests,
}
