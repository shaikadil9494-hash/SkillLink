require('dotenv').config()

const mongoose = require('mongoose')
const Review = require('../models/Review')

const obsoleteIndexes = [
  'booking_1',
  'worker_1',
  'worker_1_isHidden_1_createdAt_-1',
  'isHidden_1',
]

async function migrate() {
  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI must be configured before migrating review indexes')
  }
  await mongoose.connect(process.env.MONGODB_URI)
  try {
    const legacyDocuments = await Review.collection.countDocuments({
      bookingId: { $exists: false },
    })
    if (legacyDocuments) {
      throw new Error(
        `Found ${legacyDocuments} legacy reviews without bookingId; migrate or back up those records before updating review indexes.`,
      )
    }

    const indexes = await Review.collection.indexes()
    const indexNames = new Set(indexes.map((index) => index.name))
    for (const indexName of obsoleteIndexes) {
      if (indexNames.has(indexName)) {
        await Review.collection.dropIndex(indexName)
      }
    }
    await Review.createIndexes()
    console.info('Review indexes now match the booking-linked review model.')
  } finally {
    await mongoose.disconnect()
  }
}

migrate().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
