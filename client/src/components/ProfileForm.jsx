import { useEffect, useRef, useState } from 'react'
import ErrorMessage from './ErrorMessage'
import InputField from './InputField'
import LoadingSpinner from './LoadingSpinner'
import ProfileImageUpload from './ProfileImageUpload'
import StatusBadge from './StatusBadge'
import api, { getApiError } from '../services/api'

const userFields = [
  ['name', 'Full name', 'text'],
  ['email', 'Email address', 'email'],
  ['phone', 'Phone number', 'tel'],
  ['address', 'Address', 'text'],
  ['city', 'City', 'text'],
  ['state', 'State', 'text'],
  ['pincode', 'Pincode', 'text'],
]

const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

function splitList(value) {
  return value.split(',').map((item) => item.trim()).filter(Boolean)
}

function formatDate(value) {
  if (!value) return 'Not available'
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(value))
}

export default function ProfileForm({ worker = false }) {
  const endpoint = worker ? '/worker/profile' : '/customer/profile'
  const [values, setValues] = useState({
    name: '', email: '', phone: '', address: '', city: '', state: '', pincode: '',
  })
  const [professional, setProfessional] = useState({
    skills: '', serviceCategoryIds: [], experience: '', description: '',
    previousExperience: '', serviceCity: '', serviceArea: '', serviceAreas: '',
    availability: { status: 'AVAILABLE', weekdays: [], startTime: '', endTime: '' },
    profileImage: '',
    verificationStatus: 'PENDING',
    verificationDocuments: [],
    createdAt: null,
    updatedAt: null,
  })
  const [categoryOptions, setCategoryOptions] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [uploadingDocuments, setUploadingDocuments] = useState(false)
  const documentsInputRef = useRef(null)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  useEffect(() => {
    let active = true
    const requests = [api.get(endpoint)]
    if (worker) requests.push(api.get('/categories'))
    Promise.all(requests)
      .then(([{ data }, categoriesResponse]) => {
        if (!active) return
        setValues(data.user)
        if (worker) {
          const activeCategories = categoriesResponse.data.categories
          const categoryIds = data.profile.serviceCategoryIds
            .filter((category) => category && (typeof category !== 'object' || category.isActive))
            .map((category) => String(typeof category === 'object' ? category._id : category))
            .filter((id) => activeCategories.some((category) => category._id === id))
          setCategoryOptions(activeCategories)
          setProfessional({
            skills: data.profile.skills.join(', '),
            serviceCategoryIds: categoryIds,
            experience: data.profile.experience,
            description: data.profile.description,
            previousExperience: data.profile.previousExperience || '',
            serviceCity: data.profile.serviceLocation?.city || '',
            serviceArea: data.profile.serviceLocation?.area || '',
            serviceAreas: (data.profile.serviceLocation?.areas || []).join(', '),
            availability: {
              status: data.profile.availability?.status || 'AVAILABLE',
              weekdays: data.profile.availability?.weekdays || [],
              startTime: data.profile.availability?.startTime || '',
              endTime: data.profile.availability?.endTime || '',
            },
            profileImage: data.profile.profileImage || '',
            verificationStatus: data.profile.verificationStatus,
            verificationDocuments: data.profile.verificationDocuments || [],
            createdAt: data.profile.createdAt,
            updatedAt: data.profile.updatedAt,
          })
        }
      })
      .catch((requestError) => {
        if (active) setError(getApiError(requestError))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [endpoint, worker])

  function updateUserField(event) {
    setValues((current) => ({ ...current, [event.target.name]: event.target.value }))
  }

  function updateProfessionalField(event) {
    const { name, value } = event.target
    setProfessional((current) => ({ ...current, [name]: value }))
  }

  function toggleWeekday(day) {
    setProfessional((current) => {
      const selected = current.availability.weekdays.includes(day)
      return {
        ...current,
        availability: {
          ...current.availability,
          weekdays: selected
            ? current.availability.weekdays.filter((item) => item !== day)
            : [...current.availability.weekdays, day],
        },
      }
    })
  }

  async function saveProfile(event) {
    event.preventDefault()
    setError('')
    setSuccess('')
    setSaving(true)
    const payload = {
      name: values.name,
      phone: values.phone,
      address: values.address,
      city: values.city,
      state: values.state,
      pincode: values.pincode,
    }
    if (worker) {
      Object.assign(payload, {
        skills: splitList(professional.skills),
        serviceCategoryIds: professional.serviceCategoryIds,
        experience: Number(professional.experience),
        description: professional.description,
        previousExperience: professional.previousExperience,
        serviceLocation: {
          city: professional.serviceCity,
          area: professional.serviceArea,
          areas: splitList(professional.serviceAreas),
          label: [professional.serviceArea, professional.serviceCity].filter(Boolean).join(', '),
        },
        availability: professional.availability,
      })
    }

    try {
      const { data } = await api.put(endpoint, payload)
      setValues(data.user)
      if (worker) {
        setProfessional((current) => ({
          ...current,
          skills: data.profile.skills.join(', '),
          serviceCategoryIds: data.profile.serviceCategoryIds.map((id) => String(id)),
          previousExperience: data.profile.previousExperience || '',
          serviceCity: data.profile.serviceLocation?.city || '',
          serviceArea: data.profile.serviceLocation?.area || '',
          serviceAreas: (data.profile.serviceLocation?.areas || []).join(', '),
          availability: {
            status: data.profile.availability?.status || 'AVAILABLE',
            weekdays: data.profile.availability?.weekdays || [],
            startTime: data.profile.availability?.startTime || '',
            endTime: data.profile.availability?.endTime || '',
          },
          updatedAt: data.profile.updatedAt,
        }))
      }
      setSuccess('Your profile has been updated.')
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setSaving(false)
    }
  }

  async function uploadDocuments() {
    const files = documentsInputRef.current?.files || []
    if (!files.length) {
      setError('Choose at least one PDF, JPG, or PNG document.')
      return
    }
    setError('')
    setSuccess('')
    setUploadingDocuments(true)
    try {
      const body = new FormData()
      Array.from(files).forEach((file) => body.append('documents', file))
      const { data } = await api.post('/worker/verification-documents', body)
      setProfessional((current) => ({
        ...current,
        verificationDocuments: Array(data.documentCount).fill('uploaded'),
      }))
      documentsInputRef.current.value = ''
      setSuccess(data.message)
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setUploadingDocuments(false)
    }
  }

  function handleImageUploaded(profileImage) {
    setProfessional((current) => ({ ...current, profileImage }))
    setSuccess('Profile image updated.')
  }

  if (loading) return <LoadingSpinner label="Loading your profile…" />

  return (
    <div className="profile-page">
      <header className="page-heading mb-4">
        <span className="eyebrow">{worker ? 'WORKER PROFILE' : 'CUSTOMER PROFILE'}</span>
        <h1 className="h2 fw-bold mt-2 mb-1">My Profile</h1>
        <p className="text-secondary mb-0">Review and update your account information.</p>
      </header>
      <ErrorMessage message={error} />
      {success && <div className="alert alert-success" role="status">{success}</div>}

      <form className="profile-form-card" onSubmit={saveProfile}>
        {worker && (
          <div className="mb-4">
            <ProfileImageUpload filename={professional.profileImage} onUploaded={handleImageUploaded} />
          </div>
        )}
        <section className="profile-section">
          <div className="d-flex align-items-center justify-content-between gap-3 mb-3">
            <h2 className="h5 fw-bold mb-0">Personal information</h2>
            {worker && <StatusBadge status={professional.verificationStatus} />}
          </div>
          <div className="row">
            {userFields.map(([name, label, type]) => (
              <div className={name === 'address' ? 'col-12' : 'col-md-6'} key={name}>
                <InputField
                  name={name}
                  label={label}
                  type={type}
                  value={values[name] || ''}
                  onChange={updateUserField}
                  readOnly={name === 'email'}
                  autoComplete={name === 'phone' ? 'tel' : undefined}
                />
              </div>
            ))}
          </div>
        </section>

        {worker && (
          <>
            <hr className="my-4" />
            <section className="profile-section">
              <h2 className="h5 fw-bold mb-3">Professional information</h2>
              <div className="row">
                <div className="col-md-6">
                  <label className="form-label fw-semibold" htmlFor="serviceCategories">Service categories</label>
                  <select
                    className="form-select"
                    id="serviceCategories"
                    multiple
                    size="4"
                    value={professional.serviceCategoryIds}
                    onChange={(event) => setProfessional((current) => ({
                      ...current,
                      serviceCategoryIds: Array.from(event.target.selectedOptions, (option) => option.value),
                    }))}
                  >
                    {categoryOptions.map((category) => (
                      <option key={category._id} value={category._id}>{category.categoryName}</option>
                    ))}
                  </select>
                  <div className="form-text">Use Ctrl or Command to select more than one category.</div>
                </div>
                <div className="col-md-6">
                  <InputField
                    name="skills"
                    label="Skills (comma separated)"
                    value={professional.skills}
                    onChange={updateProfessionalField}
                  />
                </div>
                <div className="col-md-6">
                  <InputField
                    name="experience"
                    label="Years of experience"
                    type="number"
                    min="0"
                    value={professional.experience}
                    onChange={updateProfessionalField}
                  />
                </div>
                <div className="col-md-6">
                  <InputField
                    name="serviceCity"
                    label="Service city"
                    value={professional.serviceCity}
                    onChange={updateProfessionalField}
                    placeholder="City where you provide services"
                  />
                </div>
                <div className="col-md-6">
                  <InputField
                    name="serviceArea"
                    label="Primary service area"
                    value={professional.serviceArea}
                    onChange={updateProfessionalField}
                    placeholder="Neighborhood or locality"
                  />
                </div>
                <div className="col-12">
                  <InputField
                    name="serviceAreas"
                    label="Other service areas (comma separated)"
                    value={professional.serviceAreas}
                    onChange={updateProfessionalField}
                    placeholder="Nearby neighborhoods or towns"
                  />
                </div>
                <div className="col-12 mb-3">
                  <label className="form-label fw-semibold" htmlFor="description">Service description</label>
                  <textarea
                    className="form-control"
                    id="description"
                    name="description"
                    value={professional.description}
                    onChange={updateProfessionalField}
                    maxLength="2000"
                    rows="4"
                    required
                  />
                </div>
                <div className="col-12 mb-3">
                  <label className="form-label fw-semibold" htmlFor="previousExperience">Previous work experience (optional)</label>
                  <textarea
                    className="form-control"
                    id="previousExperience"
                    name="previousExperience"
                    value={professional.previousExperience}
                    onChange={updateProfessionalField}
                    maxLength="3000"
                    rows="3"
                  />
                </div>
              </div>
            </section>

            <hr className="my-4" />
            <section className="profile-section">
              <h2 className="h5 fw-bold mb-3">Availability</h2>
              <div className="row align-items-end">
                <div className="col-md-4 mb-3">
                  <label className="form-label fw-semibold" htmlFor="availabilityStatus">Availability status</label>
                  <select
                    className="form-select"
                    id="availabilityStatus"
                    value={professional.availability.status}
                    onChange={(event) => setProfessional((current) => ({
                      ...current,
                      availability: { ...current.availability, status: event.target.value },
                    }))}
                  >
                    <option value="AVAILABLE">Available</option>
                    <option value="UNAVAILABLE">Unavailable</option>
                  </select>
                </div>
                <div className="col-md-4">
                  <InputField
                    name="startTime"
                    label="Working hours start"
                    type="time"
                    value={professional.availability.startTime}
                    onChange={(event) => setProfessional((current) => ({
                      ...current,
                      availability: { ...current.availability, startTime: event.target.value },
                    }))}
                    required={false}
                  />
                </div>
                <div className="col-md-4">
                  <InputField
                    name="endTime"
                    label="Working hours end"
                    type="time"
                    value={professional.availability.endTime}
                    onChange={(event) => setProfessional((current) => ({
                      ...current,
                      availability: { ...current.availability, endTime: event.target.value },
                    }))}
                    required={false}
                  />
                </div>
              </div>
              <fieldset className="mb-3">
                <legend className="form-label fw-semibold">Available days</legend>
                <div className="weekday-list">
                  {weekdays.map((day) => (
                    <label className="weekday-option" key={day}>
                      <input
                        className="form-check-input"
                        type="checkbox"
                        checked={professional.availability.weekdays.includes(day)}
                        onChange={() => toggleWeekday(day)}
                      />
                      <span>{day.slice(0, 3)}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            </section>

            <hr className="my-4" />
            <section className="profile-section">
              <h2 className="h5 fw-bold mb-1">Verification documents</h2>
              <p className="text-secondary small">
                {professional.verificationDocuments.length} document(s) on file. Documents are private and are not served publicly.
              </p>
              <div>
                <div className="d-flex flex-column flex-sm-row gap-2">
                  <input
                    className="form-control"
                    type="file"
                    ref={documentsInputRef}
                    accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                    multiple
                    aria-label="Select verification documents"
                  />
                  <button type="button" className="btn btn-outline-primary flex-shrink-0" onClick={uploadDocuments} disabled={uploadingDocuments}>
                    {uploadingDocuments ? 'Uploading…' : 'Upload documents'}
                  </button>
                </div>
                <p className="small text-secondary mt-2 mb-0">PDF, JPG, or PNG; up to 5 files, 5 MB each.</p>
              </div>
            </section>
            <hr className="my-4" />
            <div className="d-flex flex-wrap gap-4 small text-secondary">
              <span>Profile created: {formatDate(professional.createdAt)}</span>
              <span>Last updated: {formatDate(professional.updatedAt)}</span>
            </div>
          </>
        )}

        <div className="mt-4">
          <button type="submit" className="btn btn-primary px-4" disabled={saving}>
            {saving ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      </form>
    </div>
  )
}
