const AdminActivityLog = require('../models/AdminActivityLog')

const sensitiveField = /(password|token|secret|authorization|cookie)/i

function safeValue(value) {
  if (Array.isArray(value)) return value.map(safeValue)
  if (value && typeof value === 'object') {
    if (value instanceof Date) return value
    if (value._bsontype === 'ObjectId') return value.toString()
    return Object.fromEntries(
      Object.entries(value)
        .filter(([key]) => !sensitiveField.test(key))
        .map(([key, item]) => [key, safeValue(item)]),
    )
  }
  return value
}

function logAdminActivity(activity) {
  return AdminActivityLog.create({
    ...activity,
    previousValue: safeValue(activity.previousValue),
    newValue: safeValue(activity.newValue),
  })
}

module.exports = { logAdminActivity }
