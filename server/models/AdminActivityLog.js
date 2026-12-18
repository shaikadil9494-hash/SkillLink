const mongoose = require('mongoose')

const adminActivityLogSchema = new mongoose.Schema(
  {
    adminId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    action: {
      type: String,
      required: true,
      enum: [
        'WORKER_APPROVED',
        'WORKER_REJECTED',
        'CUSTOMER_ACTIVATED',
        'CUSTOMER_DEACTIVATED',
        'WORKER_ACTIVATED',
        'WORKER_DEACTIVATED',
        'CATEGORY_CREATED',
        'CATEGORY_UPDATED',
        'CATEGORY_ACTIVATED',
        'CATEGORY_DEACTIVATED',
        'REVIEW_HIDDEN',
        'REVIEW_RESTORED',
      ],
      index: true,
    },
    entityType: {
      type: String,
      required: true,
      enum: ['CUSTOMER', 'WORKER', 'WORKER_PROFILE', 'CATEGORY', 'REVIEW'],
    },
    entityId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    description: { type: String, required: true, trim: true, maxlength: 500 },
    previousValue: { type: mongoose.Schema.Types.Mixed },
    newValue: { type: mongoose.Schema.Types.Mixed },
    reason: { type: String, trim: true, maxlength: 500, default: '' },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
)

adminActivityLogSchema.index({ createdAt: -1, _id: -1 })

module.exports =
  mongoose.models.AdminActivityLog ||
  mongoose.model('AdminActivityLog', adminActivityLogSchema)
