import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import EmptyState from '../components/EmptyState'
import ErrorMessage from '../components/ErrorMessage'
import LoadingSpinner from '../components/LoadingSpinner'
import ReviewCard from '../components/ReviewCard'
import useAuth from '../context/useAuth'
import api, { getApiError } from '../services/api'

export default function ReviewDetails() {
  const { reviewId } = useParams()
  const location = useLocation()
  const { user } = useAuth()
  const [review, setReview] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    api.get(`/reviews/${reviewId}`)
      .then(({ data }) => {
        if (active) setReview(data.review)
      })
      .catch((requestError) => {
        if (active) setError(getApiError(requestError))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [reviewId])

  if (loading) return <LoadingSpinner label="Loading review…" />

  const isOwner = review?.customerId?._id === user.id
  const canEdit = isOwner && review.canEdit
  const bookingId = review?.bookingId?._id || review?.bookingId

  return (
    <section className="review-page">
      <header className="dashboard-welcome mb-4">
        <span className="eyebrow">SERVICE FEEDBACK</span>
        <h1 className="h2 fw-bold mt-2">Review details</h1>
      </header>
      {location.state?.message && <div className="alert alert-success" role="status">{location.state.message}</div>}
      <ErrorMessage message={error} />
      {review ? (
        <>
          <ReviewCard review={review} role={user.role} />
          <div className="d-flex flex-wrap gap-2 mt-3">
            {bookingId && (
              <Link
                className="btn btn-outline-primary"
                to={user.role === 'WORKER' ? `/worker/bookings/${bookingId}` : `/customer/bookings/${bookingId}`}
              >
                View booking
              </Link>
            )}
            {canEdit && (
              <Link className="btn btn-primary" to={`/customer/bookings/${bookingId}/review`}>
                Edit review
              </Link>
            )}
            <Link
              className="btn btn-outline-secondary"
              to={user.role === 'WORKER' ? '/worker/reviews' : '/customer/reviews'}
            >
              Back to reviews
            </Link>
          </div>
        </>
      ) : (
        <EmptyState title="Review not found" message="This review may be unavailable or you may not have permission to view it." />
      )}
    </section>
  )
}
