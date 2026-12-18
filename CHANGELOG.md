# Changelog

All notable changes to AutoDev are documented here.

## [0.15.0] - Development Intelligence Dashboard

### Added

- `autodev_dashboard` with `OVERVIEW`, `TASKS`, `AGENTS`, `WORKFLOWS`, `TESTING`, `QUALITY`, `ROOT_CAUSES`, `RECOVERY`, `MODELS` and `PROJECT` views.
- Dashboard options for task ID, severity, status, history limit, detail, refresh and snapshot comparison.
- Explicit freshness labels for persisted, stale and unavailable information.
- Confidence-labelled metrics; small samples are marked insufficient and unavailable telemetry is never invented.
- Bounded dashboard snapshots (`autodev-dashboard-snapshot`, schema v1) for comparison and restoration.
- Resolved current session model in `autodev_models` diagnostics.
- Fail-safe spending enforcement: paid routing is blocked when the configured limit is exhausted or cumulative spend cannot be verified.

### Fixed

- A STRICT quality-gate failure could leave the workflow run `completed` while the task was not completed. The gate is now evaluated before the run is marked completed, and both are blocked together.

### Validation

- **327/327** in-plugin reliability tests.
- **29/29** cross-system integration cases in a temporary mocked harness.
- Strict TypeScript and Bun syntax checks passed.
- OpenCode 2.6.3: plugin/tool/agent loading and self-tests passed; deeper behaviour remains **PARTIAL / UNVERIFIED**.

## [0.14.0] - Adaptive Model Routing

### Added

- Model registry built from the real OpenCode model list: provider, model, context, tool support, modalities, cost tiers, availability and status.
- Routing strategies: `QUALITY_FIRST`, `BALANCED`, `COST_EFFICIENT`, `FREE_FIRST` and `CUSTOM`.
- Central `modelRouting` configuration with preferred models, allowed providers, disallowed models, paid-use policy, optional task budget, fallback policy and per-agent overrides.
- Capability, context-window, availability and cost-aware selection with recorded rationale, alternatives, fallback policy and confidence.
- `autodev_models` diagnostic and bounded routing decision/performance persistence.
- Paid-model protection: unknown cost is treated as potentially paid, and no different paid model is selected without authorization.

### Limitations

- Cumulative actual spending is not persisted; budget enforcement is conservative.
- Routing history writes are best-effort without compare-and-swap.

## [0.13.0] - Continuous Code Quality Guardian

### Added

- Deterministic quality rules for circular dependencies, high coupling, module/file size, duplicate content, layering violations, production-to-test dependencies, coverage gaps, configuration changes, build and test evidence, empty catch blocks, dynamic code execution, unsafe HTML, interpolated shell execution and redacted hardcoded-credential patterns.
- Structured findings with severity, confidence, confirmed-versus-heuristic status, evidence, recommendation and related components.
- Persisted quality baselines with new, recurring, resolved and stale classification.
- `REPORT_ONLY`, `WARN` and `STRICT` quality gates; strict mode blocks only new confirmed high-confidence critical/high findings.
- Incremental quality scans with full-scan support, schema migration and corrupt-baseline quarantine.
- `autodev_quality` diagnostic.

## [0.12.0] - Intelligent Recovery

### Added

- Failure dispositions: retryable, repairable, resumable, blocked and unrecoverable.
- Recovery planner strategies: `RETRY`, `REPAIR`, `RESUME`, `RESTART_STAGE`, `REWIND`, `ESCALATE` and `BLOCK`.
- Recovery plans with checkpoint, resume stage, repeat stages, attempt budget, verification requirements, rationale and safety constraints.
- Provider waiting-state handling: active retry windows block, expired windows may retry, and permission denials are never retried.
- Non-idempotent stage protection and bounded recovery history.
- `autodev_recover` diagnostic and continuation gating from persisted plans.
- Stage attempt numbers continue across resumes instead of resetting.

## [0.11.0] - Root-Cause Intelligence

### Added

- Structured investigations with symptoms, failure locations, affected components, stack traces, failed commands, logs, test results, recent changes, clusters and ranked hypotheses.
- Evidence extraction with origin references and secret redaction.
- Competing hypotheses with supporting and contradicting evidence and calibrated confidence (`UNCONFIRMED` through `CONFIRMED`).
- Targeted diagnostic recommendations.
- Read-only root-cause stage in the Error Fixer, with compact context injected into repair and verification stages.
- Post-repair verification updates and a bounded persistent failure-knowledge base with staleness detection.
- `autodev_rootcause` diagnostic.

## [0.10.0] - Intelligent Test Selection

### Added

- Structured test inventory: test files, frameworks, runners, commands, categories, source relationships, mandatory commands, confidence and history.
- Change-impact analysis using the Project Understanding dependency graph, shared modules, configuration, manifests and entry points.
- Selection profiles: `TARGETED`, `IMPACTED`, `BROAD` and `FULL`.
- Mandatory full-test fallbacks for unreliable discovery, uncertain impact, configuration/manifest/entry-point changes and stale relationships.
- Compact test-selection context in Testing handoffs.
- `autodev_tests` diagnostic and bounded execution history.

## [0.9.0] - Project Understanding Engine

### Added

- Persisted project model with type, stack, components, entry points, files, internal/external dependencies, test/config locations, architectural patterns, constraints, circular dependencies, hotspots, confidence and evidence.
- Incremental filesystem analysis using size/mtime/content fingerprints, change detection, rename inference and forced full rebuilds.
- Project-visible original-request artifact for bounded requirement retrieval.
- Schema versioning, migration and corrupt-record quarantine.
- `autodev_project` diagnostic.
- Compact, role-relevant project context in specialist handoffs and project-scale signals for Adaptive Workflow Intelligence.
- Secret-like file exclusion and bounded scanning.

## [0.8.0] - Adaptive Workflow Intelligence

### Added

- Workflow profiles: `QUICK`, `STANDARD`, `COMPLEX`, `INVESTIGATION` and `TEST_ONLY`.
- Deterministic complexity scoring from intent, request length, architecture/security/complexity language, multi-system signals and simplicity signals.
- Profile-specific stage subsets with mandatory stages always re-added.
- Security-sensitive and architectural requests forced to `COMPLEX`; uncertain requests fall back to `STANDARD`.
- Mid-run escalation from `QUICK` to `STANDARD` to `COMPLEX`, releasing previously skipped stages without discarding completed work.
- Profile, selected stages, rationale and escalation history persisted in workflow run records (schema v4).
- `autodev_workflows` adaptive profile diagnostics.

## [0.7.0] - Context Optimization Engine

### Added

- Requirement digests with a project-visible full-request artifact and a bounded retrieval reference.
- Role- and stage-aware handoff assembly: the full request is used only for stages that diagnose, repair, plan or verify.
- Structured tester failure evidence with command, exit code, summary and log reference, plus log-path verification against the project root.
- Checkpoint artifact mode (`full` or `digest`), stage artifact references and `resolveCheckpointArtifacts()`.
- Handoff context-budget enforcement for stage and Builder task handoffs, with recorded character-based estimates.
- Compact `autodev_task` defaults (`includeHistory`, `includeArtifacts`) and compact `autodev_recovery` defaults (`includeSelfTest`, `includeStorageHealth`).
- Role-restricted project-memory injection for the researcher and project analyst only.
- Actionable oversized-artifact retry diagnostics.
- Persistent workflow step counts across resumes.

### Changed

- Evidence summaries preserve both the beginning and end of long logs.
- Builder task returns carry context-budget telemetry on all post-assembly paths.
- Stage completion is routed through the production commit coordinator with journal reconciliation.
- Diagnostic metadata now reports `historyIncluded`, `artifactsIncluded`, `selfTestIncluded` and `storageHealthIncluded`.

### Fixed

- Test reports cannot claim success while listing failures, or omit command, exit-code and log evidence for executed failures.
- Digest checkpoints can no longer be mistaken for complete artifact payloads.
- A completed workflow that finishes exactly at its step budget is no longer marked failed.
- Resumed workflows no longer reset the cumulative step budget.

### Compatibility and limitations

- OpenCode 2.5.1 remains **PARTIAL / UNVERIFIED**.
- Token savings are not independently measured; context estimates are character-based.
- Context budgeting is static and estimate-driven.
- Project-memory invalidation by file change is not implemented.
- Multi-instance ownership remains best-effort without compare-and-swap.
- Existing task and checkpoint records remain readable through optional fields and migrations.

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
