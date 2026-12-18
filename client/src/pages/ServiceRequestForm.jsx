import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import ErrorMessage from '../components/ErrorMessage'
import LoadingSpinner from '../components/LoadingSpinner'
import useAuth from '../context/useAuth'
import api, { getApiError } from '../services/api'

function utcToday() {
  return new Date().toISOString().slice(0, 10)
}

function newIdempotencyKey() {
  return window.crypto.randomUUID()
}

export default function ServiceRequestForm() {
  const { workerId } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const [worker, setWorker] = useState(null)
  const [categoryId, setCategoryId] = useState('')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const previousPayload = useRef('')
  const submissionKey = useRef(newIdempotencyKey())

  useEffect(() => {
    let active = true
    api.get(`/workers/${workerId}`)
      .then(({ data }) => {
        if (!active) return
        setWorker(data.worker)
        setCategoryId(data.worker.serviceCategories[0]?.id || '')
      })
      .catch((requestError) => {
        if (active) setError(getApiError(requestError))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [workerId])

  async function handleSubmit(event) {
    event.preventDefault()
    if (submitting || !worker) return
    setError('')
    setSuccess('')
    const formData = new FormData(event.currentTarget)
    const payload = {
      workerId,
      categoryId,
      serviceTitle: String(formData.get('serviceTitle')).trim(),
      description: String(formData.get('description')).trim(),
      preferredDate: formData.get('preferredDate'),
      preferredTime: formData.get('preferredTime'),
      preferredEndTime: formData.get('preferredEndTime'),
      serviceAddress: String(formData.get('serviceAddress')).trim(),
      city: String(formData.get('city')).trim(),
      area: String(formData.get('area')).trim(),
      pincode: String(formData.get('pincode')).trim(),
      additionalInstructions: String(formData.get('additionalInstructions') || '').trim(),
    }
    const fingerprint = JSON.stringify(payload)
    if (fingerprint !== previousPayload.current) {
      submissionKey.current = newIdempotencyKey()
      previousPayload.current = fingerprint
    }

    setSubmitting(true)
    try {
      await api.post('/requests', { ...payload, idempotencyKey: submissionKey.current })
      setSuccess('Your service request was sent successfully.')
      window.dispatchEvent(new Event('skilllink:notifications-changed'))
      navigate('/customer/bookings', { state: { message: 'Your service request was sent successfully.' } })
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) return <LoadingSpinner label="Loading worker details…" />

  return (
    <section className="booking-page">
      <Link to={`/customer/workers/${workerId}`} className="btn btn-sm btn-outline-secondary mb-3">
        Back to worker
      </Link>
      <header className="dashboard-welcome mb-4">
        <span className="eyebrow">SERVICE REQUEST</span>
        <h1 className="h2 fw-bold mt-2">Request service from {worker?.name || 'this worker'}</h1>
        <p className="text-secondary mb-0">Your request stays pending until the worker responds.</p>
      </header>
      <ErrorMessage message={error} />
      {success && <div className="alert alert-success" role="status">{success}</div>}
      {worker && (
        <form className="dashboard-panel booking-request-form" onSubmit={handleSubmit}>
          <section>
            <h2 className="h5 fw-bold">Your information</h2>
            <div className="booking-contact-summary">
              <p><strong>Name:</strong> {user.name}</p>
              <p><strong>Phone:</strong> {user.phone}</p>
              <p><strong>Email:</strong> {user.email}</p>
            </div>
          </section>
          <section>
            <h2 className="h5 fw-bold">Worker and service</h2>
            <p className="text-secondary">Requesting {worker.name}</p>
            <label className="form-label" htmlFor="request-category">Service category</label>
            <select
              className="form-select"
              id="request-category"
              value={categoryId}
              onChange={(event) => setCategoryId(event.target.value)}
              required
            >
              {worker.serviceCategories.map((category) => (
                <option key={category.id} value={category.id}>{category.name}</option>
              ))}
            </select>
            <p className="small text-secondary mt-2">
              Skills: {(worker.skills || []).join(', ') || 'Not listed'}
            </p>
          </section>
          <section>
            <h2 className="h5 fw-bold">What do you need?</h2>
            <div className="booking-form-grid">
              <div className="booking-form-wide">
                <label className="form-label" htmlFor="service-title">Service title</label>
                <input className="form-control" id="service-title" name="serviceTitle" maxLength="120" required />
              </div>
              <div className="booking-form-wide">
                <label className="form-label" htmlFor="service-description">Detailed description</label>
                <textarea className="form-control" id="service-description" name="description" rows="4" maxLength="3000" required />
              </div>
              <div>
                <label className="form-label" htmlFor="preferred-date">Preferred date</label>
                <input className="form-control" id="preferred-date" name="preferredDate" type="date" min={utcToday()} required />
              </div>
              <div>
                <label className="form-label" htmlFor="preferred-time">Start time</label>
                <input className="form-control" id="preferred-time" name="preferredTime" type="time" required />
              </div>
              <div>
                <label className="form-label" htmlFor="preferred-end-time">End time</label>
                <input className="form-control" id="preferred-end-time" name="preferredEndTime" type="time" required />
              </div>
            </div>
          </section>
          <section>
            <h2 className="h5 fw-bold">Service location</h2>
            <div className="booking-form-grid">
              <div className="booking-form-wide">
                <label className="form-label" htmlFor="service-address">Address</label>
                <input className="form-control" id="service-address" name="serviceAddress" defaultValue={user.address} maxLength="300" required />
              </div>
              <div>
                <label className="form-label" htmlFor="service-city">City</label>
                <input className="form-control" id="service-city" name="city" defaultValue={user.city} maxLength="100" required />
              </div>
              <div>
                <label className="form-label" htmlFor="service-area">Area or locality</label>
                <input className="form-control" id="service-area" name="area" maxLength="150" required />
              </div>
              <div>
                <label className="form-label" htmlFor="service-pincode">Pincode</label>
                <input className="form-control" id="service-pincode" name="pincode" defaultValue={user.pincode} maxLength="12" required />
              </div>
              <div className="booking-form-wide">
                <label className="form-label" htmlFor="additional-instructions">Additional instructions (optional)</label>
                <textarea className="form-control" id="additional-instructions" name="additionalInstructions" rows="3" maxLength="2000" />
              </div>
            </div>
          </section>
          <div className="d-flex flex-wrap gap-2">
            <button type="submit" className="btn btn-primary" disabled={submitting || !worker.serviceCategories.length}>
              {submitting ? 'Sending request…' : 'Submit service request'}
            </button>
            <Link to={`/customer/workers/${workerId}`} className="btn btn-outline-secondary">Cancel</Link>
          </div>
        </form>
      )}
    </section>
  )
}
