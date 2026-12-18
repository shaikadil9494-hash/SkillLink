import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import EmptyState from '../components/EmptyState'
import ErrorMessage from '../components/ErrorMessage'
import LoadingSpinner from '../components/LoadingSpinner'
import Pagination from '../components/Pagination'
import ReviewCard from '../components/ReviewCard'
import api, { getApiError } from '../services/api'

const pageSize = 10

export default function MyReviews() {
  const [reviews, setReviews] = useState([])
  const [pagination, setPagination] = useState({ page: 1, pages: 0 })
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    api.get('/reviews/my-reviews', { params: { page, limit: pageSize } })
      .then(({ data }) => {
        if (!active) return
        setReviews(data.reviews)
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
    <section className="review-page">
      <header className="dashboard-welcome mb-4">
        <span className="eyebrow">CUSTOMER FEEDBACK</span>
        <h1 className="h2 fw-bold mt-2">My reviews</h1>
        <p className="text-secondary mb-0">Manage feedback you’ve shared about completed services.</p>
      </header>
      <ErrorMessage message={error} />
      {loading ? <LoadingSpinner label="Loading your reviews…" /> : reviews.length ? (
        <>
          <div className="review-card-list">
            {reviews.map((review) => (
              <div key={review._id}>
                <ReviewCard review={review} role="CUSTOMER" />
                <Link
                  className="small fw-semibold d-inline-block mt-2"
                  to={`/customer/reviews/${review._id}`}
                >
                  View or edit review
                </Link>
              </div>
            ))}
          </div>
          <Pagination page={pagination.page} pages={pagination.pages} onChange={(value) => {
            setLoading(true)
            setPage(value)
          }} />
        </>
      ) : (
        <EmptyState
          title="No reviews yet"
          message="After a booking is completed, you can share your experience here."
          action={<Link to="/customer/bookings" className="btn btn-outline-primary">View bookings</Link>}
        />
      )}
    </section>
  )
}
