import { Link } from 'react-router-dom'

const highlights = [
  ['Trusted professionals', 'Worker profiles are reviewed before they are listed.'],
  ['Made for your neighborhood', 'Find services and skilled people close to home.'],
  ['One simple connection', 'Create an account to begin your service journey.'],
]

export default function HomePage() {
  return (
    <main>
      <section className="hero-section">
        <div className="container py-5 py-lg-6">
          <div className="row align-items-center g-5">
            <div className="col-lg-7">
              <span className="eyebrow">LOCAL SKILLS. REAL CONNECTIONS.</span>
              <h1 className="display-4 fw-bold mt-3">Find Trusted Skilled Professionals Near You</h1>
              <p className="lead text-secondary mt-3">
                SkillLink helps customers connect with local workers for the services they need.
              </p>
              <div className="d-flex flex-wrap gap-3 mt-4">
                <Link to="/register" className="btn btn-primary btn-lg">Find a professional</Link>
                <Link to="/register/worker" className="btn btn-outline-primary btn-lg">Join as a worker</Link>
              </div>
            </div>
            <div className="col-lg-5">
              <div className="hero-card">
                <div className="hero-card-icon">SL</div>
                <p className="text-uppercase small fw-semibold text-primary mb-2">Your next project starts here</p>
                <h2 className="h3 fw-bold">Skilled help, connected locally.</h2>
                <p className="text-secondary mb-0">Create your free account to get started with SkillLink.</p>
              </div>
            </div>
          </div>
        </div>
      </section>
      <section className="container py-5">
        <div className="text-center mb-4">
          <span className="eyebrow">WHY SKILLLINK</span>
          <h2 className="fw-bold mt-2">A better way to find the right help</h2>
        </div>
        <div className="row g-4">
          {highlights.map(([title, detail], index) => (
            <div className="col-md-4" key={title}>
              <article className="feature-card h-100">
                <span className="feature-number">0{index + 1}</span>
                <h3 className="h5 fw-bold mt-3">{title}</h3>
                <p className="text-secondary mb-0">{detail}</p>
              </article>
            </div>
          ))}
        </div>
      </section>
    </main>
  )
}
