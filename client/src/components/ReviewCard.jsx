import { Link } from 'react-router-dom'
import StarRating from './StarRating'

function formatDate(value) {
  if (!value) return ''
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(value))
}

export default function ReviewCard({ review, role = 'CUSTOMER', showBooking = true }) {
  const participant = role === 'WORKER' ? review.customerId : review.workerId
  const participantName = participant?.name || (role === 'WORKER' ? 'Customer' : 'Worker')
  const bookingId = review.bookingId?._id || review.bookingId

  return (
    <article className="review-card">
      <div className="d-flex flex-wrap justify-content-between align-items-start gap-3">
        <div>
          <p className="small text-secondary mb-1">
            {role === 'WORKER' ? 'Review from' : 'Review for'} <strong>{participantName}</strong>
          </p>
          <StarRating value={review.overallRating} label="Overall rating" />
        </div>
        <time className="small text-secondary" dateTime={review.updatedAt || review.createdAt}>
          {formatDate(review.updatedAt || review.createdAt)}
          {review.updatedAt && review.createdAt !== review.updatedAt ? ' · edited' : ''}
        </time>
      </div>
      {review.categoryId?.categoryName && (
        <span className="review-category">{review.categoryId.categoryName}</span>
      )}
      <p className="review-card-text">{review.reviewText}</p>
      <div className="review-subratings">
        {[
          ['Quality', review.serviceQuality],
          ['Professionalism', review.professionalism],
          ['Communication', review.communication],
          ['Punctuality', review.punctuality],
        ].map(([label, value]) => (
          <span key={label}>{label}: <strong>{value}/5</strong></span>
        ))}
      </div>
      {showBooking && bookingId && review.bookingId?.serviceTitle && (
        <Link
          className="small fw-semibold mt-3 d-inline-block"
          to={role === 'WORKER' ? `/worker/bookings/${bookingId}` : `/customer/bookings/${bookingId}`}
        >
          {review.bookingId.serviceTitle}
        </Link>
      )}
      {review.workerCurrentRating && (
        <p className="small text-secondary mt-2 mb-0">
          Worker’s current rating: {review.workerCurrentRating.averageOverallRating.toFixed(1)}
          {' '}({review.workerCurrentRating.totalReviews} reviews)
        </p>
      )}
    </article>
  )
}
