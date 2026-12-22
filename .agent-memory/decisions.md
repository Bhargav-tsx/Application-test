# Architecture and engineering decisions

### [2026-12-22] Redesign dependency choices
- **Context:** Frontend redesign; tests run in jsdom.
- **Decision:** Use `@base-ui/react` + `cmdk` (command palette). Keep custom toast (not sonner). Don't use `@number-flow/react` (throws in jsdom). Remove `motion`; CSS-only active nav indicator.
- **Alternatives considered:** sonner (exit delay/markup breaks toast tests), number-flow, Motion layoutId (Verifier: layout animation).
- **Consequences:** Bundle 546kB -> 450kB; boot script in `index.html` parses `?reduceMotion` independently of storage.
- **Status:** Accepted

## Entry template

### [YYYY-MM-DD] Decision title
- **Context:**
- **Decision:**
- **Alternatives considered:**
- **Consequences / trade-offs:**
- **Status:** Proposed / Accepted / Superseded
