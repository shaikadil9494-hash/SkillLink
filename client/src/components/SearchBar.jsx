export default function SearchBar({ value, onChange, onSubmit, placeholder = 'Search workers or services' }) {
  return (
    <form className="market-search" onSubmit={(event) => {
      event.preventDefault()
      onSubmit()
    }}>
      <label className="visually-hidden" htmlFor="marketSearch">Search SkillLink</label>
      <input
        className="form-control"
        id="marketSearch"
        type="search"
        maxLength="100"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
      />
      <button className="btn btn-primary px-4" type="submit">Search</button>
    </form>
  )
}
