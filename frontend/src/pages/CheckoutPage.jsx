import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { accountApi } from '../api/account'
import { Field, Notice, CardFields, emptyCard } from '../components/AccountFields'
import { draftKey, readDraft } from './BookingPage'
import './AccountPages.css'

export default function CheckoutPage({ payment = false }) {
  const { showId } = useParams()
  const navigate = useNavigate()
  const [order, setOrder] = useState(null)
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [card, setCard] = useState(emptyCard)
  const [cardId, setCardId] = useState('')
  const [now, setNow] = useState(Date.now())
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(timer) }, [])
  const [draft] = useState(() => readDraft(showId))
  useEffect(() => {
    let active = true
    if (!draft.tickets?.length) { setError('Your selection is empty. Choose a showtime and seats first.'); return }
    accountApi(payment ? '/checkout/payment' : '/checkout/summary', { method: 'POST', body: draft }).then(result => {
      if (active) { setOrder(result); setEmail(draft.email || result.email); setCardId(String(result.cards?.[0]?.id || '')) }
    }).catch(e => { if (active) setError(e.message) })
    return () => { active = false }
  }, [draft, payment])
  async function confirm(e) {
    e.preventDefault(); setError(''); setBusy(true)
    try {
      const confirmed = await accountApi('/checkout/payment', { method: 'POST', body: { ...draft, email } })
      sessionStorage.setItem(draftKey(showId), JSON.stringify({ ...draft, email: confirmed.email }))
      navigate(`/payment/${showId}`)
    } catch (e) { setError(e.message) } finally { setBusy(false) }
  }
  async function purchase(e) {
    e.preventDefault(); setError(''); setBusy(true)
    try {
      const result = await accountApi('/checkout/confirm', { method: 'POST', body: {
        selection_id: order.selection_id, email, ...(cardId ? { card_id: Number(cardId) } : { card })
      } })
      sessionStorage.removeItem(draftKey(showId))
      navigate(`/orders/${result.id}`, { replace: true })
    } catch (e) { setError(e.message) } finally { setBusy(false) }
  }
  const remaining = order?.expires_at ? Math.max(0, Math.ceil((Date.parse(order.expires_at) - now) / 1000)) : 0
  return <main className="account-page"><div className="account-heading"><span className="eyebrow">YOUR MOVIE NIGHT</span><h1>{payment ? 'Payment' : 'Order summary'}</h1><p>{payment ? 'Complete your demo booking. No real card charge will be made.' : 'Review your seats, tickets, and email before continuing.'}</p></div>
    <Notice error={error} />
    {!order && !error && <p role="status">Loading your order…</p>}
    {order && <section className="account-panel"><h2>{order.show.title}</h2><p>{order.show.date} · {order.show.time.slice(0, 5)} Eastern Time · {order.show.showroom}</p>
      <div className="order-table-wrap"><table className="order-table"><caption>{order.tickets.length} ticket{order.tickets.length !== 1 ? 's' : ''}</caption><thead><tr><th>Seat</th><th>Ticket type</th><th>Price per ticket</th></tr></thead><tbody>{order.tickets.map(t => <tr key={t.seat_id}><td>{t.seat}</td><td>{t.type}</td><td>${t.price}</td></tr>)}</tbody></table></div>
      <p className="order-total"><strong>Ticket subtotal</strong><strong>${order.subtotal}</strong></p>
      <p className="order-total">Sales tax <strong>${order.sales_tax}</strong></p>
      <p className="order-total">Booking fee <strong>${order.booking_fee}</strong></p>
      <p className="order-total">Total <strong>${order.total}</strong></p>
      {payment ? <><p>Confirmation email: <strong>{order.email}</strong></p>
        <p role="status">{remaining ? `Seats reserved for ${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}` : 'Reservation expired. Return to seat selection to start again.'}</p>
        <form onSubmit={purchase}>
          <h2>Payment card</h2><p>Demo payment only. Use test card 4242 4242 4242 4242, a future expiration, and any cardholder name.</p>
          {order.cards?.length > 0 && <label className="account-field"><span>Choose a payment card</span><select aria-label="Choose a payment card" value={cardId} onChange={e => setCardId(e.target.value)}>
            {order.cards.map(c => <option key={c.id} value={c.id}>•••• {c.last_four} — {c.card_holder_name} — {c.expiration}</option>)}
            <option value="">Use another card</option></select></label>}
          {!cardId && <><p>This card is used for this checkout only and is not saved.</p><CardFields transient value={card} setValue={setCard} /></>}
          <button className="btn-primary" disabled={busy || !remaining}>{busy ? 'Confirming…' : `Confirm demo booking — $${order.total}`}</button>
        </form><Link to={`/checkout/${showId}`}>Back to order summary</Link></> :
        <form onSubmit={confirm}><Field label="Confirmation email" type="email" maxLength={254} required value={email} onChange={setEmail} /><p className="form-help">Confirm your account email or enter a different address for this order. Your profile email stays the same.</p><button className="btn-primary" disabled={busy}>{busy ? 'Checking your order…' : 'Confirm and continue to payment'}</button></form>}
      <div className="form-links"><Link to={`/booking/${order.show.movie_id}/${showId}`}>Change seats or tickets</Link></div>
    </section>}
    {!order && error && <Link to="/">Back to movies</Link>}
  </main>
}
