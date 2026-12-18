import { useEffect, useState } from 'react'
import CategoryCard from '../components/CategoryCard'
import EmptyState from '../components/EmptyState'
import ErrorMessage from '../components/ErrorMessage'
import LoadingSpinner from '../components/LoadingSpinner'
import SearchBar from '../components/SearchBar'
import api, { getApiError } from '../services/api'

export default function ServiceCategories() {
  const [categories, setCategories] = useState([])
  const [searchText, setSearchText] = useState('')
  const [submittedSearch, setSubmittedSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    api.get('/categories', { params: submittedSearch ? { search: submittedSearch } : {} })
      .then(({ data }) => {
        if (active) setCategories(data.categories)
      })
      .catch((requestError) => {
        if (active) setError(getApiError(requestError))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [submittedSearch])

  return (
    <div>
      <header className="marketplace-heading mb-4">
        <span className="eyebrow">FIND THE RIGHT PROFESSIONAL</span>
        <h1 className="h2 fw-bold mt-2">Service categories</h1>
        <p className="text-secondary mb-0">Browse active services and discover approved local workers.</p>
      </header>
      <SearchBar
        value={searchText}
        onChange={setSearchText}
        onSubmit={() => {
          setLoading(true)
          setError('')
          setSubmittedSearch(searchText.trim())
        }}
        placeholder="Search service categories"
      />
      <ErrorMessage message={error} />
      {loading ? <LoadingSpinner label="Loading service categories…" /> : categories.length ? (
        <div className="category-grid mt-4">
          {categories.map((category) => <CategoryCard category={category} key={category._id} />)}
        </div>
      ) : (
        <div className="mt-4">
          <EmptyState
            title={submittedSearch ? 'No matching categories' : 'No service categories yet'}
            message={submittedSearch
              ? 'Try another category name.'
              : 'There are no active service categories available right now.'}
          />
        </div>
      )}
    </div>
  )
}
