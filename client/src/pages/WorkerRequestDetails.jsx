import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import BookingStatusTimeline from '../components/BookingStatusTimeline'
import CancellationModal from '../components/CancellationModal'
import ErrorMessage from '../components/ErrorMessage'
import LoadingSpinner from '../components/LoadingSpinner'
import RequestStatusBadge from '../components/RequestStatusBadge'
import ScheduleForm from '../components/ScheduleForm'
import api, { getApiError } from '../services/api'

function formatDate(value) {
  return value
    ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(`${value}T00:00:00`))
    : 'Not scheduled'
}

export default function WorkerRequestDetails() {
  const { requestId } = useParams()
  const [request, setRequest] = useState(null)
  const [booking, setBooking] = useState(null)
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [rejectOpen, setRejectOpen] = useState(false)

  const loadRequest = useCallback(async () => {
    try {
      const { data } = await api.get(`/worker/requests/${requestId}`)
      setRequest(data.request)
      setBooking(data.booking)
      setError('')
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setLoading(false)
    }
  }, [requestId])

  useEffect(() => {
    let active = true
    api.get(`/worker/requests/${requestId}`)
      .then(({ data }) => {
        if (!active) return
        setRequest(data.request)
        setBooking(data.booking)
        setError('')
      })
      .catch((requestError) => {
        if (active) setError(getApiError(requestError))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [requestId])

  async function performAction(action, successMessage) {
    setActionLoading(true)
    setError('')
    setSuccess('')
    try {
      await action()
      setSuccess(successMessage)
      window.dispatchEvent(new Event('skilllink:notifications-changed'))
      await loadRequest()
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setActionLoading(false)
    }
  }

  async function acceptRequest() {
    if (!window.confirm('Accept this request at the customer’s preferred time?')) return
    await performAction(
      () => api.patch(`/worker/requests/${requestId}/accept`, {}),
      'The request was accepted and the booking is confirmed.',
    )
  }

  async function rejectRequest(reason) {
    await performAction(
      () => api.patch(`/worker/requests/${requestId}/reject`, { reason }),
      'The request was rejected.',
    )
    setRejectOpen(false)
  }

  async function proposeSchedule(schedule) {
    await performAction(
      () => api.patch(`/worker/requests/${requestId}/propose-schedule`, schedule),
      'Your schedule proposal was sent to the customer.',
    )
  }

  if (loading) return <LoadingSpinner label="Loading request details…" />
  if (!request) {
    return (
      <section className="booking-page">
        <ErrorMessage message={error || 'Service request not found.'} />
        <Link to="/worker/service-requests" className="btn btn-outline-primary">Back to requests</Link>
      </section>
    )
  }

  const scheduleProposalPending = booking?.scheduleProposal?.status === 'PENDING'
  const requestPending = request.status === 'PENDING'

  return (
    <section className="booking-page">
      <Link to="/worker/service-requests" className="btn btn-sm btn-outline-secondary mb-3">Back to requests</Link>
      <header className="dashboard-welcome mb-4">
        <span className="eyebrow">{request.categoryId?.categoryName || 'SERVICE REQUEST'}</span>
        <div className="d-flex flex-wrap justify-content-between align-items-start gap-3">
          <div>
            <h1 className="h2 fw-bold mt-2">{request.serviceTitle}</h1>
            <p className="text-secondary mb-0">Requested by {request.customerId?.name || 'Customer'}</p>
          </div>
          <RequestStatusBadge status={request.status} />
        </div>
      </header>
      <ErrorMessage message={error} />
      {success && <div className="alert alert-success" role="status">{success}</div>}
      <div className="row g-4">
        <div className="col-xl-7">
          <section className="dashboard-panel">
            <h2 className="h5 fw-bold">Service details</h2>
            <p className="text-secondary">{request.description}</p>
            <dl className="booking-summary">
              <div><dt>Preferred date</dt><dd>{formatDate(request.preferredDate)}</dd></div>
              <div><dt>Preferred time</dt><dd>{request.preferredTime}–{request.preferredEndTime}</dd></div>
              <div><dt>Address</dt><dd>{request.serviceAddress}, {request.area}, {request.city} {request.pincode}</dd></div>
            </dl>
            {request.additionalInstructions && (
              <div className="booking-note"><strong>Instructions:</strong> {request.additionalInstructions}</div>
            )}
            {request.rejectionReason && (
              <div className="alert alert-danger mt-3 mb-0">Rejection reason: {request.rejectionReason}</div>
            )}
            {booking?.scheduleProposal?.status === 'PENDING' && (
              <div className="alert alert-info mt-3 mb-0">
                Schedule proposal awaiting customer approval: {formatDate(booking.scheduleProposal.date)} · {booking.scheduleProposal.startTime}–{booking.scheduleProposal.endTime}
              </div>
            )}
          </section>
          {booking && (
            <section className="dashboard-panel mt-4">
              <h2 className="h5 fw-bold">Booking status history</h2>
              <BookingStatusTimeline history={booking.statusHistory} />
            </section>
          )}
        </div>
        <div className="col-xl-5">
          {requestPending && !scheduleProposalPending && (
            <section className="dashboard-panel">
              <h2 className="h5 fw-bold">Respond to the request</h2>
              <p className="small text-secondary">Accept the preferred time if there is no conflict, or propose a different schedule.</p>
              <div className="d-flex flex-wrap gap-2 mb-4">
                <button type="button" className="btn btn-primary" onClick={acceptRequest} disabled={actionLoading}>
                  Accept preferred time
                </button>
                <button type="button" className="btn btn-outline-danger" onClick={() => setRejectOpen(true)} disabled={actionLoading}>
                  Reject request
                </button>
              </div>
              <h3 className="h6 fw-bold">Propose another schedule</h3>
              <ScheduleForm
                initialSchedule={{
                  date: request.preferredDate,
                  startTime: request.preferredTime,
                  endTime: request.preferredEndTime,
                }}
                onSubmit={proposeSchedule}
                loading={actionLoading}
              />
            </section>
          )}
        </div>
      </div>
      {rejectOpen && (
        <CancellationModal
          title="Reject this service request?"
          message="The reason will be shared with the customer."
          reasonLabel="Rejection reason"
          reasonRequired
          confirmLabel="Reject request"
          loading={actionLoading}
          onClose={() => setRejectOpen(false)}
          onConfirm={rejectRequest}
        />
      )}
    </section>
  )
}
