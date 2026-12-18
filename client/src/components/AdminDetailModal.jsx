export default function AdminDetailModal({ title, open, onClose, children }) {
  if (!open) return null

  return (
    <div className="admin-modal-backdrop" role="presentation" onMouseDown={onClose}>
      <section
        className="admin-modal-card admin-detail-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-detail-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="d-flex align-items-start justify-content-between gap-3 mb-3">
          <h2 className="h5 fw-bold mb-0" id="admin-detail-title">{title}</h2>
          <button type="button" className="btn-close" aria-label="Close details" onClick={onClose} />
        </div>
        {children}
      </section>
    </div>
  )
}
