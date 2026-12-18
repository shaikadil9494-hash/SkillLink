import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import AccountStatusBadge from '../components/AccountStatusBadge'
import AdminDetailModal from '../components/AdminDetailModal'
import AdminPageHeader from '../components/AdminPageHeader'
import AdminTable from '../components/AdminTable'
import ConfirmationModal from '../components/ConfirmationModal'
import ErrorMessage from '../components/ErrorMessage'
import LoadingSpinner from '../components/LoadingSpinner'
import Pagination from '../components/Pagination'
import api, { getApiError } from '../services/api'

function formatDate(value) {
  return value ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(value)) : '-'
}

export default function ManageCustomers() {
  const [searchParams] = useSearchParams()
  const [customers, setCustomers] = useState([])
  const [pagination, setPagination] = useState({ page: 1, pages: 0, total: 0 })
  const [query, setQuery] = useState(searchParams.get('q') || '')
  const [status, setStatus] = useState(searchParams.get('status') || '')
  const [sortBy, setSortBy] = useState('createdAt')
  const [order, setOrder] = useState('desc')
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selectedCustomer, setSelectedCustomer] = useState(null)
  const [customerDetails, setCustomerDetails] = useState(null)
  const [pendingCustomer, setPendingCustomer] = useState(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let active = true
    api.get('/admin/customers', {
      params: { q: query || undefined, status: status || undefined, sortBy, order, page, limit: 10 },
    })
      .then(({ data }) => {
        if (!active) return
        setCustomers(data.customers)
        setPagination(data.pagination)
        setError('')
      })
      .catch((requestError) => {
        if (active) setError(getApiError(requestError))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [order, page, query, sortBy, status])

  async function showDetails(customer) {
    setSelectedCustomer(customer)
    setCustomerDetails(null)
    setError('')
    try {
      const { data } = await api.get(`/admin/customers/${customer.id}`)
      setCustomerDetails(data)
    } catch (requestError) {
      setError(getApiError(requestError))
      setSelectedCustomer(null)
    }
  }

  async function updateStatus() {
    if (!pendingCustomer) return
    setSaving(true)
    setError('')
    try {
      await api.patch(`/admin/customers/${pendingCustomer.id}/status`, {
        isActive: !pendingCustomer.isActive,
      })
      setPendingCustomer(null)
      const { data } = await api.get('/admin/customers', {
        params: { q: query || undefined, status: status || undefined, sortBy, order, page, limit: 10 },
      })
      setCustomers(data.customers)
      setPagination(data.pagination)
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <LoadingSpinner label="Loading customers…" />

  return (
    <div>
      <AdminPageHeader
        title="Manage customers"
        description={`${pagination.total} customer accounts`}
      />
      <ErrorMessage message={error} />
      <section className="dashboard-panel mb-3">
        <div className="row g-3">
          <div className="col-md-6">
            <label className="form-label fw-semibold" htmlFor="customerSearch">Search customers</label>
            <input
              id="customerSearch"
              className="form-control"
              type="search"
              maxLength={100}
              placeholder="Name, email, or phone"
              value={query}
              onChange={(event) => { setPage(1); setQuery(event.target.value) }}
            />
          </div>
          <div className="col-md-3">
            <label className="form-label fw-semibold" htmlFor="customerStatus">Account status</label>
            <select id="customerStatus" className="form-select" value={status} onChange={(event) => { setPage(1); setStatus(event.target.value) }}>
              <option value="">All accounts</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
          <div className="col-md-3">
            <label className="form-label fw-semibold" htmlFor="customerSort">Sort by</label>
            <select id="customerSort" className="form-select" value={sortBy} onChange={(event) => setSortBy(event.target.value)}>
              <option value="createdAt">Registration date</option>
              <option value="name">Name</option>
              <option value="email">Email</option>
            </select>
          </div>
          <div className="col-md-3">
            <label className="form-label fw-semibold" htmlFor="customerOrder">Order</label>
            <select id="customerOrder" className="form-select" value={order} onChange={(event) => setOrder(event.target.value)}>
              <option value="desc">Descending</option>
              <option value="asc">Ascending</option>
            </select>
          </div>
        </div>
      </section>
      <section className="dashboard-panel">
        <AdminTable
          rowKey={(customer) => customer.id}
          rows={customers}
          columns={[
            { key: 'name', label: 'Customer' },
            { key: 'email', label: 'Email' },
            { key: 'phone', label: 'Phone' },
            { key: 'createdAt', label: 'Registered', render: (customer) => formatDate(customer.createdAt) },
            { key: 'status', label: 'Status', render: (customer) => <AccountStatusBadge active={customer.isActive} /> },
            {
              key: 'actions',
              label: 'Actions',
              render: (customer) => (
                <div className="d-flex flex-wrap gap-2">
                  <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => showDetails(customer)}>Details</button>
                  <button
                    type="button"
                    className={`btn btn-sm ${customer.isActive ? 'btn-outline-danger' : 'btn-outline-success'}`}
                    onClick={() => setPendingCustomer(customer)}
                  >
                    {customer.isActive ? 'Deactivate' : 'Activate'}
                  </button>
                </div>
              ),
            },
          ]}
        />
        <Pagination page={pagination.page} pages={pagination.pages} onChange={setPage} />
      </section>

      <AdminDetailModal
        title={customerDetails?.customer?.name || 'Customer details'}
        open={Boolean(selectedCustomer)}
        onClose={() => { setSelectedCustomer(null); setCustomerDetails(null) }}
      >
        {!customerDetails ? <LoadingSpinner label="Loading customer details…" /> : (
          <>
            <dl className="profile-summary mb-4">
              <div><dt>Email</dt><dd>{customerDetails.customer.email}</dd></div>
              <div><dt>Phone</dt><dd>{customerDetails.customer.phone}</dd></div>
              <div><dt>Account</dt><dd><AccountStatusBadge active={customerDetails.customer.isActive} /></dd></div>
              <div><dt>Address</dt><dd>{[customerDetails.customer.address, customerDetails.customer.city, customerDetails.customer.state, customerDetails.customer.pincode].filter(Boolean).join(', ')}</dd></div>
              <div><dt>Registered</dt><dd>{formatDate(customerDetails.customer.createdAt)}</dd></div>
              <div><dt>Last updated</dt><dd>{formatDate(customerDetails.customer.updatedAt)}</dd></div>
            </dl>
            <h3 className="h6 fw-bold">Recent booking history</h3>
            {customerDetails.bookings.length ? (
              <ul className="list-group list-group-flush">
                {customerDetails.bookings.map((booking) => (
                  <li className="list-group-item px-0" key={booking._id}>
                    <strong>{booking.serviceTitle}</strong>
                    <span className="d-block small text-secondary">
                      {booking.categoryId?.categoryName || 'Service'} with {booking.workerId?.name || 'Worker'} · {booking.status} · {formatDate(booking.createdAt)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : <p className="text-secondary small mb-0">No bookings found.</p>}
          </>
        )}
      </AdminDetailModal>

      <ConfirmationModal
        open={Boolean(pendingCustomer)}
        title={pendingCustomer?.isActive ? 'Deactivate customer account?' : 'Activate customer account?'}
        message={`This will ${pendingCustomer?.isActive ? 'prevent' : 'allow'} ${pendingCustomer?.name || 'this customer'} from using SkillLink.`}
        confirmLabel={pendingCustomer?.isActive ? 'Deactivate account' : 'Activate account'}
        danger={pendingCustomer?.isActive}
        busy={saving}
        onCancel={() => setPendingCustomer(null)}
        onConfirm={updateStatus}
      />
    </div>
  )
}
