import { useEffect, useState } from 'react'
import BookingCard from '../components/BookingCard'
import EmptyState from '../components/EmptyState'
import ErrorMessage from '../components/ErrorMessage'
import LoadingSpinner from '../components/LoadingSpinner'
import Pagination from '../components/Pagination'
import api, { getApiError } from '../services/api'

const pageSize = 10

export default function WorkerBookings() {
  const [bookings, setBookings] = useState([])
  const [pagination, setPagination] = useState({ page: 1, pages: 0 })
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    api.get('/bookings/worker', {
      params: { status: 'PENDING,ACCEPTED,IN_PROGRESS', page, limit: pageSize },
    })
      .then(({ data }) => {
        if (!active) return
        setBookings(data.bookings)
        setPagination(data.pagination)
        setError('')
      })
      .catch((requestError) => {
        if (active) setError(getApiError(requestError))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [page])

  return (
    <section className="booking-page">
      <header className="dashboard-welcome mb-4">
        <span className="eyebrow">WORKER BOOKINGS</span>
        <h1 className="h2 fw-bold mt-2">Upcoming bookings</h1>
        <p className="text-secondary mb-0">Review confirmed services and act on schedule or cancellation requests.</p>
      </header>
      <ErrorMessage message={error} />
      {loading ? <LoadingSpinner label="Loading bookings…" /> : bookings.length ? (
        <>
          <div className="booking-card-list">
            {bookings.map((booking) => <BookingCard key={booking._id} booking={booking} role="WORKER" />)}
          </div>
          <Pagination
            page={pagination.page}
            pages={pagination.pages}
            onChange={(value) => { setLoading(true); setPage(value) }}
          />
        </>
      ) : (
        <EmptyState
          title="No upcoming bookings"
          message="Accepted requests and schedule proposals will appear here."
        />
      )}
    </section>
  )
}
