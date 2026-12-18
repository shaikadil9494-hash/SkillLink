import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import AvailabilityBadge from '../components/AvailabilityBadge'
import ErrorMessage from '../components/ErrorMessage'
import LoadingSpinner from '../components/LoadingSpinner'
import RatingDistribution from '../components/RatingDistribution'
import ReviewCard from '../components/ReviewCard'
import StarRating from '../components/StarRating'
import api, { getApiAssetUrl, getApiError } from '../services/api'

export default function WorkerDetails() {
  const { workerId } = useParams()
  const [worker, setWorker] = useState(null)
  const [reviews, setReviews] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    Promise.all([
      api.get(`/workers/${workerId}`),
      api.get(`/workers/${workerId}/ratings`),
    ])
      .then(([{ data: workerData }, { data: ratingData }]) => {
        if (!active) return
        setWorker({ ...workerData.worker, ratingSummary: ratingData.ratingSummary })
        setReviews(ratingData.latestReviews)
      })
      .catch((requestError) => {
        if (active) setError(getApiError(requestError))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [workerId])

  if (loading) return <LoadingSpinner label="Loading worker profile…" />
  const availability = worker?.availability || {}

  return (
    <div>
      <Link to="/customer/find-workers" className="btn btn-sm btn-outline-secondary mb-3">Back to search</Link>
      <ErrorMessage message={error} />
      {worker && (
        <article className="worker-detail-card">
          <header className="worker-detail-header">
            {worker.profileImageUrl ? (
              <img className="worker-detail-avatar" src={getApiAssetUrl(worker.profileImageUrl)} alt={`${worker.name}'s profile`} />
            ) : (
              <span className="worker-detail-avatar worker-avatar-fallback" aria-hidden="true">
                {worker.name.slice(0, 1).toUpperCase()}
              </span>
            )}
            <div>
              <span className="eyebrow">APPROVED WORKER</span>
              <h1 className="h2 fw-bold mt-1">{worker.name}</h1>
              <p className="text-secondary mb-2">
                {[worker.serviceLocation.city, worker.serviceLocation.area].filter(Boolean).join(' · ')}
              </p>
              <AvailabilityBadge status={availability.status} />
              <div className="mt-3">
                <Link
                  to={`/customer/workers/${workerId}/request`}
                  className="btn btn-primary"
                >
                  Request service
                </Link>
              </div>
            </div>
          </header>
          <section className="mt-4">
            <h2 className="h5 fw-bold">Services</h2>
            <div className="d-flex flex-wrap gap-2 mb-3">
              {worker.serviceCategories.map((category) => (
                <span className="worker-category-chip" key={category.id}>{category.name}</span>
              ))}
            </div>
            <h2 className="h5 fw-bold">About {worker.name}</h2>
            <p className="text-secondary">{worker.description}</p>
            <p><strong>Experience:</strong> {worker.experience} year{worker.experience === 1 ? '' : 's'}</p>
            <p><strong>Skills:</strong> {(worker.skills || []).join(', ') || 'Not listed'}</p>
            <p><strong>Other service areas:</strong> {(worker.serviceLocation.areas || []).join(', ') || 'Not listed'}</p>
          </section>
          <section className="worker-reviews-section mt-4">
            <div className="row g-4">
              <div className="col-lg-5">
                <div className="dashboard-panel h-100">
                  <h2 className="h5 fw-bold">Customer ratings</h2>
                  {worker.ratingSummary.totalReviews ? (
                    <>
                      <div className="d-flex align-items-center gap-3 mb-3">
                        <span className="worker-detail-rating">{worker.ratingSummary.averageOverallRating.toFixed(1)}</span>
                        <div>
                          <StarRating value={worker.ratingSummary.averageOverallRating} />
                          <p className="small text-secondary mb-0">
                            {worker.ratingSummary.totalReviews} review{worker.ratingSummary.totalReviews === 1 ? '' : 's'}
                          </p>
                        </div>
                      </div>
                      <RatingDistribution
                        distribution={worker.ratingSummary.ratingDistribution}
                        totalReviews={worker.ratingSummary.totalReviews}
                      />
                    </>
                  ) : <p className="text-secondary mb-0">No reviews yet.</p>}
                </div>
              </div>
              <div className="col-lg-7">
                <div className="dashboard-panel h-100">
                  <h2 className="h5 fw-bold mb-3">Latest reviews</h2>
                  {reviews.length ? (
                    <div className="review-card-list">
                      {reviews.slice(0, 3).map((review) => (
                        <ReviewCard key={review._id} review={review} role="WORKER" showBooking={false} />
                      ))}
                    </div>
                  ) : <p className="text-secondary mb-0">No reviews yet.</p>}
                </div>
              </div>
            </div>
          </section>
          <section className="availability-summary mt-4">
            <h2 className="h6 fw-bold">General availability</h2>
            <p className="mb-1">
              {(availability.weekdays || []).length
                ? availability.weekdays.join(', ')
                : 'Days not specified'}
            </p>
            <p className="small text-secondary mb-0">
              {availability.startTime && availability.endTime
                ? `${availability.startTime}–${availability.endTime}`
                : 'Working hours not specified'} · This is general availability, not a confirmed appointment.
            </p>
          </section>
        </article>
      )}
    </div>
  )
}
