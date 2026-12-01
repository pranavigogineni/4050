> December 1 update: SMTP authentication passes after the credential correction; database and live local AI checks also pass. The full specification has now been audited. See [FINAL_REQUIREMENTS_AUDIT.md](FINAL_REQUIREMENTS_AUDIT.md) for coverage and remaining qualifications. Actual inbox receipt still needs verification.

# Final demo readiness

The final scope includes customer booking/checkout, AI recommendations, three design
patterns, architecture, usability and security. No additional admin features or
promotion work is required. Existing earlier features are retained.

## Setup and external dependencies

Use the README install/build/start commands. No new schema migration is needed:
the existing selections, bookings, tickets and encrypted email outbox are reused.
Run the seed before rehearsal to ensure upcoming shows exist. Set SMTP to a sender
and inbox the team controls; queueing a message is not evidence of inbox delivery.

Recommendations run locally through Ollama's chat API with `qwen3:0.6b`.
Install Ollama from its official distribution or Homebrew (`brew install ollama`).
Run these commands in separate terminals:

```sh
npm run ai:start --prefix backend
# Once the local server is running, download the model once:
npm run ai:pull --prefix backend
```

Set `AI_MODEL=qwen3:0.6b` and `AI_BASE_URL=http://127.0.0.1:11434` in
`backend/.env`, then restart CineMax. The launcher binds only to loopback, disables
cloud features with `OLLAMA_NO_CLOUD=1`, and stores model files in `.local-ai/`
(excluded from Git and the source archive). No account or API key is required.
Downloading the software/model requires Internet; inference stays on this computer.
Do not replace the launcher with a cloud-enabled service configuration.

The adapter permits only literal loopback addresses and the approved model, rejects
redirects, bounds response tokens, and validates generated IDs against the catalog.
The model receives movie titles/genres and favorite/booked movie IDs, never names,
email, passwords or payment details. Responses are cached for one minute per user and preference snapshot,
including concurrent requests. Favorite changes refresh displayed picks automatically;
changed favorites or booking history bypass the old cache. Timeout/provider errors give labeled catalog
suggestions rather than falsely claiming AI output. Run `npm run demo:check --prefix
backend` before the demo for database, SMTP and live AI checks; it sends no emails.

The instructor's project document and linked demo schedule were not supplied.
The user approved local Ollama; any class-specific model rules still need checking. This guide
does not claim compliance with unspecified model/provider requirements.

Payments use a classroom simulator. A real payment gateway is not configured.
Use `4242424242424242` for acceptance, `4000000000000002` for a decline, a future
expiration month, and `Demo Viewer` as the holder. Never use real cards for rehearsal.
New checkout cards are validated but not saved. Existing saved cards are displayed
masked and checked for ownership/expiration; their numbers stay server-side.

## Presenter sequence and prepared data

Assign actual teammates to presenters A/B/C and confirm the instructor's time limit.
Target a 10-minute rehearsal, adjusted to that limit. Each presenter turns their
camera on before starting. Prepare two verified customer accounts in separate
browser profiles, one with a saved test card and one without, plus an admin account.
Store credentials in the team's password manager, never in this document. Bookmark
a future show, prepare an inbox tab, and record the selected date/showroom/seats
before the demo. Do not inspect the database to discover test data live.

| Presenter / time | Customer-focused demonstration | Expected result |
| --- | --- | --- |
| A / 0–3 min | Browse, title search + genre filter, movie detail/trailer, dated showtime, ticket categories and matching seats; sign in if needed | Draft survives login, unavailable seats disabled, summary shows seats and prices |
| A / 3–5 min | Confirm order email; show saved masked card, timer, tax and fee; complete demo purchase | Persistent confirmation and order number; real confirmation email arrives in prepared inbox |
| B / 5–7 min | Open My orders, reload an order, use a second customer with no saved card and enter the test card | Persistent customer-specific history and new-card checkout |
| B / 7–8 min | Favorite a film, request recommendations, open a recommended film | AI label and catalog links; explain favorites/history and the new-user path |
| C / 8–10 min | Trace architecture and patterns below; show prepared fault cases | Clear code evidence, security and usability explanation |

Handoff sentences: A: “The booking is confirmed; B will show how customers find it
again and plan their next visit.” B: “C will show how we keep those bookings
consistent and recommendations isolated from private account data.”

## Alternative and fault paths

| Test | Expected outcome |
| --- | --- |
| Search nonsense / remove genre | Empty-state guidance / catalog returns |
| Select two seats but one ticket | Checkout button disabled |
| Customer A reaches payment; B selects those seats in another profile | Holds unavailable; stale requests receive conflict, no booking |
| Refresh payment | Same hold deadline; refresh does not extend it |
| Wait five minutes at payment | Pay disabled; stale API purchase also rejected; return to seats to restart |
| Change seats then return to payment | Replaced selection invalidates an older payment tab |
| Use decline test card then acceptance card | Error preserves hold; successful retry creates one booking |
| Double-click/retry purchase after a lost response | Same order ID, one ticket set and one queued confirmation |
| Use another customer's order URL/card ID | Order not found / card rejected |
| Invalid/expired card or malformed email | Inline error; no booking committed |
| Stop AI provider, wait for cache expiry, request recommendations | Clearly labeled fallback; catalog remains usable |
| Keyboard-only / 375px viewport | Labeled fields, visible errors/focus and accessible seat controls |

## Layered architecture and code walkthrough

```mermaid
flowchart TD
  UI[React pages and components] --> HTTP[Express route controllers]
  HTTP --> Auth[Session and role middleware]
  HTTP --> Facade[CheckoutFacade]
  HTTP --> Recommendations[RecommendationService]
  Facade --> Payment[DemoPaymentAdapter]
  Facade --> DB[(PostgreSQL)]
  Facade --> Outbox[Encrypted email outbox]
  Outbox --> SMTP[Mail worker and SMTP]
  Recommendations --> Adapter[OllamaAdapter]
  Adapter --> Model[Ollama model]
  Recommendations --> DB
```

The architecture is layered: React handles presentation; Express handles transport,
validation and authorization; checkout/recommendation services handle orchestration;
PostgreSQL enforces integrity and persists state. Earlier catalog controllers still
contain SQL; this is a pragmatic layered application, not a claim of a fully separate
repository layer or strict MVC implementation.

1. **Facade** — `backend/checkout/facade.js`, `CheckoutFacade.hold/purchase/orders`.
   Controllers call a small interface instead of coordinating reservations, pricing,
   card validation, payment, ticket insertion, and mail individually.
2. **Adapter** — `backend/recommendations/service.js`, `OllamaAdapter.rank` maps chat
   requests/responses into catalog IDs. `DemoPaymentAdapter.charge` provides the
   checkout payment interface. Neither exposes provider protocol details to React.
3. **Factory Method** — `RecommendationService.compute` calls `createProvider()`;
   `OllamaRecommendationService` overrides that method to construct `OllamaAdapter`.
   Provider creation varies through subclassing while caching, profile loading,
   output mapping and fallback orchestration remain in the parent workflow.

Trace `CheckoutPage` → `/checkout/payment` → `CheckoutFacade.hold`, then
`/checkout/confirm` → `purchase` → `/orders/:id` → `OrdersPage`. Show the show-row
lock, hold deadline, unique active-seat database index, server-derived pricing,
customer-scoped queries and deterministic payment idempotency key. Booking, tickets
and encrypted email enqueue commit together; SMTP delivery retries independently.
The simulator runs inside this transaction. A real gateway would require durable
payment authorization/reconciliation and cannot simply be substituted as a network
call while claiming the same transactional guarantees.

## Verification and submission

Verified on November 30, 2026: 22 backend tests and all 12 database-backed browser
tests passed, plus five mocked failure-path browser tests. Coverage includes combined
search/genre/date filtering, authentication, profile/cards/favorites, admin creation
and scheduling, new-card and saved-card checkout, seat conflicts/expiry, duplicate
purchase retries, captured receipt delivery, persistent order history, and the
existing promotion bonus. The frontend production build also passes. A subsequent
local-AI security test verifies rejection of remote endpoints and cloud models.
The dedicated live-AI browser test also passed with the actual local model,
authenticated recommendation API and catalog links.

Supabase connectivity, SMTP authentication and live local-model inference are verified. Browser tests capture
mail locally without sending messages to sample addresses; real inbox receipt still
needs a booking addressed to an inbox your team controls. Payments remain simulated.
For requirement-by-requirement code and test evidence, see [USE_CASE_EVIDENCE.md](USE_CASE_EVIDENCE.md).

Run `npm test --prefix backend`, `npm test --prefix frontend`, and
`npm run test:ui --prefix frontend` after configuration. The database suites create
isolated `test_*` schemas. Never point them at credentials that cannot safely create
and drop those schemas.

After the demo, run `python3 scripts/package_submission.py` to refresh
`cesrepo-final.zip`. It includes source, lockfiles, tests and docs, and excludes env
secrets, dependencies, built output and captured mail. Upload the archive to eLC;
this repository task does not perform the eLC upload.
