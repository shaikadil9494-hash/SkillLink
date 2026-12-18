const mongoose = require('mongoose')

const scheduleSchema = new mongoose.Schema(
  {
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    startTime: { type: String, required: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ },
    endTime: { type: String, required: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ },
  },
  { _id: false },
)

const statusHistorySchema = new mongoose.Schema(
  {
    previousStatus: {
      type: String,
      enum: ['PENDING', 'ACCEPTED', 'REJECTED', 'CANCELLED', 'IN_PROGRESS', 'COMPLETED', null],
    },
    newStatus: {
      type: String,
      enum: ['PENDING', 'ACCEPTED', 'REJECTED', 'CANCELLED', 'IN_PROGRESS', 'COMPLETED', null],
    },
    userRole: { type: String, enum: ['CUSTOMER', 'WORKER', 'ADMIN'] },
    timestamp: { type: Date },
    eventType: {
      type: String,
      enum: [
        'STATUS_CHANGED',
        'REQUEST_REJECTED',
        'REQUEST_CANCELLED',
        'BOOKING_CONFIRMED',
        'SCHEDULE_PROPOSED',
        'SCHEDULE_APPROVED',
        'SCHEDULE_REJECTED',
        'SERVICE_STARTED',
        'SERVICE_COMPLETED',
        'BOOKING_CANCELLED',
        'CANCELLATION_REQUESTED',
        'CANCELLATION_APPROVED',
        'CANCELLATION_REJECTED',
      ],
    },
    from: {
      type: String,
      enum: ['PENDING', 'ACCEPTED', 'REJECTED', 'CANCELLED', 'IN_PROGRESS', 'COMPLETED', null],
      default: null,
    },
    to: {
      type: String,
      enum: ['PENDING', 'ACCEPTED', 'REJECTED', 'CANCELLED', 'IN_PROGRESS', 'COMPLETED'],
      required: true,
    },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    message: { type: String, trim: true, maxlength: 1000, default: '' },
    at: { type: Date, default: Date.now },
  },
  { _id: false },
)

const scheduleProposalSchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: ['NONE', 'PENDING', 'APPROVED', 'REJECTED'],
      default: 'NONE',
    },
    date: { type: String, default: '' },
    startTime: { type: String, default: '' },
    endTime: { type: String, default: '' },
    message: { type: String, trim: true, maxlength: 1000, default: '' },
    proposedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    proposedAt: { type: Date, default: null },
    resolvedAt: { type: Date, default: null },
  },
  { _id: false },
)

const cancellationRequestSchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: ['NONE', 'PENDING', 'APPROVED', 'REJECTED'],
      default: 'NONE',
    },
    reason: { type: String, trim: true, maxlength: 500, default: '' },
    requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    requestedAt: { type: Date, default: null },
    resolvedAt: { type: Date, default: null },
  },
  { _id: false },
)

const bookingSchema = new mongoose.Schema(
  {
    serviceRequestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ServiceRequest',
      required: true,
      unique: true,
      index: true,
    },
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    workerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    workerProfileId: { type: mongoose.Schema.Types.ObjectId, ref: 'WorkerProfile', required: true },
    categoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true },
    serviceTitle: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, required: true, trim: true, maxlength: 3000 },
    preferredSchedule: { type: scheduleSchema, required: true },
    confirmedSchedule: { type: scheduleSchema, default: null },
    serviceAddress: { type: String, required: true, trim: true, maxlength: 300 },
    city: { type: String, required: true, trim: true, maxlength: 100 },
    area: { type: String, required: true, trim: true, maxlength: 150 },
    pincode: { type: String, required: true, trim: true, maxlength: 12 },
    additionalInstructions: { type: String, trim: true, maxlength: 2000, default: '' },
    status: {
      type: String,
      enum: ['PENDING', 'ACCEPTED', 'REJECTED', 'CANCELLED', 'IN_PROGRESS', 'COMPLETED'],
      required: true,
      index: true,
    },
    scheduleProposal: { type: scheduleProposalSchema, default: () => ({}) },
    cancellationRequest: { type: cancellationRequestSchema, default: () => ({}) },
    cancellationReason: { type: String, trim: true, maxlength: 500, default: '' },
    statusHistory: { type: [statusHistorySchema], default: [] },
  },
  { timestamps: true },
)

bookingSchema.index({ workerId: 1, status: 1, 'confirmedSchedule.date': 1 })
bookingSchema.index({ customerId: 1, status: 1, createdAt: -1 })

module.exports = mongoose.models.Booking || mongoose.model('Booking', bookingSchema)
