const mongoose = require('mongoose')

const verificationDecisionSchema = new mongoose.Schema(
  {
    fromStatus: { type: String, enum: ['PENDING', 'APPROVED', 'REJECTED'], required: true },
    toStatus: { type: String, enum: ['APPROVED', 'REJECTED'], required: true },
    adminId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    reason: { type: String, trim: true, maxlength: 500, default: '' },
    decidedAt: { type: Date, default: Date.now },
  },
  { _id: true },
)

const workerProfileSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    skills: [{ type: String, trim: true, maxlength: 60 }],
    serviceCategories: [{ type: String, trim: true, maxlength: 100 }],
    serviceCategoryIds: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
    }],
    experience: { type: Number, min: 0, max: 80, required: true },
    description: { type: String, trim: true, required: true, maxlength: 2000 },
    previousExperience: { type: String, trim: true, maxlength: 3000, default: '' },
    verificationStatus: {
      type: String,
      enum: ['PENDING', 'APPROVED', 'REJECTED'],
      default: 'PENDING',
      index: true,
    },
    verificationReason: { type: String, trim: true, maxlength: 500, default: '' },
    verificationHistory: { type: [verificationDecisionSchema], default: [] },
    verificationDocuments: [{ type: String }],
    profileImage: { type: String, default: '' },
    serviceLocation: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      label: { type: String, trim: true, maxlength: 200, default: '' },
      city: { type: String, trim: true, maxlength: 100, default: '' },
      cityNormalized: { type: String, trim: true, maxlength: 100, default: '', index: true },
      area: { type: String, trim: true, maxlength: 150, default: '' },
      areaNormalized: { type: String, trim: true, maxlength: 150, default: '', index: true },
      areas: [{ type: String, trim: true, maxlength: 150 }],
      areasNormalized: [{ type: String, trim: true, maxlength: 150 }],
      coordinates: {
        type: [Number],
        default: [],
        validate: {
          validator: (coordinates) => coordinates.length === 0 || coordinates.length === 2,
          message: 'Service location coordinates must be longitude and latitude',
        },
      },
    },
    availability: {
      status: { type: String, enum: ['AVAILABLE', 'UNAVAILABLE'], default: 'AVAILABLE' },
      weekdays: [{
        type: String,
        enum: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
      }],
      startTime: { type: String, default: '' },
      endTime: { type: String, default: '' },
    },
    scheduleLock: {
      token: { type: String, default: '', select: false },
      lockedUntil: { type: Date, default: () => new Date(0), select: false },
    },
  },
  { timestamps: true },
)

workerProfileSchema.index({
  verificationStatus: 1,
  serviceCategoryIds: 1,
  'availability.status': 1,
})

workerProfileSchema.pre('validate', function normalizeServiceLocation() {
  const normalize = (value) => String(value || '').normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase()
  this.serviceLocation.cityNormalized = normalize(this.serviceLocation.city)
  this.serviceLocation.areaNormalized = normalize(this.serviceLocation.area)
  this.serviceLocation.areasNormalized = this.serviceLocation.areas.map(normalize).filter(Boolean)
})

module.exports =
  mongoose.models.WorkerProfile ||
  mongoose.model('WorkerProfile', workerProfileSchema)
