import { Navigate, Outlet, useLocation } from 'react-router-dom'
import useAuth from '../context/useAuth'
import LoadingSpinner from './LoadingSpinner'

export default function ProtectedRoute({ roles, allowUnapprovedWorker = false }) {
  const { user, verificationStatus, loading } = useAuth()
  const location = useLocation()

  if (loading) return <LoadingSpinner />
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (roles && !roles.includes(user.role)) {
    return <Navigate to={`/${user.role.toLowerCase()}/dashboard`} replace />
  }
  if (
    user.role === 'WORKER' &&
    !allowUnapprovedWorker &&
    verificationStatus !== 'APPROVED'
  ) {
    return <Navigate to="/worker/verification-status" replace />
  }
  return <Outlet />
}
