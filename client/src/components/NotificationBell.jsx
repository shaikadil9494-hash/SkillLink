import { useEffect, useState } from 'react'
import ErrorMessage from './ErrorMessage'
import NotificationList from './NotificationList'
import useAuth from '../context/useAuth'
import api, { getApiError } from '../services/api'

export default function NotificationBell() {
  const { user } = useAuth()
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [open, setOpen] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    const refresh = async () => {
      try {
        const { data } = await api.get('/notifications', { params: { limit: 5 } })
        if (active) {
          setNotifications(data.notifications)
          setUnreadCount(data.unreadCount)
          setError('')
        }
      } catch (requestError) {
        if (active) setError(getApiError(requestError))
      }
    }
    refresh()
    const interval = window.setInterval(refresh, 60000)
    window.addEventListener('skilllink:notifications-changed', refresh)
    return () => {
      active = false
      window.clearInterval(interval)
      window.removeEventListener('skilllink:notifications-changed', refresh)
    }
  }, [user?._id])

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

  if (!user) return null

  return (
    <div className="notification-bell-wrap">
      <button
        type="button"
        className="notification-bell"
        aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        Alerts
        {unreadCount > 0 && <span className="notification-count">{unreadCount > 99 ? '99+' : unreadCount}</span>}
      </button>
      {open && (
        <section className="notification-popover" aria-label="Notifications">
          <div className="d-flex justify-content-between align-items-center gap-2 px-3 py-2">
            <h2 className="h6 fw-bold mb-0">Notifications</h2>
            {unreadCount > 0 && (
              <button type="button" className="btn btn-link btn-sm p-0" onClick={markAllRead}>
                Mark all read
              </button>
            )}
          </div>
          <ErrorMessage message={error} />
          <NotificationList notifications={notifications} role={user.role} onRead={markRead} />
        </section>
      )}
    </div>
  )
}
