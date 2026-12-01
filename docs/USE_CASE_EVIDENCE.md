> December 1 update: SMTP authentication passes after the credential correction; database and live local AI checks also pass. The full specification has now been audited. See [FINAL_REQUIREMENTS_AUDIT.md](FINAL_REQUIREMENTS_AUDIT.md) for coverage and remaining qualifications. Actual inbox receipt still needs verification.

# Final use-case evidence

This maps the supplied use-case table to implementation and demonstration evidence.
Use it when presenting for credit; it does not guarantee the instructor's grading.
Existing optional/dropped features are preserved. No removed requirement is counted
as a mandatory final-demo feature. Sprint 4 is the final demo; Sprint 3 is deliverable 8.

| ID | Use case | Implementation | Evidence / demonstration |
| --- | --- | --- | --- |
| 1 | Create account | `backend/accounts/routes.js`, `frontend/src/pages/AuthPages.jsx` | Backend account tests; browser registration, verification, validation and duplicate checks |
| 2 | Login | Account session middleware and AuthPages | Real browser login; inactive/suspended/incorrect-password tests; logout invalidates session |
| 3 | Edit profile | Account routes, `ProfilePage.jsx` | Save/reload profile, address and cards; ownership and immutable-email tests |
| 5 | Search/filter | `backend/server.js`, `SearchBar.jsx`, `HomePage.jsx` | Combined title/genre/date tested against real database; rotating dates show different lineups |
| 6 | Movie details | Movie API, `MovieDetailPage.jsx` | Detail metadata, trailer and showtime navigation tested in browser |
| 7 | View/select showtime | Movie detail and `BookingPage.jsx` | Select date/time/showroom; stale/past show validation |
| 9 | Order history | `CheckoutFacade.orders`, `OrdersPage.jsx` | My orders persists across refresh; cross-customer order access rejected |
| 10 | Checkout | `CheckoutFacade.hold/purchase`, `CheckoutPage.jsx` | Guest draft→login→summary→payment→confirmation; seats expire, conflicts rejected, retries create one order |
| 12 | Reset password | Account token lifecycle and AuthPages | Captured reset email, one-use/expiry checks, password change and session revocation |
| 15 | Add movie | Cinema admin controller, `AdminPage.jsx` | Browser creates movie; API checks admin role and validates metadata |
| 22 | Schedule movie show | Cinema admin controller and AdminPage | Browser chooses available room; database rejects overlapping intervals |
| 23 | Seats and ages | BookingPage ticket categories and seat map | Adult/child/senior prices/age guidance; one ticket per seat; booked/held seats unavailable |
| 24 | Display order total | CheckoutPage and OrdersPage | Itemized subtotal, tax, booking fee and total before payment and after confirmation |
| 25 | Enter payment info | Account CardFields and checkout facade | Registration/profile card flows; real checkout with both new and saved cards; expired/foreign/invalid cards rejected |
| 26 | Calculate total | Server-side summary in `backend/cinema/routes.js` | Uses database ticket prices, tax and fee; client-supplied subtotal ignored; cents used for rounding |
| 27 | Confirmation email | Transactional `enqueue` in checkout, mail worker | Browser confirms captured receipt recipient; backend proves one enqueue per order, retry behavior and encrypted outbox |
| 28 | Account verification email | Account token issuance and mail worker | Browser follows captured verification link; expired/reused links fail |
| 29 | AI integration | `RecommendationService`, `OllamaAdapter`, `Recommendations.jsx` | Live model + authenticated browser test passed (`frontend/test-live/ai.spec.js`); bounded/validated IDs; favorites/history; explicit fallback |

Payment is a labeled simulation, with no real bank charge. SMTP authentication was
verified, but live inbox receipt is a separate rehearsal check. Local AI requires
`npm run ai:start --prefix backend` to stay running. The instructor's detailed AI
instructions and final demo schedule have not been supplied.

## Preserved optional and dropped features

Existing promotion creation and automatic subscriber email (ID 18 bonus) remain
implemented and tested. The existing UI/API are preserved. ID 19's standalone
resend of an existing campaign is not implemented; existing behavior sends on
creation. Promotions are outside the required final scope under the user's rubric.
No newly required work is inferred for apply promotion, ticket returns, movie
edit/delete, promotion edit/delete, user management or price editing (IDs 11,
13, 14, 16, 17, 20, 21 and the duplicate ID 22). Existing code is not removed.

## Nonfunctional evidence and code walkthrough

| Requirement | Concrete implementation | Evidence |
| --- | --- | --- |
| Security | Salted scrypt, authenticated encryption, hashed tokens, role/owner checks, custom-header/origin write protection, parameterized SQL, database constraints | `backend/test/accounts.test.js`, `cinema.test.js`, `db.test.js`, `connection.test.js` |
| AI privacy | Localhost-only endpoint, approved local model, redirects rejected, cloud-disabled launcher, no account/payment details in prompts | `backend/recommendations/service.js`, `scripts/local-ai.js`, `test/recommendations.test.js` |
| Usability | Labeled forms, focused errors, loading/retry/empty states, mobile seat scrolling, explicit prices and reservation timer | Real browser tests plus `frontend/test-ui/final.spec.js` |
| Maintainability | Layered UI/controllers/services/persistence; reusable validation, account fields and email queue; reproducible setup/tests | Architecture diagram in FINAL_DEMO.md; package scripts; this traceability table |
| Performance | PostgreSQL indexes for shows/bookings/tickets, bounded DB pool, one-minute AI cache and shared in-flight request, bounded AI input/output and timeout, async email delivery | Source code, recommendation cache test; small live timing sample below |
| Facade | `CheckoutFacade` coordinates hold, validation, payment, tickets and email | Follow `/checkout/payment` and `/checkout/confirm` route calls |
| Adapter | `OllamaAdapter.rank` converts provider chat output to movie IDs; DemoPaymentAdapter isolates simulation | Provider/validation tests; show the request conversion and ID allowlist |
| Factory Method | `RecommendationService.createProvider()` overridden by `OllamaRecommendationService` | Show subclass construction while shared compute/cache workflow stays in parent |

The architecture is layered, with legacy catalog SQL in controllers; it is not
presented as a completely separated repository layer. Real payment integration
would need durable authorization/reconciliation beyond the current simulator.

On November 30, five sequential local HTTP requests per endpoint produced:

| Endpoint | Median | Maximum |
| --- | --- | --- |
| Catalog | 79 ms | 270 ms |
| Date-filtered catalog | 80 ms | 82 ms |
| Title + genre search | 78 ms | 85 ms |
| Movie details | 79 ms | 81 ms |

These are a small development-machine sample, not a load test or SLA. No numerical
performance target was supplied. Database network latency and cold model loading
can change response times.

## Commands and demo evidence

- `npm test --prefix backend`: backend integration/security tests in disposable schemas.
- `npm test --prefix frontend`: database-backed browser flows with captured test email.
- `npm run test:ui --prefix frontend`: mocked faults, decline, expiry and AI labeling.
- `npm run test:ai --prefix frontend`: real local-model recommendations through an authenticated browser; passed.
- `npm run demo:check --prefix backend`: live read-only readiness check; sends no emails.
- `python3 scripts/package_submission.py`: refresh `cesrepo-final.zip` for eLC.

For the presentation, show the customer booking flow first, then history and
recommendations, then the three pattern classes and security checks. Keep the code
files above open in advance. See FINAL_DEMO.md for the timed presenter handoffs.

Recommendation refresh regression: adding/removing favorites automatically requests
fresh picks; changed preferences bypass cached/in-flight old results. Four recommendation
unit tests and six mocked browser tests pass, including rapid favorite changes.
