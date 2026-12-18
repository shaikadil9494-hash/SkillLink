require('dotenv').config()

const mongoose = require('mongoose')
const Booking = require('../models/Booking')

function inferEventType(entry) {
  if (entry.to === 'ACCEPTED') {
    return String(entry.message || '').toLowerCase().includes('proposed')
      ? 'SCHEDULE_APPROVED'
      : 'BOOKING_CONFIRMED'
  }
  return {
    IN_PROGRESS: 'SERVICE_STARTED',
    COMPLETED: 'SERVICE_COMPLETED',
    CANCELLED: 'BOOKING_CANCELLED',
    REJECTED: 'REQUEST_REJECTED',
  }[entry.to] || 'STATUS_CHANGED'
}

async function migrate() {
  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI must be configured before migrating booking history')
  }
  await mongoose.connect(process.env.MONGODB_URI)
  let migratedBookings = 0
  let migratedEvents = 0

  try {
    const cursor = Booking.find({ statusHistory: { $exists: true, $ne: [] } })
      .select('statusHistory createdAt updatedAt')
      .populate({ path: 'statusHistory.updatedBy', select: 'role' })
      .cursor()

    for await (const booking of cursor) {
      let bookingChanged = false
      for (const event of booking.statusHistory) {
        let eventChanged = false
        if (event.previousStatus === undefined) {
          event.previousStatus = event.from ?? null
          eventChanged = true
        }
        if (event.newStatus === undefined) {
          event.newStatus = event.to ?? null
          eventChanged = true
        }
        if (!event.userRole && event.updatedBy?.role) {
          event.userRole = event.updatedBy.role
          eventChanged = true
        }
        if (!event.timestamp) {
          event.timestamp = event.at || booking.createdAt || booking.updatedAt
          eventChanged = true
        }
        if (!event.eventType) {
          event.eventType = inferEventType(event)
          eventChanged = true
        }
        if (eventChanged) {
          migratedEvents += 1
          bookingChanged = true
        }
      }
      if (bookingChanged) {
        booking.markModified('statusHistory')
        await booking.save()
        migratedBookings += 1
      }
    }

    console.info(`Migrated ${migratedEvents} booking history events across ${migratedBookings} bookings.`)
  } finally {
    await mongoose.disconnect()
  }
}

migrate().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
