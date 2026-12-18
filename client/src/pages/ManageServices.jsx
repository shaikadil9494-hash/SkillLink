import { useEffect, useState } from 'react'
import ErrorMessage from '../components/ErrorMessage'
import LoadingSpinner from '../components/LoadingSpinner'
import api, { getApiError } from '../services/api'

function splitList(value) {
  return value.split(',').map((item) => item.trim()).filter(Boolean)
}

export default function ManageServices() {
  const [categories, setCategories] = useState([])
  const [values, setValues] = useState({
    categoryIds: [],
    skills: '',
    description: '',
    city: '',
    area: '',
    areas: '',
  })
  const [loading, setLoading] = useState(true)
  const [savingServices, setSavingServices] = useState(false)
  const [savingLocation, setSavingLocation] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  useEffect(() => {
    let active = true
    Promise.all([api.get('/categories'), api.get('/worker/profile')])
      .then(([categoriesResponse, profileResponse]) => {
        if (!active) return
        const options = categoriesResponse.data.categories
        const profile = profileResponse.data.profile
        const selectedIds = (profile.serviceCategoryIds || [])
          .filter((category) => category && (typeof category !== 'object' || category.isActive))
          .map((category) => String(typeof category === 'object' ? category._id : category))
          .filter((id) => options.some((category) => category._id === id))
        setCategories(options)
        setValues({
          categoryIds: selectedIds,
          skills: (profile.skills || []).join(', '),
          description: profile.description || '',
          city: profile.serviceLocation?.city || '',
          area: profile.serviceLocation?.area || '',
          areas: (profile.serviceLocation?.areas || []).join(', '),
        })
      })
      .catch((requestError) => {
        if (active) setError(getApiError(requestError))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [])

  function toggleCategory(id) {
    setValues((current) => ({
      ...current,
      categoryIds: current.categoryIds.includes(id)
        ? current.categoryIds.filter((categoryId) => categoryId !== id)
        : [...current.categoryIds, id],
    }))
  }

  async function saveServices(event) {
    event.preventDefault()
    setError('')
    setSuccess('')
    setSavingServices(true)
    try {
      await api.put('/worker/services', {
        serviceCategoryIds: values.categoryIds,
        skills: splitList(values.skills),
        description: values.description,
      })
      setSuccess('Your services and skills have been updated.')
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setSavingServices(false)
    }
  }

  async function saveLocation(event) {
    event.preventDefault()
    setError('')
    setSuccess('')
    setSavingLocation(true)
    try {
      await api.put('/worker/service-location', {
        city: values.city,
        area: values.area,
        areas: splitList(values.areas),
      })
      setSuccess('Your service location has been updated.')
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setSavingLocation(false)
    }
  }

  if (loading) return <LoadingSpinner label="Loading your service profile…" />

  return (
    <div>
      <header className="marketplace-heading mb-4">
        <span className="eyebrow">WORKER TOOLS</span>
        <h1 className="h2 fw-bold mt-2">Manage services</h1>
        <p className="text-secondary mb-0">Choose active categories and set the service areas customers can search.</p>
      </header>
      <ErrorMessage message={error} />
      {success && <div className="alert alert-success" role="status">{success}</div>}
      <div className="row g-4">
        <div className="col-xl-7">
          <form className="market-form-card" onSubmit={saveServices}>
            <h2 className="h5 fw-bold">Services and skills</h2>
            <fieldset className="mb-3">
              <legend className="form-label fw-semibold">Active service categories</legend>
              {categories.length ? (
                <div className="category-checkbox-grid">
                  {categories.map((category) => (
                    <label className="form-check category-checkbox" key={category._id}>
                      <input
                        className="form-check-input"
                        type="checkbox"
                        checked={values.categoryIds.includes(category._id)}
                        onChange={() => toggleCategory(category._id)}
                      />
                      <span className="form-check-label">{category.categoryName}</span>
                    </label>
                  ))}
                </div>
              ) : <p className="text-secondary">There are no active categories yet.</p>}
            </fieldset>
            <label className="form-label fw-semibold" htmlFor="workerSkills">Skills (comma separated)</label>
            <input
              className="form-control mb-3"
              id="workerSkills"
              value={values.skills}
              onChange={(event) => setValues((current) => ({ ...current, skills: event.target.value }))}
              maxLength="800"
            />
            <label className="form-label fw-semibold" htmlFor="workerDescription">Service description</label>
            <textarea
              className="form-control mb-3"
              id="workerDescription"
              rows="4"
              maxLength="2000"
              required
              value={values.description}
              onChange={(event) => setValues((current) => ({ ...current, description: event.target.value }))}
            />
            <button className="btn btn-primary" type="submit" disabled={savingServices || !values.categoryIds.length}>
              {savingServices ? 'Saving…' : 'Save services'}
            </button>
          </form>
        </div>
        <div className="col-xl-5">
          <form className="market-form-card" onSubmit={saveLocation}>
            <h2 className="h5 fw-bold">Service location</h2>
            <p className="small text-secondary">This is where you work, not your personal/residential address.</p>
            <label className="form-label fw-semibold" htmlFor="serviceCity">Service city</label>
            <input
              className="form-control mb-3"
              id="serviceCity"
              required
              maxLength="100"
              value={values.city}
              onChange={(event) => setValues((current) => ({ ...current, city: event.target.value }))}
            />
            <label className="form-label fw-semibold" htmlFor="serviceArea">Primary area</label>
            <input
              className="form-control mb-3"
              id="serviceArea"
              maxLength="150"
              value={values.area}
              onChange={(event) => setValues((current) => ({ ...current, area: event.target.value }))}
            />
            <label className="form-label fw-semibold" htmlFor="serviceAreas">Other areas you serve</label>
            <input
              className="form-control mb-3"
              id="serviceAreas"
              maxLength="1000"
              placeholder="Separate areas with commas"
              value={values.areas}
              onChange={(event) => setValues((current) => ({ ...current, areas: event.target.value }))}
            />
            <button className="btn btn-outline-primary" type="submit" disabled={savingLocation}>
              {savingLocation ? 'Saving…' : 'Save service location'}
            </button>
          </form>
        </div>
      </div>
      <div className="alert alert-info mt-4 mb-0">
        Search visibility is limited to active categories and approved worker accounts with a service city and description.
      </div>
    </div>
  )
}
