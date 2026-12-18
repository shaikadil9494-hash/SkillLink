import { Link } from 'react-router-dom'
import RequestStatusBadge from './RequestStatusBadge'

function formatDate(value) {
  if (!value) return 'Not scheduled'
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' })
    .format(new Date(`${value}T00:00:00`))
}

export default function ServiceRequestCard({
  request,
  role = 'CUSTOMER',
  onCancel,
  onAccept,
  onReject,
}) {
  const isCustomer = role === 'CUSTOMER'
  const participant = isCustomer ? request.workerId : request.customerId
  const participantName = participant?.name || (isCustomer ? 'Worker' : 'Customer')
  const categoryName = request.categoryId?.categoryName || 'Service'
  const detailsPath = `/worker/service-requests/${request._id}`

  return (
    <article className="booking-card">
      <div className="d-flex justify-content-between align-items-start gap-3">
        <div>
          <span className="eyebrow">{categoryName}</span>
          <h2 className="h5 fw-bold mt-1 mb-1">{request.serviceTitle}</h2>
          <p className="small text-secondary mb-0">
            {isCustomer ? 'Worker' : 'Customer'}: {participantName}
          </p>
        </div>
        <RequestStatusBadge status={request.status} />
      </div>
      <p className="text-secondary booking-description mt-3">{request.description}</p>
      <dl className="booking-summary">
        <div><dt>Preferred date</dt><dd>{formatDate(request.preferredDate)}</dd></div>
        <div><dt>Preferred time</dt><dd>{request.preferredTime}–{request.preferredEndTime}</dd></div>
        <div><dt>Location</dt><dd>{[request.area, request.city].filter(Boolean).join(', ')}</dd></div>
      </dl>
      <div className="d-flex flex-wrap gap-2">
        {isCustomer ? (
          <>
            {request.status === 'PENDING' && !request.bookingId && onCancel && (
              <button type="button" className="btn btn-outline-danger btn-sm" onClick={onCancel}>
                Cancel request
              </button>
            )}
          </>
        ) : (
          <>
            <Link to={detailsPath} className="btn btn-outline-primary btn-sm">View request</Link>
            {request.status === 'PENDING' && onAccept && (
              <button type="button" className="btn btn-primary btn-sm" onClick={onAccept}>
                Accept
              </button>
            )}
            {request.status === 'PENDING' && onReject && (
              <button type="button" className="btn btn-outline-danger btn-sm" onClick={onReject}>
                Reject
              </button>
            )}
          </>
        )}
      </div>
    </article>
  )
}
