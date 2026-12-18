import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import BookingTimeline from '../components/BookingTimeline'
import CancellationModal from '../components/CancellationModal'
import ErrorMessage from '../components/ErrorMessage'
import LoadingSpinner from '../components/LoadingSpinner'
import RequestStatusBadge from '../components/RequestStatusBadge'
import useAuth from '../context/useAuth'
import api, { getApiError } from '../services/api'

function formatDate(value) {
  if (!value) return 'Not scheduled'
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' })
    .format(new Date(`${value}T00:00:00`))
}

export default function BookingDetails() {
  const { bookingId } = useParams()
  const { user } = useAuth()
  const isCustomer = user.role === 'CUSTOMER'
  const [booking, setBooking] = useState(null)
  const [tracking, setTracking] = useState(null)
  const [review, setReview] = useState(null)
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [modalAction, setModalAction] = useState(null)

  const loadBooking = useCallback(async () => {
    try {
      const [bookingResponse, trackingResponse, reviewResponse] = await Promise.all([
        api.get(`/bookings/${bookingId}`),
        api.get(`/bookings/${bookingId}/tracking`),
        api.get(`/reviews/booking/${bookingId}`),
      ])
      setBooking(bookingResponse.data.booking)
      setTracking(trackingResponse.data)
      setReview(reviewResponse.data.review)
      setError('')
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setLoading(false)
    }
  }, [bookingId])

  useEffect(() => {
    let active = true
    Promise.all([
      api.get(`/bookings/${bookingId}`),
      api.get(`/bookings/${bookingId}/tracking`),
      api.get(`/reviews/booking/${bookingId}`),
    ])
      .then(([bookingResponse, trackingResponse, reviewResponse]) => {
        if (!active) return
        setBooking(bookingResponse.data.booking)
        setTracking(trackingResponse.data)
        setReview(reviewResponse.data.review)
        setError('')
      })
      .catch((requestError) => {
        if (active) setError(getApiError(requestError))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [bookingId])

  async function performAction(action, message) {
    setActionLoading(true)
    setError('')
    setSuccess('')
    try {
      await action()
      setSuccess(message)
      window.dispatchEvent(new Event('skilllink:notifications-changed'))
      await loadBooking()
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setActionLoading(false)
    }
  }

  async function approveSchedule() {
    if (!window.confirm('Confirm the worker’s proposed schedule?')) return
    await performAction(
      () => api.patch(`/bookings/${bookingId}/approve-schedule`, {}),
      'The proposed schedule is confirmed.',
    )
  }

  async function rejectSchedule(reason) {
    await performAction(
      () => api.patch(`/bookings/${bookingId}/reject-schedule`, { reason }),
      'The proposed schedule was declined.',
    )
    setModalAction(null)
  }

  async function requestCancellation(reason) {
    await performAction(
      () => api.patch(`/bookings/${bookingId}/cancel`, { reason }),
      'Your cancellation request was sent to the worker.',
    )
    setModalAction(null)
  }

  async function workerCancel(reason) {
    const body = booking.cancellationRequest?.status === 'PENDING'
      ? { decision: 'APPROVE', reason }
      : { reason }
    await performAction(
      () => api.patch(`/bookings/${bookingId}/cancel`, body),
      booking.cancellationRequest?.status === 'PENDING'
        ? 'The customer’s cancellation request was approved.'
        : 'The booking was cancelled.',
    )
    setModalAction(null)
  }

  async function workerResolveCancellation(decision, reason) {
    await performAction(
      () => api.patch(`/bookings/${bookingId}/cancel`, { decision, reason }),
      decision === 'APPROVE'
        ? 'The cancellation request was approved.'
        : 'The cancellation request was declined.',
    )
    setModalAction(null)
  }

  async function startBooking() {
    if (!window.confirm('Start this service now?')) return
    await performAction(
      () => api.patch(`/bookings/${bookingId}/start`, {}),
      'The booking is now in progress.',
    )
  }

  async function completeBooking() {
    if (!window.confirm('Mark this service as completed?')) return
    await performAction(
      () => api.patch(`/bookings/${bookingId}/complete`, {}),
      'The booking was marked completed.',
    )
  }

  if (loading) return <LoadingSpinner label="Loading booking details…" />
  if (!booking) {
    return (
      <section className="booking-page">
        <ErrorMessage message={error || 'Booking not found.'} />
        <Link to={isCustomer ? '/customer/bookings' : '/worker/bookings'} className="btn btn-outline-primary">
          Back to bookings
        </Link>
      </section>
    )
  }

  const participant = isCustomer ? booking.workerId : booking.customerId
  const participantName = participant?.name || (isCustomer ? 'Worker' : 'Customer')
  const date = booking.confirmedSchedule?.date || booking.preferredSchedule?.date
  const startTime = booking.confirmedSchedule?.startTime || booking.preferredSchedule?.startTime
  const endTime = booking.confirmedSchedule?.endTime || booking.preferredSchedule?.endTime
  const awaitingProposal = booking.scheduleProposal?.status === 'PENDING'
  const cancellationPending = booking.cancellationRequest?.status === 'PENDING'

  return (
    <section className="booking-page">
      <Link to={isCustomer ? '/customer/bookings' : '/worker/bookings'} className="btn btn-sm btn-outline-secondary mb-3">
        Back to bookings
      </Link>
      <header className="dashboard-welcome mb-4">
        <span className="eyebrow">{booking.categoryId?.categoryName || 'SERVICE BOOKING'}</span>
        <div className="d-flex flex-wrap justify-content-between align-items-start gap-3">
          <div>
            <h1 className="h2 fw-bold mt-2">{booking.serviceTitle}</h1>
            <p className="text-secondary mb-0">{isCustomer ? 'Worker' : 'Customer'}: {participantName}</p>
          </div>
          <RequestStatusBadge status={booking.status} />
        </div>
      </header>
      <ErrorMessage message={error} />
      {success && <div className="alert alert-success" role="status">{success}</div>}
      {awaitingProposal && (
        <div className="alert alert-info">
          <strong>Schedule proposal:</strong> {formatDate(booking.scheduleProposal.date)} · {booking.scheduleProposal.startTime}–{booking.scheduleProposal.endTime}
          {booking.scheduleProposal.message && <p className="mb-0 mt-1">{booking.scheduleProposal.message}</p>}
        </div>
      )}
      {cancellationPending && (
        <div className="alert alert-warning">
          Cancellation requested{booking.cancellationRequest.reason ? `: ${booking.cancellationRequest.reason}` : ''}.
        </div>
      )}
      <div className="row g-4">
        <div className="col-xl-7">
          <section className="dashboard-panel">
            <h2 className="h5 fw-bold">Booking details</h2>
            <p className="text-secondary">{booking.description}</p>
            <dl className="booking-summary">
              <div><dt>{booking.confirmedSchedule ? 'Confirmed date' : 'Preferred date'}</dt><dd>{formatDate(date)}</dd></div>
              <div><dt>{booking.confirmedSchedule ? 'Confirmed time' : 'Preferred time'}</dt><dd>{startTime}–{endTime}</dd></div>
              <div><dt>Service address</dt><dd>{booking.serviceAddress}, {booking.area}, {booking.city} {booking.pincode}</dd></div>
              <div><dt>Booking ID</dt><dd className="booking-id">{booking._id}</dd></div>
            </dl>
            {booking.additionalInstructions && (
              <div className="booking-note"><strong>Additional instructions:</strong> {booking.additionalInstructions}</div>
            )}
          </section>
          <section className="dashboard-panel mt-4">
            <h2 className="h5 fw-bold">Status timeline</h2>
            <BookingTimeline status={booking.status} events={tracking?.timeline || []} />
          </section>
        </div>
        <div className="col-xl-5">
          <section className="dashboard-panel">
            <h2 className="h5 fw-bold">Actions</h2>
            <Link
              to={isCustomer
                ? `/customer/bookings/${bookingId}/tracking`
                : `/worker/bookings/${bookingId}/tracking`}
              className="btn btn-outline-primary mb-3"
            >
              Full tracking
            </Link>
            {isCustomer ? (
              <div className="d-flex flex-wrap gap-2">
                {awaitingProposal && booking.status === 'PENDING' && (
                  <>
                    <button type="button" className="btn btn-primary" onClick={approveSchedule} disabled={actionLoading}>
                      Approve schedule
                    </button>
                    <button type="button" className="btn btn-outline-danger" onClick={() => setModalAction('reject-schedule')} disabled={actionLoading}>
                      Decline schedule
                    </button>
                  </>
                )}
                {booking.status === 'ACCEPTED' && !cancellationPending && (
                  <button type="button" className="btn btn-outline-danger" onClick={() => setModalAction('request-cancellation')} disabled={actionLoading}>
                    Request cancellation
                  </button>
                )}
                {booking.status === 'COMPLETED' && (
                  <>
                    <p className="small text-secondary mb-0">Completed bookings cannot be cancelled.</p>
                    {isCustomer && (review ? (
                      <Link to={`/customer/reviews/${review._id}`} className="btn btn-outline-primary">
                        View your review
                      </Link>
                    ) : (
                      <Link to={`/customer/bookings/${bookingId}/review`} className="btn btn-primary">
                        Write a review
                      </Link>
                    ))}
                  </>
                )}
              </div>
            ) : (
              <div className="d-flex flex-wrap gap-2">
                {booking.status === 'ACCEPTED' && !cancellationPending && (
                  <>
                    <button type="button" className="btn btn-primary" onClick={startBooking} disabled={actionLoading}>
                      Start service
                    </button>
                    <button type="button" className="btn btn-outline-danger" onClick={() => setModalAction('worker-cancellation')} disabled={actionLoading}>
                      Cancel booking
                    </button>
                  </>
                )}
                {booking.status === 'IN_PROGRESS' && (
                  <button type="button" className="btn btn-primary" onClick={completeBooking} disabled={actionLoading}>
                    Mark completed
                  </button>
                )}
                {booking.status === 'COMPLETED' && review && (
                  <Link to="/worker/reviews" className="btn btn-outline-primary">View customer review</Link>
                )}
                {cancellationPending && (
                  <>
                    <button
                      type="button"
                      className="btn btn-danger"
                      onClick={() => setModalAction('approve-cancellation')}
                      disabled={actionLoading}
                    >
                      Approve cancellation
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline-secondary"
                      onClick={() => setModalAction('reject-cancellation')}
                      disabled={actionLoading}
                    >
                      Decline cancellation
                    </button>
                  </>
                )}
              </div>
            )}
            {!isCustomer && booking.status === 'PENDING' && (
              <p className="small text-secondary mt-2 mb-0">
                This booking awaits the customer’s response to the proposed schedule.
              </p>
            )}
          </section>
        </div>
      </div>
      {modalAction && (
        <CancellationModal
          title={{
            'reject-schedule': 'Decline this schedule proposal?',
            'request-cancellation': 'Request booking cancellation?',
            'worker-cancellation': 'Cancel this booking?',
            'approve-cancellation': 'Approve the customer’s cancellation?',
            'reject-cancellation': 'Decline the customer’s cancellation?',
          }[modalAction]}
          message={{
            'reject-schedule': 'The worker will be notified that you declined the proposed time.',
            'request-cancellation': 'The worker must respond before this accepted booking is cancelled.',
            'worker-cancellation': 'The customer will be notified that this booking was cancelled.',
            'approve-cancellation': 'The booking will move to cancelled and the customer will be notified.',
            'reject-cancellation': 'The booking will remain accepted and the customer will be notified.',
          }[modalAction]}
          reasonLabel={modalAction === 'reject-schedule' ? 'Reason (optional)' : 'Reason (optional)'}
          confirmLabel={{
            'reject-schedule': 'Decline proposal',
            'request-cancellation': 'Send cancellation request',
            'worker-cancellation': 'Cancel booking',
            'approve-cancellation': 'Approve cancellation',
            'reject-cancellation': 'Decline cancellation',
          }[modalAction]}
          loading={actionLoading}
          onClose={() => setModalAction(null)}
          onConfirm={(reason) => {
            if (modalAction === 'reject-schedule') return rejectSchedule(reason)
            if (modalAction === 'request-cancellation') return requestCancellation(reason)
            if (modalAction === 'worker-cancellation') return workerCancel(reason)
            return workerResolveCancellation(
              modalAction === 'approve-cancellation' ? 'APPROVE' : 'REJECT',
              reason,
            )
          }}
        />
      )}
    </section>
  )
}
