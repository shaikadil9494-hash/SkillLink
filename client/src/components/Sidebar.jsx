import { useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import ErrorMessage from './ErrorMessage'
import useAuth from '../context/useAuth'
import { getApiError } from '../services/api'

const linksByRole = {
  CUSTOMER: [
    ['Dashboard', '/customer/dashboard'],
    ['Service Categories', '/customer/categories'],
    ['Find Workers', '/customer/find-workers'],
    ['My Bookings', '/customer/bookings'],
    ['Booking History', '/customer/booking-history'],
    ['My Reviews', '/customer/reviews'],
    ['My Profile', '/customer/profile'],
  ],
  WORKER: [
    ['Dashboard', '/worker/dashboard'],
    ['My Profile', '/worker/profile'],
    ['Manage Services', '/worker/manage-services'],
    ['Availability', '/worker/availability'],
    ['Service Requests', '/worker/service-requests'],
    ['Bookings', '/worker/bookings'],
    ['Booking History', '/worker/booking-history'],
    ['My Reviews', '/worker/reviews'],
    ['Ratings Summary', '/worker/ratings'],
  ],
  ADMIN: [
    ['Dashboard', '/admin/dashboard'],
    ['Manage Customers', '/admin/customers'],
    ['Manage Workers', '/admin/workers'],
    ['Worker Verification', '/admin/verification'],
    ['Manage Categories', '/admin/categories'],
    ['Bookings & Requests', '/admin/bookings'],
    ['Review Moderation', '/admin/reviews'],
    ['Notifications', '/admin/notifications'],
    ['Activity Log', '/admin/activity-logs'],
  ],
}

export default function Sidebar() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [error, setError] = useState('')

  async function handleLogout() {
    try {
      await logout()
      navigate('/login', { replace: true })
    } catch (requestError) {
      setError(getApiError(requestError))
    }
  }

  return (
    <aside className="dashboard-sidebar">
      <div className="sidebar-user">
        <div className="sidebar-avatar">{user.name.slice(0, 1).toUpperCase()}</div>
        <div className="text-truncate">
          <div className="fw-semibold text-truncate">{user.name}</div>
          <div className="sidebar-role">{user.role}</div>
        </div>
      </div>
      <ErrorMessage message={error} />
      <nav aria-label={`${user.role.toLowerCase()} dashboard navigation`}>
        <ul className="nav flex-column dashboard-nav">
          {linksByRole[user.role].map(([label, path]) => (
            <li className="nav-item" key={path}>
              <NavLink className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`} to={path}>
                {label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <button type="button" className="btn btn-outline-secondary w-100 mt-3" onClick={handleLogout}>
        Log out
      </button>
    </aside>
  )
}
