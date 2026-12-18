const mongoose = require('mongoose')

const statusHistorySchema = new mongoose.Schema(
  {
    from: { type: String, enum: ['PENDING', 'ACCEPTED', 'REJECTED', 'CANCELLED', null], default: null },
    to: { type: String, enum: ['PENDING', 'ACCEPTED', 'REJECTED', 'CANCELLED'], required: true },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    message: { type: String, trim: true, maxlength: 1000, default: '' },
    at: { type: Date, default: Date.now },
  },
  { _id: false },
)

const serviceRequestSchema = new mongoose.Schema(
  {
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    workerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    workerProfileId: { type: mongoose.Schema.Types.ObjectId, ref: 'WorkerProfile', required: true },
    categoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true },
    serviceTitle: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, required: true, trim: true, maxlength: 3000 },
    preferredDate: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    preferredTime: { type: String, required: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ },
    preferredEndTime: { type: String, required: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ },
    serviceAddress: { type: String, required: true, trim: true, maxlength: 300 },
    city: { type: String, required: true, trim: true, maxlength: 100 },
    area: { type: String, required: true, trim: true, maxlength: 150 },
    pincode: { type: String, required: true, trim: true, maxlength: 12 },
    additionalInstructions: { type: String, trim: true, maxlength: 2000, default: '' },
    idempotencyKey: { type: String, required: true, trim: true, maxlength: 100 },
    status: {
      type: String,
      enum: ['PENDING', 'ACCEPTED', 'REJECTED', 'CANCELLED'],
      default: 'PENDING',
      index: true,
    },
    workerResponseMessage: { type: String, trim: true, maxlength: 1000, default: '' },
    rejectionReason: { type: String, trim: true, maxlength: 500, default: '' },
    bookingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', default: null },
    statusHistory: { type: [statusHistorySchema], default: [] },
  },
  { timestamps: true },
)

serviceRequestSchema.index({ workerId: 1, status: 1, createdAt: -1 })
serviceRequestSchema.index({ customerId: 1, createdAt: -1 })
serviceRequestSchema.index(
  { customerId: 1, idempotencyKey: 1 },
  { unique: true },
)

module.exports =
  mongoose.models.ServiceRequest || mongoose.model('ServiceRequest', serviceRequestSchema)
