import { Link } from 'react-router-dom'

export default function AdminStatisticsCard({ label, value, detail, href }) {
  const content = (
    <>
      <p className="stat-label mb-2">{label}</p>
      <p className="stat-value">{value ?? 0}</p>
      {detail && <p className="small text-secondary mt-2 mb-0">{detail}</p>}
    </>
  )

  return href
    ? <Link className="stat-card h-100 d-block admin-stat-card" to={href}>{content}</Link>
    : <article className="stat-card h-100 admin-stat-card">{content}</article>
}
