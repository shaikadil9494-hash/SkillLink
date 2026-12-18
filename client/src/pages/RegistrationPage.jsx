import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import ErrorMessage from '../components/ErrorMessage'
import InputField from '../components/InputField'
import api, { getApiError } from '../services/api'

const commonFields = [
  ['name', 'Full name', 'text', 'name'],
  ['email', 'Email address', 'email', 'email'],
  ['phone', 'Mobile number', 'tel', 'tel'],
  ['address', 'Address', 'text', 'street-address'],
  ['city', 'City', 'text', 'address-level2'],
  ['state', 'State', 'text', 'address-level1'],
  ['pincode', 'Pincode', 'text', 'postal-code'],
]

function validatePasswords(values) {
  const errors = {}
  if (!values.password) {
    errors.password = 'Password is required'
  } else if (values.password.length < 8 || values.password.length > 128 ||
      !/[a-z]/.test(values.password) || !/[A-Z]/.test(values.password) ||
      !/[0-9]/.test(values.password) || !/[^A-Za-z0-9]/.test(values.password)) {
    errors.password = 'Use 8–128 characters with uppercase, lowercase, a number, and a symbol'
  }

  if (!values.confirmPassword) {
    errors.confirmPassword = 'Confirm password is required'
  } else if (values.password && values.confirmPassword !== values.password) {
    errors.confirmPassword = 'Passwords do not match'
  }
  return errors
}

function validate(values, isWorker, serviceCategoryIds) {
  const errors = {}
  for (const [field] of commonFields) {
    if (!values[field]?.trim()) errors[field] = 'This field is required'
  }
  if (values.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) {
    errors.email = 'Enter a valid email address'
  }
  const phoneDigits = (values.phone || '').replace(/\D/g, '').length
  if (values.phone && (!/^\+?[0-9\s()-]{10,20}$/.test(values.phone) || phoneDigits < 10 || phoneDigits > 15)) {
    errors.phone = 'Enter a valid mobile number'
  }
  if (values.pincode && !/^(?=.*[A-Za-z0-9])[A-Za-z0-9 -]{4,12}$/.test(values.pincode)) {
    errors.pincode = 'Enter a valid pincode'
  }
  Object.assign(errors, validatePasswords(values))
  if (isWorker) {
    if (!serviceCategoryIds.length) errors.serviceCategoryIds = 'Select at least one active service category'
    if (!values.skills?.trim()) errors.skills = 'Add at least one skill'
    if (values.experience === '' || Number(values.experience) < 0 || Number(values.experience) > 80) {
      errors.experience = 'Enter experience from 0 to 80 years'
    }
    if (!values.description?.trim()) errors.description = 'Service description is required'
  }
  return errors
}

export default function RegistrationPage({ worker = false }) {
  const navigate = useNavigate()
  const [values, setValues] = useState({
    name: '', email: '', phone: '', password: '', confirmPassword: '',
    address: '', city: '', state: '', pincode: '',
    skills: '', experience: '', description: '',
  })
  const [serviceCategories, setServiceCategories] = useState([])
  const [selectedCategoryIds, setSelectedCategoryIds] = useState([])
  const [errors, setErrors] = useState({})
  const [errorMessage, setErrorMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)

  useEffect(() => {
    if (!worker) return
    let active = true
    api.get('/categories')
      .then(({ data }) => {
        if (active) setServiceCategories(data.categories)
      })
      .catch((error) => {
        if (active) setErrorMessage(getApiError(error))
      })
    return () => { active = false }
  }, [worker])

  function handleChange(event) {
    const { name, value } = event.target
    const updatedValues = { ...values, [name]: value }
    setValues(updatedValues)
    const isPasswordField = name === 'password' || name === 'confirmPassword'
    setErrors((current) => isPasswordField && submitted
      ? {
          ...current,
          password: undefined,
          confirmPassword: undefined,
          ...validatePasswords(updatedValues),
        }
      : { ...current, [name]: undefined })
  }

  function toggleCategory(categoryId) {
    setSelectedCategoryIds((current) => (
      current.includes(categoryId)
        ? current.filter((id) => id !== categoryId)
        : [...current, categoryId]
    ))
    setErrors((current) => ({ ...current, serviceCategoryIds: undefined }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setSubmitted(true)
    const validationErrors = validate(values, worker, selectedCategoryIds)
    setErrors(validationErrors)
    setErrorMessage('')
    if (Object.keys(validationErrors).length) return

    setSubmitting(true)
    try {
      const payload = { ...values }
      if (worker) payload.serviceCategoryIds = selectedCategoryIds
      const { data } = await api.post(worker ? '/auth/register-worker' : '/auth/register', payload)
      if (!data.success) {
        setErrorMessage(data.message || 'Registration was not completed. Please try again.')
        return
      }
      navigate(`/login?registered=${worker ? 'worker' : 'customer'}`, { replace: true })
    } catch (error) {
      setErrorMessage(getApiError(error))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="auth-page">
      <div className="container py-5">
        <div className="auth-card registration-card mx-auto">
          <div className="mb-4">
            <span className="eyebrow">{worker ? 'PROFESSIONAL SIGN UP' : 'CUSTOMER SIGN UP'}</span>
            <h1 className="h2 fw-bold mt-2">{worker ? 'Create your worker account' : 'Create your customer account'}</h1>
            <p className="text-secondary mb-0">
              {worker ? 'Share your experience and submit your profile for verification.' : 'Set up your account to connect with skilled professionals.'}
            </p>
          </div>
          <ErrorMessage message={errorMessage} onDismiss={() => setErrorMessage('')} />
          <form onSubmit={handleSubmit} noValidate>
            <div className="row">
              {commonFields.map(([name, label, type, autoComplete]) => (
                <div className={name === 'address' ? 'col-12' : 'col-md-6'} key={name}>
                  <InputField
                    name={name}
                    label={label}
                    type={type}
                    value={values[name]}
                    onChange={handleChange}
                    error={errors[name]}
                    autoComplete={autoComplete}
                    maxLength={name === 'address' ? 300 : undefined}
                  />
                </div>
              ))}
              <div className="col-md-6">
                <InputField
                  name="password"
                  label="Password"
                  type="password"
                  value={values.password}
                  onChange={handleChange}
                  error={errors.password}
                  autoComplete="new-password"
                />
              </div>
              <div className="col-md-6">
                <InputField
                  name="confirmPassword"
                  label="Confirm password"
                  type="password"
                  value={values.confirmPassword}
                  onChange={handleChange}
                  error={errors.confirmPassword}
                  autoComplete="new-password"
                />
              </div>
            </div>
            {worker && (
              <>
                <hr className="my-4" />
                <h2 className="h5 fw-bold mb-3">Professional details</h2>
                <div className="row">
                  <div className="col-12 mb-3">
                    <span className="form-label fw-semibold d-block">Service categories</span>
                    {serviceCategories.length ? (
                      <div className="category-checkbox-grid">
                        {serviceCategories.map((category) => (
                          <label className="form-check category-checkbox" key={category._id}>
                            <input
                              className="form-check-input"
                              type="checkbox"
                              checked={selectedCategoryIds.includes(category._id)}
                              onChange={() => toggleCategory(category._id)}
                            />
                            <span className="form-check-label">{category.categoryName}</span>
                          </label>
                        ))}
                      </div>
                    ) : (
                      <p className="small text-secondary mb-0">
                        No active categories are available yet. Please try again later.
                      </p>
                    )}
                    {errors.serviceCategoryIds && (
                      <div className="text-danger small mt-2">{errors.serviceCategoryIds}</div>
                    )}
                  </div>
                  <div className="col-md-6">
                    <InputField name="skills" label="Skills (comma separated)" value={values.skills} onChange={handleChange} error={errors.skills} placeholder="e.g. wiring, repairs" />
                  </div>
                  <div className="col-md-6">
                    <InputField name="experience" label="Years of experience" type="number" min="0" value={values.experience} onChange={handleChange} error={errors.experience} />
                  </div>
                  <div className="col-12 mb-3">
                    <label className="form-label fw-semibold" htmlFor="description">Service description</label>
                    <textarea
                      className={`form-control${errors.description ? ' is-invalid' : ''}`}
                      id="description"
                      name="description"
                      rows="4"
                      maxLength="2000"
                      value={values.description}
                      onChange={handleChange}
                      placeholder="Tell customers about the services you provide"
                    />
                    {errors.description && <div className="invalid-feedback">{errors.description}</div>}
                  </div>
                </div>
              </>
            )}
            <button type="submit" className="btn btn-primary w-100 btn-lg mt-2" disabled={submitting}>
              {submitting ? <><span className="spinner-border spinner-border-sm me-2" />Creating account…</> : worker ? 'Submit worker registration' : 'Create customer account'}
            </button>
          </form>
          <p className="text-center text-secondary mt-4 mb-0">
            Already have an account? <Link to="/login" className="fw-semibold">Log in</Link>
          </p>
          {!worker && (
            <p className="text-center text-secondary mt-2 mb-0">
              Offering services? <Link to="/register/worker" className="fw-semibold">Register as a worker</Link>
            </p>
          )}
        </div>
      </div>
    </main>
  )
}
