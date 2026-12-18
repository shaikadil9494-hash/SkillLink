import { Link } from 'react-router-dom'

function notificationPath(notification, role) {
  const reviewId = notification.relatedReviewId?._id
  const bookingId = notification.relatedBookingId?._id
  const requestId = notification.relatedRequestId?._id
  const relatedUser = notification.relatedUserId
  const relatedUserId = relatedUser?._id || relatedUser
  if (
    role === 'WORKER' &&
    ['WORKER_VERIFICATION_APPROVED', 'WORKER_VERIFICATION_REJECTED'].includes(notification.type)
  ) {
    return '/worker/verification-status'
  }
  if (role === 'ADMIN') {
    if (relatedUser?.role === 'WORKER') return `/admin/verification?workerId=${relatedUserId}`
    if (relatedUser?.role === 'CUSTOMER') return `/admin/customers?q=${encodeURIComponent(relatedUser.name || '')}`
    if (notification.relatedCategoryId) return '/admin/categories'
    if (bookingId) return `/admin/bookings?bookingId=${bookingId}`
    if (reviewId) return '/admin/reviews'
    return '/admin/notifications'
  }
  if (reviewId) {
    return role === 'WORKER' ? '/worker/reviews' : `/customer/reviews/${reviewId}`
  }
  if (bookingId) {
    return role === 'WORKER'
      ? `/worker/bookings/${bookingId}`
      : `/customer/bookings/${bookingId}`
  }
  if (requestId && role === 'WORKER') return `/worker/service-requests/${requestId}`
  return role === 'WORKER' ? '/worker/service-requests' : '/customer/bookings'
}

export default function NotificationList({ notifications, role, onRead }) {
  if (!notifications.length) {
    return <p className="small text-secondary text-center my-3">You are all caught up.</p>
  }

  return (
    <ul className="notification-list">
      {notifications.map((notification) => (
        <li className={notification.isRead ? '' : 'notification-unread'} key={notification._id}>
          <Link
            to={notificationPath(notification, role)}
            className="notification-link"
            onClick={() => {
              if (!notification.isRead) onRead(notification._id)
            }}
          >
            <span className="fw-semibold">{notification.title}</span>
            <span className="small d-block">{notification.message}</span>
            <time className="notification-date" dateTime={notification.createdAt}>
              {new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })
                .format(new Date(notification.createdAt))}
            </time>
          </Link>
        </li>
      ))}
    </ul>
  )
}
