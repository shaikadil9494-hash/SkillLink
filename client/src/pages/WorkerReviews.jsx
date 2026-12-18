import { useEffect, useState } from 'react'
import EmptyState from '../components/EmptyState'
import ErrorMessage from '../components/ErrorMessage'
import LoadingSpinner from '../components/LoadingSpinner'
import Pagination from '../components/Pagination'
import ReviewCard from '../components/ReviewCard'
import useAuth from '../context/useAuth'
import api, { getApiError } from '../services/api'

const pageSize = 10

export default function WorkerReviews() {
  const { user } = useAuth()
  const [reviews, setReviews] = useState([])
  const [pagination, setPagination] = useState({ page: 1, pages: 0 })
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    api.get(`/reviews/worker/${user.id}`, { params: { page, limit: pageSize } })
      .then(({ data }) => {
        if (!active) return
        setReviews(data.reviews)
        setPagination(data.pagination)
      })
      .catch((requestError) => {
        if (active) setError(getApiError(requestError))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [page, user.id])

  return (
    <section className="review-page">
      <header className="dashboard-welcome mb-4">
        <span className="eyebrow">CUSTOMER FEEDBACK</span>
        <h1 className="h2 fw-bold mt-2">My reviews</h1>
        <p className="text-secondary mb-0">Feedback from your completed services.</p>
      </header>
      <ErrorMessage message={error} />
      {loading ? <LoadingSpinner label="Loading customer reviews…" /> : reviews.length ? (
        <>
          <div className="review-card-list">
            {reviews.map((review) => <ReviewCard key={review._id} review={review} role="WORKER" />)}
          </div>
          <Pagination page={pagination.page} pages={pagination.pages} onChange={(value) => {
            setLoading(true)
            setPage(value)
          }} />
        </>
      ) : (
        <EmptyState title="No customer reviews yet" message="Reviews will appear here after customers share feedback on completed work." />
      )}
    </section>
  )
}
