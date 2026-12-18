export default function AdminPageHeader({ eyebrow = 'ADMIN TOOLS', title, description, action }) {
  return (
    <header className="marketplace-heading mb-4 d-flex flex-wrap justify-content-between align-items-end gap-3">
      <div>
        <span className="eyebrow">{eyebrow}</span>
        <h1 className="h2 fw-bold mt-2 mb-1">{title}</h1>
        {description && <p className="text-secondary mb-0">{description}</p>}
      </div>
      {action}
    </header>
  )
}
