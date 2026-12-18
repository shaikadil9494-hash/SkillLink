const statusClassNames = {
  PENDING: 'status-pending',
  ACCEPTED: 'status-approved',
  REJECTED: 'status-rejected',
  CANCELLED: 'status-cancelled',
  IN_PROGRESS: 'status-in-progress',
  COMPLETED: 'status-completed',
}

export default function RequestStatusBadge({ status = 'PENDING' }) {
  return (
    <span className={`status-pill ${statusClassNames[status] || 'status-pending'}`}>
      {status.replaceAll('_', ' ')}
    </span>
  )
}
