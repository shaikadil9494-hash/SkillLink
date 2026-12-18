import { useEffect, useState } from 'react'
import ErrorMessage from '../components/ErrorMessage'
import LoadingSpinner from '../components/LoadingSpinner'
import api, { getApiError } from '../services/api'

const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

export default function ManageAvailability() {
  const [availability, setAvailability] = useState({
    status: 'AVAILABLE',
    weekdays: [],
    startTime: '',
    endTime: '',
  })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  useEffect(() => {
    let active = true
    api.get('/worker/availability')
      .then(({ data }) => {
        if (active) setAvailability(data.availability)
      })
      .catch((requestError) => {
        if (active) setError(getApiError(requestError))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [])

  function toggleDay(day) {
    setAvailability((current) => ({
      ...current,
      weekdays: current.weekdays.includes(day)
        ? current.weekdays.filter((value) => value !== day)
        : [...current.weekdays, day],
    }))
  }

  async function saveAvailability(event) {
    event.preventDefault()
    setError('')
    setSuccess('')
    setSaving(true)
    try {
      const { data } = await api.put('/worker/availability', availability)
      setAvailability(data.availability)
      setSuccess('Your availability has been updated.')
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <LoadingSpinner label="Loading availability…" />

  return (
    <div>
      <header className="marketplace-heading mb-4">
        <span className="eyebrow">WORKER TOOLS</span>
        <h1 className="h2 fw-bold mt-2">Manage availability</h1>
        <p className="text-secondary mb-0">Set your general working days and hours.</p>
      </header>
      <ErrorMessage message={error} />
      {success && <div className="alert alert-success" role="status">{success}</div>}
      <form className="market-form-card availability-form" onSubmit={saveAvailability}>
        <label className="form-label fw-semibold" htmlFor="availabilityStatus">Availability status</label>
        <select
          className="form-select mb-4"
          id="availabilityStatus"
          value={availability.status}
          onChange={(event) => setAvailability((current) => ({ ...current, status: event.target.value }))}
        >
          <option value="AVAILABLE">Available</option>
          <option value="UNAVAILABLE">Unavailable</option>
        </select>

        <fieldset className="mb-4">
          <legend className="form-label fw-semibold">Available days</legend>
          <div className="weekday-list">
            {weekdays.map((day) => (
              <label className="weekday-option" key={day}>
                <input
                  className="form-check-input"
                  type="checkbox"
                  checked={availability.weekdays.includes(day)}
                  onChange={() => toggleDay(day)}
                />
                <span>{day.slice(0, 3)}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="row">
          <div className="col-md-6 mb-3">
            <label className="form-label fw-semibold" htmlFor="startTime">Working hours start</label>
            <input
              className="form-control"
              id="startTime"
              type="time"
              value={availability.startTime}
              onChange={(event) => setAvailability((current) => ({ ...current, startTime: event.target.value }))}
            />
          </div>
          <div className="col-md-6 mb-3">
            <label className="form-label fw-semibold" htmlFor="endTime">Working hours end</label>
            <input
              className="form-control"
              id="endTime"
              type="time"
              value={availability.endTime}
              onChange={(event) => setAvailability((current) => ({ ...current, endTime: event.target.value }))}
            />
          </div>
        </div>
        <p className="small text-secondary">Availability is informational only and does not reserve a booking slot.</p>
        <button className="btn btn-primary" type="submit" disabled={saving}>
          {saving ? 'Saving…' : 'Save availability'}
        </button>
      </form>
    </div>
  )
}
