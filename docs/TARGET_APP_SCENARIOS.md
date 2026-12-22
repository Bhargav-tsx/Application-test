# Target App Scenarios (System Under Test)

API base URL: `http://localhost:8100` (API under `/api/v1`; also `GET /health`). Interactive docs: `/docs`. Web UI: `http://localhost:5173`.
Error envelope everywhere: `{"error":{"code":"snake_case","message":"...","details":...}}`; every response carries `X-Request-ID`.

## Table of contents
- [How to point the Automation Platform at Target Shop](#how-to-point-the-automation-platform-at-target-shop)
- [Demo credentials](#demo-credentials-seeded-demo-only)
- [API scenarios](#api-scenarios)
- [Known defects](#known-defects)
- [UI scenarios](#ui-scenarios)
  - [Global behaviour](#global-behaviour) · [Pages](#pages) · [Boundary values summary](#boundary-values-summary) · [Fixed contract](#fixed-contract)

## How to point the Automation Platform at Target Shop
1. Start both servers from the repo root: `npm run dev:all` (or `npm run dev:api` and `npm run dev:web` separately). See `docs\PROJECT_RUNBOOK.md`.
2. Base URLs:
   - API tests / load tests: `http://localhost:8100` (endpoints under `/api/v1`; `GET /health` also at root).
   - UI / browser tests: `http://localhost:5173`. The frontend calls the API at `VITE_API_URL` (default `http://localhost:8100/api/v1`). CORS allows `http://localhost:5173`, `http://127.0.0.1:5173` (vite dev) and `http://localhost:4173`, `http://127.0.0.1:4173` (vite preview); extra origins can be added via the comma-separated env var `CORS_ORIGINS` (extends the defaults; `*` ignored). Exposed headers: X-Request-ID, ETag, Retry-After, Content-Disposition, X-RateLimit-Limit/Remaining/Reset, Location, X-Simulated-Status.
3. Hash routes: the UI uses hash routing, so navigate to `http://localhost:5173/#/<route>` (e.g. `/#/login`, `/#/products?q=phone&sort=-price`, `/#/products/5`, `/#/cart`, `/#/checkout`, `/#/orders`, `/#/admin`, `/#/upload`, `/#/jobs`, `/#/dynamic-ui`, `/#/iframe-host`, `/#/downloads`, `/#/network-errors`). Filters live in the hash query string. Auth token is in `localStorage["ts_token"]`; to skip UI login, log in via the API and set that key.
4. Reset between runs: call `POST /api/v1/admin/reset` before every run/suite (reseeds data, clears lockouts, jobs, uploads, defects, rate-limit/flaky counters). `/admin/reset` and `/admin/seed-info` are intentionally unauthenticated for test isolation; they hold only demo data. State is shared by all clients, so do not run suites in parallel against one backend. Also clear browser localStorage (or use a fresh context) so a stale token does not leak between runs.
5. Defects: enable (admin token) with `POST /api/v1/admin/defects`, e.g. `{"enabled":true,"defects":["sort_broken"]}`; omit `defects` to affect all. `GET /api/v1/admin/defects` lists state. Reset turns all off. The Admin page (`#/admin`) offers the same toggles.
6. Selector conventions: use `data-testid` (`getByTestId`). Names are kebab-case; per-item ids append the key, e.g. `product-card-{id}`, `cart-qty-{productId}`, `order-row-{id}`, `user-row-{username}`, `job-status-{id}`. Form errors are `<field-testid>-error` (role=alert, input gets `aria-invalid`). Toasts are `toast` (role=status, `data-type`). Every page sets `document.title` to `"<Page> – Target Shop"`. Prefer roles/labels where noted; dynamic element ids (`dynamic-id-element`) change on purpose, so never select by `id`.
7. Load-test safe endpoints (idempotent, no stock or storage side effects): `GET /health`, `GET /products` (and `/products/{id}`, `/products/categories`), `GET /echo`, `GET /random-json?seed=`, `GET /status/{code}`, `GET /delay/{ms}` (capped at 10000 ms), `GET /large?kb=` (<=10240), `GET /content/*`, `GET /flaky?fail_rate=&seed=` (deterministic failures). `GET /limited` is meant to return 429 after 5 requests per 10 s per client (vary `X-Client-Id`). The backend is a single in-memory process: keep ramp-ups modest. Avoid in load tests: `POST /admin/reset` (wipes shared state), `POST /orders` (consumes stock), `POST /upload` and `POST /jobs` (accumulate state), repeated bad logins (lock accounts), and the defect toggles. Reset afterwards.

## Demo credentials (seeded, demo-only)
| Username | Password | Role | Note |
|---|---|---|---|
| admin | Admin123! | admin | |
| user | User123! | user | |
| disabled | Disabled123! | user | login -> 403 `account_disabled` |

Seed data: 30 products (`SKU-0001`..`SKU-0030`, ids 1-30, 5 categories: Electronics, Books, Clothing, Home, Sports); 6 orders: #1 user pending, #2 user paid, #3 user shipped, #4 admin delivered, #5 user cancelled, #6 admin pending.

## API scenarios
| Endpoint | Scenario | Expected result | Status |
|---|---|---|---|
| GET /health, /api/v1/health | health | `{status:"ok",version,uptime_s}` | 200 |
| POST /admin/reset | reseed all data; existing tokens are kept only if their user id exists after reseed (seed ids 1=admin, 2=user, 3=disabled are deterministic) and the user is enabled, so a logged-in admin stays logged in; tokens of users created later or of disabled users are dropped | `{status:"reset"}` | 200 |
| GET /admin/seed-info | demo users/counts/SKUs | JSON | 200 |
| GET/POST /admin/defects | no token / user token / admin token | error / error / state | 401 / 403 / 200 |
| POST /admin/defects | unknown defect name | validation_error | 422 |
| POST /auth/login | valid creds (`expires_in` 1..3600, default 3600) | token, `token_type:bearer`, user | 200 |
| POST /auth/login | bad creds / missing fields / expires_in 0 | invalid_credentials / validation_error | 401 / 422 |
| POST /auth/login | 5 consecutive bad attempts then any attempt for that user | `account_locked` (cleared on success/reset) | 423 |
| POST /auth/login | disabled user | `account_disabled` | 403 |
| GET /auth/me | valid / expired / revoked or invalid / missing token | user / `token_expired` / `invalid_token` / `unauthorized` | 200 / 401 |
| POST /auth/logout | valid token (then reuse) | revoked; reuse -> 401 | 204 |
| GET /products | paging `page,page_size(<=100)`, `sort` (name,price,created_at,stock,sku; `-` desc), `q,category,min_price,max_price` | `{items,total,page,page_size,total_pages}` | 200 |
| GET /products | `page_size=101`, `page=0`, `sort=bogus` | validation_error | 422 |
| GET /products/categories | list | `{items:[...]}` | 200 |
| GET /products/{id} | exists / missing | product + `ETag: "<id>-<version>"` / not_found | 200 / 404 |
| POST /products | auth (user or admin), valid | product, `Location`, `ETag` | 201 |
| POST /products | no token / duplicate SKU / invalid | 401 / `duplicate_sku` / validation_error | 401 / 409 / 422 |
| PUT, PATCH /products/{id} | valid (version++), optional `If-Match` | updated product + new ETag | 200 |
| PUT, PATCH, DELETE | `If-Match` mismatch | `precondition_failed` | 412 |
| DELETE /products/{id} | admin / user / missing | 204 / 403 / 404 | |
| GET/POST/PATCH/DELETE /cart, /cart/items | add (qty 1..99, merges, total <=99), set, remove, clear | cart `{items,count,total}` | 201/200/204 |
| cart | qty 0 or >99, unknown product, item not in cart | 422 / 404 / 404 | |
| POST /orders | items or cart, valid shipping (`postal_code` 5 digits, 2-letter country), `payment_method` card/cod/invoice | order `pending`, stock decremented, cart cleared | 201 |
| POST /orders | bad body / unknown product / insufficient stock (`insufficient_stock`) / country `XX` | 422 / 404 / 409 / 500 generic `internal_error` | |
| GET /orders | own (admin: all), `status,page,page_size` | paged | 200 |
| GET /orders/{id} | own / other user's (non-admin) / missing | 200 / 403 / 404 | |
| POST /orders/{id}/transition `{to}` | pending->paid->shipped->delivered; cancel from pending/paid (stock restored) | order | 200 |
| transition | illegal (e.g. shipped->cancelled) | `illegal_transition`, `details.allowed` | 409 |
| transition | user to shipped/delivered, non-owner | 403 | 403 |
| POST /orders/{id}/cancel | owner/admin | cancelled | 200 / 409 |
| /users (admin) | list, create, get, disable, enable | 200/201 | |
| /users | duplicate username / invalid / non-admin / missing | 409 / 422 / 403 / 404 | |
| (disabled user's existing token) | any authed call | `account_disabled` | 403 |
| GET /status/{code} | 100..599 (204/304 no body; 1xx simulated as 200 + `X-Simulated-Status`, since 1xx cannot be a final HTTP response); outside range | `{status}` / validation_error | code / 422 |
| GET /delay/{ms} | capped at 10000; negative | `{requested_ms,delayed_ms,capped}` / 422 | 200 / 422 |
| ANY /echo | method, headers (authorization/cookie/set-cookie/x-api-key/proxy-authorization `[redacted]`), query, body, json, content_type | JSON | 200 |
| GET /flaky?fail_rate=&seed= | call n (per seed, reset by /admin/reset) fails iff `Random(f"{seed}:{n}").random() < fail_rate` | `{status:ok}` / `flaky_failure` | 200 / 500 |
| GET /large?kb= | 1..10240 KB text/plain | body | 200 / 422 |
| GET /random-json?seed= | same seed => identical JSON | JSON | 200 |
| GET /limited | 5 requests per 10 s per client (`X-Client-Id` header or IP); `X-RateLimit-Limit/Remaining/Reset`; 6th | `rate_limited` + `Retry-After` | 200 / 429 |
| POST /upload | multipart `file`; png/jpeg/pdf/txt/csv (content-type AND extension) | `{id,name,size,content_type,sha256}` | 201 |
| POST /upload | >1 MB / wrong type or ext / no file | 413 / 415 / 422 | |
| GET /upload | list | | 200 |
| GET /download/{name} | uploaded file or sample.txt, sample.csv, report.pdf (`Content-Disposition: attachment`); other | file / 404 | 200 / 404 |
| GET /redirect/{n}?code= | n 1..10 chain (code 301/302/307/308) ending at `/api/v1/health` | `Location` | code / 422 |
| GET /cookies/set?name=&value=&httponly= | `httponly` default true | Set-Cookie | 200 |
| GET /cookies, /cookies/clear | read / expire all | JSON | 200 |
| GET /content/{csv,xml,json,html,text} | proper content types | | 200 |
| POST /jobs `{type: report|export|fail, duration_s 1..30 (default 5)}` | submit | `{id,status:"queued"}` + `Location` | 202 |
| GET /jobs/{id} | by elapsed time: queued (first 0.5 s) -> running (progress 0..100 linear) -> completed (result) / failed (type `fail`, `error`) | job | 200 / 404 |
| GET /jobs?status= | list | | 200 / 422 |
| POST /jobs/{id}/cancel | active / already finished or cancelled | cancelled / `job_finished` | 200 / 409 |
| anything | unknown path / wrong method | not_found / method_not_allowed envelope | 404 / 405 |

## Known defects
All off by default and after every reset. Toggle with `POST /api/v1/admin/defects` (admin token).

| Defect | Endpoint / trigger | Normal behaviour | Defective behaviour |
|---|---|---|---|
| `wrong_status_create` | POST /products valid body | 201 | 200 |
| `slow_products` | GET /products | fast | +2 s delay |
| `missing_validation` | POST /products with `price:-5` or `name:""` | 422 | 201, accepted (sku etc. still validated) |
| `error_leak` | POST /orders with `shipping.country:"XX"` (always 500); 422 on /orders | generic `internal_error`, `details:null`; 422 has only `errors` | `details` has exception, traceback, internal file paths; 422 gets `details.debug` |
| `sort_broken` | GET /products?sort=price or -price | numeric | lexicographic string order |
| `pagination_off_by_one` | GET /products?page=2 | continues after page 1 | page>=2 repeats last item of previous page; `total_pages` is +1 |
| `idor_orders` | GET /orders/{id} as non-owner | 403 | 200 with other user's order |
| `security_headers_missing` | every response | `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Cache-Control: no-store` on /auth/* | those headers removed |
| `login_no_lockout` | POST /auth/login x6+ bad | 423 after 5 | never locks |
| `xss_reflect` | GET /echo-html?name=`<script>..` | HTML-escaped | reflected unescaped in text/html |

Note: a `cors_wildcard` defect is not implemented (CORS stays restricted to the configured origins).

## Design system notes

The frontend was redesigned (tokens, light/dark theme, sidebar shell, command palette). The testability contract is unchanged; additions only. Not runtime-verified (Runtime Tester owns that).

- **Layout**: sidebar (`nav`, `sidebar`) + top bar. All existing `nav-*` testids/hash routes are unchanged. `cart-badge` now sits beside the Cart link (still only when logged in). `nav-user`/`nav-logout`/`nav-login` are in the sidebar footer.
- **Mobile (<900px)**: the sidebar becomes a drawer that is hidden until opened. Automation at narrow viewports must first click `menu-toggle` (aria-label "Open navigation"; `aria-expanded`); `nav-close` / Esc / scrim / choosing a link closes it. At >=900px nothing extra is needed. Drawer semantics: while closed on mobile the `sidebar` is `inert` (and `visibility:hidden`); while open on mobile it gets `role="dialog" aria-modal="true" aria-label="Navigation menu"`, focus moves to `nav-close`, Tab/Shift+Tab are trapped inside, the rest of the app is `inert`, and Esc/`nav-close`/scrim return focus to `menu-toggle` (choosing a link moves focus to `#main`). On desktop the sidebar is a plain `<nav>` landmark with no dialog role. The `nav` testid and `aria-label="Main navigation"` are unchanged.
- **Active nav link**: shown with a static tint plus an inset accent bar (CSS only, class `active` unchanged); there is no animated pill/layout animation. The `motion` dependency was removed (it was only used for that pill), which also shrinks the bundle (~450 kB JS vs the earlier ~546 kB).
- **Theme**: `theme-toggle` (aria-label "Toggle dark theme", `aria-pressed`). Stored in `localStorage["ts_theme"]` (`light`|`dark`), otherwise follows `prefers-color-scheme`; applied as `<html data-theme>` before first paint.
- **Command palette**: Ctrl/Cmd+K or `command-trigger` (aria-label "Open command palette"). `command-palette` (dialog), `command-input`, items `command-item-<route>` (`home`, `products`, `cart`, `orders`, `admin`, `upload`, `jobs`, `dynamic-ui`, `iframe-host`, `downloads`, `network-errors`, plus `login` / `logout` / `theme` / `motion`). Esc closes.
- **Reduced motion**: honours the OS `prefers-reduced-motion`, and can be forced with `?reduceMotion` (also `#/route?reduceMotion`; `=0|false|off` disables), `localStorage["ts_reduce_motion"]="1"`, or `<html data-reduce-motion="true">`. Forced mode and the OS setting behave identically: all CSS animations and transitions are disabled (`animation: none`, `transition: none`, `--dur-*` = 0.01 ms, no movement/scale). The pre-paint script in `index.html` parses `?reduceMotion` independently of localStorage and falls back to `prefers-color-scheme` for the theme, so blocked storage cannot break either; the preference/auth-token code also tolerates blocked storage (token kept in memory for that page load). Recommended for automation runs.
- **Toasts**: still the custom `toast-region` / `toast` (role=status, `data-type`) / `toast-close`, removed at 3000 ms, with an enter animation only (no exit delay). sonner was evaluated and not used because its exit delay and own markup would break these selectors.
- **Modals** (`modal`, `confirm-dialog*`): unchanged behaviour (role=dialog/alertdialog, aria-modal, focus trap, Esc), restyled with an enter animation only.
- **Loading** keeps `role=status`, its testid and "Loading…" text; an aria-hidden skeleton is added. Tables are wrapped in a scrollable `.table-wrap` (no new tab stops). Jobs progress bar uses `transform: scaleX()` with a 250 ms ease-out transition; `aria-valuenow` is unchanged. UI transitions animate only transform/opacity, plus colour/border-colour changes of <=150 ms on hover/focus; no `transition: all`, no box-shadow transitions. The jobs form has `noValidate`, so a duration of 0, -1, empty or >30 shows `job-form-error` instead of being blocked by the browser's native tooltip.
- **Double-click safety**: add-to-cart (Products) and Jobs create ignore a second submit while one request is in flight.
- `@number-flow/react` was evaluated and not kept: its custom element throws in jsdom and would risk text assertions.

## UI scenarios

Written by the Frontend Engineer from the code. **Not runtime-verified** (Runtime Tester owns that).
Web: http://localhost:5173 (hash routes, e.g. `/#/products`). API: `VITE_API_URL` (default `http://localhost:8100/api/v1`).
Token: `localStorage["ts_token"]`. Every page sets `document.title` to `"<Page> – Target Shop"`.
Selectors are `data-testid` unless noted. Error text comes from the API envelope `error.message`.

### Global behaviour

| Area | Scenario | Expected |
|---|---|---|
| Nav (`nav`) | Links: `nav-home/products/cart/orders/admin/upload/jobs/dynamic-ui/iframe-host/downloads/network-errors`; `nav-login` when logged out | Active link has class `active`. Hidden on `#/iframe-embed` |
| Nav | Logged in | `cart-badge` (role=status, aria-label "Cart items: N") = sum of quantities; `nav-user` = "username (role)"; `nav-logout` clears token, shows `nav-login` |
| Skip link | Tab first on any page | "Skip to content" focuses `<main id="main">` |
| 401 anywhere (with token) | Any API call returns 401 | Token cleared, toast "Session expired" (`toast`, role=status), redirect to `#/login` |
| Toast | Any toast | `toast` role=status, `toast-close` button; auto-dismiss at 3000 ms; types via `data-type` success/error/info |
| ErrorBoundary | Render error | `error-boundary` role=alert + `error-boundary-reset` |
| Unknown route | `#/nope` | `not-found` "404 – Page not found", `not-found-home` link; title "Page not found – Target Shop" |

### Pages

| Route | Scenario | Expected result |
|---|---|---|
| `#/` | Home | h1 "Welcome to Target Shop"; cards `home-link-<route>` |
| `#/login` | Valid login admin/Admin123! | token stored, redirect to `from` or `#/products`, `nav-logout` visible |
| `#/login` | Empty submit | `login-username-error` "Username is required", `login-password-error` "Password is required" (role=alert, `aria-invalid=true`), no API call |
| `#/login` | Wrong password (401) / locked (423) / disabled (403) / invalid payload (422) | `login-error` (role=alert) shows envelope message; no token stored |
| `#/login` | `login-expires` = 5 (min 1) | request body includes `expires_in: 5`; later API call after expiry -> 401 -> "Session expired" flow. Non-positive value -> `login-expires-error` |
| `#/login` | Keyboard | Tab order username → password → expires → submit; Enter submits |
| `#/products` | Initial load | `products-skeleton` (aria-busy) then `product-list` with `product-card-{id}`, `product-link-{id}`, `product-price-{id}`, `add-to-cart-{id}` (disabled if stock 0) |
| `#/products` | Search | `product-search`, 300 ms debounce, writes `?q=`; page resets |
| `#/products` | Filters | `product-category`, `product-min-price`, `product-max-price`, `product-sort` (values name,-name,price,-price,created_at,-created_at,stock,-stock,sku) -> hash query `category,min_price,max_price,sort`. Reload keeps filters |
| `#/products` | Pagination | `pagination-prev` disabled on page 1, `pagination-next` disabled on last page, `pagination-info` "Page X of Y", `page-size` 6/12/24 (default 12). Empty results still show "Page 1 of 1" |
| `#/products` | Nav link, no query | Clicking the products nav link (bare `#/products`) resets all filters (q, category, price, sort, page) |
| `#/products` | No results | `products-empty` "No products found" |
| `#/products` | API error | `products-error` (role=alert) with message + `products-error-retry` |
| `#/products` | Add to cart unauth | redirect to `#/login` (returns to products after login) |
| `#/products` | Add to cart authed | toast "<name> added to cart", `cart-badge` increments |
| `#/products/:id` | Detail | `product-name`, `product-sku`, `product-price`, `product-stock`, `back-to-products` |
| `#/products/:id` | Quantity boundaries | `product-qty`: 0 → error "at least 1"; 1 ok; 99 ok; 100 → "at most 99"; empty → "required"; `1.5` → "whole number". `add-to-cart` disabled while invalid |
| `#/products/:id` | Unknown id (404) | `product-not-found`, title "Product not found – Target Shop" |
| `#/products/:id` | Admin only | `edit-product` → form (`edit-name/price/stock`, `edit-save`, `edit-cancel`; PATCH with `If-Match` when ETag present); `delete-product` → `confirm-dialog` (role=alertdialog; `confirm-dialog-confirm` / `-cancel`; Esc cancels) → DELETE, toast, redirect to products. Non-admin: controls absent |
| `#/cart` | Not logged in | redirect to login |
| `#/cart` | Empty | `cart-empty` |
| `#/cart` | Items | row `cart-item-{pid}`, `cart-qty-{pid}`, `cart-inc-{pid}` (disabled at 99), `cart-dec-{pid}` (disabled at 1), `cart-subtotal-{pid}`, `cart-remove-{pid}`, `cart-total`, `cart-clear`, `cart-checkout` |
| `#/checkout` | Step 1 validation | `checkout-full-name` (required, trimmed 2–60: 1 ✗, 2 ✓, 60 ✓, 61 ✗), `checkout-email` (x@y.z format), `checkout-address` required, `checkout-city` required, `checkout-postal-code` exactly 5 digits (4 ✗, 5 ✓, 6 ✗, `12a45` ✗), `checkout-country` select (US, GB, DE, IN, XX). Errors `<testid>-error` (role=alert) appear after touch/blur; inputs get `aria-invalid`. `checkout-next` disabled until all valid |
| `#/checkout` | Step 2 | radios `payment-card` (default) / `payment-cod` / `payment-invoice`; `checkout-terms` checkbox; `checkout-next` disabled until terms checked; `checkout-back` |
| `#/checkout` | Step 3 | `review-summary`, `review-payment`, `review-total`; `checkout-submit` |
| `#/checkout` | Success | `order-success` (role=status) with `order-id`, `view-order` link; cart badge → 0 |
| `#/checkout` | Country XX (server error) / other 4xx/5xx | `checkout-error` (role=alert) shows message; stays on step 3 |
| `#/checkout` | Empty cart | `checkout-empty` |
| `#/orders` | List | `order-status-filter` (pending, paid, shipped, delivered, cancelled → `?status=`), `orders-table`, `order-row-{id}`, `order-link-{id}`, pagination (10/page, `pagination-*`), `orders-empty` "No orders found", `orders-error` |
| `#/orders/:id` | Detail | `order-status`, `order-items`, `order-total`, `order-shipping` |
| `#/orders/:id` | Actions | `order-pay` (enabled only when pending), `order-cancel` (pending/paid), `order-ship` (admin only rendered; enabled only when paid), `order-deliver` (admin only; enabled only when shipped). Illegal transition → 409 → error toast with envelope message, page reloads state |
| `#/orders/:id` | Unknown id | `order-not-found` |
| `#/admin` | Unauthenticated | redirect to login |
| `#/admin` | Non-admin | `access-denied` (role=alert) "Access denied" 403 view, title "Access denied – Target Shop" |
| `#/admin` | Admin users | `users-table`, `user-row-{username}`, `user-toggle-{username}` (Disable/Enable); create form `new-username`, `new-password`, `new-role`, `create-user-submit`, error `create-user-error` |
| `#/admin` | Defects | `defects-panel`; checkboxes `defect-{name}`; `defects-apply` POSTs `{enabled, defects:[...]}` in up to two calls (enable newly checked, disable newly unchecked); `reset-data` → confirm dialog → POST `/admin/reset` |
| `#/upload` | Upload | `upload-input`, `upload-hint` (max 1 MB; png/jpeg/pdf/txt/csv — hint only, server enforces), `upload-selected`, `upload-submit` (disabled with no file), success `upload-result`, failure `upload-error` "(413|415) message" (role=alert). List `upload-list`, `upload-item-{uid}`, `download-link-{uid}`; `upload-empty`. Note: uid = backend upload id if present, else `{name}-{index}`, so duplicate file names get unique ids |
| `#/jobs` | Create | `job-type` (report/export/fail), `job-duration` (1-30 else `job-form-error`), `job-create` |
| `#/jobs` | Progress | `jobs-table`, `job-row-{id}`, `job-status-{id}`, `job-progress-{id}` role=progressbar with `aria-valuenow` 0–100; polled every 1 s while any job is queued/running; `job-cancel-{id}` enabled only for queued/running |
| `#/dynamic-ui` | Tabs | role=tablist; `tab-profile/billing/security`, panels `tabpanel-*` (`hidden` when inactive). Keyboard: ←/→ move + select, Home/End; roving tabindex |
| `#/dynamic-ui` | Modal | `open-modal` → role=dialog `modal` (aria-modal, labelled). Focus moves to first control (`modal-input`); Tab/Shift+Tab wrap inside; Esc or `modal-close` closes and returns focus to `open-modal`; `dialog-outcome` "Modal closed" |
| `#/dynamic-ui` | Confirm | `open-confirm` → `confirm-dialog` (alertdialog); `dialog-outcome` "Confirmed"/"Cancelled" |
| `#/dynamic-ui` | Native dialogs | `native-alert`, `native-confirm`, `native-prompt`; result in `native-result` ("confirm: true/false", "prompt: <text or null>") |
| `#/dynamic-ui` | Toasts | `toast-success`, `toast-error`, `toast-info`; vanish after 3 s |
| `#/dynamic-ui` | Controls | `dropdown` + `dropdown-value`; `check-red/green/blue` + `checks-value`; `radio-s/m/l`; `toggle-switch` (role=switch, aria-checked); `autocomplete-input` (role=combobox; type "ap" → `autocomplete-list` options `autocomplete-option-apple/apricot`; ↓/↑/Enter/Esc) |
| `#/dynamic-ui` | Visibility / ids | `toggle-visibility` toggles `hidden` on `visibility-target` (stays in DOM); `regenerate-id` changes id of `dynamic-id-element` (`dyn-<random>`) |
| `#/dynamic-ui` | Mouse | `dblclick-target` → `dblclick-result` "Double-clicked!"; `rightclick-target` (contextmenu) → `rightclick-result` "Right-clicked!"; `hover-menu-trigger` hover/focus shows `hover-menu` (items `hover-menu-item-1/2`); `tooltip-trigger` hover/focus shows `tooltip` (role=tooltip) |
| `#/dynamic-ui` | DnD list | `dnd-item-{alpha,beta,gamma,delta}` draggable (HTML5 dragstart/dragover/drop); keyboard `dnd-up-*` / `dnd-down-*` (first up / last down disabled); `dnd-order` text |
| `#/dynamic-ui` | Sortable table | `sort-name/qty/price` buttons; `sort-th-*` `aria-sort` none → ascending → descending |
| `#/dynamic-ui` | Load more | `load-more` adds 5 items (5 → 20 max), then disabled "No more items" |
| `#/dynamic-ui` | Accordion | `accordion-one/two/three` (aria-expanded), single-open, panels `accordion-panel-*` |
| `#/dynamic-ui` | Timing | `lazy-placeholder` → `lazy-content` at 2 s; `delayed-button` disabled until 3 s; `counter-value` +1/s, `counter-toggle` Pause/Resume |
| `#/iframe-host` | Frame | `<iframe title="Embedded frame" data-testid="embedded-frame">` loading `#/iframe-embed`; `host-message-input` + `host-send` post `{type:'host-message'}`; `host-received` shows "Frame said: …"; `new-tab-link` (`target=_blank rel=noopener` → `#/products`) |
| `#/iframe-embed` | Embedded | No nav; h1 "Embedded Frame", title "Embedded Frame – Target Shop"; `embed-input`, `embed-submit` → `embed-result` and postMessage to parent; `embed-received` shows host message. Same-origin only |
| `#/downloads` | Links | `download-sample-txt`, `download-sample-csv`, `download-report-pdf` → `{API}/download/<file>`; `blob-download` creates `client-generated.csv` and toasts |
| `#/network-errors` | Triggers | `trigger-500`, `trigger-404`, `trigger-429` (calls /limited up to 8 times until 429), `trigger-slow` (/delay/3000, aborted at 2 s: "Request timed out after 2s (aborted)"), `trigger-unreachable` (http://localhost:9 → "Network error…"), `trigger-offline` (simulated, no request), `trigger-flaky`, `trigger-health`. Result in `network-result` (`data-kind` idle/loading/success/error; role=alert on error) |

### Boundary values summary

full_name 2–60 (trimmed) · postal_code exactly 5 digits · quantity 1–99 integer · login `expires_in` 1–3600 · job duration 1–30 · upload ≤ 1 MB (server) · page size 6/12/24 · toast 3 s · lazy 2 s · delayed button 3 s · slow request abort 2 s.

### Fixed contract

- Order statuses: pending → paid → shipped → delivered; cancel from pending/paid. Pay = `POST /transition {to:"paid"}`.
- Cart read: `GET /api/v1/cart` returns flat lines `{product_id, sku, name, price, quantity, line_total}`.
- Reset data (`reset-data` / `POST /admin/reset`) keeps tokens: existing sessions stay valid.
- Network page calls go to `API_URL + /status/{code}`, `/limited`, `/delay/3000`, `/flaky`, `/health` without auth.
