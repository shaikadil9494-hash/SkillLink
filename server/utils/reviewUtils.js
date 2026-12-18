const mongoose = require('mongoose')
const Review = require('../models/Review')

const ratingFields = [
  'overallRating',
  'serviceQuality',
  'professionalism',
  'communication',
  'punctuality',
]

function emptyRatingSummary() {
  return {
    averageOverallRating: 0,
    averageServiceQuality: 0,
    averageProfessionalism: 0,
    averageCommunication: 0,
    averagePunctuality: 0,
    totalReviews: 0,
    ratingDistribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
  }
}

function roundRating(value) {
  return Math.round((value || 0) * 10) / 10
}

function formatSummary(row) {
  if (!row) return emptyRatingSummary()
  return {
    averageOverallRating: roundRating(row.averageOverallRating),
    averageServiceQuality: roundRating(row.averageServiceQuality),
    averageProfessionalism: roundRating(row.averageProfessionalism),
    averageCommunication: roundRating(row.averageCommunication),
    averagePunctuality: roundRating(row.averagePunctuality),
    totalReviews: row.totalReviews || 0,
    ratingDistribution: {
      1: row.rating1 || 0,
      2: row.rating2 || 0,
      3: row.rating3 || 0,
      4: row.rating4 || 0,
      5: row.rating5 || 0,
    },
  }
}

async function getRatingSummaries(workerIds) {
  const ids = [...new Set(workerIds.map((id) => String(id)))]
    .filter((id) => mongoose.isValidObjectId(id))
    .map((id) => new mongoose.Types.ObjectId(id))
  if (!ids.length) return new Map()

  const averages = {}
  for (const field of ratingFields) {
    averages[`average${field[0].toUpperCase()}${field.slice(1)}`] = { $avg: `$${field}` }
  }
  const ratingCounts = {}
  for (let rating = 1; rating <= 5; rating += 1) {
    ratingCounts[`rating${rating}`] = {
      $sum: { $cond: [{ $eq: ['$overallRating', rating] }, 1, 0] },
    }
  }

  const rows = await Review.aggregate([
    { $match: { workerId: { $in: ids }, isVisible: true } },
    {
      $group: {
        _id: '$workerId',
        totalReviews: { $sum: 1 },
        ...averages,
        ...ratingCounts,
      },
    },
  ])
  return new Map(rows.map((row) => [row._id.toString(), formatSummary(row)]))
}

async function getRatingSummary(workerId) {
  const summaries = await getRatingSummaries([workerId])
  return summaries.get(workerId.toString()) || emptyRatingSummary()
}

module.exports = { emptyRatingSummary, getRatingSummaries, getRatingSummary }
