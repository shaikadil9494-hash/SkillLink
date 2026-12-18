import { FaStar } from 'react-icons/fa'

export default function StarRating({
  value = 0,
  onChange,
  label = 'Rating',
  interactive = false,
  disabled = false,
  size = '1rem',
}) {
  const rating = Number(value) || 0

  if (!interactive) {
    return (
      <span className="star-rating" role="img" aria-label={`${rating.toFixed(1)} out of 5 stars`}>
        {[1, 2, 3, 4, 5].map((star) => (
          <FaStar
            key={star}
            aria-hidden="true"
            className={star <= Math.round(rating) ? 'star-filled' : 'star-empty'}
            style={{ fontSize: size }}
          />
        ))}
        <span className="star-rating-value">{rating.toFixed(1)}</span>
      </span>
    )
  }

  return (
    <div className="star-rating star-rating-input" role="group" aria-label={label}>
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          type="button"
          key={star}
          aria-label={`${star} ${star === 1 ? 'star' : 'stars'}`}
          aria-pressed={star === rating}
          disabled={disabled}
          onClick={() => onChange(star)}
          className="star-rating-button"
        >
          <FaStar
            aria-hidden="true"
            className={star <= rating ? 'star-filled' : 'star-empty'}
            style={{ fontSize: size }}
          />
        </button>
      ))}
      <span className="visually-hidden">{rating ? `${rating} out of 5 selected` : 'Not rated'}</span>
    </div>
  )
}
