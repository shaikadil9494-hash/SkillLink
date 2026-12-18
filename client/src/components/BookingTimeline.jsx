import BookingStatusBadge from './BookingStatusBadge'

const eventLabels = {
  REQUEST_SUBMITTED: 'Service request submitted',
  REQUEST_ACCEPTED: 'Request accepted',
  REQUEST_REJECTED: 'Request rejected',
  REQUEST_CANCELLED: 'Request cancelled',
  BOOKING_CONFIRMED: 'Booking confirmed',
  SCHEDULE_PROPOSED: 'Schedule change proposed',
  SCHEDULE_APPROVED: 'Schedule change approved',
  SCHEDULE_REJECTED: 'Schedule change rejected',
  SERVICE_STARTED: 'Service in progress',
  SERVICE_COMPLETED: 'Service completed',
  BOOKING_CANCELLED: 'Booking cancelled',
  CANCELLATION_REQUESTED: 'Cancellation requested',
  CANCELLATION_APPROVED: 'Cancellation approved',
  CANCELLATION_REJECTED: 'Cancellation declined',
}

const steps = [
  { label: 'Service request submitted', events: ['REQUEST_SUBMITTED'] },
  { label: 'Request accepted', events: ['REQUEST_ACCEPTED', 'BOOKING_CONFIRMED', 'SCHEDULE_APPROVED'] },
  { label: 'Schedule confirmed', events: ['BOOKING_CONFIRMED', 'SCHEDULE_APPROVED'] },
  { label: 'Service in progress', events: ['SERVICE_STARTED'] },
  { label: 'Service completed', events: ['SERVICE_COMPLETED'] },
]

function formatDate(value) {
  if (!value) return 'Time unavailable'
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
}

export default function BookingTimeline({ status, events = [] }) {
  const hasTerminalStatus = ['CANCELLED', 'REJECTED'].includes(status)
  const terminalEvent = [...events].reverse().find((event) => (
    ['BOOKING_CANCELLED', 'REQUEST_CANCELLED', 'REQUEST_REJECTED'].includes(event.eventType)
  ))
  if (!events.length) return <p className="text-secondary mb-0">No tracking events have been recorded.</p>

  return (
    <div className="booking-tracking">
      <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
        <span className="small text-secondary">Current status</span>
        <BookingStatusBadge status={status} />
      </div>
      {hasTerminalStatus && (
        <div className={`booking-terminal-status ${status.toLowerCase()}`}>
          <strong>{status === 'CANCELLED' ? 'This booking was cancelled.' : 'This request was rejected.'}</strong>
          {terminalEvent?.message && <span>{terminalEvent.message}</span>}
        </div>
      )}
      <ol className="booking-tracking-steps">
        {steps.map((step, index) => {
          const event = events.find((item) => step.events.includes(item.eventType))
          const completed = Boolean(event)
          return (
            <li className={completed ? 'tracking-step completed' : 'tracking-step'} key={step.label}>
              <span className="tracking-step-marker">{completed ? '✓' : index + 1}</span>
              <div>
                <strong>{step.label}</strong>
                {event && <time dateTime={event.timestamp}>{formatDate(event.timestamp)}</time>}
              </div>
            </li>
          )
        })}
      </ol>
      <h3 className="h6 fw-bold mt-4">Activity history</h3>
      <ol className="booking-timeline">
        {events.map((event, index) => (
          <li className="booking-timeline-item" key={`${event.eventType}-${event.timestamp}-${index}`}>
            <div className="d-flex flex-wrap align-items-center gap-2">
              <strong>{eventLabels[event.eventType] || event.eventType.replaceAll('_', ' ')}</strong>
              <time className="small text-secondary" dateTime={event.timestamp}>
                {formatDate(event.timestamp)}
              </time>
            </div>
            {event.updatedBy?.name && (
              <p className="small text-secondary mt-1 mb-0">
                By {event.updatedBy.name}{event.userRole ? ` (${event.userRole.toLowerCase()})` : ''}
              </p>
            )}
            {event.message && <p className="small text-secondary mt-1 mb-0">{event.message}</p>}
          </li>
        ))}
      </ol>
    </div>
  )
}
