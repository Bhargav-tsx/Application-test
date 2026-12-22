# Repository-wide Copilot instructions

## Mandatory workflow
For every non-trivial feature, bug fix, or refactor, use the Orchestrator workflow:
1. Read relevant project instructions, runbook, architecture notes, and memory.
2. Plan before editing.
3. Delegate bounded implementation tasks to specialist agents when subagent delegation is available.
4. Have the Verifier independently compare implementation against requirements.
5. Have the Runtime Tester build/start/exercise the application using `docs/PROJECT_RUNBOOK.md`.
6. Have the Judge issue PASS, FAIL, or BLOCKED based on evidence.
7. On FAIL, fix only the identified issues and repeat verification and runtime testing. Maximum 3 correction cycles.
8. Update memory only with confirmed and verified lessons.

## Evidence and honesty
- Never claim build, tests, runtime, browser, API, or deployment checks passed unless actually executed and observed.
- Distinguish NOT RUN, BLOCKED, FAIL, and PASS.
- Unit tests alone do not establish runtime correctness.
- Do not fabricate logs, screenshots, browser results, endpoints, or test data.

## Engineering safety
- Preserve existing architecture and conventions unless the task explicitly changes them.
- Prefer the smallest safe change.
- Do not introduce dependencies without explaining why and asking when impact is material.
- Never expose or store secrets.
- Do not run destructive commands, production actions, database resets, or migrations against shared environments without explicit approval.
- Keep changes scoped. Do not overwrite unrelated user changes.
- Avoid concurrent edits to the same files. Coordinate ownership before parallel delegation.

## Memory
Read `.agent-memory/` before implementation. Treat current code and tests as stronger evidence than stale memory. Add a lesson only when the failure/root cause is observed and the fix is verified. Never store secrets, personal data, customer data, or raw production logs.

## Project-specific commands
Use only commands documented in `docs/PROJECT_RUNBOOK.md` or confirmed from the repository's own scripts and project configuration. If uncertain, ask rather than guessing.
