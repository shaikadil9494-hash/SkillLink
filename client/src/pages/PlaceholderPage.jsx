import { Link } from 'react-router-dom'

export default function PlaceholderPage({ title, role }) {
  return (
    <section className="dashboard-panel placeholder-panel">
      <span className="eyebrow">PLANNED FOR A LATER PHASE</span>
      <h1 className="h3 fw-bold mt-2">{title}</h1>
      <p className="text-secondary">
        {title} is reserved for a later SkillLink phase. Your account and dashboard are connected to SkillLink.
      </p>
      <Link to={`/${role.toLowerCase()}/dashboard`} className="btn btn-outline-primary">Back to dashboard</Link>
    </section>
  )
}
