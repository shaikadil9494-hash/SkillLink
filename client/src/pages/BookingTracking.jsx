import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import BookingTimeline from '../components/BookingTimeline'
import ErrorMessage from '../components/ErrorMessage'
import LoadingSpinner from '../components/LoadingSpinner'
import useAuth from '../context/useAuth'
import api, { getApiError } from '../services/api'

export default function BookingTracking() {
  const { bookingId } = useParams()
  const { user } = useAuth()
  const isCustomer = user.role === 'CUSTOMER'
  const [tracking, setTracking] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    api.get(`/bookings/${bookingId}/tracking`)
      .then(({ data }) => {
        if (active) setTracking(data)
      })
      .catch((requestError) => {
        if (active) setError(getApiError(requestError))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [bookingId])

  if (loading) return <LoadingSpinner label="Loading booking tracking…" />
  const booking = tracking?.booking

  return (
    <section className="booking-page">
      <Link
        to={isCustomer ? `/customer/bookings/${bookingId}` : `/worker/bookings/${bookingId}`}
        className="btn btn-sm btn-outline-secondary mb-3"
      >
        Back to booking
      </Link>
      <header className="dashboard-welcome mb-4">
        <span className="eyebrow">BOOKING TRACKING</span>
        <h1 className="h2 fw-bold mt-2">{booking?.serviceTitle || 'Service progress'}</h1>
        <p className="text-secondary mb-0">See verified booking events and schedule updates.</p>
      </header>
      <ErrorMessage message={error} />
      {booking && (
        <section className="dashboard-panel">
          <BookingTimeline status={tracking.currentStatus} events={tracking.timeline} />
        </section>
      )}
    </section>
  )
}
