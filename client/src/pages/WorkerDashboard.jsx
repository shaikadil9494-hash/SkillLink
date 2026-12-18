import { Link } from 'react-router-dom'
import { useEffect, useState } from 'react'
import EmptyState from '../components/EmptyState'
import ErrorMessage from '../components/ErrorMessage'
import LoadingSpinner from '../components/LoadingSpinner'
import RatingDistribution from '../components/RatingDistribution'
import ReviewCard from '../components/ReviewCard'
import StarRating from '../components/StarRating'
import StatusBadge from '../components/StatusBadge'
import useAuth from '../context/useAuth'
import api, { getApiError } from '../services/api'

const cards = [
  ['Total completed jobs', 'totalCompletedJobs'],
  ['Pending requests', 'pendingRequests'],
  ['Accepted bookings', 'acceptedBookings'],
  ['Average rating', 'averageRating'],
  ['Customer reviews', 'totalReviews'],
  ['Cancelled bookings', 'cancelledBookings'],
]

function verificationMessage(status, reason) {
  if (status === 'APPROVED') return 'Your profile is verified and your worker dashboard is active.'
  if (status === 'REJECTED') {
    return reason
      ? `Your profile was not approved: ${reason}`
      : 'Your profile was not approved. Contact SkillLink support for next steps.'
  }
  return 'Your profile is awaiting admin verification. Restricted worker tools stay locked until approval.'
}

export default function WorkerDashboard() {
  const { user } = useAuth()
  const [dashboard, setDashboard] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    api.get('/worker/dashboard')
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

  if (loading) return <LoadingSpinner label="Loading your worker dashboard…" />
  const workerProfile = dashboard?.profile.workerProfile

  return (
    <div>
      <header className="dashboard-welcome mb-4">
        <span className="eyebrow">WORKER DASHBOARD</span>
        <h1 className="h2 fw-bold mt-2">Welcome, {user.name}</h1>
        <div className="d-flex flex-wrap align-items-center gap-2">
          <span className="text-secondary">Verification:</span>
          <StatusBadge status={workerProfile?.verificationStatus} />
        </div>
        {workerProfile && (
          <p className="text-secondary mt-2 mb-0">
            {verificationMessage(workerProfile.verificationStatus, workerProfile.verificationReason)}
          </p>
        )}
      </header>
      <ErrorMessage message={error} />
      {dashboard && (
        <>
          <div className="row g-3 mb-4">
            {cards.map(([label, key]) => (
              <div className="col-6 col-xl-4 col-xxl-2" key={key}>
                <article className="stat-card h-100">
                  <p className="stat-label">{label}</p>
                  <p className="stat-value">
                    {key === 'averageRating'
                      ? dashboard.stats[key].toFixed(1)
                      : dashboard.stats[key]}
                  </p>
                </article>
              </div>
            ))}
          </div>
          <div className="row g-4">
            <div className="col-xl-7">
              <section className="dashboard-panel h-100">
                <div className="d-flex justify-content-between align-items-center gap-3 mb-3">
                  <div>
                    <h2 className="h5 fw-bold mb-1">Rating summary</h2>
                    <p className="small text-secondary mb-0">Calculated from customer reviews.</p>
                  </div>
                  <Link to="/worker/ratings" className="small fw-semibold">View ratings</Link>
                </div>
                {dashboard.ratingSummary.totalReviews ? (
                  <>
                    <div className="d-flex align-items-center gap-3 mb-3">
                      <span className="worker-dashboard-rating">{dashboard.ratingSummary.averageOverallRating.toFixed(1)}</span>
                      <div>
                        <StarRating value={dashboard.ratingSummary.averageOverallRating} />
                        <p className="small text-secondary mb-0">{dashboard.ratingSummary.totalReviews} reviews</p>
                      </div>
                    </div>
                    <RatingDistribution
                      distribution={dashboard.ratingSummary.ratingDistribution}
                      totalReviews={dashboard.ratingSummary.totalReviews}
                    />
                  </>
                ) : (
                  <EmptyState title="No reviews yet" message="Customer ratings will appear after a completed service is reviewed." />
                )}
              </section>
            </div>
            <div className="col-xl-5">
              <section className="dashboard-panel h-100">
                <div className="d-flex justify-content-between align-items-start gap-3">
                  <div>
                    <h2 className="h5 fw-bold mb-1">Professional profile</h2>
                    <p className="small text-secondary">Profile and verification summary</p>
                  </div>
                  <Link to="/worker/profile" className="btn btn-sm btn-outline-primary">Edit profile</Link>
                </div>
                <dl className="profile-summary mb-0">
                  <div><dt>Categories</dt><dd>{workerProfile.serviceCategories.join(', ') || 'Add a category'}</dd></div>
                  <div><dt>Skills</dt><dd>{workerProfile.skills.join(', ') || 'Add your skills'}</dd></div>
                  <div><dt>Experience</dt><dd>{workerProfile.experience} years</dd></div>
                  <div><dt>Availability</dt><dd>{workerProfile.availability.status}</dd></div>
                </dl>
                <p className="small text-secondary mt-3 mb-0">
                  Profile completion: <strong>{dashboard.profileCompletion}%</strong>
                </p>
              </section>
            </div>
          </div>
          <div className="row g-4 mt-1">
            <div className="col-xl-7">
              <section className="dashboard-panel h-100">
                <div className="d-flex justify-content-between align-items-center gap-3 mb-3">
                  <h2 className="h5 fw-bold mb-0">Latest customer feedback</h2>
                  <Link to="/worker/reviews" className="small fw-semibold">All reviews</Link>
                </div>
                {dashboard.latestReviews.length ? (
                  <div className="review-card-list">
                    {dashboard.latestReviews.slice(0, 3).map((review) => (
                      <ReviewCard key={review._id} review={review} role="WORKER" showBooking={false} />
                    ))}
                  </div>
                ) : (
                  <EmptyState title="No customer reviews yet" message="Feedback appears here after a customer reviews a completed job." />
                )}
              </section>
            </div>
            <div className="col-xl-5">
              <section className="dashboard-panel h-100">
                <h2 className="h5 fw-bold mb-3">Booking status summary</h2>
                <div className="booking-status-summary">
                  {['PENDING', 'ACCEPTED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'REJECTED'].map((status) => (
                    <div key={status}>
                      <StatusBadge status={status} />
                      <strong>{dashboard.bookingStatusSummary[status] || 0}</strong>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          </div>
          <div className="row g-4 mt-1">
            <div className="col-xl-6">
              <section className="dashboard-panel h-100">
                <div className="d-flex justify-content-between align-items-center gap-3 mb-3">
                  <h2 className="h5 fw-bold mb-0">Upcoming bookings</h2>
                  <Link to="/worker/bookings" className="small fw-semibold">All bookings</Link>
                </div>
                {dashboard.upcomingBookings.length ? (
                  <div className="booking-card-list">
                    {dashboard.upcomingBookings.map((booking) => (
                      <article className="upcoming-booking" key={booking._id}>
                        <div>
                          <strong>{booking.serviceTitle}</strong>
                          <p className="small text-secondary mb-0">
                            {booking.customerId?.name || 'Customer'} · {booking.categoryId?.categoryName || 'Service'}
                          </p>
                          <time className="small text-secondary" dateTime={booking.confirmedSchedule?.date}>
                            {booking.confirmedSchedule?.date} · {booking.confirmedSchedule?.startTime}
                          </time>
                        </div>
                        <Link className="btn btn-sm btn-outline-primary" to={`/worker/bookings/${booking._id}`}>Details</Link>
                      </article>
                    ))}
                  </div>
                ) : (
                  <EmptyState title="No upcoming bookings" message="Accepted future appointments will appear here." />
                )}
              </section>
            </div>
            <div className="col-xl-6">
              <section className="dashboard-panel h-100">
                <h2 className="h5 fw-bold mb-3">Recent completed jobs</h2>
                {dashboard.recentCompletedJobs.length ? (
                  <div className="activity-list">
                    {dashboard.recentCompletedJobs.map((job) => (
                      <article className="activity-row" key={job._id}>
                        <div>
                          <span className="activity-kind">{job.categoryId?.categoryName || 'COMPLETED'}</span>
                          <h3 className="h6 fw-semibold mb-1">{job.serviceTitle}</h3>
                          <span className="small text-secondary">{job.confirmedSchedule?.date || ''}</span>
                        </div>
                        <Link to={`/worker/bookings/${job._id}`} className="small fw-semibold">View</Link>
                      </article>
                    ))}
                  </div>
                ) : (
                  <EmptyState title="No completed jobs yet" message="Finished services will be listed here." />
                )}
              </section>
            </div>
          </div>
          <div className="row g-4 mt-1">
            <div className="col-xl-7">
              <section className="dashboard-panel h-100">
                <h2 className="h5 fw-bold mb-3">Recent booking activity</h2>
                {dashboard.recentActivity.length ? (
                  <div className="activity-list">
                    {dashboard.recentActivity.map((activity) => (
                      <article className="activity-row" key={`${activity.kind}-${activity.id}`}>
                        <div>
                          <span className="activity-kind">{activity.kind === 'booking' ? 'BOOKING' : 'REQUEST'}</span>
                          <h3 className="h6 fw-semibold mb-1">{activity.title}</h3>
                        </div>
                        <StatusBadge status={activity.status} />
                      </article>
                    ))}
                  </div>
                ) : <EmptyState title="No service activity yet" message="Requests and bookings will appear here." />}
              </section>
            </div>
            <div className="col-xl-5">
              <section className="dashboard-panel h-100">
                <h2 className="h5 fw-bold mb-3">Recent notifications</h2>
                {dashboard.recentNotifications.length ? (
                  <ul className="dashboard-notification-list">
                    {dashboard.recentNotifications.map((notification) => (
                      <li key={notification._id}>
                        <span className={notification.isRead ? '' : 'notification-dot'} aria-hidden="true" />
                        <div>
                          <strong>{notification.title}</strong>
                          <p className="small text-secondary mb-0">{notification.message}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : <EmptyState title="No notifications" message="Booking and review updates will appear here." />}
              </section>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
