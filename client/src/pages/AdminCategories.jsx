import { useEffect, useState } from 'react'
import ErrorMessage from '../components/ErrorMessage'
import ConfirmationModal from '../components/ConfirmationModal'
import LoadingSpinner from '../components/LoadingSpinner'
import api, { getApiError } from '../services/api'

const blankCategory = { categoryName: '', description: '', categoryImage: '' }

export default function AdminCategories() {
  const [categories, setCategories] = useState([])
  const [values, setValues] = useState(blankCategory)
  const [editingId, setEditingId] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [search, setSearch] = useState('')
  const [pendingCategory, setPendingCategory] = useState(null)
  const [updatingStatus, setUpdatingStatus] = useState(false)

  async function loadCategories() {
    const { data } = await api.get('/categories', { params: { includeInactive: true } })
    setCategories(data.categories)
  }

  useEffect(() => {
    let active = true
    api.get('/categories', { params: { includeInactive: true } })
      .then(({ data }) => {
        if (active) setCategories(data.categories)
      })
      .catch((requestError) => {
        if (active) setError(getApiError(requestError))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [])

  function editCategory(category) {
    setEditingId(category._id)
    setValues({
      categoryName: category.categoryName,
      description: category.description || '',
      categoryImage: category.categoryImage || '',
    })
    setError('')
    setSuccess('')
  }

  function resetForm() {
    setEditingId('')
    setValues(blankCategory)
  }

  async function saveCategory(event) {
    event.preventDefault()
    setError('')
    setSuccess('')
    setSaving(true)
    try {
      if (editingId) {
        await api.put(`/categories/${editingId}`, values)
        setSuccess('Category updated.')
      } else {
        await api.post('/categories', values)
        setSuccess('Category created.')
      }
      resetForm()
      await loadCategories()
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setSaving(false)
    }
  }

  async function toggleStatus(category) {
    setError('')
    setSuccess('')
    setUpdatingStatus(true)
    try {
      await api.patch(`/categories/${category._id}/status`, { isActive: !category.isActive })
      setSuccess(`${category.categoryName} ${category.isActive ? 'deactivated' : 'activated'}.`)
      setPendingCategory(null)
      await loadCategories()
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setUpdatingStatus(false)
    }
  }

  const visibleCategories = categories.filter((category) => (
    category.categoryName.toLowerCase().includes(search.trim().toLowerCase())
  ))

  if (loading) return <LoadingSpinner label="Loading service categories…" />

  return (
    <div>
      <header className="marketplace-heading mb-4">
        <span className="eyebrow">ADMIN TOOLS</span>
        <h1 className="h2 fw-bold mt-2">Manage categories</h1>
        <p className="text-secondary mb-0">Create and maintain categories available to customers and workers.</p>
      </header>
      <ErrorMessage message={error} />
      {success && <div className="alert alert-success" role="status">{success}</div>}
      <div className="row g-4">
        <div className="col-xl-5">
          <form className="market-form-card" onSubmit={saveCategory}>
            <h2 className="h5 fw-bold">{editingId ? 'Edit category' : 'Add a category'}</h2>
            <label className="form-label fw-semibold" htmlFor="categoryName">Category name</label>
            <input
              className="form-control mb-3"
              id="categoryName"
              required
              maxLength="100"
              value={values.categoryName}
              onChange={(event) => setValues((current) => ({ ...current, categoryName: event.target.value }))}
            />
            <label className="form-label fw-semibold" htmlFor="categoryDescription">Description</label>
            <textarea
              className="form-control mb-3"
              id="categoryDescription"
              rows="3"
              maxLength="1000"
              value={values.description}
              onChange={(event) => setValues((current) => ({ ...current, description: event.target.value }))}
            />
            <label className="form-label fw-semibold" htmlFor="categoryImage">Image URL (optional)</label>
            <input
              className="form-control mb-3"
              id="categoryImage"
              type="url"
              maxLength="500"
              placeholder="https://example.com/category.jpg"
              value={values.categoryImage}
              onChange={(event) => setValues((current) => ({ ...current, categoryImage: event.target.value }))}
            />
            <div className="d-flex gap-2">
              <button className="btn btn-primary" type="submit" disabled={saving}>
                {saving ? 'Saving…' : editingId ? 'Save changes' : 'Create category'}
              </button>
              {editingId && <button className="btn btn-outline-secondary" type="button" onClick={resetForm}>Cancel</button>}
            </div>
          </form>
        </div>
        <div className="col-xl-7">
          <section className="market-form-card">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
              <h2 className="h5 fw-bold mb-0">All categories</h2>
              <input
                className="form-control admin-category-search"
                type="search"
                aria-label="Search categories"
                placeholder="Search categories"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
            {visibleCategories.length ? (
              <div className="admin-category-list">
                {visibleCategories.map((category) => (
                  <article className="admin-category-row" key={category._id}>
                    <div className="min-w-0">
                      <div className="d-flex flex-wrap align-items-center gap-2">
                        <h3 className="h6 fw-bold mb-0">{category.categoryName}</h3>
                        <span className={`category-state${category.isActive ? ' active' : ''}`}>
                          {category.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </div>
                      <p className="small text-secondary mb-0 mt-1">
                        {category.workerCount} approved worker{category.workerCount === 1 ? '' : 's'}
                      </p>
                    </div>
                    <div className="d-flex gap-2 flex-shrink-0">
                      <button className="btn btn-sm btn-outline-primary" type="button" onClick={() => editCategory(category)}>Edit</button>
                      <button
                        className="btn btn-sm btn-outline-secondary"
                        type="button"
                        onClick={() => setPendingCategory(category)}
                      >
                        {category.isActive ? 'Deactivate' : 'Activate'}
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            ) : <p className="text-secondary mb-0">{categories.length ? 'No categories match this search.' : 'No categories have been created.'}</p>}
          </section>
        </div>
      </div>
      <ConfirmationModal
        open={Boolean(pendingCategory)}
        title={pendingCategory?.isActive ? 'Deactivate category?' : 'Activate category?'}
        message={pendingCategory?.isActive
          ? 'Customers will no longer see this category, but existing bookings and worker profiles will be preserved.'
          : 'This category will become available to customers and workers again.'}
        confirmLabel={pendingCategory?.isActive ? 'Deactivate category' : 'Activate category'}
        danger={pendingCategory?.isActive}
        busy={updatingStatus}
        onCancel={() => setPendingCategory(null)}
        onConfirm={() => toggleStatus(pendingCategory)}
      />
    </div>
  )
}
