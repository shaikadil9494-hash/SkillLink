import { useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import ErrorMessage from '../components/ErrorMessage'
import InputField from '../components/InputField'
import useAuth from '../context/useAuth'
import { getApiError } from '../services/api'

const dashboardFor = {
  CUSTOMER: '/customer/dashboard',
  WORKER: '/worker/dashboard',
  ADMIN: '/admin/dashboard',
}

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const { login } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const registeredRole = searchParams.get('registered')

  async function handleSubmit(event) {
    event.preventDefault()
    setErrorMessage('')
    if (!email.trim() || !password) {
      setErrorMessage('Enter your email address and password.')
      return
    }
    setSubmitting(true)
    try {
      const response = await login({ email, password })
      const destination = location.state?.from || dashboardFor[response.user.role]
      navigate(destination, { replace: true })
    } catch (error) {
      setErrorMessage(getApiError(error))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="auth-page">
      <div className="container py-5">
        <section className="auth-card login-card mx-auto">
          <span className="eyebrow">WELCOME BACK</span>
          <h1 className="h2 fw-bold mt-2">Log in to SkillLink</h1>
          <p className="text-secondary mb-4">Use the same login for customer, worker, and admin accounts.</p>
          {registeredRole && (
            <div className="alert alert-success" role="status">
              {registeredRole === 'worker'
                ? 'Your worker registration has been submitted successfully. Please wait for admin verification.'
                : 'Customer registration successful. You can now log in to your account.'}
            </div>
          )}
          <ErrorMessage message={errorMessage} onDismiss={() => setErrorMessage('')} />
          <form onSubmit={handleSubmit} noValidate>
            <InputField
              name="loginEmail"
              label="Email address"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
            />
            <InputField
              name="loginPassword"
              label="Password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
            />
            <div className="text-end mb-3"><Link to="/forgot-password">Forgot password?</Link></div>
            <button className="btn btn-primary btn-lg w-100" type="submit" disabled={submitting}>
              {submitting ? <><span className="spinner-border spinner-border-sm me-2" />Signing in…</> : 'Log in'}
            </button>
          </form>
          <p className="text-center text-secondary mt-4 mb-0">
            New to SkillLink? <Link to="/register" className="fw-semibold">Create a customer account</Link>
          </p>
          <p className="text-center mb-0 mt-2"><Link to="/register/worker">Register as a worker</Link></p>
        </section>
      </div>
    </main>
  )
}
