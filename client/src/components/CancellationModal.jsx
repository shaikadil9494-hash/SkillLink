import { useState } from 'react'

export default function CancellationModal({
  title = 'Confirm this action',
  message,
  reasonLabel = 'Reason (optional)',
  reasonRequired = false,
  confirmLabel = 'Confirm',
  loading = false,
  onConfirm,
  onClose,
}) {
  const [reason, setReason] = useState('')

  async function handleSubmit(event) {
    event.preventDefault()
    await onConfirm(reason.trim())
  }

  return (
    <div className="booking-modal-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget && !loading) onClose()
    }}>
      <section
        className="booking-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="booking-modal-title"
      >
        <h2 className="h5 fw-bold" id="booking-modal-title">{title}</h2>
        {message && <p className="text-secondary">{message}</p>}
        <form onSubmit={handleSubmit}>
          <label className="form-label" htmlFor="booking-action-reason">{reasonLabel}</label>
          <textarea
            className="form-control"
            id="booking-action-reason"
            rows="3"
            maxLength="500"
            required={reasonRequired}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
          <div className="d-flex justify-content-end gap-2 mt-4">
            <button type="button" className="btn btn-outline-secondary" onClick={onClose} disabled={loading}>
              Go back
            </button>
            <button type="submit" className="btn btn-danger" disabled={loading}>
              {loading ? 'Please wait…' : confirmLabel}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}
