import { useCallback, useEffect, useState } from 'react'
import CancellationModal from '../components/CancellationModal'
import EmptyState from '../components/EmptyState'
import ErrorMessage from '../components/ErrorMessage'
import LoadingSpinner from '../components/LoadingSpinner'
import Pagination from '../components/Pagination'
import ServiceRequestCard from '../components/ServiceRequestCard'
import api, { getApiError } from '../services/api'

const pageSize = 10
const statuses = ['PENDING', 'ACCEPTED', 'REJECTED', 'CANCELLED']

export default function WorkerRequests() {
  const [status, setStatus] = useState('PENDING')
  const [requests, setRequests] = useState([])
  const [pagination, setPagination] = useState({ page: 1, pages: 0 })
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState(false)
  const [error, setError] = useState('')
  const [rejecting, setRejecting] = useState(null)

  const loadRequests = useCallback(async () => {
    try {
      const { data } = await api.get('/worker/requests', {
        params: { ...(status !== 'ALL' ? { status } : {}), page, limit: pageSize },
      })
      setRequests(data.requests)
      setPagination(data.pagination)
      setError('')
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setLoading(false)
    }
  }, [page, status])

  useEffect(() => {
    let active = true
    api.get('/worker/requests', {
      params: { ...(status !== 'ALL' ? { status } : {}), page, limit: pageSize },
    })
      .then(({ data }) => {
        if (!active) return
        setRequests(data.requests)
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
  }, [page, status])

  async function acceptRequest(request) {
    if (!window.confirm(`Accept "${request.serviceTitle}" at its preferred time?`)) return
    setActionLoading(true)
    setError('')
    try {
      await api.patch(`/worker/requests/${request._id}/accept`, {})
      window.dispatchEvent(new Event('skilllink:notifications-changed'))
      await loadRequests()
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setActionLoading(false)
    }
  }

  async function rejectRequest(reason) {
    if (!rejecting) return
    setActionLoading(true)
    setError('')
    try {
      await api.patch(`/worker/requests/${rejecting._id}/reject`, { reason })
      setRejecting(null)
      window.dispatchEvent(new Event('skilllink:notifications-changed'))
      await loadRequests()
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setActionLoading(false)
    }
  }

  function changeStatus(value) {
    setLoading(true)
    setStatus(value)
    setPage(1)
  }

  return (
    <section className="booking-page">
      <header className="dashboard-welcome mb-4">
        <span className="eyebrow">WORKER REQUESTS</span>
        <h1 className="h2 fw-bold mt-2">Service requests</h1>
        <p className="text-secondary mb-3">Review requests assigned to your worker account.</p>
        <label className="form-label" htmlFor="request-status">Filter by status</label>
        <select
          className="form-select history-status-select"
          id="request-status"
          value={status}
          onChange={(event) => changeStatus(event.target.value)}
        >
          <option value="ALL">All requests</option>
          {statuses.map((value) => <option value={value} key={value}>{value}</option>)}
        </select>
      </header>
      <ErrorMessage message={error} />
      {loading ? <LoadingSpinner label="Loading service requests…" /> : requests.length ? (
        <>
          <div className="booking-card-list">
            {requests.map((request) => (
              <ServiceRequestCard
                key={request._id}
                request={request}
                role="WORKER"
                onAccept={request.status === 'PENDING' && !actionLoading ? () => acceptRequest(request) : undefined}
                onReject={request.status === 'PENDING' && !actionLoading ? () => setRejecting(request) : undefined}
              />
            ))}
          </div>
          <Pagination
            page={pagination.page}
            pages={pagination.pages}
            onChange={(value) => { setLoading(true); setPage(value) }}
          />
        </>
      ) : (
        <EmptyState
          title={status === 'PENDING' ? 'No pending requests' : 'No requests found'}
          message="New requests from customers will appear here."
        />
      )}
      {rejecting && (
        <CancellationModal
          title="Reject this service request?"
          message="A short reason will be shared with the customer."
          reasonLabel="Rejection reason"
          reasonRequired
          confirmLabel="Reject request"
          loading={actionLoading}
          onClose={() => setRejecting(null)}
          onConfirm={rejectRequest}
        />
      )}
    </section>
  )
}
