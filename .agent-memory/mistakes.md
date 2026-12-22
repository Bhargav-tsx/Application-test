# Observed mistakes

Only add observed/reproducible failures. Do not add guesses.

### [2026-12-22] Frontend built against assumed contract; mocked tests hid mismatches
- **Symptom:** Cart path/shape and defects request body differed from the real backend.
- **Evidence:** Surfaced only when the Verifier read the backend; fetch-mocked tests passed.
- **Root cause:** Confirmed — frontend written in parallel against an assumed contract; mocks encoded the same assumption.
- **Resolution status:** Fixed (cart `GET /api/v1/cart` flat lines; defects body `{enabled, defects[]}`).
- **Prevention rule:** See prevention-rules.md #1.

### [2026-12-22] Stale vite server on 5173 served old code via dev:all
- **Symptom:** `dev:all` appeared to start but served an old process.
- **Root cause:** Confirmed — leftover dev server already bound to 5173.
- **Resolution status:** Mitigated by checking/stopping the port first; `dev:web` uses `--strictPort`. Rule #2.

### [2026-12-22] Reset wiped tokens and logged admin out
- **Root cause:** Confirmed — reset cleared all tokens.
- **Resolution status:** Fixed — reset keeps tokens of surviving enabled users.

### [2026-12-22] /status/1xx hangs real HTTP clients
- **Root cause:** Confirmed — real clients wait for a final response after 1xx.
- **Resolution status:** Fixed — simulate with a 200 plus a marker header. Rule #4.

### [2026-12-22] Redesign: @number-flow/react and sonner incompatible with tests
- **Evidence:** number-flow threw `this.el?.willUpdate is not a function` in jsdom and broke the Jobs polling test; sonner's exit delay/markup would break toast tests (removal by 3000ms, role=status).
- **Resolution status:** Fixed by not adopting either; custom toast kept. Rule #6.

### [2026-12-22] Redesign: Motion layoutId nav pill flagged as layout animation
- **Evidence:** Verifier finding. **Resolution status:** Fixed — motion dependency removed, CSS-only active indicator; bundle 546kB -> 450kB.

### [2026-12-22] Blocked localStorage crashed the app
- **Evidence:** Found by a test; `src/api/client.js` token helpers threw.
- **Resolution status:** Fixed — try/catch + in-memory fallback. Rule #7.

### [2026-12-22] Native `min=1` on Jobs duration input hid inline error
- **Root cause:** Confirmed — native validation blocked submit, so `job-form-error` was unreachable.
- **Resolution status:** Fixed with `noValidate` on the form. Rule #8.

### [2026-12-22] OS prefers-reduced-motion only shortened durations
- **Resolution status:** Fixed — now fully disables motion, same as `?reduceMotion`.

### [2026-12-22] Admin Reset data left users table stale
- **Resolution status:** Fixed — users refetched after reset.

### [2026-12-22] Mobile drawer lacked dialog semantics
- **Evidence:** Needed below 900px: dialog role, inert background, focus trap.
- **Resolution status:** Fixed (see verified-solutions.md redesign entry).

## Entry template

### [YYYY-MM-DD] Short title
- **Symptom:**
- **Affected area / versions:**
- **Reproduction or evidence:**
- **Root cause:** Confirmed / Hypothesis
- **Resolution status:** Unresolved / Fixed
- **Related files/tests:**
- **Prevention rule:**
