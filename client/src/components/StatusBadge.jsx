const statusClassNames = {
  PENDING: 'status-pending',
  APPROVED: 'status-approved',
  REJECTED: 'status-rejected',
}

export default function StatusBadge({ status = 'PENDING' }) {
  return (
    <span className={`status-pill ${statusClassNames[status] || 'status-pending'}`}>
      {status}
    </span>
  )
}
