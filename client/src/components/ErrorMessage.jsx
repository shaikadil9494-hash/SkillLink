export default function ErrorMessage({ message, onDismiss }) {
  if (!message) return null
  return (
    <div className="alert alert-danger d-flex align-items-center justify-content-between" role="alert">
      <span>{message}</span>
      {onDismiss && (
        <button type="button" className="btn-close ms-3" aria-label="Dismiss" onClick={onDismiss} />
      )}
    </div>
  )
}
