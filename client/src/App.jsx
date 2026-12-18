import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import DashboardLayout from './layouts/DashboardLayout'
import ProtectedRoute from './components/ProtectedRoute'
import LoadingSpinner from './components/LoadingSpinner'
import { AuthProvider } from './context/AuthContext'
import SiteLayout from './layouts/SiteLayout'
import BookingDetails from './pages/BookingDetails'
import BookingTracking from './pages/BookingTracking'
import BookingHistory from './pages/BookingHistory'
import CustomerDashboard from './pages/CustomerDashboard'
import CustomerProfile from './pages/CustomerProfile'
import MyBookings from './pages/MyBookings'
import MyReviews from './pages/MyReviews'
import ForgotPasswordPage from './pages/ForgotPasswordPage'
import HomePage from './pages/HomePage'
import LoginPage from './pages/LoginPage'
import ManageAvailability from './pages/ManageAvailability'
import ManageServices from './pages/ManageServices'
import RegistrationPage from './pages/RegistrationPage'
import RegistrationSuccessPage from './pages/RegistrationSuccessPage'
import ResetPasswordPage from './pages/ResetPasswordPage'
import ReviewDetails from './pages/ReviewDetails'
import ServiceRequestForm from './pages/ServiceRequestForm'
import ServiceCategories from './pages/ServiceCategories'
import VerificationStatusPage from './pages/VerificationStatusPage'
import WorkerDashboard from './pages/WorkerDashboard'
import WorkerDetails from './pages/WorkerDetails'
import WorkerBookingHistory from './pages/WorkerBookingHistory'
import WorkerBookings from './pages/WorkerBookings'
import WorkerBookingTracking from './pages/WorkerBookingTracking'
import WorkerProfile from './pages/WorkerProfile'
import WorkerRatingSummary from './pages/WorkerRatingSummary'
import WorkerRequestDetails from './pages/WorkerRequestDetails'
import WorkerRequests from './pages/WorkerRequests'
import WorkerReviews from './pages/WorkerReviews'
import WorkerSearch from './pages/WorkerSearch'
import WriteReview from './pages/WriteReview'

const AdminDashboard = lazy(() => import('./pages/AdminDashboard'))
const AdminCategories = lazy(() => import('./pages/AdminCategories'))
const ManageCustomers = lazy(() => import('./pages/ManageCustomers'))
const ManageWorkers = lazy(() => import('./pages/ManageWorkers'))
const WorkerVerification = lazy(() => import('./pages/WorkerVerification'))
const ManageBookings = lazy(() => import('./pages/ManageBookings'))
const ManageReviews = lazy(() => import('./pages/ManageReviews'))
const AdminNotifications = lazy(() => import('./pages/AdminNotifications'))
const AdminActivityLogs = lazy(() => import('./pages/AdminActivityLogs'))

function AdminPageBoundary() {
  return (
    <Suspense fallback={<LoadingSpinner label="Loading admin tools…" />}>
      <Outlet />
    </Suspense>
  )
}

function WorkerSearchRoute() {
  const location = useLocation()
  return <WorkerSearch key={location.search} />
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route element={<SiteLayout />}>
            <Route index element={<HomePage />} />
            <Route path="register" element={<RegistrationPage />} />
            <Route path="register/customer" element={<RegistrationPage />} />
            <Route path="register/worker" element={<RegistrationPage worker />} />
            <Route path="registration-success" element={<RegistrationSuccessPage />} />
            <Route path="login" element={<LoginPage />} />
            <Route path="forgot-password" element={<ForgotPasswordPage />} />
            <Route path="reset-password" element={<ResetPasswordPage />} />
            <Route element={<ProtectedRoute roles={['CUSTOMER']} />}>
              <Route element={<DashboardLayout />}>
                <Route path="customer/dashboard" element={<CustomerDashboard />} />
                <Route path="customer/profile" element={<CustomerProfile />} />
                <Route path="customer/categories" element={<ServiceCategories />} />
                <Route path="customer/find-workers" element={<WorkerSearchRoute />} />
                <Route path="customer/workers/:workerId" element={<WorkerDetails />} />
                <Route path="customer/workers/:workerId/request" element={<ServiceRequestForm />} />
                <Route path="customer/bookings" element={<MyBookings />} />
                <Route path="customer/bookings/:bookingId" element={<BookingDetails />} />
                <Route path="customer/bookings/:bookingId/tracking" element={<BookingTracking />} />
                <Route path="customer/bookings/:bookingId/review" element={<WriteReview />} />
                <Route path="customer/booking-history" element={<BookingHistory />} />
                <Route path="customer/reviews" element={<MyReviews />} />
                <Route path="customer/reviews/:reviewId" element={<ReviewDetails />} />
              </Route>
            </Route>
            <Route element={<ProtectedRoute roles={['WORKER']} allowUnapprovedWorker />}>
              <Route path="worker/verification-status" element={<VerificationStatusPage />} />
              <Route element={<DashboardLayout />}>
                <Route path="worker/dashboard" element={<WorkerDashboard />} />
                <Route path="worker/profile" element={<WorkerProfile />} />
              </Route>
            </Route>
            <Route element={<ProtectedRoute roles={['WORKER']} />}>
              <Route element={<DashboardLayout />}>
                <Route path="worker/manage-services" element={<ManageServices />} />
                <Route path="worker/availability" element={<ManageAvailability />} />
                <Route path="worker/service-requests" element={<WorkerRequests />} />
                <Route path="worker/service-requests/:requestId" element={<WorkerRequestDetails />} />
                <Route path="worker/bookings" element={<WorkerBookings />} />
                <Route path="worker/bookings/:bookingId" element={<BookingDetails />} />
                <Route path="worker/bookings/:bookingId/tracking" element={<WorkerBookingTracking />} />
                <Route path="worker/booking-history" element={<WorkerBookingHistory />} />
                <Route path="worker/reviews" element={<WorkerReviews />} />
                <Route path="worker/ratings" element={<WorkerRatingSummary />} />
              </Route>
            </Route>
            <Route element={<ProtectedRoute roles={['ADMIN']} />}>
              <Route element={<DashboardLayout />}>
                <Route element={<AdminPageBoundary />}>
                  <Route path="admin/dashboard" element={<AdminDashboard />} />
                  <Route path="admin/customers" element={<ManageCustomers />} />
                  <Route path="admin/workers" element={<ManageWorkers />} />
                  <Route path="admin/verification" element={<WorkerVerification />} />
                  <Route path="admin/categories" element={<AdminCategories />} />
                  <Route path="admin/bookings" element={<ManageBookings />} />
                  <Route path="admin/reviews" element={<ManageReviews />} />
                  <Route path="admin/notifications" element={<AdminNotifications />} />
                  <Route path="admin/activity-logs" element={<AdminActivityLogs />} />
                </Route>
              </Route>
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App
