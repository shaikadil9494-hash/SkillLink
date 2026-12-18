import { Link } from 'react-router-dom'
import { useEffect, useState } from 'react'
import ErrorMessage from '../components/ErrorMessage'
import LoadingSpinner from '../components/LoadingSpinner'
import useAuth from '../context/useAuth'
import api, { getApiError } from '../services/api'

export default function VerificationStatusPage() {
  const { user, verificationStatus, loading } = useAuth()
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  useEffect(() => {
    api.get('/workers/verification-status')
      .then(({ data }) => setReason(data.verificationReason || ''))
      .catch((requestError) => setError(getApiError(requestError)))
  }, [])
  if (loading) return <LoadingSpinner />
  const rejected = verificationStatus === 'REJECTED'
  return (
    <main className="container py-5">
      <section className="status-card mx-auto text-center">
        <span className={`status-pill ${rejected ? 'status-rejected' : 'status-pending'}`}>
          {verificationStatus || 'PENDING'}
        </span>
        <h1 className="h2 fw-bold mt-3">{rejected ? 'Verification needs attention' : 'Your profile is under review'}</h1>
        <p className="text-secondary">
          {rejected
            ? 'Your worker profile was not approved. Please contact SkillLink support for next steps.'
            : 'Thanks for joining SkillLink. Worker service management will be available after an administrator approves your profile.'}
        </p>
        {reason && <ErrorMessage message={`Admin note: ${reason}`} />}
        {error && <ErrorMessage message={error} />}
        <p className="small text-secondary">Signed in as {user?.email}</p>
        <Link className="btn btn-outline-primary" to="/">Return home</Link>
      </section>
    </main>
  )
}
