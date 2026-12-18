import { Link } from 'react-router-dom'
import { useEffect, useState } from 'react'
import BookingCard from '../components/BookingCard'
import EmptyState from '../components/EmptyState'
import ErrorMessage from '../components/ErrorMessage'
import LoadingSpinner from '../components/LoadingSpinner'
import ReviewReminder from '../components/ReviewReminder'
import StatusBadge from '../components/StatusBadge'
import useAuth from '../context/useAuth'
import api, { getApiError } from '../services/api'

const cards = [
  ['Total bookings', 'totalBookings'],
  ['Pending requests', 'pendingRequests'],
  ['Completed services', 'completedServices'],
  ['Cancelled bookings', 'cancelledBookings'],
  ['Reviews submitted', 'reviewsSubmitted'],
  ['Awaiting review', 'bookingsAwaitingReview'],
]

function formatActivityDate(value) {
  if (!value) return 'Recently'
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(value))
}

export default function CustomerDashboard() {
  const { user } = useAuth()
  const [dashboard, setDashboard] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    api.get('/customer/dashboard')
      .then(({ data }) => {
        if (active) setDashboard(data)
      })
      .catch((requestError) => {
        if (active) setError(getApiError(requestError))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [])

  if (loading) return <LoadingSpinner label="Loading your dashboard…" />

  return (
    <div>
      <header className="dashboard-welcome mb-4">
        <span className="eyebrow">CUSTOMER DASHBOARD</span>
        <h1 className="h2 fw-bold mt-2">Welcome, {user.name}</h1>
        <p className="text-secondary mb-0">Your service activity and account details at a glance.</p>
      </header>
      <ErrorMessage message={error} />
      {dashboard && (
        <>
          <div className="row g-3 mb-4">
            {cards.map(([label, key]) => (
              <div className="col-6 col-xl-4 col-xxl-2" key={key}>
                <article className="stat-card h-100">
                  <p className="stat-label">{label}</p>
                  <p className="stat-value">{dashboard.stats[key]}</p>
                </article>
              </div>
            ))}
          </div>
          <div className="row g-4">
            <div className="col-xl-7">
              <section className="dashboard-panel h-100">
                <div className="d-flex justify-content-between align-items-center gap-3 mb-3">
                  <div>
                    <h2 className="h5 fw-bold mb-1">Recent activity</h2>
                    <p className="small text-secondary mb-0">Your latest requests and bookings from MongoDB.</p>
                  </div>
                  <Link to="/customer/bookings" className="small fw-semibold">View bookings</Link>
                </div>
                {dashboard.recentActivity.length ? (
                  <div className="activity-list">
                    {dashboard.recentActivity.map((activity) => (
                      <article className="activity-row" key={`${activity.kind}-${activity.id}`}>
                        <div>
                          <span className="activity-kind">{activity.kind === 'booking' ? 'BOOKING' : 'REQUEST'}</span>
                          <h3 className="h6 fw-semibold mb-1">{activity.title}</h3>
                          <span className="small text-secondary">{formatActivityDate(activity.date)}</span>
                        </div>
                        <StatusBadge status={activity.status} />
                      </article>
                    ))}
                  </div>
                ) : (
                  <div className="empty-state">No recent booking activity yet.</div>
                )}
              </section>
            </div>
            <div className="col-xl-5">
              <section className="dashboard-panel h-100">
                <div className="d-flex justify-content-between align-items-start gap-3">
                  <div>
                    <h2 className="h5 fw-bold mb-1">Your profile</h2>
                    <p className="small text-secondary">Account information</p>
                  </div>
                  <Link to="/customer/profile" className="btn btn-sm btn-outline-primary">Edit profile</Link>
                </div>
                <dl className="profile-summary mb-0">
                  <div><dt>Name</dt><dd>{dashboard.profile.name}</dd></div>
                  <div><dt>Email</dt><dd>{dashboard.profile.email}</dd></div>
                  <div><dt>Phone</dt><dd>{dashboard.profile.phone}</dd></div>
                  <div><dt>Location</dt><dd>{[dashboard.profile.city, dashboard.profile.state].filter(Boolean).join(', ') || 'Not set'}</dd></div>
                </dl>
              </section>
            </div>
          </div>
          <div className="row g-4 mt-1">
            <div className="col-xl-7">
              <section className="dashboard-panel h-100">
                <div className="d-flex justify-content-between align-items-center gap-3 mb-3">
                  <div>
                    <h2 className="h5 fw-bold mb-1">Recent bookings</h2>
                    <p className="small text-secondary mb-0">Your latest appointments and service progress.</p>
                  </div>
                  <Link to="/customer/bookings" className="small fw-semibold">All bookings</Link>
                </div>
                {dashboard.recentBookings.length ? (
                  <div className="booking-card-list">
                    {dashboard.recentBookings.slice(0, 2).map((booking) => (
                      <BookingCard key={booking._id} booking={booking} />
                    ))}
                  </div>
                ) : (
                  <EmptyState title="No bookings yet" message="Your bookings will appear here after you request a service." />
                )}
              </section>
            </div>
            <div className="col-xl-5">
              <section className="dashboard-panel h-100">
                <div className="d-flex justify-content-between align-items-center gap-3 mb-3">
                  <h2 className="h5 fw-bold mb-0">Pending reviews</h2>
                  <Link to="/customer/reviews" className="small fw-semibold">My reviews</Link>
                </div>
                {dashboard.pendingReviewReminders.length ? (
                  <div className="review-reminder-list">
                    {dashboard.pendingReviewReminders.slice(0, 3).map((booking) => (
                      <ReviewReminder key={booking._id} booking={booking} />
                    ))}
                  </div>
                ) : (
                  <EmptyState title="You’re up to date" message="There are no completed services waiting for your review." />
                )}
              </section>
            </div>
          </div>
          <section className="dashboard-panel mt-4">
            <div className="d-flex justify-content-between align-items-center gap-3 mb-2">
              <h2 className="h5 fw-bold mb-0">Recent notifications</h2>
              <Link to="/customer/bookings" className="small fw-semibold">View activity</Link>
            </div>
            {dashboard.recentNotifications.length ? (
              <ul className="dashboard-notification-list">
                {dashboard.recentNotifications.map((notification) => (
                  <li key={notification._id}>
                    <span className={notification.isRead ? '' : 'notification-dot'} aria-hidden="true" />
                    <div>
                      <strong>{notification.title}</strong>
                      <p className="small text-secondary mb-1">{notification.message}</p>
                      <time className="small text-secondary" dateTime={notification.createdAt}>
                        {formatActivityDate(notification.createdAt)}
                      </time>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState title="No notifications" message="Updates about your bookings will show up here." />
            )}
          </section>
        </>
      )}
    </div>
  )
}
