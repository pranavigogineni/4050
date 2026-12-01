import { test, expect } from '@playwright/test'
const user = { id: 2, first_name: 'Viewer', role: 'customer', email: 'viewer@example.com' }
const order = { show: { id: 42, movie_id: 1, title: 'Demo Movie', date: '2030-05-01', time: '17:00', showroom: 'Room 1' }, tickets: [{ seat_id: 2, seat: 'A2', type: 'Adult', price: '12.99' }], subtotal: '12.99', sales_tax: '1.04', booking_fee: '1.50', total: '15.53', email: user.email, selection_id: 10, cards: [{ id: 3, last_four: '4242', card_holder_name: 'Demo Viewer', expiration: '2030-12' }] }
async function prepare(page, expired = false) {
  await page.addInitScript(() => sessionStorage.setItem('cinemax-booking-42', JSON.stringify({ show_id: 42, selected: [2], qty: { 1: 1 }, tickets: [{ seat_id: 2, ticket_type_id: 1 }], email: 'viewer@example.com' })))
  await page.route('**/api/**', route => {
    const path = new URL(route.request().url()).pathname
    if (path === '/api/account') return route.fulfill({ json: { user } })
    if (path === '/api/account/favorites') return route.fulfill({ json: [] })
    if (path === '/api/checkout/payment') return route.fulfill({ json: { ...order, expires_at: new Date(Date.now() + (expired ? -1000 : 300000)).toISOString() } })
    if (path === '/api/checkout/confirm') {
      expect(route.request().postDataJSON().card_id).toBe(3)
      expect(route.request().postDataJSON().card).toBeUndefined()
      return route.fulfill({ status: 402, json: { error: 'The demo card was declined. Try another card.' } })
    }
    return route.fulfill({ status: 404, json: { error: 'Not found' } })
  })
}
test('saved cards are masked, decline preserves checkout, and another card can be entered', async ({ page }) => {
  await prepare(page)
  await page.goto('/payment/42')
  await expect(page.getByLabel('Choose a payment card')).toHaveValue('3')
  await expect(page.getByLabel('Card number', { exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: /Confirm demo booking/ }).click()
  await expect(page.getByRole('alert')).toContainText('declined')
  await page.getByLabel('Choose a payment card').selectOption('')
  await expect(page.getByLabel('Card number', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: /Confirm demo booking/ })).toBeEnabled()
})
test('expired reservation disables payment and offers seat reselection', async ({ page }) => {
  await prepare(page, true)
  await page.goto('/payment/42')
  await expect(page.getByRole('status')).toContainText('Reservation expired')
  await expect(page.getByRole('button', { name: /Confirm demo booking/ })).toBeDisabled()
  await expect(page.getByRole('link', { name: 'Change seats or tickets' })).toHaveAttribute('href', '/booking/1/42')
})
test('recommendations distinguish an AI response from unavailable-provider fallback', async ({ page }) => {
  let calls = 0
  await page.route('**/api/**', route => {
    const path = new URL(route.request().url()).pathname
    if (path === '/api/account') return route.fulfill({ json: { user } })
    if (path === '/api/recommendations') {
      calls++
      return route.fulfill({ json: { source: calls === 1 ? 'ai' : 'fallback', message: calls === 1 ? 'AI picks based on your favorites and order history.' : 'AI is unavailable. These are catalog suggestions based on your interests.', movies: [{ id: 1, title: 'Demo Movie', genres: ['Drama'] }] } })
    }
    return route.fulfill({ json: [] })
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Recommend movies for me' }).click()
  await expect(page.getByText('AI picks based on your favorites and order history.')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Demo Movie' })).toHaveAttribute('href', '/movie/1')
  await page.getByRole('button', { name: 'Recommend movies for me' }).click()
  await expect(page.getByText(/AI is unavailable/)).toBeVisible()
})

test('adding and removing favorites refreshes picks and ignores an older response', async ({ page }) => {
  let saved = false, calls = 0, releaseOld
  const movies = [1,2].map(id => ({ id, title: `Movie ${id}`, genres: ['Drama'], genre: 'Drama', status: 'running', poster: '/poster-placeholder.svg', rating: 'PG', showtimes: [] }))
  await page.route('**/api/**', async route => {
    const path = new URL(route.request().url()).pathname
    if (path === '/api/account') return route.fulfill({ json: { user } })
    if (path === '/api/account/favorites') return route.fulfill({ json: saved ? [movies[1]] : [] })
    if (path === '/api/account/favorites/2') { saved = route.request().method() === 'PUT'; return route.fulfill({ json: {} }) }
    if (path === '/api/movies') return route.fulfill({ json: movies })
    if (path === '/api/recommendations') {
      calls++
      const selected = saved ? movies[1] : movies[0]
      if (calls === 2) await new Promise(resolve => { releaseOld = resolve })
      return route.fulfill({ json: { source: 'ai', message: 'Fresh picks', movies: [selected] } })
    }
    return route.fulfill({ json: [] })
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Recommend movies for me' }).click()
  const picks = page.locator('.recommendations')
  await expect(picks.getByRole('link', { name: 'Movie 1', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Add Movie 2 to favorites' }).click()
  await expect.poll(() => calls).toBe(2)
  await page.getByRole('button', { name: 'Remove Movie 2 from favorites' }).click()
  await expect.poll(() => calls).toBe(3)
  await expect(picks.getByRole('link', { name: 'Movie 1', exact: true })).toBeVisible()
  releaseOld()
  await expect(picks.getByRole('link', { name: 'Movie 2', exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Add Movie 2 to favorites' }).click()
  await expect(picks.getByRole('link', { name: 'Movie 2', exact: true })).toBeVisible()
  expect(calls).toBe(4)
})
