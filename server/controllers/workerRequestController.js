const mongoose = require('mongoose')
const Booking = require('../models/Booking')
const Notification = require('../models/Notification')
const ServiceRequest = require('../models/ServiceRequest')
const {
  findScheduleConflict,
  makeStatusHistory,
  validateAvailability,
  validateSchedule,
  withWorkerScheduleLock,
} = require('../utils/bookingUtils')
const { createNotificationOnce } = require('../utils/notifications')

function populateWorkerRequest(query) {
  return query
    .populate({ path: 'customerId', select: 'name' })
    .populate({ path: 'categoryId', select: 'categoryName' })
    .populate({ path: 'workerProfileId', select: 'profileImage' })
}

function pagination(req) {
  const page = Number(req.query.page || 1)
  const limit = Number(req.query.limit || 10)
  const filter = { workerId: req.user._id }
  if (req.query.status) {
    const statuses = req.query.status.split(',')
    filter.status = statuses.length === 1 ? statuses[0] : { $in: statuses }
  }
  return { filter, page, limit }
}

async function getWorkerRequests(req, res, next) {
  try {
    const { filter, page, limit } = pagination(req)
    const [requests, total] = await Promise.all([
      populateWorkerRequest(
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

async function getWorkerRequest(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid request ID' })
    }
    const request = await populateWorkerRequest(
      ServiceRequest.findOne({ _id: req.params.id, workerId: req.user._id }),
    )
    if (!request) {
      return res.status(404).json({ success: false, message: 'Service request not found' })
    }
    const booking = await Booking.findOne({ serviceRequestId: request._id })
    res.json({ success: true, request, booking })
  } catch (error) {
    next(error)
  }
}

async function acceptServiceRequest(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid request ID' })
    }
    const responseMessage = String(req.body.message || '').trim()
    const result = await withWorkerScheduleLock(req.user._id, async (profile) => {
      const request = await ServiceRequest.findOne({
        _id: req.params.id,
        workerId: req.user._id,
        status: 'PENDING',
      })
      if (!request) {
        return res.status(409).json({
          success: false,
          message: 'This request is no longer pending or is not assigned to you',
        })
      }

      const existingBooking = await Booking.findOne({ serviceRequestId: request._id })
      if (existingBooking?.scheduleProposal.status === 'PENDING') {
        return res.status(409).json({
          success: false,
          message: 'The customer must respond to the proposed schedule before you accept this request',
        })
      }

      const schedule = validateSchedule(
        request.preferredDate,
        request.preferredTime,
        request.preferredEndTime,
      )
      validateAvailability(profile, schedule)
      if (await findScheduleConflict(req.user._id, schedule, existingBooking?._id)) {
        return res.status(409).json({
          success: false,
          code: 'SCHEDULE_CONFLICT',
          message: 'This time overlaps an existing booking. Propose another schedule.',
        })
      }

      const updatedRequest = await ServiceRequest.findOneAndUpdate(
        { _id: request._id, workerId: req.user._id, status: 'PENDING' },
        {
          $set: { status: 'ACCEPTED', workerResponseMessage: responseMessage },
          $push: {
            statusHistory: {
              from: 'PENDING',
              to: 'ACCEPTED',
              updatedBy: req.user._id,
              message: responseMessage || 'Request accepted',
            },
          },
        },
        { returnDocument: 'after' },
      )
      if (!updatedRequest) {
        return res.status(409).json({ success: false, message: 'This request has already been updated' })
      }

      let booking
      try {
        booking = await Booking.findOneAndUpdate(
          { serviceRequestId: request._id },
          {
            $setOnInsert: {
              serviceRequestId: request._id,
              customerId: request.customerId,
              workerId: request.workerId,
              workerProfileId: request.workerProfileId,
              categoryId: request.categoryId,
              serviceTitle: request.serviceTitle,
              description: request.description,
              preferredSchedule: {
                date: request.preferredDate,
                startTime: request.preferredTime,
                endTime: request.preferredEndTime,
              },
              serviceAddress: request.serviceAddress,
              city: request.city,
              area: request.area,
              pincode: request.pincode,
              additionalInstructions: request.additionalInstructions,
            },
            $set: {
              status: 'ACCEPTED',
              confirmedSchedule: schedule,
              scheduleProposal: { status: 'NONE' },
              cancellationRequest: { status: 'NONE' },
            },
            $push: {
              statusHistory: makeStatusHistory(
                req.user,
                existingBooking ? 'PENDING' : null,
                'ACCEPTED',
                responseMessage || 'Worker accepted the service request',
                'BOOKING_CONFIRMED',
              ),
            },
          },
          { returnDocument: 'after', upsert: true, runValidators: true },
        )
        await ServiceRequest.updateOne(
          { _id: updatedRequest._id, status: 'ACCEPTED' },
          { $set: { bookingId: booking._id } },
        )
      } catch (error) {
        await ServiceRequest.updateOne(
          { _id: updatedRequest._id, status: 'ACCEPTED' },
          {
            $set: { status: 'PENDING', workerResponseMessage: '' },
            $push: {
              statusHistory: {
                from: 'ACCEPTED',
                to: 'PENDING',
                updatedBy: req.user._id,
                message: 'Acceptance could not be completed; request returned to pending',
              },
            },
          },
        )
        throw error
      }

      await createNotificationOnce({
        recipientId: request.customerId,
        title: 'Request accepted',
        message: `${req.user.name} accepted ${request.serviceTitle}`,
        type: 'REQUEST_ACCEPTED',
        relatedRequestId: request._id,
        relatedBookingId: booking._id,
        dedupeKey: `request-accepted:${request._id}`,
      })
      return res.json({ success: true, request: updatedRequest, booking })
    })
    return result
  } catch (error) {
    next(error)
  }
}

async function rejectServiceRequest(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid request ID' })
    }
    const reason = String(req.body.reason || '').trim()
    const result = await withWorkerScheduleLock(req.user._id, async () => {
      const updated = await ServiceRequest.findOneAndUpdate(
        { _id: req.params.id, workerId: req.user._id, status: 'PENDING' },
        {
          $set: { status: 'REJECTED', rejectionReason: reason, workerResponseMessage: reason },
          $push: {
            statusHistory: {
              from: 'PENDING',
              to: 'REJECTED',
              updatedBy: req.user._id,
              message: reason,
            },
          },
        },
        { returnDocument: 'after' },
      )
      if (!updated) {
        return res.status(409).json({
          success: false,
          message: 'This request is no longer pending or is not assigned to you',
        })
      }

      const booking = await Booking.findOne({ serviceRequestId: updated._id })
      if (booking?.status === 'PENDING') {
        booking.status = 'REJECTED'
        booking.statusHistory.push(
          makeStatusHistory(req.user, 'PENDING', 'REJECTED', reason, 'REQUEST_REJECTED'),
        )
        await booking.save()
      }
      await createNotificationOnce({
        recipientId: updated.customerId,
        title: 'Request declined',
        message: `${req.user.name} declined ${updated.serviceTitle}`,
        type: 'REQUEST_REJECTED',
        relatedRequestId: updated._id,
        relatedBookingId: booking?._id || null,
        dedupeKey: `request-rejected:${updated._id}`,
      })
      return res.json({ success: true, request: updated, booking })
    })
    return result
  } catch (error) {
    next(error)
  }
}

async function proposeRequestSchedule(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid request ID' })
    }
    const schedule = validateSchedule(req.body.date, req.body.startTime, req.body.endTime)
    const message = String(req.body.message || '').trim()
    const result = await withWorkerScheduleLock(req.user._id, async (profile) => {
      const request = await ServiceRequest.findOne({
        _id: req.params.id,
        workerId: req.user._id,
        status: 'PENDING',
      })
      if (!request) {
        return res.status(409).json({
          success: false,
          message: 'Only your pending requests can receive a schedule proposal',
        })
      }
      validateAvailability(profile, schedule)
      const existing = await Booking.findOne({ serviceRequestId: request._id })
      if (existing?.scheduleProposal.status === 'PENDING') {
        return res.status(409).json({ success: false, message: 'A schedule proposal is already awaiting customer approval' })
      }
      if (existing?.status === 'ACCEPTED' || existing?.status === 'IN_PROGRESS') {
        return res.status(409).json({ success: false, message: 'This request already has a confirmed booking' })
      }
      if (await findScheduleConflict(req.user._id, schedule, existing?._id)) {
        return res.status(409).json({
          success: false,
          code: 'SCHEDULE_CONFLICT',
          message: 'The proposed time overlaps an existing booking. Choose another time.',
        })
      }

      const booking = await Booking.findOneAndUpdate(
        { serviceRequestId: request._id },
        {
          $setOnInsert: {
            serviceRequestId: request._id,
            customerId: request.customerId,
            workerId: request.workerId,
            workerProfileId: request.workerProfileId,
            categoryId: request.categoryId,
            serviceTitle: request.serviceTitle,
            description: request.description,
            preferredSchedule: {
              date: request.preferredDate,
              startTime: request.preferredTime,
              endTime: request.preferredEndTime,
            },
            serviceAddress: request.serviceAddress,
            city: request.city,
            area: request.area,
            pincode: request.pincode,
            additionalInstructions: request.additionalInstructions,
            status: 'PENDING',
          },
          $set: {
            'scheduleProposal.status': 'PENDING',
            'scheduleProposal.date': schedule.date,
            'scheduleProposal.startTime': schedule.startTime,
            'scheduleProposal.endTime': schedule.endTime,
            'scheduleProposal.message': message,
            'scheduleProposal.proposedBy': req.user._id,
            'scheduleProposal.proposedAt': new Date(),
            'scheduleProposal.resolvedAt': null,
          },
          $push: {
            statusHistory: makeStatusHistory(
              req.user,
              'PENDING',
              'PENDING',
              message || 'Worker proposed a schedule change',
              'SCHEDULE_PROPOSED',
            ),
          },
        },
        { returnDocument: 'after', upsert: true, runValidators: true },
      )
      const updatedRequest = await ServiceRequest.findOneAndUpdate(
        { _id: request._id, workerId: req.user._id, status: 'PENDING' },
        {
          $set: { bookingId: booking._id, workerResponseMessage: message },
        },
        { returnDocument: 'after' },
      )
      if (!updatedRequest) {
        await Booking.deleteOne({ _id: booking._id, status: 'PENDING' })
        return res.status(409).json({ success: false, message: 'The request changed before the schedule could be proposed' })
      }

      await createNotificationOnce({
        recipientId: request.customerId,
        title: 'New schedule proposal',
        message: `${req.user.name} proposed a new time for ${request.serviceTitle}`,
        type: 'SCHEDULE_PROPOSED',
        relatedRequestId: request._id,
        relatedBookingId: booking._id,
        dedupeKey: `schedule-proposed:${booking._id}:${booking.scheduleProposal.proposedAt?.getTime() || ''}`,
      })
      return res.json({ success: true, request: updatedRequest, booking })
    })
    return result
  } catch (error) {
    next(error)
  }
}

module.exports = {
  acceptServiceRequest,
  getWorkerRequest,
  getWorkerRequests,
  proposeRequestSchedule,
  rejectServiceRequest,
}
