import RequestStatusBadge from './RequestStatusBadge'

function formatDate(value) {
  if (!value) return ''
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))
}

export default function BookingStatusTimeline({ history = [] }) {
  if (!history.length) return <p className="text-secondary mb-0">No status changes recorded.</p>

  return (
    <ol className="booking-timeline">
      {history.map((event, index) => (
        <li className="booking-timeline-item" key={`${event.to}-${event.at}-${index}`}>
          <div className="d-flex flex-wrap align-items-center gap-2">
            <RequestStatusBadge status={event.to} />
            <time className="small text-secondary" dateTime={event.at}>
              {formatDate(event.at)}
            </time>
          </div>
          {event.message && <p className="small text-secondary mt-2 mb-0">{event.message}</p>}
          {event.updatedBy?.name && (
            <p className="small text-secondary mt-1 mb-0">Updated by {event.updatedBy.name}</p>
          )}
        </li>
      ))}
    </ol>
  )
}
