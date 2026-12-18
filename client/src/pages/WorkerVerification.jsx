import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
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
  return value ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : '-'
}

export default function WorkerVerification() {
  const [searchParams] = useSearchParams()
  const workerIdQuery = searchParams.get('workerId')
  const [mode, setMode] = useState('pending')
  const [applications, setApplications] = useState([])
  const [history, setHistory] = useState([])
  const [pagination, setPagination] = useState({ page: 1, pages: 0, total: 0 })
  const [page, setPage] = useState(1)
  const [statusFilter, setStatusFilter] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [selected, setSelected] = useState(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [decision, setDecision] = useState(null)
  const [reason, setReason] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let active = true
    const endpoint = mode === 'pending' ? '/admin/verifications/pending' : '/admin/verifications/history'
    const params = mode === 'pending'
      ? { page, limit: 10 }
      : { page, limit: 10, verificationStatus: statusFilter || undefined }
    api.get(endpoint, { params })
      .then(({ data }) => {
        if (!active) return
        if (mode === 'pending') setApplications(data.applications)
        else setHistory(data.history)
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
  }, [mode, page, statusFilter])

  useEffect(() => {
    if (!workerIdQuery) return undefined
    let active = true
    api.get(`/admin/verifications/${workerIdQuery}`)
      .then(({ data }) => {
        if (active) setSelected(data.application)
      })
      .catch((requestError) => {
        if (active) setError(getApiError(requestError))
      })
    return () => { active = false }
  }, [workerIdQuery])

  async function showDetails(application) {
    const workerId = application.user?.id || application.worker?.id || application.worker?._id
    if (!workerId) return
    setSelected(null)
    setDetailLoading(true)
    setError('')
    try {
      const { data } = await api.get(`/admin/verifications/${workerId}`)
      setSelected(data.application)
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setDetailLoading(false)
    }
  }

  function startDecision(application, status) {
    setDecision({ workerId: application.user.id, workerName: application.user.name, status })
    setReason('')
  }

  async function submitDecision() {
    if (!decision || saving) return
    setSaving(true)
    setError('')
    setSuccess('')
    try {
      const action = decision.status === 'APPROVED' ? 'approve' : 'reject'
      const endpoint = `/admin/verifications/${decision.workerId}/${action}`
      const { data: result } = await api.patch(
        endpoint,
        decision.status === 'REJECTED' ? { reason: reason.trim() } : {},
      )
      setDecision(null)
      setSelected(null)
      setApplications((current) => current.filter((application) => application.user.id !== result.workerId))
      setPagination((current) => ({ ...current, total: Math.max(0, current.total - 1) }))
      setSuccess(`${decision.workerName} ${decision.status === 'APPROVED' ? 'approved' : 'rejected'}.`)
      try {
        const { data } = await api.get('/admin/verifications/pending', { params: { page, limit: 10 } })
        setApplications(data.applications)
        setPagination(data.pagination)
      } catch (refreshError) {
        setError(`Decision saved, but the verification list could not be refreshed. ${getApiError(refreshError)}`)
      }
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setSaving(false)
    }
  }

  const rows = mode === 'pending' ? applications : history
  const columns = mode === 'pending'
    ? [
      { key: 'name', label: 'Worker', render: (application) => <><strong>{application.user.name}</strong><span className="d-block small text-secondary">{application.user.email}</span></> },
      { key: 'categories', label: 'Services', render: (application) => application.serviceCategoryIds.map((category) => category.categoryName).join(', ') || application.serviceCategories.join(', ') || '-' },
      { key: 'skills', label: 'Skills', render: (application) => application.skills.join(', ') || '-' },
      { key: 'experience', label: 'Experience', render: (application) => `${application.experience} years` },
      { key: 'createdAt', label: 'Submitted', render: (application) => formatDate(application.createdAt) },
      {
        key: 'actions',
        label: 'Review',
        render: (application) => (
          <div className="d-flex flex-wrap gap-2">
            <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => showDetails(application)}>Details</button>
            <button type="button" className="btn btn-sm btn-success" onClick={() => startDecision(application, 'APPROVED')}>Approve</button>
            <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => startDecision(application, 'REJECTED')}>Reject</button>
          </div>
        ),
      },
    ]
    : [
      { key: 'worker', label: 'Worker', render: (item) => <strong>{item.worker?.name || 'Worker'}</strong> },
      { key: 'toStatus', label: 'Decision', render: (item) => <StatusBadge status={item.toStatus} /> },
      { key: 'admin', label: 'Reviewed by', render: (item) => item.adminId?.name || 'Administrator' },
      { key: 'reason', label: 'Reason', render: (item) => item.reason || '-' },
      { key: 'decidedAt', label: 'Date', render: (item) => formatDate(item.decidedAt) },
      { key: 'details', label: 'Details', render: (item) => <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => showDetails({ worker: item.worker })}>View application</button> },
    ]

  if (loading) return <LoadingSpinner label="Loading worker verifications…" />

  return (
    <div>
      <AdminPageHeader
        title="Worker verification"
        description="Review documents and professional information before approving worker accounts."
        action={<span className="badge text-bg-warning">{pagination.total} {mode === 'pending' ? 'pending applications' : 'decisions'}</span>}
      />
      <ErrorMessage message={error} />
      {success && <div className="alert alert-success" role="status">{success}</div>}
      <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
        <button type="button" className={`btn ${mode === 'pending' ? 'btn-primary' : 'btn-outline-primary'}`} onClick={() => { setPage(1); setMode('pending') }}>Pending applications</button>
        <button type="button" className={`btn ${mode === 'history' ? 'btn-primary' : 'btn-outline-primary'}`} onClick={() => { setPage(1); setMode('history') }}>Decision history</button>
        {mode === 'history' && (
          <select className="form-select ms-md-auto" style={{ maxWidth: '220px' }} aria-label="Filter verification history" value={statusFilter} onChange={(event) => { setPage(1); setStatusFilter(event.target.value) }}>
            <option value="">All decisions</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
          </select>
        )}
      </div>
      <section className="dashboard-panel">
        <AdminTable
          rows={rows}
          rowKey={(row) => row._id}
          columns={columns}
          emptyTitle={mode === 'pending' ? 'No pending applications' : 'No verification decisions'}
          emptyMessage={mode === 'pending' ? 'New worker applications will appear here.' : 'No decisions match this filter.'}
        />
        <Pagination page={pagination.page} pages={pagination.pages} onChange={setPage} />
      </section>

      <AdminDetailModal
        title={selected?.user?.name || (detailLoading ? 'Worker application' : 'Application details')}
        open={Boolean(selected) || detailLoading}
        onClose={() => { setSelected(null); setDetailLoading(false) }}
      >
        {detailLoading || !selected ? <LoadingSpinner label="Loading application…" /> : (
          <>
            <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
              <StatusBadge status={selected.verificationStatus} />
              <span className="small text-secondary">Applied {formatDate(selected.createdAt)}</span>
            </div>
            <dl className="profile-summary mb-4">
              <div><dt>Name</dt><dd>{selected.user.name}</dd></div>
              <div><dt>Email</dt><dd>{selected.user.email}</dd></div>
              <div><dt>Phone</dt><dd>{selected.user.phone}</dd></div>
              <div><dt>Address</dt><dd>{[selected.user.address, selected.user.city, selected.user.state, selected.user.pincode].filter(Boolean).join(', ')}</dd></div>
              <div><dt>Categories</dt><dd>{selected.serviceCategoryIds.map((category) => category.categoryName).join(', ') || selected.serviceCategories.join(', ') || '-'}</dd></div>
              <div><dt>Skills</dt><dd>{selected.skills.join(', ') || '-'}</dd></div>
              <div><dt>Experience</dt><dd>{selected.experience} years</dd></div>
              <div><dt>Description</dt><dd>{selected.description}</dd></div>
              <div><dt>Previous experience</dt><dd>{selected.previousExperience || '-'}</dd></div>
              <div><dt>Service location</dt><dd>{[selected.serviceLocation.city, selected.serviceLocation.area].filter(Boolean).join(', ') || selected.serviceLocation.label || '-'}</dd></div>
            </dl>
            <h3 className="h6 fw-bold">Verification documents</h3>
            {selected.verificationDocuments.length ? (
              <ul>
                {selected.verificationDocuments.map((document) => (
                  <li key={document.filename}><a href={getApiAssetUrl(document.url)} target="_blank" rel="noreferrer">{document.filename}</a></li>
                ))}
              </ul>
            ) : <p className="small text-secondary">No documents submitted.</p>}
            <h3 className="h6 fw-bold mt-4">Previous decisions</h3>
            {selected.verificationHistory.length ? selected.verificationHistory.map((item) => (
              <p className="small mb-1" key={item._id}>
                {item.toStatus} by {item.adminId?.name || 'Administrator'} · {formatDate(item.decidedAt)}{item.reason ? ` · ${item.reason}` : ''}
              </p>
            )) : <p className="small text-secondary mb-0">No previous decisions.</p>}
          </>
        )}
      </AdminDetailModal>

      <ConfirmationModal
        open={Boolean(decision)}
        title={decision?.status === 'APPROVED' ? 'Approve worker application?' : 'Reject worker application?'}
        message={decision?.status === 'APPROVED'
          ? `${decision?.workerName || 'This worker'} will become eligible for customer search if their account and service details are active.`
          : `A rejection notice with your reason will be sent to ${decision?.workerName || 'this worker'}.`}
        confirmLabel={decision?.status === 'APPROVED' ? 'Approve worker' : 'Reject worker'}
        danger={decision?.status === 'REJECTED'}
        requireReason={decision?.status === 'REJECTED'}
        reason={reason}
        onReasonChange={setReason}
        busy={saving}
        onCancel={() => { if (!saving) setDecision(null) }}
        onConfirm={submitDecision}
      />
    </div>
  )
}
