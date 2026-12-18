const mongoose = require('mongoose')
const Category = require('../models/Category')

function normalizeText(value) {
  return String(value || '').normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase()
}

async function resolveActiveCategories(values) {
  const requested = [...new Set((Array.isArray(values) ? values : [values])
    .map((value) => String(value).trim())
    .filter(Boolean))]

  if (requested.length === 0 || requested.length > 10) {
    const error = new Error('Select between 1 and 10 service categories')
    error.status = 400
    throw error
  }

  const ids = requested
    .filter((value) => mongoose.isValidObjectId(value))
    .map((value) => value.toLowerCase())
  const names = requested
    .filter((value) => !mongoose.isValidObjectId(value))
    .map(normalizeText)
  const categories = await Category.find({
    isActive: true,
    $or: [
      ...(ids.length ? [{ _id: { $in: ids } }] : []),
      ...(names.length ? [{ nameNormalized: { $in: names } }] : []),
    ],
  })

  const byId = new Map(categories.map((category) => [category._id.toString(), category]))
  const byName = new Map(categories.map((category) => [normalizeText(category.categoryName), category]))
  const selected = requested.map((value) => (
    mongoose.isValidObjectId(value) ? byId.get(value.toLowerCase()) : byName.get(normalizeText(value))
  ))

  if (selected.some((category) => !category)) {
    const error = new Error('One or more selected service categories are invalid or inactive')
    error.status = 400
    throw error
  }

  return [...new Map(selected.map((category) => [category._id.toString(), category])).values()]
}

module.exports = { normalizeText, resolveActiveCategories }
