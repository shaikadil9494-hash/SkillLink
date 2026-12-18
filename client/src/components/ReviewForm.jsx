import { useState } from 'react'
import ErrorMessage from './ErrorMessage'
import StarRating from './StarRating'

const ratingFields = [
  ['overallRating', 'Overall rating'],
  ['serviceQuality', 'Service quality'],
  ['professionalism', 'Professionalism'],
  ['communication', 'Communication'],
  ['punctuality', 'Punctuality'],
]

export default function ReviewForm({ initialReview, loading, onSubmit }) {
  const [ratings, setRatings] = useState(() => Object.fromEntries(
    ratingFields.map(([key]) => [key, initialReview?.[key] || 0]),
  ))
  const [reviewText, setReviewText] = useState(initialReview?.reviewText || '')
  const [error, setError] = useState('')

  async function submit(event) {
    event.preventDefault()
    const missing = ratingFields.find(([key]) => !ratings[key])
    if (missing) {
      setError(`Please select a ${missing[1].toLowerCase()} from 1 to 5 stars.`)
      return
    }
    if (reviewText.trim().length < 10 || reviewText.trim().length > 2000) {
      setError('Your review must be between 10 and 2,000 characters.')
      return
    }
    setError('')
    await onSubmit({ ...ratings, reviewText: reviewText.trim() })
  }

  return (
    <form className="review-form" onSubmit={submit}>
      <ErrorMessage message={error} />
      {ratingFields.map(([key, label]) => (
        <div className="review-rating-field" key={key}>
          <span className="form-label fw-semibold">{label}</span>
          <StarRating
            value={ratings[key]}
            label={label}
            interactive
            disabled={loading}
            onChange={(value) => setRatings((current) => ({ ...current, [key]: value }))}
          />
        </div>
      ))}
      <label className="form-label fw-semibold" htmlFor="reviewText">Written review</label>
      <textarea
        id="reviewText"
        className="form-control"
        rows="5"
        minLength="10"
        maxLength="2000"
        required
        value={reviewText}
        disabled={loading}
        onChange={(event) => setReviewText(event.target.value)}
      />
      <div className="d-flex justify-content-between small text-secondary mt-1">
        <span>Share helpful feedback about the completed service.</span>
        <span>{reviewText.length}/2000</span>
      </div>
      <button className="btn btn-primary mt-4" type="submit" disabled={loading}>
        {loading ? 'Saving review…' : initialReview ? 'Save changes' : 'Submit review'}
      </button>
    </form>
  )
}
