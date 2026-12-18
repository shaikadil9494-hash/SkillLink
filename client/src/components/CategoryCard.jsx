import { Link } from 'react-router-dom'

export default function CategoryCard({ category }) {
  return (
    <Link
      className="category-card"
      to={`/customer/find-workers?category=${encodeURIComponent(category._id)}`}
      aria-label={`Browse ${category.categoryName} workers`}
    >
      {category.categoryImage ? (
        <img className="category-card-image" src={category.categoryImage} alt="" loading="lazy" />
      ) : (
        <span className="category-card-mark" aria-hidden="true">
          {category.categoryName.slice(0, 1).toUpperCase()}
        </span>
      )}
      <div className="category-card-content">
        <h2 className="h6 fw-bold mb-1">{category.categoryName}</h2>
        <p className="small text-secondary mb-2">{category.description || 'Find a trusted local professional.'}</p>
        <span className="small fw-semibold">{category.workerCount} available worker{category.workerCount === 1 ? '' : 's'}</span>
      </div>
    </Link>
  )
}
