import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import AdminPageHeader from '../components/AdminPageHeader'
import EmptyState from '../components/EmptyState'
import ErrorMessage from '../components/ErrorMessage'
import LoadingSpinner from '../components/LoadingSpinner'
import Pagination from '../components/Pagination'
import api, { getApiError } from '../services/api'

function notificationLink(item) {
  const userId = item.relatedUserId?._id || item.relatedUserId
  const categoryId = item.relatedCategoryId?._id || item.relatedCategoryId
  if (item.type === 'CUSTOMER_REGISTERED') return `/admin/customers?q=${encodeURIComponent(item.relatedUserId?.name || '')}`
  if (item.type.startsWith('WORKER_')) {
    return item.type.includes('VERIFICATION') || item.type === 'WORKER_REGISTERED'
      ? `/admin/verification?workerId=${userId || ''}`
      : `/admin/workers?q=${encodeURIComponent(item.relatedUserId?.name || '')}`
  }
  if (categoryId) return '/admin/categories'
  if (item.relatedBookingId) return `/admin/bookings?bookingId=${item.relatedBookingId._id || item.relatedBookingId}`
  if (item.relatedReviewId) return '/admin/reviews'
  return '/admin/activity-logs'
}

function formatDate(value) {
  return value ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : '-'
}

export default function AdminNotifications() {
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [pagination, setPagination] = useState({ page: 1, pages: 0 })
  const [page, setPage] = useState(1)
  const [unreadOnly, setUnreadOnly] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    api.get('/notifications', { params: { page, limit: 15, unreadOnly: unreadOnly || undefined } })
      .then(({ data }) => {
        if (!active) return
        setNotifications(data.notifications)
        setUnreadCount(data.unreadCount)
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
  }, [page, unreadOnly])

  async function markRead(id) {
    try {
      const { data } = await api.patch(`/notifications/${id}/read`)
      setNotifications((current) => current.map((item) => item._id === id ? data.notification : item))
      setUnreadCount((count) => Math.max(0, count - 1))
    } catch (requestError) {
      setError(getApiError(requestError))
    }
  }

  async function markAllRead() {
    try {
      await api.patch('/notifications/read-all')
      setNotifications((current) => current.map((item) => ({ ...item, isRead: true })))
      setUnreadCount(0)
    } catch (requestError) {
      setError(getApiError(requestError))
    }
  }

  if (loading) return <LoadingSpinner label="Loading admin notifications…" />

  return (
    <div>
      <AdminPageHeader
        title="Admin notifications"
        description={`${unreadCount} unread platform notifications`}
        action={unreadCount > 0 && <button type="button" className="btn btn-outline-primary" onClick={markAllRead}>Mark all read</button>}
      />
      <ErrorMessage message={error} />
      <div className="form-check mb-3">
        <input id="unreadOnly" className="form-check-input" type="checkbox" checked={unreadOnly} onChange={(event) => { setPage(1); setUnreadOnly(event.target.checked) }} />
        <label className="form-check-label" htmlFor="unreadOnly">Show unread only</label>
      </div>
      <section className="dashboard-panel">
        {notifications.length ? (
          <ul className="admin-notification-list list-unstyled mb-0">
            {notifications.map((item) => (
              <li className={item.isRead ? '' : 'admin-notification-unread'} key={item._id}>
                <div className="d-flex flex-wrap justify-content-between align-items-start gap-3">
                  <div>
                    <strong>{item.title}</strong>
                    <p className="small text-secondary mb-1">{item.message}</p>
                    <time className="small text-secondary" dateTime={item.createdAt}>{formatDate(item.createdAt)}</time>
                    <div className="mt-2"><Link to={notificationLink(item)} onClick={() => !item.isRead && markRead(item._id)}>Open related record</Link></div>
                  </div>
                  {!item.isRead && <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => markRead(item._id)}>Mark read</button>}
                </div>
              </li>
            ))}
          </ul>
        ) : <EmptyState title="No notifications" message={unreadOnly ? 'You have no unread notifications.' : 'Important platform events will appear here.'} />}
        <Pagination page={pagination.page} pages={pagination.pages} onChange={setPage} />
      </section>
    </div>
  )
}
