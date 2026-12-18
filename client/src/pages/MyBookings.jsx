import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import BookingCard from '../components/BookingCard'
import CancellationModal from '../components/CancellationModal'
import EmptyState from '../components/EmptyState'
import ErrorMessage from '../components/ErrorMessage'
import LoadingSpinner from '../components/LoadingSpinner'
import Pagination from '../components/Pagination'
import ServiceRequestCard from '../components/ServiceRequestCard'
import api, { getApiError } from '../services/api'

const pageSize = 8

export default function MyBookings() {
  const location = useLocation()
  const [requests, setRequests] = useState([])
  const [bookings, setBookings] = useState([])
  const [requestPagination, setRequestPagination] = useState({ page: 1, pages: 0 })
  const [bookingPagination, setBookingPagination] = useState({ page: 1, pages: 0 })
  const [requestPage, setRequestPage] = useState(1)
  const [bookingPage, setBookingPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(location.state?.message || '')
  const [cancelRequest, setCancelRequest] = useState(null)

  const loadBookings = useCallback(async () => {
    try {
      const [requestResponse, bookingResponse] = await Promise.all([
        api.get('/requests/my-requests', { params: { page: requestPage, limit: pageSize } }),
        api.get('/bookings/customer', { params: { page: bookingPage, limit: pageSize } }),
      ])
      setRequests(requestResponse.data.requests)
      setRequestPagination(requestResponse.data.pagination)
      setBookings(bookingResponse.data.bookings)
      setBookingPagination(bookingResponse.data.pagination)
      setError('')
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setLoading(false)
    }
  }, [bookingPage, requestPage])

  useEffect(() => {
    let active = true
    Promise.all([
      api.get('/requests/my-requests', { params: { page: requestPage, limit: pageSize } }),
      api.get('/bookings/customer', { params: { page: bookingPage, limit: pageSize } }),
    ])
      .then(([requestResponse, bookingResponse]) => {
        if (!active) return
        setRequests(requestResponse.data.requests)
        setRequestPagination(requestResponse.data.pagination)
        setBookings(bookingResponse.data.bookings)
        setBookingPagination(bookingResponse.data.pagination)
        setError('')
      })
      .catch((requestError) => {
        if (active) setError(getApiError(requestError))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [bookingPage, requestPage])

  async function cancelPendingRequest(reason) {
    if (!cancelRequest) return
    setActionLoading(true)
    setError('')
    try {
      await api.patch(`/requests/${cancelRequest._id}/cancel`, { reason })
      setCancelRequest(null)
      setSuccess('Your pending service request was cancelled.')
      window.dispatchEvent(new Event('skilllink:notifications-changed'))
      await loadBookings()
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setActionLoading(false)
    }
  }

  return (
    <section className="booking-page">
      <header className="dashboard-welcome mb-4">
        <span className="eyebrow">CUSTOMER BOOKINGS</span>
        <div className="d-flex flex-wrap justify-content-between align-items-end gap-3">
          <div>
            <h1 className="h2 fw-bold mt-2">My bookings</h1>
            <p className="text-secondary mb-0">Track service requests and confirmed appointments.</p>
          </div>
          <Link to="/customer/find-workers" className="btn btn-primary">Find a worker</Link>
        </div>
      </header>
      <ErrorMessage message={error} />
      {success && <div className="alert alert-success" role="status">{success}</div>}
      {loading ? <LoadingSpinner label="Loading your service activity…" /> : (
        <>
          <section className="mb-5">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
              <div>
                <h2 className="h4 fw-bold mb-1">Service requests</h2>
                <p className="small text-secondary mb-0">Requests that have not become bookings yet.</p>
              </div>
              <Link to="/customer/booking-history" className="small fw-semibold">View booking history</Link>
            </div>
            {requests.filter((request) => !request.bookingId).length ? (
              <>
                <div className="booking-card-list">
                  {requests.filter((request) => !request.bookingId).map((request) => (
                    <ServiceRequestCard
                      key={request._id}
                      request={request}
                      onCancel={request.status === 'PENDING' ? () => setCancelRequest(request) : undefined}
                    />
                  ))}
                </div>
                <Pagination
                  page={requestPagination.page}
                  pages={requestPagination.pages}
                  onChange={(value) => { setLoading(true); setRequestPage(value) }}
                />
              </>
            ) : (
              <EmptyState
                title="No service requests yet"
                message="Browse approved workers and send a request when you find the right professional."
                action={<Link to="/customer/find-workers" className="btn btn-outline-primary">Find workers</Link>}
              />
            )}
          </section>
          <section>
            <div className="d-flex justify-content-between align-items-center gap-2 mb-3">
              <div>
                <h2 className="h4 fw-bold mb-1">Bookings</h2>
                <p className="small text-secondary mb-0">Appointments, schedule proposals, and booking status.</p>
              </div>
            </div>
            {bookings.length ? (
              <>
                <div className="booking-card-list">
                  {bookings.map((booking) => <BookingCard key={booking._id} booking={booking} />)}
                </div>
                <Pagination
                  page={bookingPagination.page}
                  pages={bookingPagination.pages}
                  onChange={(value) => { setLoading(true); setBookingPage(value) }}
                />
              </>
            ) : (
              <EmptyState
                title="No bookings yet"
                message="A booking will appear here after a worker accepts your request or proposes a schedule."
              />
            )}
          </section>
        </>
      )}
      {cancelRequest && (
        <CancellationModal
          title="Cancel this service request?"
          message="The worker will be notified that you cancelled the pending request."
          reasonLabel="Cancellation reason (optional)"
          confirmLabel="Cancel request"
          loading={actionLoading}
          onClose={() => setCancelRequest(null)}
          onConfirm={cancelPendingRequest}
        />
      )}
    </section>
  )
}
