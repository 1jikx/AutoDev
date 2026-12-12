# Changelog

All notable changes to AutoDev are documented here.

## [0.6.0] - Phase 5 release candidate

### Added

- Complete Builder workflow: requirements, project inspection, research, solution planning, plan review, implementation, integration, quality control, testing, bounded repair and final verification.
- Complete Testing workflow with test-infrastructure discovery, real test execution, evidence capture and quality review.
- Complete Error Fixer workflow: failure reproduction, repair planning, authorized repair, quality review, regression testing and final verification.
- Twelve specialist agents with distinct instructions and OpenCode permission profiles.
- Persistent tasks, workflow runs, checkpoints, project memory and task history.
- Versioned commit journals and a production stage-commit coordinator with recovery reconciliation.
- Persistent workflow step budgets that survive task resumes.
- Event-ledger policy with duplicate, stale, cancelled and superseded-event rejection.
- Repair permission boundary with project-root path checks, canonical symlink/junction validation where supported, and dangerous-command classification.
- Cancellation and terminal-state guards around specialist delegation, repair operations and late results.
- Read-only diagnostics: `autodev_ping`, `autodev_agents`, `autodev_tasks`, `autodev_task`, `autodev_memory`, `autodev_recovery`, `autodev_detect`, `autodev_workflows`.
- `/autodev checkpoint <taskID>` for independent checkpoint, workflow-run and resumability inspection.
- Explicit single-task selection from natural-language continuation requests.

### Changed

- Intent precedence now distinguishes construction from repair using the verb's object and the requested outcome.
- `REPAIR_AND_VERIFY` is a distinct intent routed to the Error Fixer.
- Multiple task IDs are rejected deterministically without listing, describing or recommending tasks.
- Historical task context is supplied to AI classification only for continuation-related messages.
- Orchestration reports carry runtime instance metadata.

### Fixed

- A completed workflow could be marked failed when it finished exactly at the old step limit.
- A `FAILED` task could remain failed after its resumed workflow run completed.
- Commit-journal phase regression during concurrent writes.
- A cancelled task could still receive a run result after cancellation at the PREPARED boundary.
- Negated testing language such as "do not create tests" incorrectly activated the Testing workflow.
- Failed-task candidates were excluded from explicit continuation context.

### User-reported acceptance results

The following results were reported by the project user. They were **not independently re-run during this release-preparation session**:

- Builder generated a complex interactive HTML website from the request "Make me an interactive html site."
- Builder generated a playable Snake game, Snake Neon, from a simple game request.
- Error Fixer found and fixed a genuine logical error and explained the cause and correction.

### Compatibility

- OpenCode 2.5.0: verified baseline.
- OpenCode 2.5.1: **PARTIAL / UNVERIFIED**. All required capability probes are present, but transport, recovery and permission behaviour have not been fully validated.

### Known issues

- Multi-instance ownership is best-effort because storage has no compare-and-swap.
- Hot reload can interrupt active workflows.
- Interactive approval UX and cross-process cancellation at every commit boundary are not fully validated.
- Git worktree orchestration and destructive rollback are not implemented.
