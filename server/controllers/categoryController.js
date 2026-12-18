const mongoose = require('mongoose')
const Category = require('../models/Category')
const User = require('../models/User')
const WorkerProfile = require('../models/WorkerProfile')
const { logAdminActivity } = require('../utils/adminActivity')

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function normalizeQuery(value) {
  return String(value || '').trim().replace(/\s+/g, ' ')
}

async function workerCountsByCategory() {
  const counts = await WorkerProfile.aggregate([
    {
      $match: {
        verificationStatus: 'APPROVED',
        description: { $type: 'string', $ne: '' },
        'serviceLocation.city': { $type: 'string', $ne: '' },
        serviceCategoryIds: { $exists: true, $ne: [] },
      },
    },
    {
      $lookup: {
        from: User.collection.name,
        localField: 'userId',
        foreignField: '_id',
        as: 'worker',
      },
    },
    { $unwind: '$worker' },
    { $match: { 'worker.role': 'WORKER', 'worker.isActive': true } },
    { $unwind: '$serviceCategoryIds' },
    {
      $lookup: {
        from: Category.collection.name,
        localField: 'serviceCategoryIds',
        foreignField: '_id',
        as: 'category',
      },
    },
    { $unwind: '$category' },
    { $match: { 'category.isActive': true } },
    { $group: { _id: '$serviceCategoryIds', count: { $sum: 1 } } },
  ])
  return new Map(counts.map((item) => [item._id.toString(), item.count]))
}

async function listCategories(req, res, next) {
  try {
    const includeInactive = req.query.includeInactive === 'true'
    const filter = includeInactive ? {} : { isActive: true }
    if (req.query.search) {
      filter.categoryName = { $regex: escapeRegex(normalizeQuery(req.query.search)), $options: 'i' }
    }

    const [categories, workerCounts] = await Promise.all([
      Category.find(filter).sort({ categoryName: 1 }).lean(),
      workerCountsByCategory(),
    ])
    res.json({
      success: true,
      categories: categories.map((category) => ({
        ...category,
        workerCount: workerCounts.get(category._id.toString()) || 0,
      })),
    })
  } catch (error) {
    next(error)
  }
}

async function getCategory(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid category ID' })
    }
    const category = await Category.findById(req.params.id).lean()
    if (!category || (!category.isActive && req.user?.role !== 'ADMIN')) {
      return res.status(404).json({ success: false, message: 'Category not found' })
    }
    res.json({ success: true, category })
  } catch (error) {
    next(error)
  }
}

async function createCategory(req, res, next) {
  try {
    const category = await Category.create({
      categoryName: req.body.categoryName,
      description: req.body.description || '',
      categoryImage: req.body.categoryImage || '',
      isActive: req.body.isActive === undefined ? true : req.body.isActive,
    })
    await logAdminActivity({
      adminId: req.user._id,
      action: 'CATEGORY_CREATED',
      entityType: 'CATEGORY',
      entityId: category._id,
      description: `Service category "${category.categoryName}" was created.`,
      newValue: {
        categoryName: category.categoryName,
        description: category.description,
        categoryImage: category.categoryImage,
        isActive: category.isActive,
      },
    })
    res.status(201).json({ success: true, category })
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ success: false, message: 'A category with this name already exists' })
    }
    next(error)
  }
}

async function updateCategory(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid category ID' })
    }
    const category = await Category.findById(req.params.id)
    if (!category) {
      return res.status(404).json({ success: false, message: 'Category not found' })
    }

    const previousValue = {
      categoryName: category.categoryName,
      description: category.description,
      categoryImage: category.categoryImage,
    }
    for (const field of ['categoryName', 'description', 'categoryImage']) {
      if (req.body[field] !== undefined) category[field] = req.body[field]
    }
    await category.save()
    await logAdminActivity({
      adminId: req.user._id,
      action: 'CATEGORY_UPDATED',
      entityType: 'CATEGORY',
      entityId: category._id,
      description: `Service category "${category.categoryName}" was updated.`,
      previousValue,
      newValue: {
        categoryName: category.categoryName,
        description: category.description,
        categoryImage: category.categoryImage,
      },
    })
    res.json({ success: true, category })
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ success: false, message: 'A category with this name already exists' })
    }
    next(error)
  }
}

async function setCategoryStatus(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid category ID' })
    }
    const category = await Category.findById(req.params.id)
    if (!category) {
      return res.status(404).json({ success: false, message: 'Category not found' })
    }
    const previousStatus = category.isActive
    category.isActive = req.body.isActive
    if (previousStatus !== category.isActive) {
      await category.save()
      await logAdminActivity({
        adminId: req.user._id,
        action: category.isActive ? 'CATEGORY_ACTIVATED' : 'CATEGORY_DEACTIVATED',
        entityType: 'CATEGORY',
        entityId: category._id,
        description: `Service category "${category.categoryName}" was ${category.isActive ? 'activated' : 'deactivated'}.`,
        previousValue: { isActive: previousStatus },
        newValue: { isActive: category.isActive },
      })
    }
    res.json({ success: true, category })
  } catch (error) {
    next(error)
  }
}

module.exports = {
  createCategory,
  getCategory,
  listCategories,
  setCategoryStatus,
  updateCategory,
}
