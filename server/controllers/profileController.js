const fs = require('fs')
const path = require('path')
const WorkerProfile = require('../models/WorkerProfile')
const { hasValidFileSignature, profileImageDirectory } = require('../middleware/uploadMiddleware')
const { notifyAdmins } = require('../utils/adminNotifications')
const { resolveActiveCategories } = require('../utils/serviceCategories')

const profileFields = ['name', 'phone', 'address', 'city', 'state', 'pincode']

function applyUserDetails(user, updates) {
  for (const field of profileFields) {
    if (updates[field] !== undefined) user[field] = updates[field]
  }
}

function parseList(value) {
  return (Array.isArray(value) ? value : String(value || '').split(','))
    .map((item) => String(item).trim())
    .filter(Boolean)
}

async function updateUserDetails(user, updates) {
  applyUserDetails(user, updates)
  await user.save()
}

async function getCustomerProfile(req, res) {
  res.json({ success: true, user: req.user.toSafeJSON() })
}

async function updateCustomerProfile(req, res, next) {
  try {
    await updateUserDetails(req.user, req.body)
    res.json({ success: true, user: req.user.toSafeJSON() })
  } catch (error) {
    next(error)
  }
}

async function getWorkerProfile(req, res, next) {
  try {
    const profile = await WorkerProfile.findOne({ userId: req.user._id })
      .populate({ path: 'serviceCategoryIds', select: 'categoryName isActive' })
    if (!profile) {
      return res.status(404).json({ success: false, message: 'Worker profile not found' })
    }
    res.json({ success: true, user: req.user.toSafeJSON(), profile })
  } catch (error) {
    next(error)
  }
}

async function updateWorkerProfile(req, res, next) {
  try {
    const profile = await WorkerProfile.findOne({ userId: req.user._id })
    if (!profile) {
      return res.status(404).json({ success: false, message: 'Worker profile not found' })
    }

    applyUserDetails(req.user, req.body)
    if (req.body.skills !== undefined) {
      profile.skills = (Array.isArray(req.body.skills) ? req.body.skills : String(req.body.skills).split(','))
        .map((skill) => String(skill).trim())
        .filter(Boolean)
    }
    const submittedCategories = req.body.serviceCategoryIds ?? req.body.serviceCategories
    if (submittedCategories !== undefined) {
      if ((Array.isArray(submittedCategories) && submittedCategories.length === 0) ||
          (typeof submittedCategories === 'string' && !submittedCategories.trim())) {
        profile.serviceCategories = []
        profile.serviceCategoryIds = []
      } else {
        const categories = await resolveActiveCategories(submittedCategories)
        profile.serviceCategories = categories.map((category) => category.categoryName)
        profile.serviceCategoryIds = categories.map((category) => category._id)
      }
    }
    if (req.body.experience !== undefined) profile.experience = req.body.experience
    if (req.body.description !== undefined) profile.description = req.body.description
    if (req.body.previousExperience !== undefined) {
      profile.previousExperience = req.body.previousExperience
    }
    if (req.body.serviceLocation !== undefined) {
      for (const field of ['label', 'city', 'area', 'areas']) {
        if (req.body.serviceLocation[field] !== undefined) {
          profile.serviceLocation[field] = req.body.serviceLocation[field]
        }
      }
    }
    if (req.body.availability !== undefined) {
      for (const field of ['status', 'weekdays', 'startTime', 'endTime']) {
        if (req.body.availability[field] !== undefined) {
          profile.availability[field] = req.body.availability[field]
        }
      }
    }
    await Promise.all([req.user.validate(), profile.validate()])
    await Promise.all([req.user.save(), profile.save()])
    res.json({ success: true, user: req.user.toSafeJSON(), profile })
  } catch (error) {
    next(error)
  }
}

async function updateWorkerServices(req, res, next) {
  try {
    const profile = await WorkerProfile.findOne({ userId: req.user._id })
    if (!profile) {
      return res.status(404).json({ success: false, message: 'Worker profile not found' })
    }

    const categories = await resolveActiveCategories(req.body.serviceCategoryIds)
    profile.serviceCategoryIds = categories.map((category) => category._id)
    profile.serviceCategories = categories.map((category) => category.categoryName)
    if (req.body.skills !== undefined) profile.skills = parseList(req.body.skills)
    if (req.body.description !== undefined) profile.description = req.body.description
    await profile.save()
    res.json({ success: true, profile })
  } catch (error) {
    next(error)
  }
}

async function updateWorkerServiceLocation(req, res, next) {
  try {
    const profile = await WorkerProfile.findOne({ userId: req.user._id })
    if (!profile) {
      return res.status(404).json({ success: false, message: 'Worker profile not found' })
    }

    profile.serviceLocation.city = req.body.city
    profile.serviceLocation.area = req.body.area || ''
    profile.serviceLocation.areas = parseList(req.body.areas)
    profile.serviceLocation.label = [profile.serviceLocation.area, profile.serviceLocation.city]
      .filter(Boolean)
      .join(', ')
    await profile.save()
    res.json({ success: true, serviceLocation: profile.serviceLocation })
  } catch (error) {
    next(error)
  }
}

async function getWorkerAvailability(req, res, next) {
  try {
    const profile = await WorkerProfile.findOne({ userId: req.user._id }).select('availability')
    if (!profile) {
      return res.status(404).json({ success: false, message: 'Worker profile not found' })
    }
    res.json({ success: true, availability: profile.availability })
  } catch (error) {
    next(error)
  }
}

async function updateWorkerAvailability(req, res, next) {
  try {
    const profile = await WorkerProfile.findOne({ userId: req.user._id })
    if (!profile) {
      return res.status(404).json({ success: false, message: 'Worker profile not found' })
    }

    profile.availability.status = req.body.status
    profile.availability.weekdays = req.body.weekdays
    profile.availability.startTime = req.body.startTime || ''
    profile.availability.endTime = req.body.endTime || ''
    await profile.save()
    res.json({ success: true, availability: profile.availability })
  } catch (error) {
    next(error)
  }
}

async function removeUploadedFile(filePath) {
  try {
    await fs.promises.unlink(filePath)
  } catch (error) {
    if (error.code !== 'ENOENT') console.error('Could not remove failed upload:', error)
  }
}

async function uploadWorkerProfileImage(req, res, next) {
  if (!req.file) {
    return res.status(400).json({ success: false, message: 'Select a profile image to upload' })
  }

  try {
    if (!(await hasValidFileSignature(req.file))) {
      await removeUploadedFile(req.file.path)
      return res.status(400).json({
        success: false,
        message: 'The uploaded file content does not match an allowed image type',
      })
    }

    const profile = await WorkerProfile.findOne({ userId: req.user._id })
    if (!profile) {
      await removeUploadedFile(req.file.path)
      return res.status(404).json({ success: false, message: 'Worker profile not found' })
    }

    const previousImage = profile.profileImage
    profile.profileImage = req.file.filename
    await profile.save()

    if (previousImage && previousImage !== req.file.filename) {
      await removeUploadedFile(path.join(profileImageDirectory, path.basename(previousImage)))
    }
    res.json({
      success: true,
      message: 'Profile image updated',
      profileImage: profile.profileImage,
    })
  } catch (error) {
    await removeUploadedFile(req.file.path)
    next(error)
  }
}

async function getWorkerProfileImage(req, res, next) {
  try {
    if (!/^[\da-f-]+\.(jpg|jpeg|png|webp)$/i.test(req.params.filename)) {
      return res.status(404).json({ success: false, message: 'Profile image not found' })
    }
    const profile = await WorkerProfile.findOne({ userId: req.user._id }).select('profileImage')
    if (!profile || profile.profileImage !== req.params.filename) {
      return res.status(404).json({ success: false, message: 'Profile image not found' })
    }

    res.sendFile(path.join(profileImageDirectory, req.params.filename), (error) => {
      if (error) next(error)
    })
  } catch (error) {
    next(error)
  }
}

async function uploadWorkerVerificationDocuments(req, res, next) {
  if (!req.files || req.files.length === 0) {
    return res.status(400).json({ success: false, message: 'Select one or more verification documents to upload' })
  }

  try {
    const validFiles = await Promise.all(req.files.map(hasValidFileSignature))
    if (validFiles.some((isValid) => !isValid)) {
      await Promise.all(req.files.map((file) => removeUploadedFile(file.path)))
      return res.status(400).json({
        success: false,
        message: 'One or more files do not match an allowed verification document type',
      })
    }

    const profile = await WorkerProfile.findOne({ userId: req.user._id })
    if (!profile) {
      await Promise.all(req.files.map((file) => removeUploadedFile(file.path)))
      return res.status(404).json({ success: false, message: 'Worker profile not found' })
    }

    profile.verificationDocuments.push(...req.files.map((file) => file.filename))
    await profile.save()
    try {
      await notifyAdmins({
        title: 'Worker verification documents submitted',
        message: `${req.user.name} submitted verification documents for review.`,
        type: 'WORKER_VERIFICATION_SUBMITTED',
        relatedUserId: req.user._id,
        dedupeKey: `admin-verification-submission:${profile._id}:${profile.verificationDocuments.length}`,
      })
    } catch (notificationError) {
      console.error('Unable to notify administrators about verification documents', notificationError)
    }
    res.json({
      success: true,
      message: 'Verification documents uploaded',
      documentCount: profile.verificationDocuments.length,
    })
  } catch (error) {
    await Promise.all(req.files.map((file) => removeUploadedFile(file.path)))
    next(error)
  }
}

async function getWorkerVerificationStatus(req, res, next) {
  try {
    const profile = await WorkerProfile.findOne({ userId: req.user._id })
      .select('verificationStatus verificationReason')
    if (!profile) {
      return res.status(404).json({ success: false, message: 'Worker profile not found' })
    }
    res.json({
      success: true,
      verificationStatus: profile.verificationStatus,
      verificationReason: profile.verificationReason,
    })
  } catch (error) {
    next(error)
  }
}

module.exports = {
  getCustomerProfile,
  getWorkerProfile,
  getWorkerProfileImage,
  getWorkerAvailability,
  getWorkerVerificationStatus,
  updateCustomerProfile,
  updateWorkerProfile,
  updateWorkerAvailability,
  uploadWorkerProfileImage,
  uploadWorkerVerificationDocuments,
  updateWorkerServiceLocation,
  updateWorkerServices,
}
