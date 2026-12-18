const crypto = require('crypto')
const Booking = require('../models/Booking')
const WorkerProfile = require('../models/WorkerProfile')

const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const activeBookingStatuses = ['ACCEPTED', 'IN_PROGRESS']

function createError(message, status = 400) {
  const error = new Error(message)
  error.status = status
  return error
}

function makeStatusHistory(user, previousStatus, newStatus, message, eventType = 'STATUS_CHANGED') {
  const timestamp = new Date()
  return {
    previousStatus,
    newStatus,
    updatedBy: user._id,
    userRole: user.role,
    message,
    timestamp,
    eventType,
    from: previousStatus,
    to: newStatus,
    at: timestamp,
  }
}

function validateSchedule(date, startTime, endTime) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) {
    throw createError('Choose a valid service date')
  }
  const dateValue = new Date(`${date}T00:00:00.000Z`)
  if (!Number.isFinite(dateValue.getTime()) || dateValue.toISOString().slice(0, 10) !== date) {
    throw createError('Choose a valid service date')
  }
  if (date < new Date().toISOString().slice(0, 10)) {
    throw createError('Service date cannot be in the past')
  }
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime || '') ||
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(endTime || '') ||
      endTime <= startTime) {
    throw createError('Choose a valid service start and end time')
  }
  return { date, startTime, endTime }
}

function validateAvailability(profile, schedule) {
  const availability = profile.availability
  if (availability.status !== 'AVAILABLE') {
    throw createError('This worker is not currently accepting service requests', 409)
  }

  if (availability.weekdays.length) {
    const weekday = dayNames[new Date(`${schedule.date}T00:00:00.000Z`).getUTCDay()]
    if (!availability.weekdays.includes(weekday)) {
      throw createError('The selected date is outside this worker’s available days', 409)
    }
  }

  if (availability.startTime && availability.endTime &&
      (schedule.startTime < availability.startTime || schedule.endTime > availability.endTime)) {
    throw createError('The selected time is outside this worker’s working hours', 409)
  }
}

async function withWorkerScheduleLock(workerId, operation, { requireApproved = true } = {}) {
  const now = new Date()
  const token = crypto.randomUUID()
  const profile = await WorkerProfile.findOneAndUpdate(
    {
      userId: workerId,
      ...(requireApproved ? { verificationStatus: 'APPROVED' } : {}),
      $or: [
        { 'scheduleLock.lockedUntil': { $lte: now } },
        { 'scheduleLock.lockedUntil': { $exists: false } },
      ],
    },
    {
      $set: {
        'scheduleLock.token': token,
        'scheduleLock.lockedUntil': new Date(now.getTime() + 120000),
      },
    },
    { returnDocument: 'after' },
  ).select('+scheduleLock')

  if (!profile) {
    const existing = await WorkerProfile.findOne({ userId: workerId }).select('verificationStatus')
    if (!existing) throw createError('Worker profile not found', 404)
    if (requireApproved && existing.verificationStatus !== 'APPROVED') {
      throw createError('Worker verification is required for booking actions', 403)
    }
    throw createError('Another schedule update is in progress. Please retry.', 409)
  }

  try {
    return await operation(profile)
  } finally {
    await WorkerProfile.updateOne(
      { userId: workerId, 'scheduleLock.token': token },
      {
        $set: {
          'scheduleLock.token': '',
          'scheduleLock.lockedUntil': new Date(0),
        },
      },
    )
  }
}

async function findScheduleConflict(workerId, schedule, excludeBookingId) {
  const filter = {
    workerId,
    status: { $in: activeBookingStatuses },
    'confirmedSchedule.date': schedule.date,
    ...(excludeBookingId ? { _id: { $ne: excludeBookingId } } : {}),
  }
  const bookings = await Booking.find(filter).select('confirmedSchedule')
  return bookings.some((booking) => (
    schedule.startTime < booking.confirmedSchedule.endTime &&
    schedule.endTime > booking.confirmedSchedule.startTime
  ))
}

module.exports = {
  createError,
  findScheduleConflict,
  makeStatusHistory,
  validateAvailability,
  validateSchedule,
  withWorkerScheduleLock,
}
