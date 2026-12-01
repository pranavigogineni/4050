import { test, expect } from '@playwright/test'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { createPool } = require('../../backend/db/connection')
const { testDatabaseUrl } = require('../../backend/db/isolated-schema')
const { hashPassword } = require('../../backend/accounts/security')
test('customer receives real local AI recommendations with valid catalog links', async ({ page }) => {
  const pool = createPool({ databaseUrl: testDatabaseUrl(), schema: 'test_browser' })
  try {
    const password = 'LocalMovieDemo!2026'
    await pool.query(`INSERT INTO users(role,first_name,last_name,email,password_hash,phone_number,status)
      VALUES('customer','AI','Viewer','local-ai-test@example.com',$1,'7065550100','ACTIVE')`, [await hashPassword(password)])
    const login = await page.request.post('/api/auth/login', { headers: { 'X-CineMax-Request': '1' }, data: { email: 'local-ai-test@example.com', password } })
    expect(login.ok()).toBeTruthy()
    await page.route(/https:\/\/(www\.youtube\.com|image\.tmdb\.org|fonts\.)/, route => route.abort())
    await page.goto('/')
    const responsePromise = page.waitForResponse(r => r.url().endsWith('/api/recommendations'))
    await page.getByRole('button', { name: 'Recommend movies for me' }).click()
    const response = await responsePromise
    const result = await response.json()
    expect(response.ok()).toBeTruthy()
    expect(result.source).toBe('ai')
    expect(result.movies.length).toBeGreaterThan(0)
    await expect(page.getByText('AI picks based on your favorites and order history.')).toBeVisible()
    const link = page.getByRole('link', { name: result.movies[0].title, exact: true })
    await expect(link).toHaveAttribute('href', `/movie/${result.movies[0].id}`)
    await page.locator('.recommendations').screenshot({ path: '/tmp/cinemax-live-ai.png' })
    await page.setViewportSize({ width: 375, height: 812 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy()
    await page.locator('.recommendations').screenshot({ path: '/tmp/cinemax-live-ai-mobile.png' })
    await link.click()
    await expect(page).toHaveURL(new RegExp(`/movie/${result.movies[0].id}$`))
  } finally { await pool.end() }
})
