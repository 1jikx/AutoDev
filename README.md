# AutoDev

AutoDev is an autonomous AI software development plugin for [OpenCode](https://opencode.ai). It turns natural-language requests into planned, built, tested and repaired software work by coordinating a team of specialist agents inside OpenCode.

AutoDev is delivered as a single TypeScript plugin file: `autodev.ts`.

Current release: **0.6.0**.

## Highlights

- Conversational intent detection that separates discussion from commitment.
- A Main Orchestrator with Builder, Testing, Error Fixer, Explain and Continuation workflows.
- Twelve specialist agents with distinct instructions and permission profiles.
- Persistent tasks, checkpoints, workflow runs, commit journals and project memory.
- Evidence-based completion: a stage is not accepted merely because an agent says it is done.
- Bounded retries, provider-wait parking, cancellation guards and recovery diagnostics.
- A repair permission boundary for path scope and dangerous shell commands.
- Read-only diagnostics for tasks, agents, compatibility, storage health and recovery.

## Requirements

- OpenCode 2.x.
- The plugin runs inside OpenCode's Bun-based plugin runtime. No separate application server is required.
- Project-specific toolchains (Node, Bun, Python, Flutter, Java, etc.) are needed only for the projects you ask AutoDev to work on.
- Git is recommended for project inspection and change auditing, but AutoDev does not require every project to be a Git repository.

### Compatibility

OpenCode **2.5.0** is the verified baseline. OpenCode **2.5.1** runs AutoDev but remains **PARTIAL / UNVERIFIED**: all required capability probes are present, while some transport, recovery and permission behaviours have not been fully validated.

## Installation

Copy `autodev.ts` into a global or project-local plugins directory.

Global:

- macOS / Linux: `~/.config/opencode/plugins/autodev.ts`
- Windows: `%USERPROFILE%\.config\opencode\plugins\autodev.ts`

Project-local:

```text
<project>/.opencode/plugins/autodev.ts
```

OpenCode discovers direct `.ts` and `.js` files in these directories automatically. Do not copy `service.json` or any other OpenCode configuration file into a release or repository.

Restart OpenCode if a plugin update does not appear after a reload. Hot reload can interrupt in-flight workflows.

## Model configuration

The default model is:

```text
opencode/subq-savant-1.4-free
```

When AutoDev is loaded through an explicit plugin entry, the model can be overridden centrally without editing every agent:

```jsonc
{
  "plugins": [
    {
      "package": "./plugins/autodev",
      "options": { "model": "provider/model#variant" }
    }
  ]
}
```

The default configuration is centralised in `DEFAULT_MODEL_CONFIGURATION` and resolved by `resolveModelConfiguration()`.

## Agents

| Agent | Role |
| --- | --- |
| Orchestrator | Understands intent, selects workflows and coordinates specialists |
| Researcher | Researches technologies, APIs and approaches |
| Project Analyst | Maps architecture, dependencies, constraints and risks |
| Solution Planner | Produces ordered, verifiable implementation plans |
| Executor | Implements assigned tasks |
| Quality Controller | Reviews plans and implementations against evidence |
| Full App Tester | Discovers and runs project-native tests and reports failures |
| Repair Planner | Identifies root causes and plans minimal repairs |
| Fix Executor | Applies authorized repairs and proves them |
| Debugger | Investigates difficult or recurring failures |
| Regression Tester | Re-runs affected tests and checks for regressions |
| Final Verifier | Independently verifies completion evidence |

## Workflows

| Workflow | Purpose |
| --- | --- |
| Builder | Requirements, inspection, research, planning, implementation, integration, quality control, testing, bounded repair and final verification |
| Testing | Discovers test infrastructure, executes tests and reviews the report without editing source |
| Error Fixer | Reproduces a problem, plans and applies repairs, reviews quality, runs regression tests and verifies the result |
| Explain | Read-only investigation and explanation |
| Resume | Continues an existing task from its persisted checkpoint |

Continuation accepts natural language such as `Continue task_...` or `/autodev Continue task_...`. Multiple task IDs are rejected; exactly one is required.

## Commands and tools

`/autodev` shows team, state, compatibility and roadmap information.

`/autodev checkpoint <taskID>` (also `diagnose` or `inspect-checkpoint`) shows a read-only checkpoint, workflow-run and resumability diagnostic without requiring task selection.

Diagnostic tools:

- `autodev_ping` - plugin, runtime, OpenCode compatibility and project location.
- `autodev_agents` - specialist roster, model configuration, intent, handoff and parallel-planning status.
- `autodev_tasks` - persistent tasks for the current project.
- `autodev_task` - one task with checkpoints, history, workflow run, commit audit and resume diagnostics.
- `autodev_memory` - project memory and verification status.
- `autodev_recovery` - storage health, migrations, locks, recoverable tasks, provider waits and the embedded reliability self-test.
- `autodev_detect` - read-only intent classification with optional conversation context.
- `autodev_workflows` - registered workflows, stages and implementation status.

## Safety and permission boundaries

- Agents have separate OpenCode permission profiles: read-only analysts, testing agents with shell but no edits, implementation agents with scoped edits, and an orchestrator that cannot edit files.
- The repair boundary checks file paths against the authorized project root and classifies dangerous shell commands. Destructive commands require approval; external paths and catastrophic commands are denied where the permission hook is available.
- Filesystem-aware validation resolves existing paths and their real ancestors to reject symlink and junction escapes when possible. It is best-effort and subject to time-of-check/time-of-use races.
- `CANCELLED` and `COMPLETED` tasks are not revived by late results.
- Historical `FAILED` tasks are never auto-resumed; explicit selection is required.
- AutoDev does not claim atomic locking or exactly-once processing. OpenCode storage has no compare-and-swap.
- No task is reported complete without persisted stage evidence and final verification where required.

## Known limitations

- OpenCode 2.5.1 remains PARTIAL / UNVERIFIED.
- Multi-instance ownership is best-effort; storage lacks compare-and-swap.
- Hot reload can interrupt active workflows; restart is the reliable remedy.
- Free-model provider quotas can park tasks as `WAITING_FOR_PROVIDER`.
- Real interactive approval UX has not been fully validated.
- Git worktree orchestration and automatic destructive rollback are not implemented.
- Parallel code editing is constrained by explicit file ownership.
- AI-assisted intent classification depends on provider availability; deterministic fallback remains.
- The single-file architecture is large and must be maintained carefully.

## Development and testing

Requirements for development:

```bash
npm install --no-save typescript @opencode/plugin@2.5.0
```

Syntax check:

```bash
bun build autodev.ts --external @opencode/plugin --outfile /tmp/autodev-check.js
```

Strict type check:

```bash
npx tsc --noEmit --strict --target ES2022 --module ESNext --moduleResolution Bundler --skipLibCheck autodev.ts
```

Runtime self-tests are exposed through `autodev_recovery` and cover intent, task selection, handoff, parallel planning, commit auditing, ledger policy, ownership and report safety. Automated validation does not make provider calls.

### Contributing

- Keep the single-file architecture.
- Preserve public tool, command and agent contracts.
- Add self-test cases for new behaviour.
- Do not weaken terminal-state, cancellation, ownership or commit protections.
- Run the TypeScript and Bun checks before submitting changes.
- Update `CHANGELOG.md` for user-visible changes.

## License

MIT. See `LICENSE`.
