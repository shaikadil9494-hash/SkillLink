import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import AdminDetailModal from '../components/AdminDetailModal'
import AdminPageHeader from '../components/AdminPageHeader'
import AdminTable from '../components/AdminTable'
import BookingStatusBadge from '../components/BookingStatusBadge'
import ErrorMessage from '../components/ErrorMessage'
import LoadingSpinner from '../components/LoadingSpinner'
import Pagination from '../components/Pagination'
import api, { getApiError } from '../services/api'

const bookingStatuses = ['PENDING', 'ACCEPTED', 'REJECTED', 'CANCELLED', 'IN_PROGRESS', 'COMPLETED']
const requestStatuses = ['PENDING', 'ACCEPTED', 'REJECTED', 'CANCELLED']

function formatDate(value) {
  return value ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : '-'
}

function scheduleText(schedule) {
  return schedule?.date ? `${schedule.date} · ${schedule.startTime}-${schedule.endTime}` : 'Not confirmed'
}

export default function ManageBookings() {
  const [searchParams] = useSearchParams()
  const [mode, setMode] = useState(searchParams.get('record') === 'requests' ? 'requests' : 'bookings')
  const [records, setRecords] = useState([])
  const [categories, setCategories] = useState([])
  const [pagination, setPagination] = useState({ page: 1, pages: 0, total: 0 })
  const [query, setQuery] = useState(searchParams.get('bookingId') || searchParams.get('requestId') || '')
  const [status, setStatus] = useState(searchParams.get('status') || '')
  const [categoryId, setCategoryId] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [order, setOrder] = useState('desc')
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [details, setDetails] = useState(null)
  const [detailLoading, setDetailLoading] = useState(false)

  useEffect(() => {
    let active = true
    const endpoint = mode === 'bookings' ? '/admin/bookings' : '/admin/requests'
    api.get(endpoint, {
      params: {
        q: query || undefined,
        status: status || undefined,
        categoryId: categoryId || undefined,
        from: from || undefined,
        to: to || undefined,
        order,
        page,
        limit: 10,
      },
    })
      .then(({ data }) => {
        if (!active) return
        setRecords(mode === 'bookings' ? data.bookings : data.requests)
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
  }, [categoryId, from, mode, order, page, query, status, to])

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

  async function showDetails(record) {
    setDetails(null)
    setDetailLoading(true)
    const endpoint = mode === 'bookings' ? `/admin/bookings/${record._id}` : `/admin/requests/${record._id}`
    try {
      const { data } = await api.get(endpoint)
      setDetails(mode === 'bookings' ? { type: 'booking', record: data.booking } : { type: 'request', record: data.request })
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setDetailLoading(false)
    }
  }

  const statuses = mode === 'bookings' ? bookingStatuses : requestStatuses
  const columns = [
    { key: 'serviceTitle', label: 'Service', render: (record) => <strong>{record.serviceTitle}</strong> },
    { key: 'customer', label: 'Customer', render: (record) => record.customerId?.name || '-' },
    { key: 'worker', label: 'Worker', render: (record) => record.workerId?.name || '-' },
    { key: 'category', label: 'Category', render: (record) => record.categoryId?.categoryName || '-' },
    { key: 'status', label: 'Status', render: (record) => <BookingStatusBadge status={record.status} /> },
    { key: 'createdAt', label: 'Created', render: (record) => formatDate(record.createdAt) },
    {
      key: 'schedule',
      label: mode === 'bookings' ? 'Confirmed schedule' : 'Preferred schedule',
      render: (record) => mode === 'bookings'
        ? scheduleText(record.confirmedSchedule)
        : `${record.preferredDate} · ${record.preferredTime}-${record.preferredEndTime}`,
    },
    { key: 'details', label: 'Details', render: (record) => <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => showDetails(record)}>View</button> },
  ]
  const selectedRecord = details?.record
  const history = details?.type === 'booking'
    ? selectedRecord.statusHistory || []
    : selectedRecord?.statusHistory || []

  if (loading) return <LoadingSpinner label="Loading bookings and service requests…" />

  return (
    <div>
      <AdminPageHeader
        title="Bookings and service requests"
        description="Read-only oversight of customer requests, bookings, schedules, and status history."
      />
      <ErrorMessage message={error} />
      <div className="d-flex flex-wrap gap-2 mb-3">
        <button type="button" className={`btn ${mode === 'bookings' ? 'btn-primary' : 'btn-outline-primary'}`} onClick={() => { setPage(1); setMode('bookings'); setStatus('') }}>Bookings</button>
        <button type="button" className={`btn ${mode === 'requests' ? 'btn-primary' : 'btn-outline-primary'}`} onClick={() => { setPage(1); setMode('requests'); setStatus('') }}>Service requests</button>
      </div>
      <section className="dashboard-panel mb-3">
        <div className="row g-3">
          <div className="col-md-6 col-xl-4">
            <label className="form-label fw-semibold" htmlFor="bookingSearch">Search</label>
            <input id="bookingSearch" className="form-control" type="search" maxLength={100} placeholder="Record ID, customer, worker, or service" value={query} onChange={(event) => { setPage(1); setQuery(event.target.value) }} />
          </div>
          <div className="col-md-6 col-xl-2">
            <label className="form-label fw-semibold" htmlFor="bookingStatus">Status</label>
            <select id="bookingStatus" className="form-select" value={status} onChange={(event) => { setPage(1); setStatus(event.target.value) }}>
              <option value="">All statuses</option>
              {statuses.map((item) => <option value={item} key={item}>{item.replaceAll('_', ' ')}</option>)}
            </select>
          </div>
          <div className="col-md-6 col-xl-2">
            <label className="form-label fw-semibold" htmlFor="bookingCategory">Category</label>
            <select id="bookingCategory" className="form-select" value={categoryId} onChange={(event) => { setPage(1); setCategoryId(event.target.value) }}>
              <option value="">All categories</option>
              {categories.map((category) => <option value={category._id} key={category._id}>{category.categoryName}</option>)}
            </select>
          </div>
          <div className="col-md-6 col-xl-2">
            <label className="form-label fw-semibold" htmlFor="bookingFrom">Created from</label>
            <input id="bookingFrom" className="form-control" type="date" value={from} onChange={(event) => { setPage(1); setFrom(event.target.value) }} />
          </div>
          <div className="col-md-6 col-xl-2">
            <label className="form-label fw-semibold" htmlFor="bookingTo">Created to</label>
            <input id="bookingTo" className="form-control" type="date" value={to} min={from || undefined} onChange={(event) => { setPage(1); setTo(event.target.value) }} />
          </div>
          <div className="col-md-6 col-xl-2">
            <label className="form-label fw-semibold" htmlFor="bookingOrder">Sort date</label>
            <select id="bookingOrder" className="form-select" value={order} onChange={(event) => setOrder(event.target.value)}>
              <option value="desc">Newest first</option>
              <option value="asc">Oldest first</option>
            </select>
          </div>
        </div>
      </section>
      <section className="dashboard-panel">
        <p className="small text-secondary">{pagination.total} {mode === 'bookings' ? 'bookings' : 'service requests'}</p>
        <AdminTable rows={records} columns={columns} />
        <Pagination page={pagination.page} pages={pagination.pages} onChange={setPage} />
      </section>

      <AdminDetailModal
        title={selectedRecord?.serviceTitle || 'Record details'}
        open={detailLoading || Boolean(details)}
        onClose={() => { setDetails(null); setDetailLoading(false) }}
      >
        {detailLoading || !selectedRecord ? <LoadingSpinner label="Loading record details…" /> : (
          <>
            <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
              <BookingStatusBadge status={selectedRecord.status} />
              <span className="small text-secondary">Created {formatDate(selectedRecord.createdAt)}</span>
            </div>
            <dl className="profile-summary mb-4">
              <div><dt>Record ID</dt><dd>{selectedRecord._id}</dd></div>
              <div><dt>Customer</dt><dd>{selectedRecord.customerId?.name} · {selectedRecord.customerId?.email} · {selectedRecord.customerId?.phone}</dd></div>
              <div><dt>Worker</dt><dd>{selectedRecord.workerId?.name} · {selectedRecord.workerId?.email} · {selectedRecord.workerId?.phone}</dd></div>
              <div><dt>Category</dt><dd>{selectedRecord.categoryId?.categoryName || '-'}</dd></div>
              <div><dt>Address</dt><dd>{[selectedRecord.serviceAddress, selectedRecord.area, selectedRecord.city, selectedRecord.pincode].filter(Boolean).join(', ')}</dd></div>
              <div><dt>Schedule</dt><dd>{details.type === 'booking' ? scheduleText(selectedRecord.confirmedSchedule) : `${selectedRecord.preferredDate} · ${selectedRecord.preferredTime}-${selectedRecord.preferredEndTime}`}</dd></div>
              <div><dt>Description</dt><dd>{selectedRecord.description}</dd></div>
              {selectedRecord.additionalInstructions && <div><dt>Instructions</dt><dd>{selectedRecord.additionalInstructions}</dd></div>}
              {details.type === 'request' && selectedRecord.rejectionReason && <div><dt>Rejection reason</dt><dd>{selectedRecord.rejectionReason}</dd></div>}
            </dl>
            <h3 className="h6 fw-bold">Status history</h3>
            {history.length ? (
              <ol className="admin-history-list">
                {history.map((event, index) => (
                  <li key={`${event._id || event.at || event.timestamp}-${index}`}>
                    <strong>{event.newStatus || event.to}</strong>
                    <span className="d-block small text-secondary">
                      {(event.previousStatus || event.from || 'Created')} · {event.updatedBy?.name || 'System'} · {formatDate(event.timestamp || event.at)}
                    </span>
                    {event.message && <span className="small">{event.message}</span>}
                  </li>
                ))}
              </ol>
            ) : <p className="small text-secondary mb-0">No status history recorded.</p>}
          </>
        )}
      </AdminDetailModal>
    </div>
  )
}
