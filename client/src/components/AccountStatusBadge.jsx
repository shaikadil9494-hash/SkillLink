export default function AccountStatusBadge({ active }) {
  return (
    <span className={`status-pill ${active ? 'status-approved' : 'status-rejected'}`}>
      {active ? 'ACTIVE' : 'INACTIVE'}
    </span>
  )
}
