import { useEffect, useState } from 'react'
import EmptyState from '../components/EmptyState'
import ErrorMessage from '../components/ErrorMessage'
import LoadingSpinner from '../components/LoadingSpinner'
import RatingDistribution from '../components/RatingDistribution'
import ReviewCard from '../components/ReviewCard'
import StarRating from '../components/StarRating'
import api, { getApiError } from '../services/api'

export default function WorkerRatingSummary() {
  const [summary, setSummary] = useState(null)
  const [reviews, setReviews] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    api.get('/worker/ratings/summary')
      .then(({ data }) => {
        if (!active) return
        setSummary(data.ratingSummary)
        setReviews(data.latestReviews)
      })
      .catch((requestError) => {
        if (active) setError(getApiError(requestError))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [])

  if (loading) return <LoadingSpinner label="Loading ratings…" />

  return (
    <section className="review-page">
      <header className="dashboard-welcome mb-4">
        <span className="eyebrow">WORKER REPUTATION</span>
        <h1 className="h2 fw-bold mt-2">Ratings and reviews</h1>
        <p className="text-secondary mb-0">A summary calculated from your visible customer reviews.</p>
      </header>
      <ErrorMessage message={error} />
      {summary && (
        <div className="row g-4 mb-4">
          <div className="col-lg-5">
            <section className="dashboard-panel h-100">
              <p className="stat-label">Average rating</p>
              {summary.totalReviews ? (
                <>
                  <p className="display-5 fw-bold mb-1">{summary.averageOverallRating.toFixed(1)}</p>
                  <StarRating value={summary.averageOverallRating} />
                  <p className="small text-secondary mt-2">{summary.totalReviews} customer reviews</p>
                </>
              ) : (
                <p className="text-secondary mb-0">No reviews yet.</p>
              )}
              <RatingDistribution
                distribution={summary.ratingDistribution}
                totalReviews={summary.totalReviews}
              />
            </section>
          </div>
          <div className="col-lg-7">
            <section className="dashboard-panel h-100">
              <h2 className="h5 fw-bold">Service dimensions</h2>
              <dl className="rating-dimensions">
                {[
                  ['Service quality', summary.averageServiceQuality],
                  ['Professionalism', summary.averageProfessionalism],
                  ['Communication', summary.averageCommunication],
                  ['Punctuality', summary.averagePunctuality],
                ].map(([label, value]) => (
                  <div key={label}><dt>{label}</dt><dd>{value.toFixed(1)} / 5</dd></div>
                ))}
              </dl>
            </section>
          </div>
        </div>
      )}
      <section>
        <h2 className="h4 fw-bold mb-3">Latest feedback</h2>
        {reviews.length ? (
          <div className="review-card-list">
            {reviews.map((review) => <ReviewCard key={review._id} review={review} role="WORKER" />)}
          </div>
        ) : (
          <EmptyState title="No reviews yet" message="Your customer feedback will appear here." />
        )}
      </section>
    </section>
  )
}
