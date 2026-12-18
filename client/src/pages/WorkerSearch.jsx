import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import EmptyState from '../components/EmptyState'
import ErrorMessage from '../components/ErrorMessage'
import LoadingSpinner from '../components/LoadingSpinner'
import Pagination from '../components/Pagination'
import SearchBar from '../components/SearchBar'
import WorkerCard from '../components/WorkerCard'
import WorkerSearchFilters from '../components/WorkerSearchFilters'
import api, { getApiError } from '../services/api'

const pageSize = 9

function readCategory(location) {
  return new URLSearchParams(location.search).get('category') || ''
}

function initialFilters(categoryId) {
  return {
    q: '',
    categoryId,
    city: '',
    area: '',
    skill: '',
    minExperience: '',
    maxExperience: '',
    availability: '',
    sort: 'nameAsc',
  }
}

export default function WorkerSearch() {
  const location = useLocation()
  const [filters, setFilters] = useState(() => initialFilters(readCategory(location)))
  const [searchText, setSearchText] = useState('')
  const [categories, setCategories] = useState([])
  const [workers, setWorkers] = useState([])
  const [pagination, setPagination] = useState({ page: 1, pages: 0, total: 0 })
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    Promise.all([
      api.get('/categories'),
      api.get('/workers/search', {
        params: {
          ...Object.fromEntries(Object.entries(filters).filter(([, value]) => value !== '')),
          page,
          limit: pageSize,
        },
      }),
    ])
      .then(([categoriesResponse, searchResponse]) => {
        if (!active) return
        setCategories(categoriesResponse.data.categories)
        setWorkers(searchResponse.data.workers)
        setPagination(searchResponse.data.pagination)
      })
      .catch((requestError) => {
        if (active) setError(getApiError(requestError))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [filters, page])

  function updateFilters(nextFilters) {
    setLoading(true)
    setError('')
    setFilters(nextFilters)
    setPage(1)
  }

  function clearFilters() {
    setLoading(true)
    setError('')
    setSearchText('')
    setFilters(initialFilters(''))
    setPage(1)
  }

  return (
    <div>
      <header className="marketplace-heading mb-4">
        <span className="eyebrow">APPROVED LOCAL PROFESSIONALS</span>
        <h1 className="h2 fw-bold mt-2">Find a worker</h1>
        <p className="text-secondary mb-0">Search by service, skill, or the area a worker serves.</p>
      </header>
      <SearchBar
        value={searchText}
        onChange={setSearchText}
        onSubmit={() => updateFilters({ ...filters, q: searchText.trim() })}
      />
      <ErrorMessage message={error} />
      <div className="row g-4 mt-1">
        <div className="col-lg-3">
          <WorkerSearchFilters
            categories={categories}
            filters={filters}
            onChange={updateFilters}
            onClear={clearFilters}
          />
          <Link className="small d-inline-block mt-3" to="/customer/categories">Browse all service categories</Link>
        </div>
        <div className="col-lg-9">
          <div className="d-flex justify-content-between align-items-center gap-3 mb-3">
            <h2 className="h5 fw-bold mb-0">
              {loading ? 'Searching…' : `${pagination.total} worker${pagination.total === 1 ? '' : 's'} found`}
            </h2>
          </div>
          {loading ? <LoadingSpinner label="Searching approved workers…" /> : workers.length ? (
            <>
              <div className="worker-grid">
                {workers.map((worker) => <WorkerCard worker={worker} key={worker.id} />)}
              </div>
              <Pagination
                page={page}
                pages={pagination.pages}
                onChange={(nextPage) => {
                  setLoading(true)
                  setPage(nextPage)
                }}
              />
            </>
          ) : (
            <EmptyState
              title="No workers found"
              message="Try a different search, location, or set of filters."
              action={<button className="btn btn-outline-primary" type="button" onClick={clearFilters}>Clear filters</button>}
            />
          )}
        </div>
      </div>
    </div>
  )
}
