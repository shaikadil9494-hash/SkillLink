export default function WorkerSearchFilters({ categories, filters, onChange, onClear }) {
  function setField(event) {
    onChange({ ...filters, [event.target.name]: event.target.value })
  }

  return (
    <section className="search-filter-panel" aria-label="Worker search filters">
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h2 className="h6 fw-bold mb-0">Filters</h2>
        <button className="btn btn-sm btn-link" type="button" onClick={onClear}>Clear all</button>
      </div>
      <label className="form-label small fw-semibold" htmlFor="filterCategory">Service category</label>
      <select className="form-select mb-3" id="filterCategory" name="categoryId" value={filters.categoryId} onChange={setField}>
        <option value="">All categories</option>
        {categories.map((category) => (
          <option value={category._id} key={category._id}>{category.categoryName}</option>
        ))}
      </select>

      <label className="form-label small fw-semibold" htmlFor="filterCity">Service city</label>
      <input className="form-control mb-3" id="filterCity" name="city" value={filters.city} onChange={setField} maxLength="100" />

      <label className="form-label small fw-semibold" htmlFor="filterArea">Area or locality</label>
      <input className="form-control mb-3" id="filterArea" name="area" value={filters.area} onChange={setField} maxLength="150" />

      <label className="form-label small fw-semibold" htmlFor="filterSkill">Skill</label>
      <input className="form-control mb-3" id="filterSkill" name="skill" value={filters.skill} onChange={setField} maxLength="60" />

      <div className="row g-2">
        <div className="col-6">
          <label className="form-label small fw-semibold" htmlFor="minExperience">Min years</label>
          <input className="form-control" id="minExperience" name="minExperience" type="number" min="0" max="80" value={filters.minExperience} onChange={setField} />
        </div>
        <div className="col-6">
          <label className="form-label small fw-semibold" htmlFor="maxExperience">Max years</label>
          <input className="form-control" id="maxExperience" name="maxExperience" type="number" min="0" max="80" value={filters.maxExperience} onChange={setField} />
        </div>
      </div>

      <label className="form-label small fw-semibold mt-3" htmlFor="filterAvailability">Availability</label>
      <select className="form-select mb-3" id="filterAvailability" name="availability" value={filters.availability} onChange={setField}>
        <option value="">Any status</option>
        <option value="AVAILABLE">Available</option>
        <option value="UNAVAILABLE">Unavailable</option>
      </select>

      <label className="form-label small fw-semibold" htmlFor="filterSort">Sort by</label>
      <select className="form-select" id="filterSort" name="sort" value={filters.sort} onChange={setField}>
        <option value="nameAsc">Name: A to Z</option>
        <option value="experienceAsc">Experience: Low to High</option>
        <option value="experienceDesc">Experience: High to Low</option>
      </select>
    </section>
  )
}
