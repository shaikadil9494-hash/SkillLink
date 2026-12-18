const WorkerProfile = require('../models/WorkerProfile')

async function workerApprovalMiddleware(req, res, next) {
  try {
    const profile = await WorkerProfile.findOne({ userId: req.user._id })
    if (!profile) {
      return res.status(404).json({ success: false, message: 'Worker profile not found' })
    }
    if (profile.verificationStatus !== 'APPROVED') {
      return res.status(403).json({
        success: false,
        code: 'WORKER_VERIFICATION_REQUIRED',
        verificationStatus: profile.verificationStatus,
        message: 'Worker service features are available after admin verification',
      })
    }
    req.workerProfile = profile
    next()
  } catch (error) {
    next(error)
  }
}

module.exports = workerApprovalMiddleware
