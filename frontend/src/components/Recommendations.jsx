import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { accountApi } from '../api/account'
import Poster from './Poster'
import './Recommendations.css'

function Sparkle() {
  return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5L12 3Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" /></svg>
}
export default function Recommendations() {
  const { user, favorites, favoritesLoading, favoritesError } = useAuth()
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [requested, setRequested] = useState(false)
  const [refresh, setRefresh] = useState(0)
  const favoritesKey = favorites.map(m => m.id).sort((a,b) => a-b).join(',')
  useEffect(() => {
    let active = true
    setResult(null); setError(''); setBusy(false)
    if (!requested || user?.role !== 'customer' || favoritesLoading || favoritesError) return
    setBusy(true)
    accountApi('/recommendations').then(data => {
      if (active) setResult(data)
    }).catch(e => { if (active) setError(e.message) })
      .finally(() => { if (active) setBusy(false) })
    // A response for an older favorites selection must not overwrite fresh picks.
    return () => { active = false }
  }, [requested, refresh, user?.id, user?.role, favoritesKey, favoritesLoading, favoritesError])
  if (user?.role !== 'customer') return null
  function load() { setRequested(true); setRefresh(n => n + 1) }
  return <section className="recommendations" aria-labelledby="recommendations-title">
    <div className="rec-panel">
      <header className="rec-header">
        <div className="rec-heading">
          <span className="rec-eyebrow"><Sparkle /> MADE FOR YOUR MOVIE NIGHT</span>
          <h2 id="recommendations-title">{result ? 'Your next watch.' : 'Less scrolling. More cinema.'}</h2>
          <p>{result ? 'A little inspiration for your next trip to the big screen.' : 'Discover movies that match your taste, inspired by your favorites and past bookings.'}</p>
        </div>
        <div className="rec-action">
          <button className="rec-button" disabled={busy || favoritesLoading || Boolean(favoritesError)} onClick={load}>
            <Sparkle />{busy ? 'Finding your picks…' : 'Recommend movies for me'}<span aria-hidden="true">↗</span>
          </button>
          <span className="rec-private"><span aria-hidden="true">●</span> Personal picks. Powered locally.</span>
        </div>
      </header>
      {error && <p className="rec-error" role="alert">{error} Use the button above to try again.</p>}
      {busy && !result && <div className="rec-grid rec-loading" aria-hidden="true">{[0,1,2,3].map(i => <div className="rec-skeleton" key={i}><div /><span /><span /></div>)}</div>}
      <div role="status" className="rec-status">{busy ? 'Matching movies to your taste…' : result?.message}</div>
      {result && <>
        <div className="rec-grid" aria-busy={busy}>
          {result.movies.map((m, i) => <Link className="rec-card" key={m.id} to={`/movie/${m.id}`} aria-label={m.title}>
            <div className="rec-art">
              <Poster src={m.poster || '/poster-placeholder.svg'} alt="" loading="lazy" />
              <span className="rec-number">{String(i + 1).padStart(2, '0')}</span>
              {m.rating && <span className="rec-rating">{m.rating.replaceAll('_', '-')}</span>}
              <span className="rec-view">Explore movie <span aria-hidden="true">↗</span></span>
            </div>
            <div className="rec-card-copy"><h3>{m.title}</h3><p>{m.genres.join(' · ')}</p></div>
          </Link>)}
        </div>
        {!result.movies.length && <p className="rec-empty">No picks just yet. Save a few favorites and check back for more movies.</p>}
        <footer className="rec-footer"><span><Sparkle />{result.source === 'ai' ? 'Selected with local AI' : 'Catalog suggestions'}</span><Link to="/profile">Fine-tune your favorites <span aria-hidden="true">→</span></Link></footer>
      </>}
    </div>
  </section>
}
