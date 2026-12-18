export default function AvailabilityBadge({ status }) {
  const available = status === 'AVAILABLE'
  return (
    <span className={`availability-badge ${available ? 'is-available' : 'is-unavailable'}`}>
      {available ? 'Available' : 'Unavailable'}
    </span>
  )
}
