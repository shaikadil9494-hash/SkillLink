export default function ConfirmationModal({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  danger = false,
  busy = false,
  requireReason = false,
  reason = '',
  onReasonChange,
  onConfirm,
  onCancel,
}) {
  if (!open) return null

  return (
    <div className="admin-modal-backdrop" role="presentation" onMouseDown={onCancel}>
      <section
        className="admin-modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-modal-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <h2 className="h5 fw-bold" id="admin-modal-title">{title}</h2>
        <p className="text-secondary">{message}</p>
        {requireReason && (
          <label className="form-label fw-semibold w-100">
            Reason
            <textarea
              className="form-control mt-2"
              maxLength={500}
              rows={3}
              value={reason}
              onChange={(event) => onReasonChange(event.target.value)}
              required
            />
          </label>
        )}
        <div className="d-flex justify-content-end gap-2 mt-4">
          <button type="button" className="btn btn-outline-secondary" onClick={onCancel} disabled={busy}>
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`}
            onClick={onConfirm}
            disabled={busy || (requireReason && !reason.trim())}
          >
            {busy ? 'Please wait…' : confirmLabel}
          </button>
        </div>
      </section>
    </div>
  )
}
