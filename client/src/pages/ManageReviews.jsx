import { useEffect, useState } from 'react'
import AdminDetailModal from '../components/AdminDetailModal'
import AdminPageHeader from '../components/AdminPageHeader'
import AdminTable from '../components/AdminTable'
import ConfirmationModal from '../components/ConfirmationModal'
import ErrorMessage from '../components/ErrorMessage'
import LoadingSpinner from '../components/LoadingSpinner'
import Pagination from '../components/Pagination'
import api, { getApiError } from '../services/api'

function formatDate(value) {
  return value ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : '-'
}

export default function ManageReviews() {
  const [reviews, setReviews] = useState([])
  const [pagination, setPagination] = useState({ page: 1, pages: 0, total: 0 })
  const [query, setQuery] = useState('')
  const [rating, setRating] = useState('')
  const [visibility, setVisibility] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState(null)
  const [pendingAction, setPendingAction] = useState(null)
  const [reason, setReason] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let active = true
    api.get('/admin/reviews', {
      params: {
        q: query || undefined,
        rating: rating || undefined,
        visibility: visibility || undefined,
        from: from || undefined,
        to: to || undefined,
        page,
        limit: 10,
      },
    })
      .then(({ data }) => {
        if (!active) return
        setReviews(data.reviews)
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
  }, [from, page, query, rating, to, visibility])

  async function moderate() {
    if (!pendingAction) return
    setSaving(true)
    setError('')
    try {
      await api.patch(`/admin/reviews/${pendingAction.review._id}/${pendingAction.action}`, { reason: reason.trim() })
      setPendingAction(null)
      const { data } = await api.get('/admin/reviews', {
        params: {
          q: query || undefined,
          rating: rating || undefined,
          visibility: visibility || undefined,
          from: from || undefined,
          to: to || undefined,
          page,
          limit: 10,
        },
      })
      setReviews(data.reviews)
      setPagination(data.pagination)
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <LoadingSpinner label="Loading reviews…" />

  return (
    <div>
      <AdminPageHeader title="Review moderation" description={`${pagination.total} reviews · original customer ratings and text are preserved`} />
      <ErrorMessage message={error} />
      <section className="dashboard-panel mb-3">
        <div className="row g-3">
          <div className="col-md-6 col-xl-3">
            <label className="form-label fw-semibold" htmlFor="reviewWorkerSearch">Worker name</label>
            <input id="reviewWorkerSearch" className="form-control" type="search" maxLength={100} value={query} onChange={(event) => { setPage(1); setQuery(event.target.value) }} />
          </div>
          <div className="col-md-6 col-xl-2">
            <label className="form-label fw-semibold" htmlFor="reviewRating">Rating</label>
            <select id="reviewRating" className="form-select" value={rating} onChange={(event) => { setPage(1); setRating(event.target.value) }}>
              <option value="">All ratings</option>
              {[5, 4, 3, 2, 1].map((value) => <option value={value} key={value}>{value} / 5</option>)}
            </select>
          </div>
          <div className="col-md-6 col-xl-2">
            <label className="form-label fw-semibold" htmlFor="reviewVisibility">Visibility</label>
            <select id="reviewVisibility" className="form-select" value={visibility} onChange={(event) => { setPage(1); setVisibility(event.target.value) }}>
              <option value="">All reviews</option>
              <option value="visible">Visible</option>
              <option value="hidden">Hidden</option>
            </select>
          </div>
          <div className="col-md-6 col-xl-2">
            <label className="form-label fw-semibold" htmlFor="reviewFrom">From</label>
            <input id="reviewFrom" className="form-control" type="date" value={from} onChange={(event) => { setPage(1); setFrom(event.target.value) }} />
          </div>
          <div className="col-md-6 col-xl-3">
            <label className="form-label fw-semibold" htmlFor="reviewTo">To</label>
            <input id="reviewTo" className="form-control" type="date" min={from || undefined} value={to} onChange={(event) => { setPage(1); setTo(event.target.value) }} />
          </div>
        </div>
      </section>
      <section className="dashboard-panel">
        <AdminTable
          rows={reviews}
          columns={[
            { key: 'customer', label: 'Customer', render: (review) => review.customerId?.name || '-' },
            { key: 'worker', label: 'Worker', render: (review) => review.workerId?.name || '-' },
            { key: 'service', label: 'Service', render: (review) => review.bookingId?.serviceTitle || review.categoryId?.categoryName || '-' },
            { key: 'rating', label: 'Rating', render: (review) => <strong>{review.overallRating} / 5</strong> },
            { key: 'reviewText', label: 'Review', render: (review) => <span className="admin-review-preview">{review.reviewText}</span> },
            { key: 'isVisible', label: 'Visibility', render: (review) => <span className={`badge ${review.isVisible ? 'text-bg-success' : 'text-bg-secondary'}`}>{review.isVisible ? 'Visible' : 'Hidden'}</span> },
            { key: 'createdAt', label: 'Submitted', render: (review) => formatDate(review.createdAt) },
            {
              key: 'actions',
              label: 'Actions',
              render: (review) => (
                <div className="d-flex flex-wrap gap-2">
                  <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => setSelected(review)}>Details</button>
                  <button
                    type="button"
                    className={`btn btn-sm ${review.isVisible ? 'btn-outline-danger' : 'btn-outline-success'}`}
                    onClick={() => { setReason(''); setPendingAction({ review, action: review.isVisible ? 'hide' : 'restore' }) }}
                  >
                    {review.isVisible ? 'Hide' : 'Restore'}
                  </button>
                </div>
              ),
            },
          ]}
        />
        <Pagination page={pagination.page} pages={pagination.pages} onChange={setPage} />
      </section>

      <AdminDetailModal title="Review details" open={Boolean(selected)} onClose={() => setSelected(null)}>
        {selected && (
          <>
            <dl className="profile-summary mb-4">
              <div><dt>Customer</dt><dd>{selected.customerId?.name || '-'}</dd></div>
              <div><dt>Worker</dt><dd>{selected.workerId?.name || '-'}</dd></div>
              <div><dt>Service</dt><dd>{selected.bookingId?.serviceTitle || selected.categoryId?.categoryName || '-'}</dd></div>
              <div><dt>Rating</dt><dd>{selected.overallRating} / 5</dd></div>
              <div><dt>Submitted</dt><dd>{formatDate(selected.createdAt)}</dd></div>
              <div><dt>Visibility</dt><dd>{selected.isVisible ? 'Visible' : 'Hidden'}</dd></div>
              <div><dt>Original review</dt><dd>{selected.reviewText}</dd></div>
            </dl>
            <h3 className="h6 fw-bold">Moderation history</h3>
            {selected.moderationHistory?.length ? selected.moderationHistory.map((item) => (
              <p className="small mb-1" key={item._id}>
                {item.action} by {item.adminId?.name || 'Administrator'} · {formatDate(item.createdAt)} · {item.reason}
              </p>
            )) : <p className="small text-secondary mb-0">No moderation actions recorded.</p>}
          </>
        )}
      </AdminDetailModal>

      <ConfirmationModal
        open={Boolean(pendingAction)}
        title={pendingAction?.action === 'hide' ? 'Hide this review?' : 'Restore this review?'}
        message={pendingAction?.action === 'hide'
          ? 'The review will no longer be shown publicly or contribute to worker ratings. Its original content remains unchanged.'
          : 'The review will become public again and contribute to worker ratings.'}
        confirmLabel={pendingAction?.action === 'hide' ? 'Hide review' : 'Restore review'}
        danger={pendingAction?.action === 'hide'}
        requireReason
        reason={reason}
        onReasonChange={setReason}
        busy={saving}
        onCancel={() => setPendingAction(null)}
        onConfirm={moderate}
      />
    </div>
  )
}
