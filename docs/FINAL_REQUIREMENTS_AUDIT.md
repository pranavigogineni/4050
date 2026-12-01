> **Update after SMTP credentials were corrected on December 1:** database, SMTP connection/authentication, and live local AI preflight now all pass. The SMTP failure documented below is the earlier audit result, not the current authentication status. Real inbox delivery still requires a test booking. The review-metadata, simulated-payment, and transport-security qualifications remain.

# Final requirements audit — December 1, 2026

## Verdict and scope

**Not fully compliant or fully demo-ready as currently configured.** The required
customer workflows and the three design patterns are implemented, and all 43 tests
run during this audit passed. However, live SMTP authentication fails; movie reviews
exist only as a database table; payment is simulated; and remote database TLS
certificate verification is disabled in the current development configuration.

This audit uses the newly supplied Cinema E-Booking System Term Project Specification,
the use-case table, and the user's final-demo instructions. Explicitly dropped
requirements and additional admin requirements are not treated as mandatory final
work. Their absence still means the application does not implement every feature in
the original, unreduced specification. Existing bonus/dropped functionality was not
removed. No application implementation or configuration was changed by this audit.

Status meanings: **Verified** = code and relevant tests support it; **Partial** =
some required behavior is missing or conditional; **Blocked live** = code exists but
current service configuration prevents the real workflow; **Exempt** = dropped from
the final scope; **Not fully verified** = evidence does not establish the complete claim.

## Findings in priority order

1. **Live email is blocked by authentication (B3/B4, use cases 27/28 and recovery).**
   `npm run demo:check --prefix backend` failed the SMTP check. A second read-only
   Nodemailer verification returned `{code: "EAUTH", responseCode: 535, command:
   "AUTH PLAIN"}`. The actual provider rejected authentication; this was not just a
   missing configuration flag. Do not claim real inbox delivery currently works.
   Encrypted enqueueing, test-file receipt delivery, and simulated SMTP retry tests
   pass. Those do not override the live failure. Check SMTP credentials/provider
   authorization, rerun preflight, then verify actual receipt in a team-owned inbox.
   No live messages were sent during this audit.

2. **Movie reviews are schema-only (A2).** `backend/db/migrations/002_tables.sql:90`
   defines `reviews`, but there is no application route, movie-create field, seed
   content or detail UI using it. `backend/server.js:47` omits reviews from the movie
   response. `frontend/src/pages/MovieDetailPage.jsx` has no review section. The full
   specification explicitly lists reviews among movie information to record; the
   reduced use-case table does not explicitly drop that metadata. This is a partial
   implementation, not an end-to-end review feature. It does not necessarily require
   a new customer-authored-review workflow: recording/displaying the movie's review
   information would address the stated metadata requirement.

3. **Payment is a simulator (D2 / use case 10).** `backend/checkout/facade.js:8`
   rejects one demo card and otherwise returns a generated `DEMO-*` reference with
   status `SIMULATED`. There is no payment gateway or bank authorization. Stored/new
   cards, validation, holds, totals, transactional booking and receipt enqueueing all
   work in the simulator. The supplied documents do not explicitly approve simulated
   payment or explicitly name a required gateway. Therefore this is conditional on
   the instructor accepting simulation; do not call it verified real payment or
   infer that Stripe/another specific provider is necessarily required.

4. **Current transport security is development-only (F3).** The inspected settings
   have no `DB_SSL_CA_FILE` and are not in production mode. In
   `backend/db/connection.js:24`, this sets `rejectUnauthorized: false` for Supabase.
   Traffic is encrypted, but the remote database certificate is not authenticated.
   The application also runs over local HTTP, with Secure cookies enabled only in
   production. Password hashing, card encryption, sessions, access controls and SQL
   parameterization are implemented and tested. Configure verified database TLS and
   HTTPS before presenting this as production-secure; do not disable verification to
   bypass a failed connection.

5. **Standalone send-existing-promotion is absent (optional ID 19).** Creating a
   promotion sends it to opted-in active customers, and saved promotions are listed.
   There is no separate action/API to send an already saved campaign. ID 18's bonus
   exists; do not claim the separate ID 19 action is implemented. Under the user's
   final instructions, promotions are not a required final-demo dependency.

6. **Performance and cross-browser claims have limited evidence.** Chrome desktop
   and mobile viewport flows pass. Firefox/Safari behavior and production-scale load
   were not verified. There is no numerical SLA or load target in the supplied text.
   The code has a bounded connection pool, database indexes, AI caching/timeouts and
   asynchronous mail delivery; that supports the design requirement but does not
   constitute a production performance certification. Orders/catalog queries are
   unpaginated, and the local model is configured for one inference at a time.

## Every use case in the supplied final table

| ID | Requirement | Verdict | Evidence or qualification |
| --- | --- | --- | --- |
| 1 | Create account | Implemented; verification blocked live | Required name/email/phone/password, optional address/card, inactive account until verification; account and browser tests pass |
| 2 | Login | Verified | Active-account login, invalid credentials, role routing, session cookies and logout tested |
| 3 | Edit profile | Verified | Name/phone/address/password/subscription/card changes persist; immutable email rule enforced |
| 5 | Search/filter | Verified | Title, category/genre and show-date filters combine; exact rating filter is an extra, not required by the supplied spec |
| 6 | View movie details | Partial against full metadata list | Core details/trailer/showtimes work; reviews missing. Producer is recorded and returned by API but not rendered on the detail page |
| 7 | View/select showtime | Verified | Future dates/times/showrooms displayed and selectable; unavailable shows rejected |
| 9 | Order history | Verified | Persistent customer-scoped history and confirmation detail; other user's order inaccessible |
| 10 | Checkout | Verified demo workflow; payment conditional | Authenticated checkout, five-minute holds, new/saved cards, confirmation, duplicate prevention; simulated charge and live email blocker remain |
| 11 | Apply promotion | Exempt | Dropped; no checkout redemption claimed |
| 12 | Reset password | Implemented; email blocked live | Secure expiring single-use reset tokens, password change and session revocation tested; real reset-email delivery blocked by SMTP |
| 13 | Return tickets | Exempt | Dropped; schema refund columns do not imply a functioning refund workflow |
| 14 | Edit movies | Exempt | Dropped; not implemented as an admin workflow |
| 15 | Add movie | Verified, with A2 metadata gap | Admin creates validated movie metadata and genres; reviews not accepted |
| 16 | Delete movie | Exempt | Dropped |
| 17 | Edit/delete promotions | Exempt | Dropped |
| 18 | Add promotion bonus | Implemented; live email blocked | Create/list and atomic subscriber campaign enqueue tested |
| 19 | Send existing promotion bonus | Not implemented separately | Emails send on creation; no resend-existing action |
| 20 | Delete existing promotion | Exempt | Dropped; no deletion API/UI, so emailed promotions cannot be deleted through the application |
| 21 | Manage users | Exempt | Dropped; portal tile is informational, not user management |
| 22 (schedule) | Schedule movie show | Verified | Available-room query, future show validation and database overlap exclusion tested |
| 22 (prices) | Edit movie prices | Exempt | Dropped; database pricing exists, admin price-edit UI does not |
| 23 | Select seats and ages | Verified | Graphical seats, Adult/Child/Senior ticket quantities and matching counts; server validates seats and ticket types |
| 24 | Display total | Verified | Subtotal, tax, booking fee and total shown before confirmation and in order details |
| 25 | Payment information | Verified for simulator | Optional registration card, profile card management, saved-card and new-card checkout tested; three-card limit and ownership enforced |
| 26 | Calculate total | Verified within final scope | Server-derived ticket prices, rounded tax and fee; client subtotal ignored; discounts exempt because promotion application dropped |
| 27 | Order confirmation email | Blocked live; implementation verified | Booking/receipt enqueue transaction and captured receipt pass; actual SMTP authentication fails |
| 28 | Verification email | Blocked live; implementation verified | Verification token and captured-email browser flow pass; actual SMTP authentication fails |
| 29 | Recommendation integration | Verified | Real local Ollama model, authenticated API and recommendation link navigation passed; favorites/history used; preference changes invalidate cache |

## Full specification cross-reference

A/B/etc. row numbers below follow the requirement order in the supplied document.

| Specification item | Assessment |
| --- | --- |
| Problem statement: single theater, multiple halls, age-category prices | Implemented: singleton theater constraint, showrooms/seats and three ticket categories |
| A1 add/update/delete movies | Add implemented; update/delete explicitly dropped |
| A2 record movie metadata including reviews | Partial: title/category/cast/director/producer/synopsis/image/video/rating/dates/times recorded; reviews schema-only |
| A3 ticket prices, booking fees, offers | Prices/fees stored and used; admin changes/checkout promotions excluded from required final scope |
| A4 user/admin management | Exempt from final admin scope; CLI promotes existing verified accounts, but no full admin management workflow |
| A5 opted-in promotional communications | Creation campaign implemented/tested; current SMTP blocker and separate resend omission noted above |
| A6 real-time statistics | Not implemented; excluded under the user's instruction that no additional admin requirements apply to final demo |
| B1 registration fields | Implemented and tested |
| B2 optional address/payment; one address, maximum three cards | Implemented and tested, including concurrent card limits |
| B3 verified registration | Implemented and tested with captured email; blocked live by SMTP |
| B4 secure forgot password | Implemented and tested with captured email; blocked live by SMTP |
| B5 profile/password/preferences/subscription | Implemented; email read-only rule fits the spec's allowance for sensitive-field rules |
| C1 browse movie information | Implemented, subject to A2 review gap |
| C2 now-playing and coming-soon home sections | Implemented and tested |
| C3 title/category/show-date search/filter | Implemented and tested; date matches scheduled future screenings in Eastern Time |
| C4 movie/show/quantity/age/graphical-seat selection | Implemented and tested |
| D1 authenticated checkout/payment | Enforced by API middleware; anonymous/admin misuse rejected for customer checkout |
| D2 secure checkout supporting saved payment | Demo workflow implemented; real processing not implemented, transport qualification noted |
| D3 apply valid promotion | Explicitly dropped |
| D4 persist booking/ticket/seat/title/date/time/payment reference | Implemented: identity booking/ticket IDs, relational seats, snapshots and payment reference. References are simulated, not bank IDs |
| D5 totals including tax/fee/discount | Ticket/tax/fee implemented; promotion discount exempt |
| D6 order history | Implemented and tested |
| D7 cancellation/refund | Explicitly dropped, originally low priority |
| E1/E2 independent favorites list and management | Implemented without purchase prerequisite; add/remove/view/ownership tested |
| E3 recommendations | Implemented with local AI and clearly labeled fallback |
| E4 favorites/preferences/activity basis | Favorite IDs and deduplicated booked movie IDs used; no requirement to use all three possible sources |
| E5 separate component and interface | `RecommendationService.recommend(customerId)` and provider `rank(catalog, preferences)` are separate service interfaces; local model is a separate process |
| E6 no personal/payment/raw transactions shared with external services | AI prompts contain catalog and summarized movie IDs only; provider endpoints restricted to loopback; no external AI request configured |
| F1 multi-user/concurrency | Transaction locks, unique active-seat constraint, idempotency, account concurrency tests support it; full load behavior not proven |
| F2 authentication/authorization | Implemented and tested across roles and ownership |
| F3 sensitive data security | Passwords salted/hashed with scrypt; cards/outbox encrypted with AES-GCM; current transport gaps prevent an unconditional security-complete verdict |
| F4 usable authorized UI | Labeled forms, errors/retries, mobile checks and protected routes implemented; no formal usability study |
| F5 common web browsers | Chrome verified; Safari/Firefox unverified, not known failures |
| F6 persistent store | PostgreSQL/Supabase implemented and working |
| F7 object-oriented approach | Class-based CheckoutFacade, payment adapter, recommendation base/subclass and provider adapter; rest uses standard JS functions/components |
| F8 separation of concerns / MVC or equivalent hybrid | Hybrid layering is present. React → Express controllers → checkout/recommendation services → PostgreSQL/mail/provider. Legacy controllers still contain SQL; do not claim pure MVC or a separate repository layer everywhere |
| F9 accepted standards | HTTP/JSON, relational SQL, browser forms, standard crypto/TLS libraries; no standards certification claimed |

The supplied spec requires **title/category/show-date** search/filtering. It does not
require rating-based filtering, parsing free-form natural language, a particular AI
vendor, a remote cloud API, or a particular payment processor.

## Design-pattern and architecture marks

- **Facade:** `backend/checkout/facade.js:16`, a single application interface coordinates
  holds, payment validation/simulation, booking/tickets and email enqueueing.
- **Adapter:** `backend/recommendations/service.js:2`, provider-specific chat request and
  response become catalog IDs; `DemoPaymentAdapter` is a second adapter example.
- **Factory Method:** `RecommendationService.createProvider()` at line 32 is overridden
  by `OllamaRecommendationService.createProvider()` at line 73. Provider creation varies
  while the base workflow stays shared. It is a real override, not just a factory label.
- **Architecture:** present this as a hybrid layered architecture, allowed by F8.
  Do not say that database SQL is completely isolated from HTTP controllers.

There is code evidence for the required three patterns including Facade and for the
architecture requirement. The separate 10%/20% awards depend on showing and explaining
that code during the demo, not merely having these class names.

## Fresh verification results

Executed during this audit:

- `npm test --prefix backend`: **24 passed** (real isolated PostgreSQL schemas).
- `npm test --prefix frontend`: **12 passed** (Chrome + real isolated database, captured email).
- `npm run test:ui --prefix frontend`: **6 passed** (mocked failure and refresh cases).
- `npm run test:ai --prefix frontend`: **1 passed** (actual local model and authenticated browser).
- Browser suites build the production frontend successfully.
- `git diff --check`: passed.
- `npm run demo:check --prefix backend`: database and live AI passed, **SMTP failed**.
- SMTP-only retry: **535 EAUTH / AUTH PLAIN**, no message sent.

The test suites use disposable schemas and did not alter the live demo catalog.
Passing tests verify covered behavior, not every specification sentence. No live
inbox delivery, cross-browser certification, or load-test guarantee is implied.

## Final-demo actions

1. Resolve SMTP authentication and prove registration/reset/order receipt delivery to
   an inbox the team controls. This is the immediate demo blocker.
2. Add usable recording/display of the review metadata, or get explicit confirmation
   that this A2 detail is waived. A table alone is weak evidence of completion.
3. Confirm that labeled simulated payment satisfies the instructor's demo expectations.
4. Configure database certificate validation; use HTTPS for a deployed demonstration.
5. Present the three pattern classes and hybrid architecture clearly, and keep dropped
   items out of the mandatory-feature checklist.

The audit cannot assign a guaranteed grade or decide unspecified instructor policy.
The defensible claim is: **core final flows implemented and tested, with the specific
live/configuration and specification gaps above still requiring attention.**
