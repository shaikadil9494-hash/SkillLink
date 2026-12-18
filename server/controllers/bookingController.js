const mongoose = require('mongoose')
const Booking = require('../models/Booking')
const Notification = require('../models/Notification')
const Review = require('../models/Review')
const ServiceRequest = require('../models/ServiceRequest')
const {
  findScheduleConflict,
  makeStatusHistory,
  validateAvailability,
  validateSchedule,
  withWorkerScheduleLock,
} = require('../utils/bookingUtils')
const { createNotificationOnce } = require('../utils/notifications')

function populateBooking(query) {
  return query
    .populate({ path: 'customerId', select: 'name' })
    .populate({ path: 'workerId', select: 'name' })
    .populate({ path: 'categoryId', select: 'categoryName' })
    .populate({ path: 'workerProfileId', select: 'profileImage' })
    .populate({ path: 'statusHistory.updatedBy', select: 'name role' })
    .populate({ path: 'scheduleProposal.proposedBy', select: 'name role' })
}

function bookingQuery(req, ownerField) {
  const filter = { [ownerField]: req.user._id }
  if (req.query.status) {
    const statuses = req.query.status.split(',')
    filter.status = statuses.length === 1 ? statuses[0] : { $in: statuses }
  }
  const page = Number(req.query.page || 1)
  const limit = Number(req.query.limit || 10)
  return { filter, page, limit }
}

async function listBookings(req, res, next, ownerField) {
  try {
    const { filter, page, limit } = bookingQuery(req, ownerField)
    const [bookings, total] = await Promise.all([
      populateBooking(
        Booking.find(filter)
          .sort({ updatedAt: -1, _id: -1 })
          .skip((page - 1) * limit)
          .limit(limit),
      ),
      Booking.countDocuments(filter),
    ])
    const reviews = ownerField === 'customerId' && bookings.length
      ? await Review.find({ bookingId: { $in: bookings.map((booking) => booking._id) } })
        .select('bookingId overallRating updatedAt')
        .lean()
      : []
    const reviewsByBooking = new Map(reviews.map((review) => [review.bookingId.toString(), review]))
    res.json({
      success: true,
      bookings: bookings.map((booking) => ({
        ...booking.toObject(),
        review: reviewsByBooking.get(booking._id.toString()) || null,
      })),
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    })
  } catch (error) {
    next(error)
  }
}

function getCustomerBookings(req, res, next) {
  return listBookings(req, res, next, 'customerId')
}

function getWorkerBookings(req, res, next) {
  return listBookings(req, res, next, 'workerId')
}

async function getBooking(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid booking ID' })
    }
    const ownerField = req.user.role === 'CUSTOMER' ? 'customerId' : 'workerId'
    const booking = await populateBooking(
      Booking.findOne({ _id: req.params.id, [ownerField]: req.user._id }),
    )
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' })
    }
    res.json({ success: true, booking })
  } catch (error) {
    next(error)
  }
}

function historyEvent(record, source) {
  const updatedBy = record.updatedBy
  const previousStatus = record.previousStatus ?? record.from ?? null
  const newStatus = record.newStatus ?? record.to ?? null
  let eventType = record.eventType
  if (!eventType && source === 'request') {
    eventType = {
      PENDING: 'REQUEST_SUBMITTED',
      ACCEPTED: 'REQUEST_ACCEPTED',
      REJECTED: 'REQUEST_REJECTED',
      CANCELLED: 'REQUEST_CANCELLED',
    }[newStatus] || 'STATUS_CHANGED'
  }
  if (!eventType) {
    eventType = {
      ACCEPTED: record.message?.toLowerCase().includes('proposed') ? 'SCHEDULE_APPROVED' : 'BOOKING_CONFIRMED',
      IN_PROGRESS: 'SERVICE_STARTED',
      COMPLETED: 'SERVICE_COMPLETED',
      CANCELLED: 'BOOKING_CANCELLED',
      REJECTED: 'REQUEST_REJECTED',
    }[newStatus] || 'STATUS_CHANGED'
  }
  return {
    previousStatus,
    newStatus,
    userRole: record.userRole || updatedBy?.role || '',
    timestamp: record.timestamp || record.at || null,
    eventType,
    message: record.message || '',
    updatedBy: updatedBy && updatedBy.name
      ? { id: updatedBy._id, name: updatedBy.name, role: updatedBy.role || record.userRole || '' }
      : null,
  }
}

async function getTrackingData(req) {
  const ownerField = req.user.role === 'CUSTOMER' ? 'customerId' : 'workerId'
  const booking = await populateBooking(
    Booking.findOne({ _id: req.params.id, [ownerField]: req.user._id }),
  )
  if (!booking) return null

  const request = await ServiceRequest.findById(booking.serviceRequestId)
    .populate({ path: 'statusHistory.updatedBy', select: 'name role' })
  const timeline = [
    ...(request?.statusHistory || []).map((event) => historyEvent(event, 'request')),
    ...booking.statusHistory.map((event) => historyEvent(event, 'booking')),
  ]
  const proposal = booking.scheduleProposal
  if (proposal?.status && proposal.status !== 'NONE') {
    const proposedAt = proposal.proposedAt || null
    const hasProposalEvent = timeline.some((event) => (
      event.eventType === 'SCHEDULE_PROPOSED' &&
      (!proposedAt || new Date(event.timestamp).getTime() === new Date(proposedAt).getTime())
    ))
    if (!hasProposalEvent && proposal.proposedAt) {
      timeline.push({
        previousStatus: 'PENDING',
        newStatus: 'PENDING',
        userRole: 'WORKER',
        timestamp: proposal.proposedAt,
        eventType: 'SCHEDULE_PROPOSED',
        message: proposal.message || '',
        updatedBy: {
          name: proposal.proposedBy?.name || booking.workerId?.name || '',
          role: proposal.proposedBy?.role || 'WORKER',
        },
      })
    }
    if (proposal.resolvedAt && !timeline.some((event) => (
      ['SCHEDULE_APPROVED', 'SCHEDULE_REJECTED'].includes(event.eventType) &&
      new Date(event.timestamp).getTime() === new Date(proposal.resolvedAt).getTime()
    ))) {
      timeline.push({
        previousStatus: 'PENDING',
        newStatus: proposal.status === 'APPROVED' ? 'ACCEPTED' : 'PENDING',
        userRole: 'CUSTOMER',
        timestamp: proposal.resolvedAt,
        eventType: proposal.status === 'APPROVED' ? 'SCHEDULE_APPROVED' : 'SCHEDULE_REJECTED',
        message: '',
        updatedBy: {
          name: booking.customerId?.name || '',
          role: 'CUSTOMER',
        },
      })
    }
  }
  timeline.sort((left, right) => (
    new Date(left.timestamp || 0).getTime() - new Date(right.timestamp || 0).getTime()
  ))
  return { booking, timeline }
}

async function getBookingTracking(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid booking ID' })
    }
    const result = await getTrackingData(req)
    if (!result) {
      return res.status(404).json({ success: false, message: 'Booking not found' })
    }
    res.json({
      success: true,
      booking: result.booking,
      currentStatus: result.booking.status,
      timeline: result.timeline,
    })
  } catch (error) {
    next(error)
  }
}

async function getBookingHistory(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid booking ID' })
    }
    const result = await getTrackingData(req)
    if (!result) {
      return res.status(404).json({ success: false, message: 'Booking not found' })
    }
    res.json({ success: true, history: result.timeline })
  } catch (error) {
    next(error)
  }
}

async function approveSchedule(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid booking ID' })
    }
    const current = await Booking.findOne({
      _id: req.params.id,
      customerId: req.user._id,
      status: 'PENDING',
      'scheduleProposal.status': 'PENDING',
    })
    if (!current) {
      return res.status(409).json({
        success: false,
        message: 'There is no pending schedule proposal for this booking',
      })
    }

    const result = await withWorkerScheduleLock(current.workerId, async (profile) => {
      const request = await ServiceRequest.findOne({
        _id: current.serviceRequestId,
        customerId: req.user._id,
        status: 'PENDING',
      })
      if (!request) {
        return res.status(409).json({ success: false, message: 'The service request is no longer pending' })
      }
      const schedule = validateSchedule(
        current.scheduleProposal.date,
        current.scheduleProposal.startTime,
        current.scheduleProposal.endTime,
      )
      validateAvailability(profile, schedule)
      if (await findScheduleConflict(current.workerId, schedule, current._id)) {
        return res.status(409).json({
          success: false,
          code: 'SCHEDULE_CONFLICT',
          message: 'This proposed time is no longer available. Ask the worker to propose another time.',
        })
      }

      const booking = await Booking.findOneAndUpdate(
        {
          _id: current._id,
          customerId: req.user._id,
          status: 'PENDING',
          'scheduleProposal.status': 'PENDING',
        },
        {
          $set: {
            status: 'ACCEPTED',
            confirmedSchedule: schedule,
            'scheduleProposal.status': 'APPROVED',
            'scheduleProposal.resolvedAt': new Date(),
          },
          $push: {
            statusHistory: makeStatusHistory(
              req.user,
              'PENDING',
              'ACCEPTED',
              'Customer approved the proposed schedule',
              'SCHEDULE_APPROVED',
            ),
          },
        },
        { returnDocument: 'after', runValidators: true },
      )
      if (!booking) {
        return res.status(409).json({ success: false, message: 'The proposed schedule has already been updated' })
      }

      const updatedRequest = await ServiceRequest.findOneAndUpdate(
        { _id: request._id, customerId: req.user._id, status: 'PENDING' },
        {
          $set: { status: 'ACCEPTED', workerResponseMessage: current.scheduleProposal.message },
          $push: {
            statusHistory: {
              from: 'PENDING',
              to: 'ACCEPTED',
              updatedBy: req.user._id,
              message: 'Customer approved the proposed schedule',
            },
          },
        },
        { returnDocument: 'after' },
      )
      if (!updatedRequest) {
        await Booking.updateOne(
          { _id: booking._id, status: 'ACCEPTED' },
          {
            $set: {
              status: 'PENDING',
              confirmedSchedule: null,
              'scheduleProposal.status': 'PENDING',
              'scheduleProposal.resolvedAt': null,
            },
            $push: {
              statusHistory: makeStatusHistory(
                req.user,
                'ACCEPTED',
                'PENDING',
                'Schedule approval could not be completed; booking returned to pending',
              ),
            },
          },
        )
        return res.status(409).json({ success: false, message: 'The service request changed before approval' })
      }

      await createNotificationOnce({
        recipientId: booking.workerId,
        title: 'Schedule confirmed',
        message: `${req.user.name} approved your proposed time for ${booking.serviceTitle}`,
        type: 'SCHEDULE_APPROVED',
        relatedRequestId: booking.serviceRequestId,
        relatedBookingId: booking._id,
        dedupeKey: `schedule-approved:${booking._id}:${booking.scheduleProposal.proposedAt?.getTime() || ''}`,
      })
      const populated = await populateBooking(Booking.findById(booking._id))
      return res.json({ success: true, booking: populated })
    })
    return result
  } catch (error) {
    next(error)
  }
}

async function rejectSchedule(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid booking ID' })
    }
    const reason = String(req.body.reason || '').trim()
    const current = await Booking.findOne({
      _id: req.params.id,
      customerId: req.user._id,
      status: 'PENDING',
      'scheduleProposal.status': 'PENDING',
    }).select('workerId')
    if (!current) {
      return res.status(409).json({
        success: false,
        message: 'There is no pending schedule proposal for this booking',
      })
    }
    return await withWorkerScheduleLock(current.workerId, async () => {
      const booking = await Booking.findOneAndUpdate(
        {
          _id: req.params.id,
          customerId: req.user._id,
          status: 'PENDING',
          'scheduleProposal.status': 'PENDING',
        },
        {
          $set: {
            'scheduleProposal.status': 'REJECTED',
            'scheduleProposal.resolvedAt': new Date(),
          },
          $push: {
            statusHistory: makeStatusHistory(
              req.user,
              'PENDING',
              'PENDING',
              reason || 'Customer declined the proposed schedule',
              'SCHEDULE_REJECTED',
            ),
          },
        },
        { returnDocument: 'after' },
      )
      if (!booking) {
        return res.status(409).json({
          success: false,
          message: 'There is no pending schedule proposal for this booking',
        })
      }
      await createNotificationOnce({
        recipientId: booking.workerId,
        title: 'Schedule proposal declined',
        message: reason
          ? `${req.user.name} declined the proposed time: ${reason}`
          : `${req.user.name} declined the proposed time for ${booking.serviceTitle}`,
        type: 'SCHEDULE_REJECTED',
        relatedRequestId: booking.serviceRequestId,
        relatedBookingId: booking._id,
        dedupeKey: `schedule-rejected:${booking._id}:${booking.scheduleProposal.proposedAt?.getTime() || ''}`,
      })
      return res.json({ success: true, booking })
    }, { requireApproved: false })
  } catch (error) {
    next(error)
  }
}

async function startBooking(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid booking ID' })
    }
    const updated = await Booking.findOneAndUpdate(
      {
        _id: req.params.id,
        workerId: req.user._id,
        status: 'ACCEPTED',
        'cancellationRequest.status': { $ne: 'PENDING' },
      },
      {
        $set: { status: 'IN_PROGRESS' },
        $push: {
          statusHistory: makeStatusHistory(
            req.user,
            'ACCEPTED',
            'IN_PROGRESS',
            String(req.body.message || '').trim(),
            'SERVICE_STARTED',
          ),
        },
      },
      { returnDocument: 'after' },
    )
    if (!updated) {
      return res.status(409).json({
        success: false,
        message: 'Only accepted bookings without a pending cancellation request can be started',
      })
    }
    await createNotificationOnce({
      recipientId: updated.customerId,
      title: 'Service started',
      message: `${req.user.name} started ${updated.serviceTitle}`,
      type: 'BOOKING_STATUS_CHANGED',
      relatedRequestId: updated.serviceRequestId,
      relatedBookingId: updated._id,
      dedupeKey: `booking-started:${updated._id}`,
    })
    res.json({ success: true, booking: updated })
  } catch (error) {
    next(error)
  }
}

async function completeBooking(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid booking ID' })
    }
    const updated = await Booking.findOneAndUpdate(
      { _id: req.params.id, workerId: req.user._id, status: 'IN_PROGRESS' },
      {
        $set: { status: 'COMPLETED' },
        $push: {
          statusHistory: makeStatusHistory(
            req.user,
            'IN_PROGRESS',
            'COMPLETED',
            String(req.body.message || '').trim(),
            'SERVICE_COMPLETED',
          ),
        },
      },
      { returnDocument: 'after' },
    )
    if (!updated) {
      return res.status(409).json({ success: false, message: 'Only an in-progress booking can be completed' })
    }
    await Promise.all([
      createNotificationOnce({
        recipientId: updated.customerId,
        title: 'Service completed',
        message: `${req.user.name} marked ${updated.serviceTitle} complete`,
        type: 'BOOKING_STATUS_CHANGED',
        relatedRequestId: updated.serviceRequestId,
        relatedBookingId: updated._id,
        dedupeKey: `booking-completed:${updated._id}`,
      }),
      createNotificationOnce({
        recipientId: updated.customerId,
        title: 'Review your completed service',
        message: `Share feedback about ${updated.serviceTitle}.`,
        type: 'REVIEW_REMINDER',
        relatedRequestId: updated.serviceRequestId,
        relatedBookingId: updated._id,
        dedupeKey: `review-reminder:${updated._id}`,
      }),
    ])
    res.json({ success: true, booking: updated })
  } catch (error) {
    next(error)
  }
}

async function cancelBooking(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid booking ID' })
    }
    const reason = String(req.body.reason || '').trim()
    const current = await Booking.findById(req.params.id)
    if (!current ||
        (req.user.role === 'CUSTOMER' && !current.customerId.equals(req.user._id)) ||
        (req.user.role === 'WORKER' && !current.workerId.equals(req.user._id))) {
      return res.status(404).json({ success: false, message: 'Booking not found' })
    }

    if (req.user.role === 'CUSTOMER') {
      if (current.status !== 'ACCEPTED') {
        return res.status(409).json({
          success: false,
          message: 'Only an accepted booking can receive a cancellation request; cancel a pending service request instead',
        })
      }
      const booking = await Booking.findOneAndUpdate(
        {
          _id: current._id,
          customerId: req.user._id,
          status: 'ACCEPTED',
          'cancellationRequest.status': { $ne: 'PENDING' },
        },
        {
          $set: {
            'cancellationRequest.status': 'PENDING',
            'cancellationRequest.reason': reason,
            'cancellationRequest.requestedBy': req.user._id,
            'cancellationRequest.requestedAt': new Date(),
            'cancellationRequest.resolvedAt': null,
          },
          $push: {
            statusHistory: makeStatusHistory(
              req.user,
              'ACCEPTED',
              'ACCEPTED',
              reason || 'Customer requested booking cancellation',
              'CANCELLATION_REQUESTED',
            ),
          },
        },
        { returnDocument: 'after' },
      )
      if (!booking) {
        return res.status(409).json({ success: false, message: 'A cancellation request is already pending or the booking changed' })
      }
      await createNotificationOnce({
        recipientId: booking.workerId,
        title: 'Cancellation requested',
        message: `${req.user.name} requested cancellation of ${booking.serviceTitle}`,
        type: 'CANCELLATION_REQUESTED',
        relatedRequestId: booking.serviceRequestId,
        relatedBookingId: booking._id,
        dedupeKey: `cancellation-requested:${booking._id}:${booking.cancellationRequest.requestedAt?.getTime() || ''}`,
      })
      return res.json({ success: true, booking })
    }

    return await withWorkerScheduleLock(req.user._id, async () => {
      const latest = await Booking.findOne({
        _id: req.params.id,
        workerId: req.user._id,
      })
      if (!latest) return res.status(404).json({ success: false, message: 'Booking not found' })
      const decision = String(req.body.decision || '').toUpperCase()
      if (latest.cancellationRequest.status === 'PENDING') {
        if (!['APPROVE', 'REJECT'].includes(decision)) {
          return res.status(400).json({ success: false, message: 'Choose whether to approve or reject the cancellation request' })
        }
        if (decision === 'REJECT') {
          const booking = await Booking.findOneAndUpdate(
            { _id: latest._id, workerId: req.user._id, status: 'ACCEPTED', 'cancellationRequest.status': 'PENDING' },
            {
              $set: {
                'cancellationRequest.status': 'REJECTED',
                'cancellationRequest.resolvedAt': new Date(),
              },
              $push: {
                statusHistory: makeStatusHistory(
                  req.user,
                  'ACCEPTED',
                  'ACCEPTED',
                  'Worker declined the cancellation request',
                  'CANCELLATION_REJECTED',
                ),
              },
            },
            { returnDocument: 'after' },
          )
          if (!booking) return res.status(409).json({ success: false, message: 'The cancellation request has already been resolved' })
          await createNotificationOnce({
            recipientId: booking.customerId,
            title: 'Cancellation request declined',
            message: `${req.user.name} declined the cancellation request for ${booking.serviceTitle}`,
            type: 'CANCELLATION_UPDATED',
            relatedRequestId: booking.serviceRequestId,
            relatedBookingId: booking._id,
            dedupeKey: `cancellation-rejected:${booking._id}:${booking.cancellationRequest.requestedAt?.getTime() || ''}`,
          })
          return res.json({ success: true, booking })
        }

        const booking = await Booking.findOneAndUpdate(
          { _id: latest._id, workerId: req.user._id, status: 'ACCEPTED', 'cancellationRequest.status': 'PENDING' },
          {
            $set: {
              status: 'CANCELLED',
              cancellationReason: latest.cancellationRequest.reason || reason,
              'cancellationRequest.status': 'APPROVED',
              'cancellationRequest.resolvedAt': new Date(),
            },
            $push: {
              statusHistory: makeStatusHistory(
                req.user,
                'ACCEPTED',
                'CANCELLED',
                latest.cancellationRequest.reason || reason || 'Worker approved customer cancellation',
                'CANCELLATION_APPROVED',
              ),
            },
          },
          { returnDocument: 'after' },
        )
        if (!booking) return res.status(409).json({ success: false, message: 'The cancellation request has already been resolved' })
        await ServiceRequest.updateOne(
          { _id: booking.serviceRequestId, status: 'ACCEPTED' },
          {
            $set: { status: 'CANCELLED' },
            $push: {
              statusHistory: {
                from: 'ACCEPTED',
                to: 'CANCELLED',
                updatedBy: req.user._id,
                message: 'Worker approved customer cancellation',
              },
            },
          },
        )
        await createNotificationOnce({
          recipientId: booking.customerId,
          title: 'Booking cancelled',
          message: `${req.user.name} approved cancellation of ${booking.serviceTitle}`,
          type: 'CANCELLATION_UPDATED',
          relatedRequestId: booking.serviceRequestId,
          relatedBookingId: booking._id,
          dedupeKey: `cancellation-approved:${booking._id}:${latest.cancellationRequest.requestedAt?.getTime() || ''}`,
        })
        return res.json({ success: true, booking })
      }

      if (latest.status !== 'ACCEPTED') {
        return res.status(409).json({ success: false, message: 'Only an accepted booking can be cancelled by the worker' })
      }
      const booking = await Booking.findOneAndUpdate(
        {
          _id: latest._id,
          workerId: req.user._id,
          status: 'ACCEPTED',
          'cancellationRequest.status': { $ne: 'PENDING' },
        },
        {
          $set: { status: 'CANCELLED', cancellationReason: reason },
          $push: {
            statusHistory: makeStatusHistory(
              req.user,
              'ACCEPTED',
              'CANCELLED',
              reason || 'Cancelled by worker',
              'BOOKING_CANCELLED',
            ),
          },
        },
        { returnDocument: 'after' },
      )
      if (!booking) return res.status(409).json({ success: false, message: 'The booking has already been updated' })
      await ServiceRequest.updateOne(
        { _id: booking.serviceRequestId, status: 'ACCEPTED' },
        {
          $set: { status: 'CANCELLED' },
          $push: {
            statusHistory: {
              from: 'ACCEPTED',
              to: 'CANCELLED',
              updatedBy: req.user._id,
              message: reason || 'Cancelled by worker',
            },
          },
        },
      )
      await createNotificationOnce({
        recipientId: booking.customerId,
        title: 'Booking cancelled',
        message: `${req.user.name} cancelled ${booking.serviceTitle}`,
        type: 'CANCELLATION_UPDATED',
        relatedRequestId: booking.serviceRequestId,
        relatedBookingId: booking._id,
        dedupeKey: `booking-cancelled:${booking._id}`,
      })
      return res.json({ success: true, booking })
    })
  } catch (error) {
    next(error)
  }
}

module.exports = {
  approveSchedule,
  cancelBooking,
  completeBooking,
  getBooking,
  getBookingHistory,
  getBookingTracking,
  getCustomerBookings,
  getWorkerBookings,
  rejectSchedule,
  startBooking,
}
