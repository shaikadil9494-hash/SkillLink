import EmptyState from './EmptyState'

export default function AdminTable({ columns, rows, rowKey = (row) => row._id || row.id, emptyTitle = 'No records found', emptyMessage = 'Try changing your search or filters.' }) {
  if (!rows.length) {
    return <EmptyState title={emptyTitle} message={emptyMessage} />
  }

  return (
    <div className="table-responsive admin-table-wrap">
      <table className="table align-middle mb-0 admin-table">
        <thead>
          <tr>{columns.map((column) => <th scope="col" key={column.key}>{column.label}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={rowKey(row)}>
              {columns.map((column) => (
                <td key={column.key}>
                  {column.render
                    ? column.render(row)
                    : row[column.key] ?? <span className="text-secondary">-</span>}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
