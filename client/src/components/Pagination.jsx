export default function Pagination({ page, pages, onChange }) {
  if (pages <= 1) return null
  return (
    <nav aria-label="Search result pages" className="d-flex justify-content-center mt-4">
      <ul className="pagination mb-0">
        <li className={`page-item${page <= 1 ? ' disabled' : ''}`}>
          <button className="page-link" type="button" disabled={page <= 1} onClick={() => onChange(page - 1)}>
            Previous
          </button>
        </li>
        <li className="page-item disabled">
          <span className="page-link">Page {page} of {pages}</span>
        </li>
        <li className={`page-item${page >= pages ? ' disabled' : ''}`}>
          <button className="page-link" type="button" disabled={page >= pages} onClick={() => onChange(page + 1)}>
            Next
          </button>
        </li>
      </ul>
    </nav>
  )
}
