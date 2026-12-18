import { useState } from 'react'
import { Link } from 'react-router-dom'
import ErrorMessage from '../components/ErrorMessage'
import InputField from '../components/InputField'
import api, { getApiError } from '../services/api'

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setMessage('')
    setSubmitting(true)
    try {
      const { data } = await api.post('/auth/forgot-password', { email })
      setMessage(data.message)
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="auth-page">
      <div className="container py-5">
        <section className="auth-card login-card mx-auto">
          <span className="eyebrow">ACCOUNT RECOVERY</span>
          <h1 className="h2 fw-bold mt-2">Forgot your password?</h1>
          <p className="text-secondary">Enter your account email. If it exists, reset instructions will be generated.</p>
          <ErrorMessage message={error} />
          {message && <div className="alert alert-success" role="status">{message}</div>}
          <form onSubmit={handleSubmit}>
            <InputField name="recoveryEmail" label="Email address" type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" />
            <button type="submit" className="btn btn-primary w-100" disabled={submitting}>
              {submitting ? 'Submitting…' : 'Request password reset'}
            </button>
          </form>
          <p className="text-center mt-4 mb-0"><Link to="/login">Back to login</Link></p>
        </section>
      </div>
    </main>
  )
}
