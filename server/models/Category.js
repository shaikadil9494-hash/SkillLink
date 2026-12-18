const mongoose = require('mongoose')

const categorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
      unique: true,
      select: false,
    },
    categoryName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    nameNormalized: {
      type: String,
      required: true,
      unique: true,
      sparse: true,
      select: false,
    },
    description: { type: String, trim: true, maxlength: 1000, default: '' },
    categoryImage: { type: String, trim: true, maxlength: 500, default: '' },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
)

categorySchema.pre('validate', function normalizeCategoryName() {
  const submittedName = this.categoryName || this.name
  if (submittedName) {
    this.categoryName = submittedName.trim().replace(/\s+/g, ' ')
    this.name = this.categoryName
    this.nameNormalized = this.categoryName.normalize('NFKC').toLowerCase()
  }
})

module.exports =
  mongoose.models.Category || mongoose.model('Category', categorySchema)
