# Prevention rules

Actionable checks derived from verified lessons. Review before implementation.

1. Read the backend routes/schemas before coding frontend calls; write contract tests against real backend routes. Mocked-fetch tests alone don't prove the contract.
2. Before `npm run dev:all`, check ports 5173/8100 for stale servers and stop them.
3. Any admin reset/state-wipe must keep sessions of surviving enabled users; test that admin stays logged in.
4. Never emulate 1xx via real HTTP status (hangs clients); use 200 + header.
5. When quoting test counts in docs, derive from the actual run/files (it.each expands).
6. Before adopting a UI library, run it under jsdom against the existing tests; reject libs that throw there or change timing/markup the tests rely on (toast removal, role=status).
7. Guard all `localStorage` access (try/catch + in-memory fallback); keep boot-time flags like `?reduceMotion` independent of storage.
8. Styling/primitive swaps must not add native validation (min/required) that suppresses documented inline errors; use `noValidate`.
9. Avoid layout animations (e.g. Motion `layoutId`); prefer CSS-only indicators. OS `prefers-reduced-motion` must fully disable motion, same as `?reduceMotion`.
10. After admin reset, refetch dependent views (users table).
11. Mobile drawers (<900px) need dialog semantics, inert background and focus trap.
12. On redesigns, keep every existing `data-testid` (new set must be a superset); diff the sets.
13. Browser runtime tests use Playwright from `%TEMP%\ts-pw` (outside repo); don't add it to project deps.
