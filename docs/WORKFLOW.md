# Agent workflow contract

## State machine

`REQUESTED → PLANNED → IMPLEMENTING → VERIFYING → RUNTIME_TESTING → JUDGING`

- Verifier FAIL: return to IMPLEMENTING with findings.
- Tester FAIL: return to IMPLEMENTING with reproducible runtime evidence.
- Tester BLOCKED: stop; obtain missing environment/tool/approval.
- Judge FAIL: return to IMPLEMENTING, maximum 3 correction cycles.
- Judge BLOCKED: stop; gather missing evidence or approval.
- Judge PASS: update memory and report completion.

## Agent handoff contract

Every delegation must include:
- Task ID and goal.
- Original requirement(s) and acceptance criteria.
- Relevant project context and memory lessons.
- Files allowed to change / files prohibited.
- Dependencies and ownership conflicts.
- Safety constraints.
- Expected output and evidence format.

Every subagent response must state:
- Work performed.
- Files read/changed.
- Commands actually run and exit codes.
- Evidence and limitations.
- Remaining risks.

## Parallelism policy

Parallelize only independent tasks. Shared files, shared state, migrations, package manifests, lockfiles, route registries, and global styles often create conflicts. Assign a single owner for these or serialize the work. A separate worktree can isolate changes where supported, but integration still requires review.

## Acceptance gates

### Verifier gate
All requirements mapped to code/test evidence; no unresolved critical/high issue.

### Runtime gate
Documented build/start procedure executed; application ready; relevant flow exercised; expected behavior observed; logs reviewed; safe cleanup completed.

### Judge gate
Verifier PASS + Runtime PASS + acceptance criteria met + no unresolved critical/high risk + evidence present.

No agent may self-certify another gate.
