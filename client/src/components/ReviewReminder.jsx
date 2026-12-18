import { Link } from 'react-router-dom'

function formatDate(value) {
  const date = value?.date || value
  if (!date) return ''
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(date))
}

export default function ReviewReminder({ booking }) {
  return (
    <article className="review-reminder">
      <div>
        <span className="eyebrow">{booking.categoryId?.categoryName || 'COMPLETED SERVICE'}</span>
        <h3 className="h6 fw-bold mt-1 mb-1">{booking.serviceTitle}</h3>
        <p className="small text-secondary mb-0">
          {booking.workerId?.name ? `With ${booking.workerId.name} · ` : ''}
          Completed {formatDate(booking.updatedAt || booking.createdAt)}
        </p>
      </div>
      <Link className="btn btn-sm btn-outline-primary" to={`/customer/bookings/${booking._id}/review`}>
        Write a review
      </Link>
    </article>
  )
}
