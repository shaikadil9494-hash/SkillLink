import { useEffect, useState } from 'react'
import AdminPageHeader from '../components/AdminPageHeader'
import AdminTable from '../components/AdminTable'
import ErrorMessage from '../components/ErrorMessage'
import LoadingSpinner from '../components/LoadingSpinner'
import Pagination from '../components/Pagination'
import api, { getApiError } from '../services/api'

function formatDate(value) {
  return value ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : '-'
}

function safeJson(value) {
  return value ? JSON.stringify(value, null, 2) : '-'
}

export default function AdminActivityLogs() {
  const [logs, setLogs] = useState([])
  const [pagination, setPagination] = useState({ page: 1, pages: 0, total: 0 })
  const [action, setAction] = useState('')
  const [entityType, setEntityType] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    api.get('/admin/activity-logs', {
      params: {
        action: action || undefined,
        entityType: entityType || undefined,
        from: from || undefined,
        to: to || undefined,
        page,
        limit: 20,
      },
    })
      .then(({ data }) => {
        if (!active) return
        setLogs(data.activityLogs)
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
  }, [action, entityType, from, page, to])

  if (loading) return <LoadingSpinner label="Loading activity log…" />

  const actions = [
    'WORKER_APPROVED', 'WORKER_REJECTED', 'CUSTOMER_ACTIVATED', 'CUSTOMER_DEACTIVATED',
    'WORKER_ACTIVATED', 'WORKER_DEACTIVATED', 'CATEGORY_CREATED', 'CATEGORY_UPDATED',
    'CATEGORY_ACTIVATED', 'CATEGORY_DEACTIVATED', 'REVIEW_HIDDEN', 'REVIEW_RESTORED',
  ]

  return (
    <div>
      <AdminPageHeader title="Administrative activity" description={`${pagination.total} recorded administrative actions`} />
      <ErrorMessage message={error} />
      <section className="dashboard-panel mb-3">
        <div className="row g-3">
          <div className="col-md-6 col-xl-3">
            <label className="form-label fw-semibold" htmlFor="activityAction">Action</label>
            <select id="activityAction" className="form-select" value={action} onChange={(event) => { setPage(1); setAction(event.target.value) }}>
              <option value="">All actions</option>
              {actions.map((item) => <option value={item} key={item}>{item.replaceAll('_', ' ')}</option>)}
            </select>
          </div>
          <div className="col-md-6 col-xl-3">
            <label className="form-label fw-semibold" htmlFor="activityEntity">Record type</label>
            <select id="activityEntity" className="form-select" value={entityType} onChange={(event) => { setPage(1); setEntityType(event.target.value) }}>
              <option value="">All record types</option>
              {['CUSTOMER', 'WORKER', 'WORKER_PROFILE', 'CATEGORY', 'REVIEW'].map((item) => <option value={item} key={item}>{item.replaceAll('_', ' ')}</option>)}
            </select>
          </div>
          <div className="col-md-6 col-xl-3">
            <label className="form-label fw-semibold" htmlFor="activityFrom">From</label>
            <input id="activityFrom" type="date" className="form-control" value={from} onChange={(event) => { setPage(1); setFrom(event.target.value) }} />
          </div>
          <div className="col-md-6 col-xl-3">
            <label className="form-label fw-semibold" htmlFor="activityTo">To</label>
            <input id="activityTo" type="date" className="form-control" min={from || undefined} value={to} onChange={(event) => { setPage(1); setTo(event.target.value) }} />
          </div>
        </div>
      </section>
      <section className="dashboard-panel">
        <AdminTable
          rows={logs}
          columns={[
            { key: 'createdAt', label: 'Date', render: (item) => formatDate(item.createdAt) },
            { key: 'admin', label: 'Administrator', render: (item) => item.adminId?.name || '-' },
            { key: 'action', label: 'Action', render: (item) => <span className="badge text-bg-light">{item.action.replaceAll('_', ' ')}</span> },
            { key: 'record', label: 'Record', render: (item) => <><strong>{item.entityType}</strong><span className="d-block small text-secondary text-break">{item.entityId}</span></> },
            { key: 'description', label: 'Description', render: (item) => <>{item.description}{item.reason && <span className="d-block small text-secondary">Reason: {item.reason}</span>}</> },
            {
              key: 'changes',
              label: 'Recorded values',
              render: (item) => (
                <details>
                  <summary className="small">View</summary>
                  <div className="small mt-2"><strong>Before</strong><pre className="admin-json">{safeJson(item.previousValue)}</pre><strong>After</strong><pre className="admin-json">{safeJson(item.newValue)}</pre></div>
                </details>
              ),
            },
          ]}
          emptyTitle="No administrative activity"
          emptyMessage="Audited administrative actions will be listed here."
        />
        <Pagination page={pagination.page} pages={pagination.pages} onChange={setPage} />
      </section>
    </div>
  )
}
