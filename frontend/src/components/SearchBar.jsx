import './SearchBar.css'

export default function SearchBar({ search, onSearch, genre, onGenre, genres, date, onDate, rating, onRating }) {
  return (
    <div className="controls-bar glass">
      {/* ── TITLE SEARCH ── */}
      <div className="ctrl-search">
        <span className="cs-icon">🔍</span>
        <input
          className="cs-input"
          type="search"
          aria-label="Search by title"
          placeholder="Search titles or “rated R”…"
          value={search}
          onChange={e => onSearch(e.target.value)}
        />
        {search && (
          <button className="cs-clear" aria-label="Clear search" onClick={() => onSearch('')}>✕</button>
        )}
      </div>

      {/* ── GENRE FILTER ── */}
      <div className="filter-pill">
        <span>🎬</span>
        <select aria-label="Filter by genre"
          value={genre}
          onChange={e => onGenre(e.target.value)}
        >
          <option value="">All genres</option>
          {genres.map(g => <option key={g} value={g}>{g}</option>)}
        </select>
        <span className="fp-arrow">▾</span>
      </div>

      <div className="filter-pill">
        <select aria-label="Filter by rating" value={rating} onChange={e => onRating(e.target.value)}>
          <option value="">All ratings</option>
          {['G', 'PG', 'PG-13', 'R', 'NC-17'].map(r => <option key={r} value={r}>{r}</option>)}
        </select>
        <span className="fp-arrow">▾</span>
      </div>

      <label className="filter-pill">
        <span>📅 Show date</span>
        <input type="date" aria-label="Filter by show date" value={date} onChange={e => onDate(e.target.value)} />
      </label>
      {date && <button className="btn-ghost" onClick={() => onDate('')}>All dates</button>}

    </div>
  )
}
