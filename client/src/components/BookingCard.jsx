import { Link } from 'react-router-dom'
import RequestStatusBadge from './RequestStatusBadge'
import { getApiAssetUrl } from '../services/api'

function formatDate(date) {
  if (!date) return 'Not scheduled'
  const parsed = new Date(`${date}T00:00:00`)
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(parsed)
}

export default function BookingCard({ booking, role = 'CUSTOMER' }) {
  const isCustomer = role === 'CUSTOMER'
  const participant = isCustomer ? booking.workerId : booking.customerId
  const participantName = participant?.name || (isCustomer ? 'Worker' : 'Customer')
  const categoryName = booking.categoryId?.categoryName || 'Service'
  const schedule = booking.confirmedSchedule || booking.preferredSchedule
  const profileImage = booking.workerProfileId?.profileImage
  const workerId = booking.workerId?._id || booking.workerId
  const profileImageUrl = profileImage && workerId
    ? `/api/workers/${workerId}/profile-image`
    : ''
  const detailsPath = isCustomer
    ? `/customer/bookings/${booking._id}`
    : `/worker/bookings/${booking._id}`

  return (
    <article className="booking-card">
      <div className="d-flex justify-content-between align-items-start gap-3">
        <div className="d-flex align-items-center gap-3">
          {isCustomer && profileImageUrl && (
            <img className="booking-avatar" src={getApiAssetUrl(profileImageUrl)} alt="" />
          )}
          <div>
            <span className="eyebrow">{categoryName}</span>
            <h2 className="h5 fw-bold mt-1 mb-1">{booking.serviceTitle}</h2>
            <p className="small text-secondary mb-0">
              {isCustomer ? 'Worker' : 'Customer'}: {participantName}
            </p>
          </div>
        </div>
        <RequestStatusBadge status={booking.status} />
      </div>
      <p className="text-secondary booking-description mt-3">{booking.description}</p>
      {booking.scheduleProposal?.status === 'PENDING' && (
        <p className="alert alert-info py-2 mb-3">
          The worker has proposed a new schedule. Review the booking to respond.
        </p>
      )}
      {booking.cancellationRequest?.status === 'PENDING' && (
        <p className="alert alert-warning py-2 mb-3">A cancellation request needs a response.</p>
      )}
      <dl className="booking-summary">
        <div>
          <dt>{booking.confirmedSchedule ? 'Confirmed date' : 'Preferred date'}</dt>
          <dd>{formatDate(schedule?.date)}</dd>
        </div>
        <div>
          <dt>{booking.confirmedSchedule ? 'Confirmed time' : 'Preferred time'}</dt>
          <dd>{schedule?.startTime}–{schedule?.endTime}</dd>
        </div>
        <div>
          <dt>Location</dt>
          <dd>{[booking.area, booking.city].filter(Boolean).join(', ')}</dd>
        </div>
      </dl>
      <div className="d-flex flex-wrap gap-2">
        <Link to={detailsPath} className="btn btn-outline-primary btn-sm">View booking</Link>
        <Link to={`${detailsPath}/tracking`} className="btn btn-outline-secondary btn-sm">Track progress</Link>
        {isCustomer && booking.status === 'COMPLETED' && (
          booking.review ? (
            <Link to={`/customer/reviews/${booking.review._id}`} className="btn btn-outline-primary btn-sm">
              View review
            </Link>
          ) : (
            <Link to={`/customer/bookings/${booking._id}/review`} className="btn btn-primary btn-sm">
              Write a review
            </Link>
          )
        )}
      </div>
    </article>
  )
}
