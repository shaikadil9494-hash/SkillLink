import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import useAuth from '../context/useAuth'

export default function Navbar() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [expanded, setExpanded] = useState(false)

  async function handleLogout() {
    await logout()
    navigate('/login', { replace: true })
  }

  const dashboardPath = user
    ? `/${user.role.toLowerCase()}/dashboard`
    : '/login'

  return (
    <nav className="navbar navbar-expand-lg navbar-dark site-navbar">
      <div className="container">
        <Link className="navbar-brand fw-bold fs-4" to="/">SkillLink</Link>
        <button
          className="navbar-toggler"
          type="button"
          aria-controls="mainNavbar"
          aria-expanded={expanded}
          aria-label="Toggle navigation"
          onClick={() => setExpanded((current) => !current)}
        >
          <span className="navbar-toggler-icon" />
        </button>
        <div className={`collapse navbar-collapse${expanded ? ' show' : ''}`} id="mainNavbar">
          <div className="navbar-nav ms-auto align-items-lg-center gap-lg-2">
            <Link className="nav-link" to="/">Home</Link>
            {user ? (
              <>
                <Link className="nav-link" to={dashboardPath}>Dashboard</Link>
                <button className="btn btn-sm btn-outline-light ms-lg-2" onClick={handleLogout}>
                  Sign out
                </button>
              </>
            ) : (
              <>
                <Link className="nav-link" to="/login">Log in</Link>
                <Link className="btn btn-sm btn-light text-primary fw-semibold ms-lg-2" to="/register">
                  Join SkillLink
                </Link>
              </>
            )}
          </div>
        </div>
      </div>
    </nav>
  )
}
