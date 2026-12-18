import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import ErrorMessage from '../components/ErrorMessage'
import InputField from '../components/InputField'
import api, { getApiError } from '../services/api'

export default function ResetPasswordPage() {
  const [params] = useSearchParams()
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setMessage('')
    if (password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }
    setSubmitting(true)
    try {
      const { data } = await api.post('/auth/reset-password', {
        token: params.get('token'),
        password,
        confirmPassword,
      })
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
          <span className="eyebrow">SECURE YOUR ACCOUNT</span>
          <h1 className="h2 fw-bold mt-2">Set a new password</h1>
          <ErrorMessage message={error} />
          {message ? (
            <div className="alert alert-success" role="status">{message} <Link to="/login">Log in</Link></div>
          ) : (
            <form onSubmit={handleSubmit}>
              <InputField name="newPassword" label="New password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" />
              <InputField name="confirmNewPassword" label="Confirm new password" type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} autoComplete="new-password" />
              <button type="submit" className="btn btn-primary w-100" disabled={submitting}>
                {submitting ? 'Updating…' : 'Reset password'}
              </button>
            </form>
          )}
        </section>
      </div>
    </main>
  )
}
