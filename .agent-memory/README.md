# Agent memory

This folder is the repository-local, Git-reviewable memory layer.

## Read order
1. `architecture.md` for stable project facts.
2. `prevention-rules.md` before implementation and review.
3. `mistakes.md` for observed failure patterns.
4. `verified-solutions.md` for fixes confirmed by evidence.
5. `decisions.md` for dated decisions and rationale.

## Quality policy
- Facts must be checked against current code when relevant.
- Mark stale information as stale; do not silently reuse it.
- A proposed fix is not a verified solution until evidence confirms it.
- Do not store secrets, credentials, personal/customer data, or production logs.
- Keep entries concise, actionable, dated, and linked to relevant files/tests where possible.
- Copilot Memory is supplementary; this folder remains the portable project record.
