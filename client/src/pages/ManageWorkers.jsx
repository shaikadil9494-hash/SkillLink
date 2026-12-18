import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import AccountStatusBadge from '../components/AccountStatusBadge'
import AdminDetailModal from '../components/AdminDetailModal'
import AdminPageHeader from '../components/AdminPageHeader'
import AdminTable from '../components/AdminTable'
import ConfirmationModal from '../components/ConfirmationModal'
import ErrorMessage from '../components/ErrorMessage'
import LoadingSpinner from '../components/LoadingSpinner'
import Pagination from '../components/Pagination'
import StatusBadge from '../components/StatusBadge'
import api, { getApiAssetUrl, getApiError } from '../services/api'

function formatDate(value) {
  return value ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(value)) : '-'
}

export default function ManageWorkers() {
  const [searchParams] = useSearchParams()
  const [workers, setWorkers] = useState([])
  const [categories, setCategories] = useState([])
  const [pagination, setPagination] = useState({ page: 1, pages: 0, total: 0 })
  const [query, setQuery] = useState(searchParams.get('q') || '')
  const [verificationStatus, setVerificationStatus] = useState(searchParams.get('verificationStatus') || '')
  const [accountStatus, setAccountStatus] = useState(searchParams.get('accountStatus') || '')
  const [categoryId, setCategoryId] = useState('')
  const [city, setCity] = useState('')
  const [sortBy, setSortBy] = useState('createdAt')
  const [order, setOrder] = useState('desc')
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selectedWorker, setSelectedWorker] = useState(null)
  const [workerDetails, setWorkerDetails] = useState(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [pendingWorker, setPendingWorker] = useState(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let active = true
    api.get('/admin/workers', {
      params: {
        q: query || undefined,
        verificationStatus: verificationStatus || undefined,
        accountStatus: accountStatus || undefined,
        categoryId: categoryId || undefined,
        city: city || undefined,
        sortBy,
        order,
        page,
        limit: 10,
      },
    })
      .then(({ data }) => {
        if (!active) return
        setWorkers(data.workers)
        setPagination(data.pagination)
        setError('')
      })
      .catch((requestError) => {
        if (active) setError(getApiError(requestError))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [accountStatus, categoryId, city, order, page, query, sortBy, verificationStatus])

  useEffect(() => {
    let active = true
    api.get('/categories', { params: { includeInactive: true } })
      .then(({ data }) => {
        if (active) setCategories(data.categories)
      })
      .catch((requestError) => {
        if (active) setError(getApiError(requestError))
      })
    return () => { active = false }
  }, [])

  async function showDetails(worker) {
    setSelectedWorker(worker)
    setWorkerDetails(null)
    setDetailLoading(true)
    setError('')
    try {
      const { data } = await api.get(`/admin/workers/${worker.user.id}`)
      setWorkerDetails(data.worker)
    } catch (requestError) {
      setError(getApiError(requestError))
      setSelectedWorker(null)
    } finally {
      setDetailLoading(false)
    }
  }

  async function updateStatus() {
    if (!pendingWorker) return
    setSaving(true)
    setError('')
    try {
      await api.patch(`/admin/workers/${pendingWorker.user.id}/status`, {
        isActive: !pendingWorker.user.isActive,
      })
      setPendingWorker(null)
      const { data } = await api.get('/admin/workers', {
        params: {
          q: query || undefined,
          verificationStatus: verificationStatus || undefined,
          accountStatus: accountStatus || undefined,
          categoryId: categoryId || undefined,
          city: city || undefined,
          sortBy,
          order,
          page,
          limit: 10,
        },
      })
      setWorkers(data.workers)
      setPagination(data.pagination)
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <LoadingSpinner label="Loading workers…" />

  return (
    <div>
      <AdminPageHeader title="Manage workers" description={`${pagination.total} worker profiles`} />
      <ErrorMessage message={error} />
      <section className="dashboard-panel mb-3">
        <div className="row g-3">
          <div className="col-md-6 col-xl-4">
            <label className="form-label fw-semibold" htmlFor="workerSearch">Search workers</label>
            <input id="workerSearch" className="form-control" type="search" maxLength={100} placeholder="Name, email, phone, or skill" value={query} onChange={(event) => { setPage(1); setQuery(event.target.value) }} />
          </div>
          <div className="col-md-6 col-xl-2">
            <label className="form-label fw-semibold" htmlFor="workerVerificationStatus">Verification</label>
            <select id="workerVerificationStatus" className="form-select" value={verificationStatus} onChange={(event) => { setPage(1); setVerificationStatus(event.target.value) }}>
              <option value="">All statuses</option>
              <option value="PENDING">Pending</option>
              <option value="APPROVED">Approved</option>
              <option value="REJECTED">Rejected</option>
            </select>
          </div>
          <div className="col-md-6 col-xl-2">
            <label className="form-label fw-semibold" htmlFor="workerAccountStatus">Account</label>
            <select id="workerAccountStatus" className="form-select" value={accountStatus} onChange={(event) => { setPage(1); setAccountStatus(event.target.value) }}>
              <option value="">All accounts</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
          <div className="col-md-6 col-xl-2">
            <label className="form-label fw-semibold" htmlFor="workerCategory">Category</label>
            <select id="workerCategory" className="form-select" value={categoryId} onChange={(event) => { setPage(1); setCategoryId(event.target.value) }}>
              <option value="">All categories</option>
              {categories.map((category) => <option value={category._id} key={category._id}>{category.categoryName}</option>)}
            </select>
          </div>
          <div className="col-md-6 col-xl-2">
            <label className="form-label fw-semibold" htmlFor="workerCity">Service city</label>
            <input id="workerCity" className="form-control" maxLength={100} value={city} onChange={(event) => { setPage(1); setCity(event.target.value) }} />
          </div>
          <div className="col-md-6 col-xl-2">
            <label className="form-label fw-semibold" htmlFor="workerSort">Sort by</label>
            <select id="workerSort" className="form-select" value={sortBy} onChange={(event) => setSortBy(event.target.value)}>
              <option value="createdAt">Registration date</option>
              <option value="updatedAt">Last updated</option>
              <option value="experience">Experience</option>
            </select>
          </div>
          <div className="col-md-6 col-xl-2">
            <label className="form-label fw-semibold" htmlFor="workerOrder">Order</label>
            <select id="workerOrder" className="form-select" value={order} onChange={(event) => setOrder(event.target.value)}>
              <option value="desc">Descending</option>
              <option value="asc">Ascending</option>
            </select>
          </div>
        </div>
      </section>
      <section className="dashboard-panel">
        <AdminTable
          rows={workers}
          rowKey={(worker) => worker.user.id}
          columns={[
            {
              key: 'name',
              label: 'Worker',
              render: (worker) => (
                <div className="d-flex align-items-center gap-2">
                  <img className="admin-worker-avatar" src={getApiAssetUrl(`/api/admin/workers/${worker.user.id}/profile-image`)} alt="" onError={(event) => { event.currentTarget.hidden = true }} />
                  <div><strong>{worker.user.name}</strong><span className="d-block small text-secondary">{worker.user.email}</span></div>
                </div>
              ),
            },
            { key: 'phone', label: 'Phone', render: (worker) => worker.user.phone },
            { key: 'skills', label: 'Skills', render: (worker) => worker.skills.join(', ') || '-' },
            { key: 'verificationStatus', label: 'Verification', render: (worker) => <StatusBadge status={worker.verificationStatus} /> },
            { key: 'rating', label: 'Rating', render: (worker) => `${worker.ratingSummary.averageOverallRating.toFixed(1)} (${worker.ratingSummary.totalReviews})` },
            { key: 'active', label: 'Account', render: (worker) => <AccountStatusBadge active={worker.user.isActive} /> },
            {
              key: 'actions',
              label: 'Actions',
              render: (worker) => (
                <div className="d-flex flex-wrap gap-2">
                  <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => showDetails(worker)}>Details</button>
                  <button type="button" className={`btn btn-sm ${worker.user.isActive ? 'btn-outline-danger' : 'btn-outline-success'}`} onClick={() => setPendingWorker(worker)}>
                    {worker.user.isActive ? 'Deactivate' : 'Activate'}
                  </button>
                </div>
              ),
            },
          ]}
        />
        <Pagination page={pagination.page} pages={pagination.pages} onChange={setPage} />
      </section>

      <AdminDetailModal
        title={workerDetails?.user?.name || 'Worker details'}
        open={Boolean(selectedWorker)}
        onClose={() => { setSelectedWorker(null); setWorkerDetails(null) }}
      >
        {detailLoading || !workerDetails ? <LoadingSpinner label="Loading worker details…" /> : (
          <>
            <div className="d-flex align-items-center gap-3 mb-4">
              <img className="admin-worker-avatar admin-worker-avatar-lg" src={getApiAssetUrl(`/api/admin/workers/${workerDetails.user.id}/profile-image`)} alt="" onError={(event) => { event.currentTarget.hidden = true }} />
              <div>
                <div className="d-flex flex-wrap gap-2 align-items-center">
                  <StatusBadge status={workerDetails.verificationStatus} />
                  <AccountStatusBadge active={workerDetails.user.isActive} />
                </div>
                <p className="text-secondary small mt-2 mb-0">{workerDetails.ratingSummary.averageOverallRating.toFixed(1)} / 5 · {workerDetails.ratingSummary.totalReviews} reviews</p>
              </div>
            </div>
            <dl className="profile-summary mb-4">
              <div><dt>Email</dt><dd>{workerDetails.user.email}</dd></div>
              <div><dt>Phone</dt><dd>{workerDetails.user.phone}</dd></div>
              <div><dt>Address</dt><dd>{[workerDetails.user.address, workerDetails.user.city, workerDetails.user.state, workerDetails.user.pincode].filter(Boolean).join(', ')}</dd></div>
              <div><dt>Categories</dt><dd>{workerDetails.serviceCategoryIds.map((category) => category.categoryName).join(', ') || workerDetails.serviceCategories.join(', ') || '-'}</dd></div>
              <div><dt>Skills</dt><dd>{workerDetails.skills.join(', ') || '-'}</dd></div>
              <div><dt>Experience</dt><dd>{workerDetails.experience} years</dd></div>
              <div><dt>Description</dt><dd>{workerDetails.description}</dd></div>
              <div><dt>Previous experience</dt><dd>{workerDetails.previousExperience || '-'}</dd></div>
              <div><dt>Service location</dt><dd>{[workerDetails.serviceLocation.city, workerDetails.serviceLocation.area, workerDetails.serviceLocation.areas.join(', ')].filter(Boolean).join(' · ') || workerDetails.serviceLocation.label || '-'}</dd></div>
              <div><dt>Availability</dt><dd>{workerDetails.availability.status} · {workerDetails.availability.weekdays.join(', ') || 'No days set'} · {workerDetails.availability.startTime || '--:--'}-{workerDetails.availability.endTime || '--:--'}</dd></div>
              <div><dt>Registered</dt><dd>{formatDate(workerDetails.user.createdAt)}</dd></div>
              <div><dt>Verification note</dt><dd>{workerDetails.verificationReason || '-'}</dd></div>
            </dl>
            <h3 className="h6 fw-bold">Verification documents</h3>
            {workerDetails.verificationDocuments.length ? (
              <ul className="mb-4">
                {workerDetails.verificationDocuments.map((document) => (
                  <li key={document.filename}><a href={getApiAssetUrl(document.url)} target="_blank" rel="noreferrer">{document.filename}</a></li>
                ))}
              </ul>
            ) : <p className="small text-secondary mb-4">No verification documents submitted.</p>}
            <h3 className="h6 fw-bold">Recent reviews</h3>
            {workerDetails.latestReviews.length ? workerDetails.latestReviews.map((review) => (
              <article className="admin-detail-note" key={review._id}>
                <strong>{review.overallRating}/5 · {review.customerId?.name || 'Customer'}</strong>
                <p className="small mb-0">{review.reviewText}</p>
                {!review.isVisible && <span className="badge text-bg-warning mt-1">Hidden</span>}
              </article>
            )) : <p className="small text-secondary mb-4">No reviews submitted.</p>}
            <h3 className="h6 fw-bold mt-4">Recent bookings</h3>
            {workerDetails.bookings.length ? workerDetails.bookings.map((booking) => (
              <p className="small mb-1" key={booking._id}>{booking.serviceTitle} · {booking.status} · {formatDate(booking.createdAt)}</p>
            )) : <p className="small text-secondary mb-0">No bookings found.</p>}
          </>
        )}
      </AdminDetailModal>

      <ConfirmationModal
        open={Boolean(pendingWorker)}
        title={pendingWorker?.user?.isActive ? 'Deactivate worker account?' : 'Activate worker account?'}
        message={`This will ${pendingWorker?.user?.isActive ? 'prevent' : 'allow'} ${pendingWorker?.user?.name || 'this worker'} from signing in.`}
        confirmLabel={pendingWorker?.user?.isActive ? 'Deactivate account' : 'Activate account'}
        danger={pendingWorker?.user?.isActive}
        busy={saving}
        onCancel={() => setPendingWorker(null)}
        onConfirm={updateStatus}
      />
    </div>
  )
}
