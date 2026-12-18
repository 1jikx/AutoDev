# AutoDev

AutoDev is an autonomous AI software development plugin for [OpenCode](https://opencode.ai). It turns natural-language requests into planned, built, tested, reviewed and repaired software work by coordinating a team of specialist agents inside OpenCode.

AutoDev is delivered as a single TypeScript plugin file: `autodev.ts`.

Current release: **0.15.0**

## Eight roadmap upgrades

### v0.8.0 - Adaptive Workflow Intelligence

A deterministic decision engine chooses a workflow profile from the request and intent: `QUICK`, `STANDARD`, `COMPLEX`, `INVESTIGATION` or `TEST_ONLY`. It selects the stage subset, records its rationale, and can escalate `QUICK -> STANDARD -> COMPLEX` when planning or implementation reveals larger scope. It never downgrades, and mandatory verification stages cannot be skipped.

### v0.9.0 - Project Understanding Engine

Builds a structured, persisted project model: technology stack, components, entry points, file relationships, internal and external dependencies, test and configuration locations, architectural patterns, circular dependencies and dependency hotspots. Analysis is incremental using file fingerprints, with explicit full rebuilds and corrupt-record quarantine.

### v0.10.0 - Intelligent Test Selection

Discovers test files, frameworks, runners and commands from actual project configuration, maps tests to source files through resolved imports and conservative heuristics, and selects `TARGETED`, `IMPACTED`, `BROAD` or `FULL` testing. Configuration, manifest, entry-point, shared-module and uncertain changes force broader testing.

### v0.11.0 - Root-Cause Intelligence

Collects evidence from build errors, runtime exceptions, stack traces, failed tests, testing reports, changed files, dependencies and workflow history. It clusters related failures, generates competing hypotheses with supporting and contradicting evidence, ranks them, recommends targeted diagnostics, and only marks a cause `CONFIRMED` after verification. Error Fixer includes a dedicated read-only root-cause stage.

### v0.12.0 - Intelligent Recovery

Classifies failures as retryable, repairable, resumable, blocked or unrecoverable and selects a bounded strategy: `RETRY`, `REPAIR`, `RESUME`, `RESTART_STAGE`, `REWIND`, `ESCALATE` or `BLOCK`. Permission denials and exhausted provider windows are not retried. Recovery records are persisted per task with bounded history.

### v0.13.0 - Continuous Code Quality Guardian

Runs deterministic quality rules over the project model and bounded file contents: circular dependencies, high coupling, oversized modules/files, duplicate content, layering violations, test-coverage gaps, configuration changes, build and test evidence, empty catch blocks, dynamic code execution, unsafe HTML, interpolated shell execution and redacted hardcoded-credential patterns. Findings carry severity, confidence, evidence and a confirmed-versus-heuristic flag. Baselines and `REPORT_ONLY`, `WARN` or `STRICT` gates are supported.

### v0.14.0 - Adaptive Model Routing

Routes each specialist stage to an appropriate configured model using a real model registry, capability requirements, context estimates, availability, cost metadata and user policy. Strategies are `QUALITY_FIRST`, `BALANCED`, `COST_EFFICIENT`, `FREE_FIRST` and `CUSTOM`. Paid models are never selected silently; unknown cost is treated as potentially paid; spending limits fail safely when verified cost is unavailable.

### v0.15.0 - Development Intelligence Dashboard

`autodev_dashboard` aggregates project health, development activity, agent assignments, workflow progress, testing, quality, root causes, recovery, model routing and Project Understanding into focused views: `OVERVIEW`, `TASKS`, `AGENTS`, `WORKFLOWS`, `TESTING`, `QUALITY`, `ROOT_CAUSES`, `RECOVERY`, `MODELS` and `PROJECT`. It distinguishes persisted, stale, estimated and unavailable data and does not present history as live activity.

## Specialist agents

| Agent | Responsibility |
|---|---|
| Orchestrator | Understands intent, selects workflows and coordinates the team |
| Researcher | Researches technologies, APIs and implementation approaches |
| Project Analyst | Maps architecture, dependencies, constraints and risks |
| Solution Planner | Produces ordered, verifiable plans |
| Executor | Implements assigned tasks |
| Quality Controller | Reviews plans and implementations against evidence |
| Full App Tester | Discovers and runs project-native tests and reports failures |
| Repair Planner | Finds root causes and plans minimal repairs |
| Fix Executor | Applies authorised repairs and proves them |
| Debugger | Investigates difficult or recurring failures |
| Regression Tester | Re-runs affected tests and checks regressions |
| Final Verifier | Independently verifies completion evidence |

## Workflows

| Workflow | Stages |
|---|---|
| Builder | Requirements, inspection, research, planning, plan review, implementation, integration, quality control, testing, bounded repair, final verification (11) |
| Testing | Full application testing and test-report review (2) |
| Error Fixer | Failure reproduction, root-cause analysis, repair planning, repair, quality review, regression testing and final verification (7) |
| Explain | Read-only research, analysis and synthesis (3) |
| Resume | Continues an existing task from persisted state |

## Installation

Copy `autodev.ts` into a global or project-local plugins directory:

- macOS / Linux: `~/.config/opencode/plugins/autodev.ts`
- Windows: `%USERPROFILE%\.config\opencode\plugins\autodev.ts`
- Project-local: `<project>/.opencode/plugins/autodev.ts`

OpenCode discovers direct `.ts` and `.js` files in these directories automatically. Do not copy `service.json` or any other OpenCode configuration file into a repository.

Requirements: OpenCode 2.x and the toolchains used by the projects you work on. Git is recommended for change auditing, but not mandatory.

## Configuration

The default model is:

```text
opencode/subq-savant-1.4-free
```

When AutoDev is loaded through an explicit plugin entry, the model and routing policy can be configured centrally:

```jsonc
{
  "plugins": [
    {
      "package": "./plugins/autodev",
      "options": {
        "model": "opencode/subq-savant-1.4-free",
        "modelRouting": {
          "strategy": "BALANCED",
          "allowPaid": false,
          "fallbackEnabled": false,
          "preferredModels": [],
          "allowedProviders": [],
          "disallowedModels": [],
          "perAgent": {},
          "maxCostPerTaskUsd": 0
        }
      }
    }
  ]
}
```

Routing strategies: `QUALITY_FIRST`, `BALANCED`, `COST_EFFICIENT`, `FREE_FIRST`, `CUSTOM`. The default is `CUSTOM`, which preserves the current session model when it is available and compatible.

Spending safeguards:

- A paid model is never selected silently.
- Unknown cost is treated as potentially paid.
- When `allowPaid` is false, only free models (and the currently selected model) are eligible.
- If a spending limit is configured but verified cumulative spend is unavailable, paid routing is blocked.
- Actual cumulative cost is not persisted by AutoDev, so spending enforcement is conservative rather than full accounting.

## Commands and diagnostic tools

`/autodev` shows team, state, compatibility and roadmap information.
`/autodev checkpoint <taskID>` shows checkpoint, workflow-run and resumability details without selecting a task.

| Tool | Purpose |
|---|---|
| `autodev_ping` | Plugin, runtime, compatibility and location diagnostics |
| `autodev_agents` | Specialist roster, model configuration, intent, handoff and parallel status |
| `autodev_tasks` | Persistent tasks for the current project |
| `autodev_task` | One task with checkpoints, history, run, commit audit and resume diagnostics |
| `autodev_memory` | Project memory entries and verification status |
| `autodev_recovery` | Storage health, migrations, locks, recoverable tasks and provider waits |
| `autodev_detect` | Read-only intent classification |
| `autodev_workflows` | Workflow definitions, stages, implementation status and adaptive profiles |
| `autodev_project` | Project Understanding model summary or full file model |
| `autodev_tests` | Test inventory and intelligent test-selection decision |
| `autodev_rootcause` | Root-cause investigation or failure-knowledge records |
| `autodev_recover` | Recovery plans and history |
| `autodev_quality` | Quality baseline, findings and gate status |
| `autodev_models` | Model registry, routing strategy, assignments and decisions |
| `autodev_dashboard` | Unified development intelligence dashboard |

## Safety and permission boundaries

- Agents have separate permission profiles: read-only analysts, testers with shell but no edits, implementation agents with scoped edits, and an orchestrator that cannot edit files.
- The repair boundary checks file paths against the authorised project root and classifies dangerous shell commands. Destructive commands require approval; external paths and catastrophic commands are denied where the permission hook is available.
- Cancelled and completed tasks cannot be revived by late results.
- FAILED tasks are never auto-resumed; explicit selection is required.
- No atomic locking or exactly-once processing is guaranteed because OpenCode storage has no compare-and-swap.
- No task is reported complete without persisted evidence and final verification where required.

## Compatibility

- OpenCode **2.6.3**: plugin loading, 12-agent registration, diagnostic tool registration/invocation and self-tests have been exercised. Deeper behaviours are **PARTIAL / UNVERIFIED**.
- OpenCode **2.5.1** and **2.6.1** were not re-tested with v0.15.0. Earlier isolated loading tests used v0.11.0.
- Real provider-backed workflows, interactive permission approvals and nested subagent delegation remain unverified.
- OpenCode 2.5.0 is the historical verified baseline for early phases, not a claim about v0.15.0.

## Validation

- **327/327** in-plugin reliability tests passed.
- **29/29** cross-system integration cases passed in a temporary harness using mocked specialist sessions and isolated storage.
- Strict TypeScript and Bun syntax/transpilation checks passed.
- The integration harnesses are not all shipped with the plugin; counts describe executed validation, not a reproducible public test suite.

These results do not constitute production-ready verification.

## Known limitations

- OpenCode 2.6.3 remains PARTIAL / UNVERIFIED for deeper behaviour.
- Real provider-backed workflows, interactive approval UX and nested subagent delegation are unverified.
- Cumulative cost accounting and measured token savings are unavailable; context estimates are character-based.
- Concurrent persistence and multi-instance ownership remain best-effort without compare-and-swap.
- Some subsystem integrations were only partially exercised.
- Quality, root-cause and test-selection rules are heuristic and can produce false positives or negatives.
- Project models and quality baselines can be stale between explicit refreshes.
- Automatic project-memory invalidation by file change is not implemented.
- The single-file architecture is large and must be maintained carefully.

## License

MIT. See `LICENSE`.
