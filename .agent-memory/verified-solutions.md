# Verified solutions

Only record solutions after independent verification or reproducible runtime evidence.

### [2026-12-22] Contract alignment, reset token preservation, 1xx simulation
- **Fix applied:** Frontend aligned to real backend cart/defects contract; reset preserves tokens of surviving enabled users; 1xx status simulated as 200 + header.
- **Verification evidence:** Verifier review against backend; runbook records build, `npm test`, lint, backend pytest, and `dev:all` HTTP + browser flows passing. Counts re-derived 2026-12-22: vitest 53, pytest 53 (static count; not re-run by curator).
- **Related files:** `src/test/contract.test.js`, `backend/tests/test_reset_cors.py`, `docs/PROJECT_RUNBOOK.md`.

### [2026-12-22] Target Shop frontend redesign
- **Problem/fixes:** localStorage-safe token helpers (try/catch + memory fallback); `noValidate` on Jobs form; full reduced-motion disable; users refetch after Reset; mobile drawer dialog/inert/focus trap; motion dependency removed (CSS-only nav indicator).
- **Verification evidence:** testid set superset 234 -> 246, 0 missing; lint, vitest 75 passed, build, pytest 53 passed; Runtime Tester 3 runs PASS in Edge (light/dark; 375/320/1280 widths), command palette, drawer, reduced motion. Bundle 546kB -> 450kB.
- **Related files:** `src/api/client.js`, `index.html` (boot script), `src/styles/`.

## Entry template

### [YYYY-MM-DD] Short title
- **Problem:**
- **Root cause:**
- **Fix applied:**
- **Verification evidence:** Exact test/command/flow and observed result
- **Affected versions:**
- **Related files/tests:**
