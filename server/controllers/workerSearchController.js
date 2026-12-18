const fs = require('fs')
const path = require('path')
const mongoose = require('mongoose')
const Category = require('../models/Category')
const User = require('../models/User')
const WorkerProfile = require('../models/WorkerProfile')
const { profileImageDirectory } = require('../middleware/uploadMiddleware')
const { normalizeText } = require('../utils/serviceCategories')
const { emptyRatingSummary, getRatingSummaries, getRatingSummary } = require('../utils/reviewUtils')

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function queryRegex(value) {
  return new RegExp(escapeRegex(normalizeText(value)), 'i')
}

function publicWorker(profile) {
  const user = profile.userId
  const categories = (profile.serviceCategoryIds || []).filter(Boolean)
  return {
    id: user._id.toString(),
    name: user.name,
    profileImageUrl: profile.profileImage
      ? `/api/workers/${user._id}/profile-image`
      : '',
    serviceCategories: categories.map((category) => ({
      id: category._id.toString(),
      name: category.categoryName,
      image: category.categoryImage,
    })),
    skills: profile.skills,
    experience: profile.experience,
    description: profile.description,
    serviceLocation: {
      city: profile.serviceLocation.city,
      area: profile.serviceLocation.area,
      areas: profile.serviceLocation.areas,
    },
    availability: profile.availability,
  }
}

async function getActiveCategoryIds(categoryId) {
  if (!categoryId) return null
  if (!mongoose.isValidObjectId(categoryId)) {
    const error = new Error('Invalid service category ID')
    error.status = 400
    throw error
  }
  const category = await Category.findOne({ _id: categoryId, isActive: true }).select('_id')
  return category ? [category._id] : []
}

async function runWorkerSearch(req, res, next, categoryOverride) {
  try {
    const {
      q,
      name,
      categoryId: requestedCategoryId,
      city,
      area,
      skill,
      minExperience,
      maxExperience,
      availability,
      sort = 'nameAsc',
    } = req.query
    const categoryId = categoryOverride || requestedCategoryId
    const page = Number(req.query.page || 1)
    const limit = Number(req.query.limit || 12)

    if (minExperience !== undefined && maxExperience !== undefined &&
        Number(minExperience) > Number(maxExperience)) {
      return res.status(400).json({
        success: false,
        message: 'Minimum experience cannot exceed maximum experience',
      })
    }

    const categoryIds = await getActiveCategoryIds(categoryId)
    if (categoryIds && categoryIds.length === 0) {
      return res.json({ success: true, workers: [], pagination: { page, limit, total: 0, pages: 0 } })
    }

    const profileMatch = {
      verificationStatus: 'APPROVED',
      description: { $type: 'string', $ne: '' },
      'serviceLocation.city': { $type: 'string', $ne: '' },
      serviceCategoryIds: { $exists: true, $ne: [] },
    }
    if (categoryIds) profileMatch.serviceCategoryIds = { $in: categoryIds }
    if (skill) profileMatch.skills = queryRegex(skill)
    if (city) {
      const matcher = queryRegex(city)
      profileMatch.$and = [
        ...(profileMatch.$and || []),
        { $or: [
          { 'serviceLocation.cityNormalized': matcher },
          { 'serviceLocation.city': matcher },
        ] },
      ]
    }
    if (area) {
      const matcher = queryRegex(area)
      profileMatch.$and = [
        ...(profileMatch.$and || []),
        { $or: [
          { 'serviceLocation.areaNormalized': matcher },
          { 'serviceLocation.area': matcher },
          { 'serviceLocation.areasNormalized': matcher },
          { 'serviceLocation.areas': matcher },
          { 'serviceLocation.label': matcher },
        ] },
      ]
    }
    if (minExperience !== undefined || maxExperience !== undefined) {
      profileMatch.experience = {}
      if (minExperience !== undefined) profileMatch.experience.$gte = Number(minExperience)
      if (maxExperience !== undefined) profileMatch.experience.$lte = Number(maxExperience)
    }
    if (availability) profileMatch['availability.status'] = availability

    const nameFilter = name ? { 'user.name': queryRegex(name) } : {}
    const textFilter = q
      ? {
          $or: [
            { 'user.name': queryRegex(q) },
            { description: queryRegex(q) },
            { skills: queryRegex(q) },
            { 'serviceLocation.cityNormalized': queryRegex(q) },
            { 'serviceLocation.city': queryRegex(q) },
            { 'serviceLocation.areaNormalized': queryRegex(q) },
            { 'serviceLocation.area': queryRegex(q) },
            { 'serviceLocation.areasNormalized': queryRegex(q) },
            { 'serviceLocation.areas': queryRegex(q) },
            { 'serviceLocation.label': queryRegex(q) },
            { 'categories.categoryName': queryRegex(q) },
          ],
        }
      : {}

    const sortBy = sort === 'experienceAsc'
      ? { experience: 1, _id: 1 }
      : sort === 'experienceDesc'
        ? { experience: -1, _id: 1 }
        : { 'user.name': 1, _id: 1 }

    const pipeline = [
      { $match: profileMatch },
      {
        $lookup: {
          from: Category.collection.name,
          let: { categoryIds: '$serviceCategoryIds' },
          pipeline: [
            { $match: { isActive: true, $expr: { $in: ['$_id', '$$categoryIds'] } } },
            { $project: { categoryName: 1, categoryImage: 1 } },
          ],
          as: 'categories',
        },
      },
      { $match: { 'categories.0': { $exists: true } } },
      {
        $lookup: {
          from: User.collection.name,
          localField: 'userId',
          foreignField: '_id',
          pipeline: [
            { $match: { role: 'WORKER', isActive: true } },
            { $project: { name: 1 } },
          ],
          as: 'user',
        },
      },
      { $unwind: '$user' },
      ...(Object.keys(nameFilter).length ? [{ $match: nameFilter }] : []),
      ...(Object.keys(textFilter).length ? [{ $match: textFilter }] : []),
      {
        $facet: {
          workers: [
            { $sort: sortBy },
            { $skip: (page - 1) * limit },
            { $limit: limit },
            {
              $project: {
                _id: 0,
                id: '$user._id',
                name: '$user.name',
                profileImageUrl: {
                  $cond: [
                    { $gt: [{ $strLenCP: { $ifNull: ['$profileImage', ''] } }, 0] },
                    { $concat: ['/api/workers/', { $toString: '$user._id' }, '/profile-image'] },
                    '',
                  ],
                },
                serviceCategories: {
                  $map: {
                    input: '$categories',
                    as: 'category',
                    in: {
                      id: { $toString: '$$category._id' },
                      name: '$$category.categoryName',
                      image: '$$category.categoryImage',
                    },
                  },
                },
                skills: 1,
                experience: 1,
                description: { $substrCP: ['$description', 0, 360] },
                serviceLocation: {
                  city: '$serviceLocation.city',
                  area: '$serviceLocation.area',
                  areas: '$serviceLocation.areas',
                },
                availability: {
                  status: '$availability.status',
                  weekdays: '$availability.weekdays',
                  startTime: '$availability.startTime',
                  endTime: '$availability.endTime',
                },
              },
            },
          ],
          total: [{ $count: 'count' }],
        },
      },
    ]

    const [result] = await WorkerProfile.aggregate(pipeline)
    const total = result.total[0]?.count || 0
    const ratings = await getRatingSummaries(result.workers.map((worker) => worker.id))
    res.json({
      success: true,
      workers: result.workers.map((worker) => ({
        ...worker,
        ratingSummary: ratings.get(worker.id) || emptyRatingSummary(),
      })),
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    })
  } catch (error) {
    next(error)
  }
}

function searchWorkers(req, res, next) {
  return runWorkerSearch(req, res, next)
}

async function listWorkersByCategory(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.categoryId)) {
      return res.status(400).json({ success: false, message: 'Invalid service category ID' })
    }
    return runWorkerSearch(req, res, next, req.params.categoryId)
  } catch (error) {
    next(error)
  }
}

async function getWorkerDetails(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid worker ID' })
    }
    const profile = await WorkerProfile.findOne({
      userId: req.params.id,
      verificationStatus: 'APPROVED',
      description: { $type: 'string', $ne: '' },
      'serviceLocation.city': { $type: 'string', $ne: '' },
    })
      .populate({
        path: 'userId',
        match: { role: 'WORKER', isActive: true },
        select: 'name',
      })
      .populate({
        path: 'serviceCategoryIds',
        match: { isActive: true },
        select: 'categoryName categoryImage',
      })
    if (!profile || !profile.userId || !profile.serviceCategoryIds.length) {
      return res.status(404).json({ success: false, message: 'Approved worker not found' })
    }
    const ratingSummary = await getRatingSummary(profile.userId._id)
    res.json({ success: true, worker: { ...publicWorker(profile), ratingSummary } })
  } catch (error) {
    next(error)
  }
}

async function getPublicWorkerProfileImage(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid worker ID' })
    }
    const profile = await WorkerProfile.findOne({
      userId: req.params.id,
      verificationStatus: 'APPROVED',
      profileImage: { $ne: '' },
    }).select('profileImage')
    const user = await User.findOne({
      _id: req.params.id,
      role: 'WORKER',
      isActive: true,
    }).select('_id')

    if (!profile || !user || !/^[\da-f-]+\.(jpg|jpeg|png|webp)$/i.test(profile.profileImage)) {
      return res.status(404).json({ success: false, message: 'Worker image not found' })
    }
    const imagePath = path.join(profileImageDirectory, path.basename(profile.profileImage))
    await fs.promises.access(imagePath, fs.constants.R_OK)
    res.sendFile(imagePath)
  } catch (error) {
    if (error.code === 'ENOENT') {
      return res.status(404).json({ success: false, message: 'Worker image not found' })
    }
    next(error)
  }
}

module.exports = {
  getPublicWorkerProfileImage,
  getWorkerDetails,
  listWorkersByCategory,
  searchWorkers,
}
