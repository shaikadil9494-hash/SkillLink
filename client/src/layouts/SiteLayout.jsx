import { Outlet } from 'react-router-dom'
import Footer from '../components/Footer'
import Navbar from '../components/Navbar'

export default function SiteLayout() {
  return (
    <div className="app-shell">
      <Navbar />
      <div className="flex-grow-1"><Outlet /></div>
      <Footer />
    </div>
  )
}
