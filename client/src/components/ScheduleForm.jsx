export default function ScheduleForm({
  initialSchedule = {},
  onSubmit,
  loading = false,
  submitLabel = 'Propose schedule',
}) {
  async function handleSubmit(event) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    await onSubmit({
      date: formData.get('date'),
      startTime: formData.get('startTime'),
      endTime: formData.get('endTime'),
      message: String(formData.get('message') || '').trim(),
    })
  }

  return (
    <form className="booking-form-grid" onSubmit={handleSubmit}>
      <div>
        <label className="form-label" htmlFor="schedule-date">Service date</label>
        <input
          className="form-control"
          id="schedule-date"
          name="date"
          type="date"
          min={new Date().toISOString().slice(0, 10)}
          defaultValue={initialSchedule.date || ''}
          required
        />
      </div>
      <div>
        <label className="form-label" htmlFor="schedule-start">Start time</label>
        <input
          className="form-control"
          id="schedule-start"
          name="startTime"
          type="time"
          defaultValue={initialSchedule.startTime || ''}
          required
        />
      </div>
      <div>
        <label className="form-label" htmlFor="schedule-end">End time</label>
        <input
          className="form-control"
          id="schedule-end"
          name="endTime"
          type="time"
          defaultValue={initialSchedule.endTime || ''}
          required
        />
      </div>
      <div className="booking-form-wide">
        <label className="form-label" htmlFor="schedule-message">Message for the customer (optional)</label>
        <textarea className="form-control" id="schedule-message" name="message" rows="2" maxLength="1000" />
      </div>
      <div className="booking-form-wide">
        <button className="btn btn-primary" type="submit" disabled={loading}>
          {loading ? 'Saving…' : submitLabel}
        </button>
      </div>
    </form>
  )
}
