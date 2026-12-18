export default function RatingDistribution({ distribution = {}, totalReviews = 0 }) {
  return (
    <div className="rating-distribution" aria-label="Rating distribution">
      {[5, 4, 3, 2, 1].map((rating) => {
        const count = Number(distribution[rating] || 0)
        const percent = totalReviews ? Math.round((count / totalReviews) * 100) : 0
        return (
          <div className="rating-distribution-row" key={rating}>
            <span>{rating} stars</span>
            <div className="progress" role="progressbar" aria-label={`${rating} star reviews`}>
              <div className="progress-bar" style={{ width: `${percent}%` }} />
            </div>
            <span className="rating-distribution-count">{count}</span>
          </div>
        )
      })}
    </div>
  )
}
