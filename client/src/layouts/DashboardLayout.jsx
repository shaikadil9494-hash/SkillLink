import { Outlet } from 'react-router-dom'
import NotificationBell from '../components/NotificationBell'
import Sidebar from '../components/Sidebar'

export default function DashboardLayout() {
  return (
    <div className="container-fluid dashboard-shell py-4">
      <div className="row g-4">
        <div className="col-12 col-lg-3 col-xl-2">
          <Sidebar />
        </div>
        <div className="col-12 col-lg-9 col-xl-10 dashboard-content">
          <div className="dashboard-toolbar">
            <NotificationBell />
          </div>
          <Outlet />
        </div>
      </div>
    </div>
  )
}
