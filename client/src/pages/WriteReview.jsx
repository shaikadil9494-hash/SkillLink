import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import ErrorMessage from '../components/ErrorMessage'
import LoadingSpinner from '../components/LoadingSpinner'
import ReviewForm from '../components/ReviewForm'
import api, { getApiError } from '../services/api'

export default function WriteReview() {
  const { bookingId } = useParams()
  const navigate = useNavigate()
  const [booking, setBooking] = useState(null)
  const [review, setReview] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    api.get(`/reviews/booking/${bookingId}`)
      .then(({ data }) => {
        if (!active) return
        setBooking(data.booking)
        setReview(data.review)
      })
      .catch((requestError) => {
        if (active) setError(getApiError(requestError))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [bookingId])

  async function saveReview(values) {
    setSaving(true)
    setError('')
    try {
      const { data } = review
        ? await api.put(`/reviews/${review._id}`, values)
        : await api.post('/reviews', { bookingId, ...values })
      window.dispatchEvent(new Event('skilllink:notifications-changed'))
      navigate(`/customer/reviews/${data.review._id}`, {
        replace: true,
        state: { message: review ? 'Your review was updated.' : 'Thank you for sharing your review.' },
      })
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <LoadingSpinner label="Loading completed booking…" />

  const reviewEditable = review?.canEdit

  return (
    <section className="review-page">
      <Link to={`/customer/bookings/${bookingId}`} className="btn btn-sm btn-outline-secondary mb-3">
        Back to booking
      </Link>
      <header className="dashboard-welcome mb-4">
        <span className="eyebrow">SERVICE FEEDBACK</span>
        <h1 className="h2 fw-bold mt-2">{review ? 'Edit your review' : 'Review completed service'}</h1>
        {booking && (
          <>
            <p className="text-secondary mb-1">
              {booking.serviceTitle} · {booking.worker?.name || 'Worker'} · {booking.category?.categoryName || 'Service'}
            </p>
            <p className="small text-secondary mb-0">Booking ID: {booking.id}</p>
          </>
        )}
      </header>
      <ErrorMessage message={error} />
      {!booking ? null : booking.status !== 'COMPLETED' ? (
        <div className="alert alert-info">
          Reviews are available after the booking has been completed.
        </div>
      ) : review && !reviewEditable ? (
        <div className="alert alert-warning">
          This review is outside the 14-day editing period.
          <Link className="alert-link ms-1" to={`/customer/reviews/${review._id}`}>View review</Link>
        </div>
      ) : review && !review.isVisible ? (
        <div className="alert alert-info">This review is not currently editable.</div>
      ) : (
        <section className="dashboard-panel review-form-panel">
          <ReviewForm initialReview={review} loading={saving} onSubmit={saveReview} />
        </section>
      )}
    </section>
  )
}
