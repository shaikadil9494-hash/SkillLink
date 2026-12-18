export default function EmptyState({ title, message, action }) {
  return (
    <section className="empty-state-panel text-center">
      <div className="empty-state-mark" aria-hidden="true">Search</div>
      <h2 className="h5 fw-bold">{title}</h2>
      <p className="text-secondary mb-0">{message}</p>
      {action && <div className="mt-3">{action}</div>}
    </section>
  )
}
