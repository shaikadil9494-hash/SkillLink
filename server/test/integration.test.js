const assert = require('node:assert/strict')
const crypto = require('node:crypto')
const fs = require('node:fs/promises')
const path = require('node:path')
const { test } = require('node:test')
const mongoose = require('mongoose')

require('dotenv').config({ path: path.join(__dirname, '..', '.env') })
process.env.JWT_SECRET = 'phase8-integration-test-secret-not-for-production'
process.env.NODE_ENV = 'test'
process.env.RESET_FLOW_ENABLED = 'false'
process.env.CORS_ORIGIN = 'http://localhost:5173'

const app = require('../app')
const User = require('../models/User')
const WorkerProfile = require('../models/WorkerProfile')
const Category = require('../models/Category')
const Booking = require('../models/Booking')
const Review = require('../models/Review')
const Notification = require('../models/Notification')
const AdminActivityLog = require('../models/AdminActivityLog')
const {
  profileImageDirectory,
  verificationDirectory,
} = require('../middleware/uploadMiddleware')

const imageDirectory = profileImageDirectory
const testUri = process.env.MONGODB_TEST_URI

test('SkillLink isolated MongoDB API integration', { timeout: 120000 }, async (t) => {
  assert.ok(testUri, 'Set MONGODB_TEST_URI to a local MongoDB connection string before running integration tests')
  const parsedUri = new URL(testUri)
  assert.ok(
    ['localhost', '127.0.0.1', '::1'].includes(parsedUri.hostname),
    'Integration tests only run against a loopback MongoDB host',
  )

  const databaseName = `skilllink_phase8_${process.pid}_${Date.now()}_test`
  await mongoose.connect(testUri, { dbName: databaseName })
  await mongoose.connection.dropDatabase()

  const server = app.listen(0)
  await new Promise((resolve, reject) => {
    server.once('listening', resolve)
    server.once('error', reject)
  })
  const origin = `http://127.0.0.1:${server.address().port}`
  const uploadedFiles = []
  let customer
  let pendingWorker
  let rejectedWorker
  let admin
  let customerCookie
  let workerCookie
  let rejectedWorkerCookie
  let adminCookie
  let bookingId
  let reviewId
  let category

  async function send(endpoint, { method = 'GET', body, form, cookie, originHeader } = {}) {
    const headers = {}
    if (cookie) headers.Cookie = cookie
    if (body !== undefined) headers['Content-Type'] = 'application/json'
    if (originHeader) headers.Origin = originHeader
    const response = await fetch(`${origin}/api${endpoint}`, {
      method,
      headers,
      body: form || (body === undefined ? undefined : JSON.stringify(body)),
    })
    const text = await response.text()
    let data
    try {
      data = JSON.parse(text)
    } catch {
      data = null
    }
    return { response, data, text }
  }

  async function login(email, password) {
    const result = await send('/auth/login', {
      method: 'POST',
      body: { email, password },
    })
    const setCookie = result.response.headers.get('set-cookie') || ''
    return {
      ...result,
      cookie: setCookie.split(';')[0],
      setCookie,
    }
  }

  function account(name, email, phone, role, password) {
    return {
      name,
      email,
      phone,
      password,
      address: '1 Integration Way',
      city: 'Testville',
      state: 'Test State',
      pincode: '12345',
      role,
    }
  }

  try {
    await Promise.all(Object.values(mongoose.models).map((model) => model.init()))
    category = await Category.create({ categoryName: 'Integration Plumbing' })
    admin = await User.create(account(
      'Integration Admin',
      'admin@phase8.example.test',
      '+15550000001',
      'ADMIN',
      'TestAdmin!123',
    ))

    await t.test('authentication, registration, and role boundaries', async () => {
      const health = await send('/health')
      assert.equal(health.response.status, 200)
      assert.equal(health.response.headers.get('x-powered-by'), null)
      assert.equal(health.response.headers.get('x-content-type-options'), 'nosniff')

      const blockedOrigin = await send('/health', { originHeader: 'https://untrusted.example.test' })
      assert.equal(blockedOrigin.response.status, 403)

      const unauthenticated = await send('/customer/dashboard')
      assert.equal(unauthenticated.response.status, 401)

      const invalidToken = await send('/admin/dashboard', {
        cookie: 'skilllink_token=not-a-valid-token',
      })
      assert.equal(invalidToken.response.status, 401)

      const customerBody = {
        ...account(
          'Integration Customer',
          'customer@phase8.example.test',
          '+15550000002',
          'ADMIN',
          'TestCustomer!123',
        ),
        confirmPassword: 'TestCustomer!123',
      }
      const registration = await send('/auth/register', {
        method: 'POST',
        body: customerBody,
      })
      assert.equal(registration.response.status, 201)
      assert.equal(registration.data.user.role, 'CUSTOMER')
      assert.equal('password' in registration.data.user, false)
      customer = await User.findOne({ email: customerBody.email }).select('+password')
      assert.match(customer.password, /^\$2[aby]\$/)

      const duplicate = await send('/auth/register', {
        method: 'POST',
        body: customerBody,
      })
      assert.equal(duplicate.response.status, 409)
      assert.match(duplicate.data.message, /email already exists/i)

      const duplicatePhone = await send('/auth/register', {
        method: 'POST',
        body: {
          ...customerBody,
          name: 'Duplicate Phone Customer',
          email: 'duplicate-phone@phase8.example.test',
          phone: '+1 (555) 000-0002',
        },
      })
      assert.equal(duplicatePhone.response.status, 409)
      assert.match(duplicatePhone.data.message, /mobile number already exists/i)

      const workerRegistration = await send('/auth/register-worker', {
        method: 'POST',
        body: {
          ...account(
            'Integration Worker',
            'worker@phase8.example.test',
            '+15550000003',
            'CUSTOMER',
            'TestWorker!123',
          ),
          confirmPassword: 'TestWorker!123',
          serviceCategoryIds: [category._id.toString()],
          skills: ['plumbing', 'pipe repair'],
          experience: 4,
          description: 'Residential plumbing service and repairs.',
        },
      })
      assert.equal(workerRegistration.response.status, 201)
      assert.equal(workerRegistration.data.user.role, 'WORKER')
      assert.equal(workerRegistration.data.verificationStatus, 'PENDING')
      assert.match(workerRegistration.data.message, /Please wait for admin verification/)
      pendingWorker = await User.findById(workerRegistration.data.user.id)
      assert.equal(await WorkerProfile.countDocuments({ userId: pendingWorker._id }), 1)

      const rejectedWorkerRegistration = await send('/auth/register-worker', {
        method: 'POST',
        body: {
          ...account(
            'Rejected Integration Worker',
            'rejected-worker@phase8.example.test',
            '+15550000005',
            'WORKER',
            'RejectedWorker!123',
          ),
          confirmPassword: 'RejectedWorker!123',
          serviceCategoryIds: [category._id.toString()],
          skills: ['plumbing'],
          experience: 2,
          description: 'Worker account used to verify rejected status handling.',
        },
      })
      assert.equal(rejectedWorkerRegistration.response.status, 201)
      rejectedWorker = await User.findById(rejectedWorkerRegistration.data.user.id)

      const duplicateWorker = await send('/auth/register-worker', {
        method: 'POST',
        body: {
          ...account(
            'Duplicate Worker',
            'customer@phase8.example.test',
            '+15550000004',
            'WORKER',
            'TestWorker!123',
          ),
          confirmPassword: 'TestWorker!123',
          serviceCategoryIds: [category._id.toString()],
          skills: ['plumbing'],
          experience: 1,
          description: 'Duplicate account test.',
        },
      })
      assert.equal(duplicateWorker.response.status, 409)

      const wrongPassword = await login('customer@phase8.example.test', 'wrong-password')
      const missingUser = await login('missing@phase8.example.test', 'wrong-password')
      assert.equal(wrongPassword.response.status, 401)
      assert.equal(missingUser.response.status, 401)
      assert.equal(wrongPassword.data.message, missingUser.data.message)

      const customerLogin = await login('customer@phase8.example.test', 'TestCustomer!123')
      assert.equal(customerLogin.response.status, 200)
      assert.match(customerLogin.setCookie, /HttpOnly/i)
      assert.match(customerLogin.setCookie, /SameSite=Lax/i)
      assert.equal('token' in customerLogin.data, false)
      assert.equal('password' in customerLogin.data.user, false)
      customerCookie = customerLogin.cookie

      const workerLogin = await login('worker@phase8.example.test', 'TestWorker!123')
      assert.equal(workerLogin.response.status, 200)
      workerCookie = workerLogin.cookie
      const rejectedWorkerLogin = await login(
        'rejected-worker@phase8.example.test',
        'RejectedWorker!123',
      )
      assert.equal(rejectedWorkerLogin.response.status, 200)
      rejectedWorkerCookie = rejectedWorkerLogin.cookie

      const adminLogin = await login('admin@phase8.example.test', 'TestAdmin!123')
      assert.equal(adminLogin.response.status, 200)
      adminCookie = adminLogin.cookie

      const customerDashboard = await send('/customer/dashboard', { cookie: customerCookie })
      assert.equal(customerDashboard.response.status, 200)
      const customerToWorker = await send('/workers/dashboard', { cookie: customerCookie })
      assert.equal(customerToWorker.response.status, 403)
      const customerToAdmin = await send('/admin/dashboard', { cookie: customerCookie })
      assert.equal(customerToAdmin.response.status, 403)

      const workerDashboard = await send('/workers/dashboard', { cookie: workerCookie })
      assert.equal(workerDashboard.response.status, 200)
      const workerToCustomer = await send('/customer/dashboard', { cookie: workerCookie })
      assert.equal(workerToCustomer.response.status, 403)
      const workerToAdmin = await send('/admin/dashboard', { cookie: workerCookie })
      assert.equal(workerToAdmin.response.status, 403)
      const pendingServiceManagement = await send('/workers/services', { cookie: workerCookie })
      assert.equal(pendingServiceManagement.response.status, 403)

      const adminDashboard = await send('/admin/dashboard', { cookie: adminCookie })
      assert.equal(adminDashboard.response.status, 200)
      const publicAdminRegistration = await send('/auth/register-admin', { method: 'POST', body: {} })
      assert.equal(publicAdminRegistration.response.status, 404)
    })

    await t.test('profiles, uploads, verification, and search eligibility', async () => {
      const customerUpdate = await send('/customer/profile', {
        method: 'PUT',
        cookie: customerCookie,
        body: {
          name: 'Updated Integration Customer',
          city: 'New Testville',
          role: 'ADMIN',
          email: 'changed@example.test',
        },
      })
      assert.equal(customerUpdate.response.status, 200)
      assert.equal(customerUpdate.data.user.role, 'CUSTOMER')
      assert.equal(customerUpdate.data.user.email, 'customer@phase8.example.test')
      assert.equal(customerUpdate.data.user.city, 'New Testville')
      assert.equal('password' in customerUpdate.data.user, false)

      const workerProfileUpdate = await send('/worker/profile', {
        method: 'PUT',
        cookie: workerCookie,
        body: {
          serviceLocation: { city: 'Testville', area: 'North Test', areas: ['Central'] },
          verificationStatus: 'APPROVED',
        },
      })
      assert.equal(workerProfileUpdate.response.status, 200)
      const stillPending = await send('/worker/verification-status', { cookie: workerCookie })
      assert.equal(stillPending.data.verificationStatus, 'PENDING')
      const rejectedWorkerProfile = await WorkerProfile.findOne({ userId: rejectedWorker._id })
      rejectedWorkerProfile.serviceLocation.city = 'Testville'
      await rejectedWorkerProfile.save()

      const fakeImage = new FormData()
      fakeImage.append('profileImage', new Blob(['not an image'], { type: 'image/png' }), 'fake.png')
      const rejectedImage = await send('/worker/profile-image', {
        method: 'POST',
        cookie: workerCookie,
        form: fakeImage,
      })
      assert.equal(rejectedImage.response.status, 400)

      const png = Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/r3sAAAAASUVORK5CYII=',
        'base64',
      )
      const imageForm = new FormData()
      imageForm.append('profileImage', new Blob([png], { type: 'image/png' }), 'profile.png')
      const uploadedImage = await send('/worker/profile-image', {
        method: 'POST',
        cookie: workerCookie,
        form: imageForm,
      })
      assert.equal(uploadedImage.response.status, 200)
      uploadedFiles.push({ directory: imageDirectory, filename: uploadedImage.data.profileImage })

      const documentForm = new FormData()
      documentForm.append(
        'documents',
        new Blob(['%PDF-1.4\n%test'], { type: 'application/pdf' }),
        'verification.pdf',
      )
      const uploadedDocument = await send('/worker/verification-documents', {
        method: 'POST',
        cookie: workerCookie,
        form: documentForm,
      })
      assert.equal(uploadedDocument.response.status, 200)

      const profile = await WorkerProfile.findOne({ userId: pendingWorker._id })
      const documentFilename = profile.verificationDocuments[0]
      uploadedFiles.push({ directory: verificationDirectory, filename: documentFilename })
      const adminDocument = await send(
        `/admin/verifications/${pendingWorker._id}/documents/${documentFilename}`,
        { cookie: adminCookie },
      )
      assert.equal(adminDocument.response.status, 200)

      const pendingApplications = await send('/admin/verifications/pending', { cookie: adminCookie })
      assert.equal(pendingApplications.response.status, 200)
      assert.ok(pendingApplications.data.applications.some(
        (application) => application.user.id === pendingWorker._id.toString(),
      ))

      const beforeApproval = await send(
        `/workers/search?categoryId=${category._id}&city=Testville`,
        { cookie: customerCookie },
      )
      assert.equal(beforeApproval.response.status, 200)
      assert.equal(beforeApproval.data.workers.some((worker) => worker.id === pendingWorker._id.toString()), false)

      const customerApproval = await send(`/admin/verifications/${pendingWorker._id}/approve`, {
        method: 'PATCH',
        cookie: customerCookie,
      })
      assert.equal(customerApproval.response.status, 403)
      const workerApproval = await send(`/admin/verifications/${pendingWorker._id}/approve`, {
        method: 'PATCH',
        cookie: workerCookie,
      })
      assert.equal(workerApproval.response.status, 403)
      const invalidWorkerId = await send('/admin/verifications/not-an-object-id/approve', {
        method: 'PATCH',
        cookie: adminCookie,
      })
      assert.equal(invalidWorkerId.response.status, 400)
      const missingWorker = await send(`/admin/verifications/${new mongoose.Types.ObjectId()}/approve`, {
        method: 'PATCH',
        cookie: adminCookie,
      })
      assert.equal(missingWorker.response.status, 404)

      const approval = await send(`/admin/verifications/${pendingWorker._id}/approve`, {
        method: 'PATCH',
        cookie: adminCookie,
      })
      assert.equal(approval.response.status, 200)
      assert.equal(approval.data.success, true)
      assert.equal(approval.data.workerId, pendingWorker._id.toString())
      assert.equal(approval.data.verificationStatus, 'APPROVED')
      const approvedProfile = await WorkerProfile.findOne({ userId: pendingWorker._id })
      assert.equal(approvedProfile.verificationStatus, 'APPROVED')
      assert.equal(approvedProfile.verificationHistory.at(-1).adminId.toString(), admin._id.toString())
      assert.ok(approvedProfile.verificationHistory.at(-1).decidedAt instanceof Date)
      assert.equal(
        await AdminActivityLog.countDocuments({ entityId: approvedProfile._id, action: 'WORKER_APPROVED' }),
        1,
      )
      assert.equal(
        await Notification.countDocuments({
          recipientId: pendingWorker._id,
          type: 'WORKER_VERIFICATION_APPROVED',
        }),
        1,
      )
      const rejectionWithoutReason = await send(`/admin/verifications/${rejectedWorker._id}/reject`, {
        method: 'PATCH',
        cookie: adminCookie,
        body: { reason: ' ' },
      })
      assert.equal(rejectionWithoutReason.response.status, 400)
      const rejection = await send(`/admin/verifications/${rejectedWorker._id}/reject`, {
        method: 'PATCH',
        cookie: adminCookie,
        body: { reason: 'Provide clearer verification documents.' },
      })
      assert.equal(rejection.response.status, 200)
      const rejectedProfile = await WorkerProfile.findOne({ userId: rejectedWorker._id })
      assert.equal(rejectedProfile.verificationStatus, 'REJECTED')
      assert.equal(rejectedProfile.verificationReason, 'Provide clearer verification documents.')
      assert.equal(rejectedProfile.verificationHistory.at(-1).adminId.toString(), admin._id.toString())
      assert.equal(
        rejectedProfile.verificationHistory.at(-1).reason,
        'Provide clearer verification documents.',
      )
      assert.ok(rejectedProfile.verificationHistory.at(-1).decidedAt instanceof Date)
      assert.equal(
        await AdminActivityLog.countDocuments({ entityId: rejectedProfile._id, action: 'WORKER_REJECTED' }),
        1,
      )
      assert.equal(
        await Notification.countDocuments({
          recipientId: rejectedWorker._id,
          type: 'WORKER_VERIFICATION_REJECTED',
        }),
        1,
      )
      const rejectedStatus = await send('/worker/verification-status', {
        cookie: rejectedWorkerCookie,
      })
      assert.equal(rejectedStatus.data.verificationStatus, 'REJECTED')
      const rejectedServiceManagement = await send('/workers/services', {
        cookie: rejectedWorkerCookie,
      })
      assert.equal(rejectedServiceManagement.response.status, 403)
      const afterApproval = await send(
        `/workers/search?categoryId=${category._id}&city=Testville`,
        { cookie: customerCookie },
      )
      assert.equal(afterApproval.response.status, 200)
      assert.equal(afterApproval.data.workers.some((worker) => worker.id === pendingWorker._id.toString()), true)
      assert.equal(afterApproval.data.workers.some((worker) => worker.id === rejectedWorker._id.toString()), false)

      const publicImage = await send(
        `/workers/${pendingWorker._id}/profile-image`,
        { cookie: customerCookie },
      )
      assert.equal(publicImage.response.status, 200)

      const workerDetails = await send(`/workers/${pendingWorker._id}`, { cookie: customerCookie })
      assert.equal(workerDetails.response.status, 200)
      assert.equal(workerDetails.data.worker.name, 'Integration Worker')
    })

    await t.test('service request, booking lifecycle, tracking, review, and notifications', async () => {
      const futureDate = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10)
      const requestBody = {
        workerId: pendingWorker._id.toString(),
        categoryId: category._id.toString(),
        serviceTitle: 'Integration plumbing repair',
        description: 'Repair a leaking test fixture.',
        preferredDate: futureDate,
        preferredTime: '10:00',
        preferredEndTime: '11:00',
        serviceAddress: '2 Customer Test Road',
        city: 'Testville',
        area: 'North Test',
        pincode: '12345',
        idempotencyKey: crypto.randomUUID(),
      }
      const invalidDate = await send('/requests', {
        method: 'POST',
        cookie: customerCookie,
        body: { ...requestBody, preferredDate: '2030-02-30', idempotencyKey: crypto.randomUUID() },
      })
      assert.equal(invalidDate.response.status, 400)
      const createdRequest = await send('/requests', {
        method: 'POST',
        cookie: customerCookie,
        body: requestBody,
      })
      assert.equal(createdRequest.response.status, 201)
      const requestId = createdRequest.data.request._id

      const duplicateRequest = await send('/requests', {
        method: 'POST',
        cookie: customerCookie,
        body: requestBody,
      })
      assert.equal(duplicateRequest.response.status, 200)
      assert.equal(duplicateRequest.data.duplicate, true)

      const modifiedDuplicate = await send('/requests', {
        method: 'POST',
        cookie: customerCookie,
        body: { ...requestBody, serviceTitle: 'Changed content' },
      })
      assert.equal(modifiedDuplicate.response.status, 409)

      const accepted = await send(`/worker/requests/${requestId}/accept`, {
        method: 'PATCH',
        cookie: workerCookie,
        body: {},
      })
      assert.equal(accepted.response.status, 200)
      bookingId = accepted.data.booking._id
      assert.equal(await Booking.countDocuments({ serviceRequestId: requestId }), 1)

      const customerBookings = await send('/bookings/customer', { cookie: customerCookie })
      assert.equal(customerBookings.response.status, 200)
      assert.equal(customerBookings.data.bookings.some((booking) => booking._id === bookingId), true)
      const workerBookings = await send('/bookings/worker', { cookie: workerCookie })
      assert.equal(workerBookings.response.status, 200)
      assert.equal(workerBookings.data.bookings.some((booking) => booking._id === bookingId), true)

      const otherCustomer = await User.create(account(
        'Other Customer',
        'other-customer@phase8.example.test',
        '+15550000004',
        'CUSTOMER',
        'OtherCustomer!123',
      ))
      const otherLogin = await login(otherCustomer.email, 'OtherCustomer!123')
      const foreignBooking = await send(`/bookings/${bookingId}`, { cookie: otherLogin.cookie })
      assert.equal(foreignBooking.response.status, 404)

      const tracking = await send(`/bookings/${bookingId}/tracking`, { cookie: customerCookie })
      assert.equal(tracking.response.status, 200)
      assert.ok(Array.isArray(tracking.data.timeline))

      const started = await send(`/bookings/${bookingId}/start`, {
        method: 'PATCH',
        cookie: workerCookie,
        body: {},
      })
      assert.equal(started.response.status, 200)
      const completed = await send(`/bookings/${bookingId}/complete`, {
        method: 'PATCH',
        cookie: workerCookie,
        body: {},
      })
      assert.equal(completed.response.status, 200)

      const reviewBody = {
        bookingId,
        overallRating: 5,
        serviceQuality: 5,
        professionalism: 5,
        communication: 4,
        punctuality: 5,
        reviewText: 'Excellent work and clear communication throughout.',
      }
      const submittedReview = await send('/reviews', {
        method: 'POST',
        cookie: customerCookie,
        body: reviewBody,
      })
      assert.equal(submittedReview.response.status, 201)
      reviewId = submittedReview.data.review._id
      assert.equal(await Review.countDocuments({ bookingId }), 1)

      const duplicateReview = await send('/reviews', {
        method: 'POST',
        cookie: customerCookie,
        body: reviewBody,
      })
      assert.equal(duplicateReview.response.status, 409)

      const invalidRating = await send('/reviews', {
        method: 'POST',
        cookie: customerCookie,
        body: { ...reviewBody, overallRating: 6 },
      })
      assert.equal(invalidRating.response.status, 400)

      const customerReviews = await send('/reviews/my-reviews', { cookie: customerCookie })
      assert.equal(customerReviews.response.status, 200)
      assert.equal(customerReviews.data.reviews.some((review) => review._id === reviewId), true)
      const history = await send(`/bookings/${bookingId}/history`, { cookie: customerCookie })
      assert.equal(history.response.status, 200)
      assert.ok(history.data.history.some((entry) => entry.eventType === 'SERVICE_COMPLETED'))

      const notifications = await send('/notifications?limit=50', { cookie: customerCookie })
      assert.equal(notifications.response.status, 200)
      assert.ok(notifications.data.notifications.some((item) => item.type === 'REVIEW_REMINDER'))
      assert.ok(notifications.data.notifications.some((item) => item.type === 'REVIEW_SUBMITTED') === false)
      const workerNotifications = await send('/notifications?limit=50', { cookie: workerCookie })
      assert.ok(workerNotifications.data.notifications.some((item) => item.type === 'REVIEW_SUBMITTED'))

      const markRead = await send(`/notifications/${workerNotifications.data.notifications[0]._id}/read`, {
        method: 'PATCH',
        cookie: workerCookie,
      })
      assert.equal(markRead.response.status, 200)
      const markAllRead = await send('/notifications/read-all', {
        method: 'PATCH',
        cookie: customerCookie,
      })
      assert.equal(markAllRead.response.status, 200)

      const secondRequestBody = {
        ...requestBody,
        serviceTitle: 'Schedule and cancellation workflow',
        preferredDate: new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10),
        preferredTime: '14:00',
        preferredEndTime: '15:00',
        idempotencyKey: crypto.randomUUID(),
      }
      const secondRequest = await send('/requests', {
        method: 'POST',
        cookie: customerCookie,
        body: secondRequestBody,
      })
      assert.equal(secondRequest.response.status, 201)
      const secondRequestId = secondRequest.data.request._id
      const proposed = await send(`/worker/requests/${secondRequestId}/propose-schedule`, {
        method: 'PATCH',
        cookie: workerCookie,
        body: {
          date: new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10),
          startTime: '12:00',
          endTime: '13:00',
          message: 'A later service time works better.',
        },
      })
      assert.equal(proposed.response.status, 200)
      const rejectedProposal = await send(`/bookings/${proposed.data.booking._id}/reject-schedule`, {
        method: 'PATCH',
        cookie: customerCookie,
        body: { reason: 'Please suggest another time.' },
      })
      assert.equal(rejectedProposal.response.status, 200)

      const revisedProposal = await send(`/worker/requests/${secondRequestId}/propose-schedule`, {
        method: 'PATCH',
        cookie: workerCookie,
        body: {
          date: new Date(Date.now() + 6 * 86400000).toISOString().slice(0, 10),
          startTime: '13:00',
          endTime: '14:00',
        },
      })
      assert.equal(revisedProposal.response.status, 200)
      const approvedProposal = await send(`/bookings/${revisedProposal.data.booking._id}/approve-schedule`, {
        method: 'PATCH',
        cookie: customerCookie,
      })
      assert.equal(approvedProposal.response.status, 200)

      const cancellationRequest = await send(`/bookings/${revisedProposal.data.booking._id}/cancel`, {
        method: 'PATCH',
        cookie: customerCookie,
        body: { reason: 'Schedule changed.' },
      })
      assert.equal(cancellationRequest.response.status, 200)
      const declinedCancellation = await send(`/bookings/${revisedProposal.data.booking._id}/cancel`, {
        method: 'PATCH',
        cookie: workerCookie,
        body: { decision: 'REJECT' },
      })
      assert.equal(declinedCancellation.response.status, 200)
      const secondCancellationRequest = await send(`/bookings/${revisedProposal.data.booking._id}/cancel`, {
        method: 'PATCH',
        cookie: customerCookie,
        body: { reason: 'Please cancel after all.' },
      })
      assert.equal(secondCancellationRequest.response.status, 200)
      const approvedCancellation = await send(`/bookings/${revisedProposal.data.booking._id}/cancel`, {
        method: 'PATCH',
        cookie: workerCookie,
        body: { decision: 'APPROVE' },
      })
      assert.equal(approvedCancellation.response.status, 200)
      assert.equal(approvedCancellation.data.booking.status, 'CANCELLED')
    })

    await t.test('admin management, audit, moderation, and safe error responses', async () => {
      const createdCategory = await send('/categories', {
        method: 'POST',
        cookie: adminCookie,
        body: { categoryName: 'Phase 8 Admin Category', description: 'Temporary test category' },
      })
      assert.equal(createdCategory.response.status, 201)
      const categoryId = createdCategory.data.category._id

      const updatedCategory = await send(`/categories/${categoryId}`, {
        method: 'PUT',
        cookie: adminCookie,
        body: { description: 'Updated test category' },
      })
      assert.equal(updatedCategory.response.status, 200)
      const inactiveCategory = await send(`/categories/${categoryId}/status`, {
        method: 'PATCH',
        cookie: adminCookie,
        body: { isActive: false },
      })
      assert.equal(inactiveCategory.response.status, 200)
      const publicInactiveCategory = await send(`/categories/${categoryId}`)
      assert.equal(publicInactiveCategory.response.status, 404)

      const customerList = await send('/admin/customers?q=Integration', { cookie: adminCookie })
      assert.equal(customerList.response.status, 200)
      assert.ok(customerList.data.customers.some((item) => item.email === customer.email))
      const workerList = await send('/admin/workers?verificationStatus=APPROVED', { cookie: adminCookie })
      assert.equal(workerList.response.status, 200)
      assert.ok(workerList.data.workers.some((item) => item.user?.id === pendingWorker._id.toString()))

      const hideReview = await send(`/admin/reviews/${reviewId}/hide`, {
        method: 'PATCH',
        cookie: adminCookie,
        body: { reason: 'Integration moderation test' },
      })
      assert.equal(hideReview.response.status, 200)
      assert.equal((await Review.findById(reviewId)).isVisible, false)
      const restoreReview = await send(`/admin/reviews/${reviewId}/restore`, {
        method: 'PATCH',
        cookie: adminCookie,
        body: { reason: 'Integration restore test' },
      })
      assert.equal(restoreReview.response.status, 200)
      const review = await Review.findById(reviewId)
      assert.equal(review.isVisible, true)
      assert.equal(review.moderationHistory.length, 2)

      const adminNotifications = await send('/notifications?limit=50', { cookie: adminCookie })
      assert.equal(adminNotifications.response.status, 200)
      assert.ok(adminNotifications.data.notifications.some((item) => item.type === 'WORKER_REGISTERED'))
      const workerNotifications = await send('/notifications?limit=50', { cookie: workerCookie })
      assert.ok(workerNotifications.data.notifications.some((item) => item.type === 'WORKER_VERIFICATION_APPROVED'))
      const rejectedWorkerNotifications = await send('/notifications?limit=50', {
        cookie: rejectedWorkerCookie,
      })
      assert.ok(rejectedWorkerNotifications.data.notifications.some(
        (item) => item.type === 'WORKER_VERIFICATION_REJECTED',
      ))

      const activityLogs = await send('/admin/activity-logs?limit=50', { cookie: adminCookie })
      assert.equal(activityLogs.response.status, 200)
      assert.ok(activityLogs.data.activityLogs.length >= 3)
      assert.ok(await AdminActivityLog.countDocuments({ adminId: admin._id }) >= 3)

      const invalidId = await send('/bookings/not-a-mongo-id', { cookie: customerCookie })
      assert.equal(invalidId.response.status, 400)
      assert.equal(invalidId.data.stack, undefined)

      const forgotExisting = await send('/auth/forgot-password', {
        method: 'POST',
        body: { email: customer.email },
      })
      const forgotMissing = await send('/auth/forgot-password', {
        method: 'POST',
        body: { email: 'nobody@phase8.example.test' },
      })
      assert.equal(forgotExisting.response.status, 200)
      assert.deepEqual(forgotExisting.data, forgotMissing.data)
      assert.equal(JSON.stringify(forgotExisting.data).includes('token'), false)

      const invalidReset = await send('/auth/reset-password', {
        method: 'POST',
        body: {
          token: 'a'.repeat(64),
          password: 'NewPassword!123',
          confirmPassword: 'NewPassword!123',
        },
      })
      assert.equal(invalidReset.response.status, 400)

      const originalConsoleInfo = console.info
      let resetLog = ''
      process.env.RESET_FLOW_ENABLED = 'true'
      console.info = (message) => { resetLog = String(message) }
      try {
        const resetRequest = await send('/auth/forgot-password', {
          method: 'POST',
          body: { email: customer.email },
        })
        assert.equal(resetRequest.response.status, 200)
        const token = resetLog.match(/reset-password\?token=([a-f\d]{64})/i)?.[1]
        assert.ok(token, 'The development reset URL is only available to the test process')
        const resetResult = await send('/auth/reset-password', {
          method: 'POST',
          body: {
            token,
            password: 'ResetCustomer!123',
            confirmPassword: 'ResetCustomer!123',
          },
        })
        assert.equal(resetResult.response.status, 200)
        const revokedSession = await send('/auth/me', { cookie: customerCookie })
        assert.equal(revokedSession.response.status, 401)
        const newPasswordLogin = await login(customer.email, 'ResetCustomer!123')
        assert.equal(newPasswordLogin.response.status, 200)
        customerCookie = newPasswordLogin.cookie
      } finally {
        console.info = originalConsoleInfo
        process.env.RESET_FLOW_ENABLED = 'false'
      }

      const deactivate = await send(`/admin/customers/${customer._id}/status`, {
        method: 'PATCH',
        cookie: adminCookie,
        body: { isActive: false },
      })
      assert.equal(deactivate.response.status, 200)
      const deactivatedSession = await send('/auth/me', { cookie: customerCookie })
      assert.equal(deactivatedSession.response.status, 401)
    })

    await t.test('logout clears the session cookie', async () => {
      const logout = await send('/auth/logout', {
        method: 'POST',
        cookie: workerCookie,
      })
      assert.equal(logout.response.status, 200)
      assert.match(logout.response.headers.get('set-cookie') || '', /skilllink_token=;/)
      const afterLogout = await send('/auth/me')
      assert.equal(afterLogout.response.status, 401)
    })
  } finally {
    await new Promise((resolve) => server.close(resolve))
    try {
      for (const { directory, filename } of uploadedFiles) {
        if (!/^[\da-f-]+\.(jpg|jpeg|png|webp|pdf)$/i.test(filename || '')) continue
        try {
          await fs.unlink(path.join(directory, filename))
        } catch (error) {
          if (error.code !== 'ENOENT') throw error
        }
      }
    } finally {
      await mongoose.connection.dropDatabase()
      await mongoose.disconnect()
    }
  }
})
