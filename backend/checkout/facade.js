const { randomUUID } = require('node:crypto');
const { fail, decrypt } = require('../accounts/security');
const validate = require('../accounts/validation');
const { enqueue, publicOrigin } = require('../accounts/mail');

// Adapter: isolates the classroom payment simulator from booking orchestration.
// This never contacts a bank; a real gateway needs durable authorization/reconciliation.
class DemoPaymentAdapter {
  async charge(card) {
    if (card.number === '4000000000000002') fail('The demo card was declined. Try another card.', 402);
    return { reference: `DEMO-${randomUUID()}`, status: 'SIMULATED' };
  }
}

// Facade: one application interface coordinates holds, pricing, payment, tickets and mail.
class CheckoutFacade {
  constructor(pool, transaction, summary, gateway = new DemoPaymentAdapter()) {
    Object.assign(this, { pool, transaction, summary, gateway });
  }
  async hold(user, body) {
    const email = validate.email(body.email);
    return this.transaction(this.pool, async db => {
      await db.query('SELECT id FROM shows WHERE id=$1 FOR UPDATE', [validate.id(body.show_id)]);
      await db.query('DELETE FROM booking_selections WHERE show_id=$1 AND hold_expires_at <= now()', [body.show_id]);
      const order = await this.summary(body, db, user.id);
      // Repeated previews keep the original deadline, rather than extending a hold indefinitely.
      const { rows: existing } = await db.query(`SELECT id,hold_expires_at FROM booking_selections
        WHERE customer_id=$1 AND show_id=$2 AND hold_expires_at>now() ORDER BY id`, [user.id, body.show_id]);
      let hold = existing[0];
      if (hold) {
        const { rows: previous } = await db.query('SELECT seat_id,ticket_type_id FROM selected_seats WHERE selection_id=$1', [hold.id]);
        const signature = tickets => tickets.map(t => `${t.seat_id}:${t.ticket_type_id}`).sort().join(',');
        if (signature(previous) !== signature(order.tickets)) {
          await db.query('DELETE FROM booking_selections WHERE id=$1', [hold.id]);
          hold = null;
        }
      }
      if (!hold) {
        ({ rows: [hold] } = await db.query(`INSERT INTO booking_selections(customer_id,show_id,hold_expires_at)
          VALUES($1,$2,now()+interval '5 minutes') RETURNING id,hold_expires_at`, [user.id, body.show_id]));
      }
      await db.query('DELETE FROM selected_seats WHERE selection_id=$1', [hold.id]);
      for (const t of order.tickets) await db.query(`INSERT INTO selected_seats(selection_id,show_id,showroom_id,seat_id,ticket_type_id)
        VALUES($1,$2,$3,$4,$5)`, [hold.id, body.show_id, order.show.showroom_id, t.seat_id, t.ticket_type_id]);
      const { rows: cards } = await db.query(`SELECT id,last_four,card_holder_name,to_char(expiration_date,'YYYY-MM') AS expiration
        FROM payment_cards WHERE customer_id=$1 ORDER BY id`, [user.id]);
      return { ...order, email, cards, selection_id: hold.id, expires_at: hold.hold_expires_at, mock: true };
    });
  }
  async purchase(user, body) {
    const selection = validate.id(body.selection_id);
    const email = validate.email(body.email);
    return this.transaction(this.pool, async db => {
      // Serialize retries even after the selection has been deleted/expired.
      await db.query('SELECT id FROM users WHERE id=$1 FOR UPDATE', [user.id]);
      const key = `checkout:${user.id}:${selection}`;
      const { rows: [prior] } = await db.query('SELECT id FROM bookings WHERE payment_idempotency_key=$1 AND customer_id=$2', [key, user.id]);
      if (prior) return prior;
      const { rows: [hold] } = await db.query(`SELECT * FROM booking_selections WHERE id=$1 AND customer_id=$2`, [selection, user.id]);
      if (!hold) fail('Your seat reservation has expired. Choose your seats again.', 409);
      await db.query('SELECT id FROM shows WHERE id=$1 FOR UPDATE', [hold.show_id]);
      if (!(await db.query('SELECT id FROM booking_selections WHERE id=$1 AND hold_expires_at > clock_timestamp()', [selection])).rowCount) {
        fail('Your seat reservation has expired. Choose your seats again.', 409);
      }
      const { rows: tickets } = await db.query('SELECT seat_id,ticket_type_id FROM selected_seats WHERE selection_id=$1 ORDER BY id', [selection]);
      const order = await this.summary({ show_id: hold.show_id, tickets }, db, user.id);
      let card, cardId = null;
      if (body.card_id) {
        cardId = validate.id(body.card_id);
        const { rows: [saved] } = await db.query(`SELECT id,encrypted_card_number FROM payment_cards WHERE id=$1 AND customer_id=$2
          AND expiration_date >= CURRENT_DATE FOR SHARE`, [cardId, user.id]);
        if (!saved) fail('Choose an unexpired card belonging to your account.');
        card = { number: decrypt(saved.encrypted_card_number, `card:${user.id}`) };
      } else card = validate.card(body.card);
      const payment = await this.gateway.charge(card);
      const { rows: [booking] } = await db.query(`INSERT INTO bookings
        (customer_id,show_id,selection_id,payment_card_id,movie_title_snapshot,show_date_time_snapshot,
         subtotal,sales_tax,booking_fee,total_price,payment_reference,payment_status,payment_idempotency_key,status)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'CONFIRMED') RETURNING id`,
      [user.id, hold.show_id, selection, cardId, order.show.title, `${order.show.date} ${order.show.time}`,
        order.subtotal, order.sales_tax, order.booking_fee, order.total, payment.reference, payment.status, key]);
      for (const t of order.tickets) await db.query(`INSERT INTO tickets
        (booking_id,show_id,showroom_id,seat_id,ticket_type_id,seat_label_snapshot,ticket_type_snapshot,price_paid)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8)`, [booking.id, hold.show_id, order.show.showroom_id, t.seat_id,t.ticket_type_id,t.seat,t.type,t.price]);
      await enqueue(db, email, `CineMax order #${booking.id} confirmed`,
        `Your demo booking is confirmed. No real charge was made.\n${order.show.title}\n${order.show.date} ${order.show.time} Eastern Time\n${order.show.showroom}\nSeats: ${order.tickets.map(t => t.seat).join(', ')}\nSubtotal: $${order.subtotal}\nTax: $${order.sales_tax}\nBooking fee: $${order.booking_fee}\nTotal: $${order.total}\nView your order: ${publicOrigin()}/orders/${booking.id}`);
      await db.query('DELETE FROM booking_selections WHERE id=$1', [selection]);
      return booking;
    });
  }
  async orders(user, id) {
    const { rows } = await this.pool.query(`SELECT b.id,b.movie_title_snapshot AS title,
      b.show_date_time_snapshot::text AS showtime,b.booking_date,b.status,b.subtotal,b.sales_tax,b.booking_fee,
      b.total_price,b.payment_status,r.name AS showroom,
      COALESCE((SELECT json_agg(json_build_object('seat',t.seat_label_snapshot,'type',t.ticket_type_snapshot,'price',t.price_paid) ORDER BY t.id)
        FROM tickets t WHERE t.booking_id=b.id),'[]'::json) AS tickets
      FROM bookings b JOIN shows s ON s.id=b.show_id JOIN showrooms r ON r.id=s.showroom_id
      WHERE b.customer_id=$1 ${id ? 'AND b.id=$2' : ''} ORDER BY b.booking_date DESC,b.id DESC`, id ? [user.id,validate.id(id)] : [user.id]);
    if (id && !rows.length) fail('Order not found.', 404);
    return id ? rows[0] : rows;
  }
}
module.exports = { CheckoutFacade, DemoPaymentAdapter };
