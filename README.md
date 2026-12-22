# Copilot Multi-Agent Engineering Team

A repository-level starter kit for **GitHub Copilot in VS Code** using a hierarchical workflow:

**Orchestrator → specialist implementers → Verifier → Runtime Tester → strict Judge → Memory update**

This is a configurable agent workflow, not a standalone orchestration runtime. The Copilot harness must support subagent delegation in your installed VS Code version and selected session target. The Orchestrator instructions tell it to delegate; they do not create a deterministic workflow engine. Hooks provide deterministic automation only for the events and scripts actually configured.

## Decisions

- Runtime testing: required. The Tester must start the app and exercise it, not merely inspect source.
- Hybrid memory: repository memory files plus Copilot Memory (if enabled for your account/organization).
- Strict Judge: PASS only with evidence; otherwise FAIL or BLOCKED.
- Maximum correction cycles: 3. After that, stop and ask the user.
- Human approval: required for destructive operations, production deployments, secret handling, schema/data migrations, dependency upgrades with broad impact, and changes to auth/security boundaries.

## Install

1. Copy the `.github/`, `.agent-memory/`, and `docs/` folders into the **root of your repository**. Merge with existing files; do not overwrite your existing project instructions or hook configurations without reviewing them.
2. Open that repository root in VS Code.
3. Select **GitHub Copilot** as the Session Target / harness.
4. Ensure the workspace is trusted. Hooks in a repository require a trusted workspace.
5. Open Chat / Agents and confirm the custom agents appear. If they do not, reload VS Code and check the agent file frontmatter.
6. Inspect `.github/hooks/audit-events.json` and its script before enabling. The included hook records tool names only; it does not capture prompts, arguments, source code, or command output.
7. Check Copilot Memory in GitHub settings and organization policy. Repository-local memory files work independently of Copilot Memory.

## First-time project onboarding

Select **Orchestrator** and send:

> Onboard this repository. Do not change application code. Inspect the project, identify its stack, package manager, build/start/test commands, runtime prerequisites, architecture boundaries, and safe local run procedure. Ask me before running any command that installs packages, changes data, uses external services, or could be destructive. Propose updates to `.agent-memory/architecture.md` and `docs/PROJECT_RUNBOOK.md`; do not claim runtime verification until you actually start and exercise the app.

Review and commit the generated project-specific runbook and memory changes.

## Normal usage

Select **Orchestrator** and describe the feature or bug. Example:

> Add password reset using the existing email provider. Follow the full workflow: plan, delegate implementation, independently verify requirements, run the app and exercise the reset flow, obtain a strict Judge decision, and update memory with verified lessons. Do not send real emails or modify production data.

The Orchestrator should:
1. Read `AGENTS.md` (if present), `.github/copilot-instructions.md`, applicable `.instructions.md` files, and `.agent-memory/`.
2. Inspect the codebase and project runbook.
3. Create a plan and identify dependencies / shared-file conflicts.
4. Delegate independent bounded tasks to named specialist subagents where supported. Include full context in each delegation.
5. Avoid parallel edits to the same files. Use separate worktrees for independent changes where supported.
6. Run Verifier and Tester after implementation.
7. Send evidence and findings to Judge.
8. If rejected, route actionable findings to the responsible implementer; repeat verification and runtime testing. Maximum 3 cycles.
9. Update memory only with confirmed facts, reproducible failures, and verified fixes.
10. Report changed files, commands, runtime evidence, known limitations, and Judge result.

## Agent roles

| Agent | Role | May edit application code? |
|---|---|---:|
| Orchestrator | Plan, delegate, coordinate, integrate | No; delegates all edits to specialists |
| Frontend Engineer | UI/client implementation | Yes, assigned files only |
| Backend Engineer | APIs/server/business logic | Yes, assigned files only |
| Data Engineer | Persistence/schema/query work | Yes, assigned files only; migrations need approval |
| Verifier | Independent requirements and code review | No |
| Runtime Tester | Build/start/exercise app and report evidence | Test fixtures only when assigned; no product fixes |
| Judge | Independent acceptance decision | No |
| Memory Keeper | Curate lessons and project memory | Only `.agent-memory/` and approved docs |

## Runtime test contract

The repository must have a project-specific `docs/PROJECT_RUNBOOK.md` with exact commands and safe test accounts/fixtures. The template intentionally contains TODOs. Until filled in, the Tester must report **BLOCKED: runtime procedure not configured** rather than guessing.

A runtime pass requires, as applicable:
- Build/compile succeeds.
- Application starts and stays running.
- Health/readiness endpoint or UI is reachable.
- Relevant user flow is exercised (browser or API).
- Expected result is observed.
- Logs are checked for relevant errors.
- Cleanup is performed safely.
- Evidence includes exact commands, URLs/routes (no secrets), observed results, and timestamps or run identifiers.

Do not use production credentials or production data. Do not invent browser automation tools: use the browser tool actually available in the selected Copilot session, or report that interactive browser verification is unavailable.

## Memory rules

- `.agent-memory/` is the Git-controlled, reviewable source of truth for project-specific lessons.
- Copilot Memory is supplementary and may be account/organization controlled. Do not assume that a fact saved in a repository file was automatically saved to Copilot Memory.
- Every agent reads relevant memory before work.
- Record a mistake only when it is observed. Record a fix only after it is verified.
- Include symptom, root cause, evidence, verified fix, prevention rule, affected stack/version, and date.
- Do not store secrets, tokens, personal data, customer data, or raw production logs.
- Resolve conflicting/stale memory by checking current code and runbook; mark stale entries rather than silently applying them.
- The Memory Keeper must never modify application code.

## Hook

`.github/hooks/audit-events.json` configures a `postToolUse` hook that appends a minimal audit event (tool name and time) to `.agent-memory/tool-events.jsonl`. It is optional. It does not enforce tests, judge decisions, or log agent reasoning. Node.js is required in the environment where the hook runs.

Enable hooks in VS Code and trust the workspace. Review the generated event file before committing; add it to `.gitignore` if you do not want tool-event history in Git.

## Safety

- Never run destructive commands, production deployments, database resets, migrations against shared environments, or external side-effect operations without explicit user approval.
- Do not expose secrets in chat, logs, reports, or memory.
- Do not claim a command ran unless its output was observed.
- A passing unit test is not proof that the application works end-to-end.
- A Judge PASS is a workflow decision based on supplied evidence, not a formal guarantee of defect-free software.

## Troubleshooting

- **Agents don't delegate:** confirm GitHub Copilot harness is selected, the agent tool is available, and the VS Code version supports subagents. Ask Orchestrator to delegate a bounded task explicitly. Copilot subagent behavior and tool names are harness-specific.
- **Agent file not listed:** validate YAML frontmatter, file extension `.agent.md`, workspace trust, and reload.
- **Hook doesn't run:** check `chat.useHooks`, workspace trust, Node.js availability, hook path, and VS Code Hooks UI. Check hook output/diagnostics.
- **Tester cannot launch app:** fill `docs/PROJECT_RUNBOOK.md`; do not let it invent commands.
- **Memory not appearing:** repository files are always the local fallback. Copilot Memory depends on account settings and organization policy.

## Official documentation

- [Subagents in VS Code](https://code.visualstudio.com/docs/agents/run/subagents)
- [Custom agent file reference](https://code.visualstudio.com/docs/agents/reference/custom-agent-file-reference)
- [Agent hooks](https://code.visualstudio.com/docs/agent-customization/hooks)
- [Memory in VS Code](https://code.visualstudio.com/docs/agents/run/memory)
- [Customize Copilot for your codebase](https://code.visualstudio.com/docs/agents/guides/customize-copilot-guide)
