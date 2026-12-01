import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { accountApi } from '../api/account'
import { Notice } from '../components/AccountFields'
import './AccountPages.css'
export default function OrdersPage() {
  const { orderId } = useParams()
  const [orders, setOrders] = useState(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let active = true; setOrders(null); setError('')
    accountApi(orderId ? `/orders/${orderId}` : '/orders').then(data => {
      if (active) setOrders(orderId ? [data] : data)
    }).catch(e => { if (active) setError(e.message) })
    return () => { active = false }
  }, [orderId, attempt])
  return <main className="account-page"><h1>{orderId ? 'Order confirmation' : 'Order history'}</h1>
    <Notice error={error} />{error && <button onClick={() => setAttempt(a => a + 1)}>Retry</button>}
    {!orders && !error && <p role="status">Loading orders…</p>}
    {orders?.length === 0 && <p>You have no orders yet. <Link to="/">Find your next movie</Link>.</p>}
    {orders?.map(o => <section key={o.id} className="account-panel"><h2>{o.title}</h2>
      <p>Order #{o.id} · {o.status}</p><p>{o.showtime} Eastern Time · {o.showroom}</p>
      {o.payment_status === 'SIMULATED' && <p>Demo payment completed. No real charge was made.</p>}
      {orderId && <p>Your confirmation email has been queued for delivery.</p>}
      <ul>{o.tickets.map((t,i) => <li key={i}>Seat {t.seat} · {t.type} · ${Number(t.price).toFixed(2)}</li>)}</ul>
      <p>Subtotal ${o.subtotal} · Tax ${o.sales_tax} · Booking fee ${o.booking_fee}</p><p><strong>Total ${o.total_price}</strong></p>
      {!orderId && <Link to={`/orders/${o.id}`}>View confirmation</Link>}
    </section>)}
    <div className="form-links"><Link to="/">Browse movies</Link>{orderId && <Link to="/orders">All orders</Link>}</div>
  </main>
}
