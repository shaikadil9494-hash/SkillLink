import { Link } from 'react-router-dom'
import AvailabilityBadge from './AvailabilityBadge'
import StarRating from './StarRating'
import { getApiAssetUrl } from '../services/api'

export default function WorkerCard({ worker }) {
  return (
    <article className="worker-card">
      <div className="worker-card-header">
        {worker.profileImageUrl ? (
          <img className="worker-avatar" src={getApiAssetUrl(worker.profileImageUrl)} alt={`${worker.name}'s profile`} loading="lazy" />
        ) : (
          <span className="worker-avatar worker-avatar-fallback" aria-hidden="true">
            {worker.name.slice(0, 1).toUpperCase()}
          </span>
        )}
        <AvailabilityBadge status={worker.availability?.status} />
      </div>
      <h2 className="h5 fw-bold mb-1">{worker.name}</h2>
      <p className="small text-secondary mb-2">
        {[worker.serviceLocation.city, worker.serviceLocation.area].filter(Boolean).join(' · ')}
      </p>
      <div className="d-flex flex-wrap gap-2 mb-3">
        {worker.serviceCategories.map((category) => (
          <span className="worker-category-chip" key={category.id}>{category.name}</span>
        ))}
      </div>
      <p className="worker-card-description">{worker.description}</p>
      <p className="small text-secondary mb-3">
        {worker.experience} year{worker.experience === 1 ? '' : 's'} experience
        {worker.skills?.length ? ` · ${worker.skills.slice(0, 3).join(', ')}` : ''}
      </p>
      <div className="worker-card-rating mb-3">
        {worker.ratingSummary?.totalReviews ? (
          <>
            <StarRating value={worker.ratingSummary.averageOverallRating} />
            <span className="small text-secondary">
              {worker.ratingSummary.totalReviews} review{worker.ratingSummary.totalReviews === 1 ? '' : 's'}
            </span>
          </>
        ) : <span className="small text-secondary">No reviews yet</span>}
      </div>
      <Link to={`/customer/workers/${worker.id}`} className="btn btn-outline-primary w-100">
        View profile
      </Link>
    </article>
  )
}
