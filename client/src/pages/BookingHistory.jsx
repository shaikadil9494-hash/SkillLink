import { useEffect, useState } from 'react'
import BookingCard from '../components/BookingCard'
import EmptyState from '../components/EmptyState'
import ErrorMessage from '../components/ErrorMessage'
import LoadingSpinner from '../components/LoadingSpinner'
import Pagination from '../components/Pagination'
import ServiceRequestCard from '../components/ServiceRequestCard'
import api, { getApiError } from '../services/api'

const pageSize = 10
const historyStatuses = ['REJECTED', 'CANCELLED']
const bookingStatuses = ['COMPLETED', 'CANCELLED', 'REJECTED']

export default function BookingHistory() {
  const [status, setStatus] = useState('ALL')
  const [requests, setRequests] = useState([])
  const [bookings, setBookings] = useState([])
  const [requestPagination, setRequestPagination] = useState({ page: 1, pages: 0 })
  const [bookingPagination, setBookingPagination] = useState({ page: 1, pages: 0 })
  const [requestPage, setRequestPage] = useState(1)
  const [bookingPage, setBookingPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    const requestStatus = status === 'ALL'
      ? historyStatuses.join(',')
      : historyStatuses.includes(status) ? status : ''
    const bookingStatus = status === 'ALL'
      ? bookingStatuses.join(',')
      : bookingStatuses.includes(status) ? status : ''
    const requestsCall = requestStatus
      ? api.get('/requests/my-requests', {
          params: { status: requestStatus, page: requestPage, limit: pageSize },
        })
      : Promise.resolve({ data: { requests: [], pagination: { page: 1, pages: 0 } } })
    const bookingsCall = bookingStatus
      ? api.get('/bookings/customer', {
          params: { status: bookingStatus, page: bookingPage, limit: pageSize },
        })
      : Promise.resolve({ data: { bookings: [], pagination: { page: 1, pages: 0 } } })
    Promise.all([requestsCall, bookingsCall])
      .then(([requestResponse, bookingResponse]) => {
        if (!active) return
        setRequests(requestResponse.data.requests.filter((item) => !item.bookingId))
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
  }, [bookingPage, requestPage, status])

  function changeStatus(value) {
    setLoading(true)
    setStatus(value)
    setRequestPage(1)
    setBookingPage(1)
  }

  return (
    <section className="booking-page">
      <header className="dashboard-welcome mb-4">
        <span className="eyebrow">PAST SERVICE ACTIVITY</span>
        <h1 className="h2 fw-bold mt-2">Booking history</h1>
        <p className="text-secondary mb-3">Review completed services, cancellations, and declined requests.</p>
        <label className="form-label" htmlFor="history-status">Filter by status</label>
        <select
          className="form-select history-status-select"
          id="history-status"
          value={status}
          onChange={(event) => changeStatus(event.target.value)}
        >
          <option value="ALL">All history</option>
          {['COMPLETED', 'CANCELLED', 'REJECTED'].map((value) => (
            <option value={value} key={value}>{value.replaceAll('_', ' ')}</option>
          ))}
        </select>
      </header>
      <ErrorMessage message={error} />
      {loading ? <LoadingSpinner label="Loading booking history…" /> : (
        <>
          {requests.length > 0 && (
            <section className="mb-5">
              <h2 className="h4 fw-bold mb-3">Service requests</h2>
              <div className="booking-card-list">
                {requests.map((request) => <ServiceRequestCard key={request._id} request={request} />)}
              </div>
              <Pagination
                page={requestPagination.page}
                pages={requestPagination.pages}
                onChange={(value) => { setLoading(true); setRequestPage(value) }}
              />
            </section>
          )}
          <section>
            <h2 className="h4 fw-bold mb-3">Bookings</h2>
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
            ) : requests.length === 0 ? (
              <EmptyState title="No booking history" message="Completed or closed service activity will appear here." />
            ) : null}
          </section>
        </>
      )}
    </section>
  )
}
