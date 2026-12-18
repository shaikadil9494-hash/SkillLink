import { Link, useSearchParams } from 'react-router-dom'

export default function RegistrationSuccessPage() {
  const [params] = useSearchParams()
  const worker = params.get('role') === 'worker'
  return (
    <main className="auth-page">
      <div className="container py-5">
        <section className="auth-card login-card mx-auto text-center">
          <div className="success-mark" aria-hidden="true">✓</div>
          <h1 className="h2 fw-bold mt-3">{worker ? 'Registration submitted' : 'Welcome to SkillLink'}</h1>
          <p className="text-secondary">
            {worker
              ? 'Your worker registration has been submitted successfully. Please wait for admin verification.'
              : 'Your customer registration was successful. You can now log in to your account.'}
          </p>
          <Link to="/login" className="btn btn-primary btn-lg mt-2">Continue to login</Link>
        </section>
      </div>
    </main>
  )
}
