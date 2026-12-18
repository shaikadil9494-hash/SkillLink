import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import AdminPageHeader from '../components/AdminPageHeader'
import AdminStatisticsCard from '../components/AdminStatisticsCard'
import BookingStatusBadge from '../components/BookingStatusBadge'
import ErrorMessage from '../components/ErrorMessage'
import LoadingSpinner from '../components/LoadingSpinner'
import StatusBadge from '../components/StatusBadge'
import api, { getApiError } from '../services/api'

function formatDate(value) {
  if (!value) return 'Date unavailable'
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
}

function RecentPanel({ title, link, items, renderItem, emptyMessage }) {
  return (
    <section className="dashboard-panel h-100">
      <div className="d-flex justify-content-between align-items-center gap-2 mb-3">
        <h2 className="h5 fw-bold mb-0">{title}</h2>
        <Link className="small fw-semibold" to={link}>View all</Link>
      </div>
      {items.length ? (
        <ul className="admin-recent-list list-unstyled mb-0">
          {items.map((item, index) => <li key={item._id || item.id || `${title}-${index}`}>{renderItem(item)}</li>)}
        </ul>
      ) : <p className="text-secondary small mb-0">{emptyMessage}</p>}
    </section>
  )
}

export default function AdminDashboard() {
  const [dashboard, setDashboard] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    api.get('/admin/dashboard')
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

  if (loading) return <LoadingSpinner label="Loading admin dashboard…" />
  const stats = dashboard?.stats
  const sections = [
    {
      title: 'Users',
      cards: [
        ['Registered users', stats?.totalUsers],
        ['Customers', stats?.totalCustomers, '/admin/customers'],
        ['Workers', stats?.totalWorkers, '/admin/workers'],
        ['Active accounts', stats?.activeUsers],
        ['Inactive accounts', stats?.inactiveUsers],
      ],
    },
    {
      title: 'Worker verification',
      cards: [
        ['Pending applications', stats?.pendingVerifications, '/admin/verification'],
        ['Approved workers', stats?.approvedWorkers, '/admin/workers?verificationStatus=APPROVED'],
        ['Rejected workers', stats?.rejectedWorkers, '/admin/workers?verificationStatus=REJECTED'],
      ],
    },
    {
      title: 'Service categories',
      cards: [
        ['Total categories', stats?.totalCategories, '/admin/categories'],
        ['Active categories', stats?.activeCategories, '/admin/categories'],
        ['Inactive categories', stats?.inactiveCategories, '/admin/categories'],
      ],
    },
    {
      title: 'Requests and bookings',
      cards: [
        ['Service requests', stats?.totalServiceRequests, '/admin/bookings?record=requests'],
        ['Pending requests', stats?.pendingRequests, '/admin/bookings?record=requests&status=PENDING'],
        ['Accepted bookings', stats?.acceptedBookings, '/admin/bookings?record=bookings&status=ACCEPTED'],
        ['Rejected requests', stats?.rejectedRequests, '/admin/bookings?record=requests&status=REJECTED'],
        ['Cancelled bookings', stats?.cancelledBookings, '/admin/bookings?record=bookings&status=CANCELLED'],
        ['In-progress bookings', stats?.inProgressBookings, '/admin/bookings?record=bookings&status=IN_PROGRESS'],
        ['Completed bookings', stats?.completedBookings, '/admin/bookings?record=bookings&status=COMPLETED'],
      ],
    },
    {
      title: 'Reviews',
      cards: [
        ['Customer reviews', stats?.totalReviews, '/admin/reviews'],
        ['Platform rating', stats?.averagePlatformRating?.toFixed(1) || '0.0', '/admin/reviews'],
      ],
    },
  ]

  return (
    <div>
      <AdminPageHeader
        eyebrow="PLATFORM OVERVIEW"
        title="Admin dashboard"
        description="Live user, service, booking, and review statistics from MongoDB."
        action={<Link className="btn btn-outline-primary" to="/admin/activity-logs">Activity log</Link>}
      />
      <ErrorMessage message={error} />

      {stats && sections.map((section) => (
        <section className="mb-4" key={section.title}>
          <h2 className="h5 fw-bold mb-3">{section.title}</h2>
          <div className="row g-3">
            {section.cards.map(([label, value, href]) => (
              <div className="col-6 col-md-4 col-xl-3" key={label}>
                <AdminStatisticsCard label={label} value={value} href={href} />
              </div>
            ))}
          </div>
        </section>
      ))}

      <div className="row g-3 mb-4">
        <div className="col-xl-6">
          <RecentPanel
            title="Recent registrations"
            link="/admin/customers"
            items={dashboard?.recentRegistrations || []}
            emptyMessage="No registrations yet."
            renderItem={(item) => (
              <div className="admin-recent-row">
                <div>
                  <strong>{item.name}</strong>
                  <span className="d-block small text-secondary">{item.email}</span>
                  <span className="small text-secondary">{formatDate(item.createdAt)}</span>
                </div>
                <span className="badge text-bg-light">{item.role}</span>
              </div>
            )}
          />
        </div>
        <div className="col-xl-6">
          <RecentPanel
            title="Recent worker verification"
            link="/admin/verification"
            items={dashboard?.recentVerifications || []}
            emptyMessage="No worker profiles yet."
            renderItem={(item) => (
              <div className="admin-recent-row">
                <div>
                  <Link to={`/admin/verification?workerId=${item.userId?._id || ''}`} className="fw-semibold">
                    {item.userId?.name || 'Worker account unavailable'}
                  </Link>
                  <span className="d-block small text-secondary">{formatDate(item.updatedAt)}</span>
                </div>
                <StatusBadge status={item.verificationStatus} />
              </div>
            )}
          />
        </div>
        <div className="col-xl-6">
          <RecentPanel
            title="Recent bookings"
            link="/admin/bookings?record=bookings"
            items={dashboard?.recentBookings || []}
            emptyMessage="No bookings yet."
            renderItem={(item) => (
              <div className="admin-recent-row">
                <div>
                  <Link to={`/admin/bookings?record=bookings&bookingId=${item._id}`} className="fw-semibold">
                    {item.serviceTitle}
                  </Link>
                  <span className="d-block small text-secondary">
                    {item.customerId?.name || 'Customer'} with {item.workerId?.name || 'Worker'} · {item.categoryId?.categoryName || 'Service'}
                  </span>
                  <span className="small text-secondary">{formatDate(item.createdAt)}</span>
                </div>
                <BookingStatusBadge status={item.status} />
              </div>
            )}
          />
        </div>
        <div className="col-xl-6">
          <RecentPanel
            title="Recent reviews"
            link="/admin/reviews"
            items={dashboard?.recentReviews || []}
            emptyMessage="No reviews yet."
            renderItem={(item) => (
              <div className="admin-recent-row">
                <div>
                  <strong>{item.customerId?.name || 'Customer'} reviewed {item.workerId?.name || 'Worker'}</strong>
                  <span className="d-block small text-secondary">{item.bookingId?.serviceTitle || 'Completed service'} · {formatDate(item.createdAt)}</span>
                </div>
                <span className="badge text-bg-light">{item.overallRating}/5{item.isVisible ? '' : ' · Hidden'}</span>
              </div>
            )}
          />
        </div>
        <div className="col-12">
          <RecentPanel
            title="Recent platform activity"
            link="/admin/activity-logs"
            items={dashboard?.recentActivity || []}
            emptyMessage="Administrative activity will appear here."
            renderItem={(item) => (
              <div className="admin-recent-row">
                <div>
                  <strong>{item.description}</strong>
                  <span className="d-block small text-secondary">{item.adminId?.name || 'Administrator'} · {formatDate(item.createdAt)}</span>
                </div>
                <span className="badge text-bg-light">{item.action}</span>
              </div>
            )}
          />
        </div>
      </div>
    </div>
  )
}
