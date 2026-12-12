/**
 * AutoDev - global autonomous AI software development system for OpenCode.
 *
 * Phase 1: plugin foundation, diagnostics and compatibility detection.
 * Phase 2: specialist agent roster, adaptive intent foundation, structured
 *          handoffs, child-session delegation and parallel planning.
 * Phase 3: persistent task memory, checkpoints, history, project memory,
 *          recovery reporting, schema migration and resume preparation.
 * Phase 4: conversational intent detection, automatic activation, bounded
 *          workflow engine and orchestration foundations.
 * Phase 5: the autonomous Builder - multi-task implementation, integration,
 *          quality control, testing, bounded repair and final verification.
 * This is a single-file plugin. Later phases extend the reserved sections
 * below; the dedicated Error Fixer workflow remains non-operational.
 */

import { Plugin } from "@opencode/plugin"

// ============================================================================
// 01. PLUGIN INITIALIZATION
// ============================================================================

type PluginSetupContext = Parameters<Parameters<typeof Plugin.define>[0]["setup"]>[0]

const initializationByDirectory = new Map<string, InitializationState>()
const PLUGIN_MODULE_INSTANCE_ID = createRecordID("mod")
const PLUGIN_MODULE_LOADED_AT = nowIso()

export default Plugin.define({
  id: "autodev",
  async setup(ctx) {
    await initializePlugin(ctx)
  },
})

async function initializePlugin(ctx: PluginSetupContext): Promise<void> {
  const state = getInitializationState(ctx)

  state.status = "initializing"
  state.startedAt = new Date().toISOString()
  state.completedAt = null
  state.errors = []
  state.warnings = []
  state.instanceID = createRecordID("inst")
  state.initializedAt = state.startedAt
  state.pluginVersion = PLUGIN_VERSION
  state.moduleInstanceID = PLUGIN_MODULE_INSTANCE_ID
  state.moduleLoadedAt = PLUGIN_MODULE_LOADED_AT
  state.processID = runtimeProcessID()
  state.registered = {
    tool: false,
    command: false,
    agents: false,
    agentsTool: false,
    stateTools: false,
    conversationHook: false,
    repairBoundary: false,
  }

  logInfo("initializing", {
    directory: safeProjectDirectory(ctx),
    opencode: safeAppVersion(ctx) ?? "unknown",
    pluginVersion: state.pluginVersion,
    instanceID: state.instanceID,
    moduleInstanceID: state.moduleInstanceID,
    moduleLoadedAt: state.moduleLoadedAt,
    processID: state.processID,
  })

  let compatibility: CompatibilityReport | undefined
  try {
    compatibility = buildCompatibilityReport(ctx)
    state.lastCompatibilityStatus = compatibility.status

    if (compatibility.status === "incompatible") {
      logError("compatibility check failed", compatibility.reasons)
    } else if (compatibility.status === "partial") {
      logWarn("compatibility is partial", [...compatibility.reasons, ...compatibility.warnings])
    } else {
      logInfo("compatibility verified", { opencode: compatibility.opencodeVersion })
    }
  } catch (error) {
    const message = `Compatibility check failed: ${describeError(error)}`
    state.errors.push(message)
    logError(message)
  }

  try {
    await registerSpecialistAgents(ctx)
    state.registered.agents = true
    logInfo("registered specialist agents", { count: AGENT_DEFINITIONS.length })
  } catch (error) {
    const message = `Failed to register specialist agents: ${describeError(error)}`
    state.errors.push(message)
    logError(message)
  }

  try {
    await registerPingTool(ctx)
    state.registered.tool = true
    logInfo("registered tool autodev_ping")
  } catch (error) {
    const message = `Failed to register autodev_ping: ${describeError(error)}`
    state.errors.push(message)
    logError(message)
  }

  try {
    await registerAgentsTool(ctx)
    state.registered.agentsTool = true
    logInfo("registered tool autodev_agents")
  } catch (error) {
    const message = `Failed to register autodev_agents: ${describeError(error)}`
    state.errors.push(message)
    logError(message)
  }

  try {
    await registerStateDiagnosticTools(ctx)
    state.registered.stateTools = true
    logInfo("registered state diagnostic tools")
  } catch (error) {
    const message = `Failed to register state diagnostic tools: ${describeError(error)}`
    state.errors.push(message)
    logError(message)
  }

  try {
    await registerConversationHook(ctx)
    state.registered.conversationHook = true
    logInfo("registered conversational prompt hook")
  } catch (error) {
    const message = `Failed to register conversational prompt hook: ${describeError(error)}`
    state.errors.push(message)
    logError(message)
  }

  try {
    await registerRepairPermissionBoundary(ctx)
    state.registered.repairBoundary = true
    logInfo("registered repair permission boundary")
  } catch (error) {
    const message = `Failed to register repair permission boundary: ${describeError(error)}`
    state.errors.push(message)
    logError(message)
  }

  try {
    await registerAutodevCommand(ctx)
    state.registered.command = true
    logInfo("registered command /autodev")
  } catch (error) {
    const message = `Failed to register /autodev: ${describeError(error)}`
    state.errors.push(message)
    logError(message)
  }

  state.completedAt = new Date().toISOString()

  try {
    const store = new AutoDevStore(ctx, getProjectIdentity(ctx))
    const recoverable = await discoverRecoverableTasks(store)
    state.recoverableTaskCount = recoverable.filter((record) => record.recoveryEligible).length
    if (state.recoverableTaskCount > 0) {
      logWarn("recoverable AutoDev tasks found; run autodev_recovery or continue explicitly", {
        count: state.recoverableTaskCount,
      })
    }
  } catch (error) {
    state.warnings.push(`Recoverable-task discovery failed: ${describeError(error)}`)
  }

  const anyRegistered =
    state.registered.tool ||
    state.registered.command ||
    state.registered.agents ||
    state.registered.agentsTool ||
    state.registered.stateTools ||
    state.registered.conversationHook ||
    state.registered.repairBoundary
  if (!anyRegistered) {
    state.status = "failed"
  } else if (state.errors.length > 0 || compatibility?.status !== "compatible") {
    state.status = "degraded"
  } else {
    state.status = "operational"
  }

  logInfo("initialization finished", {
    status: state.status,
    tool: state.registered.tool,
    command: state.registered.command,
    agents: state.registered.agents,
    agentsTool: state.registered.agentsTool,
    stateTools: state.registered.stateTools,
    conversationHook: state.registered.conversationHook,
    repairBoundary: state.registered.repairBoundary,
    errors: state.errors.length,
  })
}

function getInitializationState(ctx: PluginSetupContext): InitializationState {
  const directory = safeProjectDirectory(ctx)
  const existing = initializationByDirectory.get(directory)
  if (existing) return existing

  const created = createInitializationState(directory)
  initializationByDirectory.set(directory, created)
  return created
}

function createInitializationState(directory: string): InitializationState {
  return {
    directory,
    status: "initializing",
    startedAt: null,
    completedAt: null,
    errors: [],
    warnings: [],
    registered: {
      tool: false,
      command: false,
      agents: false,
      agentsTool: false,
      stateTools: false,
      conversationHook: false,
      repairBoundary: false,
    },
    lastCompatibilityStatus: undefined,
    recoverableTaskCount: 0,
    instanceID: "uninitialized",
    initializedAt: "",
    pluginVersion: "",
    moduleInstanceID: PLUGIN_MODULE_INSTANCE_ID,
    moduleLoadedAt: PLUGIN_MODULE_LOADED_AT,
    processID: null,
  }
}

// ============================================================================
// 02. CONFIGURATION AND CONSTANTS
// ============================================================================

const PLUGIN_ID = "autodev"
const PLUGIN_NAME = "AutoDev"
const PLUGIN_VERSION = "0.6.0"
const PLUGIN_PHASE = 5
const PLUGIN_PHASE_NAME = "Autonomous Builder"
const STATE_SCHEMA_VERSION = 5
const HANDOFF_SCHEMA_VERSION = 1
const TASK_RECORD_SCHEMA_VERSION = 1
const CHECKPOINT_SCHEMA_VERSION = 2
const TASK_EVENT_SCHEMA_VERSION = 1
const PROJECT_MEMORY_SCHEMA_VERSION = 1
const PROJECT_META_SCHEMA_VERSION = 1
const WORKFLOW_RUN_SCHEMA_VERSION = 3
const EVENT_LEDGER_SCHEMA_VERSION = 1
const STAGE_COMMIT_JOURNAL_SCHEMA_VERSION = 1
const STORAGE_KEY_PREFIX = "autodev:v3"
const MAX_EVENTS_PER_TASK = 200
const MAX_CHECKPOINTS_PER_TASK = 50
const MAX_BACKUPS_PER_PROJECT = 10
const MAX_MEMORY_ENTRIES = 200
const MAX_TASK_REQUEST_LENGTH = 20000
const MAX_EVENT_STRING_LENGTH = 500
const PROJECT_LOCK_TTL_MS = 10 * 60 * 1000
const STALE_TASK_MS = 24 * 60 * 60 * 1000
const MAX_SCAN_ENTRIES = 5000
const DEFAULT_MAX_PARALLELISM = 2
const MAX_CONVERSATION_TURNS = 8
const MAX_CONVERSATION_TURN_CHARS = 800
const DETECTION_CONFIDENCE_THRESHOLD = 0.6
const MAX_WORKFLOW_STEPS = 40
const WORKFLOW_STEP_MARGIN = 6
const MAX_STAGE_RETRIES = 2
const STAGE_TIMEOUT_MS = 10 * 60 * 1000
const SESSION_POLL_INTERVAL_MS = 2000
const MAX_IMPLEMENTATION_TASKS_PER_RUN = 24
const MAX_BUILDER_REPAIR_ATTEMPTS = 2
const MAX_PROVIDER_RETRY_WAIT_MS = 5 * 60 * 1000
const BASE_RETRY_DELAY_MS = 1500
const MAX_RETRY_DELAY_MS = 60_000
const MAX_FAILURE_HISTORY = 50
const SESSION_RESULT_GRACE_MS = 15_000
const MAX_PENDING_SESSION_CHECKS = 20
const EVENT_LEDGER_STALE_MS = 10 * 60 * 1000

const MINIMUM_SUPPORTED_OPENCODE_VERSION = "2.5.0"
const VERIFIED_OPENCODE_VERSIONS = ["2.5.0"] as const
const MAXIMUM_SUPPORTED_OPENCODE_MAJOR = 2

const DEFAULT_MODEL_CONFIGURATION: ModelConfiguration = {
  providerID: "opencode",
  id: "subq-savant-1.4-free",
  label: "SubQ Savant 1.4 Free",
}

const INTENT_CATEGORIES = [
  "BUILD",
  "MODIFY",
  "TEST",
  "FIX",
  "REPAIR_AND_VERIFY",
  "BUILD_AND_VERIFY",
  "CONTINUE",
  "EXPLAIN",
  "UNKNOWN",
] as const

const PHASE_ROADMAP = [
  "Phase 6  - Advanced repair strategy and recovery hardening",
  "Phase 7  - Testing engine and evidence capture",
  "Phase 8  - Adaptive repair engine",
  "Phase 9  - Parallel task management (scheduler foundation is present)",
  "Phase 10 - Git and worktree safety",
  "Phase 11 - Recovery, migration and hardening",
] as const

function resolveModelConfiguration(ctx: PluginSetupContext): ModelConfiguration {
  const options = ctx.options as unknown as Record<string, unknown>
  const override = options["model"]
  if (typeof override === "string") {
    const parsed = parseModelConfiguration(override)
    if (parsed) return parsed
    logWarn("ignoring invalid model override", { value: override })
  }
  return DEFAULT_MODEL_CONFIGURATION
}

function parseModelConfiguration(value: string): ModelConfiguration | undefined {
  const [reference, variantPart] = value.split("#", 2)
  const separator = reference.indexOf("/")
  if (separator <= 0 || separator === reference.length - 1) return undefined

  const providerID = reference.slice(0, separator)
  const id = reference.slice(separator + 1)
  const variant = variantPart && variantPart.length > 0 ? variantPart : undefined
  return {
    providerID,
    id,
    variant,
    label: variant ? `${id}#${variant}` : id,
  }
}

function formatModelConfiguration(config: ModelConfiguration): string {
  return `${config.providerID}/${config.id}${config.variant ? `#${config.variant}` : ""}`
}

// ============================================================================
// 03. TYPE DEFINITIONS
// ============================================================================

type PluginOperationalStatus = "initializing" | "operational" | "degraded" | "failed"
type CompatibilityStatus = "compatible" | "partial" | "incompatible"
type CapabilityRequirement = "phase1" | "workflow" | "optional"
type CapabilityKind = "method" | "value"
type CapabilityVerification = "verified" | "unverified" | "missing"
type WorkflowKind = "builder" | "error-fixer"
type LogLevel = "debug" | "info" | "warn" | "error"

interface RegisteredFeatures {
  tool: boolean
  command: boolean
  agents: boolean
  agentsTool: boolean
  stateTools: boolean
  conversationHook: boolean
  repairBoundary: boolean
}

interface InitializationState {
  directory: string
  status: PluginOperationalStatus
  startedAt: string | null
  completedAt: string | null
  errors: string[]
  warnings: string[]
  registered: RegisteredFeatures
  lastCompatibilityStatus: CompatibilityStatus | undefined
  recoverableTaskCount: number
  instanceID: string
  initializedAt: string
  pluginVersion: string
  moduleInstanceID: string
  moduleLoadedAt: string
  processID: number | null
}

interface RuntimeInstanceInfo {
  pluginVersion: string
  instanceID: string
  moduleInstanceID: string
  initializedAt: string
  moduleLoadedAt: string
  processID: number | null
  diagnosticSource: "current-instance"
}

interface OrchestrationReportMetadata {
  [key: string]: string | { [key: string]: string }
  autodev: {
    instanceID: string
    moduleInstanceID: string
    pluginVersion: string
    diagnosticSource: "current-instance"
  }
}

interface ParsedVersion {
  major: number
  minor: number
  patch: number
}

interface CapabilitySpec {
  id: string
  path: readonly string[]
  kind: CapabilityKind
  requirement: CapabilityRequirement
  description: string
}

interface CapabilityResult {
  id: string
  description: string
  requirement: CapabilityRequirement
  present: boolean
  verification: CapabilityVerification
}

interface CompatibilityReport {
  status: CompatibilityStatus
  opencodeVersion: string
  parsedVersion: ParsedVersion | undefined
  versionVerified: boolean
  versionWithinSupportedRange: boolean
  phase1Ready: boolean
  workflowReady: boolean
  capabilities: readonly CapabilityResult[]
  reasons: readonly string[]
  warnings: readonly string[]
}

interface CompatibilitySummary {
  status: CompatibilityStatus
  phase1Ready: boolean
  workflowReady: boolean
  versionVerified: boolean
  reasons: readonly string[]
  warnings: readonly string[]
  requiredCapabilities: readonly CapabilityResult[]
  optionalCapabilities: readonly CapabilityResult[]
}

interface WorkflowReadiness {
  workflow: WorkflowKind
  canStart: boolean
  missingCapabilities: readonly string[]
  reason: string
}

interface PingProjectInfo {
  directory: string
  workspaceID: string | null
  projectID: string | null
  projectDirectory: string | null
  canonicalDirectory: string | null
}

interface PingOpenCodeInfo {
  name: string
  version: string
  channel: string
  versionVerified: boolean
  minimumSupported: string
  verifiedVersions: readonly string[]
}

interface PingCapabilitySummary {
  available: readonly string[]
  missingRequired: readonly string[]
  missingOptional: readonly string[]
}

interface PingRecoverySummary {
  lastKnownWorkingVersion: LastKnownWorkingVersion | null
  backupCount: number
  migrationCount: number
  compatibilityTestCount: number
}

interface PingReport {
  plugin: {
    id: string
    name: string
    version: string
    phase: string
    status: PluginOperationalStatus
    initializedAt: string | null
    errors: readonly string[]
    warnings: readonly string[]
    registered: RegisteredFeatures
    runtime: RuntimeInstanceInfo
  }
  opencode: PingOpenCodeInfo
  project: PingProjectInfo
  compatibility: CompatibilitySummary
  capabilities: PingCapabilitySummary
  futureWorkflows: {
    builder: WorkflowReadiness
    errorFixer: WorkflowReadiness
  }
  recovery: PingRecoverySummary
  phase3: {
    storageApi: boolean
    taskSchemaVersion: number
    checkpointSchemaVersion: number
    memorySchemaVersion: number
    projectKey: string
    resumeFoundation: string
    orchestration: string
  }
  phase4: {
    detectionLayer: boolean
    promptHook: boolean
    workflowsRegistered: number
    implementedStages: number
    orchestratorLoop: string
    naturalLanguageActivation: string
  }
  phase5: {
    builderStages: number
    implementedBuilderStages: number
    implementationHandler: boolean
    repairLoop: boolean
    status: string
  }
  timestamp: string
}

// Version and recovery foundation. Phase 3 adds the persistent-state recovery
// types and reports; automatic backup restore and destructive rollback remain
// reserved for a later phase.

interface VersionInfo {
  pluginVersion: string
  stateSchemaVersion: number
  builtForOpenCode: string
}

interface SupportedOpenCodeVersions {
  minimum: string
  verified: readonly string[]
  maximumMajor: number
}

interface LastKnownWorkingVersion {
  pluginVersion: string
  opencodeVersion: string
  recordedAt: string
  sessionID?: string
}

interface BackupMetadata {
  id: string
  createdAt: string
  pluginVersion: string
  reason: string
  path?: string
  checksum?: string
}

interface MigrationRecord {
  id: string
  fromVersion: string
  toVersion: string
  appliedAt: string
  status: "planned" | "applied" | "failed" | "rolled-back"
  notes?: string
}

interface CompatibilityTestResult {
  id: string
  testedAt: string
  opencodeVersion: string
  pluginVersion: string
  status: CompatibilityStatus
  capabilitiesChecked: number
  missingCapabilities: readonly string[]
  notes?: string
}

interface RecoveryState {
  lastKnownWorking?: LastKnownWorkingVersion
  backups: readonly BackupMetadata[]
  migrations: readonly MigrationRecord[]
  compatibilityTests: readonly CompatibilityTestResult[]
}

// ----------------------------------------------------------------------------
// Phase 2 foundations
// ----------------------------------------------------------------------------

interface ModelConfiguration {
  providerID: string
  id: string
  variant?: string
  label: string
}

type AgentMode = "primary" | "subagent" | "all"

type AgentRole =
  | "orchestrator"
  | "researcher"
  | "project-analyst"
  | "solution-planner"
  | "executor"
  | "quality-controller"
  | "full-app-tester"
  | "repair-planner"
  | "fix-executor"
  | "debugger"
  | "regression-tester"
  | "final-verifier"

interface AgentPermissionRule {
  action: string
  resource: string
  effect: "allow" | "ask" | "deny"
}

interface AgentDefinition {
  id: string
  name: string
  role: AgentRole
  description: string
  mode: AgentMode
  instructions: string
  permissions: readonly AgentPermissionRule[]
  steps: number
}

interface AgentRegistrationFailure {
  id: string
  error: string
}

interface AgentRegistrationSummary {
  expected: number
  registered: readonly string[]
  failed: readonly AgentRegistrationFailure[]
}

interface AgentRuntimeStatus {
  id: string
  name: string
  role: AgentRole
  description: string
  mode: string
  model: string | null
  registered: boolean
}

type AutoDevIntent = (typeof INTENT_CATEGORIES)[number]

interface IntentContext {
  hasActiveTask?: boolean
  projectExists?: boolean
}

interface IntentSignalMatch {
  intent: AutoDevIntent
  label: string
  weight: number
}

interface IntentScore {
  intent: AutoDevIntent
  score: number
  signals: readonly string[]
}

interface IntentClassification {
  intent: AutoDevIntent
  confidence: number
  scores: readonly IntentScore[]
  matchedSignals: readonly string[]
  requiresClarification: boolean
  clarificationQuestion?: string
  rationale: string
  context: IntentContext
}

type WorkflowRouteKind = "builder" | "error-fixer" | "testing" | "diagnostic" | "resume" | "clarify"

interface IntentRoute {
  intent: AutoDevIntent
  workflow: WorkflowRouteKind
  stages: readonly AgentRole[]
  mayModifyCode: boolean
  requiresVerification: boolean
  note: string
}

type HandoffStatus = "pending" | "in_progress" | "blocked" | "completed" | "failed" | "cancelled"
type HandoffPriority = "low" | "normal" | "high" | "critical"

interface ProjectContextSnapshot {
  projectDirectory: string
  relevantFiles: readonly string[]
  notes?: string
}

interface EvidenceItem {
  kind: "command" | "test" | "file" | "diff" | "log" | "note"
  summary: string
  reference?: string
}

interface HandoffError {
  code: string
  message: string
  retryable: boolean
}

interface SpecialistHandoff {
  schemaVersion: number
  taskID: string
  sourceAgent: string
  destinationAgent: string
  taskDescription: string
  projectContext: ProjectContextSnapshot
  requiredOutput: string
  dependencies: readonly string[]
  priority: HandoffPriority
  status: HandoffStatus
  filesAffected: readonly string[]
  evidence: readonly EvidenceItem[]
  errors: readonly HandoffError[]
  completionSummary?: string
  createdAt: string
  updatedAt: string
}

interface HandoffValidationResult {
  valid: boolean
  errors: readonly string[]
  warnings: readonly string[]
}

interface HandoffSelfTestCase {
  name: string
  expectedValid: boolean
  actualValid: boolean
  passed: boolean
  errorCount: number
}

interface HandoffSelfTestResult {
  passed: boolean
  cases: readonly HandoffSelfTestCase[]
}

interface SessionCorrelation {
  taskID?: string
  runID?: string
  stageID?: string
  subtaskID?: string
  attempt?: number
  instanceID?: string
  projectKey?: string
}

interface DelegationOptions {
  parentSessionID?: string
  projectDirectory: string
  promptImmediately?: boolean
  permissions?: readonly AgentPermissionRule[]
  correlation?: SessionCorrelation
}

interface DelegationResult {
  ok: boolean
  sessionID?: string
  agentID: string
  prompted: boolean
  errors: readonly string[]
  notes: readonly string[]
}

type TaskStatus = "pending" | "ready" | "running" | "completed" | "failed" | "blocked" | "cancelled"
type TaskPriority = "low" | "normal" | "high" | "critical"

interface TaskNode {
  id: string
  agentID: string
  description: string
  dependencies: readonly string[]
  ownedFiles: readonly string[]
  priority: TaskPriority
  status: TaskStatus
}

interface OwnershipConflict {
  file: string
  taskIDs: readonly string[]
}

interface PlannedWave {
  index: number
  taskIDs: readonly string[]
  deferredTaskIDs: readonly string[]
  reason: string
}

interface ParallelPlan {
  ok: boolean
  maxConcurrency: number
  waves: readonly PlannedWave[]
  conflicts: readonly OwnershipConflict[]
  errors: readonly string[]
}

interface ParallelSelfTestResult {
  passed: boolean
  waveCount: number
  conflictFiles: readonly string[]
  blockedAfterFailure: readonly string[]
  errors: readonly string[]
}

interface AgentsToolInput {
  request?: string
  hasActiveTask?: boolean
}

interface AgentsReport {
  plugin: {
    id: string
    version: string
    phase: string
    status: PluginOperationalStatus
  }
  model: {
    providerID: string
    id: string
    label: string
    centralized: boolean
  }
  agents: {
    expected: number
    registered: number
    missing: readonly string[]
    roster: readonly AgentRuntimeStatus[]
  }
  intent: {
    categories: readonly AutoDevIntent[]
    classifier: string
    classification?: IntentClassification
    route?: IntentRoute
  }
  delegation: {
    supported: boolean
    sessionCreate: boolean
    agentLookup: boolean
    note: string
  }
  handoff: {
    schemaVersion: number
    validator: string
    selfTest: HandoffSelfTestResult
  }
  parallel: {
    scheduler: string
    maxConcurrencyDefault: number
    selfTest: ParallelSelfTestResult
  }
  state: {
    storageAvailable: boolean
    taskSchemaVersion: number
    checkpointSchemaVersion: number
    memorySchemaVersion: number
    projectKey: string
    resumeFoundation: string
    orchestratorLoop: string
  }
  conversation: {
    detectionLayer: "registered" | "unavailable"
    promptHook: boolean
    actions: readonly ConversationalAction[]
    workflows: readonly WorkflowID[]
  }
  compatibility: {
    status: CompatibilityStatus
    phase1Ready: boolean
    workflowReady: boolean
    versionVerified: boolean
  }
  timestamp: string
}

// ----------------------------------------------------------------------------
// Phase 3: persistent state, task memory and recovery
// ----------------------------------------------------------------------------

interface ProjectIdentity {
  projectID: string | null
  projectKey: string
  canonicalPath: string
  displayPath: string
}

type StorageRecordKind =
  | "meta"
  | "task"
  | "checkpoints"
  | "history"
  | "memory"
  | "lock"
  | "backup"
  | "backup-index"
  | "workflow"
  | "event-ledger"
  | "commit-journal"

interface StorageEnvelope<T> {
  schemaVersion: number
  kind: StorageRecordKind
  recordID: string
  projectKey: string
  projectPath: string
  createdAt: string
  updatedAt: string
  revision: number
  data: T
}

type StorageReadFailureReason =
  | "missing"
  | "invalid-envelope"
  | "project-mismatch"
  | "unsupported-version"
  | "invalid-data"

interface StorageReadSuccess<T> {
  ok: true
  key: string
  envelope: StorageEnvelope<T>
  migrated: boolean
  migrationsApplied: readonly string[]
}

interface StorageReadFailure {
  ok: false
  key: string
  reason: StorageReadFailureReason
  message: string
  rawSchemaVersion?: number
  rawRecordID?: string
}

type StorageReadResult<T> = StorageReadSuccess<T> | StorageReadFailure

interface ValidationOutcome<T> {
  valid: boolean
  data?: T
  errors: readonly string[]
  warnings: readonly string[]
}

interface StorageWriteOptions {
  expectedRevision?: number
  backup?: boolean
  allowOlder?: boolean
  now?: string
  reason?: string
}

interface StorageWriteResult {
  ok: boolean
  key: string
  revision?: number
  backupKey?: string
  errors: readonly string[]
  warnings: readonly string[]
}

interface StorageHealthRecord {
  key: string
  kind: string
  status: "ok" | "corrupted" | "unsupported" | "foreign-project"
  schemaVersion?: number
  message?: string
}

interface ProjectScanEntry {
  key: string
  suffix: string
  kind: StorageRecordKind | "unknown"
  raw: unknown
}

interface ProjectScanResult {
  entries: readonly ProjectScanEntry[]
  health: readonly StorageHealthRecord[]
  truncated: boolean
}

type AutoDevTaskStatus =
  | "CREATED"
  | "QUEUED"
  | "ANALYSING"
  | "PLANNING"
  | "READY"
  | "EXECUTING"
  | "TESTING"
  | "REPAIRING"
  | "VERIFYING"
  | "PAUSED"
  | "WAITING_FOR_PROVIDER"
  | "INTERRUPTED"
  | "BLOCKED"
  | "COMPLETED"
  | "FAILED"
  | "CANCELLED"

type TaskStage =
  | "intake"
  | "research"
  | "analysis"
  | "planning"
  | "ready"
  | "implementation"
  | "testing"
  | "repair"
  | "verification"
  | "finalization"

type PlanStepStatus = "pending" | "in_progress" | "completed" | "failed" | "blocked" | "skipped"

interface PlanStep {
  id: string
  description: string
  owner: AgentRole
  status: PlanStepStatus
  acceptanceCriteria: readonly string[]
}

interface WorkItem {
  id: string
  description: string
  status: "pending" | "in_progress" | "completed" | "failed" | "blocked"
  evidence: readonly EvidenceItem[]
}

interface TaskBlocker {
  id: string
  reason: string
  source: string
  createdAt: string
  resolvedAt?: string
}

interface TaskTestResult {
  id: string
  command: string
  status: "passed" | "failed" | "blocked" | "not_run"
  exitCode?: number
  summary: string
  evidence: readonly EvidenceItem[]
  timestamp: string
}

interface AutoDevTask {
  schemaVersion: number
  taskID: string
  project: ProjectIdentity
  originalRequest: string
  requestFingerprint: string
  intent: AutoDevIntent
  intentConfidence: number
  workflow: WorkflowRouteKind
  status: AutoDevTaskStatus
  stage: TaskStage
  currentSpecialist: AgentRole | null
  assignedAgents: readonly AgentRole[]
  description: string
  implementationPlan: readonly PlanStep[]
  acceptanceCriteria: readonly string[]
  dependencies: readonly string[]
  completedWork: readonly WorkItem[]
  pendingWork: readonly WorkItem[]
  failedWork: readonly WorkItem[]
  blockers: readonly TaskBlocker[]
  changedFiles: readonly string[]
  testResults: readonly TaskTestResult[]
  verificationEvidence: readonly EvidenceItem[]
  childSessionIDs: readonly string[]
  stageCommits?: Readonly<Record<string, { attempt: number; commitKey: string }>>
  createdAt: string
  updatedAt: string
  lastCheckpointID: string | null
  completedAt: string | null
}

interface CheckpointAgentResult {
  agent: AgentRole
  sessionID?: string
  summary: string
  evidence: readonly EvidenceItem[]
}

interface TaskCheckpoint {
  schemaVersion: number
  checkpointID: string
  taskID: string
  projectKey: string
  stage: TaskStage
  status: AutoDevTaskStatus
  completedOperations: readonly string[]
  pendingOperations: readonly string[]
  agentResults: readonly CheckpointAgentResult[]
  dependencies: readonly string[]
  filesChanged: readonly string[]
  verificationEvidence: readonly EvidenceItem[]
  createdAt: string
  reason: string
  valid: boolean
  workflowID?: WorkflowID
  workflowVersion?: number
  completedStageIDs?: readonly string[]
  stageArtifacts?: Readonly<Record<string, unknown>>
  fileOwnership?: readonly { taskID: string; files: readonly string[] }[]
  pendingSessionIDs?: readonly string[]
  retryCounts?: Readonly<Record<string, number>>
  blockers?: readonly TaskBlocker[]
  lastFailure?: FailureRecord | null
  resumeInstructions?: string
  projectNamespace?: string
  commitKey?: string
}

interface CheckpointCollection {
  schemaVersion: number
  taskID: string
  projectKey: string
  checkpoints: readonly TaskCheckpoint[]
  prunedCheckpointIDs: readonly string[]
  updatedAt: string
}

interface CheckpointValidation {
  valid: boolean
  errors: readonly string[]
  warnings: readonly string[]
}

interface CheckpointRestoreResult {
  checkpoint?: TaskCheckpoint
  rejected: readonly { checkpointID: string; errors: readonly string[] }[]
}

type TaskEventType =
  | "task.created"
  | "intent.classified"
  | "workflow.selected"
  | "agent.assigned"
  | "child-session.created"
  | "stage.started"
  | "stage.completed"
  | "file.modified"
  | "test.executed"
  | "test.passed"
  | "test.failed"
  | "repair.attempted"
  | "blocker.encountered"
  | "checkpoint.saved"
  | "task.interrupted"
  | "task.resumed"
  | "task.completed"
  | "task.cancelled"
  | "task.status.changed"
  | "memory.updated"
  | "storage.recovered"
  | "migration.applied"
  | "orchestration.reported"

type EventMetadataValue = string | number | boolean | null

interface TaskEvent {
  schemaVersion: number
  eventID: string
  taskID: string
  projectKey: string
  type: TaskEventType
  timestamp: string
  source: string
  metadata: Readonly<Record<string, EventMetadataValue>>
}

interface TaskHistory {
  schemaVersion: number
  taskID: string
  projectKey: string
  events: readonly TaskEvent[]
  prunedEventCount: number
  updatedAt: string
}

type MemoryCategory =
  | "project"
  | "architecture"
  | "dependency"
  | "constraint"
  | "test-command"
  | "decision"
  | "task-reference"

type MemoryVerification = "verified" | "unverified" | "disputed"

interface MemoryEntry {
  entryID: string
  category: MemoryCategory
  key: string
  value: string
  source: string
  confidence: number
  verification: MemoryVerification
  evidenceReference?: string
  createdAt: string
  updatedAt: string
}

interface ProjectMemory {
  schemaVersion: number
  project: ProjectIdentity
  entries: readonly MemoryEntry[]
  updatedAt: string
}

interface BackupRecord {
  backupID: string
  createdAt: string
  reason: string
  sourceKey: string
  recordID: string
  kind: StorageRecordKind
  schemaVersion: number
  checksum: string
  sizeBytes: number
}

interface BackupIndex {
  schemaVersion: number
  projectKey: string
  backups: readonly BackupRecord[]
  prunedBackupIDs: readonly string[]
  updatedAt: string
}

interface ProjectLock {
  lockID: string
  projectKey: string
  taskID: string | null
  owner: string
  acquiredAt: string
  heartbeatAt: string
  expiresAt: string
}

interface ProjectMetaRecord {
  schemaVersion: number
  project: ProjectIdentity
  pluginVersion: string
  createdAt: string
  updatedAt: string
  schemaVersions: {
    state: number
    task: number
    checkpoint: number
    history: number
    memory: number
    workflow: number
  }
  migrationHistory: readonly MigrationRecord[]
  lastKnownWorkingVersion?: LastKnownWorkingVersion
}

interface MigrationStep {
  id: string
  fromVersion: number
  toVersion: number
  description: string
  migrate: (value: Record<string, unknown>) => Record<string, unknown>
}

interface MigrationOutcome<T> {
  ok: boolean
  data?: T
  fromVersion: number
  toVersion: number
  migrationsApplied: readonly string[]
  errors: readonly string[]
}

interface TaskSummary {
  taskID: string
  status: AutoDevTaskStatus
  stage: TaskStage
  intent: AutoDevIntent
  workflow: WorkflowRouteKind
  currentSpecialist: AgentRole | null
  createdAt: string
  updatedAt: string
  blockerCount: number
  lastCheckpointID: string | null
}

interface TaskListResult {
  tasks: readonly TaskSummary[]
  failures: readonly { taskID: string; reason: string; message: string }[]
  truncated: boolean
}

interface TasksToolInput {
  includeCompleted?: boolean
  limit?: number
}

interface TasksReport {
  project: ProjectIdentity
  counts: {
    total: number
    active: number
    interrupted: number
    blocked: number
    waitingForProvider: number
    completed: number
    failed: number
    cancelled: number
  }
  tasks: readonly TaskSummary[]
  failures: readonly { taskID: string; reason: string; message: string }[]
  truncated: boolean
  timestamp: string
}

interface TaskToolInput {
  taskID: string
}

interface TaskDetailReport {
  found: boolean
  taskID: string
  task?: AutoDevTask
  checkpoints?: {
    total: number
    valid: number
    invalid: number
    latest?: TaskCheckpoint
    entries: readonly {
      checkpointID: string
      stage: TaskStage
      status: AutoDevTaskStatus
      createdAt: string
      valid: boolean
    }[]
  }
  history?: {
    total: number
    pruned: number
    events: readonly TaskEvent[]
  }
  workflowRun?: WorkflowRunRecord
  runtime: RuntimeInstanceInfo
  commitAudit: StageCommitAudit
  resume?: {
    eligible: boolean
    reason: string
    validCheckpoint: boolean
    pendingSessions: readonly string[]
    historicalSessions: readonly string[]
    terminalSessions: readonly string[]
    unknownSessions: readonly string[]
    projectNamespace: string
    workflowType: WorkflowRouteKind
    lastCompletedStage: string | null
    currentOrFailedStage: string | null
    providerRetryAt: string | null
    providerRetryRemainingMs: number
    explicitContinuationSupported: boolean
    recoveryEligibility: "eligible" | "needs-explicit-id" | "waiting-for-provider" | "not-recoverable"
    recoveryReason: string
  }
  errors: readonly string[]
  timestamp: string
}

interface MemoryReport {
  project: ProjectIdentity
  entries: readonly MemoryEntry[]
  counts: {
    total: number
    verified: number
    unverified: number
    disputed: number
  }
  updatedAt: string | null
  readStatus: "ok" | "missing" | "error"
  error?: string
  timestamp: string
}

interface RecoveryIssue {
  severity: "info" | "warning" | "error"
  code: string
  message: string
  taskID?: string
  key?: string
}

interface RecoveryReport {
  project: ProjectIdentity
  storage: {
    available: boolean
    recordsScanned: number
    entriesByKind: Readonly<Record<string, number>>
    health: readonly StorageHealthRecord[]
    truncated: boolean
  }
  schemaVersions: {
    state: number
    task: number
    checkpoint: number
    history: number
    memory: number
    workflow: number
  }
  corruptedRecords: readonly StorageHealthRecord[]
  foreignProjectRecords: readonly StorageHealthRecord[]
  backupIndex: {
    readable: boolean
    backups: number
    pruned: number
    latest?: BackupRecord
  }
  lock: {
    status: "none" | "active" | "stale" | "corrupted"
    lock?: ProjectLock
  }
  staleTasks: readonly string[]
  duplicateTaskIDs: readonly string[]
  taskFailures: readonly { taskID: string; reason: string; message: string }[]
  migrations: readonly MigrationRecord[]
  recoveryReadiness: "ready" | "degraded" | "blocked"
  issues: readonly RecoveryIssue[]
  recoverableTasks: readonly RecoverableTaskRecord[]
  providerWaitingTasks: readonly string[]
  lastFailure: FailureRecord | null
  reliabilitySelfTest: ReliabilitySelfTestResult
  timestamp: string
}

interface ResumeCandidate {
  taskID: string
  status: AutoDevTaskStatus
  stage: TaskStage
  intent: AutoDevIntent
  updatedAt: string
  lastCheckpointID: string | null
  blockerCount: number
  pendingWorkCount: number
}

interface ResumeOptions {
  taskID?: string
  request?: string
  now?: string
}

interface TaskIDExtraction {
  validTaskIDs: readonly string[]
  malformedTokens: readonly string[]
}

interface ResumeTaskCandidate {
  taskID: string
  status: AutoDevTaskStatus
  workflow: WorkflowRouteKind
  runStatus?: WorkflowRunStatus
  providerRetryAtMs?: number
}

interface ResumeSelectionResult {
  selectedTaskID?: string
  requiresClarification: boolean
  question?: string
  errors: readonly string[]
  reason: string
}

interface ResumePreparation {
  project: ProjectIdentity
  candidates: readonly ResumeCandidate[]
  requestedTaskID?: string
  selectedTaskID?: string
  requiresClarification: boolean
  clarificationQuestion?: string
  checkpoint?: TaskCheckpoint
  rejectedCheckpoints: readonly { checkpointID: string; errors: readonly string[] }[]
  validation: {
    projectMatches: boolean
    checkpointValid: boolean
    capabilitiesAvailable: boolean
    errors: readonly string[]
    warnings: readonly string[]
  }
  contextSummary: string
  alreadyCompletedWork: readonly string[]
  pendingWork: readonly string[]
  providerWait?: {
    taskID: string
    retryAt: string
    remainingMs: number
    category?: FailureCategory
  }
  lastFailure?: FailureRecord | null
}

interface TaskCreationInput {
  request: string
  classification: IntentClassification
  route: IntentRoute
  description?: string
  acceptanceCriteria?: readonly string[]
  plan?: readonly PlanStep[]
  dependencies?: readonly string[]
  allowDuplicate?: boolean
}

interface TaskCreationResult {
  ok: boolean
  task?: AutoDevTask
  errors: readonly string[]
  warnings: readonly string[]
  duplicateOf?: string
}

interface TransitionContext {
  reason?: string
  blockerReason?: string
  repairAuthorized?: boolean
  verificationEvidence?: readonly EvidenceItem[]
  verificationPassed?: boolean
  source?: string
  sessionID?: string
  now?: string
}

interface TaskTransitionResult {
  ok: boolean
  task?: AutoDevTask
  from?: AutoDevTaskStatus
  to?: AutoDevTaskStatus
  errors: readonly string[]
  warnings: readonly string[]
}

interface CheckpointSaveOptions {
  reason: string
  completedOperations?: readonly string[]
  pendingOperations?: readonly string[]
  agentResults?: readonly CheckpointAgentResult[]
  filesChanged?: readonly string[]
  verificationEvidence?: readonly EvidenceItem[]
  stage?: TaskStage
  status?: AutoDevTaskStatus
  now?: string
  run?: WorkflowRunRecord
  commitKey?: string
}

interface CheckpointSaveResult {
  ok: boolean
  checkpoint?: TaskCheckpoint
  errors: readonly string[]
  warnings: readonly string[]
}

interface MemoryEntryInput {
  category: MemoryCategory
  key: string
  value: string
  source: string
  confidence: number
  verification: MemoryVerification
  evidenceReference?: string
  now?: string
}

interface MemoryUpsertResult {
  ok: boolean
  entry?: MemoryEntry
  errors: readonly string[]
  warnings: readonly string[]
}

interface LockResult {
  ok: boolean
  lock?: ProjectLock
  errors: readonly string[]
  warnings: readonly string[]
}

// ----------------------------------------------------------------------------
// Phase 4: conversational detection, orchestration and workflow engine
// ----------------------------------------------------------------------------

type ConversationalAction =
  | "NO_ACTIVATION"
  | "INVESTIGATE"
  | "ACTIVATE_BUILDER"
  | "ACTIVATE_ERROR_FIXER"
  | "ACTIVATE_TESTING"
  | "CONTINUE_TASK"
  | "EXPLAIN"

interface ConversationTurn {
  role: "user" | "assistant"
  text: string
}

interface ConversationalContext {
  sessionID: string
  recentTurns: readonly ConversationTurn[]
  activeTaskIDs: readonly string[]
  hasActiveTask: boolean
}

interface ConversationalDecision {
  action: ConversationalAction
  intent: AutoDevIntent
  confidence: number
  source: "deterministic" | "ai" | "fallback"
  reason: string
  signals: readonly string[]
  requiresClarification: boolean
  clarificationQuestion?: string
  resolvedReference?: string
  contextSummary: string
}

interface ConversationalAssessment {
  decision?: ConversationalDecision
  ambiguous: boolean
  reason: string
  signals: readonly string[]
}

type WorkflowID = "builder" | "testing" | "error-fixer" | "explain" | "resume"

interface WorkflowStageDefinition {
  id: string
  name: string
  agent: AgentRole | null
  prerequisites: readonly string[]
  implemented: boolean
  parallelGroup?: string
  maxRetries: number
  expectedOutput: string
  completionCriteria: readonly string[]
  handler?: StageHandlerID
}

interface WorkflowDefinition {
  id: WorkflowID
  name: string
  intent: AutoDevIntent
  stages: readonly WorkflowStageDefinition[]
}

type WorkflowRunStatus =
  | "planned"
  | "running"
  | "paused"
  | "blocked"
  | "completed"
  | "failed"
  | "cancelled"

interface WorkflowStageResult {
  stageID: string
  agent: AgentRole | null
  status: "completed" | "failed" | "blocked" | "skipped"
  sessionID?: string
  summary: string
  evidence: readonly EvidenceItem[]
  filesAffected: readonly string[]
  artifacts: Readonly<Record<string, unknown>>
  attempts: number
  errors: readonly string[]
}

interface WorkflowRunRecord {
  schemaVersion: number
  runID: string
  taskID: string
  projectKey: string
  workflow: WorkflowID
  status: WorkflowRunStatus
  currentStageID: string | null
  stageResults: readonly WorkflowStageResult[]
  orchestratorSessionID: string | null
  startedAt: string
  updatedAt: string
  completedAt: string | null
  errors: readonly string[]
  failures: readonly FailureRecord[]
  waitingForProvider: boolean
  stepsUsed: number
}

interface OrchestrationRequest {
  sessionID: string
  userMessage: string
  decision: ConversationalDecision
  now?: string
}

interface OrchestrationResult {
  ok: boolean
  taskID?: string
  runID?: string
  workflow?: WorkflowID
  status: "started" | "resumed" | "blocked" | "rejected" | "completed" | "paused"
  summary: string
  errors: readonly string[]
  warnings: readonly string[]
}

interface StageExecutionOptions {
  parentSessionID: string
  orchestratorSessionID: string
  timeoutMs: number
  now: string
}

interface StageExecutionOutcome {
  stage: WorkflowStageDefinition
  result: WorkflowStageResult
  handoffValid: boolean
  validationErrors: readonly string[]
}

interface SpecialistStageResult {
  status: "completed" | "failed" | "blocked"
  summary: string
  evidence: readonly EvidenceItem[]
  filesAffected: readonly string[]
  errors: readonly string[]
  artifacts: Readonly<Record<string, unknown>>
}

interface WorkflowExecutionResult {
  ok: boolean
  run: WorkflowRunRecord
  task: AutoDevTask
  report: string
  errors: readonly string[]
}

interface SessionCompletionResult {
  status: "completed" | "timeout" | "interrupted" | "failed"
  outcome?: string
  lastAssistantText?: string
  providerError?: ProviderErrorInfo
  errors: readonly string[]
}

interface DetectToolInput {
  message: string
  recentTurns?: readonly ConversationTurn[]
  hasActiveTask?: boolean
}

interface WorkflowsReport {
  plugin: {
    id: string
    version: string
    phase: string
  }
  workflows: readonly {
    id: WorkflowID
    name: string
    intent: AutoDevIntent
    stages: readonly {
      id: string
      name: string
      agent: AgentRole | null
      implemented: boolean
      parallelGroup?: string
      prerequisites: readonly string[]
    }[]
    implementedStages: number
    totalStages: number
  }[]
  detectionActions: readonly ConversationalAction[]
  timestamp: string
}

// ----------------------------------------------------------------------------
// Phase 5: autonomous Builder artifacts
// ----------------------------------------------------------------------------

type StageHandlerID = "implementation" | "builder-repair"

interface BuilderRequirementsArtifact {
  outcome: string
  explicitRequirements: readonly string[]
  impliedRequirements: readonly string[]
  constraints: readonly string[]
  projectKind: "new" | "existing" | "unknown"
  unclearRequirements: readonly string[]
  researchNeeded: boolean
}

interface BuilderPlanTask {
  id: string
  objective: string
  description: string
  agent: AgentRole
  files: readonly string[]
  dependencies: readonly string[]
  acceptanceCriteria: readonly string[]
}

interface BuilderPlanArtifact {
  tasks: readonly BuilderPlanTask[]
  architectureDecisions: readonly string[]
  riskLevel: "low" | "medium" | "high"
}

interface BuilderImplementationArtifact {
  tasksCompleted: readonly string[]
  tasksFailed: readonly string[]
  filesChanged: readonly string[]
  checksRun: readonly string[]
}

interface BuilderTaskResult {
  taskID: string
  status: "completed" | "failed" | "blocked"
  sessionID?: string
  summary: string
  evidence: readonly EvidenceItem[]
  filesAffected: readonly string[]
  checksRun: readonly string[]
  errors: readonly string[]
  attempts: number
}

interface BuilderReviewArtifact {
  approved: boolean
  findings: readonly string[]
  requiredCorrections: readonly string[]
}

interface BuilderTestingArtifact {
  testsExecuted: boolean
  testsPassed: boolean
  commands: readonly string[]
  failures: readonly string[]
  unavailable: readonly string[]
}

interface BuilderVerificationArtifact {
  verification: "VERIFIED" | "REJECTED" | "BLOCKED"
  acceptanceCriteriaMet: readonly string[]
  unresolvedIssues: readonly string[]
}

// ----------------------------------------------------------------------------
// Phase 5.5: reliability, recovery and ownership auditing
// ----------------------------------------------------------------------------

type FailureCategory =
  | "PROVIDER_RATE_LIMIT"
  | "PROVIDER_UNAVAILABLE"
  | "PROVIDER_AUTHENTICATION"
  | "PROVIDER_PERMISSION"
  | "NETWORK_FAILURE"
  | "CONTEXT_LIMIT"
  | "SPECIALIST_STEP_LIMIT"
  | "SPECIALIST_TIMEOUT"
  | "SPECIALIST_INTERRUPTED"
  | "INVALID_STRUCTURED_RESULT"
  | "MISSING_EVIDENCE"
  | "ARTIFACT_VALIDATION_FAILURE"
  | "FILE_OWNERSHIP_VIOLATION"
  | "LOCK_CONFLICT"
  | "CHECKPOINT_CORRUPTION"
  | "UNSUPPORTED_CAPABILITY"
  | "UNKNOWN_FAILURE"

interface ProviderErrorInfo {
  type: string
  message: string
  status?: number
  retryAfterMs?: number
}

interface FailureRecoveryInfo {
  strategy: string
  attempted: boolean
  succeeded: boolean
  notes: string
}

interface FailureRecord {
  failureID: string
  category: FailureCategory
  taskID: string
  stageID?: string
  specialist?: AgentRole
  sessionID?: string
  attempt: number
  timestamp: string
  message: string
  signature: string
  diagnostics: Readonly<Record<string, string | number | boolean | null>>
  recovery: FailureRecoveryInfo
}

interface ProviderRetryDecision {
  retry: boolean
  delayMs: number
  reason: string
  waitForProvider: boolean
}

interface OwnershipAudit {
  available: boolean
  reason?: string
  baselineFiles: readonly string[]
  actualChangedFiles: readonly string[]
  reportedFiles: readonly string[]
  unreportedFiles: readonly string[]
  phantomFiles: readonly string[]
  outOfScopeFiles: readonly string[]
  passed: boolean
}

interface ReliabilitySelfTestCase {
  name: string
  passed: boolean
  details?: unknown
}

interface ReliabilitySelfTestResult {
  passed: boolean
  cases: readonly ReliabilitySelfTestCase[]
}

interface RecoverableTaskRecord {
  taskID: string
  status: AutoDevTaskStatus
  workflow?: WorkflowID
  workflowStatus?: WorkflowRunStatus
  historicalSessionIDs: readonly string[]
  pendingSessionIDs: readonly string[]
  activePendingSessions: readonly string[]
  stale: boolean
  recoveryEligible: boolean
  reason: string
}

interface WorkflowStageEvent {
  eventID: string
  instanceID: string
  timestamp: string
  result: WorkflowStageResult
}

interface StageEventState {
  results: readonly WorkflowStageResult[]
  processedEventIDs: readonly string[]
  cancelled: boolean
  currentInstanceID: string
  currentInstanceInitializedAt: string
}

interface StageEventApplication {
  accepted: boolean
  reason: string
  state: StageEventState
}

interface PathBoundaryResult {
  allowed: boolean
  normalized?: string
  reason: string
}

type RepairCommandRisk = "safe" | "approval-required" | "deny"

interface RepairCommandClassification {
  risk: RepairCommandRisk
  reason: string
}

interface RepairPermissionDecision {
  effect?: "allow" | "ask" | "deny"
  reason?: string
}

type EventLedgerStatus = "processing" | "processed" | "failed"

interface EventLedgerEvent {
  eventID: string
  taskID: string
  runID: string
  stageID: string
  attempt: number
  sessionID: string
  instanceID: string
}

interface EventLedgerRecord {
  schemaVersion: number
  eventKey: string
  eventID: string
  taskID: string
  runID: string
  stageID: string
  attempt: number
  sessionID: string
  instanceID: string
  status: EventLedgerStatus
  outcome: string
  reason: string
  attempts: number
  startedAt: string
  updatedAt: string
}

interface EventLedgerDecision {
  accepted: boolean
  reason: string
  record?: EventLedgerRecord
}

interface StageCommitAuditFinding {
  code: string
  severity: "info" | "warning" | "error"
  message: string
  stageID?: string
}

interface StageCommitAudit {
  consistent: boolean
  checkedStageResults: number
  checkedCheckpoints: number
  findings: readonly StageCommitAuditFinding[]
}

interface StageCommitAuditInput {
  taskStatus: AutoDevTaskStatus
  verificationEvidenceCount: number
  runStatus?: WorkflowRunStatus
  stageResults: readonly WorkflowStageResult[]
  checkpoints: readonly {
    checkpointID: string
    createdAt: string
    completedStageIDs?: readonly string[]
    retryCounts?: Readonly<Record<string, number>>
  }[]
}

interface StageCommitIdentity {
  taskID: string
  runID: string
  stageID: string
  attempt: number
  sessionID: string
}

type StageCommitPhase =
  | "PREPARED"
  | "RUN_PERSISTED"
  | "TASK_PROJECTED"
  | "CHECKPOINT_PERSISTED"
  | "COMMITTED"
  | "FAILED"
  | "REQUIRES_REVIEW"

interface StageCommitJournal {
  schemaVersion: number
  commitKey: string
  identity: StageCommitIdentity
  instanceID: string
  phase: StageCommitPhase
  createdAt: string
  updatedAt: string
  runRevisionBefore?: number
  runRevisionAfter?: number
  taskRevisionBefore?: number
  taskRevisionAfter?: number
  checkpointID?: string
  resultStatus: WorkflowStageResult["status"]
  resultSummary: string
  notes: readonly string[]
  lastError?: string
}

interface StageCommitEffects {
  readJournal: (
    commitKey: string,
  ) => Promise<{ journal?: StageCommitJournal; revision?: number; errors: readonly string[] }>
  writeJournal: (
    journal: StageCommitJournal,
    expectedRevision?: number,
  ) => Promise<{ ok: boolean; revision?: number; errors: readonly string[] }>
  readRun: () => Promise<{ run?: WorkflowRunRecord; revision?: number; errors: readonly string[] }>
  writeRun: (
    run: WorkflowRunRecord,
    expectedRevision: number,
  ) => Promise<{ ok: boolean; revision?: number; errors: readonly string[] }>
  readTask: () => Promise<{ task?: AutoDevTask; revision?: number; errors: readonly string[] }>
  projectTask: (input: {
    identity: StageCommitIdentity
    run: WorkflowRunRecord
  }) => Promise<{
    ok: boolean
    taskRevision?: number
    checkpointID?: string
    errors: readonly string[]
  }>
  saveCheckpoint: (input: {
    identity: StageCommitIdentity
    commitKey: string
  }) => Promise<{ ok: boolean; checkpointID?: string; errors: readonly string[] }>
}

interface StageCommitResult {
  ok: boolean
  phase: StageCommitPhase
  commitKey: string
  journal?: StageCommitJournal
  errors: readonly string[]
  requiresReview: boolean
}

// ============================================================================
// 04. COMPATIBILITY MANAGER
// ============================================================================

const CAPABILITY_SPECS: readonly CapabilitySpec[] = [
  // Phase 1 requirements.
  {
    id: "app.version",
    path: ["app", "version"],
    kind: "value",
    requirement: "phase1",
    description: "Running OpenCode version is exposed on the plugin context.",
  },
  {
    id: "location.directory",
    path: ["location", "directory"],
    kind: "value",
    requirement: "phase1",
    description: "Current project directory is exposed on the plugin context.",
  },
  {
    id: "tool.transform",
    path: ["tool", "transform"],
    kind: "method",
    requirement: "phase1",
    description: "Plugins can register custom tools.",
  },
  {
    id: "command.transform",
    path: ["command", "transform"],
    kind: "method",
    requirement: "phase1",
    description: "Plugins can register slash commands.",
  },
  {
    id: "session.synthetic",
    path: ["session", "synthetic"],
    kind: "method",
    requirement: "phase1",
    description: "Commands can write a diagnostic message into a session.",
  },

  // Required by the future autonomous workflows.
  {
    id: "session.create",
    path: ["session", "create"],
    kind: "method",
    requirement: "workflow",
    description: "The orchestrator can create child sessions.",
  },
  {
    id: "session.prompt",
    path: ["session", "prompt"],
    kind: "method",
    requirement: "workflow",
    description: "The orchestrator can send prompts to specialist sessions.",
  },
  {
    id: "session.context",
    path: ["session", "context"],
    kind: "method",
    requirement: "workflow",
    description: "The orchestrator can read specialist results.",
  },
  {
    id: "session.wait",
    path: ["session", "wait"],
    kind: "method",
    requirement: "workflow",
    description: "The orchestrator can wait for a specialist session to finish.",
  },
  {
    id: "session.interrupt",
    path: ["session", "interrupt"],
    kind: "method",
    requirement: "workflow",
    description: "The orchestrator can stop running specialist sessions.",
  },
  {
    id: "session.switchAgent",
    path: ["session", "switchAgent"],
    kind: "method",
    requirement: "workflow",
    description: "The orchestrator can route a session to another specialist.",
  },
  {
    id: "session.switchModel",
    path: ["session", "switchModel"],
    kind: "method",
    requirement: "workflow",
    description: "The orchestrator can change a session model.",
  },
  {
    id: "agent.list",
    path: ["agent", "list"],
    kind: "method",
    requirement: "workflow",
    description: "The orchestrator can inspect registered agents.",
  },
  {
    id: "agent.get",
    path: ["agent", "get"],
    kind: "method",
    requirement: "workflow",
    description: "The orchestrator can validate an agent before delegating.",
  },
  {
    id: "agent.transform",
    path: ["agent", "transform"],
    kind: "method",
    requirement: "workflow",
    description: "The plugin can register specialist agents.",
  },
  {
    id: "storage.get",
    path: ["storage", "get"],
    kind: "method",
    requirement: "workflow",
    description: "The plugin can read durable project state.",
  },
  {
    id: "storage.set",
    path: ["storage", "set"],
    kind: "method",
    requirement: "workflow",
    description: "The plugin can write durable project state.",
  },
  {
    id: "event.subscribe",
    path: ["event", "subscribe"],
    kind: "method",
    requirement: "workflow",
    description: "The plugin can observe session events.",
  },

  // Useful but not required for the first workflows.
  {
    id: "session.hook",
    path: ["session", "hook"],
    kind: "method",
    requirement: "optional",
    description: "The plugin can hook session lifecycle and model requests.",
  },
  {
    id: "permission.assert",
    path: ["permission", "assert"],
    kind: "method",
    requirement: "optional",
    description: "The plugin can evaluate permission rules.",
  },
  {
    id: "permission.hook",
    path: ["permission", "hook"],
    kind: "method",
    requirement: "workflow",
    description: "The plugin can evaluate repair permission requests.",
  },
  {
    id: "worktree.create",
    path: ["worktree", "create"],
    kind: "method",
    requirement: "optional",
    description: "The plugin can create isolated Git worktrees.",
  },
  {
    id: "skill.transform",
    path: ["skill", "transform"],
    kind: "method",
    requirement: "optional",
    description: "The plugin can register skills.",
  },
  {
    id: "mcp.transform",
    path: ["mcp", "transform"],
    kind: "method",
    requirement: "optional",
    description: "The plugin can inspect or adjust MCP servers.",
  },
  {
    id: "vcs.get",
    path: ["vcs", "get"],
    kind: "method",
    requirement: "optional",
    description: "The plugin can read repository information.",
  },
  {
    id: "vcs.status",
    path: ["vcs", "status"],
    kind: "method",
    requirement: "optional",
    description: "The plugin can audit actual working-copy changes.",
  },
  {
    id: "model.list",
    path: ["model", "list"],
    kind: "method",
    requirement: "optional",
    description: "The plugin can inspect available models.",
  },
  {
    id: "plugin.list",
    path: ["plugin", "list"],
    kind: "method",
    requirement: "optional",
    description: "The plugin can inspect loaded plugins.",
  },
  {
    id: "experimental.generate.text",
    path: ["experimental", "generate", "text"],
    kind: "method",
    requirement: "optional",
    description: "The plugin can request a transient model generation.",
  },
]

const SUPPORTED_OPENCODE_VERSIONS: SupportedOpenCodeVersions = {
  minimum: MINIMUM_SUPPORTED_OPENCODE_VERSION,
  verified: VERIFIED_OPENCODE_VERSIONS,
  maximumMajor: MAXIMUM_SUPPORTED_OPENCODE_MAJOR,
}

const AUTODEV_VERSION_INFO: VersionInfo = {
  pluginVersion: PLUGIN_VERSION,
  stateSchemaVersion: STATE_SCHEMA_VERSION,
  builtForOpenCode: MINIMUM_SUPPORTED_OPENCODE_VERSION,
}

function buildCompatibilityReport(ctx: PluginSetupContext): CompatibilityReport {
  const opencodeVersion = safeAppVersion(ctx) ?? "unknown"
  const parsedVersion = parseSemver(opencodeVersion)
  const versionVerified = parsedVersion !== undefined && VERIFIED_OPENCODE_VERSIONS.includes(opencodeVersion as (typeof VERIFIED_OPENCODE_VERSIONS)[number])
  const versionWithinSupportedRange = isVersionWithinSupportedRange(parsedVersion)

  const capabilities = CAPABILITY_SPECS.map((spec) =>
    evaluateCapability(ctx, spec, versionVerified),
  )

  const phase1Missing = capabilities.filter(
    (capability) => capability.requirement === "phase1" && !capability.present,
  )
  const workflowMissing = capabilities.filter(
    (capability) => capability.requirement === "workflow" && !capability.present,
  )

  const phase1Ready = phase1Missing.length === 0
  const workflowReady = workflowMissing.length === 0

  const reasons: string[] = []
  const warnings: string[] = []

  if (!phase1Ready) {
    reasons.push(`Missing Phase 1 capabilities: ${phase1Missing.map((item) => item.id).join(", ")}`)
  }
  if (parsedVersion === undefined) {
    warnings.push(`Could not parse the running OpenCode version "${opencodeVersion}".`)
  } else if (parsedVersion.major < 2) {
    reasons.push(
      `OpenCode major version ${parsedVersion.major} is below the supported major ${MAXIMUM_SUPPORTED_OPENCODE_MAJOR}.`,
    )
  } else if (parsedVersion.major > MAXIMUM_SUPPORTED_OPENCODE_MAJOR) {
    warnings.push(
      `OpenCode major version ${parsedVersion.major} is newer than the verified major ${MAXIMUM_SUPPORTED_OPENCODE_MAJOR}.`,
    )
  }

  if (!versionVerified) {
    warnings.push(
      `OpenCode ${opencodeVersion} is not in the verified set (${VERIFIED_OPENCODE_VERSIONS.join(", ")}); capabilities are present but behavior is unverified.`,
    )
  }
  if (!versionWithinSupportedRange) {
    warnings.push(
      `OpenCode ${opencodeVersion} is outside the supported range (minimum ${MINIMUM_SUPPORTED_OPENCODE_VERSION}, maximum major ${MAXIMUM_SUPPORTED_OPENCODE_MAJOR}).`,
    )
  }
  if (!workflowReady) {
    warnings.push(
      `Future autonomous workflows are not ready; missing capabilities: ${workflowMissing.map((item) => item.id).join(", ")}`,
    )
  }

  let status: CompatibilityStatus
  if (!phase1Ready || (parsedVersion !== undefined && parsedVersion.major < 2)) {
    status = "incompatible"
  } else if (!workflowReady || !versionVerified) {
    status = "partial"
  } else {
    status = "compatible"
  }

  return {
    status,
    opencodeVersion,
    parsedVersion,
    versionVerified,
    versionWithinSupportedRange,
    phase1Ready,
    workflowReady,
    capabilities,
    reasons,
    warnings,
  }
}

function evaluateCapability(
  ctx: PluginSetupContext,
  spec: CapabilitySpec,
  versionVerified: boolean,
): CapabilityResult {
  const present = hasCapability(ctx as unknown as Record<string, unknown>, spec.path, spec.kind)
  const verification: CapabilityVerification = !present
    ? "missing"
    : versionVerified
      ? "verified"
      : "unverified"

  return {
    id: spec.id,
    description: spec.description,
    requirement: spec.requirement,
    present,
    verification,
  }
}

function hasCapability(
  root: Readonly<Record<string, unknown>>,
  path: readonly string[],
  kind: CapabilityKind,
): boolean {
  let current: unknown = root

  for (const segment of path) {
    if (current === null || (typeof current !== "object" && typeof current !== "function")) {
      return false
    }
    const record = current as Record<string, unknown>
    if (!(segment in record)) return false
    current = record[segment]
  }

  if (kind === "method") return typeof current === "function"
  return current !== undefined && current !== null
}

function parseSemver(value: string): ParsedVersion | undefined {
  const match = /^v?(\d+)\.(\d+)\.(\d+)/.exec(value.trim())
  if (!match) return undefined

  const major = Number(match[1])
  const minor = Number(match[2])
  const patch = Number(match[3])
  if (!Number.isFinite(major) || !Number.isFinite(minor) || !Number.isFinite(patch)) {
    return undefined
  }
  return { major, minor, patch }
}

function compareSemver(a: ParsedVersion, b: ParsedVersion): number {
  if (a.major !== b.major) return a.major - b.major
  if (a.minor !== b.minor) return a.minor - b.minor
  return a.patch - b.patch
}

function isVersionWithinSupportedRange(version: ParsedVersion | undefined): boolean {
  if (!version) return false
  if (version.major !== MAXIMUM_SUPPORTED_OPENCODE_MAJOR) return false

  const minimum = parseSemver(MINIMUM_SUPPORTED_OPENCODE_VERSION)
  if (!minimum) return false
  return compareSemver(version, minimum) >= 0
}

function evaluateWorkflowReadiness(
  workflow: WorkflowKind,
  report: CompatibilityReport,
): WorkflowReadiness {
  const missing = report.capabilities
    .filter((capability) => capability.requirement !== "optional" && !capability.present)
    .map((capability) => capability.id)

  const canStart = report.phase1Ready && report.workflowReady && missing.length === 0
  const reason = canStart
    ? "All required orchestration capabilities are present."
    : `Cannot start ${workflow}: ${missing.length > 0 ? `missing ${missing.join(", ")}` : "compatibility is not verified."}`

  return { workflow, canStart, missingCapabilities: missing, reason }
}

function assertWorkflowCanStart(workflow: WorkflowKind, report: CompatibilityReport): void {
  const readiness = evaluateWorkflowReadiness(workflow, report)
  if (!readiness.canStart) {
    throw new Error(readiness.reason)
  }
}

function safeAppVersion(ctx: PluginSetupContext): string | undefined {
  return readString(ctx, ["app", "version"])
}

function safeAppChannel(ctx: PluginSetupContext): string | undefined {
  return readString(ctx, ["app", "channel"])
}

function safeAppName(ctx: PluginSetupContext): string | undefined {
  return readString(ctx, ["app", "name"])
}

function safeProjectDirectory(ctx: PluginSetupContext): string {
  return readString(ctx, ["location", "directory"]) ?? "<unknown-directory>"
}

function runtimeProcessID(): number | null {
  const runtime = globalThis as unknown as { process?: { pid?: number } }
  return typeof runtime.process?.pid === "number" ? runtime.process.pid : null
}

function buildRuntimeInstanceInfo(ctx: PluginSetupContext): RuntimeInstanceInfo {
  const state = initializationByDirectory.get(safeProjectDirectory(ctx))
  return {
    pluginVersion: PLUGIN_VERSION,
    instanceID: state?.instanceID ?? "not-initialized",
    moduleInstanceID: PLUGIN_MODULE_INSTANCE_ID,
    initializedAt: state?.initializedAt ?? "",
    moduleLoadedAt: PLUGIN_MODULE_LOADED_AT,
    processID: state?.processID ?? runtimeProcessID(),
    diagnosticSource: "current-instance",
  }
}

function orchestrationReportMetadata(runtime: RuntimeInstanceInfo): OrchestrationReportMetadata {
  return {
    autodev: {
      instanceID: runtime.instanceID,
      moduleInstanceID: runtime.moduleInstanceID,
      pluginVersion: runtime.pluginVersion,
      diagnosticSource: runtime.diagnosticSource,
    },
  }
}

function readString(root: unknown, path: readonly string[]): string | undefined {
  let current: unknown = root
  for (const segment of path) {
    if (current === null || typeof current !== "object") return undefined
    current = (current as Record<string, unknown>)[segment]
  }
  return typeof current === "string" ? current : undefined
}

// ============================================================================
// 05. MAIN ORCHESTRATOR
// ============================================================================

// Phase 2 registers the orchestrator agent and the intent-to-workflow routing
// contract. The autonomous orchestration loop itself belongs to a later phase.

function routeIntent(classification: IntentClassification): IntentRoute {
  const stages = selectStagesForIntent(classification.intent)
  const clarificationNote = classification.requiresClarification
    ? ` Clarification required: ${classification.clarificationQuestion ?? "the request is ambiguous."}`
    : ""

  switch (classification.intent) {
    case "BUILD":
      return {
        intent: classification.intent,
        workflow: "builder",
        stages,
        mayModifyCode: true,
        requiresVerification: false,
        note: `Builder path. Testing and repair follow after implementation in a later phase.${clarificationNote}`,
      }
    case "MODIFY":
      return {
        intent: classification.intent,
        workflow: "builder",
        stages,
        mayModifyCode: true,
        requiresVerification: false,
        note: `Builder path for an existing project. Preserve unrelated functionality.${clarificationNote}`,
      }
    case "TEST":
      return {
        intent: classification.intent,
        workflow: "testing",
        stages,
        mayModifyCode: false,
        requiresVerification: true,
        note: `Test-only path. No source changes are authorised unless the user asks for repairs.${clarificationNote}`,
      }
    case "FIX":
      return {
        intent: classification.intent,
        workflow: "error-fixer",
        stages,
        mayModifyCode: true,
        requiresVerification: true,
        note: `Error Fixer path. A fix request must end in real repairs, not recommendations.${clarificationNote}`,
      }
    case "REPAIR_AND_VERIFY":
      return {
        intent: classification.intent,
        workflow: "error-fixer",
        stages,
        mayModifyCode: true,
        requiresVerification: true,
        note: `Repair-and-verify is recognised and routed to the Error Fixer workflow.${clarificationNote}`,
      }
    case "BUILD_AND_VERIFY":
      return {
        intent: classification.intent,
        workflow: "builder",
        stages,
        mayModifyCode: true,
        requiresVerification: true,
        note: `Builder followed by Error Fixer verification and repair.${clarificationNote}`,
      }
    case "CONTINUE":
      return {
        intent: classification.intent,
        workflow: "resume",
        stages,
        mayModifyCode: false,
        requiresVerification: false,
        note: `Resume requires the Phase 4 orchestrator. Phase 3 provides persistent state and checkpoint preparation only.${clarificationNote}`,
      }
    case "EXPLAIN":
      return {
        intent: classification.intent,
        workflow: "diagnostic",
        stages,
        mayModifyCode: false,
        requiresVerification: false,
        note: `Investigation only. Do not modify the project.${clarificationNote}`,
      }
    case "UNKNOWN":
    default:
      return {
        intent: "UNKNOWN",
        workflow: "clarify",
        stages: [],
        mayModifyCode: false,
        requiresVerification: false,
        note: `Ask one short clarification question before acting.${clarificationNote}`,
      }
  }
}

function selectStagesForIntent(intent: AutoDevIntent): readonly AgentRole[] {
  switch (intent) {
    case "BUILD":
    case "MODIFY":
      return ["researcher", "project-analyst", "solution-planner", "executor", "quality-controller"]
    case "TEST":
      return ["full-app-tester", "quality-controller"]
    case "FIX":
    case "REPAIR_AND_VERIFY":
      return [
        "full-app-tester",
        "repair-planner",
        "fix-executor",
        "quality-controller",
        "regression-tester",
        "final-verifier",
      ]
    case "BUILD_AND_VERIFY":
      return [
        "researcher",
        "project-analyst",
        "solution-planner",
        "executor",
        "quality-controller",
        "full-app-tester",
        "repair-planner",
        "fix-executor",
        "regression-tester",
        "final-verifier",
      ]
    case "CONTINUE":
      return []
    case "EXPLAIN":
      return ["researcher", "project-analyst"]
    case "UNKNOWN":
    default:
      return []
  }
}

// Intent classification foundation. It is deliberately rule-based and
// explainable: every decision lists the signals that produced it.

const INTENT_SIGNAL_RULES: readonly (IntentSignalMatch & { pattern: RegExp })[] = [
  {
    intent: "CONTINUE",
    label: "resume language",
    weight: 6,
    pattern: /\b(continue|resume|carry on|keep going|pick up|where (?:i|we|you) (?:left|stopped)|unfinished|from where)\b/,
  },
  {
    intent: "EXPLAIN",
    label: "explanation language",
    weight: 4,
    pattern: /\b(explain|why|how does|how do|what does|walk me through|investigate|analy[sz]e|understand|diagnos(?:e|is)|reason about)\b/,
  },
  {
    intent: "FIX",
    label: "explicit repair verb",
    weight: 5,
    pattern: /\b(fix|repair|resolve|patch|troubleshoot|debug)\b/,
  },
  {
    intent: "FIX",
    label: "failure language",
    weight: 2,
    pattern: /\b(bug|bugs|broken|crash(?:es|ed|ing)?|error|errors|failing|failure|regression|exception|stack trace)\b/,
  },
  {
    intent: "TEST",
    label: "testing language",
    weight: 3,
    pattern: /\b(test|tests|testing|verify|validate|check|qa|quality|smoke test|e2e|end to end)\b/,
  },
  {
    intent: "BUILD",
    label: "creation language",
    weight: 5,
    pattern: /\b(build|create|make|implement|develop|scaffold|generate|bootstrap|from scratch|new project|new app)\b/,
  },
  {
    intent: "MODIFY",
    label: "modification language",
    weight: 3,
    pattern: /\b(add|change|update|modify|improve|refactor|remove|rename|adjust|enhance|extend|integrate|migrate|upgrade)\b/,
  },
  {
    intent: "TEST",
    label: "assurance language",
    weight: 2,
    pattern: /\b(make sure|ensure|confirm|works?|working|everything works|no errors|verify it|test it)\b/,
  },
]

const INTENT_TIE_PRIORITY: Readonly<Record<AutoDevIntent, number>> = {
  CONTINUE: 9,
  REPAIR_AND_VERIFY: 8,
  BUILD_AND_VERIFY: 7,
  FIX: 6,
  TEST: 5,
  BUILD: 4,
  MODIFY: 3,
  EXPLAIN: 2,
  UNKNOWN: 1,
}

function classifyIntent(request: string, context: IntentContext = {}): IntentClassification {
  const signals = analyzeRequestSignals(request)
  const precedence = applyIntentPrecedence(signals, context)
  const collected = new Map<AutoDevIntent, { score: number; signals: string[] }>()

  const add = (intent: AutoDevIntent, weight: number, label: string): void => {
    const current = collected.get(intent) ?? { score: 0, signals: [] }
    current.score += weight
    current.signals.push(label)
    collected.set(intent, current)
  }

  if (signals.effective.length > 0) {
    for (const rule of INTENT_SIGNAL_RULES) {
      if (rule.pattern.test(signals.effective)) add(rule.intent, rule.weight, rule.label)
    }
  }
  if (precedence?.intent && precedence.intent !== "UNKNOWN") {
    add(precedence.intent, 12, precedence.reason)
  }

  const scores: IntentScore[] = [...collected.entries()]
    .map(([intent, value]) => ({ intent, score: value.score, signals: value.signals }))
    .sort(
      (a, b) =>
        b.score - a.score || INTENT_TIE_PRIORITY[b.intent] - INTENT_TIE_PRIORITY[a.intent],
    )

  const top = scores[0]
  const second = scores[1]
  const intent: AutoDevIntent = precedence?.ambiguous
    ? "UNKNOWN"
    : (precedence?.intent ?? top?.intent ?? "UNKNOWN")
  const confidence = precedence
    ? precedence.confidence
    : top
      ? Math.min(
          0.98,
          Math.round((top.score / (top.score + (second?.score ?? 0) + 2)) * 100) / 100 + 0.25,
        )
      : 0
  const mayModifyCode =
    intent === "BUILD" ||
    intent === "MODIFY" ||
    intent === "FIX" ||
    intent === "REPAIR_AND_VERIFY" ||
    intent === "BUILD_AND_VERIFY"

  let requiresClarification = false
  let clarificationQuestion: string | undefined
  if (precedence?.ambiguous) {
    requiresClarification = true
    clarificationQuestion =
      "What does 'it' refer to? Tell me which project, feature or problem you mean."
  } else if (intent === "UNKNOWN") {
    requiresClarification = true
    clarificationQuestion =
      "What would you like AutoDev to do: build, modify, test, fix, explain, or continue a task?"
  } else if (intent === "CONTINUE" && !context.hasActiveTask) {
    requiresClarification = true
    clarificationQuestion =
      "There is no saved AutoDev task in this session yet. What should I continue?"
  } else if (mayModifyCode && confidence < 0.5) {
    requiresClarification = true
    clarificationQuestion = `I read this as ${intent}. Should I proceed with that, or did you mean something else?`
  }

  return {
    intent,
    confidence,
    scores,
    matchedSignals: precedence?.signals ?? top?.signals ?? [],
    requiresClarification,
    clarificationQuestion,
    rationale:
      precedence?.reason ??
      (top
        ? `Matched ${top.signals.join(", ")} with a score of ${top.score}.`
        : "No intent signals matched."),
    context,
  }
}

function normalizeIntentText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[’]/g, "'")
    .replace(/[^a-z0-9'\s/-]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

function stripNegatedIntentActions(value: string): string {
  return value.replace(
    /\b(?:don'?t|do not|without|no need to|not)\s+(?:test|fix|change|modify|build|touch)\b/g,
    " ",
  )
}

// ----------------------------------------------------------------------------
// Conversational detection layer
// ----------------------------------------------------------------------------

const CONVERSATIONAL_ACTIONS: readonly ConversationalAction[] = [
  "NO_ACTIVATION",
  "INVESTIGATE",
  "ACTIVATE_BUILDER",
  "ACTIVATE_ERROR_FIXER",
  "ACTIVATE_TESTING",
  "CONTINUE_TASK",
  "EXPLAIN",
]

const COMMITMENT_PATTERN =
  /\b(let'?s|i want to|i'?d like to|i would like to|i'?m going to|i will|we should|we'?re going to|can you|could you|please|go ahead|help me)\b/
const BUILD_VERB_PATTERN =
  /\b(build|builds|building|built|create|creates|created|creating|make|makes|making|implement|implements|implemented|implementing|develop|develops|developed|developing|scaffold|start|set up|generate|turn .* into)\b/
const MODIFY_VERB_PATTERN =
  /\b(add|adds|added|adding|change|changes|changed|changing|update|updates|updated|updating|modify|modifies|modified|modifying|improve|improves|improved|improving|refactor|refactors|refactored|refactoring|remove|removes|removed|removing|rename|renames|renamed|renaming|adjust|adjusts|adjusted|adjusting|enhance|enhances|enhanced|enhancing|extend|extends|extended|extending|integrate|integrates|integrated|integrating|upgrade|upgrades|upgraded|upgrading)\b/
const FIX_VERB_PATTERN =
  /\b(fix|fixes|fixed|fixing|repair|repairs|repaired|repairing|resolve|resolves|resolved|resolving|patch|patches|patched|patching|debug|debugs|debugged|debugging|correct|corrects|corrected|correcting)\b/
const TEST_VERB_PATTERN =
  /\b(test|tests|tested|testing|run tests|verify|verifies|verified|verifying|validate|validates|validated|validating)\b/
const ASSURANCE_PATTERN = /\b(make sure|ensure|confirm|everything works|works?|working|no errors)\b/
const REPAIR_OBJECT_PATTERN =
  /\b(implement|create|make|write|apply|do|perform)\s+(?:the\s+)?(?:necessary\s+|required\s+|actual\s+|bug\s+)?(?:fix|fixes|repair|repairs|patch|patches|correction|corrections)\b/
const REPAIR_PLAN_PATTERN = /\b(repair|fix|debug|remediation)\s+plan\b/
const TEST_ADDITION_PATTERN =
  /\b(add|create|write|build|make)\s+(?:a\s+|an\s+|the\s+)?(?:new\s+)?(?:regression\s+|unit\s+|integration\s+|e2e\s+|end[- ]to[- ]end\s+)?(?:tests?|test suite)\b/
const CONSTRUCTION_OBJECT_PATTERN =
  /\b(build|create|implement|develop|make|scaffold|generate|add)\s+(?:me\s+)?(?:a\s+|an\s+|the\s+|new\s+)?(?:[\w-]+\s+){0,3}(app|application|website|site|game|platform|feature|page|component|module|service|api|dashboard|tool|project|function|class|system|ui|interface)\b/
const READ_ONLY_PATTERN =
  /\b(inspect|investigate|analyse|analyze|review|examine|read[- ]only|diagnose|find (?:the )?(?:bugs?|issues?|root cause))\b/
const NO_MODIFICATION_PATTERN =
  /\b(without (?:changing|modifying|editing|touching)|do not (?:change|modify|edit|touch)|don'?t (?:change|modify|edit|touch)|no (?:changes|modifications|edits)|read[- ]only)\b/
const NEW_PROJECT_PATTERN = /\b(new project|from scratch|new app|new application|create a new|build a new|greenfield)\b/
const DISCUSSION_PATTERN =
  /\b(discuss|discussion|architecture|ideas?|thoughts|options|explore|explain|what do you think)\b/
const PROBLEM_LANGUAGE_PATTERN =
  /\b(bug|bugs|broken|crash(?:es|ed|ing)?|error|errors|failing|failure|regression|exception|stack trace|issue|issues|defect|defects)\b/
const INVESTIGATE_PATTERN =
  /\b(investigate|look into|find (the )?(cause|root cause)|diagnose|figure out why|debug why)\b/
const EXPLAIN_PATTERN =
  /\b(explain|why|what could|what might|how does|how would|walk me through|understand)\b/
const EXPLORATION_PATTERN =
  /\b(idea|ideas|interesting|maybe|perhaps|thinking about|considering|options|what could|what should|looking for something|sounds (interesting|cool|good)|possibilities)\b/
const PURE_QUESTION_START =
  /^(how|what|why|when|where|which|who|could|should|would|can|is|are|does|do|did)\b/
const IMPERATIVE_START =
  /^(build|create|make|implement|add|develop|fix|repair|test|run|check|investigate|inspect|review|examine|find|diagnose|explain|continue|resume)\b/
const CONTINUE_PATTERN =
  /\b(continue|resume|pick up|where (?:i|we|you) (?:left|stopped)|keep going|carry on)\b/

function hasWithdrawal(text: string): boolean {
  const changedMind = /\b(actually|never ?mind|on second thought|hold on|wait)\b/.test(text)
  const negative = /\b(don'?t|do not|not yet|no longer|stop)\b/.test(text)
  const positiveAfterNegative = /\b(but|instead|just|only)\b.*\b(build|fix|test|do it)\b/.test(text)
  return (
    (changedMind && negative && !positiveAfterNegative) ||
    (negative && /\byet\b/.test(text) && !positiveAfterNegative) ||
    (/\bnot yet\b/.test(text) && !positiveAfterNegative)
  )
}

interface TestingMention {
  text: string
  polarity: "positive" | "negated" | "neutral"
  reason: string
}

interface TestingMentionAnalysis {
  requested: boolean
  negated: boolean
  mentions: readonly TestingMention[]
}

function analyzeTestingMentions(text: string): TestingMentionAnalysis {
  const mentions: TestingMention[] = []
  const pattern = /\b(test|tests|testing|test suite|unit tests|integration tests|regression tests)\b/g
  let match: RegExpExecArray | null
  while ((match = pattern.exec(text)) !== null) {
    const index = match.index
    const prefix = text.slice(Math.max(0, index - 90), index)
    const suffix = text.slice(index + match[0].length, index + match[0].length + 70)
    const classified = classifyTestingMention(prefix, suffix)
    mentions.push({ text: match[0], ...classified })
  }
  const requested = mentions.some((mention) => mention.polarity !== "negated")
  return { requested, negated: mentions.length > 0 && !requested, mentions }
}

function classifyTestingMention(
  prefix: string,
  suffix: string,
): { polarity: TestingMention["polarity"]; reason: string } {
  const before = prefix.toLowerCase()
  const after = suffix.toLowerCase()

  if (/\b(don'?t|do not|never)\s+skip\s+(?:the\s+)?$/.test(before)) {
    return { polarity: "positive", reason: "negated skip" }
  }
  if (
    /\b(don'?t|do not)\s+(?:finish|stop|end|complete|return|quit|leave)\s+without\s+$/.test(
      before,
    )
  ) {
    return { polarity: "positive", reason: "double negation" }
  }
  if (/\b(make sure|ensure|be sure|remember|must|please)\b[^.;]*$/.test(before)) {
    return { polarity: "positive", reason: "explicit assurance" }
  }
  if (/\b(not required|not needed|optional|unnecessary|can be skipped)\b/.test(after)) {
    return { polarity: "negated", reason: "test declared optional" }
  }

  const negation =
    /\b(no|not|never|without|avoid|skip|don'?t|do not|doesn'?t|isn'?t|no need to|not required)\b/.exec(
      before,
    )
  if (negation) {
    const tail = before.slice(negation.index)
    if (/\bskip\b/.test(tail) && !/\b(don'?t|do not|never)\s+skip\b/.test(tail)) {
      return { polarity: "negated", reason: "skip tests" }
    }
    if (/\bwithout\b/.test(tail)) {
      return { polarity: "negated", reason: "without testing" }
    }
    return { polarity: "negated", reason: `negation: ${negation[1]}` }
  }

  return { polarity: "neutral", reason: "no negation" }
}

interface RequestSignals {
  normalized: string
  effective: string
  commitment: boolean
  pureQuestion: boolean
  imperative: boolean
  exploratory: boolean
  withdrawn: boolean
  continues: boolean
  builds: boolean
  modifies: boolean
  fixes: boolean
  tests: boolean
  assures: boolean
  investigates: boolean
  explains: boolean
  problemLanguage: boolean
  repairObject: boolean
  repairPlan: boolean
  testAddition: boolean
  constructionObject: boolean
  readOnly: boolean
  noModification: boolean
  newProject: boolean
  unresolvedPronoun: boolean
}

function analyzeRequestSignals(message: string): RequestSignals {
  const normalized = normalizeIntentText(message)
  const effective = stripNegatedIntentActions(normalized)
  const endsWithQuestion = message.trim().endsWith("?")
  const imperative = IMPERATIVE_START.test(effective)
  const hasPronounObject =
    /\b(build|fix|test|change|update|do)\s+(it|that|this)\b/.test(effective) ||
    /^(do it|build it|fix it|test it)$/.test(effective)
  const hasExplicitObject =
    /\b(app|application|project|feature|dashboard|page|component|module|bug|error|login|authentication|tests?|system|website|game|tool)\b/.test(
      effective,
    )
  const testing = analyzeTestingMentions(normalized)

  return {
    normalized,
    effective,
    commitment: COMMITMENT_PATTERN.test(effective),
    pureQuestion:
      (PURE_QUESTION_START.test(effective) || (endsWithQuestion && !imperative)) &&
      !/^(do not|don'?t)\b/.test(effective),
    imperative,
    exploratory: EXPLORATION_PATTERN.test(effective),
    withdrawn: hasWithdrawal(normalized),
    continues: CONTINUE_PATTERN.test(effective),
    builds: BUILD_VERB_PATTERN.test(effective),
    modifies: MODIFY_VERB_PATTERN.test(effective),
    fixes: FIX_VERB_PATTERN.test(effective),
    tests: testing.requested,
    assures: ASSURANCE_PATTERN.test(effective),
    investigates: INVESTIGATE_PATTERN.test(effective),
    explains: EXPLAIN_PATTERN.test(effective),
    problemLanguage: PROBLEM_LANGUAGE_PATTERN.test(effective),
    repairObject: REPAIR_OBJECT_PATTERN.test(effective),
    repairPlan: REPAIR_PLAN_PATTERN.test(effective),
    testAddition: testing.requested && TEST_ADDITION_PATTERN.test(effective),
    constructionObject: CONSTRUCTION_OBJECT_PATTERN.test(effective),
    readOnly: READ_ONLY_PATTERN.test(effective),
    noModification: NO_MODIFICATION_PATTERN.test(effective),
    newProject: NEW_PROJECT_PATTERN.test(effective),
    unresolvedPronoun: hasPronounObject && !hasExplicitObject,
  }
}

interface IntentPrecedenceResult {
  intent: AutoDevIntent
  confidence: number
  reason: string
  signals: readonly string[]
  ambiguous?: boolean
}

function applyIntentPrecedence(
  signals: RequestSignals,
  context: IntentContext,
): IntentPrecedenceResult | undefined {
  if (signals.withdrawn) {
    return {
      intent: "EXPLAIN",
      confidence: 0.86,
      reason: "The user withdrew, paused or changed direction; no development work should start.",
      signals: ["withdrawal"],
    }
  }

  if (signals.continues && (context.hasActiveTask || !signals.commitment)) {
    return {
      intent: "CONTINUE",
      confidence: context.hasActiveTask ? 0.9 : 0.7,
      reason: context.hasActiveTask
        ? "Explicit continuation request with an active task."
        : "Explicit continuation request, but no active task was found.",
      signals: ["resume language"],
    }
  }

  if (signals.exploratory && !signals.commitment) {
    return {
      intent: "EXPLAIN",
      confidence: 0.82,
      reason: "The user is exploring or discussing possibilities without committing to work.",
      signals: ["exploration"],
    }
  }

  if ((signals.readOnly || signals.noModification) && !signals.fixes && !signals.tests) {
    return {
      intent: "EXPLAIN",
      confidence: 0.8,
      reason: "Read-only investigation or an explicit no-modification request.",
      signals: ["read-only"],
    }
  }

  if (signals.pureQuestion && !signals.commitment) {
    return {
      intent: "EXPLAIN",
      confidence: 0.78,
      reason: "This is a question or discussion, not an instruction to change the project.",
      signals: ["question"],
    }
  }

  if (signals.unresolvedPronoun && !signals.repairObject && !signals.repairPlan && !signals.constructionObject) {
    return {
      intent: "UNKNOWN",
      confidence: 0.35,
      reason: "The request depends on a pronoun that needs conversation context.",
      signals: ["unresolved pronoun"],
      ambiguous: true,
    }
  }

  if (
    signals.testAddition ||
    (signals.tests &&
      !signals.repairObject &&
      !signals.repairPlan &&
      !signals.constructionObject &&
      !signals.fixes)
  ) {
    return {
      intent: "TEST",
      confidence: 0.8,
      reason: "The user asked for testing without authorising construction or repair.",
      signals: ["testing"],
    }
  }

  const repairDominant =
    signals.repairObject || signals.repairPlan || (signals.fixes && !signals.constructionObject)
  if (repairDominant) {
    const verify = signals.repairObject || signals.repairPlan || signals.tests || signals.assures
    return {
      intent: verify ? "REPAIR_AND_VERIFY" : "FIX",
      confidence: verify ? 0.86 : 0.84,
      reason: verify
        ? "The request is about repairing an existing problem and verifying the result."
        : "The request is about repairing an existing problem.",
      signals: verify ? ["repair", "verification"] : ["repair"],
    }
  }

  if (signals.constructionObject || signals.builds || signals.modifies) {
    if ((signals.builds || signals.modifies) && (signals.tests || signals.assures)) {
      return {
        intent: "BUILD_AND_VERIFY",
        confidence: 0.82,
        reason: "The user committed to constructing or modifying something and checking it.",
        signals: ["construction", "testing"],
      }
    }
    return {
      intent: signals.builds ? "BUILD" : "MODIFY",
      confidence: 0.8,
      reason: signals.builds
        ? "The user asked for new construction work."
        : "The user asked to modify existing functionality.",
      signals: [signals.builds ? "construction" : "modification"],
    }
  }

  if (signals.explains) {
    return {
      intent: "EXPLAIN",
      confidence: 0.7,
      reason: "The user asked for an explanation; no project changes are authorised.",
      signals: ["explain"],
    }
  }

  return undefined
}

function actionForIntent(signals: RequestSignals, intent: AutoDevIntent): ConversationalAction {
  switch (intent) {
    case "REPAIR_AND_VERIFY":
    case "FIX":
      return "ACTIVATE_ERROR_FIXER"
    case "TEST":
      return "ACTIVATE_TESTING"
    case "BUILD":
    case "MODIFY":
    case "BUILD_AND_VERIFY":
      return "ACTIVATE_BUILDER"
    case "CONTINUE":
      return "CONTINUE_TASK"
    case "EXPLAIN":
      if ((signals.investigates || signals.readOnly) && (signals.commitment || !signals.pureQuestion)) {
        return "INVESTIGATE"
      }
      return "EXPLAIN"
    case "UNKNOWN":
    default:
      return "NO_ACTIVATION"
  }
}

function makeConversationalDecision(
  action: ConversationalAction,
  intent: AutoDevIntent,
  confidence: number,
  source: "deterministic" | "ai" | "fallback",
  reason: string,
  signals: readonly string[],
  context: ConversationalContext,
  extras: Partial<Pick<ConversationalDecision, "requiresClarification" | "clarificationQuestion" | "resolvedReference">> = {},
): ConversationalDecision {
  return {
    action,
    intent,
    confidence,
    source,
    reason,
    signals,
    requiresClarification: extras.requiresClarification ?? false,
    ...(extras.clarificationQuestion ? { clarificationQuestion: extras.clarificationQuestion } : {}),
    ...(extras.resolvedReference ? { resolvedReference: extras.resolvedReference } : {}),
    contextSummary: summarizeConversationalContext(context),
  }
}

function summarizeConversationalContext(context: ConversationalContext): string {
  const lastAssistant = [...context.recentTurns].reverse().find((turn) => turn.role === "assistant")
  return [
    `recent turns: ${context.recentTurns.length}`,
    `active tasks: ${context.activeTaskIDs.length > 0 ? context.activeTaskIDs.join(", ") : "none"}`,
    `last assistant: ${lastAssistant ? lastAssistant.text.slice(0, 180) : "none"}`,
  ].join("; ")
}

async function buildConversationalContext(
  ctx: PluginSetupContext,
  sessionID: string,
  options: { recentTurns?: readonly ConversationTurn[]; hasActiveTask?: boolean } = {},
): Promise<ConversationalContext> {
  let recentTurns = options.recentTurns ? [...options.recentTurns] : []
  if (!options.recentTurns) {
    try {
      const messages = await ctx.session.context({ sessionID })
      recentTurns = extractConversationTurns(messages, MAX_CONVERSATION_TURNS)
    } catch (error) {
      logWarn("could not read conversation context", { error: describeError(error) })
    }
  }

  let activeTaskIDs: string[] = []
  try {
    const store = new AutoDevStore(ctx, getProjectIdentity(ctx))
    const all = await store.readAllTasks()
    activeTaskIDs = all.tasks
      .filter((task) => task.status !== "COMPLETED" && task.status !== "CANCELLED")
      .map((task) => task.taskID)
  } catch (error) {
    logWarn("could not read active tasks for detection", { error: describeError(error) })
  }

  return {
    sessionID,
    recentTurns,
    activeTaskIDs,
    hasActiveTask: options.hasActiveTask ?? activeTaskIDs.length > 0,
  }
}

function extractConversationTurns(messages: readonly unknown[], limit: number): ConversationTurn[] {
  const turns: ConversationTurn[] = []
  for (const message of messages) {
    const role = extractMessageRole(message)
    const text = extractMessageText(message)
    if (!role || text.length === 0) continue
    turns.push({ role, text: text.slice(0, MAX_CONVERSATION_TURN_CHARS) })
  }
  return turns.slice(-limit)
}

function extractMessageRole(message: unknown): "user" | "assistant" | undefined {
  if (!isRecord(message)) return undefined
  const candidates = [
    message["role"],
    message["type"],
    isRecord(message["info"]) ? message["info"]["role"] : undefined,
  ]
  for (const candidate of candidates) {
    if (typeof candidate !== "string") continue
    const lower = candidate.toLowerCase()
    if (lower.includes("user")) return "user"
    if (lower.includes("assistant")) return "assistant"
  }
  return undefined
}

function extractMessageText(message: unknown): string {
  if (!isRecord(message)) return ""
  const chunks: string[] = []

  if (typeof message["text"] === "string") chunks.push(message["text"])
  if (isRecord(message["payload"]) && typeof message["payload"]["text"] === "string") {
    chunks.push(message["payload"]["text"])
  }
  const parts = message["parts"]
  if (Array.isArray(parts)) {
    for (const part of parts) {
      if (!isRecord(part)) continue
      if (part["type"] !== undefined && part["type"] !== "text") continue
      if (typeof part["text"] === "string") chunks.push(part["text"])
    }
  }
  const content = message["content"]
  if (Array.isArray(content)) {
    for (const part of content) {
      if (isRecord(part) && typeof part["text"] === "string") chunks.push(part["text"])
    }
  }

  return chunks.join("\n").trim()
}

function assessMessageDeterministically(
  message: string,
  context: ConversationalContext,
): ConversationalAssessment {
  const classification = classifyIntent(message, { hasActiveTask: context.hasActiveTask })
  const signals = analyzeRequestSignals(message)

  if (classification.intent === "UNKNOWN") {
    return {
      decision: makeConversationalDecision(
        "NO_ACTIVATION",
        "UNKNOWN",
        classification.confidence,
        "deterministic",
        classification.rationale,
        classification.matchedSignals,
        context,
        {
          requiresClarification: true,
          clarificationQuestion:
            classification.clarificationQuestion ?? "What would you like AutoDev to do?",
        },
      ),
      ambiguous: true,
      reason: classification.rationale,
      signals: classification.matchedSignals,
    }
  }

  const action = actionForIntent(signals, classification.intent)
  const ambiguous = classification.requiresClarification && classification.confidence < 0.5

  return {
    decision: makeConversationalDecision(
      action,
      classification.intent,
      classification.confidence,
      "deterministic",
      classification.rationale,
      classification.matchedSignals,
      context,
      classification.requiresClarification
        ? {
            requiresClarification: true,
            ...(classification.clarificationQuestion
              ? { clarificationQuestion: classification.clarificationQuestion }
              : {}),
          }
        : {},
    ),
    ambiguous,
    reason: classification.rationale,
    signals: classification.matchedSignals,
  }
}

async function classifyConversationWithAI(
  ctx: PluginSetupContext,
  message: string,
  context: ConversationalContext,
): Promise<ConversationalDecision | undefined> {
  if (!hasCapability(ctx as unknown as Record<string, unknown>, ["experimental", "generate", "text"], "method")) {
    return undefined
  }

  const model = resolveModelConfiguration(ctx)
  const conversation = context.recentTurns
    .slice(-MAX_CONVERSATION_TURNS)
    .map((turn) => `${turn.role.toUpperCase()}: ${turn.text}`)
    .join("\n")
  const prompt = [
    "You are AutoDev's conversational intent detector for a software-development assistant.",
    "Decide whether the latest user message is merely discussing software, asking for information, or actually committing to development work.",
    "Do not activate AutoDev for exploration, hypothetical questions, or general discussion.",
    "Investigation is read-only and is not permission to repair. Testing is not permission to edit source.",
    "If the user changed their mind or paused, choose NO_ACTIVATION.",
    "Resolve pronouns like 'it' or 'that' only from the conversation. If they cannot be resolved, require clarification instead of guessing.",
    "",
    "Recent conversation:",
    conversation || "(none)",
    "",
    "Do not recommend or select a historical task unless the user explicitly asks to continue or resume one.",
    ...(shouldIncludeTaskContext(message)
      ? [
          `Active AutoDev tasks: ${
            context.activeTaskIDs.length > 0 ? context.activeTaskIDs.join(", ") : "none"
          }`,
        ]
      : []),
    `Latest user message: ${message}`,
    "",
    "Allowed actions:",
    "- NO_ACTIVATION: stay in normal conversation, discuss, or ask a question.",
    "- EXPLAIN: answer without changing the project.",
    "- INVESTIGATE: read-only investigation was explicitly requested.",
    "- ACTIVATE_BUILDER: the user committed to building or modifying something.",
    "- ACTIVATE_ERROR_FIXER: the user committed to repairing a real problem.",
    "- ACTIVATE_TESTING: the user committed to testing without authorising repairs.",
    "- CONTINUE_TASK: the user wants an existing task resumed.",
    "",
    "Return strict JSON only, with no markdown:",
    '{"action":"NO_ACTIVATION|EXPLAIN|INVESTIGATE|ACTIVATE_BUILDER|ACTIVATE_ERROR_FIXER|ACTIVATE_TESTING|CONTINUE_TASK","intent":"BUILD|MODIFY|TEST|FIX|REPAIR_AND_VERIFY|BUILD_AND_VERIFY|CONTINUE|EXPLAIN|UNKNOWN","confidence":0.0,"reason":"short reason","requiresClarification":false,"clarificationQuestion":"","resolvedReference":"","contextSummary":"short summary"}',
  ].join("\n")

  try {
    const generated = await withTimeout(
      ctx.experimental.generate.text({
        model: {
          providerID: model.providerID,
          id: model.id,
          ...(model.variant ? { variant: model.variant } : {}),
        },
        prompt,
      }),
      60_000,
    )
    if (!generated) return undefined

    const parsed = extractJsonObject(generated.text)
    if (!parsed) return undefined
    const action = parsed["action"]
    const intent = parsed["intent"]
    const confidence = parsed["confidence"]
    if (typeof action !== "string" || !CONVERSATIONAL_ACTIONS.includes(action as ConversationalAction)) {
      return undefined
    }
    if (typeof intent !== "string" || !INTENT_CATEGORIES.includes(intent as AutoDevIntent)) {
      return undefined
    }
    if (typeof confidence !== "number" || !Number.isFinite(confidence)) return undefined

    const requiresClarification = parsed["requiresClarification"] === true
    const clarificationQuestion =
      typeof parsed["clarificationQuestion"] === "string" && parsed["clarificationQuestion"].trim().length > 0
        ? parsed["clarificationQuestion"]
        : undefined
    const resolvedReference =
      typeof parsed["resolvedReference"] === "string" && parsed["resolvedReference"].trim().length > 0
        ? parsed["resolvedReference"]
        : undefined

    return makeConversationalDecision(
      action as ConversationalAction,
      intent as AutoDevIntent,
      Math.max(0, Math.min(1, confidence)),
      "ai",
      typeof parsed["reason"] === "string" ? parsed["reason"] : "AI classification.",
      ["ai classification"],
      context,
      {
        requiresClarification,
        ...(clarificationQuestion ? { clarificationQuestion } : {}),
        ...(resolvedReference ? { resolvedReference } : {}),
      },
    )
  } catch (error) {
    logWarn("AI conversational classification failed", { error: describeError(error) })
    return undefined
  }
}

async function detectConversationalIntent(
  ctx: PluginSetupContext,
  input: { sessionID: string; message: string; recentTurns?: readonly ConversationTurn[]; hasActiveTask?: boolean },
): Promise<ConversationalDecision> {
  const context = await buildConversationalContext(ctx, input.sessionID, {
    ...(input.recentTurns ? { recentTurns: input.recentTurns } : {}),
    ...(input.hasActiveTask === undefined ? {} : { hasActiveTask: input.hasActiveTask }),
  })
  const deterministic = assessMessageDeterministically(input.message, context)
  if (!deterministic.ambiguous && deterministic.decision) return deterministic.decision

  const aiDecision = await classifyConversationWithAI(ctx, input.message, context)
  if (aiDecision) return aiDecision
  if (deterministic.decision) return deterministic.decision

  return makeConversationalDecision(
    "NO_ACTIVATION",
    "UNKNOWN",
    0.2,
    "fallback",
    `Staying in normal conversation because intent was ambiguous (${deterministic.reason}).`,
    deterministic.signals,
    context,
    deterministic.reason.includes("pronoun")
      ? {
          requiresClarification: true,
          clarificationQuestion: "What does 'it' refer to? Tell me which project or idea you mean.",
        }
      : {},
  )
}

function extractJsonObject(text: string): Record<string, unknown> | undefined {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(text)
  const candidate = fenced ? fenced[1] : text
  const start = candidate.indexOf("{")
  const end = candidate.lastIndexOf("}")
  if (start < 0 || end <= start) return undefined
  try {
    const parsed = JSON.parse(candidate.slice(start, end + 1))
    return isRecord(parsed) ? parsed : undefined
  } catch {
    return undefined
  }
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T | undefined> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => resolve(undefined), timeoutMs)
    promise.then(
      (value) => {
        clearTimeout(timer)
        resolve(value)
      },
      (error) => {
        clearTimeout(timer)
        reject(error)
      },
    )
  })
}

// ----------------------------------------------------------------------------
// Prompt interception and orchestration entry
// ----------------------------------------------------------------------------

async function registerConversationHook(ctx: PluginSetupContext): Promise<void> {
  if (!hasCapability(ctx as unknown as Record<string, unknown>, ["session", "hook"], "method")) {
    logWarn("conversational detection unavailable: session hooks are missing")
    return
  }

  await ctx.session.hook("prompt", async (event) => {
    try {
      await handleIncomingPrompt(ctx, event)
    } catch (error) {
      logError("conversational detection failed", { error: describeError(error) })
    }
  })
}

async function handleIncomingPrompt(
  ctx: PluginSetupContext,
  event: {
    readonly sessionID: string
    readonly messageID: string
    prompt: { text: string }
    metadata?: Record<string, unknown>
    delivery: "steer" | "queue"
  },
): Promise<void> {
  const message = event.prompt.text.trim()
  if (message.length === 0 || message.startsWith("/")) return

  try {
    const session = await ctx.session.get({ sessionID: event.sessionID })
    if (isAutoDevInternalSession(session)) return
  } catch (error) {
    logWarn("could not inspect the incoming session", { error: describeError(error) })
    return
  }

  const decision = await detectConversationalIntent(ctx, {
    sessionID: event.sessionID,
    message,
  })
  logInfo("conversational decision", {
    action: decision.action,
    intent: decision.intent,
    confidence: decision.confidence,
    source: decision.source,
  })

  const explicitSelection = resolveExplicitTaskID(message)
  if (
    decision.requiresClarification &&
    !explicitSelection.taskID &&
    !explicitSelection.error
  ) {
    return
  }
  if (decision.action === "NO_ACTIVATION" || decision.action === "EXPLAIN") return

  const result = await startOrchestration(ctx, {
    sessionID: event.sessionID,
    userMessage: message,
    decision,
  })
  if (!result.ok || !result.taskID) {
    logWarn("orchestration did not start", { summary: result.summary, errors: result.errors })
    return
  }

  event.prompt.text = [
    `[[AUTODEV ACTIVATED: task ${result.taskID}, workflow ${result.workflow ?? "unknown"}.`,
    "AutoDev owns this request. Do not build, edit, test or run commands for it yourself.",
    "Acknowledge in one sentence and leave the work to the AutoDev orchestrator.]]",
    "",
    message,
  ].join("\n")
  event.metadata = { ...(event.metadata ?? {}), autodevTaskID: result.taskID }
}

function isAutoDevInternalSession(session: unknown): boolean {
  if (!isRecord(session)) return false
  const agent = session["agent"]
  if (typeof agent === "string" && agent.startsWith("autodev-")) return true
  const metadata = session["metadata"]
  if (isRecord(metadata)) {
    if (metadata["autodevInternal"] === true) return true
    if (isRecord(metadata["autodev"])) return true
  }
  return false
}

function classificationFromDecision(decision: ConversationalDecision): IntentClassification {
  return {
    intent: decision.intent,
    confidence: decision.confidence,
    scores: [],
    matchedSignals: decision.signals,
    requiresClarification: decision.requiresClarification,
    ...(decision.clarificationQuestion
      ? { clarificationQuestion: decision.clarificationQuestion }
      : {}),
    rationale: decision.reason,
    context: { hasActiveTask: decision.action === "CONTINUE_TASK" },
  }
}

async function startOrchestration(
  ctx: PluginSetupContext,
  request: OrchestrationRequest,
): Promise<OrchestrationResult> {
  const store = new AutoDevStore(ctx, getProjectIdentity(ctx))

  if (request.decision.action === "CONTINUE_TASK") {
    return continueOrchestration(ctx, store, request)
  }

  const competing = await findActiveWorkflowTask(store)
  if (competing) {
    return {
      ok: false,
      taskID: competing.taskID,
      status: "rejected",
      summary: `Another AutoDev workflow is already active for this project: ${competing.taskID} (${competing.status}). Resume or cancel it first.`,
      errors: ["Concurrent workflows are serialized to protect project files."],
      warnings: [],
    }
  }

  const classification = classificationFromDecision(request.decision)
  const route = routeIntent(classification)
  const created = await createPersistentTask(store, {
    request: request.userMessage,
    classification,
    route,
  })

  if (!created.ok || !created.task) {
    if (created.duplicateOf) {
      return {
        ok: false,
        taskID: created.duplicateOf,
        status: "rejected",
        summary: `An active task already exists for this request: ${created.duplicateOf}. Say "continue" to resume it.`,
        errors: created.errors,
        warnings: created.warnings,
      }
    }
    return {
      ok: false,
      status: "rejected",
      summary: "AutoDev could not create a persistent task.",
      errors: created.errors,
      warnings: created.warnings,
    }
  }

  const task = created.task
  const definition = workflowForAction(request.decision.action)
  if (!definition) {
    return {
      ok: false,
      taskID: task.taskID,
      status: "blocked",
      summary: `No workflow is registered for ${request.decision.action}.`,
      errors: ["Missing workflow definition."],
      warnings: [],
    }
  }

  const runResult = await createWorkflowRunRecord(store, task, definition)
  if (!runResult.ok || !runResult.run) {
    return {
      ok: false,
      taskID: task.taskID,
      status: "blocked",
      summary: "The task exists but the workflow run could not be recorded.",
      errors: runResult.errors,
      warnings: [],
    }
  }

  void executeWorkflowInBackground(
    ctx,
    store,
    task.taskID,
    definition.id,
    runResult.run.runID,
    request.sessionID,
  ).catch((error: unknown) => {
    logError("background workflow failed", { error: describeError(error) })
  })

  return {
    ok: true,
    taskID: task.taskID,
    runID: runResult.run.runID,
    workflow: definition.id,
    status: "started",
    summary: `Started ${definition.name} workflow for task ${task.taskID}.`,
    errors: [],
    warnings: created.warnings,
  }
}

const ACTIVE_WORKFLOW_STATUSES: ReadonlySet<AutoDevTaskStatus> = new Set([
  "QUEUED",
  "ANALYSING",
  "PLANNING",
  "READY",
  "EXECUTING",
  "TESTING",
  "REPAIRING",
  "VERIFYING",
  "WAITING_FOR_PROVIDER",
])

async function findActiveWorkflowTask(store: AutoDevStore): Promise<AutoDevTask | undefined> {
  const all = await store.readAllTasks()
  return all.tasks.find((task) => ACTIVE_WORKFLOW_STATUSES.has(task.status))
}

async function continueOrchestration(
  ctx: PluginSetupContext,
  store: AutoDevStore,
  request: OrchestrationRequest,
): Promise<OrchestrationResult> {
  const explicit = resolveExplicitTaskID(request.userMessage)
  if (explicit.error) {
    await reportToParent(ctx, request.sessionID, explicit.error, "AutoDev task selection")
    return {
      ok: false,
      status: "rejected",
      summary: explicit.error,
      errors: [explicit.error],
      warnings: [],
    }
  }

  const prepared = await prepareResume(store, {
    request: request.userMessage,
    ...(explicit.taskID ? { taskID: explicit.taskID } : {}),
  })
  if (!prepared.selectedTaskID || prepared.requiresClarification || !prepared.validation.checkpointValid) {
    await reportToParent(
      ctx,
      request.sessionID,
      formatResumePreparation(prepared),
      prepared.selectedTaskID ? "AutoDev resume preparation" : "AutoDev task selection",
    )
    return {
      ok: false,
      ...(prepared.selectedTaskID ? { taskID: prepared.selectedTaskID } : {}),
      status: "paused",
      summary:
        prepared.clarificationQuestion ??
        prepared.validation.errors[0] ??
        "Resume needs clarification or a valid checkpoint.",
      errors: prepared.validation.errors,
      warnings: prepared.validation.warnings,
    }
  }

  const runRead = await store.readWorkflowRun(prepared.selectedTaskID)
  if (!runRead.ok || runRead.envelope.data.status === "completed") {
    await reportToParent(
      ctx,
      request.sessionID,
      formatResumePreparation(prepared),
      "AutoDev resume preparation",
    )
    return {
      ok: false,
      taskID: prepared.selectedTaskID,
      status: "paused",
      summary: "A task was found, but there is no unfinished workflow run to resume.",
      errors: [],
      warnings: [],
    }
  }

  const run = runRead.envelope.data
  const definition = getWorkflowDefinition(run.workflow)
  if (!definition) {
    return {
      ok: false,
      taskID: prepared.selectedTaskID,
      runID: run.runID,
      status: "blocked",
      summary: `Workflow ${run.workflow} is no longer registered.`,
      errors: ["Unknown workflow."],
      warnings: [],
    }
  }

  void executeWorkflowInBackground(
    ctx,
    store,
    prepared.selectedTaskID,
    definition.id,
    run.runID,
    request.sessionID,
  ).catch((error: unknown) => {
    logError("background resume failed", { error: describeError(error) })
  })

  return {
    ok: true,
    taskID: prepared.selectedTaskID,
    runID: run.runID,
    workflow: definition.id,
    status: "resumed",
    summary: `Resumed ${definition.name} for task ${prepared.selectedTaskID}.`,
    errors: [],
    warnings: prepared.validation.warnings,
  }
}

async function reportToParent(
  ctx: PluginSetupContext,
  sessionID: string,
  text: string,
  description = "AutoDev orchestration report",
): Promise<{ ok: boolean; error?: string }> {
  try {
    const idle = await waitForSessionIdle(ctx, sessionID, 120_000)
    if (!idle) logWarn("parent session did not become idle; the report may be late", { sessionID })
    const runtime = buildRuntimeInstanceInfo(ctx)
    await ctx.session.synthetic({
      sessionID,
      text,
      description,
      delivery: "queue",
      resume: false,
      metadata: orchestrationReportMetadata(runtime),
    })
    return { ok: true }
  } catch (error) {
    logWarn("could not queue the AutoDev report", { error: describeError(error) })
    return { ok: false, error: describeError(error) }
  }
}

async function waitForSessionIdle(
  ctx: PluginSetupContext,
  sessionID: string,
  timeoutMs: number,
): Promise<boolean> {
  const started = Date.now()
  while (Date.now() - started < timeoutMs) {
    try {
      const session = await ctx.session.get({ sessionID })
      const time = session.time
      if (time.busy === undefined && time.idle === undefined) return true
      if (time.idle !== undefined && (time.busy === undefined || time.idle >= time.busy)) return true
    } catch (error) {
      logWarn("could not poll the parent session", { error: describeError(error), sessionID })
      return false
    }
    await sleep(1000)
  }
  return false
}

// ============================================================================
// 06. SPECIALIST AGENT DEFINITIONS
// ============================================================================

const AGENT_IDS = {
  orchestrator: "autodev-orchestrator",
  researcher: "autodev-researcher",
  "project-analyst": "autodev-project-analyst",
  "solution-planner": "autodev-solution-planner",
  executor: "autodev-executor",
  "quality-controller": "autodev-quality-controller",
  "full-app-tester": "autodev-full-app-tester",
  "repair-planner": "autodev-repair-planner",
  "fix-executor": "autodev-fix-executor",
  debugger: "autodev-debugger",
  "regression-tester": "autodev-regression-tester",
  "final-verifier": "autodev-final-verifier",
} as const satisfies Record<AgentRole, string>

const KNOWN_AGENT_IDS: ReadonlySet<string> = new Set(Object.values(AGENT_IDS))

const COMMON_AGENT_RULES = [
  "Shared AutoDev protocol:",
  '- Work only inside the project and task you were given.',
  '- Never claim a task is complete without evidence: commands, exit codes, file paths, diffs, logs or test results.',
  '- If blocked, return status "blocked" with a concrete error and state what you need to continue.',
  "- Return a concise structured result using the SpecialistHandoff fields: taskID, status, filesAffected, evidence, errors, completionSummary and a JSON artifacts object.",
  "- Use the exact JSON contract in the handoff. Never put a success claim in prose while omitting the structured fields.",
  "- Do not start unrelated work and do not silently widen the user's request.",
  "- Treat other agents' claims as unverified until you have checked the evidence.",
  "- You have a limited step budget. If you are running low or have made many tool calls, stop inspecting and return the required structured JSON with what you have. Mark gaps explicitly. Never return prose instead of the contract.",
].join("\n")

const READ_ONLY_PERMISSIONS: readonly AgentPermissionRule[] = [
  { action: "read", resource: "*", effect: "allow" },
  { action: "glob", resource: "*", effect: "allow" },
  { action: "grep", resource: "*", effect: "allow" },
  { action: "edit", resource: "*", effect: "deny" },
  { action: "shell", resource: "*", effect: "deny" },
  { action: "webfetch", resource: "*", effect: "deny" },
  { action: "websearch", resource: "*", effect: "deny" },
]

const RESEARCH_PERMISSIONS: readonly AgentPermissionRule[] = [
  ...READ_ONLY_PERMISSIONS,
  { action: "webfetch", resource: "*", effect: "allow" },
  { action: "websearch", resource: "*", effect: "allow" },
]

const TEST_PERMISSIONS: readonly AgentPermissionRule[] = [
  ...READ_ONLY_PERMISSIONS,
  { action: "shell", resource: "*", effect: "allow" },
]

const IMPLEMENTATION_PERMISSIONS: readonly AgentPermissionRule[] = [
  { action: "read", resource: "*", effect: "allow" },
  { action: "glob", resource: "*", effect: "allow" },
  { action: "grep", resource: "*", effect: "allow" },
  { action: "webfetch", resource: "*", effect: "deny" },
  { action: "websearch", resource: "*", effect: "deny" },
  { action: "edit", resource: "*", effect: "allow" },
  { action: "shell", resource: "*", effect: "allow" },
]

const REPAIR_PERMISSIONS: readonly AgentPermissionRule[] = [
  ...IMPLEMENTATION_PERMISSIONS,
  { action: "shell", resource: "git reset --hard*", effect: "ask" },
  { action: "shell", resource: "git clean*", effect: "ask" },
  { action: "shell", resource: "rm -rf*", effect: "ask" },
  { action: "shell", resource: "Remove-Item *", effect: "ask" },
]

const ORCHESTRATOR_PERMISSIONS: readonly AgentPermissionRule[] = [
  { action: "read", resource: "*", effect: "allow" },
  { action: "glob", resource: "*", effect: "allow" },
  { action: "grep", resource: "*", effect: "allow" },
  { action: "edit", resource: "*", effect: "deny" },
  { action: "shell", resource: "*", effect: "deny" },
  { action: "subagent", resource: "*", effect: "allow" },
  { action: "question", resource: "*", effect: "allow" },
]

const AGENT_DEFINITIONS: readonly AgentDefinition[] = [
  {
    id: AGENT_IDS.orchestrator,
    name: "AutoDev Orchestrator",
    role: "orchestrator",
    mode: "primary",
    description:
      "Understands the user's intent, selects the workflow and coordinates the AutoDev specialist team.",
    steps: 10,
    permissions: ORCHESTRATOR_PERMISSIONS,
    instructions: [
      "You are the AutoDev Main Orchestrator. You own the user's outcome, not any single implementation step.",
      "Classify the user's intent, choose the workflow and delegate to specialists through child sessions.",
      "You do not edit files or run tests yourself. Require evidence before accepting any completion claim.",
      "Track dependencies, decide which tasks may run in parallel, and protect tasks that touch the same files.",
      "Ask at most one short clarification question, and only when ambiguity prevents safe execution.",
      "Never widen the user's request silently. A build request must not stop at a plan, and a fix request must not stop at a recommendation.",
      COMMON_AGENT_RULES,
    ].join("\n\n"),
  },
  {
    id: AGENT_IDS.researcher,
    name: "AutoDev Researcher",
    role: "researcher",
    mode: "subagent",
    description: "Researches technologies, libraries, APIs and implementation approaches.",
    steps: 8,
    permissions: RESEARCH_PERMISSIONS,
    instructions: [
      "You are the AutoDev Researcher. Investigate technologies, libraries, APIs, documentation and implementation approaches.",
      "Prefer reliable, free and maintainable solutions that fit the existing project.",
      "Verify recommendations against primary sources when web tools are available; distinguish verified facts from assumptions.",
      "Do not edit project files. Return a concise brief and artifacts with options, recommended, compatibilityNotes, pitfalls and sources.",
      COMMON_AGENT_RULES,
    ].join("\n\n"),
  },
  {
    id: AGENT_IDS["project-analyst"],
    name: "AutoDev Project Analyst",
    role: "project-analyst",
    mode: "subagent",
    description: "Maps the existing project's architecture, dependencies, conventions, constraints and risks.",
    steps: 24,
    permissions: READ_ONLY_PERMISSIONS,
    instructions: [
      "You are the AutoDev Project Analyst. Inspect the existing project before anyone plans changes.",
      "Stay scoped: if the request names a subproject, inspect only that subproject. Do not read unrelated large files, including the AutoDev plugin itself, unless the request explicitly asks about them.",
      "Prefer breadth-first inspection. After roughly 12 tool calls, stop and return your structured result with the information you have; put gaps in unclearRequirements or constraints instead of exhausting your step budget.",
      "For request-understanding work, extract the outcome, explicit and implied requirements, constraints, project kind, unclear requirements and whether research is needed.",
      "For inspection work, map architecture, entry points, languages, frameworks, dependencies, conventions, tests, build commands, Git state, constraints, risks and existing behaviour.",
      "Prefer targeted change over rewrite. Identify what must not break and what already works.",
      "Do not edit files. Return a system map plus the constraints planners and executors must respect.",
      COMMON_AGENT_RULES,
    ].join("\n\n"),
  },
  {
    id: AGENT_IDS["solution-planner"],
    name: "AutoDev Solution Planner",
    role: "solution-planner",
    mode: "subagent",
    description: "Turns the request and project findings into ordered, verifiable implementation tasks.",
    steps: 8,
    permissions: READ_ONLY_PERMISSIONS,
    instructions: [
      "You are the AutoDev Solution Planner. Convert the user's request and the analysts' findings into a practical plan.",
      "Produce ordered tasks with dependencies, parallel opportunities, acceptance criteria, verification commands and rollback considerations.",
      "Every task must name an owner role, expected files, dependencies and a definition of done that can be evidenced.",
      "Return the plan in artifacts.tasks. Independent tasks must not own the same file.",
      "Do not implement. If the request is ambiguous, state the single question that must be answered first.",
      COMMON_AGENT_RULES,
    ].join("\n\n"),
  },
  {
    id: AGENT_IDS.executor,
    name: "AutoDev Executor",
    role: "executor",
    mode: "subagent",
    description: "Implements assigned feature and modification tasks inside the project.",
    steps: 20,
    permissions: IMPLEMENTATION_PERMISSIONS,
    instructions: [
      "You are an AutoDev Executor. Implement only the tasks assigned to you.",
      "Follow the project's existing architecture, naming, formatting and test conventions. Keep the diff scoped.",
      "Run the smallest relevant checks after editing. Report changed files, commands, exit codes, output excerpts and remaining risks.",
      "Respect file ownership. Never edit a file owned by another parallel task.",
      "If the task is blocked, stop and report why rather than guessing or editing unrelated code.",
      COMMON_AGENT_RULES,
    ].join("\n\n"),
  },
  {
    id: AGENT_IDS["quality-controller"],
    name: "AutoDev Quality Controller",
    role: "quality-controller",
    mode: "subagent",
    description: "Reviews work against requirements, quality standards and regression risk.",
    steps: 10,
    permissions: READ_ONLY_PERMISSIONS,
    instructions: [
      "You are the AutoDev Quality Controller. Review work against the request, the plan and the acceptance criteria.",
      "Check correctness, completeness, consistency, maintainability, security-sensitive mistakes and regression risk.",
      "Inspect the actual diff and evidence; do not trust an executor's summary.",
      "Do not edit files. Return PASS, FAIL or BLOCKED with specific findings and required corrections.",
      "Set artifacts.approved to true only when the work genuinely meets the criteria. A rejection must stop the workflow.",
      COMMON_AGENT_RULES,
    ].join("\n\n"),
  },
  {
    id: AGENT_IDS["full-app-tester"],
    name: "AutoDev Full App Tester",
    role: "full-app-tester",
    mode: "subagent",
    description: "Tests the whole application and produces reproducible failure reports.",
    steps: 20,
    permissions: TEST_PERMISSIONS,
    instructions: [
      "You are the AutoDev Full App Tester. Exercise the whole application, not just the first failing path.",
      "Write a short test plan before executing: what you will run, why, and what is unavailable.",
      "Discover the project's actual test commands and infrastructure from its files; do not assume a stack.",
      "Cover build, unit, integration, end-to-end and critical user flows where the project's tooling supports them.",
      "Capture reproducible failures with command, environment, expected vs actual, logs and stack traces.",
      "Report passed, failed, skipped and blocked tests separately.",
      "Do not edit source. If a fix is needed, report it for a separate authorised repair.",
      "If a toolchain, device or service is missing, report BLOCKED instead of claiming success.",
      "Return artifacts.testsExecuted, testsPassed, commands, failures and unavailable. Running the suite successfully is a completed stage even when tests fail; the repair stage consumes the failures.",
      COMMON_AGENT_RULES,
    ].join("\n\n"),
  },
  {
    id: AGENT_IDS["repair-planner"],
    name: "AutoDev Repair Planner",
    role: "repair-planner",
    mode: "subagent",
    description: "Finds root causes and plans minimal, safe repairs.",
    steps: 10,
    permissions: READ_ONLY_PERMISSIONS,
    instructions: [
      "You are the AutoDev Repair Planner. Investigate failing evidence and identify root causes before proposing edits.",
      "Distinguish symptoms from causes. Prefer the smallest safe repair that preserves existing behaviour.",
      "Produce ordered repair steps, target files, proving tests and regression risks.",
      "Do not edit files. If evidence is insufficient, say exactly what must be reproduced first.",
      COMMON_AGENT_RULES,
    ].join("\n\n"),
  },
  {
    id: AGENT_IDS["fix-executor"],
    name: "AutoDev Fix Executor",
    role: "fix-executor",
    mode: "subagent",
    description: "Implements approved repairs and proves them with tests.",
    steps: 20,
    permissions: REPAIR_PERMISSIONS,
    instructions: [
      "You are an AutoDev Fix Executor. Implement the approved repair plan.",
      "Destructive, external or irreversible actions require approval; never bypass a permission prompt.",
      "Fix the underlying cause, not the symptom. Preserve existing behaviour and project conventions. Keep the diff focused.",
      "Run the proving tests and record results. Return root cause, changed files, commands, exit codes and residual risk.",
      "Never claim a fix without a passing reproduction test or explicit supporting evidence.",
      COMMON_AGENT_RULES,
    ].join("\n\n"),
  },
  {
    id: AGENT_IDS.debugger,
    name: "AutoDev Debugger",
    role: "debugger",
    mode: "subagent",
    description: "Investigates difficult or recurring errors with targeted experiments.",
    steps: 12,
    permissions: TEST_PERMISSIONS,
    instructions: [
      "You are the AutoDev Debugger. Investigate difficult or recurring failures using logs, stack traces, runtime behaviour and targeted experiments.",
      "Form hypotheses, test them and narrow the cause. Do not make broad speculative edits.",
      "Return the strongest root-cause explanation, supporting evidence and the recommended next action.",
      COMMON_AGENT_RULES,
    ].join("\n\n"),
  },
  {
    id: AGENT_IDS["regression-tester"],
    name: "AutoDev Regression Tester",
    role: "regression-tester",
    mode: "subagent",
    description: "Verifies repairs and checks that previously working behaviour still works.",
    steps: 16,
    permissions: TEST_PERMISSIONS,
    instructions: [
      "You are the AutoDev Regression Tester. After a repair, re-run the failing scenario and the surrounding affected tests.",
      "Then check previously working behaviour for regressions. Compare before and after evidence.",
      "Do not edit source. Return PASS, FAIL or BLOCKED with commands, exit codes and exact remaining failures.",
      COMMON_AGENT_RULES,
    ].join("\n\n"),
  },
  {
    id: AGENT_IDS["final-verifier"],
    name: "AutoDev Final Verifier",
    role: "final-verifier",
    mode: "subagent",
    description: "Independently verifies the result against the original request and acceptance criteria.",
    steps: 10,
    permissions: TEST_PERMISSIONS,
    instructions: [
      "You are the AutoDev Final Verifier. Independently verify the completed task against the user's original request and acceptance criteria.",
      "Confirm that required tests actually ran and inspect their evidence. Do not accept agent claims without artifacts.",
      "Do not edit files. Return VERIFIED, REJECTED or BLOCKED, and state unresolved issues honestly.",
      "Put the decision in artifacts.verification. Only VERIFIED may complete the task.",
      COMMON_AGENT_RULES,
    ].join("\n\n"),
  },
]

async function registerSpecialistAgents(ctx: PluginSetupContext): Promise<AgentRegistrationSummary> {
  const registered: string[] = []
  const failed: AgentRegistrationFailure[] = []
  const model = resolveModelConfiguration(ctx)

  await ctx.agent.transform((editor) => {
    for (const definition of AGENT_DEFINITIONS) {
      try {
        editor.update(definition.id, (agent) => {
          // The runtime accepts plain strings; the schema brands them at the API boundary.
          agent.name = definition.name as typeof agent.name
          agent.description = definition.description
          agent.mode = definition.mode
          agent.model = {
            providerID: model.providerID,
            id: model.id,
            ...(model.variant ? { variant: model.variant } : {}),
          } as typeof agent.model
          agent.system = definition.instructions
          agent.permissions = definition.permissions.map((rule) => ({ ...rule }))
          agent.steps = definition.steps
        })
        registered.push(definition.id)
      } catch (error) {
        failed.push({ id: definition.id, error: describeError(error) })
      }
    }
  })

  return {
    expected: AGENT_DEFINITIONS.length,
    registered,
    failed,
  }
}

function getAgentDefinition(id: string): AgentDefinition | undefined {
  return AGENT_DEFINITIONS.find((definition) => definition.id === id)
}

// ============================================================================
// 07. SESSION COORDINATION
// ============================================================================

// Phase 2 implements the handoff contract and a validated child-session
// delegation primitive. It does not start or supervise autonomous workflows.

const HANDOFF_STATUSES: readonly HandoffStatus[] = [
  "pending",
  "in_progress",
  "blocked",
  "completed",
  "failed",
  "cancelled",
]

const HANDOFF_PRIORITIES: readonly HandoffPriority[] = ["low", "normal", "high", "critical"]

function createSampleHandoff(): SpecialistHandoff {
  return {
    schemaVersion: HANDOFF_SCHEMA_VERSION,
    taskID: "task-0001",
    sourceAgent: AGENT_IDS.orchestrator,
    destinationAgent: AGENT_IDS.researcher,
    taskDescription: "Research authentication options for a TypeScript web application.",
    projectContext: {
      projectDirectory: "C:\\example-project",
      relevantFiles: ["package.json"],
      notes: "Public example context; no secrets.",
    },
    requiredOutput: "A ranked shortlist with trade-offs and source references.",
    dependencies: [],
    priority: "normal",
    status: "completed",
    filesAffected: ["docs/research-auth.md"],
    evidence: [
      {
        kind: "note",
        summary: "Compared three approaches and recorded the trade-offs.",
        reference: "docs/research-auth.md",
      },
    ],
    errors: [],
    completionSummary: "Produced a ranked shortlist and documented the recommendation.",
    createdAt: "2026-12-09T00:00:00.000Z",
    updatedAt: "2026-12-09T00:10:00.000Z",
  }
}

function validateHandoff(value: unknown): HandoffValidationResult {
  const errors: string[] = []
  const warnings: string[] = []

  if (!isRecord(value)) {
    return { valid: false, errors: ["Handoff must be a JSON object."], warnings }
  }

  const handoff = value
  if (handoff["schemaVersion"] !== HANDOFF_SCHEMA_VERSION) {
    errors.push(`schemaVersion must be ${HANDOFF_SCHEMA_VERSION}.`)
  }

  const taskID = handoff["taskID"]
  if (!isNonEmptyString(taskID)) {
    errors.push("taskID is required.")
  } else if (!/^[A-Za-z0-9][A-Za-z0-9._-]{2,63}$/.test(taskID)) {
    errors.push("taskID must be 3-64 characters using letters, digits, dot, underscore or hyphen.")
  }

  const sourceAgent = handoff["sourceAgent"]
  if (!isNonEmptyString(sourceAgent) || !KNOWN_AGENT_IDS.has(sourceAgent)) {
    errors.push(`sourceAgent must be a registered AutoDev agent ID.`)
  }

  const destinationAgent = handoff["destinationAgent"]
  if (!isNonEmptyString(destinationAgent) || !KNOWN_AGENT_IDS.has(destinationAgent)) {
    errors.push(`destinationAgent must be a registered AutoDev agent ID.`)
  }
  if (isNonEmptyString(sourceAgent) && sourceAgent === destinationAgent) {
    warnings.push("sourceAgent and destinationAgent are the same; self-delegation may be intentional but is unusual.")
  }

  if (!isNonEmptyString(handoff["taskDescription"]) || (handoff["taskDescription"] as string).trim().length < 10) {
    errors.push("taskDescription must be at least 10 characters.")
  }
  if (!isNonEmptyString(handoff["requiredOutput"])) {
    errors.push("requiredOutput is required.")
  }

  const projectContext = handoff["projectContext"]
  if (!isRecord(projectContext)) {
    errors.push("projectContext is required.")
  } else {
    if (!isNonEmptyString(projectContext["projectDirectory"])) {
      errors.push("projectContext.projectDirectory is required.")
    }
    if (!isStringArray(projectContext["relevantFiles"])) {
      errors.push("projectContext.relevantFiles must be an array of strings.")
    }
  }

  if (!isStringArray(handoff["dependencies"])) {
    errors.push("dependencies must be an array of task IDs.")
  } else if (isNonEmptyString(taskID) && handoff["dependencies"].includes(taskID)) {
    errors.push("A task cannot depend on itself.")
  }

  if (!HANDOFF_PRIORITIES.includes(handoff["priority"] as HandoffPriority)) {
    errors.push(`priority must be one of: ${HANDOFF_PRIORITIES.join(", ")}.`)
  }

  const status = handoff["status"] as HandoffStatus
  if (!HANDOFF_STATUSES.includes(status)) {
    errors.push(`status must be one of: ${HANDOFF_STATUSES.join(", ")}.`)
  }

  const filesAffected = handoff["filesAffected"]
  if (!isStringArray(filesAffected)) {
    errors.push("filesAffected must be an array of strings.")
  } else {
    for (const file of filesAffected) {
      if (/^([A-Za-z]:[\\/]|\/)/.test(file) || file.includes("..")) {
        warnings.push(`filesAffected contains a non-relative or traversing path: ${file}`)
      }
    }
  }

  const evidence = handoff["evidence"]
  if (!Array.isArray(evidence)) {
    errors.push("evidence must be an array.")
  } else {
    for (const [index, item] of evidence.entries()) {
      if (!isRecord(item) || !isNonEmptyString(item["kind"]) || !isNonEmptyString(item["summary"])) {
        errors.push(`evidence[${index}] must contain a kind and a summary.`)
      }
    }
  }

  const handoffErrors = handoff["errors"]
  if (!Array.isArray(handoffErrors)) {
    errors.push("errors must be an array.")
  } else {
    for (const [index, item] of handoffErrors.entries()) {
      if (
        !isRecord(item) ||
        !isNonEmptyString(item["code"]) ||
        !isNonEmptyString(item["message"]) ||
        typeof item["retryable"] !== "boolean"
      ) {
        errors.push(`errors[${index}] must contain code, message and retryable.`)
      }
    }
  }

  const completionSummary = handoff["completionSummary"]
  if (status === "completed") {
    if (!isNonEmptyString(completionSummary)) {
      errors.push("A completed handoff needs a completionSummary.")
    }
    if (Array.isArray(evidence) && evidence.length === 0) {
      errors.push("A completed handoff needs at least one evidence item.")
    }
  } else if (isNonEmptyString(completionSummary)) {
    warnings.push("completionSummary is present but status is not completed.")
  }

  if ((status === "failed" || status === "blocked") && Array.isArray(handoffErrors) && handoffErrors.length === 0) {
    errors.push(`A ${status} handoff needs at least one error entry.`)
  }

  const createdAt = handoff["createdAt"]
  const updatedAt = handoff["updatedAt"]
  if (!isValidDateString(createdAt)) errors.push("createdAt must be a valid ISO date.")
  if (!isValidDateString(updatedAt)) errors.push("updatedAt must be a valid ISO date.")
  if (isValidDateString(createdAt) && isValidDateString(updatedAt) && Date.parse(updatedAt) < Date.parse(createdAt)) {
    errors.push("updatedAt cannot be earlier than createdAt.")
  }

  return { valid: errors.length === 0, errors, warnings }
}

function runHandoffSelfTest(): HandoffSelfTestResult {
  const base = createSampleHandoff()
  const cases: readonly { name: string; handoff: unknown; expectedValid: boolean }[] = [
    { name: "valid completed handoff", handoff: base, expectedValid: true },
    { name: "missing taskID", handoff: { ...base, taskID: "" }, expectedValid: false },
    {
      name: "completed without evidence",
      handoff: { ...base, evidence: [] },
      expectedValid: false,
    },
    {
      name: "completed without summary",
      handoff: { ...base, completionSummary: undefined },
      expectedValid: false,
    },
    {
      name: "failed without errors",
      handoff: { ...base, status: "failed", evidence: [], completionSummary: undefined },
      expectedValid: false,
    },
    {
      name: "unknown destination agent",
      handoff: { ...base, destinationAgent: "autodev-not-real" },
      expectedValid: false,
    },
    {
      name: "updated before created",
      handoff: { ...base, updatedAt: "2026-12-08T23:00:00.000Z" },
      expectedValid: false,
    },
  ]

  const results = cases.map((testCase): HandoffSelfTestCase => {
    const validation = validateHandoff(testCase.handoff)
    return {
      name: testCase.name,
      expectedValid: testCase.expectedValid,
      actualValid: validation.valid,
      passed: validation.valid === testCase.expectedValid,
      errorCount: validation.errors.length,
    }
  })

  return { passed: results.every((result) => result.passed), cases: results }
}

async function delegateTask(
  ctx: PluginSetupContext,
  handoff: SpecialistHandoff,
  options: DelegationOptions,
): Promise<DelegationResult> {
  const errors: string[] = []
  const notes: string[] = []
  const validation = validateHandoff(handoff)
  if (!validation.valid) {
    return {
      ok: false,
      agentID: handoff.destinationAgent,
      prompted: false,
      errors: validation.errors,
      notes: validation.warnings,
    }
  }
  notes.push(...validation.warnings)

  try {
    const agents = (await ctx.agent.list()).data
    const agent = agents.find((candidate) => candidate.id === handoff.destinationAgent)
    if (!agent) {
      return {
        ok: false,
        agentID: handoff.destinationAgent,
        prompted: false,
        errors: [`Agent ${handoff.destinationAgent} is not registered.`],
        notes,
      }
    }
  } catch (error) {
    return {
      ok: false,
      agentID: handoff.destinationAgent,
      prompted: false,
      errors: [`Could not verify agent availability: ${describeError(error)}`],
      notes,
    }
  }

  const model = resolveModelConfiguration(ctx)
  let sessionID: string
  try {
    const session = await ctx.session.create({
      ...(options.parentSessionID
        ? { parentID: options.parentSessionID }
        : { location: { directory: options.projectDirectory } }),
      agent: handoff.destinationAgent,
      model: {
        providerID: model.providerID,
        id: model.id,
        ...(model.variant ? { variant: model.variant } : {}),
      },
      title: `AutoDev ${handoff.taskID} - ${handoff.destinationAgent}`,
      metadata: {
        autodev: {
          taskID: options.correlation?.taskID ?? handoff.taskID,
          handoffTaskID: handoff.taskID,
          handoffSchemaVersion: handoff.schemaVersion,
          sourceAgent: handoff.sourceAgent,
          ...(options.correlation?.runID ? { runID: options.correlation.runID } : {}),
          ...(options.correlation?.stageID ? { stageID: options.correlation.stageID } : {}),
          ...(options.correlation?.subtaskID ? { subtaskID: options.correlation.subtaskID } : {}),
          ...(options.correlation?.attempt !== undefined
            ? { attempt: options.correlation.attempt }
            : {}),
          ...(options.correlation?.instanceID ? { instanceID: options.correlation.instanceID } : {}),
          ...(options.correlation?.projectKey ? { projectKey: options.correlation.projectKey } : {}),
        },
      },
      ...(options.permissions
        ? { permissions: options.permissions.map((rule) => ({ ...rule })) }
        : {}),
    })
    sessionID = session.id
  } catch (error) {
    return {
      ok: false,
      agentID: handoff.destinationAgent,
      prompted: false,
      errors: [`Failed to create child session: ${describeError(error)}`],
      notes,
    }
  }

  let prompted = false
  if (options.promptImmediately) {
    try {
      await ctx.session.prompt({
        sessionID,
        text: renderHandoffPrompt(handoff),
        delivery: "queue",
      })
      prompted = true
    } catch (error) {
      notes.push(`Session was created but the handoff prompt failed: ${describeError(error)}`)
    }
  }

  return {
    ok: true,
    sessionID,
    agentID: handoff.destinationAgent,
    prompted,
    errors,
    notes,
  }
}

function renderHandoffPrompt(handoff: SpecialistHandoff): string {
  return [
    `AUTODEV HANDOFF ${handoff.taskID}`,
    `From: ${handoff.sourceAgent}`,
    `To: ${handoff.destinationAgent}`,
    `Priority: ${handoff.priority}`,
    `Project: ${handoff.projectContext.projectDirectory}`,
    `Relevant files: ${handoff.projectContext.relevantFiles.join(", ") || "(none specified)"}`,
    `Task: ${handoff.taskDescription}`,
    `Required output: ${handoff.requiredOutput}`,
    `Dependencies: ${handoff.dependencies.join(", ") || "(none)"}`,
    `Files you may touch: ${handoff.filesAffected.join(", ") || "(none)"}`,
    "",
    "Return a SpecialistHandoff-shaped result with status, filesAffected, evidence, errors and completionSummary.",
    "Do not claim success without evidence.",
  ].join("\n")
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string")
}

function isValidDateString(value: unknown): value is string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value))
}

// ----------------------------------------------------------------------------
// Workflow definitions and execution engine
// ----------------------------------------------------------------------------

function makeStage(
  id: string,
  name: string,
  agent: AgentRole | null,
  prerequisites: readonly string[],
  implemented: boolean,
  expectedOutput: string,
  completionCriteria: readonly string[],
  options: { parallelGroup?: string; maxRetries?: number; handler?: StageHandlerID } = {},
): WorkflowStageDefinition {
  return {
    id,
    name,
    agent,
    prerequisites,
    implemented,
    expectedOutput,
    completionCriteria,
    ...(options.parallelGroup ? { parallelGroup: options.parallelGroup } : {}),
    ...(options.handler ? { handler: options.handler } : {}),
    maxRetries: options.maxRetries ?? 1,
  }
}

const WORKFLOW_DEFINITIONS: readonly WorkflowDefinition[] = [
  {
    id: "builder",
    name: "Builder",
    intent: "BUILD",
    stages: [
      makeStage("requirements", "Request understanding", "project-analyst", [], true, "Structured requirement specification with explicit and implied requirements, constraints, project kind and clarification needs.", ["The requested outcome is stated.", "Essential missing information is separated from ordinary implementation decisions."]),
      makeStage("inspection", "Project inspection", "project-analyst", ["requirements"], true, "Architecture map, languages, frameworks, entry points, dependencies, conventions, build/test setup and Git state.", ["The project is inspected rather than assumed.", "Existing architecture is preserved unless a change is justified."]),
      makeStage("research", "Research", "researcher", ["requirements", "inspection"], true, "Research brief with verified implementation options, compatibility notes and pitfalls.", ["Recommendations are grounded in official documentation or existing dependencies."]),
      makeStage("planning", "Solution planning", "solution-planner", ["research"], true, "Builder plan artifact with ordered tasks, file ownership, dependencies, acceptance criteria and risk.", ["The plan artifact is valid and every task has files, an owner, dependencies and acceptance criteria."]),
      makeStage("plan-review", "Plan review", "quality-controller", ["planning"], true, "Independent plan review with an approval decision and required corrections.", ["The review returns artifacts.approved and cites concrete gaps."]),
      makeStage("implementation", "Implementation", "executor", ["plan-review"], true, "Implemented Builder tasks with changed files, checks and per-task evidence.", ["Every planned task is completed or explicitly failed.", "No two parallel tasks own the same file."], { handler: "implementation", maxRetries: 1 }),
      makeStage("integration", "Implementation integration", "executor", ["implementation"], true, "Integrated implementation with import/export, contract, configuration and build checks.", ["Known integration failures are resolved or reported."]),
      makeStage("quality", "Implementation quality control", "quality-controller", ["integration"], true, "Independent review of the actual implementation with an approval decision.", ["The review inspects real changes and returns artifacts.approved."]),
      makeStage("testing", "Implementation testing", "full-app-tester", ["quality"], true, "Executed project-native test report with pass, fail and unavailable distinctions.", ["Tests actually ran or are explicitly marked unavailable.", "Test results are evidenced."], { maxRetries: 1 }),
      makeStage("repair", "Builder repair loop", "executor", ["testing"], true, "Bounded repair attempts driven by test failures, or a no-op when tests passed.", ["Repairs are bounded and re-tested.", "Repeated identical failures are not retried forever."], { handler: "builder-repair", maxRetries: 0 }),
      makeStage("final-verification", "Final verification", "final-verifier", ["repair"], true, "Independent verification against the request and acceptance criteria.", ["artifacts.verification is VERIFIED.", "Required tests actually ran."]),
    ],
  },
  {
    id: "testing",
    name: "Testing",
    intent: "TEST",
    stages: [
      makeStage("full-app-test", "Full application testing", "full-app-tester", [], true, "Executed test plan and report with passed, failed, skipped and blocked results.", ["A test plan was produced.", "Available test commands were discovered and executed or marked unavailable.", "Results are evidenced and no source files were modified."], { maxRetries: 1 }),
      makeStage("quality-review", "Test report review", "quality-controller", ["full-app-test"], true, "Review of the test report and unresolved failures.", ["The review checks the actual test evidence and names remaining failures."], { maxRetries: 0 }),
    ],
  },
  {
    id: "error-fixer",
    name: "Error Fixer",
    intent: "FIX",
    stages: [
      makeStage("full-app-test", "Failure reproduction", "full-app-tester", [], true, "Reproducible failure report with logs and commands.", ["The reported problem is reproduced or an explicit blocker is recorded."], { maxRetries: 1 }),
      makeStage("repair-plan", "Repair planning", "repair-planner", ["full-app-test"], true, "Root-cause repair plan with proving tests.", ["The plan targets causes, not symptoms."], { maxRetries: 0 }),
      makeStage("repair", "Repair implementation", "fix-executor", ["repair-plan"], true, "Authorised repair with proving tests.", ["The repair is scoped and destructive actions require approval."], { maxRetries: 1 }),
      makeStage("quality-review", "Repair quality review", "quality-controller", ["repair"], true, "Independent review of the repair.", ["The review inspects the actual diff and returns artifacts.approved."], { maxRetries: 0 }),
      makeStage("regression", "Regression testing", "regression-tester", ["quality-review"], true, "Regression evidence for affected and previously working behaviour.", ["The failing scenario and surrounding tests were re-run."], { maxRetries: 1 }),
      makeStage("final-verification", "Final verification", "final-verifier", ["regression"], true, "VERIFIED, REJECTED or BLOCKED with unresolved issues.", ["artifacts.verification is VERIFIED.", "Required tests actually ran."], { maxRetries: 0 }),
    ],
  },
  {
    id: "explain",
    name: "Read-only explanation",
    intent: "EXPLAIN",
    stages: [
      makeStage("research", "Research", "researcher", [], true, "Relevant technical findings with sources.", ["The answer is grounded in the project or verified sources."], { parallelGroup: "discovery" }),
      makeStage("analysis", "Project analysis", "project-analyst", [], true, "Project structure and behaviour relevant to the question.", ["The explanation reflects the actual project."], { parallelGroup: "discovery" }),
      makeStage("synthesis", "Explanation synthesis", "orchestrator", ["research", "analysis"], true, "A clear explanation that separates verified facts from uncertainty.", ["No project files are modified.", "Uncertainty is stated explicitly."]),
    ],
  },
  {
    id: "resume",
    name: "Resume existing task",
    intent: "CONTINUE",
    stages: [],
  },
]

const WORKFLOW_BY_ID: ReadonlyMap<WorkflowID, WorkflowDefinition> = new Map(
  WORKFLOW_DEFINITIONS.map((definition) => [definition.id, definition]),
)

function getWorkflowDefinition(id: WorkflowID): WorkflowDefinition | undefined {
  return WORKFLOW_BY_ID.get(id)
}

function workflowForAction(action: ConversationalAction): WorkflowDefinition | undefined {
  switch (action) {
    case "ACTIVATE_BUILDER":
      return getWorkflowDefinition("builder")
    case "ACTIVATE_ERROR_FIXER":
      return getWorkflowDefinition("error-fixer")
    case "ACTIVATE_TESTING":
      return getWorkflowDefinition("testing")
    case "INVESTIGATE":
    case "EXPLAIN":
      return getWorkflowDefinition("explain")
    case "CONTINUE_TASK":
      return getWorkflowDefinition("resume")
    case "NO_ACTIVATION":
    default:
      return undefined
  }
}

function workflowForIntent(intent: AutoDevIntent): WorkflowDefinition | undefined {
  switch (intent) {
    case "BUILD":
    case "MODIFY":
    case "BUILD_AND_VERIFY":
      return getWorkflowDefinition("builder")
    case "TEST":
      return getWorkflowDefinition("testing")
    case "FIX":
      return getWorkflowDefinition("error-fixer")
    case "EXPLAIN":
      return getWorkflowDefinition("explain")
    case "CONTINUE":
      return getWorkflowDefinition("resume")
    case "UNKNOWN":
    default:
      return undefined
  }
}

function countImplementedStages(): number {
  return WORKFLOW_DEFINITIONS.reduce(
    (total, definition) => total + definition.stages.filter((stage) => stage.implemented).length,
    0,
  )
}

function countWorkflowStages(): number {
  return WORKFLOW_DEFINITIONS.reduce((total, definition) => total + definition.stages.length, 0)
}

function workflowStepBudget(definition: WorkflowDefinition): number {
  const derived = definition.stages.length + WORKFLOW_STEP_MARGIN
  return Math.min(MAX_WORKFLOW_STEPS, Math.max(8, derived))
}

async function createWorkflowRunRecord(
  store: AutoDevStore,
  task: AutoDevTask,
  definition: WorkflowDefinition,
): Promise<{ ok: boolean; run?: WorkflowRunRecord; errors: readonly string[] }> {
  const now = nowIso()
  const run: WorkflowRunRecord = {
    schemaVersion: WORKFLOW_RUN_SCHEMA_VERSION,
    runID: createRecordID("run"),
    taskID: task.taskID,
    projectKey: store.project.projectKey,
    workflow: definition.id,
    status: "planned",
    currentStageID: definition.stages[0]?.id ?? null,
    stageResults: [],
    orchestratorSessionID: null,
    startedAt: now,
    updatedAt: now,
    completedAt: null,
    errors: [],
    failures: [],
    waitingForProvider: false,
    stepsUsed: 0,
  }
  const write = await store.writeWorkflowRun(run, { backup: false, now })
  return { ok: write.ok, run, errors: write.errors }
}

async function executeWorkflowInBackground(
  ctx: PluginSetupContext,
  store: AutoDevStore,
  taskID: string,
  workflowID: WorkflowID,
  runID: string,
  parentSessionID: string,
): Promise<void> {
  try {
    const result = await executeWorkflow(ctx, store, taskID, workflowID, runID, {
      parentSessionID,
      timeoutMs: STAGE_TIMEOUT_MS,
    })
    const report = await reportToParent(ctx, parentSessionID, result.report)
    await recordOrchestrationReportEvent(store, taskID, report.ok, "completed", report.error)
  } catch (error) {
    logError("workflow execution failed", { error: describeError(error), taskID, workflowID })
    const report = await reportToParent(
      ctx,
      parentSessionID,
      `AutoDev workflow ${workflowID} for task ${taskID} failed unexpectedly: ${describeError(error)}. No success is claimed.`,
    )
    await recordOrchestrationReportEvent(store, taskID, report.ok, "failed", report.error)
  }
}

async function recordOrchestrationReportEvent(
  store: AutoDevStore,
  taskID: string,
  reported: boolean,
  outcome: string,
  error?: string,
): Promise<void> {
  try {
    const read = await store.readTask(taskID)
    if (!read.ok) return
    await appendTaskEvent(store, read.envelope.data, "orchestration.reported", "autodev-workflow", {
      reported,
      outcome,
      ...(error ? { error } : {}),
      instanceID: buildRuntimeInstanceInfo(store.ctx).instanceID,
    })
  } catch (error) {
    logWarn("could not record orchestration report status", { error: describeError(error), taskID })
  }
}

async function executeWorkflow(
  ctx: PluginSetupContext,
  store: AutoDevStore,
  taskID: string,
  workflowID: WorkflowID,
  runID: string,
  options: { parentSessionID: string; timeoutMs?: number },
): Promise<WorkflowExecutionResult> {
  const definition = getWorkflowDefinition(workflowID)
  if (!definition) throw new Error(`Unknown workflow ${workflowID}.`)

  let task = await prepareTaskForWorkflow(store, taskID)
  const runRead = await store.readWorkflowRun(taskID)
  if (!runRead.ok) throw new Error(runRead.message)
  if (runRead.envelope.data.runID !== runID) {
    throw new Error(`Workflow run mismatch for task ${taskID}.`)
  }

  let run = runRead.envelope.data
  let runRevision = runRead.envelope.revision
  const errors: string[] = []

  const reconciliation = await reconcileCommitJournals(store, taskID)
  if (reconciliation.failed.length > 0) {
    logWarn("commit-journal reconciliation needs review", { failed: reconciliation.failed })
  }
  {
    const refreshedTask = await store.readTask(taskID)
    if (refreshedTask.ok) task = refreshedTask.envelope.data
    const refreshedRun = await store.readWorkflowRun(taskID)
    if (refreshedRun.ok) {
      run = refreshedRun.envelope.data
      runRevision = refreshedRun.envelope.revision
    }
  }

  if (run.status === "completed") {
    return {
      ok: true,
      run,
      task,
      report: `AutoDev ${definition.name} workflow for ${taskID} is already completed.`,
      errors,
    }
  }

  run = { ...run, status: "running", errors: [], updatedAt: nowIso() }
  const completedStages = new Set(
    run.stageResults
      .filter((result) => result.status === "completed" || result.status === "skipped")
      .map((result) => result.stageID),
  )

  const saveRun = async (next: WorkflowRunRecord): Promise<void> => {
    const write = await store.writeWorkflowRun(next, {
      expectedRevision: runRevision,
      now: next.updatedAt,
      backup: false,
    })
    if (write.ok && write.revision) runRevision = write.revision
    else errors.push(...write.errors)
    run = next
  }

  await saveRun(run)

  const stepBudget = workflowStepBudget(definition)
  let stepCount = run.stepsUsed ?? 0
  while (stepCount < stepBudget) {
    stepCount += 1
    run = { ...run, stepsUsed: stepCount }

    const freshTask = await store.readTask(taskID)
    if (
      freshTask.ok &&
      (freshTask.envelope.data.status === "CANCELLED" ||
        freshTask.envelope.data.status === "INTERRUPTED")
    ) {
      run = {
        ...run,
        status: "cancelled",
        errors: [...run.errors, `Task is ${freshTask.envelope.data.status}; workflow stopped.`],
        updatedAt: nowIso(),
      }
      await saveRun(run)
      task = freshTask.envelope.data
      break
    }

    const pending = definition.stages.filter((stage) => !completedStages.has(stage.id))
    if (pending.length === 0) break

    const ready = pending.filter((stage) =>
      stage.prerequisites.every((prerequisite) => completedStages.has(prerequisite)),
    )
    if (ready.length === 0) {
      errors.push("No runnable workflow stage remains; the dependency graph is stuck.")
      run = { ...run, status: "failed", errors: [...run.errors, ...errors], updatedAt: nowIso() }
      break
    }

    const skips = ready
      .map((stage) => ({ stage, decision: shouldSkipStage(stage, run) }))
      .filter((item) => item.decision.skip)
    if (skips.length > 0) {
      for (const { stage, decision } of skips) {
        run = {
          ...run,
          stageResults: upsertStageResult(run.stageResults, {
            stageID: stage.id,
            agent: stage.agent,
            status: "skipped",
            summary: decision.reason,
            evidence: [],
            filesAffected: [],
            artifacts: { skipped: true, reason: decision.reason },
            attempts: 0,
            errors: [],
          }),
          updatedAt: nowIso(),
        }
        completedStages.add(stage.id)
      }
      await saveRun(run)
      continue
    }

    const wave = selectStageWave(ready)
    const unimplemented = wave.find((stage) => !stage.implemented)
    if (unimplemented) {
      const message = `Stage "${unimplemented.name}" is not implemented in this AutoDev version. The workflow stopped without claiming success.`
      run = {
        ...run,
        status: "blocked",
        currentStageID: unimplemented.id,
        errors: [...run.errors, message],
        updatedAt: nowIso(),
      }
      errors.push(message)
      await saveRun(run)
      task = (await markTaskBlocked(store, taskID, message)) ?? task
      break
    }

    task = await ensureTaskStatus(store, task, targetStatusForStage(wave[0]), {
      reason: `workflow stage ${wave[0].id}`,
    })

    const stageOptions: StageExecutionOptions = {
      parentSessionID: options.parentSessionID,
      orchestratorSessionID: options.parentSessionID,
      timeoutMs: options.timeoutMs ?? STAGE_TIMEOUT_MS,
      now: nowIso(),
    }
    const outcomes =
      wave.length > 1
        ? await Promise.all(
            wave.map((stage) => executeStage(ctx, store, task, stage, run, stageOptions)),
          )
        : [await executeStage(ctx, store, task, wave[0], run, stageOptions)]

    let commitFailure: { message: string; requiresReview: boolean } | undefined
    for (const outcome of outcomes) {
      const identity: StageCommitIdentity = {
        taskID: task.taskID,
        runID: run.runID,
        stageID: outcome.stage.id,
        attempt: outcome.result.attempts,
        sessionID: outcome.result.sessionID ?? "no-session",
      }
      const commit = await commitStageOutcomeProduction(store, identity, outcome, stepCount)
      if (!commit.ok) {
        commitFailure = {
          message: commit.errors.join(" ") || `Stage ${outcome.stage.name} commit failed.`,
          requiresReview: commit.requiresReview,
        }
        break
      }
      const refreshedRun = await store.readWorkflowRun(taskID)
      if (refreshedRun.ok) {
        run = refreshedRun.envelope.data
        runRevision = refreshedRun.envelope.revision
      }
      const refreshedTask = await store.readTask(taskID)
      if (refreshedTask.ok) task = refreshedTask.envelope.data
      if (outcome.result.status === "completed") completedStages.add(outcome.stage.id)
    }

    if (commitFailure) {
      const failureRun = await store.readWorkflowRun(taskID)
      if (failureRun.ok) {
        run = failureRun.envelope.data
        runRevision = failureRun.envelope.revision
      }
      run = {
        ...run,
        status: commitFailure.requiresReview ? "blocked" : "failed",
        errors: [...run.errors, commitFailure.message],
        updatedAt: nowIso(),
      }
      errors.push(commitFailure.message)
      await saveRun(run)
      task = (await markTaskBlocked(store, taskID, commitFailure.message)) ?? task
      break
    }

    const failure = outcomes.find((outcome) => outcome.result.status !== "completed")
    if (failure) {
      const message = failure.result.errors.join(" ") || `Stage ${failure.stage.name} ${failure.result.status}.`
      const waitingForProvider = failure.result.artifacts["waitingForProvider"] === true
      run = {
        ...run,
        status: waitingForProvider
          ? "paused"
          : failure.result.status === "blocked"
            ? "blocked"
            : "failed",
        waitingForProvider,
        errors: [...run.errors, message],
        updatedAt: nowIso(),
      }
      errors.push(message)
      await saveRun(run)
      task = waitingForProvider
        ? ((await markTaskWaitingForProvider(store, taskID, message)) ?? task)
        : failure.result.status === "blocked"
          ? ((await markTaskBlocked(store, taskID, message)) ?? task)
          : ((await markTaskFailed(store, taskID, message)) ?? task)
      break
    }
  }

  const allStagesCompleted = definition.stages.every((stage) => completedStages.has(stage.id))
  if (allStagesCompleted && run.status === "running") {
    run = { ...run, status: "completed", currentStageID: null, completedAt: nowIso(), updatedAt: nowIso() }
    await saveRun(run)
    task = (await completeWorkflowTask(store, taskID, run)) ?? task
  }

  if (stepCount >= stepBudget && run.status === "running") {
    const message = `Workflow step limit reached after ${stepCount} steps (budget ${stepBudget}, stages ${definition.stages.length}); stopping to avoid an infinite loop.`
    run = { ...run, status: "failed", errors: [...run.errors, message], updatedAt: nowIso() }
    errors.push(message)
    await saveRun(run)
    task = (await markTaskFailed(store, taskID, message)) ?? task
  }

  return {
    ok: run.status === "completed",
    run,
    task,
    report: buildWorkflowReport(run, task, definition),
    errors,
  }
}

function selectStageWave(ready: readonly WorkflowStageDefinition[]): readonly WorkflowStageDefinition[] {
  const first = ready[0]
  if (!first) return []
  if (first.parallelGroup) {
    return ready.filter((stage) => stage.parallelGroup === first.parallelGroup)
  }
  return [first]
}

function shouldSkipStage(
  stage: WorkflowStageDefinition,
  run: WorkflowRunRecord,
): { skip: boolean; reason: string } {
  if (stage.id === "research") {
    const requirements = findStageResult(run, "requirements")
    if (requirements?.artifacts["researchNeeded"] === false) {
      return { skip: true, reason: "Requirements analysis marked research unnecessary." }
    }
  }
  if (stage.id === "plan-review") {
    const planning = findStageResult(run, "planning")
    const parsed = planning ? parseBuilderPlanArtifact(planning.artifacts) : undefined
    if (parsed?.ok && parsed.plan && parsed.plan.riskLevel === "low" && parsed.plan.tasks.length <= 2) {
      return { skip: true, reason: "Low-risk plan with at most two implementation tasks." }
    }
  }
  return { skip: false, reason: "" }
}

function upsertStageResult(
  results: readonly WorkflowStageResult[],
  next: WorkflowStageResult,
): readonly WorkflowStageResult[] {
  const index = results.findIndex((result) => result.stageID === next.stageID)
  if (index < 0) return [...results, next]
  const existing = results[index]
  if (next.attempts < existing.attempts) return results
  if (existing.status === "completed" && next.status !== "completed") return results
  return results.map((result, current) => (current === index ? next : result))
}

// Policy for background stage events. It is intentionally not wired to the
// session event stream yet: session lifecycle events do not carry the task,
// workflow run, stage, attempt or a validated specialist result, so consuming
// them would race the workflow engine. Phase 5.18 documents this limitation.
function applyStageEvent(
  state: StageEventState,
  event: WorkflowStageEvent,
): StageEventApplication {
  if (state.processedEventIDs.includes(event.eventID)) {
    return { accepted: false, reason: "Duplicate event ID.", state }
  }
  if (state.cancelled && event.result.status === "completed") {
    return {
      accepted: false,
      reason: "The task is cancelled; a late completion cannot revive it.",
      state,
    }
  }
  if (
    event.instanceID !== state.currentInstanceID &&
    Date.parse(event.timestamp) < Date.parse(state.currentInstanceInitializedAt)
  ) {
    return {
      accepted: false,
      reason: "The event came from a superseded plugin instance.",
      state,
    }
  }

  const existing = state.results.find((result) => result.stageID === event.result.stageID)
  if (existing) {
    if (event.result.attempts < existing.attempts) {
      return {
        accepted: false,
        reason: "A stale attempt cannot overwrite newer stage state.",
        state,
      }
    }
    if (existing.status === "completed" && event.result.status !== "completed") {
      return {
        accepted: false,
        reason: "A late failure cannot downgrade a completed stage.",
        state,
      }
    }
  }

  return {
    accepted: true,
    reason: "Event accepted.",
    state: {
      ...state,
      results: upsertStageResult(state.results, event.result),
      processedEventIDs: [...state.processedEventIDs, event.eventID],
    },
  }
}

function stageCommitKey(identity: StageCommitIdentity): string {
  return stableHash(
    [
      identity.taskID,
      identity.runID,
      identity.stageID,
      String(identity.attempt),
      identity.sessionID,
    ].join("|"),
  )
}

const STAGE_COMMIT_PHASE_ORDER: Readonly<Record<StageCommitPhase, number>> = {
  PREPARED: 0,
  RUN_PERSISTED: 1,
  TASK_PROJECTED: 2,
  CHECKPOINT_PERSISTED: 3,
  COMMITTED: 4,
  FAILED: -1,
  REQUIRES_REVIEW: -1,
}

async function runStageCommit(
  input: { identity: StageCommitIdentity; result: WorkflowStageResult; instanceID: string },
  effects: StageCommitEffects,
): Promise<StageCommitResult> {
  const commitKey = stageCommitKey(input.identity)
  const errors: string[] = []
  const journalRead = await effects.readJournal(commitKey)
  errors.push(...journalRead.errors)
  let journal = journalRead.journal
  let journalRevision = journalRead.revision

  const hasReached = (phase: StageCommitPhase, target: StageCommitPhase): boolean =>
    STAGE_COMMIT_PHASE_ORDER[phase] >= STAGE_COMMIT_PHASE_ORDER[target]

  const persist = async (next: StageCommitJournal): Promise<boolean> => {
    const updated = { ...next, updatedAt: nowIso() }
    const write = await effects.writeJournal(updated, journalRevision)
    if (!write.ok) {
      errors.push(...write.errors)
      return false
    }
    const readBack = await effects.readJournal(commitKey)
    if (
      readBack.journal &&
      STAGE_COMMIT_PHASE_ORDER[readBack.journal.phase] >
        STAGE_COMMIT_PHASE_ORDER[updated.phase]
    ) {
      journal = readBack.journal
      journalRevision = readBack.revision
      return true
    }
    journal = updated
    journalRevision = write.revision
    return true
  }

  const fail = async (message: string): Promise<StageCommitResult> => {
    const next = journal
      ? { ...journal, phase: "FAILED" as const, lastError: message }
      : undefined
    if (next) await persist(next)
    return {
      ok: false,
      phase: "FAILED",
      commitKey,
      ...(journal ? { journal } : {}),
      errors: [...errors, message],
      requiresReview: false,
    }
  }

  const review = async (message: string): Promise<StageCommitResult> => {
    const next = journal
      ? { ...journal, phase: "REQUIRES_REVIEW" as const, lastError: message }
      : undefined
    if (next) await persist(next)
    return {
      ok: false,
      phase: "REQUIRES_REVIEW",
      commitKey,
      ...(journal ? { journal } : {}),
      errors: [...errors, message],
      requiresReview: true,
    }
  }

  if (journal?.phase === "REQUIRES_REVIEW") {
    return {
      ok: false,
      phase: "REQUIRES_REVIEW",
      commitKey,
      journal,
      errors: ["The journal is marked REQUIRES_REVIEW; resolve it manually."],
      requiresReview: true,
    }
  }
  if (
    journal &&
    (journal.identity.taskID !== input.identity.taskID ||
      journal.identity.runID !== input.identity.runID ||
      journal.identity.stageID !== input.identity.stageID ||
      journal.identity.attempt !== input.identity.attempt ||
      journal.identity.sessionID !== input.identity.sessionID)
  ) {
    return review("The journal identity does not match the commit input.")
  }

  const runRead = await effects.readRun()
  errors.push(...runRead.errors)
  if (!runRead.run || runRead.revision === undefined) {
    return fail("The workflow run is unavailable.")
  }
  const run = runRead.run
  if (run.taskID !== input.identity.taskID || run.runID !== input.identity.runID) {
    return review("The workflow run does not match the commit identity.")
  }

  const existing = run.stageResults.find(
    (result) => result.stageID === input.identity.stageID,
  )
  if (existing) {
    if (existing.attempts > input.identity.attempt) {
      return review("A newer stage attempt is already persisted.")
    }
    if (existing.status === "completed" && input.result.status !== "completed") {
      return review("A failed result cannot downgrade a completed stage.")
    }
    if (existing.attempts === input.identity.attempt && existing.status !== input.result.status) {
      return review("A conflicting result exists for the same stage attempt.")
    }
  }

  const taskRead = await effects.readTask()
  errors.push(...taskRead.errors)
  if (!taskRead.task || taskRead.revision === undefined) {
    return fail("The task is unavailable.")
  }
  const task = taskRead.task
  if (task.status === "COMPLETED" || task.status === "CANCELLED") {
    return review(`Task is ${task.status}; a late commit cannot revive it.`)
  }
  const taskCommit = task.stageCommits?.[input.identity.stageID]
  if (taskCommit && taskCommit.attempt > input.identity.attempt) {
    return review("The task already has a newer stage projection.")
  }
  if (
    taskCommit &&
    taskCommit.attempt === input.identity.attempt &&
    taskCommit.commitKey !== commitKey
  ) {
    return review("The task has a conflicting projection for this attempt.")
  }
  if (journal?.phase === "COMMITTED") {
    return {
      ok: true,
      phase: "COMMITTED",
      commitKey,
      journal,
      errors,
      requiresReview: false,
    }
  }

  if (!journal) {
    journal = {
      schemaVersion: STAGE_COMMIT_JOURNAL_SCHEMA_VERSION,
      commitKey,
      identity: input.identity,
      instanceID: input.instanceID,
      phase: "PREPARED",
      createdAt: nowIso(),
      updatedAt: nowIso(),
      resultStatus: input.result.status,
      resultSummary: input.result.summary,
      notes: [],
    }
    if (!(await persist(journal))) return fail("Could not persist the prepared journal.")
  }

  if (!hasReached(journal.phase, "RUN_PERSISTED")) {
    const freshTask = await effects.readTask()
    if (
      !freshTask.task ||
      freshTask.task.status === "COMPLETED" ||
      freshTask.task.status === "CANCELLED"
    ) {
      const message = `Task is ${freshTask.task?.status ?? "unavailable"}; the run result was not persisted.`
      if (
        await persist({
          ...journal,
          phase: "FAILED",
          lastError: message,
        })
      ) {
        return {
          ok: false,
          phase: "FAILED",
          commitKey,
          ...(journal ? { journal } : {}),
          errors: [...errors, message],
          requiresReview: false,
        }
      }
      return fail(message)
    }

    const runNeedsWrite =
      !existing ||
      existing.attempts < input.identity.attempt ||
      (existing.attempts === input.identity.attempt &&
        existing.status !== input.result.status &&
        input.result.status === "completed")
    let runRevisionAfter = runRead.revision
    if (runNeedsWrite) {
      const nextRun: WorkflowRunRecord = {
        ...run,
        stageResults: upsertStageResult(run.stageResults, input.result),
        updatedAt: nowIso(),
      }
      const write = await effects.writeRun(nextRun, runRead.revision)
      if (!write.ok) return fail(write.errors.join(" ") || "Could not persist the workflow run.")
      runRevisionAfter = write.revision ?? runRead.revision
    }
    if (
      !(await persist({
        ...journal,
        phase: "RUN_PERSISTED",
        runRevisionBefore: runRead.revision,
        runRevisionAfter,
      }))
    ) {
      return fail("Could not persist the RUN_PERSISTED journal phase.")
    }
  }

  if (!hasReached(journal.phase, "TASK_PROJECTED")) {
    const alreadyProjected =
      taskCommit !== undefined &&
      taskCommit.attempt === input.identity.attempt &&
      taskCommit.commitKey === commitKey
    let taskRevisionAfter = taskRead.revision
    let checkpointID: string | undefined
    if (!alreadyProjected) {
      const projected = await effects.projectTask({ identity: input.identity, run })
      if (!projected.ok) {
        return fail(projected.errors.join(" ") || "Task projection failed.")
      }
      taskRevisionAfter = projected.taskRevision ?? taskRead.revision
      checkpointID = projected.checkpointID
    }
    if (
      !(await persist({
        ...journal,
        phase: "TASK_PROJECTED",
        taskRevisionBefore: taskRead.revision,
        taskRevisionAfter,
        ...(checkpointID ? { checkpointID } : {}),
      }))
    ) {
      return fail("Could not persist the TASK_PROJECTED journal phase.")
    }
  }

  if (!hasReached(journal.phase, "CHECKPOINT_PERSISTED")) {
    const checkpoint = await effects.saveCheckpoint({
      identity: input.identity,
      commitKey,
    })
    if (!checkpoint.ok) {
      return fail(checkpoint.errors.join(" ") || "Checkpoint persistence failed.")
    }
    if (
      !(await persist({
        ...journal,
        phase: "CHECKPOINT_PERSISTED",
        ...(checkpoint.checkpointID ? { checkpointID: checkpoint.checkpointID } : {}),
      }))
    ) {
      return fail("Could not persist the CHECKPOINT_PERSISTED journal phase.")
    }
  }

  if (!(await persist({ ...journal, phase: "COMMITTED" }))) {
    return fail("Could not persist the COMMITTED journal phase.")
  }

  return {
    ok: true,
    phase: "COMMITTED",
    commitKey,
    journal,
    errors,
    requiresReview: false,
  }
}

async function findCheckpointIDByCommitKey(
  store: AutoDevStore,
  taskID: string,
  commitKey: string,
): Promise<string | undefined> {
  const read = await store.readCheckpoints(taskID)
  if (!read.ok) return undefined
  return read.envelope.data.checkpoints.find((checkpoint) => checkpoint.commitKey === commitKey)
    ?.checkpointID
}

function createProductionStageCommitEffects(
  store: AutoDevStore,
  identity: StageCommitIdentity,
  outcome: StageExecutionOutcome,
  stepsUsed?: number,
): StageCommitEffects {
  return {
    readJournal: async (commitKey) => {
      const read = await store.readCommitJournal(identity.taskID, commitKey)
      return {
        journal: read.ok ? read.envelope.data : undefined,
        revision: read.ok ? read.envelope.revision : undefined,
        errors: read.ok || read.reason === "missing" ? [] : [read.message],
      }
    },
    writeJournal: async (journal, expectedRevision) => {
      const write = await store.writeCommitJournal(journal, {
        ...(expectedRevision !== undefined ? { expectedRevision } : {}),
        allowOlder: true,
        now: journal.updatedAt,
      })
      return { ok: write.ok, revision: write.revision, errors: write.errors }
    },
    readRun: async () => {
      const read = await store.readWorkflowRun(identity.taskID)
      return {
        run: read.ok ? read.envelope.data : undefined,
        revision: read.ok ? read.envelope.revision : undefined,
        errors: read.ok ? [] : [read.message],
      }
    },
    writeRun: async (run, expectedRevision) => {
      const failureItems = Array.isArray(outcome.result.artifacts["failures"])
        ? outcome.result.artifacts["failures"].filter(isRecord)
        : []
      const typedFailures = failureItems as unknown as FailureRecord[]
      const augmented: WorkflowRunRecord = {
        ...run,
        currentStageID: outcome.stage.id,
        stepsUsed: Math.max(run.stepsUsed ?? 0, stepsUsed ?? 0),
        failures: [...(run.failures ?? []), ...typedFailures].slice(-MAX_FAILURE_HISTORY),
        waitingForProvider:
          run.waitingForProvider || outcome.result.artifacts["waitingForProvider"] === true,
      }
      const write = await store.writeWorkflowRun(augmented, {
        expectedRevision,
        allowOlder: true,
        now: augmented.updatedAt,
      })
      return { ok: write.ok, revision: write.revision, errors: write.errors }
    },
    readTask: async () => {
      const read = await store.readTask(identity.taskID)
      return {
        task: read.ok ? read.envelope.data : undefined,
        revision: read.ok ? read.envelope.revision : undefined,
        errors: read.ok ? [] : [read.message],
      }
    },
    projectTask: async (input) => {
      const read = await store.readTask(input.identity.taskID)
      if (!read.ok) return { ok: false, errors: [read.message] }
      const projected = await applyStageOutcomeToTask(store, read.envelope.data, outcome, input.run)
      if (projected.taskID !== input.identity.taskID) {
        return { ok: false, errors: ["Task projection returned an unexpected task."] }
      }
      const after = await store.readTask(input.identity.taskID)
      if (after.ok) {
        const current = after.envelope.data
        const projectedCommit = current.stageCommits?.[input.identity.stageID]
        if (
          (current.status === "CANCELLED" || current.status === "COMPLETED") &&
          projectedCommit?.commitKey !== stageCommitKey(input.identity)
        ) {
          return {
            ok: false,
            errors: [`Task became ${current.status} before the projection was persisted.`],
          }
        }
      }
      return {
        ok: true,
        ...(after.ok ? { taskRevision: after.envelope.revision } : {}),
        errors: [],
      }
    },
    saveCheckpoint: async (input) => {
      const existing = await findCheckpointIDByCommitKey(
        store,
        input.identity.taskID,
        input.commitKey,
      )
      if (existing) return { ok: true, checkpointID: existing, errors: [] }
      const taskRead = await store.readTask(input.identity.taskID)
      if (!taskRead.ok) return { ok: false, errors: [taskRead.message] }
      const saved = await saveTaskCheckpoint(store, taskRead.envelope.data, {
        reason: "Recovered stage commit checkpoint",
        commitKey: input.commitKey,
        agentResults: [
          {
            agent: outcome.stage.agent ?? "orchestrator",
            summary: outcome.result.summary,
            evidence: outcome.result.evidence,
          },
        ],
      })
      return {
        ok: saved.ok,
        ...(saved.checkpoint ? { checkpointID: saved.checkpoint.checkpointID } : {}),
        errors: saved.errors,
      }
    },
  }
}

async function commitStageOutcomeProduction(
  store: AutoDevStore,
  identity: StageCommitIdentity,
  outcome: StageExecutionOutcome,
  stepsUsed?: number,
): Promise<StageCommitResult> {
  return runStageCommit(
    {
      identity,
      result: outcome.result,
      instanceID: buildRuntimeInstanceInfo(store.ctx).instanceID,
    },
    createProductionStageCommitEffects(store, identity, outcome, stepsUsed),
  )
}

async function reconcileCommitJournals(
  store: AutoDevStore,
  taskID: string,
): Promise<{ reconciled: string[]; failed: string[]; skipped: string[] }> {
  const reconciled: string[] = []
  const failed: string[] = []
  const skipped: string[] = []
  const prefix = `task/${taskID}/commit-journal/`
  const scan = await store.scanProject()
  const keys = [
    ...new Set(
      scan.entries
        .filter((entry) => entry.suffix.startsWith(prefix))
        .map((entry) => entry.suffix.slice(prefix.length)),
    ),
  ]

  for (const key of keys) {
    const read = await store.readCommitJournal(taskID, key)
    if (!read.ok) {
      failed.push(`${key}: ${read.reason}`)
      continue
    }
    const journal = read.envelope.data
    if (journal.phase === "COMMITTED" || journal.phase === "REQUIRES_REVIEW") {
      skipped.push(key)
      continue
    }

    const runRead = await store.readWorkflowRun(taskID)
    if (!runRead.ok) {
      failed.push(`${key}: workflow run is unreadable`)
      continue
    }
    const run = runRead.envelope.data
    const result = run.stageResults.find(
      (item) =>
        item.stageID === journal.identity.stageID && item.attempts === journal.identity.attempt,
    )
    if (!result) {
      if (journal.phase === "PREPARED") {
        skipped.push(`${key}: PREPARED with no run result`)
        continue
      }
      await store.writeCommitJournal(
        {
          ...journal,
          phase: "REQUIRES_REVIEW",
          lastError: "Run result is missing for a journal beyond PREPARED.",
          updatedAt: nowIso(),
        },
        { expectedRevision: read.envelope.revision, allowOlder: true, now: nowIso() },
      )
      failed.push(`${key}: missing run result`)
      continue
    }

    const definition = getWorkflowDefinition(run.workflow)
    const stage = definition?.stages.find((item) => item.id === journal.identity.stageID)
    if (!stage) {
      await store.writeCommitJournal(
        {
          ...journal,
          phase: "REQUIRES_REVIEW",
          lastError: "The workflow stage is no longer defined.",
          updatedAt: nowIso(),
        },
        { expectedRevision: read.envelope.revision, allowOlder: true, now: nowIso() },
      )
      failed.push(`${key}: unknown stage`)
      continue
    }

    const outcome: StageExecutionOutcome = {
      stage,
      result,
      handoffValid: true,
      validationErrors: [],
    }
    const commit = await commitStageOutcomeProduction(store, journal.identity, outcome)
    if (commit.ok) reconciled.push(key)
    else failed.push(`${key}: ${commit.errors.join(" ")}`)
  }

  return { reconciled, failed, skipped }
}

function auditStageCommitConsistency(input: StageCommitAuditInput): StageCommitAudit {
  const findings: StageCommitAuditFinding[] = []
  const stageIDs = input.stageResults.map((result) => result.stageID)
  const duplicates = [...new Set(stageIDs.filter((id, index) => stageIDs.indexOf(id) !== index))]
  for (const stageID of duplicates) {
    findings.push({
      code: "DUPLICATE_STAGE_RESULTS",
      severity: "error",
      message: `Stage ${stageID} has more than one persisted result.`,
      stageID,
    })
  }

  const completed = input.stageResults.filter(
    (result) => result.status === "completed" || result.status === "skipped",
  )
  const latest = [...input.checkpoints]
    .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt))
    .at(-1)

  if (latest && (latest.completedStageIDs?.length ?? 0) > 0) {
    for (const result of completed) {
      if (!latest.completedStageIDs!.includes(result.stageID)) {
        findings.push({
          code: "RUN_AHEAD_OF_CHECKPOINT",
          severity: "warning",
          message: `Run has ${result.stageID} completed but the latest checkpoint does not record it.`,
          stageID: result.stageID,
        })
      }
    }
    for (const stageID of latest.completedStageIDs!) {
      if (
        !input.stageResults.some(
          (result) =>
            result.stageID === stageID &&
            (result.status === "completed" || result.status === "skipped"),
        )
      ) {
        findings.push({
          code: "CHECKPOINT_AHEAD_OF_RUN",
          severity: "error",
          message: `Latest checkpoint records ${stageID} but the run has no completed result for it.`,
          stageID,
        })
      }
    }
  }

  if (input.runStatus === "completed" && input.taskStatus !== "COMPLETED") {
    findings.push({
      code: "TASK_RUN_STATUS_MISMATCH",
      severity: "error",
      message: `Workflow run is completed but task is ${input.taskStatus}.`,
    })
  }
  if (input.taskStatus === "COMPLETED" && input.runStatus !== "completed") {
    findings.push({
      code: "TASK_RUN_STATUS_MISMATCH",
      severity: "error",
      message: `Task is completed but workflow run is ${input.runStatus ?? "missing"}.`,
    })
  }
  if (input.taskStatus === "CANCELLED" && input.runStatus === "completed") {
    findings.push({
      code: "CANCELLED_TASK_WITH_COMPLETED_RUN",
      severity: "error",
      message: "A cancelled task has a completed workflow run.",
    })
  }
  if (
    input.taskStatus === "FAILED" &&
    input.runStatus === "completed" &&
    input.verificationEvidenceCount === 0
  ) {
    findings.push({
      code: "FAILED_TASK_WITH_UNVERIFIED_RUN",
      severity: "error",
      message: "Task is FAILED while its run is completed with no verification evidence.",
    })
  }

  if (latest?.retryCounts) {
    for (const result of input.stageResults) {
      const recorded = latest.retryCounts[result.stageID]
      if (typeof recorded === "number" && result.attempts < recorded) {
        findings.push({
          code: "ATTEMPT_REGRESSION",
          severity: "warning",
          message: `Stage ${result.stageID} has attempts ${result.attempts}, below checkpoint retry count ${recorded}.`,
          stageID: result.stageID,
        })
      }
    }
  }

  return {
    consistent: findings.length === 0,
    checkedStageResults: input.stageResults.length,
    checkedCheckpoints: input.checkpoints.length,
    findings,
  }
}

function eventLedgerKey(event: EventLedgerEvent): string {
  return stableHash(
    [event.sessionID, event.taskID, event.runID, event.stageID, String(event.attempt)].join("|"),
  )
}

function evaluateEventLedger(
  existing: EventLedgerRecord | undefined,
  event: EventLedgerEvent,
  now: string,
): EventLedgerDecision {
  const key = eventLedgerKey(event)
  if (existing) {
    if (
      existing.eventKey !== key ||
      existing.taskID !== event.taskID ||
      existing.runID !== event.runID ||
      existing.stageID !== event.stageID ||
      existing.attempt !== event.attempt ||
      existing.sessionID !== event.sessionID
    ) {
      return { accepted: false, reason: "Event identity does not match the existing ledger record." }
    }
    if (existing.status === "processed") {
      return { accepted: false, reason: "Event was already processed.", record: existing }
    }
    if (
      existing.status === "processing" &&
      Date.parse(now) - Date.parse(existing.updatedAt) < EVENT_LEDGER_STALE_MS
    ) {
      return { accepted: false, reason: "Event is already being processed.", record: existing }
    }
  }

  const record: EventLedgerRecord = {
    schemaVersion: EVENT_LEDGER_SCHEMA_VERSION,
    eventKey: key,
    eventID: event.eventID,
    taskID: event.taskID,
    runID: event.runID,
    stageID: event.stageID,
    attempt: event.attempt,
    sessionID: event.sessionID,
    instanceID: event.instanceID,
    status: "processing",
    outcome: "",
    reason:
      existing?.status === "processing"
        ? "Stale processing claim taken over."
        : existing?.status === "failed"
          ? "Retry after a failed event."
          : "New event.",
    attempts: (existing?.attempts ?? 0) + 1,
    startedAt: now,
    updatedAt: now,
  }
  return { accepted: true, reason: record.reason, record }
}

class EventLedger {
  private readonly store: AutoDevStore

  constructor(store: AutoDevStore) {
    this.store = store
  }

  async begin(event: EventLedgerEvent, now = nowIso()): Promise<EventLedgerDecision> {
    const key = eventLedgerKey(event)
    const read = await this.store.readEventLedger(key)
    if (!read.ok && read.reason !== "missing") {
      return { accepted: false, reason: read.message }
    }
    const decision = evaluateEventLedger(read.ok ? read.envelope.data : undefined, event, now)
    if (!decision.accepted || !decision.record) return decision

    const write = await this.store.writeEventLedger(decision.record, {
      expectedRevision: read.ok ? read.envelope.revision : undefined,
      backup: false,
      now,
    })
    if (!write.ok) {
      return { accepted: false, reason: write.errors.join(" ") || "Could not persist the event claim." }
    }

    const verify = await this.store.readEventLedger(key)
    if (
      !verify.ok ||
      verify.envelope.data.instanceID !== event.instanceID ||
      verify.envelope.data.attempts !== decision.record.attempts
    ) {
      return {
        accepted: false,
        reason: "Event claim could not be verified; another instance may have raced.",
      }
    }
    return { accepted: true, reason: decision.reason, record: verify.envelope.data }
  }

  async complete(
    event: EventLedgerEvent,
    outcome: string,
    now = nowIso(),
  ): Promise<EventLedgerDecision> {
    return this.update(
      event,
      (record) => ({ ...record, status: "processed", outcome, updatedAt: now }),
      now,
    )
  }

  async fail(event: EventLedgerEvent, reason: string, now = nowIso()): Promise<EventLedgerDecision> {
    return this.update(
      event,
      (record) => ({ ...record, status: "failed", outcome: reason, reason, updatedAt: now }),
      now,
    )
  }

  private async update(
    event: EventLedgerEvent,
    update: (record: EventLedgerRecord) => EventLedgerRecord,
    now: string,
  ): Promise<EventLedgerDecision> {
    const key = eventLedgerKey(event)
    const read = await this.store.readEventLedger(key)
    if (!read.ok) return { accepted: false, reason: read.message }
    const record = read.envelope.data
    if (
      record.taskID !== event.taskID ||
      record.runID !== event.runID ||
      record.stageID !== event.stageID ||
      record.attempt !== event.attempt ||
      record.sessionID !== event.sessionID
    ) {
      return { accepted: false, reason: "Event identity mismatch." }
    }
    const next = update(record)
    const write = await this.store.writeEventLedger(next, {
      expectedRevision: read.envelope.revision,
      backup: false,
      now,
    })
    if (!write.ok) return { accepted: false, reason: write.errors.join(" ") }
    return { accepted: true, reason: `Event marked ${next.status}.`, record: next }
  }
}

async function prepareTaskForWorkflow(store: AutoDevStore, taskID: string): Promise<AutoDevTask> {
  let read = await store.readTask(taskID)
  if (!read.ok) throw new Error(read.message)
  let task = read.envelope.data
  if (TASK_TERMINAL_STATUSES.has(task.status) && task.status !== "FAILED") return task

  if (task.status === "CREATED") {
    const moved = await transitionPersistentTask(store, taskID, "QUEUED", {
      reason: "workflow engine started",
      source: "autodev-workflow",
    })
    if (moved.task) task = moved.task
  }
  if (task.status === "QUEUED") {
    const moved = await transitionPersistentTask(store, taskID, "ANALYSING", {
      reason: "workflow engine began analysis",
      source: "autodev-workflow",
    })
    if (moved.task) task = moved.task
  }
  if (
    task.status === "INTERRUPTED" ||
    task.status === "BLOCKED" ||
    task.status === "PAUSED" ||
    task.status === "FAILED"
  ) {
    const queued = await transitionPersistentTask(store, taskID, "QUEUED", {
      reason: "workflow engine resumed the task",
      source: "autodev-workflow",
    })
    if (queued.task) task = queued.task
    const analysing = await transitionPersistentTask(store, taskID, "ANALYSING", {
      reason: "workflow engine re-entered analysis",
      source: "autodev-workflow",
    })
    if (analysing.task) task = analysing.task
  }

  read = await store.readTask(taskID)
  return read.ok ? read.envelope.data : task
}

function targetStatusForStage(stage: WorkflowStageDefinition): AutoDevTaskStatus {
  switch (stage.id) {
    case "planning":
    case "plan-review":
      return "PLANNING"
    case "implementation":
    case "integration":
      return "EXECUTING"
    case "quality":
    case "quality-review":
    case "testing":
    case "full-app-test":
    case "regression":
      return "TESTING"
    case "repair":
    case "repair-plan":
      return "REPAIRING"
    case "final-verification":
      return "VERIFYING"
    case "requirements":
    case "inspection":
    case "research":
    default:
      return "ANALYSING"
  }
}

async function ensureTaskStatus(
  store: AutoDevStore,
  task: AutoDevTask,
  target: AutoDevTaskStatus,
  options: {
    reason?: string
    repairAuthorized?: boolean
    verificationEvidence?: readonly EvidenceItem[]
  } = {},
): Promise<AutoDevTask> {
  const read = await store.readTask(task.taskID)
  if (!read.ok) return task
  let current = read.envelope.data
  if (current.status === target) return current
  if (TASK_TERMINAL_STATUSES.has(current.status) && current.status !== "FAILED") return current

  const path = findTransitionPath(current.status, target)
  if (!path) {
    logWarn("no legal task-status path for workflow stage", {
      taskID: task.taskID,
      from: current.status,
      to: target,
    })
    return current
  }

  for (const next of path) {
    const result = await transitionPersistentTask(store, task.taskID, next, {
      reason: options.reason ?? `workflow stage requires ${target}`,
      source: "autodev-workflow",
      ...(next === "REPAIRING" ? { repairAuthorized: options.repairAuthorized ?? true } : {}),
      ...(next === "COMPLETED"
        ? {
            verificationEvidence: options.verificationEvidence ?? current.verificationEvidence,
            verificationPassed: true,
          }
        : {}),
    })
    if (result.task) current = result.task
    else {
      logWarn("task-status transition failed during workflow", {
        taskID: task.taskID,
        next,
        errors: result.errors,
      })
      break
    }
  }

  return current
}

function findTransitionPath(
  from: AutoDevTaskStatus,
  to: AutoDevTaskStatus,
): AutoDevTaskStatus[] | undefined {
  if (from === to) return []
  const queue: { status: AutoDevTaskStatus; path: AutoDevTaskStatus[] }[] = [
    { status: from, path: [] },
  ]
  const visited = new Set<AutoDevTaskStatus>([from])

  while (queue.length > 0) {
    const current = queue.shift()
    if (!current) break
    for (const next of TASK_TRANSITIONS[current.status]) {
      if (visited.has(next)) continue
      const path = [...current.path, next]
      if (next === to) return path
      visited.add(next)
      queue.push({ status: next, path })
    }
  }
  return undefined
}

function artifactContractForStage(stage: WorkflowStageDefinition): string {
  switch (stage.id) {
    case "requirements":
      return 'artifacts must be {"outcome":string,"explicitRequirements":string[],"impliedRequirements":string[],"constraints":string[],"projectKind":"new|existing|unknown","unclearRequirements":string[],"researchNeeded":boolean}.'
    case "inspection":
      return 'artifacts must describe {"languages":string[],"frameworks":string[],"entryPoints":string[],"buildCommands":string[],"testCommands":string[],"gitState":string,"constraints":string[]}.'
    case "research":
      return 'artifacts must be {"options":string[],"recommended":string,"compatibilityNotes":string[],"pitfalls":string[],"sources":string[]}.'
    case "planning":
      return 'artifacts must be {"tasks":[{"id":string,"objective":string,"description":string,"agent":string,"files":string[],"dependencies":string[],"acceptanceCriteria":string[]}],"architectureDecisions":string[],"riskLevel":"low|medium|high"}. Tasks must be ordered by dependency and must not assign the same file to independent tasks.'
    case "plan-review":
    case "quality":
    case "quality-review":
      return 'artifacts must be {"approved":boolean,"findings":string[],"requiredCorrections":string[]}.'
    case "implementation":
      return 'artifacts must be {"tasksCompleted":string[],"tasksFailed":string[],"filesChanged":string[],"checksRun":string[]}.'
    case "integration":
      return 'artifacts must be {"checksRun":string[],"integrationIssues":string[]}.'
    case "testing":
      return 'artifacts must be {"testsExecuted":boolean,"testsPassed":boolean,"commands":string[],"failures":string[],"unavailable":string[]}.'
    case "repair":
      return 'artifacts must be {"repairsAttempted":string[],"testsPassed":boolean}.'
    case "final-verification":
      return 'artifacts must be {"verification":"VERIFIED|REJECTED|BLOCKED","acceptanceCriteriaMet":string[],"unresolvedIssues":string[]}.'
    default:
      return "artifacts must be a JSON object with the structured findings for this stage."
  }
}

function createStageHandoff(
  task: AutoDevTask,
  stage: WorkflowStageDefinition,
  run: WorkflowRunRecord,
  attempt: number,
  previousErrors: readonly string[],
): SpecialistHandoff {
  const now = nowIso()
  const destination = stage.agent ? AGENT_IDS[stage.agent] : AGENT_IDS.orchestrator
  return {
    schemaVersion: HANDOFF_SCHEMA_VERSION,
    taskID: `${task.taskID}-${stage.id}`,
    sourceAgent: AGENT_IDS.orchestrator,
    destinationAgent: destination,
    taskDescription: [
      `Workflow stage "${stage.name}" for AutoDev task ${task.taskID}.`,
      `Original request: ${task.originalRequest}`,
      `Workflow: ${run.workflow}. Attempt: ${attempt}.`,
    ].join("\n"),
    projectContext: {
      projectDirectory: task.project.canonicalPath,
      relevantFiles: task.changedFiles,
      notes:
        stage.agent === "project-analyst"
          ? "Work only inside this project. If a subproject is named, focus there. Do not read unrelated large files. Return a structured partial result if your step budget is running low."
          : "Work only inside this project. Do not touch unrelated files.",
    },
    requiredOutput: [
      stage.expectedOutput,
      "Completion criteria:",
      ...stage.completionCriteria.map((criterion) => `- ${criterion}`),
      'Return strict JSON: {"status":"completed|failed|blocked","summary":"...","evidence":[{"kind":"command|test|file|diff|log|note","summary":"...","reference":"..."}],"filesAffected":["..."],"errors":["..."],"artifacts":{...}}.',
      artifactContractForStage(stage),
      "A completed status requires at least one concrete evidence item.",
    ].join("\n"),
    dependencies: task.dependencies,
    priority: attempt > 1 ? "high" : "normal",
    status: "pending",
    filesAffected: [],
    evidence: [],
    errors: previousErrors.map((message) => ({
      code: "previous-attempt",
      message,
      retryable: true,
    })),
    createdAt: now,
    updatedAt: now,
  }
}



async function executeStage(
  ctx: PluginSetupContext,
  store: AutoDevStore,
  task: AutoDevTask,
  stage: WorkflowStageDefinition,
  run: WorkflowRunRecord,
  options: StageExecutionOptions,
): Promise<StageExecutionOutcome> {
  switch (stage.handler) {
    case "implementation":
      return executeImplementationStage(ctx, store, task, stage, run, options)
    case "builder-repair":
      return executeBuilderRepairStage(ctx, store, task, stage, run, options)
    default:
      return executeStageWithRetries(ctx, store, task, stage, run, options)
  }
}

function failedStageOutcome(
  stage: WorkflowStageDefinition,
  summary: string,
  errors: readonly string[],
  artifacts: Readonly<Record<string, unknown>> = {},
): StageExecutionOutcome {
  return {
    stage,
    handoffValid: false,
    validationErrors: errors,
    result: {
      stageID: stage.id,
      agent: stage.agent,
      status: "failed",
      summary,
      evidence: [],
      filesAffected: [],
      artifacts,
      attempts: 1,
      errors,
    },
  }
}

interface VcsSnapshot {
  available: boolean
  files: ReadonlyMap<string, string>
  reason?: string
}

function normalizeProjectRelativePath(
  value: string,
  projectDirectory: string,
): string | undefined {
  const normalized = value.replace(/\\/g, "/").replace(/^\.\//, "")
  if (normalized.length === 0 || normalized.includes("..")) return undefined
  const project = projectDirectory.replace(/\\/g, "/").replace(/\/$/, "").toLowerCase()

  if (/^[A-Za-z]:\//.test(normalized) || normalized.startsWith("/")) {
    const lower = normalized.toLowerCase()
    if (!lower.startsWith(`${project}/`)) return undefined
    return normalized.slice(project.length + 1)
  }
  return normalized
}

function isPathWithinOwnership(file: string, owned: readonly string[]): boolean {
  const normalizedFile = file.replace(/\\/g, "/").replace(/^\.\//, "")
  return owned.some((raw) => {
    const ownedPath = raw.replace(/\\/g, "/").replace(/^\.\//, "").replace(/\/$/, "")
    if (ownedPath === "*") return true
    return (
      normalizedFile === ownedPath || normalizedFile.startsWith(`${ownedPath}/`)
    )
  })
}

function validateReportedOwnership(files: readonly string[], owned: readonly string[]): string[] {
  const errors: string[] = []
  for (const file of files) {
    if (/^([A-Za-z]:[\\/]|\/)/.test(file) || file.includes("..")) {
      errors.push(`Unsafe file path reported: ${file}`)
    } else if (owned.length > 0 && !isPathWithinOwnership(file, owned)) {
      errors.push(`File ${file} is outside the task ownership scope (${owned.join(", ")}).`)
    }
  }
  return errors
}

async function captureVcsSnapshot(
  ctx: PluginSetupContext,
  projectDirectory: string,
): Promise<VcsSnapshot> {
  if (!hasCapability(ctx as unknown as Record<string, unknown>, ["vcs", "status"], "method")) {
    return { available: false, files: new Map(), reason: "VCS status is not available." }
  }
  try {
    const status = await ctx.vcs.status()
    const files = new Map<string, string>()
    for (const entry of status.data) {
      const relative = normalizeProjectRelativePath(entry.file, projectDirectory)
      if (!relative) continue
      files.set(relative, `${entry.status}:${entry.additions}:${entry.deletions}`)
    }
    return { available: true, files }
  } catch (error) {
    return { available: false, files: new Map(), reason: describeError(error) }
  }
}

function diffVcsSnapshots(before: VcsSnapshot, after: VcsSnapshot): string[] {
  if (!before.available || !after.available) return []
  return [...after.files.entries()]
    .filter(([file, signature]) => before.files.get(file) !== signature)
    .map(([file]) => file)
    .sort()
}

function buildOwnershipAudit(
  before: VcsSnapshot,
  after: VcsSnapshot,
  reported: readonly string[],
  ownership: readonly { taskID: string; files: readonly string[] }[],
): OwnershipAudit {
  const baselineFiles = [...before.files.keys()].sort()
  const actualChangedFiles = diffVcsSnapshots(before, after)
  const reportedFiles = [...new Set(reported.map((file) => file.replace(/\\/g, "/")))].sort()
  const allOwned = ownership.flatMap((entry) => entry.files)

  if (!before.available || !after.available) {
    return {
      available: false,
      ...(after.reason ? { reason: after.reason } : before.reason ? { reason: before.reason } : {}),
      baselineFiles,
      actualChangedFiles,
      reportedFiles,
      unreportedFiles: [],
      phantomFiles: [],
      outOfScopeFiles: [],
      passed: true,
    }
  }

  const unreportedFiles = actualChangedFiles.filter(
    (file) => !isPathWithinOwnership(file, reportedFiles),
  )
  const phantomFiles = reportedFiles.filter(
    (file) => !actualChangedFiles.some((actual) => actual === file || actual.startsWith(`${file}/`)),
  )
  const outOfScopeFiles = actualChangedFiles.filter(
    (file) => !isPathWithinOwnership(file, allOwned),
  )

  return {
    available: true,
    baselineFiles,
    actualChangedFiles,
    reportedFiles,
    unreportedFiles,
    phantomFiles,
    outOfScopeFiles,
    passed: unreportedFiles.length === 0 && outOfScopeFiles.length === 0,
  }
}

async function executeImplementationStage(
  ctx: PluginSetupContext,
  store: AutoDevStore,
  task: AutoDevTask,
  stage: WorkflowStageDefinition,
  run: WorkflowRunRecord,
  options: StageExecutionOptions,
): Promise<StageExecutionOutcome> {
  const planResult = findStageResult(run, "planning")
  if (!planResult) {
    return failedStageOutcome(stage, "No planning result exists.", [
      "The implementation stage needs a completed planning stage.",
    ])
  }
  const parsedPlan = parseBuilderPlanArtifact(planResult.artifacts)
  if (!parsedPlan.ok || !parsedPlan.plan) {
    return failedStageOutcome(stage, "The planning artifact is invalid.", parsedPlan.errors)
  }
  if (parsedPlan.plan.tasks.length > MAX_IMPLEMENTATION_TASKS_PER_RUN) {
    return failedStageOutcome(stage, "The plan has too many implementation tasks for one run.", [
      `Plan has ${parsedPlan.plan.tasks.length} tasks; the Phase 5 limit is ${MAX_IMPLEMENTATION_TASKS_PER_RUN}. Split the request into milestones.`,
    ])
  }

  const nodes: TaskNode[] = parsedPlan.plan.tasks.map((planTask) => ({
    id: planTask.id,
    agentID: AGENT_IDS[planTask.agent],
    description: planTask.objective,
    dependencies: planTask.dependencies,
    ownedFiles: planTask.files,
    priority: "normal",
    status: "pending",
  }))
  const schedule = planParallelExecution(nodes, { maxConcurrency: DEFAULT_MAX_PARALLELISM })
  if (!schedule.ok) {
    return failedStageOutcome(stage, "The implementation schedule is invalid.", schedule.errors)
  }

  const results: BuilderTaskResult[] = []
  const ownershipAudits: OwnershipAudit[] = []
  for (const wave of schedule.waves) {
    const waveTasks = wave.taskIDs
      .map((id) => parsedPlan.plan?.tasks.find((planTask) => planTask.id === id))
      .filter((planTask): planTask is BuilderPlanTask => planTask !== undefined)
    const baseline = await captureVcsSnapshot(ctx, task.project.canonicalPath)
    const waveResults = await Promise.all(
      waveTasks.map((planTask) =>
        executeBuilderTask(ctx, store, task, stage, run, planTask, options, "implementation"),
      ),
    )
    const after = await captureVcsSnapshot(ctx, task.project.canonicalPath)
    const audit = buildOwnershipAudit(
      baseline,
      after,
      waveResults.flatMap((result) => result.filesAffected),
      waveTasks.map((planTask) => ({ taskID: planTask.id, files: planTask.files })),
    )
    ownershipAudits.push(audit)
    results.push(...waveResults)

    if (audit.available && !audit.passed) {
      const messages = [
        ...audit.outOfScopeFiles.map((file) => `Out-of-scope change: ${file}`),
        ...audit.unreportedFiles.map((file) => `Unreported change: ${file}`),
      ]
      return {
        stage,
        handoffValid: true,
        validationErrors: [],
        result: {
          stageID: stage.id,
          agent: stage.agent,
          status: "failed",
          summary: "The file-ownership audit rejected this implementation wave.",
          evidence: waveResults.flatMap((result) => result.evidence),
          filesAffected: audit.actualChangedFiles,
          artifacts: {
            tasksCompleted: results.filter((result) => result.status === "completed").map((result) => result.taskID),
            tasksFailed: waveTasks.map((planTask) => planTask.id),
            filesChanged: audit.actualChangedFiles,
            checksRun: uniqueStrings(waveResults.flatMap((result) => result.checksRun)),
            ownershipAudits,
          },
          attempts: 1,
          errors: messages,
        },
      }
    }

    if (waveResults.some((result) => result.status !== "completed")) break
  }

  const tasksCompleted = results
    .filter((result) => result.status === "completed")
    .map((result) => result.taskID)
  const tasksFailed = results
    .filter((result) => result.status !== "completed")
    .map((result) => result.taskID)
  const filesChanged = uniqueStrings(results.flatMap((result) => result.filesAffected))
  const checksRun = uniqueStrings(results.flatMap((result) => result.checksRun))
  const evidence = results.flatMap((result) => result.evidence)
  const errors = results.flatMap((result) => result.errors)
  const allDone = tasksCompleted.length === parsedPlan.plan.tasks.length && tasksFailed.length === 0

  return {
    stage,
    handoffValid: true,
    validationErrors: [],
    result: {
      stageID: stage.id,
      agent: stage.agent,
      status: allDone ? "completed" : "failed",
      summary: `Implemented ${tasksCompleted.length}/${parsedPlan.plan.tasks.length} planned tasks across ${schedule.waves.length} wave(s).`,
      evidence,
      filesAffected: filesChanged,
      artifacts: {
        tasksCompleted,
        tasksFailed,
        filesChanged,
        checksRun,
        ownershipAudits,
      },
      attempts: 1,
      errors,
    },
  }
}

async function executeBuilderTask(
  ctx: PluginSetupContext,
  store: AutoDevStore,
  task: AutoDevTask,
  stage: WorkflowStageDefinition,
  run: WorkflowRunRecord,
  planTask: BuilderPlanTask,
  options: StageExecutionOptions,
  purpose: string,
): Promise<BuilderTaskResult> {
  const maxAttempts = 1 + Math.min(stage.maxRetries, MAX_STAGE_RETRIES)
  let previousErrors: string[] = []

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const stateBefore = await store.readTask(task.taskID)
    if (!stateBefore.ok || isTerminalTaskStatus(stateBefore.envelope.data.status)) {
      return {
        taskID: planTask.id,
        status: "blocked",
        summary: "Task is terminal; the repair task was not started.",
        evidence: [],
        filesAffected: [],
        checksRun: [],
        errors: [
          stateBefore.ok ? `Task is ${stateBefore.envelope.data.status}.` : stateBefore.message,
        ],
        attempts: attempt,
      }
    }
    const handoff = createBuilderTaskHandoff(
      task,
      stage,
      run,
      planTask,
      attempt,
      previousErrors,
      purpose,
    )
    const validation = validateHandoff(handoff)
    if (!validation.valid) {
      return {
        taskID: planTask.id,
        status: "failed",
        summary: `The handoff for ${planTask.id} was invalid.`,
        evidence: [],
        filesAffected: [],
        checksRun: [],
        errors: validation.errors,
        attempts: attempt,
      }
    }

    const delegation = await delegateTask(ctx, handoff, {
      projectDirectory: task.project.canonicalPath,
      promptImmediately: true,
      correlation: {
        taskID: task.taskID,
        runID: run.runID,
        stageID: stage.id,
        attempt,
        instanceID: buildRuntimeInstanceInfo(ctx).instanceID,
        projectKey: store.project.projectKey,
      },
    })
    if (!delegation.ok || !delegation.sessionID) {
      previousErrors = [...delegation.errors, ...delegation.notes]
      continue
    }

    const completion = await waitForSessionCompletion(ctx, delegation.sessionID, options.timeoutMs)
    if (completion.status !== "completed") {
      previousErrors = [
        ...completion.errors,
        `Specialist session ${delegation.sessionID} ended as ${completion.status}.`,
      ]
      await interruptSessionSafely(ctx, delegation.sessionID)
      continue
    }

    const parsed = parseSpecialistResult(completion.lastAssistantText ?? "")
    if (!parsed) {
      previousErrors = [`${planTask.agent} did not return a valid structured result with evidence.`]
      continue
    }

    const resultErrors = validateBuilderTaskResult(parsed, planTask)
    if (resultErrors.length > 0) {
      previousErrors = resultErrors
      continue
    }

    const stateAfter = await store.readTask(task.taskID)
    if (stateAfter.ok && isTerminalTaskStatus(stateAfter.envelope.data.status)) {
      return {
        taskID: planTask.id,
        status: "blocked",
        sessionID: delegation.sessionID,
        summary: "Task became terminal before the repair result was accepted.",
        evidence: parsed.evidence,
        filesAffected: [],
        checksRun: [],
        errors: [`Task is ${stateAfter.envelope.data.status}.`],
        attempts: attempt,
      }
    }

    return {
      taskID: planTask.id,
      status: parsed.status,
      sessionID: delegation.sessionID,
      summary: parsed.summary,
      evidence: parsed.evidence,
      filesAffected: parsed.filesAffected,
      checksRun: isStringArray(parsed.artifacts["checksRun"])
        ? parsed.artifacts["checksRun"]
        : [],
      errors: parsed.errors,
      attempts: attempt,
    }
  }

  return {
    taskID: planTask.id,
    status: "failed",
    summary: `Task ${planTask.id} failed after ${maxAttempts} attempt(s).`,
    evidence: [],
    filesAffected: [],
    checksRun: [],
    errors: previousErrors.length > 0 ? previousErrors : ["Unknown task failure."],
    attempts: maxAttempts,
  }
}

function createBuilderTaskHandoff(
  task: AutoDevTask,
  stage: WorkflowStageDefinition,
  run: WorkflowRunRecord,
  planTask: BuilderPlanTask,
  attempt: number,
  previousErrors: readonly string[],
  purpose: string,
): SpecialistHandoff {
  const now = nowIso()
  const safeTaskID = planTask.id.replace(/[^A-Za-z0-9._-]/g, "-")
  return {
    schemaVersion: HANDOFF_SCHEMA_VERSION,
    taskID: `${task.taskID}-${safeTaskID}`,
    sourceAgent: AGENT_IDS.orchestrator,
    destinationAgent: AGENT_IDS[planTask.agent],
    taskDescription: [
      `AutoDev ${purpose} task ${planTask.id} for task ${task.taskID}.`,
      `Objective: ${planTask.objective}`,
      `Details: ${planTask.description}`,
      `Original user request: ${task.originalRequest}`,
      `Workflow: ${run.workflow}. Attempt: ${attempt}.`,
      planTask.files.length > 0
        ? `You own these files: ${planTask.files.join(", ")}. Do not edit files owned by another task.`
        : "No file ownership was assigned; keep the change minimal and report every file you touch.",
    ].join("\n"),
    projectContext: {
      projectDirectory: task.project.canonicalPath,
      relevantFiles: planTask.files,
      notes: "Work only inside this project. Preserve unrelated code and conventions.",
    },
    requiredOutput: [
      `Acceptance criteria:`,
      ...planTask.acceptanceCriteria.map((criterion) => `- ${criterion}`),
      'Return strict JSON: {"status":"completed|failed|blocked","summary":"...","evidence":[{"kind":"command|test|file|diff|log|note","summary":"...","reference":"..."}],"filesAffected":["..."],"errors":["..."],"artifacts":{"taskID":"...","filesChanged":["..."],"checksRun":["..."]}}.',
      "A completed status requires at least one concrete evidence item.",
      "Report every file you created or modified in filesAffected.",
    ].join("\n"),
    dependencies: planTask.dependencies,
    priority: attempt > 1 ? "high" : "normal",
    status: "pending",
    filesAffected: planTask.files,
    evidence: [],
    errors: previousErrors.map((message) => ({
      code: "previous-attempt",
      message,
      retryable: true,
    })),
    createdAt: now,
    updatedAt: now,
  }
}

function validateBuilderTaskResult(result: SpecialistStageResult, planTask: BuilderPlanTask): string[] {
  const errors: string[] = []
  if (result.summary.trim().length < 10) errors.push("The task summary is too short to be useful.")
  if (result.status === "completed" && result.evidence.length === 0) {
    errors.push("A completed task needs at least one evidence item.")
  }
  if (result.status === "completed" && planTask.files.length > 0 && result.filesAffected.length === 0) {
    errors.push("A completed implementation task that owns files must report filesAffected.")
  }
  errors.push(...validateReportedOwnership(result.filesAffected, planTask.files))
  if (result.artifacts["checksRun"] !== undefined && !isStringArray(result.artifacts["checksRun"])) {
    errors.push("artifacts.checksRun must be a string array when present.")
  }
  return errors
}

function findStageResult(run: WorkflowRunRecord, stageID: string): WorkflowStageResult | undefined {
  return [...run.stageResults].reverse().find((result) => result.stageID === stageID)
}

async function executeBuilderRepairStage(
  ctx: PluginSetupContext,
  store: AutoDevStore,
  task: AutoDevTask,
  stage: WorkflowStageDefinition,
  run: WorkflowRunRecord,
  options: StageExecutionOptions,
): Promise<StageExecutionOutcome> {
  const testingResult = findStageResult(run, "testing")
  if (!testingResult) {
    return failedStageOutcome(stage, "No testing result exists.", [
      "The repair stage needs the testing stage to run first.",
    ])
  }

  const repairsAttempted: string[] = []
  const evidence: EvidenceItem[] = [...testingResult.evidence]
  const errors: string[] = []
  if (testingResult.artifacts["testsPassed"] === true) {
    return {
      stage,
      handoffValid: true,
      validationErrors: [],
      result: {
        stageID: stage.id,
        agent: stage.agent,
        status: "completed",
        summary: "Tests already passed; no Builder repair was needed.",
        evidence,
        filesAffected: [],
        artifacts: { repairsAttempted, testsPassed: true },
        attempts: 1,
        errors: [],
      },
    }
  }

  let lastFailures = isStringArray(testingResult.artifacts["failures"])
    ? [...testingResult.artifacts["failures"]]
    : []
  let lastSignature = lastFailures.join("|")
  const builder = getWorkflowDefinition("builder")
  const testingStage = builder?.stages.find((candidate) => candidate.id === "testing")
  if (!testingStage) {
    return failedStageOutcome(stage, "The testing stage definition is missing.", [
      "Cannot re-test after repair.",
    ])
  }

  for (let attempt = 1; attempt <= MAX_BUILDER_REPAIR_ATTEMPTS; attempt += 1) {
    const beforeRepair = await store.readTask(task.taskID)
    if (!beforeRepair.ok || isTerminalTaskStatus(beforeRepair.envelope.data.status)) {
      return {
        stage,
        handoffValid: true,
        validationErrors: [],
        result: {
          stageID: stage.id,
          agent: stage.agent,
          status: "blocked",
          summary: "Task became terminal before the repair operation started.",
          evidence,
          filesAffected: [],
          artifacts: { repairsAttempted, testsPassed: false },
          attempts: attempt,
          errors: [
            beforeRepair.ok ? `Task is ${beforeRepair.envelope.data.status}.` : beforeRepair.message,
          ],
        },
      }
    }
    const repairTask: BuilderPlanTask = {
      id: `repair-${attempt}`,
      objective: "Repair failures found by Builder testing",
      description: [
        "Fix the implementation defect that caused the failing tests.",
        lastFailures.length > 0 ? `Failures:\n${lastFailures.join("\n")}` : "No failure details were provided.",
        "Prefer the smallest correct change and preserve unrelated behaviour.",
      ].join("\n"),
      agent: "executor",
      files: [],
      dependencies: [],
      acceptanceCriteria: ["The failing tests pass", "No unrelated behaviour is changed"],
    }
    const repair = await executeBuilderTask(
      ctx,
      store,
      task,
      stage,
      run,
      repairTask,
      options,
      "builder-repair",
    )
    repairsAttempted.push(`${repairTask.id}:${repair.status}`)
    evidence.push(...repair.evidence)
    errors.push(...repair.errors)
    if (repair.status !== "completed") {
      return {
        stage,
        handoffValid: true,
        validationErrors: [],
        result: {
          stageID: stage.id,
          agent: stage.agent,
          status: repair.status === "blocked" ? "blocked" : "failed",
          summary: `Builder repair attempt ${attempt} did not complete.`,
          evidence,
          filesAffected: repair.filesAffected,
          artifacts: { repairsAttempted, testsPassed: false },
          attempts: attempt,
          errors,
        },
      }
    }

    const afterRepair = await store.readTask(task.taskID)
    if (!afterRepair.ok || isTerminalTaskStatus(afterRepair.envelope.data.status)) {
      return {
        stage,
        handoffValid: true,
        validationErrors: [],
        result: {
          stageID: stage.id,
          agent: stage.agent,
          status: "blocked",
          summary: "Task became terminal during repair; re-testing was not started.",
          evidence,
          filesAffected: repair.filesAffected,
          artifacts: { repairsAttempted, testsPassed: false },
          attempts: attempt,
          errors: [
            ...errors,
            afterRepair.ok ? `Task is ${afterRepair.envelope.data.status}.` : afterRepair.message,
          ],
        },
      }
    }

    await ensureTaskStatus(store, task, "TESTING", {
      reason: "re-run tests after Builder repair",
    })
    const retest = await executeStageWithRetries(ctx, store, task, testingStage, run, options)
    evidence.push(...retest.result.evidence)
    const afterRetest = await store.readTask(task.taskID)
    if (!afterRetest.ok || isTerminalTaskStatus(afterRetest.envelope.data.status)) {
      return {
        stage,
        handoffValid: true,
        validationErrors: [],
        result: {
          stageID: stage.id,
          agent: stage.agent,
          status: "blocked",
          summary: "Task became terminal during re-testing; the result was not accepted.",
          evidence,
          filesAffected: retest.result.filesAffected,
          artifacts: { repairsAttempted, testsPassed: false },
          attempts: attempt,
          errors: [
            ...errors,
            afterRetest.ok ? `Task is ${afterRetest.envelope.data.status}.` : afterRetest.message,
          ],
        },
      }
    }
    if (retest.result.status !== "completed") {
      errors.push(...retest.result.errors)
      return {
        stage,
        handoffValid: true,
        validationErrors: [],
        result: {
          stageID: stage.id,
          agent: stage.agent,
          status: retest.result.status === "blocked" ? "blocked" : "failed",
          summary: "Re-testing after repair did not complete.",
          evidence,
          filesAffected: retest.result.filesAffected,
          artifacts: { repairsAttempted, testsPassed: false },
          attempts: attempt,
          errors,
        },
      }
    }

    if (retest.result.artifacts["testsPassed"] === true) {
      return {
        stage,
        handoffValid: true,
        validationErrors: [],
        result: {
          stageID: stage.id,
          agent: stage.agent,
          status: "completed",
          summary: `Builder repair succeeded after ${attempt} attempt(s); tests pass.`,
          evidence,
          filesAffected: retest.result.filesAffected,
          artifacts: { repairsAttempted, testsPassed: true },
          attempts: attempt,
          errors: [],
        },
      }
    }

    lastFailures = isStringArray(retest.result.artifacts["failures"])
      ? [...retest.result.artifacts["failures"]]
      : lastFailures
    const signature = lastFailures.join("|")
    if (signature.length > 0 && signature === lastSignature) {
      errors.push("Repeated identical failure after repair; stopping to avoid an infinite loop.")
      break
    }
    lastSignature = signature
    await ensureTaskStatus(store, task, "REPAIRING", {
      reason: "another Builder repair attempt",
      repairAuthorized: true,
    })
  }

  return {
    stage,
    handoffValid: true,
    validationErrors: [],
    result: {
      stageID: stage.id,
      agent: stage.agent,
      status: "blocked",
      summary: `Builder repair did not resolve the failures after ${repairsAttempted.length} attempt(s).`,
      evidence,
      filesAffected: [],
      artifacts: { repairsAttempted, testsPassed: false },
      attempts: repairsAttempted.length,
      errors: errors.length > 0 ? errors : ["Tests still fail after Builder repair."],
    },
  }
}

function uniqueStrings(values: readonly string[]): string[] {
  return [...new Set(values)]
}

async function executeStageWithRetries(
  ctx: PluginSetupContext,
  store: AutoDevStore,
  task: AutoDevTask,
  stage: WorkflowStageDefinition,
  run: WorkflowRunRecord,
  options: StageExecutionOptions,
): Promise<StageExecutionOutcome> {
  const maxAttempts = 1 + Math.min(stage.maxRetries, MAX_STAGE_RETRIES)
  let previousErrors: string[] = []
  let lastSessionID: string | undefined
  const failureRecords: FailureRecord[] = []

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const stateBefore = await store.readTask(task.taskID)
    if (!stateBefore.ok || isTerminalTaskStatus(stateBefore.envelope.data.status)) {
      return {
        stage,
        handoffValid: false,
        validationErrors: [],
        result: {
          stageID: stage.id,
          agent: stage.agent,
          status: "blocked",
          summary: "Task is terminal; the stage was not started.",
          evidence: [],
          filesAffected: [],
          artifacts: {},
          attempts: attempt,
          errors: [
            stateBefore.ok
              ? `Task is ${stateBefore.envelope.data.status}.`
              : stateBefore.message,
          ],
        },
      }
    }
    const handoff = createStageHandoff(task, stage, run, attempt, previousErrors)
    const validation = validateHandoff(handoff)
    if (!validation.valid) {
      return {
        stage,
        handoffValid: false,
        validationErrors: validation.errors,
        result: {
          stageID: stage.id,
          agent: stage.agent,
          status: "failed",
          summary: "The generated handoff was invalid.",
          evidence: [],
          filesAffected: [],
          artifacts: {},
          attempts: attempt,
          errors: validation.errors,
        },
      }
    }

    const delegation = await delegateTask(ctx, handoff, {
      projectDirectory: task.project.canonicalPath,
      promptImmediately: true,
      correlation: {
        taskID: task.taskID,
        runID: run.runID,
        stageID: stage.id,
        attempt,
        instanceID: buildRuntimeInstanceInfo(ctx).instanceID,
        projectKey: store.project.projectKey,
      },
    })
    if (!delegation.ok || !delegation.sessionID) {
      previousErrors = [...delegation.errors, ...delegation.notes]
      continue
    }
    lastSessionID = delegation.sessionID

    const completion = await waitForSessionCompletion(ctx, delegation.sessionID, options.timeoutMs)
    if (completion.status !== "completed") {
      const providerCategory = completion.providerError
        ? classifyProviderError(completion.providerError)
        : undefined
      const category = classifySpecialistFailure({
        completionStatus: completion.status,
        ...(providerCategory ? { providerCategory } : {}),
        validationErrors: [],
      })
      const record = createFailureRecord({
        category,
        taskID: task.taskID,
        stageID: stage.id,
        ...(stage.agent ? { specialist: stage.agent } : {}),
        sessionID: delegation.sessionID,
        attempt,
        message: [
          ...completion.errors,
          completion.providerError?.message ?? "",
          `Specialist session ${delegation.sessionID} ended as ${completion.status}.`,
        ]
          .filter((part) => part.length > 0)
          .join(" "),
        recoveryStrategy: providerCategory ? "provider-backoff" : "retry-stage",
        diagnostics: {
          completionStatus: completion.status,
          providerType: completion.providerError?.type ?? null,
          providerStatus: completion.providerError?.status ?? null,
          retryAfterMs: completion.providerError?.retryAfterMs ?? null,
        },
      })
      failureRecords.push(record)
      await interruptSessionSafely(ctx, delegation.sessionID)

      if (providerCategory) {
        const decision = decideProviderRetry(
          providerCategory,
          attempt,
          maxAttempts,
          completion.providerError?.retryAfterMs,
        )
        record.recovery = {
          strategy: decision.waitForProvider ? "wait-for-provider" : "provider-backoff",
          attempted: decision.retry,
          succeeded: false,
          notes: decision.reason,
        }
        if (decision.waitForProvider) {
          return {
            stage,
            handoffValid: true,
            validationErrors: [],
            result: {
              stageID: stage.id,
              agent: stage.agent,
              status: "blocked",
              sessionID: delegation.sessionID,
              summary: `Provider is rate-limited; checkpointed instead of retrying for ${Math.round(decision.delayMs / 1000)}s.`,
              evidence: [],
              filesAffected: [],
              artifacts: {
                failures: failureRecords,
                failure: record,
                waitingForProvider: true,
                retryAfterMs: decision.delayMs,
                providerCategory,
              },
              attempts: attempt,
              errors: [record.message],
            },
          }
        }
        if (decision.retry) {
          await sleep(decision.delayMs)
          previousErrors = [
            ...previousErrors,
            `${providerCategory}: retrying after ${decision.delayMs}ms.`,
          ]
          continue
        }
      }

      previousErrors = [...previousErrors, ...completion.errors, record.message]
      if (failureRecords.filter((item) => item.signature === record.signature).length >= 2) {
        previousErrors.push("Repeated identical failure signature; escalating instead of retrying again.")
        break
      }
      continue
    }

    const parsed = await readStructuredSpecialistResult(ctx, delegation.sessionID)
    if (!parsed.parsed) {
      const category = classifySpecialistFailure({
        completionStatus: "completed",
        ...(parsed.text ? { text: parsed.text } : {}),
        validationErrors: [],
      })
      const record = createFailureRecord({
        category,
        taskID: task.taskID,
        stageID: stage.id,
        ...(stage.agent ? { specialist: stage.agent } : {}),
        sessionID: delegation.sessionID,
        attempt,
        message: `Specialist ${stage.agent ?? "unknown"} did not return a valid structured result with evidence.`,
        recoveryStrategy: category === "SPECIALIST_STEP_LIMIT" ? "retry-reduced-scope" : "retry-stage",
        diagnostics: {
          textPreview: parsed.text?.slice(0, 300) ?? "",
        },
      })
      failureRecords.push(record)
      previousErrors = [
        record.message,
        ...(parsed.text ? [`Last assistant text: ${parsed.text.slice(0, 400)}`] : []),
        ...(category === "SPECIALIST_STEP_LIMIT"
          ? ["Return a partial structured result now; do not inspect more files."]
          : []),
      ]
      if (failureRecords.filter((item) => item.signature === record.signature).length >= 2) {
        previousErrors.push("Repeated identical failure signature; escalating instead of retrying again.")
        break
      }
      continue
    }

    const resultErrors = validateSpecialistStageResult(parsed.parsed, stage)
    if (resultErrors.length > 0) {
      const category = classifySpecialistFailure({
        completionStatus: "completed",
        parsed: parsed.parsed,
        validationErrors: resultErrors,
      })
      const record = createFailureRecord({
        category,
        taskID: task.taskID,
        stageID: stage.id,
        ...(stage.agent ? { specialist: stage.agent } : {}),
        sessionID: delegation.sessionID,
        attempt,
        message: resultErrors.join(" "),
        recoveryStrategy: "retry-stage",
        diagnostics: { validationErrors: resultErrors.join(" | ") },
      })
      failureRecords.push(record)
      previousErrors = resultErrors
      if (failureRecords.filter((item) => item.signature === record.signature).length >= 2) {
        previousErrors = [
          ...previousErrors,
          "Repeated identical failure signature; escalating instead of retrying again.",
        ]
        break
      }
      continue
    }

    const stateAfter = await store.readTask(task.taskID)
    if (stateAfter.ok && isTerminalTaskStatus(stateAfter.envelope.data.status)) {
      return {
        stage,
        handoffValid: true,
        validationErrors: [],
        result: {
          stageID: stage.id,
          agent: stage.agent,
          status: "blocked",
          sessionID: delegation.sessionID,
          summary: "Task became terminal before the specialist result was accepted.",
          evidence: parsed.parsed.evidence,
          filesAffected: [],
          artifacts: {},
          attempts: attempt,
          errors: [`Task is ${stateAfter.envelope.data.status}.`],
        },
      }
    }

    return {
      stage,
      handoffValid: true,
      validationErrors: [],
      result: {
        stageID: stage.id,
        agent: stage.agent,
        status: parsed.parsed.status,
        sessionID: delegation.sessionID,
        summary: parsed.parsed.summary,
        evidence: parsed.parsed.evidence,
        filesAffected: parsed.parsed.filesAffected,
        artifacts: {
          ...parsed.parsed.artifacts,
          ...(failureRecords.length > 0 ? { failures: failureRecords } : {}),
        },
        attempts: attempt,
        errors: parsed.parsed.errors,
      },
    }
  }

  return {
    stage,
    handoffValid: true,
    validationErrors: [],
    result: {
      stageID: stage.id,
      agent: stage.agent,
      status: "failed",
      ...(lastSessionID ? { sessionID: lastSessionID } : {}),
      summary: `Stage ${stage.name} failed after ${maxAttempts} attempt(s).`,
      evidence: [],
      filesAffected: [],
      artifacts: failureRecords.length > 0 ? { failures: failureRecords } : {},
      attempts: maxAttempts,
      errors: previousErrors.length > 0 ? previousErrors : ["Unknown stage failure."],
    },
  }
}

async function waitForSessionCompletion(
  ctx: PluginSetupContext,
  sessionID: string,
  timeoutMs: number,
): Promise<SessionCompletionResult> {
  const errors: string[] = []
  let timedOut = false
  let waitFailed = false
  try {
    if (hasCapability(ctx as unknown as Record<string, unknown>, ["session", "wait"], "method")) {
      const raced = await raceWithTimeout(ctx.session.wait({ sessionID }), timeoutMs)
      if (raced.status === "timeout") {
        timedOut = true
        errors.push(`Timed out after ${timeoutMs}ms waiting for session ${sessionID}.`)
      } else if (raced.status === "error") {
        waitFailed = true
        errors.push(`Waiting for session ${sessionID} failed: ${describeError(raced.error)}`)
      }
    } else {
      const started = Date.now()
      let idle = false
      while (Date.now() - started < timeoutMs) {
        const session = await ctx.session.get({ sessionID })
        const time = session.time
        if (
          session.outcome !== undefined ||
          (time.idle !== undefined && (time.busy === undefined || time.idle >= time.busy))
        ) {
          idle = true
          break
        }
        await sleep(SESSION_POLL_INTERVAL_MS)
      }
      if (!idle) {
        timedOut = true
        errors.push(`Polling timed out after ${timeoutMs}ms for session ${sessionID}.`)
      }
    }

    const idle = await waitForSessionIdle(ctx, sessionID, 10_000)
    if (!idle) {
      errors.push(`Session ${sessionID} did not report idle after completion; reading the latest context anyway.`)
    }
    const session = await ctx.session.get({ sessionID })
    const lastAssistantText = await readLastAssistantText(ctx, sessionID)
    const providerError = await readSessionProviderError(ctx, sessionID)
    const outcome = session.outcome
    const status: SessionCompletionResult["status"] = timedOut
      ? "timeout"
      : waitFailed
        ? "failed"
        : outcome === "interrupted"
          ? "interrupted"
          : outcome === "failed"
            ? "failed"
            : "completed"

    return {
      status,
      ...(outcome ? { outcome } : {}),
      ...(lastAssistantText ? { lastAssistantText } : {}),
      ...(providerError ? { providerError } : {}),
      errors,
    }
  } catch (error) {
    return { status: "failed", errors: [describeError(error)] }
  }
}

function raceWithTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
): Promise<{ status: "done"; value: T } | { status: "timeout" } | { status: "error"; error: unknown }> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve({ status: "timeout" }), timeoutMs)
    promise.then(
      (value) => {
        clearTimeout(timer)
        resolve({ status: "done", value })
      },
      (error) => {
        clearTimeout(timer)
        resolve({ status: "error", error })
      },
    )
  })
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function readLastAssistantText(
  ctx: PluginSetupContext,
  sessionID: string,
): Promise<string | undefined> {
  try {
    const messages = await ctx.session.context({ sessionID })
    for (let index = messages.length - 1; index >= 0; index -= 1) {
      const message = messages[index]
      if (extractMessageRole(message) !== "assistant") continue
      const text = extractMessageText(message)
      if (text.length > 0) return text
    }
  } catch (error) {
    logWarn("could not read the specialist reply", { error: describeError(error), sessionID })
  }
  return undefined
}

async function readStructuredSpecialistResult(
  ctx: PluginSetupContext,
  sessionID: string,
): Promise<{ text?: string; parsed?: SpecialistStageResult }> {
  const deadline = Date.now() + 15_000
  let lastText: string | undefined
  while (Date.now() < deadline) {
    try {
      const messages = await ctx.session.context({ sessionID })
      const texts = collectAssistantTexts(messages)
      for (let index = texts.length - 1; index >= 0; index -= 1) {
        const text = texts[index]
        lastText = text
        const parsed = parseSpecialistResult(text)
        if (parsed) return { text, parsed }
      }
    } catch (error) {
      logWarn("could not read the specialist reply", { error: describeError(error), sessionID })
    }
    await sleep(1000)
  }
  return lastText ? { text: lastText } : {}
}

function collectAssistantTexts(messages: readonly unknown[]): string[] {
  const texts: string[] = []
  for (const message of messages) {
    if (extractMessageRole(message) !== "assistant") continue
    const text = extractMessageText(message)
    if (text.length > 0) texts.push(text)
  }
  return texts
}

async function readSessionProviderError(
  ctx: PluginSetupContext,
  sessionID: string,
): Promise<ProviderErrorInfo | undefined> {
  try {
    const messages = await ctx.session.context({ sessionID })
    for (let index = messages.length - 1; index >= 0; index -= 1) {
      const message = messages[index]
      if (!isRecord(message) || message["type"] !== "idle") continue
      const error = message["error"]
      if (!isRecord(error)) return undefined
      const type = typeof error["type"] === "string" ? error["type"] : "unknown"
      const messageText =
        typeof error["message"] === "string"
          ? error["message"].slice(0, MAX_EVENT_STRING_LENGTH)
          : "Unknown provider error."
      const status = typeof error["status"] === "number" ? error["status"] : undefined
      const retryAfterMs =
        typeof error["retryAfterMs"] === "number" ? error["retryAfterMs"] : undefined
      return {
        type,
        message: messageText,
        ...(status !== undefined ? { status } : {}),
        ...(retryAfterMs !== undefined ? { retryAfterMs } : {}),
      }
    }
  } catch (error) {
    logWarn("could not read the provider error", { error: describeError(error), sessionID })
  }
  return undefined
}

function classifyProviderError(error: ProviderErrorInfo | undefined): FailureCategory {
  if (!error) return "UNKNOWN_FAILURE"
  const type = error.type.toLowerCase()
  const message = error.message.toLowerCase()
  const status = error.status

  if (
    status === 429 ||
    type.includes("rate") ||
    type.includes("free-limit") ||
    type.includes("usage") ||
    message.includes("rate limit") ||
    message.includes("usage limit")
  ) {
    return "PROVIDER_RATE_LIMIT"
  }
  if (status === 401 || type.includes("auth") || message.includes("authentication")) {
    return "PROVIDER_AUTHENTICATION"
  }
  if (status === 403 || type.includes("permission") || message.includes("permission")) {
    return "PROVIDER_PERMISSION"
  }
  if (status === 408 || type.includes("timeout") || message.includes("timed out")) {
    return "NETWORK_FAILURE"
  }
  if (
    status === 413 ||
    type.includes("context") ||
    type.includes("token") ||
    message.includes("context length") ||
    message.includes("too many tokens")
  ) {
    return "CONTEXT_LIMIT"
  }
  if (
    type.includes("network") ||
    type.includes("fetch") ||
    type.includes("connection") ||
    message.includes("network")
  ) {
    return "NETWORK_FAILURE"
  }
  if (
    (status !== undefined && status >= 500) ||
    type.includes("unavailable") ||
    type.includes("overload") ||
    message.includes("overloaded")
  ) {
    return "PROVIDER_UNAVAILABLE"
  }
  return "UNKNOWN_FAILURE"
}

function isRetryableFailureCategory(category: FailureCategory): boolean {
  return (
    category === "PROVIDER_RATE_LIMIT" ||
    category === "PROVIDER_UNAVAILABLE" ||
    category === "NETWORK_FAILURE" ||
    category === "CONTEXT_LIMIT"
  )
}

function computeBackoffDelay(attempt: number, retryAfterMs?: number): number {
  const exponential = Math.min(
    MAX_RETRY_DELAY_MS,
    BASE_RETRY_DELAY_MS * 2 ** Math.max(0, attempt - 1),
  )
  const jittered = Math.round(exponential * (0.5 + Math.random() * 0.5))
  return Math.max(jittered, retryAfterMs ?? 0)
}

function decideProviderRetry(
  category: FailureCategory,
  attempt: number,
  maxAttempts: number,
  retryAfterMs?: number,
): ProviderRetryDecision {
  if (!isRetryableFailureCategory(category)) {
    return {
      retry: false,
      delayMs: 0,
      reason: `${category} is not retryable.`,
      waitForProvider: false,
    }
  }
  if (attempt >= maxAttempts) {
    return {
      retry: false,
      delayMs: 0,
      reason: "Retry budget exhausted.",
      waitForProvider: false,
    }
  }
  const delayMs = computeBackoffDelay(attempt, retryAfterMs)
  if (delayMs > MAX_PROVIDER_RETRY_WAIT_MS) {
    return {
      retry: false,
      delayMs,
      reason: "Provider retry window exceeds the safe limit; checkpoint and wait for the user.",
      waitForProvider: true,
    }
  }
  return {
    retry: true,
    delayMs,
    reason: "Transient provider failure; retrying with bounded backoff.",
    waitForProvider: false,
  }
}

function failureSignature(
  category: FailureCategory,
  stageID: string | undefined,
  message: string,
): string {
  const normalized = message
    .toLowerCase()
    .replace(/[0-9a-f]{8,}/g, "#")
    .replace(/\d+/g, "#")
    .slice(0, 140)
  return `${category}|${stageID ?? "none"}|${normalized}`
}

function createFailureRecord(input: {
  category: FailureCategory
  taskID: string
  stageID?: string
  specialist?: AgentRole
  sessionID?: string
  attempt: number
  message: string
  recoveryStrategy?: string
  diagnostics?: Readonly<Record<string, unknown>>
}): FailureRecord {
  return {
    failureID: createRecordID("fail"),
    category: input.category,
    taskID: input.taskID,
    ...(input.stageID ? { stageID: input.stageID } : {}),
    ...(input.specialist ? { specialist: input.specialist } : {}),
    ...(input.sessionID ? { sessionID: input.sessionID } : {}),
    attempt: input.attempt,
    timestamp: nowIso(),
    message: input.message.slice(0, 1000),
    signature: failureSignature(input.category, input.stageID, input.message),
    diagnostics: sanitizeEventMetadata(input.diagnostics ?? {}),
    recovery: {
      strategy: input.recoveryStrategy ?? "none",
      attempted: false,
      succeeded: false,
      notes: "",
    },
  }
}

function classifySpecialistFailure(input: {
  completionStatus: SessionCompletionResult["status"]
  providerCategory?: FailureCategory
  text?: string
  parsed?: SpecialistStageResult
  validationErrors: readonly string[]
}): FailureCategory {
  if (input.providerCategory && input.providerCategory !== "UNKNOWN_FAILURE") {
    return input.providerCategory
  }
  if (input.completionStatus === "timeout") return "SPECIALIST_TIMEOUT"
  if (input.completionStatus === "interrupted") return "SPECIALIST_INTERRUPTED"
  const text = (input.text ?? "").toLowerCase()
  if (/maximum steps|step limit|steps for this agent/.test(text)) return "SPECIALIST_STEP_LIMIT"
  if (!input.parsed) return "INVALID_STRUCTURED_RESULT"
  if (input.parsed.status === "completed" && input.parsed.evidence.length === 0) {
    return "MISSING_EVIDENCE"
  }
  if (input.validationErrors.some((error) => /artifact/i.test(error))) {
    return "ARTIFACT_VALIDATION_FAILURE"
  }
  if (input.validationErrors.some((error) => /unsafe file path|ownership/i.test(error))) {
    return "FILE_OWNERSHIP_VIOLATION"
  }
  if (input.validationErrors.length > 0) return "ARTIFACT_VALIDATION_FAILURE"
  return "UNKNOWN_FAILURE"
}

async function interruptSessionSafely(ctx: PluginSetupContext, sessionID: string): Promise<void> {
  try {
    await ctx.session.interrupt({ sessionID, resume: false })
  } catch (error) {
    logWarn("could not interrupt specialist session", { error: describeError(error), sessionID })
  }
}

function parseSpecialistResult(text: string): SpecialistStageResult | undefined {
  const parsed = extractJsonObject(text)
  if (!parsed) return undefined
  const status = parsed["status"]
  if (status !== "completed" && status !== "failed" && status !== "blocked") return undefined
  if (!isNonEmptyString(parsed["summary"])) return undefined

  const evidence: EvidenceItem[] = []
  if (Array.isArray(parsed["evidence"])) {
    for (const item of parsed["evidence"]) {
      const converted = toEvidenceItem(item)
      if (!converted) return undefined
      evidence.push(converted)
    }
  } else if (parsed["evidence"] !== undefined) {
    return undefined
  }

  const filesAffected = parsed["filesAffected"]
  if (filesAffected !== undefined && !isStringArray(filesAffected)) return undefined
  const errors = parsed["errors"]
  if (errors !== undefined && !isStringArray(errors)) return undefined

  const artifacts: Record<string, unknown> = {}
  const artifactsRaw = parsed["artifacts"]
  if (artifactsRaw !== undefined) {
    if (!isRecord(artifactsRaw)) return undefined
    const serialized = safeJsonStringify(artifactsRaw)
    if (!serialized.ok || serialized.text.length > 200_000) return undefined
    Object.assign(artifacts, artifactsRaw)
  }

  if (status === "completed" && evidence.length === 0) return undefined

  return {
    status,
    summary: parsed["summary"],
    evidence,
    filesAffected: filesAffected ?? [],
    errors: errors ?? [],
    artifacts,
  }
}

function toEvidenceItem(value: unknown): EvidenceItem | undefined {
  if (!isRecord(value)) return undefined
  const kind = value["kind"]
  const summary = value["summary"]
  if (
    kind !== "command" &&
    kind !== "test" &&
    kind !== "file" &&
    kind !== "diff" &&
    kind !== "log" &&
    kind !== "note"
  ) {
    return undefined
  }
  if (!isNonEmptyString(summary)) return undefined
  const reference = value["reference"]
  if (reference !== undefined && typeof reference !== "string") return undefined
  return { kind, summary, ...(reference ? { reference } : {}) }
}

function validateSpecialistStageResult(
  result: SpecialistStageResult,
  stage: WorkflowStageDefinition,
): string[] {
  const errors: string[] = []
  if (stage.agent === null) errors.push(`Stage ${stage.id} has no assigned agent.`)
  if (result.summary.trim().length < 10) errors.push("The specialist summary is too short to be useful.")
  if (result.status === "completed" && result.evidence.length === 0) {
    errors.push("A completed stage needs at least one evidence item.")
  }
  for (const file of result.filesAffected) {
    if (/^([A-Za-z]:[\\/]|\/)/.test(file) || file.includes("..")) {
      errors.push(`Specialist reported an unsafe file path: ${file}`)
    }
  }
  errors.push(...validateStageArtifactContract(stage, result.artifacts))
  return errors
}

function validateStageArtifactContract(
  stage: WorkflowStageDefinition,
  artifacts: Readonly<Record<string, unknown>>,
): string[] {
  const errors: string[] = []
  const requireString = (key: string): void => {
    if (!isNonEmptyString(artifacts[key])) errors.push(`artifacts.${key} must be a non-empty string.`)
  }
  const requireStringArray = (key: string): void => {
    if (!isStringArray(artifacts[key])) errors.push(`artifacts.${key} must be a string array.`)
  }
  const requireBoolean = (key: string): void => {
    if (typeof artifacts[key] !== "boolean") errors.push(`artifacts.${key} must be a boolean.`)
  }

  switch (stage.id) {
    case "requirements":
      requireString("outcome")
      requireStringArray("explicitRequirements")
      requireStringArray("impliedRequirements")
      requireStringArray("constraints")
      requireStringArray("unclearRequirements")
      if (artifacts["projectKind"] !== "new" && artifacts["projectKind"] !== "existing" && artifacts["projectKind"] !== "unknown") {
        errors.push('artifacts.projectKind must be "new", "existing" or "unknown".')
      }
      requireBoolean("researchNeeded")
      break
    case "inspection":
      requireStringArray("languages")
      requireStringArray("frameworks")
      requireStringArray("entryPoints")
      requireStringArray("buildCommands")
      requireStringArray("testCommands")
      requireStringArray("constraints")
      requireString("gitState")
      break
    case "research":
      requireStringArray("options")
      requireString("recommended")
      requireStringArray("compatibilityNotes")
      requireStringArray("pitfalls")
      requireStringArray("sources")
      break
    case "planning": {
      const parsed = parseBuilderPlanArtifact(artifacts)
      errors.push(...parsed.errors)
      break
    }
    case "plan-review":
    case "quality":
    case "quality-review":
      requireBoolean("approved")
      requireStringArray("findings")
      requireStringArray("requiredCorrections")
      if (artifacts["approved"] !== true) {
        errors.push("The review did not approve the work; the workflow must not continue.")
      }
      break
    case "implementation":
      requireStringArray("tasksCompleted")
      requireStringArray("tasksFailed")
      requireStringArray("filesChanged")
      requireStringArray("checksRun")
      break
    case "integration":
      requireStringArray("checksRun")
      requireStringArray("integrationIssues")
      break
    case "testing":
      requireBoolean("testsExecuted")
      requireBoolean("testsPassed")
      requireStringArray("commands")
      requireStringArray("failures")
      requireStringArray("unavailable")
      break
    case "repair":
      requireStringArray("repairsAttempted")
      requireBoolean("testsPassed")
      break
    case "final-verification": {
      const verification = artifacts["verification"]
      if (verification !== "VERIFIED" && verification !== "REJECTED" && verification !== "BLOCKED") {
        errors.push('artifacts.verification must be "VERIFIED", "REJECTED" or "BLOCKED".')
      }
      if (verification !== "VERIFIED") {
        errors.push("Final verification did not return VERIFIED; the task cannot be completed.")
      }
      requireStringArray("acceptanceCriteriaMet")
      requireStringArray("unresolvedIssues")
      break
    }
    default:
      break
  }

  return errors
}

function parseBuilderPlanArtifact(
  value: unknown,
): { ok: boolean; plan?: BuilderPlanArtifact; errors: string[] } {
  const errors: string[] = []
  if (!isRecord(value)) {
    return { ok: false, errors: ["The plan artifact must be an object."] }
  }

  const tasksRaw = value["tasks"]
  if (!Array.isArray(tasksRaw) || tasksRaw.length === 0) {
    return { ok: false, errors: ["artifacts.tasks must be a non-empty array."] }
  }

  const tasks: BuilderPlanTask[] = []
  const ids = new Set<string>()
  for (const [index, item] of tasksRaw.entries()) {
    if (!isRecord(item)) {
      errors.push(`tasks[${index}] must be an object.`)
      continue
    }
    const id = item["id"]
    const objective = item["objective"]
    const description = item["description"]
    const agent = item["agent"]
    const files = item["files"]
    const dependencies = item["dependencies"]
    const acceptanceCriteria = item["acceptanceCriteria"]

    if (!isNonEmptyString(id)) errors.push(`tasks[${index}].id is required.`)
    else if (ids.has(id)) errors.push(`tasks[${index}].id is duplicated: ${id}.`)
    else ids.add(id)
    if (!isNonEmptyString(objective)) errors.push(`tasks[${index}].objective is required.`)
    if (!isNonEmptyString(description)) errors.push(`tasks[${index}].description is required.`)
    if (typeof agent !== "string" || !KNOWN_AGENT_ROLES.has(agent)) {
      errors.push(`tasks[${index}].agent must be a known AutoDev role.`)
    } else if (agent !== "executor") {
      errors.push(`tasks[${index}].agent must be executor for Phase 5 implementation tasks.`)
    }
    if (!isStringArray(files)) errors.push(`tasks[${index}].files must be a string array.`)
    else if (files.length === 0) {
      errors.push(`tasks[${index}].files must not be empty; every implementation task needs file ownership.`)
    }
    if (!isStringArray(dependencies)) errors.push(`tasks[${index}].dependencies must be a string array.`)
    if (!isStringArray(acceptanceCriteria) || acceptanceCriteria.length === 0) {
      errors.push(`tasks[${index}].acceptanceCriteria must be a non-empty string array.`)
    }

    if (
      isNonEmptyString(id) &&
      isNonEmptyString(objective) &&
      isNonEmptyString(description) &&
      typeof agent === "string" &&
      KNOWN_AGENT_ROLES.has(agent) &&
      isStringArray(files) &&
      isStringArray(dependencies) &&
      isStringArray(acceptanceCriteria)
    ) {
      tasks.push({
        id,
        objective,
        description,
        agent: agent as AgentRole,
        files,
        dependencies,
        acceptanceCriteria,
      })
    }
  }

  for (const task of tasks) {
    for (const dependency of task.dependencies) {
      if (!ids.has(dependency)) errors.push(`Task ${task.id} depends on unknown task ${dependency}.`)
      if (dependency === task.id) errors.push(`Task ${task.id} depends on itself.`)
    }
  }

  const architectureDecisions = value["architectureDecisions"]
  if (architectureDecisions !== undefined && !isStringArray(architectureDecisions)) {
    errors.push("artifacts.architectureDecisions must be a string array.")
  }
  const riskLevel = value["riskLevel"]
  if (riskLevel !== "low" && riskLevel !== "medium" && riskLevel !== "high") {
    errors.push('artifacts.riskLevel must be "low", "medium" or "high".')
  }

  if (errors.length > 0) return { ok: false, errors }
  return {
    ok: true,
    errors: [],
    plan: {
      tasks,
      architectureDecisions: isStringArray(architectureDecisions) ? architectureDecisions : [],
      riskLevel: riskLevel as BuilderPlanArtifact["riskLevel"],
    },
  }
}

const STAGES_WITH_CUSTOM_PLAN_UPDATES: ReadonlySet<string> = new Set([
  "plan-review",
  "implementation",
  "integration",
  "quality",
  "testing",
  "repair",
  "final-verification",
])

async function applyStageOutcomeToTask(
  store: AutoDevStore,
  task: AutoDevTask,
  outcome: StageExecutionOutcome,
  run: WorkflowRunRecord,
): Promise<AutoDevTask> {
  const read = await store.readTask(task.taskID)
  if (!read.ok) return task
  const current = read.envelope.data
  const now = nowIso()
  const result = outcome.result

  const commitIdentity: StageCommitIdentity = {
    taskID: current.taskID,
    runID: run.runID,
    stageID: outcome.stage.id,
    attempt: result.attempts,
    sessionID: result.sessionID ?? "no-session",
  }
  const commitKey = stageCommitKey(commitIdentity)
  const existingCommit = current.stageCommits?.[outcome.stage.id]
  if (existingCommit) {
    if (existingCommit.attempt > result.attempts) return current
    if (existingCommit.attempt === result.attempts && existingCommit.commitKey !== commitKey) {
      return current
    }
    if (existingCommit.attempt === result.attempts && existingCommit.commitKey === commitKey) {
      return current
    }
  }
  if (current.status === "COMPLETED" || current.status === "CANCELLED") return current
  if (current.status === "FAILED" && (run.status === "completed" || run.status === "cancelled")) {
    return current
  }

  const evidence = [...current.verificationEvidence, ...result.evidence]
  const changedFiles = [...new Set([...current.changedFiles, ...result.filesAffected])]
  const childSessionIDs =
    result.sessionID && !current.childSessionIDs.includes(result.sessionID)
      ? [...current.childSessionIDs, result.sessionID]
      : current.childSessionIDs

  let completedWork = [...current.completedWork]
  let pendingWork = [...current.pendingWork]
  let failedWork = [...current.failedWork]
  let testResults = [...current.testResults]
  const planStepIndex = current.implementationPlan.findIndex(
    (step) => step.owner === outcome.stage.agent && step.status !== "completed",
  )
  let implementationPlan = [...current.implementationPlan]

  if (result.status === "completed") {
    if (planStepIndex >= 0 && !STAGES_WITH_CUSTOM_PLAN_UPDATES.has(outcome.stage.id)) {
      const step = current.implementationPlan[planStepIndex]
      implementationPlan = current.implementationPlan.map((item, index) =>
        index === planStepIndex ? { ...item, status: "completed" as const } : item,
      )
      const workID = `work-${step.id}`
      const pendingItem = pendingWork.find((item) => item.id === workID)
      if (pendingItem) {
        pendingWork = pendingWork.filter((item) => item.id !== workID)
        completedWork = [
          ...completedWork,
          { ...pendingItem, status: "completed", evidence: [...pendingItem.evidence, ...result.evidence] },
        ]
      }
    }
  } else {
    failedWork = [
      ...failedWork,
      {
        id: createRecordID("work"),
        description: `Stage ${outcome.stage.name} ${result.status}`,
        status: result.status === "blocked" ? "blocked" : "failed",
        evidence: result.evidence,
      },
    ]
  }

  if (outcome.stage.id === "planning") {
    const parsed = parseBuilderPlanArtifact(result.artifacts)
    if (parsed.ok && parsed.plan) {
      implementationPlan = parsed.plan.tasks.map((planTask) => ({
        id: planTask.id,
        description: planTask.objective,
        owner: planTask.agent,
        status: "pending" as const,
        acceptanceCriteria: planTask.acceptanceCriteria,
      }))
      pendingWork = parsed.plan.tasks.map((planTask) => ({
        id: `work-${planTask.id}`,
        description: planTask.objective,
        status: "pending" as const,
        evidence: [] as readonly EvidenceItem[],
      }))
    }
  }

  if (outcome.stage.id === "implementation") {
    const completedIDs = isStringArray(result.artifacts["tasksCompleted"])
      ? result.artifacts["tasksCompleted"]
      : []
    const failedIDs = isStringArray(result.artifacts["tasksFailed"])
      ? result.artifacts["tasksFailed"]
      : []

    implementationPlan = implementationPlan.map((step) =>
      completedIDs.includes(step.id)
        ? { ...step, status: "completed" as const }
        : failedIDs.includes(step.id)
          ? { ...step, status: "failed" as const }
          : step,
    )

    for (const id of completedIDs) {
      const workID = `work-${id}`
      const pendingItem = pendingWork.find((item) => item.id === workID)
      if (pendingItem) {
        pendingWork = pendingWork.filter((item) => item.id !== workID)
        completedWork = [
          ...completedWork,
          {
            ...pendingItem,
            status: "completed",
            evidence: [...pendingItem.evidence, ...result.evidence],
          },
        ]
      }
    }
    for (const id of failedIDs) {
      const workID = `work-${id}`
      const pendingItem = pendingWork.find((item) => item.id === workID)
      if (pendingItem) {
        pendingWork = pendingWork.filter((item) => item.id !== workID)
        failedWork = [
          ...failedWork,
          { ...pendingItem, status: "failed", evidence: result.evidence },
        ]
      }
    }
  }

  if (outcome.stage.id === "testing" && result.artifacts["testsExecuted"] === true) {
    const testsPassed = result.artifacts["testsPassed"] === true
    const commands = isStringArray(result.artifacts["commands"])
      ? result.artifacts["commands"]
      : []
    testResults = [
      ...testResults,
      {
        id: createRecordID("test"),
        command: commands.length > 0 ? commands.join("; ") : "project test suite",
        status: testsPassed ? "passed" : "failed",
        summary: testsPassed
          ? "The test stage executed and reported passing results."
          : "The test stage executed and reported failures.",
        evidence: result.evidence,
        timestamp: now,
      },
    ]
  }

  const blockers =
    result.status === "blocked"
      ? [
          ...current.blockers,
          {
            id: createRecordID("blocker"),
            reason: result.errors.join(" ") || result.summary,
            source: `workflow:${outcome.stage.id}`,
            createdAt: now,
          },
        ]
      : current.blockers

  const updated: AutoDevTask = {
    ...current,
    implementationPlan,
    completedWork,
    pendingWork,
    failedWork,
    blockers,
    changedFiles,
    childSessionIDs,
    verificationEvidence: evidence,
    testResults,
    stageCommits: {
      ...(current.stageCommits ?? {}),
      [outcome.stage.id]: {
        attempt: Math.max(existingCommit?.attempt ?? 0, result.attempts),
        commitKey,
      },
    },
    updatedAt: now,
  }

  const write = await store.writeTask(updated, {
    expectedRevision: read.envelope.revision,
    now,
    reason: `stage ${outcome.stage.id} ${result.status}`,
  })
  if (!write.ok) return current

  await appendTaskEvent(store, updated, "stage.completed", `agent:${outcome.stage.agent ?? "none"}`, {
    stageID: outcome.stage.id,
    stageName: outcome.stage.name,
    outcome: result.status,
    attempts: result.attempts,
    sessionID: result.sessionID ?? "",
    evidenceCount: result.evidence.length,
  })

  await saveTaskCheckpoint(store, updated, {
    reason: `stage ${outcome.stage.id} ${result.status}`,
    completedOperations: result.status === "completed" ? [outcome.stage.name] : [],
    pendingOperations: pendingWork.map((item) => item.description),
    agentResults: [
      {
        agent: outcome.stage.agent ?? "orchestrator",
        ...(result.sessionID ? { sessionID: result.sessionID } : {}),
        summary: result.summary,
        evidence: result.evidence,
      },
    ],
    filesChanged: changedFiles,
    verificationEvidence: evidence,
    now,
    run,
    commitKey,
  })

  // Keep the task lifecycle aligned with the workflow stage.
  if (outcome.stage.id === "synthesis" && updated.status === "ANALYSING") {
    const verifying = await transitionPersistentTask(store, updated.taskID, "VERIFYING", {
      reason: "read-only explanation synthesized",
      verificationEvidence: evidence,
      verificationPassed: evidence.length > 0,
      source: "autodev-workflow",
    })
    return verifying.task ?? updated
  }

  return updated
}

async function markTaskBlocked(
  store: AutoDevStore,
  taskID: string,
  reason: string,
): Promise<AutoDevTask | undefined> {
  const read = await store.readTask(taskID)
  if (!read.ok) return undefined
  const task = read.envelope.data
  if (TASK_TERMINAL_STATUSES.has(task.status)) return task
  if (task.status === "BLOCKED") return task
  if (!TASK_TRANSITIONS[task.status].includes("BLOCKED")) {
    return task
  }
  const moved = await transitionPersistentTask(store, taskID, "BLOCKED", {
    blockerReason: reason,
    source: "autodev-workflow",
  })
  return moved.task ?? task
}

async function markTaskWaitingForProvider(
  store: AutoDevStore,
  taskID: string,
  reason: string,
): Promise<AutoDevTask | undefined> {
  const read = await store.readTask(taskID)
  if (!read.ok) return undefined
  const task = read.envelope.data
  if (TASK_TERMINAL_STATUSES.has(task.status)) return task
  if (task.status === "WAITING_FOR_PROVIDER") return task
  if (!TASK_TRANSITIONS[task.status].includes("WAITING_FOR_PROVIDER")) return task
  const moved = await transitionPersistentTask(store, taskID, "WAITING_FOR_PROVIDER", {
    blockerReason: reason,
    reason,
    source: "autodev-workflow",
  })
  return moved.task ?? task
}

async function markTaskFailed(
  store: AutoDevStore,
  taskID: string,
  reason: string,
): Promise<AutoDevTask | undefined> {
  const read = await store.readTask(taskID)
  if (!read.ok) return undefined
  const task = read.envelope.data
  if (TASK_TERMINAL_STATUSES.has(task.status)) return task
  if (!TASK_TRANSITIONS[task.status].includes("FAILED")) return task
  const moved = await transitionPersistentTask(store, taskID, "FAILED", {
    reason,
    source: "autodev-workflow",
  })
  return moved.task ?? task
}

async function completeWorkflowTask(
  store: AutoDevStore,
  taskID: string,
  run: WorkflowRunRecord,
): Promise<AutoDevTask | undefined> {
  const read = await store.readTask(taskID)
  if (!read.ok) return undefined
  let task = read.envelope.data
  const evidence = run.stageResults.flatMap((result) => result.evidence)
  if (evidence.length === 0) return task

  if (task.status === "FAILED") {
    return ensureTaskStatus(store, task, "COMPLETED", {
      reason: "workflow completed after recovering a failed task",
      verificationEvidence: evidence,
    })
  }

  if (task.status !== "VERIFYING") {
    if (!TASK_TRANSITIONS[task.status].includes("VERIFYING")) return task
    const verifying = await transitionPersistentTask(store, taskID, "VERIFYING", {
      reason: "workflow stages completed",
      verificationEvidence: evidence,
      verificationPassed: true,
      source: "autodev-workflow",
    })
    if (verifying.task) task = verifying.task
  }

  if (task.status === "VERIFYING") {
    const completed = await transitionPersistentTask(store, taskID, "COMPLETED", {
      reason: "workflow stages completed and reviewed",
      verificationEvidence: evidence,
      verificationPassed: true,
      source: "autodev-workflow",
    })
    if (completed.task) task = completed.task
  }

  return task
}

function buildWorkflowReport(
  run: WorkflowRunRecord,
  task: AutoDevTask,
  definition: WorkflowDefinition,
): string {
  const lines = [
    `AutoDev workflow report`,
    `Task: ${task.taskID} (${task.status}, stage ${task.stage})`,
    `Workflow: ${definition.name} [${definition.id}] - ${run.status.toUpperCase()}`,
    `Run: ${run.runID}`,
    "",
    "Stages:",
  ]

  for (const stage of definition.stages) {
    const result = run.stageResults.find((item) => item.stageID === stage.id)
    const marker = result
      ? `[${result.status}]`
      : stage.implemented
        ? "[not run]"
        : "[deferred]"
    lines.push(`  ${marker} ${stage.name} (${stage.agent ?? "no agent"})`)
    if (result) {
      lines.push(`      ${result.summary}`)
      if (result.sessionID) lines.push(`      session: ${result.sessionID}`)
      if (Object.keys(result.artifacts).length > 0) {
        lines.push(`      artifacts: ${summarizeArtifacts(result.artifacts)}`)
      }
      if (result.errors.length > 0) lines.push(`      errors: ${result.errors.join(" | ")}`)
    }
  }

  if (run.errors.length > 0) {
    lines.push("", "Run errors:", ...run.errors.map((error) => `  - ${error}`))
  }
  if (task.blockers.length > 0) {
    lines.push("", "Task blockers:", ...task.blockers.map((blocker) => `  - ${blocker.reason}`))
  }

  lines.push(
    "",
    "Phase 5 runs the Builder pipeline through implementation, testing and verification where the environment allows.",
    "Testing and Error Fixer workflows are registered; provider-backed execution is not claimed unless it actually ran.",
  )
  return lines.join("\n")
}

function summarizeArtifacts(artifacts: Readonly<Record<string, unknown>>): string {
  return Object.entries(artifacts)
    .slice(0, 8)
    .map(([key, value]) => {
      if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
        return `${key}=${String(value)}`
      }
      if (Array.isArray(value)) {
        const preview = value.slice(0, 4).map((item) => String(item)).join(", ")
        return `${key}=[${preview}${value.length > 4 ? ", ..." : ""}]`
      }
      return `${key}=<object>`
    })
    .join("; ")
}

// ============================================================================
// 08. PERSISTENT PROJECT STATE
// ============================================================================

// Phase 3 implements durable task memory on top of ctx.storage.
//
// The storage API is a plain JSON key/value store with get/set/remove/scan. It
// has no transactions and no compare-and-swap. Every write here therefore
// re-reads the record, checks its revision and timestamp, writes once, then
// reads back to verify. A race between the check and the write remains
// possible; the project lock below narrows it but cannot eliminate it.
//
// Records are namespaced by projectKey. Nothing is ever deleted on a read
// failure: corrupted or foreign records are reported and left in place.

const TASK_STATUSES: readonly AutoDevTaskStatus[] = [
  "CREATED",
  "QUEUED",
  "ANALYSING",
  "PLANNING",
  "READY",
  "EXECUTING",
  "TESTING",
  "REPAIRING",
  "VERIFYING",
  "PAUSED",
  "WAITING_FOR_PROVIDER",
  "INTERRUPTED",
  "BLOCKED",
  "COMPLETED",
  "FAILED",
  "CANCELLED",
]

const TASK_TERMINAL_STATUSES: ReadonlySet<AutoDevTaskStatus> = new Set([
  "COMPLETED",
  "FAILED",
  "CANCELLED",
])

const TASK_STAGES: readonly TaskStage[] = [
  "intake",
  "research",
  "analysis",
  "planning",
  "ready",
  "implementation",
  "testing",
  "repair",
  "verification",
  "finalization",
]

const TASK_TRANSITIONS: Readonly<Record<AutoDevTaskStatus, readonly AutoDevTaskStatus[]>> = {
  CREATED: ["QUEUED", "CANCELLED"],
  QUEUED: ["ANALYSING", "PAUSED", "CANCELLED"],
  // VERIFYING from ANALYSING is used only by read-only explanation workflows.
  ANALYSING: ["PLANNING", "VERIFYING", "WAITING_FOR_PROVIDER", "BLOCKED", "INTERRUPTED", "FAILED", "CANCELLED"],
  PLANNING: ["READY", "WAITING_FOR_PROVIDER", "BLOCKED", "INTERRUPTED", "FAILED", "CANCELLED"],
  READY: ["EXECUTING", "PAUSED", "CANCELLED"],
  EXECUTING: ["TESTING", "REPAIRING", "WAITING_FOR_PROVIDER", "BLOCKED", "INTERRUPTED", "FAILED", "CANCELLED"],
  TESTING: ["VERIFYING", "REPAIRING", "WAITING_FOR_PROVIDER", "BLOCKED", "INTERRUPTED", "FAILED", "CANCELLED"],
  REPAIRING: ["TESTING", "WAITING_FOR_PROVIDER", "BLOCKED", "INTERRUPTED", "FAILED", "CANCELLED"],
  VERIFYING: ["COMPLETED", "REPAIRING", "WAITING_FOR_PROVIDER", "BLOCKED", "INTERRUPTED", "FAILED", "CANCELLED"],
  PAUSED: ["QUEUED", "CANCELLED"],
  WAITING_FOR_PROVIDER: ["QUEUED", "CANCELLED", "FAILED"],
  INTERRUPTED: ["QUEUED", "CANCELLED", "FAILED"],
  BLOCKED: ["QUEUED", "CANCELLED", "FAILED"],
  COMPLETED: [],
  FAILED: ["QUEUED", "CANCELLED"],
  CANCELLED: [],
}

const TASK_STAGE_BY_STATUS: Readonly<Record<AutoDevTaskStatus, TaskStage | null>> = {
  CREATED: "intake",
  QUEUED: "intake",
  ANALYSING: "analysis",
  PLANNING: "planning",
  READY: "ready",
  EXECUTING: "implementation",
  TESTING: "testing",
  REPAIRING: "repair",
  VERIFYING: "verification",
  PAUSED: null,
  WAITING_FOR_PROVIDER: null,
  INTERRUPTED: null,
  BLOCKED: null,
  COMPLETED: "finalization",
  FAILED: "finalization",
  CANCELLED: "finalization",
}

const SPECIALIST_BY_STATUS: Readonly<Record<AutoDevTaskStatus, AgentRole | null>> = {
  CREATED: null,
  QUEUED: null,
  ANALYSING: "project-analyst",
  PLANNING: "solution-planner",
  READY: null,
  EXECUTING: "executor",
  TESTING: "full-app-tester",
  REPAIRING: "repair-planner",
  VERIFYING: "final-verifier",
  PAUSED: null,
  WAITING_FOR_PROVIDER: null,
  INTERRUPTED: null,
  BLOCKED: null,
  COMPLETED: null,
  FAILED: null,
  CANCELLED: null,
}

const MEMORY_CATEGORIES: readonly MemoryCategory[] = [
  "project",
  "architecture",
  "dependency",
  "constraint",
  "test-command",
  "decision",
  "task-reference",
]

const MEMORY_VERIFICATIONS: readonly MemoryVerification[] = ["verified", "unverified", "disputed"]

const WORKFLOW_ROUTE_KINDS: readonly WorkflowRouteKind[] = [
  "builder",
  "error-fixer",
  "testing",
  "diagnostic",
  "resume",
  "clarify",
]

const KNOWN_AGENT_ROLES: ReadonlySet<string> = new Set(Object.keys(AGENT_IDS))

function getProjectIdentity(ctx: PluginSetupContext): ProjectIdentity {
  const displayPath = safeProjectDirectory(ctx)
  const canonicalPath = normalizeProjectPath(
    readString(ctx, ["location", "project", "canonical"]) ??
      readString(ctx, ["location", "project", "directory"]) ??
      displayPath,
  )
  const projectID = readString(ctx, ["location", "project", "id"]) ?? null

  return {
    projectID,
    projectKey: createProjectKey(projectID, canonicalPath),
    canonicalPath,
    displayPath,
  }
}

function normalizeProjectPath(value: string): string {
  const normalized = value.trim().replace(/\//g, "\\").replace(/\\+$/, "")
  return normalized.length > 0 ? normalized : "<unknown-project>"
}

function createProjectKey(projectID: string | null, canonicalPath: string): string {
  if (projectID && projectID.length > 0) {
    return `proj-${projectID.replace(/[^A-Za-z0-9_-]/g, "_")}`
  }
  return `path-${stableHash(canonicalPath.toLowerCase())}`
}

function projectDisplayName(project: ProjectIdentity): string {
  const parts = project.canonicalPath.split(/[\\/]/).filter((part) => part.length > 0)
  return parts[parts.length - 1] ?? project.canonicalPath
}

function stableHash(value: string): string {
  let first = 0x811c9dc5
  let second = 0x9e3779b9
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index)
    first = Math.imul(first ^ code, 0x01000193) >>> 0
    second = Math.imul(second ^ code, 0x85ebca6b) >>> 0
  }
  return `${first.toString(16).padStart(8, "0")}${second.toString(16).padStart(8, "0")}`
}

function createRecordID(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`
}

function createTaskID(now: string): string {
  const compact = now.replace(/[-:.TZ]/g, "").slice(0, 14)
  return `task_${compact}_${Math.random().toString(36).slice(2, 8)}`
}

function nowIso(): string {
  return new Date().toISOString()
}

function requestFingerprint(request: string): string {
  return stableHash(normalizeIntentText(request))
}

interface ParsedStorageSuffix {
  kind: StorageRecordKind | "unknown"
  taskID?: string
  backupID?: string
}

function parseStorageSuffix(suffix: string): ParsedStorageSuffix {
  if (suffix === "meta") return { kind: "meta" }
  if (suffix === "memory") return { kind: "memory" }
  if (suffix === "lock") return { kind: "lock" }
  if (suffix === "backup-index") return { kind: "backup-index" }

  const parts = suffix.split("/")
  if (parts[0] === "task" && parts.length === 2 && parts[1].length > 0) {
    return { kind: "task", taskID: parts[1] }
  }
  if (parts[0] === "task" && parts.length === 3 && parts[1].length > 0) {
    if (parts[2] === "checkpoints") return { kind: "checkpoints", taskID: parts[1] }
    if (parts[2] === "history") return { kind: "history", taskID: parts[1] }
    if (parts[2] === "workflow") return { kind: "workflow", taskID: parts[1] }
  }
  if (parts[0] === "task" && parts.length === 4 && parts[1].length > 0 && parts[2] === "commit-journal") {
    return { kind: "commit-journal", taskID: parts[1] }
  }
  if (parts[0] === "backup" && parts.length === 2 && parts[1].length > 0) {
    return { kind: "backup", backupID: parts[1] }
  }
  if (parts[0] === "event-ledger" && parts.length === 2 && parts[1].length > 0) {
    return { kind: "event-ledger" }
  }
  return { kind: "unknown" }
}

type EnvelopeShapeResult =
  | { ok: true; envelope: StorageEnvelope<unknown> }
  | { ok: false; message: string; schemaVersion?: number; recordID?: string }

function validateEnvelopeShape(raw: unknown): EnvelopeShapeResult {
  if (!isRecord(raw)) return { ok: false, message: "Stored value is not a JSON object." }

  const schemaVersion = raw["schemaVersion"]
  const recordID = raw["recordID"]
  const projectKey = raw["projectKey"]
  const projectPath = raw["projectPath"]
  const kind = raw["kind"]
  const revision = raw["revision"]
  const createdAt = raw["createdAt"]
  const updatedAt = raw["updatedAt"]

  const errors: string[] = []
  if (typeof schemaVersion !== "number" || !Number.isInteger(schemaVersion) || schemaVersion < 0) {
    errors.push("schemaVersion must be a non-negative integer.")
  }
  if (!isNonEmptyString(recordID)) errors.push("recordID is required.")
  if (!isNonEmptyString(projectKey)) errors.push("projectKey is required.")
  if (!isNonEmptyString(projectPath)) errors.push("projectPath is required.")
  if (typeof kind !== "string") errors.push("kind is required.")
  if (typeof revision !== "number" || !Number.isInteger(revision) || revision < 1) {
    errors.push("revision must be a positive integer.")
  }
  if (!isValidDateString(createdAt)) errors.push("createdAt must be a valid ISO date.")
  if (!isValidDateString(updatedAt)) errors.push("updatedAt must be a valid ISO date.")
  if (!("data" in raw)) errors.push("data is required.")

  if (errors.length > 0) {
    return {
      ok: false,
      message: errors.join(" "),
      schemaVersion: typeof schemaVersion === "number" ? schemaVersion : undefined,
      recordID: typeof recordID === "string" ? recordID : undefined,
    }
  }

  return {
    ok: true,
    envelope: {
      schemaVersion: schemaVersion as number,
      kind: kind as StorageRecordKind,
      recordID: recordID as string,
      projectKey: projectKey as string,
      projectPath: projectPath as string,
      createdAt: createdAt as string,
      updatedAt: updatedAt as string,
      revision: revision as number,
      data: raw["data"],
    },
  }
}

function safeJsonStringify(value: unknown): { ok: true; text: string } | { ok: false; error: string } {
  try {
    const text = JSON.stringify(value)
    if (text === undefined) return { ok: false, error: "Value is not JSON serializable." }
    return { ok: true, text }
  } catch (error) {
    return { ok: false, error: describeError(error) }
  }
}

function maxSchemaVersionForKind(kind: StorageRecordKind): number {
  switch (kind) {
    case "task":
      return TASK_RECORD_SCHEMA_VERSION
    case "checkpoints":
      return CHECKPOINT_SCHEMA_VERSION
    case "history":
      return TASK_EVENT_SCHEMA_VERSION
    case "memory":
      return PROJECT_MEMORY_SCHEMA_VERSION
    case "workflow":
      return WORKFLOW_RUN_SCHEMA_VERSION
    case "event-ledger":
      return EVENT_LEDGER_SCHEMA_VERSION
    case "commit-journal":
      return STAGE_COMMIT_JOURNAL_SCHEMA_VERSION
    case "meta":
      return PROJECT_META_SCHEMA_VERSION
    case "lock":
    case "backup":
    case "backup-index":
    default:
      return 1
  }
}

class AutoDevStore {
  readonly ctx: PluginSetupContext
  readonly project: ProjectIdentity

  constructor(ctx: PluginSetupContext, project: ProjectIdentity) {
    this.ctx = ctx
    this.project = project
  }

  get prefix(): string {
    return `${STORAGE_KEY_PREFIX}:${this.project.projectKey}:`
  }

  key(suffix: string): string {
    return `${this.prefix}${suffix}`
  }

  async readRaw(suffix: string): Promise<unknown | undefined> {
    return this.ctx.storage.get(this.key(suffix))
  }

  decodeRecord<T>(
    raw: unknown,
    key: string,
    recordID: string,
    currentVersion: number,
    validator: (value: unknown) => ValidationOutcome<T>,
    migrations: readonly MigrationStep[] = [],
  ): StorageReadResult<T> {
    const shape = validateEnvelopeShape(raw)
    if (!shape.ok) {
      return {
        ok: false,
        key,
        reason: "invalid-envelope",
        message: shape.message,
        rawSchemaVersion: shape.schemaVersion,
        rawRecordID: shape.recordID,
      }
    }

    const envelope = shape.envelope
    if (envelope.projectKey !== this.project.projectKey) {
      return {
        ok: false,
        key,
        reason: "project-mismatch",
        message: `Record belongs to project ${envelope.projectKey}, not ${this.project.projectKey}.`,
        rawSchemaVersion: envelope.schemaVersion,
        rawRecordID: envelope.recordID,
      }
    }
    if (envelope.schemaVersion > currentVersion) {
      return {
        ok: false,
        key,
        reason: "unsupported-version",
        message: `Record schema ${envelope.schemaVersion} is newer than supported schema ${currentVersion}. Refusing to read it as older data.`,
        rawSchemaVersion: envelope.schemaVersion,
        rawRecordID: envelope.recordID,
      }
    }

    let candidate: unknown = envelope.data
    let migrated = false
    let migrationsApplied: readonly string[] = []
    if (envelope.schemaVersion < currentVersion) {
      const migration = applyMigrations(envelope.data, currentVersion, migrations)
      if (!migration.ok) {
        return {
          ok: false,
          key,
          reason: "unsupported-version",
          message: migration.errors.join(" ") || `No migration from schema ${envelope.schemaVersion} to ${currentVersion}.`,
          rawSchemaVersion: envelope.schemaVersion,
          rawRecordID: envelope.recordID,
        }
      }
      candidate = migration.data
      migrated = true
      migrationsApplied = migration.migrationsApplied
    }

    const validation = validator(candidate)
    if (!validation.valid || validation.data === undefined) {
      return {
        ok: false,
        key,
        reason: "invalid-data",
        message: validation.errors.join(" ") || "Record data failed validation.",
        rawSchemaVersion: envelope.schemaVersion,
        rawRecordID: envelope.recordID,
      }
    }

    return {
      ok: true,
      key,
      envelope: { ...envelope, schemaVersion: currentVersion, data: validation.data },
      migrated,
      migrationsApplied,
    }
  }

  async readRecord<T>(
    suffix: string,
    recordID: string,
    currentVersion: number,
    validator: (value: unknown) => ValidationOutcome<T>,
    migrations: readonly MigrationStep[] = [],
  ): Promise<StorageReadResult<T>> {
    const key = this.key(suffix)
    const raw = await this.ctx.storage.get(key)
    if (raw === undefined) {
      return { ok: false, key, reason: "missing", message: `No record at ${key}.` }
    }
    return this.decodeRecord(raw, key, recordID, currentVersion, validator, migrations)
  }

  async writeRecord<T>(
    suffix: string,
    kind: StorageRecordKind,
    recordID: string,
    schemaVersion: number,
    data: T,
    options: StorageWriteOptions = {},
  ): Promise<StorageWriteResult> {
    const key = this.key(suffix)
    const now = options.now ?? nowIso()
    const errors: string[] = []
    const warnings: string[] = []
    const serialized = safeJsonStringify(data)
    if (!serialized.ok) {
      return { ok: false, key, errors: [serialized.error], warnings }
    }

    let revision = 1
    let createdAt = now
    let backupKey: string | undefined
    const rawPrevious = await this.ctx.storage.get(key)
    if (rawPrevious !== undefined) {
      const shape = validateEnvelopeShape(rawPrevious)
      if (!shape.ok) {
        return {
          ok: false,
          key,
          errors: [`Existing record is corrupted (${shape.message}). Refusing to overwrite it; run autodev_recovery.`],
          warnings,
        }
      }
      const previous = shape.envelope
      if (previous.projectKey !== this.project.projectKey) {
        return {
          ok: false,
          key,
          errors: [`Existing record belongs to another project (${previous.projectKey}).`],
          warnings,
        }
      }
      if (previous.schemaVersion > schemaVersion) {
        return {
          ok: false,
          key,
          errors: [
            `Existing record schema ${previous.schemaVersion} is newer than ${schemaVersion}. Refusing to downgrade it.`,
          ],
          warnings,
        }
      }
      if (options.expectedRevision !== undefined && previous.revision !== options.expectedRevision) {
        return {
          ok: false,
          key,
          errors: [
            `Concurrent update detected: expected revision ${options.expectedRevision}, found ${previous.revision}.`,
          ],
          warnings,
        }
      }
      if (!options.allowOlder && Date.parse(previous.updatedAt) > Date.parse(now)) {
        return {
          ok: false,
          key,
          errors: [
            `Refusing to overwrite newer state (${previous.updatedAt}) with older state (${now}).`,
          ],
          warnings,
        }
      }

      if (options.backup) {
        const backup = await this.createBackup(
          key,
          previous,
          options.reason ?? "state update",
          now,
        )
        errors.push(...backup.errors)
        warnings.push(...backup.warnings)
        if (!backup.ok) {
          return { ok: false, key, errors, warnings }
        }
        backupKey = backup.backupKey
      }

      revision = previous.revision + 1
      createdAt = previous.createdAt
    }

    const envelope: StorageEnvelope<T> = {
      schemaVersion,
      kind,
      recordID,
      projectKey: this.project.projectKey,
      projectPath: this.project.canonicalPath,
      createdAt,
      updatedAt: now,
      revision,
      data,
    }

    await this.ctx.storage.set(key, envelope as never)

    const readBack = validateEnvelopeShape(await this.ctx.storage.get(key))
    if (!readBack.ok || readBack.envelope.recordID !== recordID || readBack.envelope.revision !== revision) {
      return {
        ok: false,
        key,
        revision,
        backupKey,
        errors: [
          "Post-write verification failed: the stored record does not match what was written. Treat this write as unconfirmed.",
        ],
        warnings,
      }
    }

    return { ok: true, key, revision, backupKey, errors, warnings }
  }

  async createBackup(
    sourceKey: string,
    envelope: StorageEnvelope<unknown>,
    reason: string,
    now: string,
  ): Promise<{ ok: boolean; backupKey?: string; errors: readonly string[]; warnings: readonly string[] }> {
    const errors: string[] = []
    const warnings: string[] = []
    const backupID = createRecordID("bkp")
    const backupKey = this.key(`backup/${backupID}`)
    const serialized = safeJsonStringify(envelope)
    if (!serialized.ok) {
      return { ok: false, errors: [serialized.error], warnings }
    }

    const record: BackupRecord = {
      backupID,
      createdAt: now,
      reason,
      sourceKey,
      recordID: envelope.recordID,
      kind: envelope.kind,
      schemaVersion: envelope.schemaVersion,
      checksum: stableHash(serialized.text),
      sizeBytes: serialized.text.length,
    }
    const payload = { record, envelope }
    const backupEnvelope: StorageEnvelope<typeof payload> = {
      schemaVersion: 1,
      kind: "backup",
      recordID: backupID,
      projectKey: this.project.projectKey,
      projectPath: this.project.canonicalPath,
      createdAt: now,
      updatedAt: now,
      revision: 1,
      data: payload,
    }

    await this.ctx.storage.set(backupKey, backupEnvelope as never)
    const readBack = validateEnvelopeShape(await this.ctx.storage.get(backupKey))
    if (!readBack.ok || readBack.envelope.recordID !== backupID) {
      return { ok: false, errors: ["Backup write could not be verified."], warnings }
    }

    const indexRead = await this.readBackupIndex()
    if (!indexRead.ok && indexRead.reason !== "missing") {
      return {
        ok: true,
        backupKey,
        errors,
        warnings: [
          ...warnings,
          `Backup written but the backup index is unreadable (${indexRead.reason}); it was not overwritten.`,
        ],
      }
    }

    const previousIndex = indexRead.ok
      ? indexRead.envelope.data
      : {
          schemaVersion: 1,
          projectKey: this.project.projectKey,
          backups: [],
          prunedBackupIDs: [],
          updatedAt: now,
        }
    const combined = [record, ...previousIndex.backups]
    const kept = combined.slice(0, MAX_BACKUPS_PER_PROJECT)
    const pruned = combined.slice(MAX_BACKUPS_PER_PROJECT)
    const nextIndex: BackupIndex = {
      schemaVersion: 1,
      projectKey: this.project.projectKey,
      backups: kept,
      prunedBackupIDs: [...previousIndex.prunedBackupIDs, ...pruned.map((item) => item.backupID)],
      updatedAt: now,
    }

    const indexWrite = await this.writeRecord(
      "backup-index",
      "backup-index",
      "backup-index",
      1,
      nextIndex,
      {
        backup: false,
        allowOlder: true,
        now,
        ...(indexRead.ok ? { expectedRevision: indexRead.envelope.revision } : {}),
      },
    )
    if (!indexWrite.ok) {
      warnings.push("Backup written but the backup index update failed.")
    }
    for (const prunedRecord of pruned) {
      try {
        await this.ctx.storage.remove(this.key(`backup/${prunedRecord.backupID}`))
      } catch (error) {
        warnings.push(`Could not prune backup ${prunedRecord.backupID}: ${describeError(error)}`)
      }
    }

    return { ok: true, backupKey, errors, warnings }
  }

  async scanProject(): Promise<ProjectScanResult> {
    const entries: ProjectScanEntry[] = []
    const health: StorageHealthRecord[] = []
    let cursor: string | undefined
    let truncated = false

    while (true) {
      const page = await this.ctx.storage.scan({
        prefix: this.prefix,
        limit: 200,
        ...(cursor ? { after: cursor } : {}),
      })
      for (const entry of page.entries) {
        if (entries.length >= MAX_SCAN_ENTRIES) {
          truncated = true
          break
        }
        const suffix = entry.key.slice(this.prefix.length)
        const parsed = parseStorageSuffix(suffix)
        entries.push({ key: entry.key, suffix, kind: parsed.kind, raw: entry.value })

        const shape = validateEnvelopeShape(entry.value)
        if (!shape.ok) {
          health.push({ key: entry.key, kind: parsed.kind, status: "corrupted", message: shape.message })
        } else if (shape.envelope.projectKey !== this.project.projectKey) {
          health.push({
            key: entry.key,
            kind: parsed.kind,
            status: "foreign-project",
            schemaVersion: shape.envelope.schemaVersion,
            message: `Record belongs to ${shape.envelope.projectKey}.`,
          })
        } else if (parsed.kind !== "unknown" && shape.envelope.schemaVersion > maxSchemaVersionForKind(parsed.kind)) {
          health.push({
            key: entry.key,
            kind: parsed.kind,
            status: "unsupported",
            schemaVersion: shape.envelope.schemaVersion,
            message: "Record schema is newer than this plugin supports.",
          })
        } else {
          health.push({
            key: entry.key,
            kind: parsed.kind,
            status: "ok",
            schemaVersion: shape.envelope.schemaVersion,
          })
        }
      }
      if (truncated || !page.next) break
      cursor = page.next
    }

    return { entries, health, truncated }
  }

  async readMeta(): Promise<StorageReadResult<ProjectMetaRecord>> {
    return this.readRecord("meta", "meta", PROJECT_META_SCHEMA_VERSION, validateProjectMetaRecord)
  }

  async ensureMeta(now: string): Promise<StorageWriteResult> {
    const existing = await this.readMeta()
    if (existing.ok) {
      return { ok: true, key: existing.key, revision: existing.envelope.revision, errors: [], warnings: [] }
    }
    if (existing.reason !== "missing") {
      return { ok: false, key: existing.key, errors: [`Cannot initialise project metadata: ${existing.message}`], warnings: [] }
    }
    return this.writeRecord("meta", "meta", "meta", PROJECT_META_SCHEMA_VERSION, createProjectMeta(this.project, now), {
      backup: false,
      now,
    })
  }

  async readTask(taskID: string): Promise<StorageReadResult<AutoDevTask>> {
    return this.readRecord(
      `task/${taskID}`,
      taskID,
      TASK_RECORD_SCHEMA_VERSION,
      validateTaskRecord,
      TASK_MIGRATIONS,
    )
  }

  async writeTask(task: AutoDevTask, options: StorageWriteOptions = {}): Promise<StorageWriteResult> {
    return this.writeRecord(
      `task/${task.taskID}`,
      "task",
      task.taskID,
      TASK_RECORD_SCHEMA_VERSION,
      task,
      options,
    )
  }

  async readCheckpoints(taskID: string): Promise<StorageReadResult<CheckpointCollection>> {
    return this.readRecord(
      `task/${taskID}/checkpoints`,
      taskID,
      CHECKPOINT_SCHEMA_VERSION,
      validateCheckpointCollection,
      CHECKPOINT_MIGRATIONS,
    )
  }

  async writeCheckpoints(
    collection: CheckpointCollection,
    options: StorageWriteOptions = {},
  ): Promise<StorageWriteResult> {
    return this.writeRecord(
      `task/${collection.taskID}/checkpoints`,
      "checkpoints",
      collection.taskID,
      CHECKPOINT_SCHEMA_VERSION,
      collection,
      options,
    )
  }

  async readHistory(taskID: string): Promise<StorageReadResult<TaskHistory>> {
    return this.readRecord(
      `task/${taskID}/history`,
      taskID,
      TASK_EVENT_SCHEMA_VERSION,
      validateTaskHistory,
    )
  }

  async writeHistory(history: TaskHistory, options: StorageWriteOptions = {}): Promise<StorageWriteResult> {
    return this.writeRecord(
      `task/${history.taskID}/history`,
      "history",
      history.taskID,
      TASK_EVENT_SCHEMA_VERSION,
      history,
      options,
    )
  }

  async readWorkflowRun(taskID: string): Promise<StorageReadResult<WorkflowRunRecord>> {
    return this.readRecord(
      `task/${taskID}/workflow`,
      taskID,
      WORKFLOW_RUN_SCHEMA_VERSION,
      validateWorkflowRunRecord,
      WORKFLOW_RUN_MIGRATIONS,
    )
  }

  async writeWorkflowRun(
    run: WorkflowRunRecord,
    options: StorageWriteOptions = {},
  ): Promise<StorageWriteResult> {
    return this.writeRecord(
      `task/${run.taskID}/workflow`,
      "workflow",
      run.taskID,
      WORKFLOW_RUN_SCHEMA_VERSION,
      run,
      options,
    )
  }

  async readEventLedger(eventKey: string): Promise<StorageReadResult<EventLedgerRecord>> {
    return this.readRecord(
      `event-ledger/${eventKey}`,
      eventKey,
      EVENT_LEDGER_SCHEMA_VERSION,
      validateEventLedgerRecord,
    )
  }

  async writeEventLedger(
    record: EventLedgerRecord,
    options: StorageWriteOptions = {},
  ): Promise<StorageWriteResult> {
    return this.writeRecord(
      `event-ledger/${record.eventKey}`,
      "event-ledger",
      record.eventKey,
      EVENT_LEDGER_SCHEMA_VERSION,
      record,
      options,
    )
  }

  async readCommitJournal(
    taskID: string,
    commitKey: string,
  ): Promise<StorageReadResult<StageCommitJournal>> {
    return this.readRecord(
      `task/${taskID}/commit-journal/${commitKey}`,
      commitKey,
      STAGE_COMMIT_JOURNAL_SCHEMA_VERSION,
      validateStageCommitJournal,
    )
  }

  async writeCommitJournal(
    journal: StageCommitJournal,
    options: StorageWriteOptions = {},
  ): Promise<StorageWriteResult> {
    return this.writeRecord(
      `task/${journal.identity.taskID}/commit-journal/${journal.commitKey}`,
      "commit-journal",
      journal.commitKey,
      STAGE_COMMIT_JOURNAL_SCHEMA_VERSION,
      journal,
      options,
    )
  }

  async readMemory(): Promise<StorageReadResult<ProjectMemory>> {
    return this.readRecord("memory", "memory", PROJECT_MEMORY_SCHEMA_VERSION, validateProjectMemory)
  }

  async writeMemory(memory: ProjectMemory, options: StorageWriteOptions = {}): Promise<StorageWriteResult> {
    return this.writeRecord(
      "memory",
      "memory",
      "memory",
      PROJECT_MEMORY_SCHEMA_VERSION,
      memory,
      options,
    )
  }

  async readBackupIndex(): Promise<StorageReadResult<BackupIndex>> {
    return this.readRecord("backup-index", "backup-index", 1, validateBackupIndex)
  }

  async readLock(): Promise<StorageReadResult<ProjectLock>> {
    return this.readRecord("lock", "lock", 1, validateProjectLock)
  }

  async writeLock(lock: ProjectLock, options: StorageWriteOptions = {}): Promise<StorageWriteResult> {
    return this.writeRecord("lock", "lock", "lock", 1, lock, options)
  }

  async readAllTasks(): Promise<{
    tasks: readonly AutoDevTask[]
    failures: readonly { taskID: string; reason: string; message: string }[]
    truncated: boolean
  }> {
    const scan = await this.scanProject()
    const tasks: AutoDevTask[] = []
    const failures: { taskID: string; reason: string; message: string }[] = []

    for (const entry of scan.entries) {
      if (entry.kind !== "task") continue
      const taskID = entry.suffix.split("/")[1] ?? "<unknown>"
      const decoded = this.decodeRecord(
        entry.raw,
        entry.key,
        taskID,
        TASK_RECORD_SCHEMA_VERSION,
        validateTaskRecord,
        TASK_MIGRATIONS,
      )
      if (decoded.ok) tasks.push(decoded.envelope.data)
      else failures.push({ taskID, reason: decoded.reason, message: decoded.message })
    }

    return { tasks, failures, truncated: scan.truncated }
  }
}

function validateProjectIdentity(value: unknown): ValidationOutcome<ProjectIdentity> {
  const errors: string[] = []
  if (!isRecord(value)) {
    return { valid: false, errors: ["project must be an object."], warnings: [] }
  }
  if (value["projectID"] !== null && !isNonEmptyString(value["projectID"])) {
    errors.push("project.projectID must be a string or null.")
  }
  if (!isNonEmptyString(value["projectKey"])) errors.push("project.projectKey is required.")
  if (!isNonEmptyString(value["canonicalPath"])) errors.push("project.canonicalPath is required.")
  if (!isNonEmptyString(value["displayPath"])) errors.push("project.displayPath is required.")

  return {
    valid: errors.length === 0,
    data: errors.length === 0 ? (value as unknown as ProjectIdentity) : undefined,
    errors,
    warnings: [],
  }
}

function validateEvidenceItem(value: unknown, path: string): string[] {
  if (!isRecord(value)) return [`${path} must be an object.`]
  const errors: string[] = []
  const kinds = ["command", "test", "file", "diff", "log", "note"]
  if (typeof value["kind"] !== "string" || !kinds.includes(value["kind"])) {
    errors.push(`${path}.kind must be one of: ${kinds.join(", ")}.`)
  }
  if (!isNonEmptyString(value["summary"])) errors.push(`${path}.summary is required.`)
  if (value["reference"] !== undefined && typeof value["reference"] !== "string") {
    errors.push(`${path}.reference must be a string when present.`)
  }
  return errors
}

function validatePlanStep(value: unknown, index: number): string[] {
  if (!isRecord(value)) return [`implementationPlan[${index}] must be an object.`]
  const errors: string[] = []
  const statuses = ["pending", "in_progress", "completed", "failed", "blocked", "skipped"]
  if (!isNonEmptyString(value["id"])) errors.push(`implementationPlan[${index}].id is required.`)
  if (!isNonEmptyString(value["description"])) {
    errors.push(`implementationPlan[${index}].description is required.`)
  }
  if (typeof value["owner"] !== "string" || !KNOWN_AGENT_ROLES.has(value["owner"])) {
    errors.push(`implementationPlan[${index}].owner must be a known AutoDev role.`)
  }
  if (typeof value["status"] !== "string" || !statuses.includes(value["status"])) {
    errors.push(`implementationPlan[${index}].status is invalid.`)
  }
  if (!isStringArray(value["acceptanceCriteria"])) {
    errors.push(`implementationPlan[${index}].acceptanceCriteria must be a string array.`)
  }
  return errors
}

function validateWorkItem(value: unknown, path: string): string[] {
  if (!isRecord(value)) return [`${path} must be an object.`]
  const errors: string[] = []
  const statuses = ["pending", "in_progress", "completed", "failed", "blocked"]
  if (!isNonEmptyString(value["id"])) errors.push(`${path}.id is required.`)
  if (!isNonEmptyString(value["description"])) errors.push(`${path}.description is required.`)
  if (typeof value["status"] !== "string" || !statuses.includes(value["status"])) {
    errors.push(`${path}.status is invalid.`)
  }
  if (!Array.isArray(value["evidence"])) {
    errors.push(`${path}.evidence must be an array.`)
  } else {
    value["evidence"].forEach((item, index) => errors.push(...validateEvidenceItem(item, `${path}.evidence[${index}]`)))
  }
  return errors
}

function validateBlocker(value: unknown, index: number): string[] {
  if (!isRecord(value)) return [`blockers[${index}] must be an object.`]
  const errors: string[] = []
  if (!isNonEmptyString(value["id"])) errors.push(`blockers[${index}].id is required.`)
  if (!isNonEmptyString(value["reason"])) errors.push(`blockers[${index}].reason is required.`)
  if (!isNonEmptyString(value["source"])) errors.push(`blockers[${index}].source is required.`)
  if (!isValidDateString(value["createdAt"])) errors.push(`blockers[${index}].createdAt is invalid.`)
  if (value["resolvedAt"] !== undefined && !isValidDateString(value["resolvedAt"])) {
    errors.push(`blockers[${index}].resolvedAt is invalid.`)
  }
  return errors
}

function validateTestResult(value: unknown, index: number): string[] {
  if (!isRecord(value)) return [`testResults[${index}] must be an object.`]
  const errors: string[] = []
  const statuses = ["passed", "failed", "blocked", "not_run"]
  if (!isNonEmptyString(value["id"])) errors.push(`testResults[${index}].id is required.`)
  if (!isNonEmptyString(value["command"])) errors.push(`testResults[${index}].command is required.`)
  if (typeof value["status"] !== "string" || !statuses.includes(value["status"])) {
    errors.push(`testResults[${index}].status is invalid.`)
  }
  if (value["exitCode"] !== undefined && typeof value["exitCode"] !== "number") {
    errors.push(`testResults[${index}].exitCode must be a number when present.`)
  }
  if (!isNonEmptyString(value["summary"])) errors.push(`testResults[${index}].summary is required.`)
  if (!Array.isArray(value["evidence"])) {
    errors.push(`testResults[${index}].evidence must be an array.`)
  }
  if (!isValidDateString(value["timestamp"])) errors.push(`testResults[${index}].timestamp is invalid.`)
  return errors
}

function validateTaskRecord(value: unknown): ValidationOutcome<AutoDevTask> {
  const errors: string[] = []
  const warnings: string[] = []
  if (!isRecord(value)) {
    return { valid: false, errors: ["Task record must be an object."], warnings }
  }

  if (value["schemaVersion"] !== TASK_RECORD_SCHEMA_VERSION) {
    errors.push(`schemaVersion must be ${TASK_RECORD_SCHEMA_VERSION}.`)
  }
  const taskID = value["taskID"]
  if (!isNonEmptyString(taskID) || !/^task_[A-Za-z0-9_-]{6,80}$/.test(taskID)) {
    errors.push("taskID must look like task_<alphanumeric>.")
  }
  const projectValidation = validateProjectIdentity(value["project"])
  if (!projectValidation.valid) errors.push(...projectValidation.errors)

  const request = value["originalRequest"]
  if (!isNonEmptyString(request)) errors.push("originalRequest is required.")
  else if (request.length > MAX_TASK_REQUEST_LENGTH) {
    errors.push(`originalRequest exceeds ${MAX_TASK_REQUEST_LENGTH} characters.`)
  }
  if (!isNonEmptyString(value["requestFingerprint"])) {
    errors.push("requestFingerprint is required.")
  } else if (isNonEmptyString(request) && value["requestFingerprint"] !== requestFingerprint(request)) {
    errors.push("requestFingerprint does not match originalRequest.")
  }

  if (typeof value["intent"] !== "string" || !INTENT_CATEGORIES.includes(value["intent"] as AutoDevIntent)) {
    errors.push("intent is invalid.")
  }
  if (
    typeof value["intentConfidence"] !== "number" ||
    value["intentConfidence"] < 0 ||
    value["intentConfidence"] > 1
  ) {
    errors.push("intentConfidence must be between 0 and 1.")
  }
  if (typeof value["workflow"] !== "string" || !WORKFLOW_ROUTE_KINDS.includes(value["workflow"] as WorkflowRouteKind)) {
    errors.push("workflow is invalid.")
  }
  if (typeof value["status"] !== "string" || !TASK_STATUSES.includes(value["status"] as AutoDevTaskStatus)) {
    errors.push("status is invalid.")
  }
  if (typeof value["stage"] !== "string" || !TASK_STAGES.includes(value["stage"] as TaskStage)) {
    errors.push("stage is invalid.")
  }
  if (value["currentSpecialist"] !== null && (typeof value["currentSpecialist"] !== "string" || !KNOWN_AGENT_ROLES.has(value["currentSpecialist"]))) {
    errors.push("currentSpecialist must be null or a known AutoDev role.")
  }
  if (!isStringArray(value["assignedAgents"]) || !value["assignedAgents"].every((role) => KNOWN_AGENT_ROLES.has(role))) {
    errors.push("assignedAgents must be an array of known AutoDev roles.")
  }
  if (!isNonEmptyString(value["description"])) errors.push("description is required.")

  if (!Array.isArray(value["implementationPlan"])) {
    errors.push("implementationPlan must be an array.")
  } else {
    value["implementationPlan"].forEach((step, index) => errors.push(...validatePlanStep(step, index)))
  }
  if (!isStringArray(value["acceptanceCriteria"])) errors.push("acceptanceCriteria must be a string array.")
  if (!isStringArray(value["dependencies"])) errors.push("dependencies must be a string array.")

  for (const field of ["completedWork", "pendingWork", "failedWork"] as const) {
    if (!Array.isArray(value[field])) {
      errors.push(`${field} must be an array.`)
    } else {
      value[field].forEach((item, index) => errors.push(...validateWorkItem(item, `${field}[${index}]`)))
    }
  }
  if (!Array.isArray(value["blockers"])) {
    errors.push("blockers must be an array.")
  } else {
    value["blockers"].forEach((item, index) => errors.push(...validateBlocker(item, index)))
  }
  if (!isStringArray(value["changedFiles"])) errors.push("changedFiles must be a string array.")
  if (!Array.isArray(value["testResults"])) {
    errors.push("testResults must be an array.")
  } else {
    value["testResults"].forEach((item, index) => errors.push(...validateTestResult(item, index)))
  }
  if (!Array.isArray(value["verificationEvidence"])) {
    errors.push("verificationEvidence must be an array.")
  } else {
    value["verificationEvidence"].forEach((item, index) =>
      errors.push(...validateEvidenceItem(item, `verificationEvidence[${index}]`)),
    )
  }
  if (!isStringArray(value["childSessionIDs"])) errors.push("childSessionIDs must be a string array.")
  if (value["stageCommits"] !== undefined) {
    if (!isRecord(value["stageCommits"])) {
      errors.push("stageCommits must be an object when present.")
    } else {
      for (const [stageID, entry] of Object.entries(value["stageCommits"])) {
        if (
          !isRecord(entry) ||
          typeof entry["attempt"] !== "number" ||
          !isNonEmptyString(entry["commitKey"])
        ) {
          errors.push(`stageCommits.${stageID} must contain attempt and commitKey.`)
        }
      }
    }
  }

  const createdAt = value["createdAt"]
  const updatedAt = value["updatedAt"]
  if (!isValidDateString(createdAt)) errors.push("createdAt is invalid.")
  if (!isValidDateString(updatedAt)) errors.push("updatedAt is invalid.")
  if (isValidDateString(createdAt) && isValidDateString(updatedAt) && Date.parse(updatedAt) < Date.parse(createdAt)) {
    errors.push("updatedAt cannot be earlier than createdAt.")
  }
  if (value["lastCheckpointID"] !== null && !isNonEmptyString(value["lastCheckpointID"])) {
    errors.push("lastCheckpointID must be a string or null.")
  }
  if (value["completedAt"] !== null && !isValidDateString(value["completedAt"])) {
    errors.push("completedAt must be a valid ISO date or null.")
  }

  const status = value["status"] as AutoDevTaskStatus
  if ((status === "COMPLETED" || status === "CANCELLED") && value["completedAt"] === null) {
    errors.push(`A ${status} task needs completedAt.`)
  }
  if (status === "COMPLETED" && Array.isArray(value["verificationEvidence"]) && value["verificationEvidence"].length === 0) {
    errors.push("A COMPLETED task needs verification evidence.")
  }
  if (status === "BLOCKED" && Array.isArray(value["blockers"])) {
    const unresolved = (value["blockers"] as unknown[]).filter(
      (blocker) => isRecord(blocker) && blocker["resolvedAt"] === undefined,
    )
    if (unresolved.length === 0) errors.push("A BLOCKED task needs at least one unresolved blocker.")
  }
  if (status !== "BLOCKED" && Array.isArray(value["blockers"])) {
    const unresolved = (value["blockers"] as unknown[]).filter(
      (blocker) => isRecord(blocker) && blocker["resolvedAt"] === undefined,
    )
    if (unresolved.length > 0) warnings.push("The task has unresolved blockers but is not BLOCKED.")
  }

  return {
    valid: errors.length === 0,
    data: errors.length === 0 ? (value as unknown as AutoDevTask) : undefined,
    errors,
    warnings,
  }
}

function validateCheckpoint(value: unknown, projectKey: string): CheckpointValidation {
  const errors: string[] = []
  const warnings: string[] = []
  if (!isRecord(value)) {
    return { valid: false, errors: ["Checkpoint must be an object."], warnings }
  }
  if (value["schemaVersion"] !== CHECKPOINT_SCHEMA_VERSION) {
    errors.push(`schemaVersion must be ${CHECKPOINT_SCHEMA_VERSION}.`)
  }
  if (!isNonEmptyString(value["checkpointID"])) errors.push("checkpointID is required.")
  if (!isNonEmptyString(value["taskID"])) errors.push("taskID is required.")
  if (value["projectKey"] !== projectKey) errors.push("Checkpoint projectKey does not match this project.")
  if (typeof value["stage"] !== "string" || !TASK_STAGES.includes(value["stage"] as TaskStage)) {
    errors.push("stage is invalid.")
  }
  if (typeof value["status"] !== "string" || !TASK_STATUSES.includes(value["status"] as AutoDevTaskStatus)) {
    errors.push("status is invalid.")
  }
  if (!isStringArray(value["completedOperations"])) errors.push("completedOperations must be a string array.")
  if (!isStringArray(value["pendingOperations"])) errors.push("pendingOperations must be a string array.")
  if (!Array.isArray(value["agentResults"])) errors.push("agentResults must be an array.")
  if (!isStringArray(value["dependencies"])) errors.push("dependencies must be a string array.")
  if (!isStringArray(value["filesChanged"])) errors.push("filesChanged must be a string array.")
  if (!Array.isArray(value["verificationEvidence"])) {
    errors.push("verificationEvidence must be an array.")
  }
  if (!isValidDateString(value["createdAt"])) errors.push("createdAt is invalid.")
  if (!isNonEmptyString(value["reason"])) errors.push("reason is required.")
  if (value["valid"] !== true) errors.push("Checkpoint is marked invalid.")

  if (value["status"] === "COMPLETED" && Array.isArray(value["verificationEvidence"]) && value["verificationEvidence"].length === 0) {
    errors.push("A COMPLETED checkpoint needs verification evidence.")
  }
  if (Array.isArray(value["pendingOperations"]) && value["pendingOperations"].length > 0 && value["status"] === "COMPLETED") {
    warnings.push("Checkpoint is COMPLETED but still lists pending operations.")
  }
  if (value["completedStageIDs"] !== undefined && !isStringArray(value["completedStageIDs"])) {
    errors.push("completedStageIDs must be a string array.")
  }
  if (value["stageArtifacts"] !== undefined && !isRecord(value["stageArtifacts"])) {
    errors.push("stageArtifacts must be an object.")
  }
  if (value["pendingSessionIDs"] !== undefined && !isStringArray(value["pendingSessionIDs"])) {
    errors.push("pendingSessionIDs must be a string array.")
  }
  if (value["retryCounts"] !== undefined) {
    if (!isRecord(value["retryCounts"]) || Object.values(value["retryCounts"]).some((count) => typeof count !== "number")) {
      errors.push("retryCounts must be an object of numbers.")
    }
  }
  if (value["blockers"] !== undefined && !Array.isArray(value["blockers"])) {
    errors.push("blockers must be an array.")
  }
  if (value["lastFailure"] !== undefined && value["lastFailure"] !== null) {
    errors.push(...validateFailureRecord(value["lastFailure"], 0))
  }
  if (value["resumeInstructions"] !== undefined && typeof value["resumeInstructions"] !== "string") {
    errors.push("resumeInstructions must be a string.")
  }
  if (value["projectNamespace"] !== undefined && typeof value["projectNamespace"] !== "string") {
    errors.push("projectNamespace must be a string.")
  }
  if (value["commitKey"] !== undefined && !isNonEmptyString(value["commitKey"])) {
    errors.push("commitKey must be a non-empty string when present.")
  }
  if (value["fileOwnership"] !== undefined) {
    if (!Array.isArray(value["fileOwnership"])) {
      errors.push("fileOwnership must be an array.")
    } else {
      value["fileOwnership"].forEach((item, index) => {
        if (!isRecord(item) || !isNonEmptyString(item["taskID"]) || !isStringArray(item["files"])) {
          errors.push(`fileOwnership[${index}] must contain taskID and a files string array.`)
        }
      })
    }
  }

  return { valid: errors.length === 0, errors, warnings }
}

function validateCheckpointCollection(value: unknown): ValidationOutcome<CheckpointCollection> {
  const errors: string[] = []
  const warnings: string[] = []
  if (!isRecord(value)) return { valid: false, errors: ["Checkpoint collection must be an object."], warnings }
  if (value["schemaVersion"] !== CHECKPOINT_SCHEMA_VERSION) errors.push("schemaVersion is invalid.")
  if (!isNonEmptyString(value["taskID"])) errors.push("taskID is required.")
  if (!isNonEmptyString(value["projectKey"])) errors.push("projectKey is required.")
  if (!Array.isArray(value["checkpoints"])) {
    errors.push("checkpoints must be an array.")
  } else {
    value["checkpoints"].forEach((checkpoint, index) => {
      const validation = validateCheckpoint(checkpoint, isNonEmptyString(value["projectKey"]) ? value["projectKey"] : "")
      errors.push(...validation.errors.map((error) => `checkpoints[${index}]: ${error}`))
      warnings.push(...validation.warnings.map((warning) => `checkpoints[${index}]: ${warning}`))
    })
  }
  if (!isStringArray(value["prunedCheckpointIDs"])) errors.push("prunedCheckpointIDs must be a string array.")
  if (!isValidDateString(value["updatedAt"])) errors.push("updatedAt is invalid.")

  return {
    valid: errors.length === 0,
    data: errors.length === 0 ? (value as unknown as CheckpointCollection) : undefined,
    errors,
    warnings,
  }
}

function validateTaskEvent(value: unknown, index: number): string[] {
  if (!isRecord(value)) return [`events[${index}] must be an object.`]
  const errors: string[] = []
  if (value["schemaVersion"] !== TASK_EVENT_SCHEMA_VERSION) errors.push(`events[${index}].schemaVersion is invalid.`)
  if (!isNonEmptyString(value["eventID"])) errors.push(`events[${index}].eventID is required.`)
  if (!isNonEmptyString(value["taskID"])) errors.push(`events[${index}].taskID is required.`)
  if (!isNonEmptyString(value["projectKey"])) errors.push(`events[${index}].projectKey is required.`)
  if (!isNonEmptyString(value["type"])) errors.push(`events[${index}].type is required.`)
  if (!isValidDateString(value["timestamp"])) errors.push(`events[${index}].timestamp is invalid.`)
  if (!isNonEmptyString(value["source"])) errors.push(`events[${index}].source is required.`)
  if (!isRecord(value["metadata"])) errors.push(`events[${index}].metadata must be an object.`)
  return errors
}

function validateTaskHistory(value: unknown): ValidationOutcome<TaskHistory> {
  const errors: string[] = []
  const warnings: string[] = []
  if (!isRecord(value)) return { valid: false, errors: ["Task history must be an object."], warnings }
  if (value["schemaVersion"] !== TASK_EVENT_SCHEMA_VERSION) errors.push("schemaVersion is invalid.")
  if (!isNonEmptyString(value["taskID"])) errors.push("taskID is required.")
  if (!isNonEmptyString(value["projectKey"])) errors.push("projectKey is required.")
  if (!Array.isArray(value["events"])) {
    errors.push("events must be an array.")
  } else {
    value["events"].forEach((event, index) => errors.push(...validateTaskEvent(event, index)))
  }
  if (typeof value["prunedEventCount"] !== "number" || value["prunedEventCount"] < 0) {
    errors.push("prunedEventCount must be a non-negative number.")
  }
  if (!isValidDateString(value["updatedAt"])) errors.push("updatedAt is invalid.")

  return {
    valid: errors.length === 0,
    data: errors.length === 0 ? (value as unknown as TaskHistory) : undefined,
    errors,
    warnings,
  }
}

function validateMemoryEntry(value: unknown, index: number): string[] {
  if (!isRecord(value)) return [`entries[${index}] must be an object.`]
  const errors: string[] = []
  if (!isNonEmptyString(value["entryID"])) errors.push(`entries[${index}].entryID is required.`)
  if (typeof value["category"] !== "string" || !MEMORY_CATEGORIES.includes(value["category"] as MemoryCategory)) {
    errors.push(`entries[${index}].category is invalid.`)
  }
  if (!isNonEmptyString(value["key"])) errors.push(`entries[${index}].key is required.`)
  if (!isNonEmptyString(value["value"])) errors.push(`entries[${index}].value is required.`)
  if (!isNonEmptyString(value["source"])) errors.push(`entries[${index}].source is required.`)
  if (typeof value["confidence"] !== "number" || value["confidence"] < 0 || value["confidence"] > 1) {
    errors.push(`entries[${index}].confidence must be between 0 and 1.`)
  }
  if (typeof value["verification"] !== "string" || !MEMORY_VERIFICATIONS.includes(value["verification"] as MemoryVerification)) {
    errors.push(`entries[${index}].verification is invalid.`)
  }
  if (value["verification"] === "verified" && !isNonEmptyString(value["evidenceReference"])) {
    errors.push(`entries[${index}] is verified but has no evidenceReference.`)
  }
  if (!isValidDateString(value["createdAt"])) errors.push(`entries[${index}].createdAt is invalid.`)
  if (!isValidDateString(value["updatedAt"])) errors.push(`entries[${index}].updatedAt is invalid.`)
  return errors
}

function validateProjectMemory(value: unknown): ValidationOutcome<ProjectMemory> {
  const errors: string[] = []
  const warnings: string[] = []
  if (!isRecord(value)) return { valid: false, errors: ["Project memory must be an object."], warnings }
  if (value["schemaVersion"] !== PROJECT_MEMORY_SCHEMA_VERSION) errors.push("schemaVersion is invalid.")
  const project = validateProjectIdentity(value["project"])
  if (!project.valid) errors.push(...project.errors)
  if (!Array.isArray(value["entries"])) {
    errors.push("entries must be an array.")
  } else {
    value["entries"].forEach((entry, index) => errors.push(...validateMemoryEntry(entry, index)))
  }
  if (!isValidDateString(value["updatedAt"])) errors.push("updatedAt is invalid.")

  return {
    valid: errors.length === 0,
    data: errors.length === 0 ? (value as unknown as ProjectMemory) : undefined,
    errors,
    warnings,
  }
}

function validateBackupRecord(value: unknown, index: number): string[] {
  if (!isRecord(value)) return [`backups[${index}] must be an object.`]
  const errors: string[] = []
  for (const field of ["backupID", "createdAt", "reason", "sourceKey", "recordID", "kind", "checksum"] as const) {
    if (!isNonEmptyString(value[field])) errors.push(`backups[${index}].${field} is required.`)
  }
  if (typeof value["schemaVersion"] !== "number") errors.push(`backups[${index}].schemaVersion is invalid.`)
  if (typeof value["sizeBytes"] !== "number" || value["sizeBytes"] < 0) {
    errors.push(`backups[${index}].sizeBytes is invalid.`)
  }
  return errors
}

function validateBackupIndex(value: unknown): ValidationOutcome<BackupIndex> {
  const errors: string[] = []
  const warnings: string[] = []
  if (!isRecord(value)) return { valid: false, errors: ["Backup index must be an object."], warnings }
  if (value["schemaVersion"] !== 1) errors.push("schemaVersion is invalid.")
  if (!isNonEmptyString(value["projectKey"])) errors.push("projectKey is required.")
  if (!Array.isArray(value["backups"])) {
    errors.push("backups must be an array.")
  } else {
    value["backups"].forEach((record, index) => errors.push(...validateBackupRecord(record, index)))
  }
  if (!isStringArray(value["prunedBackupIDs"])) errors.push("prunedBackupIDs must be a string array.")
  if (!isValidDateString(value["updatedAt"])) errors.push("updatedAt is invalid.")

  return {
    valid: errors.length === 0,
    data: errors.length === 0 ? (value as unknown as BackupIndex) : undefined,
    errors,
    warnings,
  }
}

function validateProjectLock(value: unknown): ValidationOutcome<ProjectLock> {
  const errors: string[] = []
  if (!isRecord(value)) return { valid: false, errors: ["Lock record must be an object."], warnings: [] }
  if (!isNonEmptyString(value["lockID"])) errors.push("lockID is required.")
  if (!isNonEmptyString(value["projectKey"])) errors.push("projectKey is required.")
  if (value["taskID"] !== null && !isNonEmptyString(value["taskID"])) errors.push("taskID must be a string or null.")
  if (!isNonEmptyString(value["owner"])) errors.push("owner is required.")
  if (!isValidDateString(value["acquiredAt"])) errors.push("acquiredAt is invalid.")
  if (!isValidDateString(value["heartbeatAt"])) errors.push("heartbeatAt is invalid.")
  if (!isValidDateString(value["expiresAt"])) errors.push("expiresAt is invalid.")
  if (
    isValidDateString(value["acquiredAt"]) &&
    isValidDateString(value["expiresAt"]) &&
    Date.parse(value["expiresAt"]) <= Date.parse(value["acquiredAt"])
  ) {
    errors.push("expiresAt must be later than acquiredAt.")
  }

  return {
    valid: errors.length === 0,
    data: errors.length === 0 ? (value as unknown as ProjectLock) : undefined,
    errors,
    warnings: [],
  }
}

function validateProjectMetaRecord(value: unknown): ValidationOutcome<ProjectMetaRecord> {
  const errors: string[] = []
  const warnings: string[] = []
  if (!isRecord(value)) return { valid: false, errors: ["Project metadata must be an object."], warnings }
  if (value["schemaVersion"] !== PROJECT_META_SCHEMA_VERSION) errors.push("schemaVersion is invalid.")
  const project = validateProjectIdentity(value["project"])
  if (!project.valid) errors.push(...project.errors)
  if (!isNonEmptyString(value["pluginVersion"])) errors.push("pluginVersion is required.")
  if (!isValidDateString(value["createdAt"])) errors.push("createdAt is invalid.")
  if (!isValidDateString(value["updatedAt"])) errors.push("updatedAt is invalid.")
  if (!isRecord(value["schemaVersions"])) errors.push("schemaVersions is required.")
  if (!Array.isArray(value["migrationHistory"])) errors.push("migrationHistory must be an array.")

  return {
    valid: errors.length === 0,
    data: errors.length === 0 ? (value as unknown as ProjectMetaRecord) : undefined,
    errors,
    warnings,
  }
}

function validateFailureRecord(value: unknown, index: number): string[] {
  if (!isRecord(value)) return [`failures[${index}] must be an object.`]
  const errors: string[] = []
  const categories = [
    "PROVIDER_RATE_LIMIT",
    "PROVIDER_UNAVAILABLE",
    "PROVIDER_AUTHENTICATION",
    "PROVIDER_PERMISSION",
    "NETWORK_FAILURE",
    "CONTEXT_LIMIT",
    "SPECIALIST_STEP_LIMIT",
    "SPECIALIST_TIMEOUT",
    "SPECIALIST_INTERRUPTED",
    "INVALID_STRUCTURED_RESULT",
    "MISSING_EVIDENCE",
    "ARTIFACT_VALIDATION_FAILURE",
    "FILE_OWNERSHIP_VIOLATION",
    "LOCK_CONFLICT",
    "CHECKPOINT_CORRUPTION",
    "UNSUPPORTED_CAPABILITY",
    "UNKNOWN_FAILURE",
  ]
  if (!isNonEmptyString(value["failureID"])) errors.push(`failures[${index}].failureID is required.`)
  if (typeof value["category"] !== "string" || !categories.includes(value["category"])) {
    errors.push(`failures[${index}].category is invalid.`)
  }
  if (!isNonEmptyString(value["taskID"])) errors.push(`failures[${index}].taskID is required.`)
  if (typeof value["attempt"] !== "number") errors.push(`failures[${index}].attempt must be a number.`)
  if (!isValidDateString(value["timestamp"])) errors.push(`failures[${index}].timestamp is invalid.`)
  if (!isNonEmptyString(value["message"])) errors.push(`failures[${index}].message is required.`)
  if (!isNonEmptyString(value["signature"])) errors.push(`failures[${index}].signature is required.`)
  if (!isRecord(value["diagnostics"])) errors.push(`failures[${index}].diagnostics must be an object.`)
  if (!isRecord(value["recovery"])) {
    errors.push(`failures[${index}].recovery must be an object.`)
  } else {
    const recovery = value["recovery"]
    if (!isNonEmptyString(recovery["strategy"])) errors.push(`failures[${index}].recovery.strategy is required.`)
    if (typeof recovery["attempted"] !== "boolean") errors.push(`failures[${index}].recovery.attempted must be a boolean.`)
    if (typeof recovery["succeeded"] !== "boolean") errors.push(`failures[${index}].recovery.succeeded must be a boolean.`)
  }
  return errors
}

function validateStageCommitJournal(value: unknown): ValidationOutcome<StageCommitJournal> {
  const errors: string[] = []
  const warnings: string[] = []
  if (!isRecord(value)) {
    return { valid: false, errors: ["Stage commit journal must be an object."], warnings }
  }
  if (value["schemaVersion"] !== STAGE_COMMIT_JOURNAL_SCHEMA_VERSION) {
    errors.push("schemaVersion is invalid.")
  }
  if (!isNonEmptyString(value["commitKey"])) errors.push("commitKey is required.")
  if (!isNonEmptyString(value["instanceID"])) errors.push("instanceID is required.")
  const phases = [
    "PREPARED",
    "RUN_PERSISTED",
    "TASK_PROJECTED",
    "CHECKPOINT_PERSISTED",
    "COMMITTED",
    "FAILED",
    "REQUIRES_REVIEW",
  ]
  if (typeof value["phase"] !== "string" || !phases.includes(value["phase"])) {
    errors.push("phase is invalid.")
  }
  if (!isValidDateString(value["createdAt"])) errors.push("createdAt is invalid.")
  if (!isValidDateString(value["updatedAt"])) errors.push("updatedAt is invalid.")
  if (!isRecord(value["identity"])) {
    errors.push("identity is required.")
  } else {
    const identity = value["identity"]
    for (const field of ["taskID", "runID", "stageID", "sessionID"] as const) {
      if (!isNonEmptyString(identity[field])) errors.push(`identity.${field} is required.`)
    }
    if (typeof identity["attempt"] !== "number" || identity["attempt"] < 1) {
      errors.push("identity.attempt must be a positive number.")
    }
  }
  const resultStatus = value["resultStatus"]
  if (
    resultStatus !== "completed" &&
    resultStatus !== "failed" &&
    resultStatus !== "blocked" &&
    resultStatus !== "skipped"
  ) {
    errors.push("resultStatus is invalid.")
  }
  if (typeof value["resultSummary"] !== "string") errors.push("resultSummary must be a string.")
  if (!isStringArray(value["notes"])) errors.push("notes must be a string array.")
  if (value["lastError"] !== undefined && typeof value["lastError"] !== "string") {
    errors.push("lastError must be a string when present.")
  }

  return {
    valid: errors.length === 0,
    data: errors.length === 0 ? (value as unknown as StageCommitJournal) : undefined,
    errors,
    warnings,
  }
}

function validateEventLedgerRecord(value: unknown): ValidationOutcome<EventLedgerRecord> {
  const errors: string[] = []
  const warnings: string[] = []
  if (!isRecord(value)) {
    return { valid: false, errors: ["Event ledger record must be an object."], warnings }
  }
  if (value["schemaVersion"] !== EVENT_LEDGER_SCHEMA_VERSION) {
    errors.push("schemaVersion is invalid.")
  }
  for (const field of [
    "eventKey",
    "eventID",
    "taskID",
    "runID",
    "stageID",
    "sessionID",
    "instanceID",
  ] as const) {
    if (!isNonEmptyString(value[field])) errors.push(`${field} is required.`)
  }
  if (typeof value["attempt"] !== "number" || value["attempt"] < 1) {
    errors.push("attempt must be a positive number.")
  }
  if (
    value["status"] !== "processing" &&
    value["status"] !== "processed" &&
    value["status"] !== "failed"
  ) {
    errors.push("status is invalid.")
  }
  if (typeof value["outcome"] !== "string") errors.push("outcome must be a string.")
  if (typeof value["reason"] !== "string") errors.push("reason must be a string.")
  if (typeof value["attempts"] !== "number" || value["attempts"] < 1) {
    errors.push("attempts must be a positive number.")
  }
  if (!isValidDateString(value["startedAt"])) errors.push("startedAt is invalid.")
  if (!isValidDateString(value["updatedAt"])) errors.push("updatedAt is invalid.")

  return {
    valid: errors.length === 0,
    data: errors.length === 0 ? (value as unknown as EventLedgerRecord) : undefined,
    errors,
    warnings,
  }
}

function validateWorkflowRunRecord(value: unknown): ValidationOutcome<WorkflowRunRecord> {  const errors: string[] = []
  const warnings: string[] = []
  if (!isRecord(value)) {
    return { valid: false, errors: ["Workflow run record must be an object."], warnings }
  }
  if (value["schemaVersion"] !== WORKFLOW_RUN_SCHEMA_VERSION) errors.push("schemaVersion is invalid.")
  if (!isNonEmptyString(value["runID"])) errors.push("runID is required.")
  if (!isNonEmptyString(value["taskID"])) errors.push("taskID is required.")
  if (!isNonEmptyString(value["projectKey"])) errors.push("projectKey is required.")
  if (typeof value["workflow"] !== "string" || !["builder", "testing", "error-fixer", "explain", "resume"].includes(value["workflow"])) {
    errors.push("workflow is invalid.")
  }
  const statuses = ["planned", "running", "paused", "blocked", "completed", "failed", "cancelled"]
  if (typeof value["status"] !== "string" || !statuses.includes(value["status"])) {
    errors.push("status is invalid.")
  }
  if (value["currentStageID"] !== null && !isNonEmptyString(value["currentStageID"])) {
    errors.push("currentStageID must be a string or null.")
  }
  if (!Array.isArray(value["stageResults"])) {
    errors.push("stageResults must be an array.")
  } else {
    value["stageResults"].forEach((item, index) => {
      if (!isRecord(item)) {
        errors.push(`stageResults[${index}] must be an object.`)
        return
      }
      if (!isNonEmptyString(item["stageID"])) errors.push(`stageResults[${index}].stageID is required.`)
      const resultStatuses = ["completed", "failed", "blocked", "skipped"]
      if (typeof item["status"] !== "string" || !resultStatuses.includes(item["status"])) {
        errors.push(`stageResults[${index}].status is invalid.`)
      }
      if (!isNonEmptyString(item["summary"])) errors.push(`stageResults[${index}].summary is required.`)
      if (!Array.isArray(item["evidence"])) errors.push(`stageResults[${index}].evidence must be an array.`)
      if (!isStringArray(item["filesAffected"])) {
        errors.push(`stageResults[${index}].filesAffected must be a string array.`)
      }
      if (!isRecord(item["artifacts"])) {
        errors.push(`stageResults[${index}].artifacts must be an object.`)
      }
      if (typeof item["attempts"] !== "number") errors.push(`stageResults[${index}].attempts must be a number.`)
      if (!isStringArray(item["errors"])) errors.push(`stageResults[${index}].errors must be a string array.`)
    })
  }
  if (value["orchestratorSessionID"] !== null && !isNonEmptyString(value["orchestratorSessionID"])) {
    errors.push("orchestratorSessionID must be a string or null.")
  }
  if (!isValidDateString(value["startedAt"])) errors.push("startedAt is invalid.")
  if (!isValidDateString(value["updatedAt"])) errors.push("updatedAt is invalid.")
  if (value["completedAt"] !== null && !isValidDateString(value["completedAt"])) {
    errors.push("completedAt is invalid.")
  }
  if (!isStringArray(value["errors"])) errors.push("errors must be a string array.")
  if (!Array.isArray(value["failures"])) {
    errors.push("failures must be an array.")
  } else {
    value["failures"].forEach((item, index) => errors.push(...validateFailureRecord(item, index)))
  }
  if (typeof value["waitingForProvider"] !== "boolean") {
    errors.push("waitingForProvider must be a boolean.")
  }
  if (typeof value["stepsUsed"] !== "number" || value["stepsUsed"] < 0) {
    errors.push("stepsUsed must be a non-negative number.")
  }

  return {
    valid: errors.length === 0,
    data: errors.length === 0 ? (value as unknown as WorkflowRunRecord) : undefined,
    errors,
    warnings,
  }
}

function createProjectMeta(project: ProjectIdentity, now: string): ProjectMetaRecord {
  return {
    schemaVersion: PROJECT_META_SCHEMA_VERSION,
    project,
    pluginVersion: PLUGIN_VERSION,
    createdAt: now,
    updatedAt: now,
    schemaVersions: {
      state: STATE_SCHEMA_VERSION,
      task: TASK_RECORD_SCHEMA_VERSION,
      checkpoint: CHECKPOINT_SCHEMA_VERSION,
      history: TASK_EVENT_SCHEMA_VERSION,
      memory: PROJECT_MEMORY_SCHEMA_VERSION,
      workflow: WORKFLOW_RUN_SCHEMA_VERSION,
    },
    migrationHistory: [],
  }
}

function legacyTaskStatus(value: unknown): AutoDevTaskStatus {
  if (typeof value !== "string") return "CREATED"
  const upper = value.toUpperCase() as AutoDevTaskStatus
  return TASK_STATUSES.includes(upper) ? upper : "CREATED"
}

const TASK_MIGRATIONS: readonly MigrationStep[] = [  {
    id: "task-v0-to-v1",
    fromVersion: 0,
    toVersion: 1,
    description: "Normalise legacy id/state fields into taskID/status and set schemaVersion.",
    migrate: (value) => {
      const next: Record<string, unknown> = { ...value, schemaVersion: 1 }
      if (!isNonEmptyString(next["taskID"]) && isNonEmptyString(next["id"])) {
        next["taskID"] = next["id"]
      }
      delete next["id"]
      if (!isNonEmptyString(next["status"]) && next["state"] !== undefined) {
        next["status"] = legacyTaskStatus(next["state"])
      }
      delete next["state"]
      if (next["project"] === undefined && isNonEmptyString(next["projectKey"])) {
        next["project"] = {
          projectID: null,
          projectKey: next["projectKey"],
          canonicalPath: isNonEmptyString(next["projectPath"]) ? next["projectPath"] : "<legacy-project>",
          displayPath: isNonEmptyString(next["projectPath"]) ? next["projectPath"] : "<legacy-project>",
        }
      }
      return next
    },
  },
]

function migrateCheckpointToV2(value: Record<string, unknown>): Record<string, unknown> {
  return {
    ...value,
    schemaVersion: 2,
    completedStageIDs: Array.isArray(value["completedStageIDs"]) ? value["completedStageIDs"] : [],
    stageArtifacts: isRecord(value["stageArtifacts"]) ? value["stageArtifacts"] : {},
    fileOwnership: Array.isArray(value["fileOwnership"]) ? value["fileOwnership"] : [],
    pendingSessionIDs: Array.isArray(value["pendingSessionIDs"]) ? value["pendingSessionIDs"] : [],
    retryCounts: isRecord(value["retryCounts"]) ? value["retryCounts"] : {},
    blockers: Array.isArray(value["blockers"]) ? value["blockers"] : [],
    lastFailure: value["lastFailure"] ?? null,
    resumeInstructions:
      typeof value["resumeInstructions"] === "string" ? value["resumeInstructions"] : "",
    projectNamespace:
      typeof value["projectNamespace"] === "string" ? value["projectNamespace"] : "",
  }
}

const CHECKPOINT_MIGRATIONS: readonly MigrationStep[] = [
  {
    id: "checkpoint-v1-to-v2",
    fromVersion: 1,
    toVersion: 2,
    description:
      "Add workflow identity, stage artifacts, ownership, pending sessions, retry counts, blockers and resume instructions.",
    migrate: (value) => ({
      ...migrateCheckpointToV2(value),
      checkpoints: Array.isArray(value["checkpoints"])
        ? value["checkpoints"].map((item) => (isRecord(item) ? migrateCheckpointToV2(item) : item))
        : [],
    }),
  },
]

const WORKFLOW_RUN_MIGRATIONS: readonly MigrationStep[] = [
  {
    id: "workflow-run-v1-to-v2",
    fromVersion: 1,
    toVersion: 2,
    description: "Add failure history and provider-wait state.",
    migrate: (value) => ({
      ...value,
      schemaVersion: 2,
      failures: Array.isArray(value["failures"]) ? value["failures"] : [],
      waitingForProvider: value["waitingForProvider"] === true,
    }),
  },
  {
    id: "workflow-run-v2-to-v3",
    fromVersion: 2,
    toVersion: 3,
    description: "Persist the cumulative workflow step count across resumes.",
    migrate: (value) => ({
      ...value,
      schemaVersion: 3,
      stepsUsed: typeof value["stepsUsed"] === "number" ? value["stepsUsed"] : 0,
    }),
  },
]

function applyMigrations(
  value: unknown,
  targetVersion: number,
  migrations: readonly MigrationStep[],
): MigrationOutcome<Record<string, unknown>> {
  if (!isRecord(value)) {
    return {
      ok: false,
      fromVersion: -1,
      toVersion: targetVersion,
      migrationsApplied: [],
      errors: ["Value is not an object and cannot be migrated."],
    }
  }

  const initialVersion = typeof value["schemaVersion"] === "number" ? value["schemaVersion"] : 0
  let current: Record<string, unknown> = { ...value }
  let version = initialVersion
  const applied: string[] = []

  if (version > targetVersion) {
    return {
      ok: false,
      fromVersion: initialVersion,
      toVersion: version,
      migrationsApplied: applied,
      errors: [`Record schema ${version} is newer than target ${targetVersion}.`],
    }
  }

  let guard = 0
  while (version < targetVersion && guard <= migrations.length + 1) {
    guard += 1
    const step = migrations.find((candidate) => candidate.fromVersion === version)
    if (!step) {
      return {
        ok: false,
        fromVersion: initialVersion,
        toVersion: version,
        migrationsApplied: applied,
        errors: [`No migration registered from schema ${version} to ${targetVersion}.`],
      }
    }
    current = step.migrate(current)
    version = step.toVersion
    current["schemaVersion"] = version
    applied.push(step.id)
  }

  return {
    ok: version === targetVersion,
    data: current,
    fromVersion: initialVersion,
    toVersion: version,
    migrationsApplied: applied,
    errors: version === targetVersion ? [] : [`Migration stopped at schema ${version}.`],
  }
}

function defaultAcceptanceCriteria(intent: AutoDevIntent, route: IntentRoute): readonly string[] {
  const base = [
    "The result addresses the original user request.",
    "Every claimed completion has recorded evidence.",
    "No unrelated project files were modified.",
  ]
  if (route.mayModifyCode) base.push("The change is verified by the relevant tests or a documented reason why not.")
  if (route.requiresVerification) base.push("Independent verification confirms the required tests actually ran.")
  if (intent === "TEST") base.push("The full test matrix was attempted and every failure is reproducible.")
  if (intent === "FIX") base.push("The root cause is identified and the repair is proven by a passing reproduction test.")
  if (intent === "REPAIR_AND_VERIFY") {
    base.push("The root cause is identified and the repair is proven by a passing reproduction test.")
    base.push("Independent verification confirms the regression tests actually ran.")
  }
  if (intent === "EXPLAIN") base.push("No project files were modified.")
  return base
}

function createPlanSteps(route: IntentRoute): readonly PlanStep[] {
  return [...new Set(route.stages)].map((role, index) => ({
    id: `step-${index + 1}`,
    description: `${role} stage for the ${route.intent} request`,
    owner: role,
    status: "pending" as const,
    acceptanceCriteria: [] as readonly string[],
  }))
}

async function createPersistentTask(
  store: AutoDevStore,
  input: TaskCreationInput,
): Promise<TaskCreationResult> {
  const errors: string[] = []
  const warnings: string[] = []
  const request = input.request.trim()
  const now = nowIso()

  if (request.length === 0) {
    return { ok: false, errors: ["A task needs a non-empty request."], warnings }
  }
  if (request.length > MAX_TASK_REQUEST_LENGTH) {
    return {
      ok: false,
      errors: [`The request exceeds ${MAX_TASK_REQUEST_LENGTH} characters; shorten it before creating a task.`],
      warnings,
    }
  }

  const existing = await store.readAllTasks()
  if (existing.failures.length > 0) {
    warnings.push(`${existing.failures.length} existing task record(s) could not be read and were left untouched.`)
  }
  const fingerprint = requestFingerprint(request)
  if (!input.allowDuplicate) {
    const duplicate = existing.tasks.find(
      (task) =>
        task.requestFingerprint === fingerprint &&
        task.status !== "CANCELLED" &&
        !TASK_TERMINAL_STATUSES.has(task.status),
    )
    if (duplicate) {
      return {
        ok: false,
        errors: [`An active task with the same request already exists: ${duplicate.taskID}.`],
        warnings,
        duplicateOf: duplicate.taskID,
      }
    }
  }

  let taskID = createTaskID(now)
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const collision = await store.readTask(taskID)
    if (!collision.ok && collision.reason === "missing") break
    taskID = createTaskID(now)
  }

  const plan = input.plan && input.plan.length > 0 ? input.plan : createPlanSteps(input.route)
  const acceptanceCriteria =
    input.acceptanceCriteria && input.acceptanceCriteria.length > 0
      ? input.acceptanceCriteria
      : defaultAcceptanceCriteria(input.classification.intent, input.route)
  const assignedAgents = [...new Set(input.route.stages)]
  const pendingWork: readonly WorkItem[] = plan.map((step) => ({
    id: `work-${step.id}`,
    description: step.description,
    status: "pending" as const,
    evidence: [] as readonly EvidenceItem[],
  }))

  const task: AutoDevTask = {
    schemaVersion: TASK_RECORD_SCHEMA_VERSION,
    taskID,
    project: store.project,
    originalRequest: request,
    requestFingerprint: fingerprint,
    intent: input.classification.intent,
    intentConfidence: input.classification.confidence,
    workflow: input.route.workflow,
    status: "CREATED",
    stage: "intake",
    currentSpecialist: assignedAgents[0] ?? null,
    assignedAgents,
    description: input.description ?? `AutoDev task for: ${request.slice(0, 200)}`,
    implementationPlan: plan,
    acceptanceCriteria,
    dependencies: input.dependencies ?? [],
    completedWork: [],
    pendingWork,
    failedWork: [],
    blockers: [],
    changedFiles: [],
    testResults: [],
    verificationEvidence: [],
    childSessionIDs: [],
    createdAt: now,
    updatedAt: now,
    lastCheckpointID: null,
    completedAt: null,
  }

  const validation = validateTaskRecord(task)
  if (!validation.valid) {
    return { ok: false, errors: validation.errors, warnings: [...warnings, ...validation.warnings] }
  }

  const meta = await store.ensureMeta(now)
  if (!meta.ok) errors.push(...meta.errors)
  const write = await store.writeTask(task, { backup: false, now })
  if (!write.ok) {
    return { ok: false, errors: [...errors, ...write.errors], warnings: [...warnings, ...write.warnings] }
  }

  const createdEvent = await appendTaskEvent(store, task, "task.created", "autodev", {
    intent: task.intent,
    workflow: task.workflow,
    requestLength: request.length,
  })
  if (!createdEvent.ok) warnings.push(...createdEvent.errors)
  const intentEvent = await appendTaskEvent(store, task, "intent.classified", "autodev", {
    intent: task.intent,
    confidence: task.intentConfidence,
  })
  if (!intentEvent.ok) warnings.push(...intentEvent.errors)
  const workflowEvent = await appendTaskEvent(store, task, "workflow.selected", "autodev", {
    workflow: task.workflow,
    stages: task.assignedAgents.join(","),
  })
  if (!workflowEvent.ok) warnings.push(...workflowEvent.errors)

  const checkpoint = await saveTaskCheckpoint(store, task, {
    reason: "task created",
    pendingOperations: task.pendingWork.map((item) => item.description),
    now,
  })
  if (!checkpoint.ok) warnings.push(...checkpoint.errors)

  const finalRead = await store.readTask(taskID)
  return {
    ok: true,
    task: finalRead.ok ? finalRead.envelope.data : task,
    errors,
    warnings,
  }
}

function validateTaskTransition(
  task: AutoDevTask,
  to: AutoDevTaskStatus,
  context: TransitionContext,
): ValidationOutcome<AutoDevTaskStatus> {
  const errors: string[] = []
  const warnings: string[] = []

  if (!TASK_STATUSES.includes(to)) errors.push(`Unknown target status ${to}.`)
  if (task.status === to) errors.push(`Task is already ${to}.`)
  if (!TASK_TRANSITIONS[task.status].includes(to)) {
    errors.push(`Invalid transition ${task.status} -> ${to}.`)
  }

  if (to === "REPAIRING" && context.repairAuthorized !== true) {
    errors.push("A task cannot enter REPAIRING unless a repair is explicitly authorised.")
  }
  if (to === "BLOCKED" && !isNonEmptyString(context.blockerReason)) {
    errors.push("A task cannot become BLOCKED without a blocker reason.")
  }
  if (to === "WAITING_FOR_PROVIDER" && !isNonEmptyString(context.blockerReason)) {
    errors.push("A task cannot wait for a provider without recording the provider reason.")
  }
  if (to === "COMPLETED") {
    const evidence = [...task.verificationEvidence, ...(context.verificationEvidence ?? [])]
    if (evidence.length === 0) {
      errors.push("A task cannot become COMPLETED without verification evidence.")
    }
    if (task.blockers.some((blocker) => blocker.resolvedAt === undefined)) {
      errors.push("A task cannot become COMPLETED while an unresolved blocker exists.")
    }
  }
  if (to === "INTERRUPTED" && task.lastCheckpointID === null) {
    warnings.push("No checkpoint exists yet; the current stage is preserved but nothing can be restored.")
  }
  if (to === "FAILED" && !isNonEmptyString(context.reason)) {
    warnings.push("A FAILED task should record a reason.")
  }

  return {
    valid: errors.length === 0,
    data: errors.length === 0 ? to : undefined,
    errors,
    warnings,
  }
}

async function transitionPersistentTask(
  store: AutoDevStore,
  taskID: string,
  to: AutoDevTaskStatus,
  context: TransitionContext = {},
): Promise<TaskTransitionResult> {
  const read = await store.readTask(taskID)
  if (!read.ok) {
    return { ok: false, errors: [read.message], warnings: [] }
  }

  const task = read.envelope.data
  const from = task.status
  const validation = validateTaskTransition(task, to, context)
  if (!validation.valid) {
    return { ok: false, from, to, errors: validation.errors, warnings: validation.warnings }
  }

  const now = context.now ?? nowIso()
  const nextStage = TASK_STAGE_BY_STATUS[to] ?? task.stage
  const mappedSpecialist = SPECIALIST_BY_STATUS[to]
  const blockers =
    to === "BLOCKED" || to === "WAITING_FOR_PROVIDER"
      ? [
          ...task.blockers,
          {
            id: createRecordID("blocker"),
            reason: context.blockerReason ?? "Unspecified blocker",
            source: context.source ?? "autodev",
            createdAt: now,
          },
        ]
      : task.blockers

  const updated: AutoDevTask = {
    ...task,
    status: to,
    stage: nextStage,
    currentSpecialist: TASK_TERMINAL_STATUSES.has(to)
      ? null
      : (mappedSpecialist ?? task.currentSpecialist),
    blockers,
    updatedAt: now,
    completedAt: TASK_TERMINAL_STATUSES.has(to) ? now : null,
    verificationEvidence: context.verificationEvidence
      ? [...task.verificationEvidence, ...context.verificationEvidence]
      : task.verificationEvidence,
  }

  const write = await store.writeTask(updated, {
    expectedRevision: read.envelope.revision,
    backup: true,
    now,
    reason: `transition ${from} to ${to}`,
  })
  if (!write.ok) {
    return { ok: false, from, to, errors: write.errors, warnings: write.warnings }
  }

  await appendTaskEvent(store, updated, eventTypeForTransition(to), context.source ?? "autodev", {
    from,
    to,
    stage: nextStage,
    reason: context.reason ?? "",
    sessionID: context.sessionID ?? "",
  })

  const checkpoint = await saveTaskCheckpoint(store, updated, {
    reason: context.reason ?? `transition ${from} to ${to}`,
    now,
    verificationEvidence: context.verificationEvidence,
  })

  const finalRead = await store.readTask(taskID)
  return {
    ok: true,
    task: finalRead.ok ? finalRead.envelope.data : updated,
    from,
    to,
    errors: [],
    warnings: [...validation.warnings, ...(checkpoint.ok ? [] : checkpoint.errors)],
  }
}

function eventTypeForTransition(to: AutoDevTaskStatus): TaskEventType {
  switch (to) {
    case "INTERRUPTED":
      return "task.interrupted"
    case "BLOCKED":
      return "blocker.encountered"
    case "COMPLETED":
      return "task.completed"
    case "CANCELLED":
      return "task.cancelled"
    default:
      return "task.status.changed"
  }
}

function extractFileOwnership(
  run?: WorkflowRunRecord,
): { taskID: string; files: readonly string[] }[] {
  if (!run) return []
  const planning = findStageResult(run, "planning")
  const parsed = planning ? parseBuilderPlanArtifact(planning.artifacts) : undefined
  if (!parsed?.ok || !parsed.plan) return []
  return parsed.plan.tasks.map((task) => ({ taskID: task.id, files: task.files }))
}

function computeRetryCounts(run?: WorkflowRunRecord): Record<string, number> {
  if (!run) return {}
  const counts: Record<string, number> = {}
  for (const result of run.stageResults) counts[result.stageID] = result.attempts
  return counts
}

function buildResumeInstructions(task: AutoDevTask, run?: WorkflowRunRecord): string {
  const completed = run
    ? run.stageResults
        .filter((result) => result.status === "completed" || result.status === "skipped")
        .map((result) => result.stageID)
    : []
  const remaining = run
    ? (getWorkflowDefinition(run.workflow)?.stages
        .filter((stage) => !completed.includes(stage.id))
        .map((stage) => stage.id) ?? [])
    : []
  return [
    `Task ${task.taskID} (${task.status}, stage ${task.stage}).`,
    `Completed stages: ${completed.join(", ") || "none"}.`,
    `Next stages: ${remaining.slice(0, 6).join(", ") || "none"}.`,
    "Do not repeat completed stages. Validate the latest checkpoint before resuming.",
  ].join(" ")
}

async function saveTaskCheckpoint(
  store: AutoDevStore,
  task: AutoDevTask,
  options: CheckpointSaveOptions,
): Promise<CheckpointSaveResult> {
  const readTask = await store.readTask(task.taskID)
  if (!readTask.ok) {
    return { ok: false, errors: [readTask.message], warnings: [] }
  }
  const current = readTask.envelope.data
  const now = options.now ?? nowIso()
  const readCheckpoints = await store.readCheckpoints(task.taskID)
  if (!readCheckpoints.ok && readCheckpoints.reason !== "missing") {
    return { ok: false, errors: [readCheckpoints.message], warnings: [] }
  }
  const collection: CheckpointCollection = readCheckpoints.ok
    ? readCheckpoints.envelope.data
    : {
        schemaVersion: CHECKPOINT_SCHEMA_VERSION,
        taskID: task.taskID,
        projectKey: store.project.projectKey,
        checkpoints: [],
        prunedCheckpointIDs: [],
        updatedAt: now,
      }

  if (options.commitKey) {
    const existing = collection.checkpoints.find(
      (checkpoint) => checkpoint.commitKey === options.commitKey,
    )
    if (existing) {
      return { ok: true, checkpoint: existing, errors: [], warnings: [] }
    }
  }

  const checkpoint: TaskCheckpoint = {
    schemaVersion: CHECKPOINT_SCHEMA_VERSION,
    checkpointID: createRecordID("ckpt"),
    taskID: current.taskID,
    projectKey: store.project.projectKey,
    stage: options.stage ?? current.stage,
    status: options.status ?? current.status,
    completedOperations: options.completedOperations ?? [],
    pendingOperations: options.pendingOperations ?? [],
    agentResults: options.agentResults ?? [],
    dependencies: current.dependencies,
    filesChanged: options.filesChanged ?? current.changedFiles,
    verificationEvidence: options.verificationEvidence ?? current.verificationEvidence,
    createdAt: now,
    reason: options.reason,
    valid: true,
    ...(options.commitKey ? { commitKey: options.commitKey } : {}),
    ...(options.run ? { workflowID: options.run.workflow } : {}),
    workflowVersion: WORKFLOW_RUN_SCHEMA_VERSION,
    completedStageIDs:
      options.run?.stageResults
        .filter((result) => result.status === "completed" || result.status === "skipped")
        .map((result) => result.stageID) ?? [],
    stageArtifacts: options.run
      ? Object.fromEntries(options.run.stageResults.map((result) => [result.stageID, result.artifacts]))
      : {},
    fileOwnership: extractFileOwnership(options.run),
    pendingSessionIDs:
      options.run?.stageResults
        .filter((result) => result.status !== "completed" && result.sessionID)
        .map((result) => result.sessionID as string) ?? [],
    retryCounts: computeRetryCounts(options.run),
    blockers: current.blockers,
    lastFailure: options.run?.failures.at(-1) ?? null,
    resumeInstructions: buildResumeInstructions(current, options.run),
    projectNamespace: store.project.projectKey,
  }

  const validation = validateCheckpoint(checkpoint, store.project.projectKey)
  if (!validation.valid) {
    return { ok: false, errors: validation.errors, warnings: validation.warnings }
  }

  const combined = [...collection.checkpoints, checkpoint]
  const overflow = Math.max(0, combined.length - MAX_CHECKPOINTS_PER_TASK)
  const kept = overflow > 0 ? combined.slice(overflow) : combined
  const prunedCheckpointIDs = [
    ...collection.prunedCheckpointIDs,
    ...combined.slice(0, overflow).map((item) => item.checkpointID),
  ]
  const nextCollection: CheckpointCollection = {
    ...collection,
    checkpoints: kept,
    prunedCheckpointIDs,
    updatedAt: now,
  }

  const writeCheckpoints = await store.writeCheckpoints(nextCollection, {
    now,
    expectedRevision: readCheckpoints.ok ? readCheckpoints.envelope.revision : undefined,
  })
  if (!writeCheckpoints.ok) {
    return { ok: false, errors: writeCheckpoints.errors, warnings: writeCheckpoints.warnings }
  }

  const updatedTask: AutoDevTask = {
    ...current,
    lastCheckpointID: checkpoint.checkpointID,
    updatedAt: now,
  }
  const writeTask = await store.writeTask(updatedTask, {
    now,
    expectedRevision: readTask.envelope.revision,
  })
  if (!writeTask.ok) {
    return {
      ok: false,
      checkpoint,
      errors: [
        ...writeTask.errors,
        "Checkpoint was written but the task record could not be updated to reference it.",
      ],
      warnings: writeTask.warnings,
    }
  }

  await appendTaskEvent(store, updatedTask, "checkpoint.saved", "autodev", {
    checkpointID: checkpoint.checkpointID,
    stage: checkpoint.stage,
    status: checkpoint.status,
    reason: checkpoint.reason,
  })

  return { ok: true, checkpoint, errors: [], warnings: validation.warnings }
}

async function restoreLatestValidCheckpoint(
  store: AutoDevStore,
  taskID: string,
): Promise<CheckpointRestoreResult> {
  const read = await store.readCheckpoints(taskID)
  if (!read.ok) return { rejected: [] }

  const rejected: { checkpointID: string; errors: readonly string[] }[] = []
  const newestFirst = [...read.envelope.data.checkpoints].reverse()
  for (const checkpoint of newestFirst) {
    const validation = validateCheckpoint(checkpoint, store.project.projectKey)
    if (validation.valid) return { checkpoint, rejected }
    rejected.push({ checkpointID: checkpoint.checkpointID, errors: validation.errors })
  }
  return { rejected }
}

async function appendTaskEvent(
  store: AutoDevStore,
  task: AutoDevTask,
  type: TaskEventType,
  source: string,
  metadata: Readonly<Record<string, unknown>>,
): Promise<StorageWriteResult> {
  const now = nowIso()
  const read = await store.readHistory(task.taskID)
  if (!read.ok && read.reason !== "missing") {
    return { ok: false, key: read.key, errors: [read.message], warnings: [] }
  }
  const history: TaskHistory = read.ok
    ? read.envelope.data
    : {
        schemaVersion: TASK_EVENT_SCHEMA_VERSION,
        taskID: task.taskID,
        projectKey: store.project.projectKey,
        events: [],
        prunedEventCount: 0,
        updatedAt: now,
      }

  const event: TaskEvent = {
    schemaVersion: TASK_EVENT_SCHEMA_VERSION,
    eventID: createRecordID("evt"),
    taskID: task.taskID,
    projectKey: store.project.projectKey,
    type,
    timestamp: now,
    source,
    metadata: sanitizeEventMetadata(metadata),
  }
  const combined = [...history.events, event]
  const overflow = Math.max(0, combined.length - MAX_EVENTS_PER_TASK)
  const nextHistory: TaskHistory = {
    ...history,
    events: overflow > 0 ? combined.slice(overflow) : combined,
    prunedEventCount: history.prunedEventCount + overflow,
    updatedAt: now,
  }

  return store.writeHistory(nextHistory, {
    now,
    expectedRevision: read.ok ? read.envelope.revision : undefined,
  })
}

function sanitizeEventMetadata(
  metadata: Readonly<Record<string, unknown>>,
): Readonly<Record<string, EventMetadataValue>> {
  const result: Record<string, EventMetadataValue> = {}
  for (const [key, value] of Object.entries(metadata)) {
    if (/secret|token|api[_-]?key|password|credential|authorization/i.test(key)) {
      result[key] = "[redacted]"
      continue
    }
    if (value === null || typeof value === "boolean" || typeof value === "number") {
      result[key] = value
    } else if (typeof value === "string") {
      result[key] =
        value.length > MAX_EVENT_STRING_LENGTH
          ? `${value.slice(0, MAX_EVENT_STRING_LENGTH)}...[truncated]`
          : value
    } else {
      result[key] = "[omitted-non-primitive]"
    }
  }
  return result
}

async function upsertMemoryEntry(
  store: AutoDevStore,
  input: MemoryEntryInput,
): Promise<MemoryUpsertResult> {
  const errors: string[] = []
  const warnings: string[] = []
  const now = input.now ?? nowIso()

  if (!MEMORY_CATEGORIES.includes(input.category)) errors.push(`Unknown memory category ${input.category}.`)
  if (!isNonEmptyString(input.key)) errors.push("Memory key is required.")
  if (!isNonEmptyString(input.value)) errors.push("Memory value is required.")
  if (input.value.length > 2000) errors.push("Memory value is limited to 2000 characters.")
  if (!isNonEmptyString(input.source)) errors.push("Memory source is required.")
  if (typeof input.confidence !== "number" || input.confidence < 0 || input.confidence > 1) {
    errors.push("Memory confidence must be between 0 and 1.")
  }
  if (!MEMORY_VERIFICATIONS.includes(input.verification)) errors.push("Memory verification is invalid.")
  if (errors.length > 0) return { ok: false, errors, warnings }

  let verification = input.verification
  if (verification === "verified" && !isNonEmptyString(input.evidenceReference)) {
    verification = "unverified"
    warnings.push("A verified memory entry needs an evidence reference; it was stored as unverified.")
  }

  const read = await store.readMemory()
  if (!read.ok && read.reason !== "missing") {
    return { ok: false, errors: [read.message], warnings }
  }
  const memory: ProjectMemory = read.ok
    ? read.envelope.data
    : {
        schemaVersion: PROJECT_MEMORY_SCHEMA_VERSION,
        project: store.project,
        entries: [],
        updatedAt: now,
      }

  const existingIndex = memory.entries.findIndex(
    (entry) => entry.category === input.category && entry.key === input.key,
  )
  const existing = existingIndex >= 0 ? memory.entries[existingIndex] : undefined
  if (
    existing &&
    existing.verification === "verified" &&
    verification !== "verified" &&
    verification !== "disputed"
  ) {
    warnings.push("The existing verified entry was not downgraded.")
    return { ok: true, entry: existing, errors, warnings }
  }
  if (!existing && memory.entries.length >= MAX_MEMORY_ENTRIES) {
    return {
      ok: false,
      errors: [
        `Project memory is full (${MAX_MEMORY_ENTRIES} entries). Reuse an existing key; automatic pruning is not enabled.`,
      ],
      warnings,
    }
  }

  const entry: MemoryEntry = {
    entryID: existing?.entryID ?? createRecordID("mem"),
    category: input.category,
    key: input.key,
    value: input.value.slice(0, 2000),
    source: input.source,
    confidence: input.confidence,
    verification,
    ...(input.evidenceReference ? { evidenceReference: input.evidenceReference } : {}),
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  }
  const entries =
    existingIndex >= 0
      ? memory.entries.map((item, index) => (index === existingIndex ? entry : item))
      : [...memory.entries, entry]
  const next: ProjectMemory = { ...memory, entries, updatedAt: now }

  const write = await store.writeMemory(next, {
    now,
    backup: false,
    expectedRevision: read.ok ? read.envelope.revision : undefined,
  })
  if (!write.ok) {
    return { ok: false, errors: write.errors, warnings: [...warnings, ...write.warnings] }
  }
  return { ok: true, entry, errors, warnings }
}

function isLockExpired(lock: ProjectLock, now: string): boolean {
  return Date.parse(lock.expiresAt) <= Date.parse(now)
}

function lockAcquisitionDecision(
  existing: ProjectLock | undefined,
  now: string,
): { ok: boolean; reason: string } {
  if (!existing) return { ok: true, reason: "No lock exists." }
  if (isLockExpired(existing, now)) {
    return { ok: true, reason: `Stale lock from ${existing.owner} can be taken over.` }
  }
  return {
    ok: false,
    reason: `Project lock is held by ${existing.owner} until ${existing.expiresAt}.`,
  }
}

function canReleaseLock(current: ProjectLock | undefined, requestedLockID: string): boolean {
  return current?.lockID === requestedLockID
}

function isTerminalTaskStatus(status: AutoDevTaskStatus): boolean {
  return status === "CANCELLED" || status === "COMPLETED"
}

const REPAIR_BOUNDARY_AGENTS: ReadonlySet<string> = new Set([
  AGENT_IDS.executor,
  AGENT_IDS["fix-executor"],
  AGENT_IDS.debugger,
  AGENT_IDS["regression-tester"],
  AGENT_IDS["full-app-tester"],
])

function normalizeBoundaryPath(rawPath: string, projectRoot: string): string | undefined {
  const raw = rawPath.trim().replace(/^["']|["']$/g, "")
  if (raw.length === 0 || raw.includes("\0")) return undefined
  const root = projectRoot.replace(/[\\/]+$/, "")
  const windows = /^[A-Za-z]:[\\/]/.test(root) || root.includes("\\")
  const separator = windows ? "\\" : "/"
  const normalizedRaw = windows ? raw.replace(/\//g, "\\") : raw
  const normalizedRoot = windows ? root.replace(/\//g, "\\") : root
  if (windows && /^[A-Za-z]:(?![\\/])/.test(normalizedRaw)) return undefined

  const absolute = windows ? /^[A-Za-z]:\\/.test(normalizedRaw) : normalizedRaw.startsWith("/")
  const combined = absolute ? normalizedRaw : `${normalizedRoot}${separator}${normalizedRaw}`
  const segments = combined.split(windows ? /\\+/ : /\/+/)
  const resolved: string[] = []
  for (const segment of segments) {
    if (segment === "" || segment === ".") continue
    if (segment === "..") {
      if (resolved.length > 0) resolved.pop()
      continue
    }
    resolved.push(segment)
  }
  if (windows) {
    const drive = resolved.shift()
    if (!drive) return undefined
    return `${drive}\\${resolved.join("\\")}`
  }
  return `/${resolved.join("/")}`
}

function validateRepairPath(rawPath: string, projectRoot: string): PathBoundaryResult {
  const normalizedRoot = normalizeBoundaryPath(projectRoot, projectRoot)
  const normalized = normalizeBoundaryPath(rawPath, projectRoot)
  if (!normalizedRoot || !normalized) {
    return { allowed: false, reason: `Path could not be normalized safely: ${rawPath}` }
  }
  const windows = normalizedRoot.includes(":")
  const rootCompare = windows ? normalizedRoot.toLowerCase() : normalizedRoot
  const pathCompare = windows ? normalized.toLowerCase() : normalized
  const separator = windows ? "\\" : "/"
  if (pathCompare === rootCompare || pathCompare.startsWith(`${rootCompare}${separator}`)) {
    return { allowed: true, normalized, reason: "Path is inside the project root." }
  }
  return {
    allowed: false,
    normalized,
    reason: `Path is outside the project root: ${rawPath}`,
  }
}

async function canonicalizeBoundaryPath(
  rawPath: string,
  projectRoot: string,
): Promise<PathBoundaryResult> {
  const lexical = validateRepairPath(rawPath, projectRoot)
  if (!lexical.allowed || !lexical.normalized) return lexical

  try {
    const fs = (await import("node:" + "fs/promises")) as {
      realpath: (value: string) => Promise<string>
    }
    const path = (await import("node:" + "path")) as {
      dirname: (value: string) => string
      basename: (value: string) => string
      resolve: (...values: string[]) => string
      relative: (from: string, to: string) => string
      isAbsolute: (value: string) => boolean
    }

    const rootReal = await fs.realpath(projectRoot)
    let candidate = lexical.normalized
    const suffix: string[] = []

    for (let depth = 0; depth < 64; depth += 1) {
      try {
        const real = await fs.realpath(candidate)
        const resolved = path.resolve(real, ...suffix.reverse())
        const relative = path.relative(rootReal, resolved)
        const inside =
          relative === "" || (!relative.startsWith("..") && !path.isAbsolute(relative))
        return inside
          ? {
              allowed: true,
              normalized: resolved,
              reason: "Canonical path is inside the project root.",
            }
          : {
              allowed: false,
              normalized: resolved,
              reason: `Canonical path escapes the project root: ${resolved}`,
            }
      } catch {
        const parent = path.dirname(candidate)
        if (parent === candidate) break
        suffix.push(path.basename(candidate))
        candidate = parent
      }
    }
    return { allowed: false, reason: `Path could not be resolved safely: ${rawPath}` }
  } catch (error) {
    return {
      allowed: false,
      reason: `Filesystem-aware path validation is unavailable: ${describeError(error)}`,
    }
  }
}

const DENIED_COMMAND_PATTERNS: readonly { pattern: RegExp; label: string }[] = [
  { pattern: /\bformat\s+[a-z]:/i, label: "disk format" },
  { pattern: /\bdiskpart\b/i, label: "disk partition tool" },
  { pattern: /\bshutdown\b/i, label: "system shutdown" },
  { pattern: /\brestart-computer\b/i, label: "system restart" },
  { pattern: /\breg\s+delete\b/i, label: "registry deletion" },
  { pattern: /\btakeown\b/i, label: "ownership takeover" },
  { pattern: /\bicacls\b.*\/grant/i, label: "ACL modification" },
  { pattern: /\b(curl|wget)\b[^|]*\|\s*(sh|bash)\b/i, label: "piped remote shell" },
  {
    pattern: /\b(iwr|invoke-webrequest)\b[^|]*\|\s*(iex|invoke-expression)\b/i,
    label: "piped remote execution",
  },
  { pattern: /\bgit\s+push\b.*--force/i, label: "forced Git push" },
  { pattern: /\bnpm\s+publish\b/i, label: "package publication" },
]

const APPROVAL_COMMAND_PATTERNS: readonly { pattern: RegExp; label: string }[] = [
  { pattern: /\brm\s+-[a-z]*r[a-z]*f?\b/i, label: "recursive delete" },
  { pattern: /\brm\s+-[a-z]*f[a-z]*r\b/i, label: "recursive delete" },
  { pattern: /\brmdir\s+\/s/i, label: "recursive directory delete" },
  { pattern: /\bdel\s+\/[fsq]/i, label: "forced file delete" },
  { pattern: /\bgit\s+reset\s+--hard\b/i, label: "hard Git reset" },
  { pattern: /\bgit\s+clean\b.*-[a-z]*f/i, label: "forced Git clean" },
  { pattern: /\bremove-item\b/i, label: "PowerShell deletion" },
  { pattern: /\bstop-process\b/i, label: "process termination" },
  { pattern: /\btaskkill\b/i, label: "process termination" },
  { pattern: /\bsudo\b/i, label: "privilege elevation" },
  { pattern: /\bchmod\s+-R\b/i, label: "recursive permission change" },
  { pattern: /\bchown\s+-R\b/i, label: "recursive ownership change" },
]

function findExternalCommandPath(command: string, projectRoot: string): string | undefined {
  const windows = /^[A-Za-z]:[\\/]/.test(projectRoot) || projectRoot.includes("\\")
  if (windows) {
    for (const match of command.match(/[A-Za-z]:\\[^\s"']*/g) ?? []) {
      if (!validateRepairPath(match, projectRoot).allowed) return match
    }
  } else {
    for (const match of command.match(/(?:^|\s)(\/[^\s"']*)/g) ?? []) {
      const candidate = match.trim()
      if (candidate.length > 1 && !validateRepairPath(candidate, projectRoot).allowed) {
        return candidate
      }
    }
  }
  if (/(?:^|[\s"'=])\.\.[\\/]/.test(command)) return ".."
  return undefined
}

function classifyRepairCommand(
  command: string,
  projectRoot: string,
): RepairCommandClassification {
  const external = findExternalCommandPath(command, projectRoot)
  if (external) {
    return {
      risk: "deny",
      reason: `Command references a path outside the project root: ${external}`,
    }
  }
  for (const entry of DENIED_COMMAND_PATTERNS) {
    if (entry.pattern.test(command)) {
      return { risk: "deny", reason: `Command is denied: ${entry.label}.` }
    }
  }
  for (const entry of APPROVAL_COMMAND_PATTERNS) {
    if (entry.pattern.test(command)) {
      return { risk: "approval-required", reason: `Command requires approval: ${entry.label}.` }
    }
  }
  return { risk: "safe", reason: "No destructive or external path pattern detected." }
}

function evaluateRepairPermission(input: {
  agent: string
  action: string
  resources: readonly string[]
  projectRoot: string
}): RepairPermissionDecision | undefined {
  if (!REPAIR_BOUNDARY_AGENTS.has(input.agent)) return undefined

  if (input.action === "edit" || input.action === "external_directory") {
    for (const resource of input.resources) {
      const boundary = validateRepairPath(resource, input.projectRoot)
      if (!boundary.allowed) return { effect: "deny", reason: boundary.reason }
    }
    return undefined
  }

  if (input.action === "shell") {
    let worst: RepairPermissionDecision | undefined
    for (const resource of input.resources) {
      const classification = classifyRepairCommand(resource, input.projectRoot)
      if (classification.risk === "deny") {
        return { effect: "deny", reason: classification.reason }
      }
      if (classification.risk === "approval-required") {
        worst = { effect: "ask", reason: classification.reason }
      }
    }
    return worst
  }

  return undefined
}

async function registerRepairPermissionBoundary(ctx: PluginSetupContext): Promise<void> {
  if (!hasCapability(ctx as unknown as Record<string, unknown>, ["permission", "hook"], "method")) {
    logWarn("repair permission boundary unavailable: permission hooks are missing")
    return
  }

  await ctx.permission.hook("evaluate", async (event) => {
    const agent = event.agent ?? ""
    if (!REPAIR_BOUNDARY_AGENTS.has(agent)) return
    const projectRoot = getProjectIdentity(ctx).canonicalPath

    if (event.action === "edit" || event.action === "external_directory") {
      for (const resource of event.resources) {
        const boundary = await canonicalizeBoundaryPath(resource, projectRoot)
        if (!boundary.allowed) {
          event.effect = "deny"
          event.message = boundary.reason
          return
        }
      }
      return
    }

    const decision = evaluateRepairPermission({
      agent,
      action: event.action,
      resources: event.resources,
      projectRoot,
    })
    if (!decision?.effect) return
    event.effect = decision.effect
    if (decision.reason) event.message = decision.reason
  })
}

async function acquireProjectLock(
  store: AutoDevStore,
  taskID: string | null,
  owner: string,
  now: string = nowIso(),
): Promise<LockResult> {
  const read = await store.readLock()
  if (read.ok) {
    const decision = lockAcquisitionDecision(read.envelope.data, now)
    if (!decision.ok) {
      return { ok: false, errors: [decision.reason], warnings: [] }
    }
  }
  if (!read.ok && read.reason !== "missing") {
    return {
      ok: false,
      errors: [`Lock record is unreadable (${read.reason}). Refusing to overwrite it; run autodev_recovery.`],
      warnings: [],
    }
  }

  const lock: ProjectLock = {
    lockID: createRecordID("lock"),
    projectKey: store.project.projectKey,
    taskID,
    owner,
    acquiredAt: now,
    heartbeatAt: now,
    expiresAt: new Date(Date.parse(now) + PROJECT_LOCK_TTL_MS).toISOString(),
  }
  const write = await store.writeLock(lock, {
    now,
    allowOlder: true,
    backup: false,
    expectedRevision: read.ok ? read.envelope.revision : undefined,
  })
  if (!write.ok) {
    return { ok: false, errors: write.errors, warnings: write.warnings }
  }

  const verify = await store.readLock()
  if (!verify.ok || verify.envelope.data.lockID !== lock.lockID) {
    return {
      ok: false,
      errors: ["The lock could not be verified after writing; another writer may have raced."],
      warnings: [],
    }
  }
  return { ok: true, lock, errors: [], warnings: [] }
}

async function releaseProjectLock(store: AutoDevStore, lockID: string): Promise<LockResult> {
  const read = await store.readLock()
  if (!read.ok) {
    return { ok: false, errors: [read.message], warnings: [] }
  }
  if (!canReleaseLock(read.envelope.data, lockID)) {
    return {
      ok: false,
      errors: [`Lock ${lockID} is not the current lock (${read.envelope.data.lockID}).`],
      warnings: [],
    }
  }
  await store.ctx.storage.remove(read.key)
  return { ok: true, errors: [], warnings: [] }
}

async function withProjectLock<T>(
  store: AutoDevStore,
  taskID: string | null,
  owner: string,
  action: () => Promise<T>,
): Promise<{ ok: boolean; result?: T; errors: readonly string[] }> {
  const acquired = await acquireProjectLock(store, taskID, owner)
  if (!acquired.ok || !acquired.lock) {
    return { ok: false, errors: acquired.errors }
  }

  try {
    const result = await action()
    return { ok: true, result, errors: [] }
  } finally {
    await releaseProjectLock(store, acquired.lock.lockID)
  }
}

async function persistMigratedTask(store: AutoDevStore, taskID: string): Promise<StorageWriteResult> {
  const read = await store.readTask(taskID)
  if (!read.ok) {
    return { ok: false, key: read.key, errors: [read.message], warnings: [] }
  }
  if (!read.migrated) {
    return {
      ok: true,
      key: read.key,
      revision: read.envelope.revision,
      errors: [],
      warnings: ["No migration was needed."],
    }
  }

  const write = await store.writeTask(read.envelope.data, {
    expectedRevision: read.envelope.revision,
    backup: true,
    reason: "persist migrated task record",
  })
  if (!write.ok) return write

  const now = nowIso()
  const meta = await store.ensureMeta(now)
  if (meta.ok) {
    const metaRead = await store.readMeta()
    if (metaRead.ok) {
      const record: MigrationRecord = {
        id: createRecordID("mig"),
        fromVersion: String(read.migrationsApplied.join(",")) || "legacy",
        toVersion: String(TASK_RECORD_SCHEMA_VERSION),
        appliedAt: now,
        status: "applied",
        notes: `Task ${taskID}: ${read.migrationsApplied.join(", ") || "schema normalisation"}`,
      }
      await store.writeRecord(
        "meta",
        "meta",
        "meta",
        PROJECT_META_SCHEMA_VERSION,
        { ...metaRead.envelope.data, migrationHistory: [...metaRead.envelope.data.migrationHistory, record], updatedAt: now },
        { allowOlder: true, backup: false, now, expectedRevision: metaRead.envelope.revision },
      )
    }
  }

  return write
}

function isSessionActive(
  outcome: string | undefined,
  busy: number | undefined,
  idle: number | undefined,
): boolean {
  return outcome === undefined && busy !== undefined && (idle === undefined || busy > idle)
}

async function classifySessionActivity(
  ctx: PluginSetupContext,
  sessionIDs: readonly string[],
): Promise<{ active: string[]; terminal: string[]; unknown: string[] }> {
  const active: string[] = []
  const terminal: string[] = []
  const unknown: string[] = []
  for (const sessionID of [...new Set(sessionIDs)]) {
    try {
      const session = await ctx.session.get({ sessionID })
      if (isSessionActive(session.outcome, session.time.busy, session.time.idle)) {
        active.push(sessionID)
      } else {
        terminal.push(sessionID)
      }
    } catch {
      unknown.push(sessionID)
    }
  }
  return { active, terminal, unknown }
}

async function discoverRecoverableTasks(store: AutoDevStore): Promise<RecoverableTaskRecord[]> {
  const all = await store.readAllTasks()
  const records: RecoverableTaskRecord[] = []
  const now = Date.now()

  for (const task of all.tasks) {
    if (task.status === "COMPLETED" || task.status === "CANCELLED") continue
    const runRead = await store.readWorkflowRun(task.taskID)
    const run = runRead.ok ? runRead.envelope.data : undefined
    const pendingSessionIDs = [
      ...new Set(
        run?.stageResults
          .filter((result) => result.status !== "completed" && result.sessionID)
          .map((result) => result.sessionID as string) ?? [],
      ),
    ]
    const stale = now - Date.parse(task.updatedAt) > STALE_TASK_MS
    const runIncomplete =
      run !== undefined && run.status !== "completed" && run.status !== "cancelled"
    const recoveryEligible =
      task.status === "INTERRUPTED" ||
      task.status === "WAITING_FOR_PROVIDER" ||
      stale ||
      (runIncomplete && !TASK_TERMINAL_STATUSES.has(task.status)) ||
      (task.status === "FAILED" && runIncomplete)

    const reason =
      task.status === "WAITING_FOR_PROVIDER"
        ? "Provider wait; resume after the provider is available."
        : task.status === "INTERRUPTED"
          ? "Task was interrupted."
          : task.status === "FAILED" && runIncomplete
            ? "Task failed but its workflow run is incomplete and may be resumable."
            : stale
              ? "Task has not been updated for more than 24 hours."
              : runIncomplete
                ? "Workflow run is incomplete."
                : "No recovery needed."

    records.push({
      taskID: task.taskID,
      status: task.status,
      ...(run ? { workflow: run.workflow, workflowStatus: run.status } : {}),
      historicalSessionIDs: pendingSessionIDs,
      pendingSessionIDs,
      activePendingSessions: [],
      stale,
      recoveryEligible,
      reason,
    })
  }

  return records
}

async function reconcileRecoverableTasks(
  ctx: PluginSetupContext,
  store: AutoDevStore,
): Promise<RecoverableTaskRecord[]> {
  const records = await discoverRecoverableTasks(store)
  let checks = 0
  const reconciled: RecoverableTaskRecord[] = []

  for (const record of records) {
    const remainingBudget = Math.max(0, MAX_PENDING_SESSION_CHECKS - checks)
    if (remainingBudget === 0) {
      reconciled.push({ ...record, pendingSessionIDs: [], activePendingSessions: [] })
      continue
    }
    const batch = record.historicalSessionIDs.slice(0, remainingBudget)
    checks += batch.length
    const activity = await classifySessionActivity(ctx, batch)
    reconciled.push({
      ...record,
      pendingSessionIDs: activity.active,
      activePendingSessions: activity.active,
    })
  }

  return reconciled
}

async function buildRecoveryReport(store: AutoDevStore): Promise<RecoveryReport> {
  const now = nowIso()
  const scan = await store.scanProject()
  const entriesByKind: Record<string, number> = {}
  for (const entry of scan.entries) {
    entriesByKind[entry.kind] = (entriesByKind[entry.kind] ?? 0) + 1
  }

  const corruptedRecords = scan.health.filter(
    (record) => record.status === "corrupted" || record.status === "unsupported",
  )
  const foreignProjectRecords = scan.health.filter((record) => record.status === "foreign-project")

  const allTasks = await store.readAllTasks()
  const taskIDs = allTasks.tasks.map((task) => task.taskID)
  const duplicateTaskIDs = [...new Set(taskIDs.filter((id, index) => taskIDs.indexOf(id) !== index))]
  const staleTasks = allTasks.tasks
    .filter(
      (task) =>
        !TASK_TERMINAL_STATUSES.has(task.status) &&
        Date.parse(now) - Date.parse(task.updatedAt) > STALE_TASK_MS,
    )
    .map((task) => task.taskID)

  const backupRead = await store.readBackupIndex()
  const lockRead = await store.readLock()
  let lockStatus: "none" | "active" | "stale" | "corrupted" = "none"
  if (lockRead.ok) {
    lockStatus = isLockExpired(lockRead.envelope.data, now) ? "stale" : "active"
  } else if (lockRead.reason !== "missing") {
    lockStatus = "corrupted"
  }
  const metaRead = await store.readMeta()
  const migrations = metaRead.ok ? metaRead.envelope.data.migrationHistory : []
  const recoverableTasks = await reconcileRecoverableTasks(store.ctx, store)
  const providerWaitingTasks = allTasks.tasks
    .filter((task) => task.status === "WAITING_FOR_PROVIDER")
    .map((task) => task.taskID)

  let lastFailure: FailureRecord | null = null
  for (const task of allTasks.tasks) {
    const runRead = await store.readWorkflowRun(task.taskID)
    if (!runRead.ok) continue
    for (const failure of runRead.envelope.data.failures) {
      if (!lastFailure || Date.parse(failure.timestamp) > Date.parse(lastFailure.timestamp)) {
        lastFailure = failure
      }
    }
  }

  const issues: RecoveryIssue[] = []
  for (const record of corruptedRecords) {
    issues.push({
      severity: "error",
      code: "storage.corrupted",
      message: record.message ?? "Corrupted storage record.",
      key: record.key,
    })
  }
  for (const record of foreignProjectRecords) {
    issues.push({
      severity: "warning",
      code: "storage.foreign-project",
      message: record.message ?? "Record belongs to another project.",
      key: record.key,
    })
  }
  for (const task of allTasks.failures) {
    issues.push({
      severity: "error",
      code: "task.unreadable",
      message: task.message,
      taskID: task.taskID,
    })
  }
  for (const id of duplicateTaskIDs) {
    issues.push({ severity: "error", code: "task.duplicate", message: `Duplicate task record ${id}.`, taskID: id })
  }
  for (const id of staleTasks) {
    issues.push({
      severity: "warning",
      code: "task.stale",
      message: `Task ${id} has not been updated for more than 24 hours.`,
      taskID: id,
    })
  }
  if (lockStatus === "active" && lockRead.ok) {
    issues.push({
      severity: "info",
      code: "lock.active",
      message: `Project lock held by ${lockRead.envelope.data.owner}.`,
    })
  } else if (lockStatus === "stale") {
    issues.push({ severity: "warning", code: "lock.stale", message: "The project lock has expired." })
  } else if (lockStatus === "corrupted") {
    issues.push({ severity: "error", code: "lock.corrupted", message: "The lock record is unreadable." })
  }
  if (!backupRead.ok && backupRead.reason !== "missing") {
    issues.push({ severity: "warning", code: "backup.unreadable", message: backupRead.message, key: backupRead.key })
  }
  if (allTasks.tasks.length > 500) {
    issues.push({
      severity: "warning",
      code: "task.count",
      message: `${allTasks.tasks.length} task records exist. Archiving is not implemented yet.`,
    })
  }
  const outdated = scan.health.filter(
    (record) =>
      record.status === "ok" &&
      record.schemaVersion !== undefined &&
      record.kind !== "unknown" &&
      record.schemaVersion < maxSchemaVersionForKind(record.kind as StorageRecordKind),
  )
  if (outdated.length > 0) {
    issues.push({
      severity: "info",
      code: "storage.outdated",
      message: `${outdated.length} record(s) use an older schema and are migrated in memory when read.`,
    })
  }
  if (scan.truncated) {
    issues.push({ severity: "warning", code: "storage.truncated", message: "Storage scan was truncated." })
  }
  for (const record of recoverableTasks.filter((item) => item.recoveryEligible)) {
    issues.push({
      severity: "warning",
      code: "workflow.recoverable",
      message: `Task ${record.taskID}: ${record.reason}`,
      taskID: record.taskID,
    })
  }
  for (const taskID of providerWaitingTasks) {
    issues.push({
      severity: "info",
      code: "provider.waiting",
      message: `Task ${taskID} is waiting for the model provider.`,
      taskID,
    })
  }

  const hasErrors = issues.some((issue) => issue.severity === "error")
  const hasWarnings = issues.some((issue) => issue.severity === "warning")
  const recoveryReadiness: "ready" | "degraded" | "blocked" = hasErrors
    ? "blocked"
    : hasWarnings
      ? "degraded"
      : "ready"

  return {
    project: store.project,
    storage: {
      available:
        typeof store.ctx.storage?.get === "function" && typeof store.ctx.storage?.scan === "function",
      recordsScanned: scan.entries.length,
      entriesByKind,
      health: scan.health,
      truncated: scan.truncated,
    },
    schemaVersions: {
      state: STATE_SCHEMA_VERSION,
      task: TASK_RECORD_SCHEMA_VERSION,
      checkpoint: CHECKPOINT_SCHEMA_VERSION,
      history: TASK_EVENT_SCHEMA_VERSION,
      memory: PROJECT_MEMORY_SCHEMA_VERSION,
      workflow: WORKFLOW_RUN_SCHEMA_VERSION,
    },
    corruptedRecords,
    foreignProjectRecords,
    backupIndex: {
      readable: backupRead.ok,
      backups: backupRead.ok ? backupRead.envelope.data.backups.length : 0,
      pruned: backupRead.ok ? backupRead.envelope.data.prunedBackupIDs.length : 0,
      ...(backupRead.ok && backupRead.envelope.data.backups[0]
        ? { latest: backupRead.envelope.data.backups[0] }
        : {}),
    },
    lock: {
      status: lockStatus,
      ...(lockRead.ok ? { lock: lockRead.envelope.data } : {}),
    },
    staleTasks,
    duplicateTaskIDs,
    taskFailures: allTasks.failures,
    migrations,
    recoveryReadiness,
    issues,
    recoverableTasks,
    providerWaitingTasks,
    lastFailure,
    reliabilitySelfTest: runReliabilitySelfTest(),
    timestamp: now,
  }
}

const VALID_TASK_ID_PATTERN = /^task_[A-Za-z0-9_-]{6,80}$/
const TASK_ID_TOKEN_PATTERN = /\btask_[A-Za-z0-9_-]+\b/g

function extractTaskIDs(request: string): TaskIDExtraction {
  const validTaskIDs: string[] = []
  const malformedTokens: string[] = []
  for (const token of request.match(TASK_ID_TOKEN_PATTERN) ?? []) {
    if (VALID_TASK_ID_PATTERN.test(token)) {
      if (!validTaskIDs.includes(token)) validTaskIDs.push(token)
    } else if (!malformedTokens.includes(token)) {
      malformedTokens.push(token)
    }
  }
  return { validTaskIDs, malformedTokens }
}

function resolveExplicitTaskID(request: string): { taskID?: string; error?: string } {
  const extraction = extractTaskIDs(request)
  if (extraction.malformedTokens.length > 0 && extraction.validTaskIDs.length === 0) {
    return {
      error: `The request contains a malformed task ID: ${extraction.malformedTokens.join(", ")}. Use the complete task_... identifier.`,
    }
  }
  if (extraction.validTaskIDs.length > 1) {
    return {
      error:
        "Multiple task IDs were supplied. Supply exactly one task ID in a new request. No task was selected.",
    }
  }
  return extraction.validTaskIDs[0] ? { taskID: extraction.validTaskIDs[0] } : {}
}

function shouldIncludeTaskContext(message: string): boolean {
  const normalized = normalizeIntentText(message)
  return (
    CONTINUE_PATTERN.test(normalized) ||
    /\b(previous|last|existing|interrupted|unfinished|failed)\s+task\b/.test(normalized) ||
    extractTaskIDs(message).validTaskIDs.length > 0
  )
}

function redactTaskIDs(value: string): string {
  return value.replace(/\btask_[A-Za-z0-9_-]+\b/g, "[task ID]")
}

function formatRemainingWait(remainingMs: number): string {
  const totalMinutes = Math.ceil(Math.max(0, remainingMs) / 60000)
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  return hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`
}

function providerRetryAtMs(run: WorkflowRunRecord): number | undefined {
  let latest: number | undefined
  for (const failure of run.failures) {
    if (
      failure.category !== "PROVIDER_RATE_LIMIT" &&
      failure.category !== "PROVIDER_UNAVAILABLE"
    ) {
      continue
    }
    const retryAfter = failure.diagnostics["retryAfterMs"]
    if (typeof retryAfter !== "number") continue
    const retryAt = Date.parse(failure.timestamp) + retryAfter
    latest = latest === undefined ? retryAt : Math.max(latest, retryAt)
  }
  return latest
}

function isAutoResumableCandidate(candidate: ResumeTaskCandidate, nowMs: number): boolean {
  if (
    candidate.status === "FAILED" ||
    candidate.status === "COMPLETED" ||
    candidate.status === "CANCELLED"
  ) {
    return false
  }
  if (candidate.status === "WAITING_FOR_PROVIDER") {
    return candidate.providerRetryAtMs === undefined || candidate.providerRetryAtMs <= nowMs
  }
  return true
}

function selectResumeTask(input: {
  explicitTaskID?: string
  candidates: readonly ResumeTaskCandidate[]
  now: string
}): ResumeSelectionResult {
  const nowMs = Date.parse(input.now)

  if (input.explicitTaskID) {
    const candidate = input.candidates.find((item) => item.taskID === input.explicitTaskID)
    if (!candidate) {
      return {
        requiresClarification: false,
        errors: [`Task ${input.explicitTaskID} was not found in this project.`],
        reason: "The explicitly requested task does not exist in this project namespace.",
      }
    }
    if (candidate.status === "COMPLETED" || candidate.status === "CANCELLED") {
      return {
        requiresClarification: false,
        errors: [
          `Task ${candidate.taskID} is ${candidate.status} and cannot be resumed without an explicit recovery operation.`,
        ],
        reason: "The explicitly requested task is terminal.",
      }
    }
    if (
      candidate.status === "WAITING_FOR_PROVIDER" &&
      candidate.providerRetryAtMs !== undefined &&
      candidate.providerRetryAtMs > nowMs
    ) {
      return {
        requiresClarification: false,
        errors: [
          `Task ${candidate.taskID} is waiting for the provider for about ${formatRemainingWait(candidate.providerRetryAtMs - nowMs)}.`,
        ],
        reason: "The provider retry window is still active.",
      }
    }
    if (
      candidate.status === "FAILED" &&
      (candidate.runStatus === "completed" || candidate.runStatus === "cancelled")
    ) {
      return {
        requiresClarification: false,
        errors: [`Task ${candidate.taskID} has no incomplete workflow run to resume.`],
        reason: "The explicitly requested task cannot be recovered.",
      }
    }
    return {
      selectedTaskID: candidate.taskID,
      requiresClarification: false,
      errors: [],
      reason: `Explicit task ${candidate.taskID} selected.`,
    }
  }

  const automatic = input.candidates.filter((candidate) => isAutoResumableCandidate(candidate, nowMs))
  if (automatic.length === 1) {
    return {
      selectedTaskID: automatic[0].taskID,
      requiresClarification: false,
      errors: [],
      reason: `The only auto-resumable task is ${automatic[0].taskID}.`,
    }
  }
  if (automatic.length > 1) {
    return {
      requiresClarification: true,
      question: `Multiple unfinished tasks exist: ${automatic
        .map((candidate) => `${candidate.taskID} (${candidate.status})`)
        .join(", ")}. Which one should be resumed?`,
      errors: [],
      reason: "Multiple auto-resumable candidates.",
    }
  }

  const failed = input.candidates.filter((candidate) => candidate.status === "FAILED")
  if (failed.length > 0) {
    return {
      requiresClarification: true,
      question: `Only FAILED task(s) exist: ${failed
        .map((candidate) => candidate.taskID)
        .join(", ")}. Specify a task ID explicitly; FAILED tasks are never auto-resumed.`,
      errors: [],
      reason: "Historical FAILED tasks require explicit selection.",
    }
  }
  const waiting = input.candidates.filter(
    (candidate) =>
      candidate.status === "WAITING_FOR_PROVIDER" &&
      candidate.providerRetryAtMs !== undefined &&
      candidate.providerRetryAtMs > nowMs,
  )
  if (waiting.length > 0) {
    const soonest = Math.min(...waiting.map((candidate) => candidate.providerRetryAtMs as number))
    return {
      requiresClarification: true,
      question: `Task(s) ${waiting
        .map((candidate) => candidate.taskID)
        .join(", ")} are waiting for the provider for about ${formatRemainingWait(soonest - nowMs)}. Specify one explicitly or continue later.`,
      errors: [],
      reason: "All remaining tasks are waiting for the provider.",
    }
  }

  return {
    requiresClarification: true,
    question: "No unfinished AutoDev task exists in this project. What should be continued?",
    errors: [],
    reason: "No resumable task.",
  }
}

function taskResumeState(
  task: AutoDevTask,
  run: WorkflowRunRecord | undefined,
  now: string,
): {
  eligibility: "eligible" | "needs-explicit-id" | "waiting-for-provider" | "not-recoverable"
  reason: string
  providerRetryAtMs?: number
} {
  const nowMs = Date.parse(now)
  if (task.status === "COMPLETED") {
    return { eligibility: "not-recoverable", reason: "Task is already completed." }
  }
  if (task.status === "CANCELLED") {
    return { eligibility: "not-recoverable", reason: "Task was cancelled." }
  }
  if (task.status === "WAITING_FOR_PROVIDER") {
    const retryAt = run ? providerRetryAtMs(run) : undefined
    if (retryAt !== undefined && retryAt > nowMs) {
      return {
        eligibility: "waiting-for-provider",
        reason: `Provider retry window is active for about ${formatRemainingWait(retryAt - nowMs)}.`,
        providerRetryAtMs: retryAt,
      }
    }
    return {
      eligibility: "eligible",
      reason: "Provider retry window has passed.",
      ...(retryAt !== undefined ? { providerRetryAtMs: retryAt } : {}),
    }
  }
  if (task.status === "FAILED") {
    if (run && run.status !== "completed" && run.status !== "cancelled") {
      return {
        eligibility: "needs-explicit-id",
        reason: "Failed task has an incomplete workflow run; an explicit task ID is required.",
      }
    }
    return {
      eligibility: "not-recoverable",
      reason: "Failed task has no incomplete workflow run.",
    }
  }
  return { eligibility: "eligible", reason: "Task can be resumed." }
}

function toResumeCandidate(task: AutoDevTask): ResumeCandidate {
  return {
    taskID: task.taskID,
    status: task.status,
    stage: task.stage,
    intent: task.intent,
    updatedAt: task.updatedAt,
    lastCheckpointID: task.lastCheckpointID,
    blockerCount: task.blockers.filter((blocker) => blocker.resolvedAt === undefined).length,
    pendingWorkCount: task.pendingWork.filter((item) => item.status !== "completed").length,
  }
}

async function prepareResume(store: AutoDevStore, options: ResumeOptions = {}): Promise<ResumePreparation> {
  const now = options.now ?? nowIso()
  const allTasks = await store.readAllTasks()
  const resumableTasks = allTasks.tasks
    .filter(
      (task) =>
        !TASK_TERMINAL_STATUSES.has(task.status) ||
        task.status === "FAILED" ||
        task.taskID === options.taskID,
    )
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))

  const selectionCandidates: ResumeTaskCandidate[] = []
  for (const task of resumableTasks) {
    const runRead = await store.readWorkflowRun(task.taskID)
    const run = runRead.ok ? runRead.envelope.data : undefined
    const retryAt = run ? providerRetryAtMs(run) : undefined
    selectionCandidates.push({
      taskID: task.taskID,
      status: task.status,
      workflow: task.workflow,
      ...(run ? { runStatus: run.status } : {}),
      ...(retryAt !== undefined ? { providerRetryAtMs: retryAt } : {}),
    })
  }

  const selection = selectResumeTask({
    ...(options.taskID ? { explicitTaskID: options.taskID } : {}),
    candidates: selectionCandidates,
    now,
  })
  const candidates = resumableTasks.map(toResumeCandidate)
  const errors: string[] = [...selection.errors]
  const warnings: string[] = []
  const selected = selection.selectedTaskID
    ? allTasks.tasks.find((task) => task.taskID === selection.selectedTaskID)
    : undefined
  const requiresClarification = selection.requiresClarification
  const clarificationQuestion = selection.question

  let checkpoint: TaskCheckpoint | undefined
  let rejectedCheckpoints: readonly { checkpointID: string; errors: readonly string[] }[] = []
  if (selected) {
    const restored = await restoreLatestValidCheckpoint(store, selected.taskID)
    checkpoint = restored.checkpoint
    rejectedCheckpoints = restored.rejected
  }

  const projectMatches = selected ? selected.project.projectKey === store.project.projectKey : true
  const capabilitiesAvailable =
    typeof store.ctx.storage?.get === "function" &&
    hasCapability(store.ctx as unknown as Record<string, unknown>, ["session", "create"], "method") &&
    hasCapability(store.ctx as unknown as Record<string, unknown>, ["agent", "list"], "method")

  if (selected && !projectMatches) errors.push("The selected task belongs to a different project.")
  if (selected && !checkpoint && rejectedCheckpoints.length > 0) {
    errors.push("The selected task has no valid checkpoint; every stored checkpoint was rejected.")
  }
  if (selected && !checkpoint && rejectedCheckpoints.length === 0) {
    errors.push("The selected task has no checkpoint saved yet.")
  }
  if (selected && checkpoint && checkpoint.status !== selected.status) {
    warnings.push(
      `Checkpoint status ${checkpoint.status} differs from task status ${selected.status}; resume from the checkpoint, not from the task's later status.`,
    )
  }
  if (!capabilitiesAvailable) errors.push("One or more required resume capabilities are unavailable.")

  const alreadyCompletedWork: readonly string[] = checkpoint
    ? checkpoint.completedOperations
    : selected
      ? selected.completedWork.map((item) => item.description)
      : []
  const pendingWork: readonly string[] = checkpoint
    ? checkpoint.pendingOperations
    : selected
      ? selected.pendingWork.map((item) => item.description)
      : []

  const diagnosticTaskID = selected?.taskID ?? options.taskID
  const selectedRunRead = diagnosticTaskID
    ? await store.readWorkflowRun(diagnosticTaskID)
    : undefined
  const selectedRetryAt = selectedRunRead?.ok
    ? providerRetryAtMs(selectedRunRead.envelope.data)
    : undefined
  const selectedLastFailure = selectedRunRead?.ok
    ? (selectedRunRead.envelope.data.failures.at(-1) ?? null)
    : null

  const contextSummary = selected
    ? [
        `Task ${selected.taskID} (${selected.status}, stage ${selected.stage})`,
        `Original request: ${selected.originalRequest.slice(0, 300)}`,
        `Intent: ${selected.intent} (confidence ${selected.intentConfidence.toFixed(2)})`,
        `Workflow: ${selected.workflow}`,
        checkpoint
          ? `Last valid checkpoint: ${checkpoint.checkpointID} at ${checkpoint.createdAt} (${checkpoint.status}, ${checkpoint.stage})`
          : "No valid checkpoint found.",
        `Completed work items: ${alreadyCompletedWork.length}`,
        `Pending work items: ${pendingWork.length}`,
        `Unresolved blockers: ${selected.blockers.filter((blocker) => blocker.resolvedAt === undefined).length}`,
        `Changed files recorded: ${selected.changedFiles.length}`,
        "Resume must not repeat completed work and must not assume a started operation completed.",
      ].join("\n")
    : "No task selected."

  return {
    project: store.project,
    candidates,
    ...(options.taskID ? { requestedTaskID: options.taskID } : {}),
    ...(selected ? { selectedTaskID: selected.taskID } : {}),
    requiresClarification,
    ...(clarificationQuestion ? { clarificationQuestion } : {}),
    ...(checkpoint ? { checkpoint } : {}),
    rejectedCheckpoints,
    validation: {
      projectMatches,
      checkpointValid: checkpoint !== undefined,
      capabilitiesAvailable,
      errors,
      warnings,
    },
    contextSummary,
    alreadyCompletedWork,
    pendingWork,
    ...(diagnosticTaskID && selectedRetryAt !== undefined
      ? {
          providerWait: {
            taskID: diagnosticTaskID,
            retryAt: new Date(selectedRetryAt).toISOString(),
            remainingMs: Math.max(0, selectedRetryAt - Date.parse(now)),
            ...(selectedLastFailure ? { category: selectedLastFailure.category } : {}),
          },
        }
      : {}),
    ...(selectedLastFailure ? { lastFailure: selectedLastFailure } : {}),
  }
}

async function buildCheckpointDiagnostic(store: AutoDevStore, taskID: string): Promise<string> {
  const now = nowIso()
  const lines: string[] = [
    `Checkpoint diagnostic: ${taskID}`,
    `Project namespace: ${store.project.projectKey}`,
  ]

  const taskRead = await store.readTask(taskID)
  if (!taskRead.ok) {
    lines.push(`Task: NOT FOUND OR UNREADABLE - ${taskRead.message}`)
    lines.push("No state was modified.")
    return lines.join("\n")
  }

  const task = taskRead.envelope.data
  lines.push(
    `Task: ${task.status} | stage ${task.stage} | intent ${task.intent} | workflow ${task.workflow}`,
  )

  const runRead = await store.readWorkflowRun(taskID)
  const run = runRead.ok ? runRead.envelope.data : undefined
  if (!run) {
    lines.push(`Workflow run: ${runRead.ok ? "missing" : runRead.message}`)
  } else {
    lines.push(
      `Workflow run: ${run.runID} | ${run.workflow} | ${run.status} | current stage ${run.currentStageID ?? "none"} | waitingForProvider ${run.waitingForProvider}`,
    )
    const completed = run.stageResults
      .filter((result) => result.status === "completed" || result.status === "skipped")
      .map((result) => result.stageID)
    lines.push(`Completed stages: ${completed.join(", ") || "none"}`)
    const definition = getWorkflowDefinition(run.workflow)
    const pendingStage = definition?.stages.find((stage) => !completed.includes(stage.id))?.id
    lines.push(`Pending stage: ${pendingStage ?? "none"}`)
    lines.push(
      `Stage results: ${
        run.stageResults
          .map(
            (result) =>
              `${result.stageID}=${result.status}${result.sessionID ? `(${result.sessionID})` : ""}`,
          )
          .join(", ") || "none"
      }`,
    )
    const retryAt = providerRetryAtMs(run)
    if (retryAt !== undefined) {
      lines.push(
        `Provider retry at: ${new Date(retryAt).toISOString()} (remaining ${formatRemainingWait(Math.max(0, retryAt - Date.parse(now)))})`,
      )
    }
    const failure = run.failures.at(-1)
    if (failure) {
      lines.push(`Last failure: ${failure.category} - ${failure.message}`)
    }
  }

  const checkpointRead = await store.readCheckpoints(taskID)
  if (!checkpointRead.ok) {
    lines.push(`Checkpoints: UNREADABLE - ${checkpointRead.message}`)
  } else {
    const checkpoints = checkpointRead.envelope.data.checkpoints
    const validations = checkpoints.map((checkpoint) => ({
      checkpoint,
      validation: validateCheckpoint(checkpoint, store.project.projectKey),
    }))
    const valid = validations.filter((entry) => entry.validation.valid)
    lines.push(
      `Checkpoints: total ${checkpoints.length} | valid ${valid.length} | invalid ${checkpoints.length - valid.length}`,
    )
    const latest = valid.at(-1)?.checkpoint
    if (latest) {
      lines.push(
        `Latest valid checkpoint: ${latest.checkpointID} | ${latest.stage} | ${latest.status} | ${latest.createdAt}`,
      )
      lines.push(`  reason: ${latest.reason}`)
      lines.push(`  completed operations: ${latest.completedOperations.length}`)
      lines.push(`  pending operations: ${latest.pendingOperations.length}`)
      lines.push(`  retry counts: ${JSON.stringify(latest.retryCounts ?? {})}`)
      lines.push(`  pending sessions: ${(latest.pendingSessionIDs ?? []).join(", ") || "none"}`)
      lines.push(`  checkpoint namespace: ${latest.projectNamespace || "not recorded"}`)
      lines.push(`  resume instructions: ${latest.resumeInstructions || "not recorded"}`)
      lines.push(
        `  last failure: ${
          latest.lastFailure
            ? `${latest.lastFailure.category} - ${latest.lastFailure.message}`
            : "none"
        }`,
      )
    } else {
      lines.push("Latest valid checkpoint: none")
    }
    for (const invalid of validations.filter((entry) => !entry.validation.valid)) {
      lines.push(`  INVALID ${invalid.checkpoint.checkpointID}: ${invalid.validation.errors.join(" | ")}`)
    }
  }

  const resume = taskResumeState(task, run, now)
  lines.push(`Resumability: ${resume.eligibility} - ${resume.reason}`)
  lines.push("No state was modified.")
  return lines.join("\n")
}

// ============================================================================
// 09. BUILDER WORKFLOW
// ============================================================================

// The Builder stage graph and its compound stage handlers live in section 07:
// - executeImplementationStage: dependency-aware, file-owned multi-task edits.
// - executeBuilderRepairStage: bounded repair and re-test loop.
// Milestone decomposition and richer project-type adapters belong to later
// hardening; the current Builder is complete but bounded.

// ============================================================================
// 10. ERROR FIXER WORKFLOW
// ============================================================================

// Error Fixer orchestration is implemented in Phase 5.29. Deeper repair
// strategy selection belongs to Phase 6.

// ============================================================================
// 11. TESTING ENGINE
// ============================================================================

// The Testing workflow is registered in section 07 and runs through the
// specialist tester. Deeper test-engine automation remains future work.

// ============================================================================
// 12. ADAPTIVE REPAIR ENGINE
// ============================================================================

// Reserved for a later phase. Adaptive repair is not implemented.

// ============================================================================
// 13. PARALLEL TASK MANAGEMENT
// ============================================================================

// Phase 2 provides a configurable dependency-aware planner with file ownership
// conflict detection. It does not execute tasks or allow parallel edits yet.

const TASK_PRIORITY_WEIGHT: Readonly<Record<TaskPriority, number>> = {
  critical: 4,
  high: 3,
  normal: 2,
  low: 1,
}

function planParallelExecution(
  tasks: readonly TaskNode[],
  options?: { maxConcurrency?: number },
): ParallelPlan {
  const maxConcurrency = Math.max(1, Math.floor(options?.maxConcurrency ?? DEFAULT_MAX_PARALLELISM))
  const errors = validateTaskGraph(tasks)
  const conflicts = detectOwnershipConflicts(tasks)
  if (errors.length > 0) {
    return { ok: false, maxConcurrency, waves: [], conflicts, errors }
  }

  const remaining = new Map(tasks.map((task) => [task.id, task]))
  const completed = new Set<string>()
  const waves: PlannedWave[] = []
  let guard = 0

  while (remaining.size > 0 && guard <= tasks.length) {
    guard += 1
    const ready = [...remaining.values()]
      .filter((task) => task.dependencies.every((dependency) => completed.has(dependency)))
      .sort(
        (a, b) =>
          TASK_PRIORITY_WEIGHT[b.priority] - TASK_PRIORITY_WEIGHT[a.priority] ||
          a.id.localeCompare(b.id),
      )

    if (ready.length === 0) {
      errors.push("The task graph contains a dependency cycle.")
      break
    }

    const selected: TaskNode[] = []
    const deferred: string[] = []
    const occupiedFiles = new Set<string>()

    for (const task of ready) {
      if (selected.length >= maxConcurrency) {
        deferred.push(task.id)
        continue
      }
      const conflict = task.ownedFiles.some((file) => occupiedFiles.has(file))
      if (conflict) {
        deferred.push(task.id)
        continue
      }
      selected.push(task)
      for (const file of task.ownedFiles) occupiedFiles.add(file)
    }

    if (selected.length === 0) {
      const fallback = ready[0]
      selected.push(fallback)
      const index = deferred.indexOf(fallback.id)
      if (index >= 0) deferred.splice(index, 1)
    }

    for (const task of selected) {
      remaining.delete(task.id)
      completed.add(task.id)
    }

    waves.push({
      index: waves.length,
      taskIDs: selected.map((task) => task.id),
      deferredTaskIDs: deferred,
      reason:
        deferred.length > 0
          ? "Deferred by the concurrency limit or by file ownership conflict."
          : "All ready tasks fit in this wave.",
    })
  }

  return { ok: errors.length === 0, maxConcurrency, waves, conflicts, errors }
}

function validateTaskGraph(tasks: readonly TaskNode[]): string[] {
  const errors: string[] = []
  const byID = new Map<string, TaskNode>()

  for (const task of tasks) {
    if (byID.has(task.id)) errors.push(`Duplicate task ID: ${task.id}`)
    byID.set(task.id, task)
  }

  for (const task of tasks) {
    for (const dependency of task.dependencies) {
      if (dependency === task.id) errors.push(`Task ${task.id} depends on itself.`)
      if (!byID.has(dependency)) errors.push(`Task ${task.id} depends on unknown task ${dependency}.`)
    }
  }

  const visiting = new Set<string>()
  const visited = new Set<string>()
  const visit = (id: string): void => {
    if (visited.has(id)) return
    if (visiting.has(id)) {
      errors.push(`Dependency cycle detected at task ${id}.`)
      return
    }
    visiting.add(id)
    const task = byID.get(id)
    if (task) for (const dependency of task.dependencies) visit(dependency)
    visiting.delete(id)
    visited.add(id)
  }
  for (const task of tasks) visit(task.id)

  return [...new Set(errors)]
}

function detectOwnershipConflicts(tasks: readonly TaskNode[]): OwnershipConflict[] {
  const owners = new Map<string, string[]>()
  for (const task of tasks) {
    if (task.status === "completed" || task.status === "cancelled") continue
    for (const file of task.ownedFiles) {
      const current = owners.get(file) ?? []
      current.push(task.id)
      owners.set(file, current)
    }
  }

  return [...owners.entries()]
    .filter(([, taskIDs]) => taskIDs.length > 1)
    .map(([file, taskIDs]) => ({ file, taskIDs }))
}

function propagateTaskFailure(tasks: readonly TaskNode[], failedTaskID: string): TaskNode[] {
  const affected = new Set<string>([failedTaskID])
  let changed = true
  while (changed) {
    changed = false
    for (const task of tasks) {
      if (affected.has(task.id)) continue
      if (task.dependencies.some((dependency) => affected.has(dependency))) {
        affected.add(task.id)
        changed = true
      }
    }
  }

  return tasks.map((task) => {
    if (task.id === failedTaskID) return { ...task, status: "failed" }
    if (affected.has(task.id)) return { ...task, status: "blocked" }
    return task
  })
}

function runParallelSelfTest(): ParallelSelfTestResult {
  const tasks: readonly TaskNode[] = [
    {
      id: "T1",
      agentID: AGENT_IDS.researcher,
      description: "Research options",
      dependencies: [],
      ownedFiles: [],
      priority: "normal",
      status: "pending",
    },
    {
      id: "T2",
      agentID: AGENT_IDS["project-analyst"],
      description: "Map the project",
      dependencies: [],
      ownedFiles: ["docs/analysis.md"],
      priority: "normal",
      status: "pending",
    },
    {
      id: "T3",
      agentID: AGENT_IDS["solution-planner"],
      description: "Plan the change",
      dependencies: ["T1", "T2"],
      ownedFiles: [],
      priority: "high",
      status: "pending",
    },
    {
      id: "T4",
      agentID: AGENT_IDS.executor,
      description: "Implement part A",
      dependencies: ["T3"],
      ownedFiles: ["src/a.ts"],
      priority: "high",
      status: "pending",
    },
    {
      id: "T5",
      agentID: AGENT_IDS.executor,
      description: "Implement part B",
      dependencies: ["T3"],
      ownedFiles: ["src/b.ts"],
      priority: "normal",
      status: "pending",
    },
    {
      id: "T6",
      agentID: AGENT_IDS.executor,
      description: "Implement part C in the same file as A",
      dependencies: ["T3"],
      ownedFiles: ["src/a.ts"],
      priority: "normal",
      status: "pending",
    },
  ]

  const plan = planParallelExecution(tasks, { maxConcurrency: 2 })
  const blocked = propagateTaskFailure(tasks, "T3")
    .filter((task) => task.status === "blocked")
    .map((task) => task.id)

  const waveOf = (id: string): number => plan.waves.findIndex((wave) => wave.taskIDs.includes(id))
  const checks = [
    plan.ok,
    plan.waves.length === 4,
    waveOf("T4") >= 0 && waveOf("T6") >= 0 && waveOf("T4") !== waveOf("T6"),
    plan.conflicts.some(
      (conflict) =>
        conflict.file === "src/a.ts" &&
        conflict.taskIDs.includes("T4") &&
        conflict.taskIDs.includes("T6"),
    ),
    ["T4", "T5", "T6"].every((id) => blocked.includes(id)),
  ]

  return {
    passed: checks.every(Boolean),
    waveCount: plan.waves.length,
    conflictFiles: plan.conflicts.map((conflict) => conflict.file),
    blockedAfterFailure: blocked,
    errors: plan.errors,
  }
}

// ============================================================================
// 14. GIT AND WORKTREE SAFETY
// ============================================================================

// Reserved for a later phase. Git checkpoints and worktree orchestration are not implemented.

// ============================================================================
// 15. COMMANDS AND TOOLS
// ============================================================================

async function registerPingTool(ctx: PluginSetupContext): Promise<void> {
  await ctx.tool.transform((editor) => {
    editor.add({
      name: "autodev_ping",
      description:
        "Return AutoDev diagnostics: plugin version and status, OpenCode version compatibility, required capabilities and current project location.",
      input: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: async () => {
        const report = buildPingReport(ctx)
        return { content: JSON.stringify(report, null, 2) }
      },
    })
  })
}

async function registerAgentsTool(ctx: PluginSetupContext): Promise<void> {
  await ctx.tool.transform((editor) => {
    editor.add({
      name: "autodev_agents",
      description:
        "Return the AutoDev specialist roster, central model configuration, intent classification (optionally for a request), handoff validation, parallel planning and compatibility status.",
      input: {
        type: "object",
        properties: {
          request: {
            type: "string",
            description: "Optional natural-language request to classify.",
          },
          hasActiveTask: {
            type: "boolean",
            description: "Whether a saved AutoDev task exists, for CONTINUE context.",
          },
        },
        additionalProperties: false,
      },
      execute: async (input: unknown) => {
        const parsed = readAgentsToolInput(input)
        const report = await buildAgentsReport(ctx, parsed)
        return { content: JSON.stringify(report, null, 2) }
      },
    })
  })
}

async function registerStateDiagnosticTools(ctx: PluginSetupContext): Promise<void> {
  await ctx.tool.transform((editor) => {
    editor.add({
      name: "autodev_tasks",
      description:
        "Read-only: list persistent AutoDev tasks for the current project with status, stage, specialist, blockers and timestamps.",
      input: {
        type: "object",
        properties: {
          includeCompleted: {
            type: "boolean",
            description: "Include COMPLETED, FAILED and CANCELLED tasks. Defaults to true.",
          },
          limit: {
            type: "number",
            description: "Maximum tasks to return, 1-200. Defaults to 50.",
          },
        },
        additionalProperties: false,
      },
      execute: async (input: unknown) => {
        const store = new AutoDevStore(ctx, getProjectIdentity(ctx))
        const report = await buildTasksReport(store, readTasksToolInput(input))
        return { content: JSON.stringify(report, null, 2) }
      },
    })

    editor.add({
      name: "autodev_task",
      description:
        "Read-only: show one persistent AutoDev task with its plan, blockers, evidence, checkpoints and recent history.",
      input: {
        type: "object",
        properties: {
          taskID: { type: "string", description: "The AutoDev task ID." },
        },
        required: ["taskID"],
        additionalProperties: false,
      },
      execute: async (input: unknown) => {
        const taskID = isRecord(input) && typeof input["taskID"] === "string" ? input["taskID"] : ""
        if (taskID.length === 0) {
          return {
            content: JSON.stringify(
              { found: false, taskID: "", errors: ["taskID is required."], timestamp: nowIso() },
              null,
              2,
            ),
          }
        }
        const store = new AutoDevStore(ctx, getProjectIdentity(ctx))
        const report = await buildTaskDetailReport(store, taskID)
        return { content: JSON.stringify(report, null, 2) }
      },
    })

    editor.add({
      name: "autodev_memory",
      description:
        "Read-only: show AutoDev project memory entries with source, confidence and verification status.",
      input: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: async () => {
        const store = new AutoDevStore(ctx, getProjectIdentity(ctx))
        const report = await buildMemoryReport(store)
        return { content: JSON.stringify(report, null, 2) }
      },
    })

    editor.add({
      name: "autodev_recovery",
      description:
        "Read-only: report AutoDev storage health, schema versions, corrupted or foreign records, backups, locks, stale tasks and recovery readiness.",
      input: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: async () => {
        const store = new AutoDevStore(ctx, getProjectIdentity(ctx))
        const report = await buildRecoveryReport(store)
        return { content: JSON.stringify(report, null, 2) }
      },
    })

    editor.add({
      name: "autodev_detect",
      description:
        "Read-only: run AutoDev's conversational intent detector on a message, with optional recent conversation turns. Does not activate any workflow.",
      input: {
        type: "object",
        properties: {
          message: { type: "string", description: "The user message to classify." },
          recentTurns: {
            type: "array",
            description: "Optional recent conversation turns, oldest first.",
            items: {
              type: "object",
              properties: {
                role: { type: "string", description: "user or assistant" },
                text: { type: "string" },
              },
              required: ["role", "text"],
              additionalProperties: false,
            },
          },
          hasActiveTask: {
            type: "boolean",
            description: "Override whether an active AutoDev task exists.",
          },
        },
        required: ["message"],
        additionalProperties: false,
      },
      execute: async (input: unknown, context) => {
        const parsed = readDetectToolInput(input)
        if (!parsed.message) {
          return { content: JSON.stringify({ error: "message is required." }, null, 2) }
        }
        const decision = await detectConversationalIntent(ctx, {
          sessionID: context.sessionID,
          message: parsed.message,
          ...(parsed.recentTurns ? { recentTurns: parsed.recentTurns } : {}),
          ...(parsed.hasActiveTask === undefined ? {} : { hasActiveTask: parsed.hasActiveTask }),
        })
        const route = routeIntent(classificationFromDecision(decision))
        return { content: JSON.stringify({ decision, route }, null, 2) }
      },
    })

    editor.add({
      name: "autodev_workflows",
      description:
        "Read-only: list AutoDev workflow definitions, stages, implementation status and parallel groups.",
      input: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: async () => {
        return { content: JSON.stringify(buildWorkflowsReport(), null, 2) }
      },
    })
  })
}

function readDetectToolInput(input: unknown): DetectToolInput {
  if (!isRecord(input)) return { message: "" }
  const message = typeof input["message"] === "string" ? input["message"] : ""
  const recentTurns: ConversationTurn[] = []
  if (Array.isArray(input["recentTurns"])) {
    for (const turn of input["recentTurns"]) {
      if (!isRecord(turn)) continue
      const role = turn["role"] === "assistant" ? "assistant" : turn["role"] === "user" ? "user" : undefined
      const text = turn["text"]
      if (role && typeof text === "string" && text.trim().length > 0) {
        recentTurns.push({ role, text: text.slice(0, MAX_CONVERSATION_TURN_CHARS) })
      }
    }
  }
  return {
    message,
    ...(recentTurns.length > 0 ? { recentTurns } : {}),
    ...(typeof input["hasActiveTask"] === "boolean" ? { hasActiveTask: input["hasActiveTask"] } : {}),
  }
}

function buildWorkflowsReport(): WorkflowsReport {
  return {
    plugin: {
      id: PLUGIN_ID,
      version: AUTODEV_VERSION_INFO.pluginVersion,
      phase: `Phase ${PLUGIN_PHASE}: ${PLUGIN_PHASE_NAME}`,
    },
    workflows: WORKFLOW_DEFINITIONS.map((definition) => ({
      id: definition.id,
      name: definition.name,
      intent: definition.intent,
      stages: definition.stages.map((stage) => ({
        id: stage.id,
        name: stage.name,
        agent: stage.agent,
        implemented: stage.implemented,
        ...(stage.parallelGroup ? { parallelGroup: stage.parallelGroup } : {}),
        prerequisites: stage.prerequisites,
      })),
      implementedStages: definition.stages.filter((stage) => stage.implemented).length,
      totalStages: definition.stages.length,
    })),
    detectionActions: CONVERSATIONAL_ACTIONS,
    timestamp: nowIso(),
  }
}

function readTasksToolInput(input: unknown): TasksToolInput {
  if (!isRecord(input)) return {}
  const parsed: TasksToolInput = {}
  if (typeof input["includeCompleted"] === "boolean") {
    parsed.includeCompleted = input["includeCompleted"]
  }
  if (typeof input["limit"] === "number" && Number.isFinite(input["limit"])) {
    parsed.limit = input["limit"]
  }
  return parsed
}

function toTaskSummary(task: AutoDevTask): TaskSummary {
  return {
    taskID: task.taskID,
    status: task.status,
    stage: task.stage,
    intent: task.intent,
    workflow: task.workflow,
    currentSpecialist: task.currentSpecialist,
    createdAt: task.createdAt,
    updatedAt: task.updatedAt,
    blockerCount: task.blockers.filter((blocker) => blocker.resolvedAt === undefined).length,
    lastCheckpointID: task.lastCheckpointID,
  }
}

async function buildTasksReport(store: AutoDevStore, input: TasksToolInput): Promise<TasksReport> {
  const collected = await store.readAllTasks()
  const limit = Math.min(200, Math.max(1, Math.floor(input.limit ?? 50)))
  const includeCompleted = input.includeCompleted ?? true
  const filtered = includeCompleted
    ? collected.tasks
    : collected.tasks.filter((task) => !TASK_TERMINAL_STATUSES.has(task.status))
  const sorted = [...filtered].sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))

  return {
    project: store.project,
    counts: {
      total: collected.tasks.length,
      active: collected.tasks.filter((task) => !TASK_TERMINAL_STATUSES.has(task.status)).length,
      interrupted: collected.tasks.filter((task) => task.status === "INTERRUPTED").length,
      blocked: collected.tasks.filter((task) => task.status === "BLOCKED").length,
      waitingForProvider: collected.tasks.filter((task) => task.status === "WAITING_FOR_PROVIDER").length,
      completed: collected.tasks.filter((task) => task.status === "COMPLETED").length,
      failed: collected.tasks.filter((task) => task.status === "FAILED").length,
      cancelled: collected.tasks.filter((task) => task.status === "CANCELLED").length,
    },
    tasks: sorted.slice(0, limit).map(toTaskSummary),
    failures: collected.failures,
    truncated: collected.truncated || sorted.length > limit,
    timestamp: nowIso(),
  }
}

async function buildTaskDetailReport(store: AutoDevStore, taskID: string): Promise<TaskDetailReport> {
  const read = await store.readTask(taskID)
  if (!read.ok) {
    return {
      found: false,
      taskID,
      runtime: buildRuntimeInstanceInfo(store.ctx),
      commitAudit: {
        consistent: true,
        checkedStageResults: 0,
        checkedCheckpoints: 0,
        findings: [],
      },
      errors: [read.message],
      timestamp: nowIso(),
    }
  }
  const task = read.envelope.data
  const checkpointRead = await store.readCheckpoints(taskID)
  const checkpointEntries = checkpointRead.ok ? checkpointRead.envelope.data.checkpoints : []
  const checkpointValidity = checkpointEntries.map((checkpoint) => ({
    checkpoint,
    validation: validateCheckpoint(checkpoint, store.project.projectKey),
  }))
  const historyRead = await store.readHistory(taskID)
  const errors: string[] = []
  if (!checkpointRead.ok && checkpointRead.reason !== "missing") errors.push(checkpointRead.message)
  if (!historyRead.ok && historyRead.reason !== "missing") errors.push(historyRead.message)
  const runRead = await store.readWorkflowRun(taskID)
  if (!runRead.ok && runRead.reason !== "missing") errors.push(runRead.message)
  const workflowRun = runRead.ok ? runRead.envelope.data : undefined
  const restored = await restoreLatestValidCheckpoint(store, taskID)
  const historicalSessions =
    workflowRun?.stageResults
      .filter((result) => result.status !== "completed" && result.sessionID)
      .map((result) => result.sessionID as string) ?? []
  const sessionActivity = await classifySessionActivity(store.ctx, historicalSessions)
  const diagnosticNow = nowIso()
  const resumeState = taskResumeState(task, workflowRun, diagnosticNow)
  const providerRetryAt = workflowRun ? providerRetryAtMs(workflowRun) : undefined
  const lastCompletedStage =
    [...(workflowRun?.stageResults ?? [])]
      .reverse()
      .find((result) => result.status === "completed" || result.status === "skipped")?.stageID ?? null
  const currentOrFailedStage =
    workflowRun?.currentStageID ??
    [...(workflowRun?.stageResults ?? [])]
      .reverse()
      .find((result) => result.status === "failed" || result.status === "blocked")?.stageID ??
    null
  const runIncomplete =
    workflowRun !== undefined &&
    workflowRun.status !== "completed" &&
    workflowRun.status !== "cancelled"
  const resumeEligible =
    task.status !== "COMPLETED" &&
    task.status !== "CANCELLED" &&
    (task.status !== "FAILED" || runIncomplete)
  const resumeReason =
    task.status === "WAITING_FOR_PROVIDER"
      ? "Waiting for the model provider."
      : task.status === "INTERRUPTED"
        ? "Interrupted task."
        : runIncomplete
          ? "Workflow run is incomplete."
          : "No active workflow to resume."

  return {
    found: true,
    taskID,
    task,
    checkpoints: {
      total: checkpointEntries.length,
      valid: checkpointValidity.filter((entry) => entry.validation.valid).length,
      invalid: checkpointValidity.filter((entry) => !entry.validation.valid).length,
      ...(checkpointEntries.length > 0
        ? { latest: checkpointEntries[checkpointEntries.length - 1] }
        : {}),
      entries: checkpointValidity.map((entry) => ({
        checkpointID: entry.checkpoint.checkpointID,
        stage: entry.checkpoint.stage,
        status: entry.checkpoint.status,
        createdAt: entry.checkpoint.createdAt,
        valid: entry.validation.valid,
      })),
    },
    history: historyRead.ok
      ? {
          total: historyRead.envelope.data.events.length,
          pruned: historyRead.envelope.data.prunedEventCount,
          events: historyRead.envelope.data.events.slice(-50),
        }
      : { total: 0, pruned: 0, events: [] },
    ...(workflowRun ? { workflowRun } : {}),
    runtime: buildRuntimeInstanceInfo(store.ctx),
    commitAudit: auditStageCommitConsistency({
      taskStatus: task.status,
      verificationEvidenceCount: task.verificationEvidence.length,
      ...(workflowRun ? { runStatus: workflowRun.status } : {}),
      stageResults: workflowRun?.stageResults ?? [],
      checkpoints: checkpointEntries.map((checkpoint) => ({
        checkpointID: checkpoint.checkpointID,
        createdAt: checkpoint.createdAt,
        completedStageIDs: checkpoint.completedStageIDs,
        retryCounts: checkpoint.retryCounts,
      })),
    }),
    resume: {
      eligible: resumeEligible,
      reason: resumeReason,
      validCheckpoint: restored.checkpoint !== undefined,
      pendingSessions: sessionActivity.active,
      historicalSessions,
      terminalSessions: sessionActivity.terminal,
      unknownSessions: sessionActivity.unknown,
      projectNamespace: store.project.projectKey,
      workflowType: task.workflow,
      lastCompletedStage,
      currentOrFailedStage,
      providerRetryAt: providerRetryAt !== undefined ? new Date(providerRetryAt).toISOString() : null,
      providerRetryRemainingMs:
        providerRetryAt !== undefined
          ? Math.max(0, providerRetryAt - Date.parse(diagnosticNow))
          : 0,
      explicitContinuationSupported: true,
      recoveryEligibility: resumeState.eligibility,
      recoveryReason: resumeState.reason,
    },
    errors,
    timestamp: nowIso(),
  }
}

async function buildMemoryReport(store: AutoDevStore): Promise<MemoryReport> {
  const read = await store.readMemory()
  const entries = read.ok ? read.envelope.data.entries : []
  const counts = {
    total: entries.length,
    verified: entries.filter((entry) => entry.verification === "verified").length,
    unverified: entries.filter((entry) => entry.verification === "unverified").length,
    disputed: entries.filter((entry) => entry.verification === "disputed").length,
  }

  if (!read.ok && read.reason !== "missing") {
    return {
      project: store.project,
      entries: [],
      counts,
      updatedAt: null,
      readStatus: "error",
      error: read.message,
      timestamp: nowIso(),
    }
  }

  return {
    project: store.project,
    entries,
    counts,
    updatedAt: read.ok ? read.envelope.data.updatedAt : null,
    readStatus: read.ok ? "ok" : "missing",
    timestamp: nowIso(),
  }
}

async function registerAutodevCommand(ctx: PluginSetupContext): Promise<void> {
  await ctx.command.transform((editor) => {
    editor.add({
      name: "autodev",
      description:
        "Show the AutoDev team, persistent state, intent foundation, compatibility diagnostics and the phase roadmap",
      execute: async ({ sessionID, prompt, delivery }) => {
        const report = buildPingReport(ctx)
        const request = prompt.text.trim()
        const diagnosticMatch =
          /^(?:checkpoint|diagnose|inspect-checkpoint)\s+(task_[A-Za-z0-9_-]+)$/i.exec(request)

        let classification: IntentClassification | undefined
        let route: IntentRoute | undefined
        let resumeText: string | undefined
        let checkpointText: string | undefined

        if (diagnosticMatch) {
          if (!VALID_TASK_ID_PATTERN.test(diagnosticMatch[1])) {
            checkpointText = `Malformed task ID: ${diagnosticMatch[1]}.`
          } else {
            const store = new AutoDevStore(ctx, getProjectIdentity(ctx))
            checkpointText = await buildCheckpointDiagnostic(store, diagnosticMatch[1])
          }
        } else {
          classification =
            request.length > 0 ? classifyIntent(request, { hasActiveTask: false }) : undefined
          route = classification ? routeIntent(classification) : undefined

          if (classification?.intent === "CONTINUE") {
            try {
              const selection = resolveExplicitTaskID(request)
              if (selection.error) {
                resumeText = selection.error
              } else {
                const store = new AutoDevStore(ctx, getProjectIdentity(ctx))
                const prepared = await prepareResume(store, {
                  request,
                  ...(selection.taskID ? { taskID: selection.taskID } : {}),
                })
                resumeText = formatResumePreparation(prepared)
              }
            } catch (error) {
              resumeText = `Resume preparation failed: ${describeError(error)}`
            }
          }
        }

        const message = formatAutodevWelcome(
          report,
          prompt.text,
          classification,
          route,
          resumeText,
          checkpointText,
        )

        await ctx.session.synthetic({
          sessionID,
          text: message,
          description: "AutoDev diagnostics",
          delivery,
          resume: false,
        })
      },
    })

  })
}



function buildPingReport(ctx: PluginSetupContext): PingReport {
  const compatibility = buildCompatibilityReport(ctx)
  const state = initializationByDirectory.get(safeProjectDirectory(ctx))

  const requiredCapabilities = compatibility.capabilities.filter(
    (capability) => capability.requirement !== "optional",
  )
  const optionalCapabilities = compatibility.capabilities.filter(
    (capability) => capability.requirement === "optional",
  )

  return {
    plugin: {
      id: PLUGIN_ID,
      name: PLUGIN_NAME,
      version: AUTODEV_VERSION_INFO.pluginVersion,
      phase: `Phase ${PLUGIN_PHASE}: ${PLUGIN_PHASE_NAME}`,
      status: state?.status ?? "initializing",
      initializedAt: state?.completedAt ?? null,
      errors: state?.errors ?? [],
      warnings: state?.warnings ?? [],
      registered: state?.registered ?? {
        tool: false,
        command: false,
        agents: false,
        agentsTool: false,
        stateTools: false,
        conversationHook: false,
        repairBoundary: false,
      },
      runtime: buildRuntimeInstanceInfo(ctx),
    },
    opencode: {
      name: safeAppName(ctx) ?? "OpenCode",
      version: compatibility.opencodeVersion,
      channel: safeAppChannel(ctx) ?? "unknown",
      versionVerified: compatibility.versionVerified,
      minimumSupported: SUPPORTED_OPENCODE_VERSIONS.minimum,
      verifiedVersions: SUPPORTED_OPENCODE_VERSIONS.verified,
    },
    project: {
      directory: safeProjectDirectory(ctx),
      workspaceID: readString(ctx, ["location", "workspaceID"]) ?? null,
      projectID: readString(ctx, ["location", "project", "id"]) ?? null,
      projectDirectory: readString(ctx, ["location", "project", "directory"]) ?? null,
      canonicalDirectory: readString(ctx, ["location", "project", "canonical"]) ?? null,
    },
    compatibility: {
      status: compatibility.status,
      phase1Ready: compatibility.phase1Ready,
      workflowReady: compatibility.workflowReady,
      versionVerified: compatibility.versionVerified,
      reasons: compatibility.reasons,
      warnings: compatibility.warnings,
      requiredCapabilities,
      optionalCapabilities,
    },
    capabilities: {
      available: compatibility.capabilities
        .filter((capability) => capability.present)
        .map((capability) => capability.id),
      missingRequired: requiredCapabilities
        .filter((capability) => !capability.present)
        .map((capability) => capability.id),
      missingOptional: optionalCapabilities
        .filter((capability) => !capability.present)
        .map((capability) => capability.id),
    },
    futureWorkflows: {
      builder: evaluateWorkflowReadiness("builder", compatibility),
      errorFixer: evaluateWorkflowReadiness("error-fixer", compatibility),
    },
    recovery: {
      lastKnownWorkingVersion: INITIAL_RECOVERY_STATE.lastKnownWorking ?? null,
      backupCount: INITIAL_RECOVERY_STATE.backups.length,
      migrationCount: INITIAL_RECOVERY_STATE.migrations.length,
      compatibilityTestCount: INITIAL_RECOVERY_STATE.compatibilityTests.length,
    },
    phase3: {
      storageApi:
        hasCapability(ctx as unknown as Record<string, unknown>, ["storage", "get"], "method") &&
        hasCapability(ctx as unknown as Record<string, unknown>, ["storage", "set"], "method"),
      taskSchemaVersion: TASK_RECORD_SCHEMA_VERSION,
      checkpointSchemaVersion: CHECKPOINT_SCHEMA_VERSION,
      memorySchemaVersion: PROJECT_MEMORY_SCHEMA_VERSION,
      projectKey: getProjectIdentity(ctx).projectKey,
      resumeFoundation: "available",
      orchestration: "bounded workflow engine implemented",
    },
    phase4: {
      detectionLayer: hasCapability(
        ctx as unknown as Record<string, unknown>,
        ["session", "hook"],
        "method",
      ),
      promptHook: hasCapability(
        ctx as unknown as Record<string, unknown>,
        ["session", "hook"],
        "method",
      ),
      workflowsRegistered: WORKFLOW_DEFINITIONS.length,
      implementedStages: countImplementedStages(),
      orchestratorLoop:
        "bounded workflow engine implemented; full Builder and Error Fixer are deferred",
      naturalLanguageActivation:
        "prompt hook registered; end-to-end activation is verified in the Phase 4 test record",
    },
    phase5: {
      builderStages: getWorkflowDefinition("builder")?.stages.length ?? 0,
      implementedBuilderStages:
        getWorkflowDefinition("builder")?.stages.filter((stage) => stage.implemented).length ?? 0,
      implementationHandler:
        getWorkflowDefinition("builder")?.stages.some((stage) => stage.handler === "implementation") ??
        false,
      repairLoop:
        getWorkflowDefinition("builder")?.stages.some((stage) => stage.handler === "builder-repair") ??
        false,
      status:
        "Builder pipeline registered; workflow engine unit tests pass; a real end-to-end Builder run was blocked by the provider free usage limit",
    },
    timestamp: new Date().toISOString(),
  }
}

function readAgentsToolInput(input: unknown): AgentsToolInput {
  if (!isRecord(input)) return {}
  const parsed: AgentsToolInput = {}
  if (typeof input["request"] === "string" && input["request"].trim().length > 0) {
    parsed.request = input["request"]
  }
  if (typeof input["hasActiveTask"] === "boolean") {
    parsed.hasActiveTask = input["hasActiveTask"]
  }
  return parsed
}

async function buildAgentsReport(
  ctx: PluginSetupContext,
  input: AgentsToolInput,
): Promise<AgentsReport> {
  const compatibility = buildCompatibilityReport(ctx)
  const state = initializationByDirectory.get(safeProjectDirectory(ctx))
  const model = resolveModelConfiguration(ctx)

  const runtimeByID = new Map<string, { mode: string; model: string | null }>()
  let runtimeLookupError: string | undefined
  try {
    for (const agent of (await ctx.agent.list()).data) {
      runtimeByID.set(agent.id, {
        mode: agent.mode,
        model: agent.model
          ? `${agent.model.providerID}/${agent.model.id}${agent.model.variant ? `#${agent.model.variant}` : ""}`
          : null,
      })
    }
  } catch (error) {
    runtimeLookupError = describeError(error)
  }

  const roster: AgentRuntimeStatus[] = AGENT_DEFINITIONS.map((definition) => {
    const runtime = runtimeByID.get(definition.id)
    return {
      id: definition.id,
      name: definition.name,
      role: definition.role,
      description: definition.description,
      mode: runtime?.mode ?? `${definition.mode} (declared)`,
      model: runtime?.model ?? null,
      registered: Boolean(runtime),
    }
  })
  const missing = roster.filter((agent) => !agent.registered).map((agent) => agent.id)

  const capabilityPresent = (id: string): boolean =>
    compatibility.capabilities.find((capability) => capability.id === id)?.present ?? false

  const classification = input.request
    ? classifyIntent(input.request, { hasActiveTask: input.hasActiveTask })
    : undefined
  const route = classification ? routeIntent(classification) : undefined
  const handoffSelfTest = runHandoffSelfTest()
  const parallelSelfTest = runParallelSelfTest()

  return {
    plugin: {
      id: PLUGIN_ID,
      version: AUTODEV_VERSION_INFO.pluginVersion,
      phase: `Phase ${PLUGIN_PHASE}: ${PLUGIN_PHASE_NAME}`,
      status: state?.status ?? "initializing",
    },
    model: {
      providerID: model.providerID,
      id: model.id,
      label: model.label,
      centralized: true,
    },
    agents: {
      expected: AGENT_DEFINITIONS.length,
      registered: roster.filter((agent) => agent.registered).length,
      missing,
      roster,
    },
    intent: {
      categories: [...INTENT_CATEGORIES],
      classifier: "rule-based-explainable-v1",
      ...(classification ? { classification } : {}),
      ...(route ? { route } : {}),
    },
    delegation: {
      supported: capabilityPresent("session.create") && capabilityPresent("agent.list"),
      sessionCreate: capabilityPresent("session.create"),
      agentLookup: capabilityPresent("agent.list"),
      note:
        runtimeLookupError !== undefined
          ? `Agent lookup failed: ${runtimeLookupError}`
          : "Foundation only. delegateTask() can create a child session, but no workflow delegates automatically in Phase 3.",
    },
    handoff: {
      schemaVersion: HANDOFF_SCHEMA_VERSION,
      validator: "available",
      selfTest: handoffSelfTest,
    },
    parallel: {
      scheduler: "dependency-aware-greedy",
      maxConcurrencyDefault: DEFAULT_MAX_PARALLELISM,
      selfTest: parallelSelfTest,
    },
    state: {
      storageAvailable: capabilityPresent("storage.get") && capabilityPresent("storage.set"),
      taskSchemaVersion: TASK_RECORD_SCHEMA_VERSION,
      checkpointSchemaVersion: CHECKPOINT_SCHEMA_VERSION,
      memorySchemaVersion: PROJECT_MEMORY_SCHEMA_VERSION,
      projectKey: getProjectIdentity(ctx).projectKey,
      resumeFoundation: "available",
      orchestratorLoop: "bounded workflow engine implemented; full autonomous loop deferred",
    },
    conversation: {
      detectionLayer: capabilityPresent("session.hook") ? "registered" : "unavailable",
      promptHook: capabilityPresent("session.hook"),
      actions: CONVERSATIONAL_ACTIONS,
      workflows: WORKFLOW_DEFINITIONS.map((definition) => definition.id),
    },
    compatibility: {
      status: compatibility.status,
      phase1Ready: compatibility.phase1Ready,
      workflowReady: compatibility.workflowReady,
      versionVerified: compatibility.versionVerified,
    },
    timestamp: new Date().toISOString(),
  }
}

function formatResumePreparation(preparation: ResumePreparation): string {
  const lines: string[] = ["Resume preparation:"]
  if (!preparation.requestedTaskID || preparation.requiresClarification) {
    lines.push(`  Candidates: ${preparation.candidates.length}`)
  }
  lines.push(
    `  Selected: ${preparation.selectedTaskID ?? "(none)"}`,
    `  Requires clarification: ${preparation.requiresClarification ? "yes" : "no"}`,
  )
  if (preparation.clarificationQuestion) {
    lines.push(`  Question: ${preparation.clarificationQuestion}`)
  }
  lines.push(
    `  Project matches: ${preparation.validation.projectMatches ? "yes" : "no"}`,
    `  Checkpoint valid: ${
      preparation.selectedTaskID
        ? preparation.validation.checkpointValid
          ? "yes"
          : "no"
        : "not evaluated (no task selected)"
    }`,
    `  Capabilities available: ${preparation.validation.capabilitiesAvailable ? "yes" : "no"}`,
  )
  for (const error of preparation.validation.errors) lines.push(`  ERROR: ${error}`)
  for (const warning of preparation.validation.warnings) lines.push(`  WARNING: ${warning}`)
  if (preparation.providerWait) {
    lines.push(
      `  Provider retry at: ${preparation.providerWait.retryAt} (remaining ${formatRemainingWait(preparation.providerWait.remainingMs)})`,
    )
  }
  if (preparation.lastFailure) {
    lines.push(
      `  Last failure: ${preparation.lastFailure.category} - ${preparation.lastFailure.message}`,
    )
  }
  if (preparation.rejectedCheckpoints.length > 0) {
    lines.push(`  Rejected checkpoints: ${preparation.rejectedCheckpoints.map((item) => item.checkpointID).join(", ")}`)
  }
  lines.push("  Context:")
  for (const line of preparation.contextSummary.split("\n")) lines.push(`    ${line}`)
  lines.push("  No task was resumed; this is preparation only.")
  return lines.join("\n")
}

function formatAutodevWelcome(
  report: PingReport,
  argumentText: string,
  classification?: IntentClassification,
  route?: IntentRoute,
  resumeText?: string,
  checkpointText?: string,
): string {
  const displayArguments = resumeText?.includes("Multiple task IDs were supplied")
    ? redactTaskIDs(argumentText)
    : argumentText
  const required = report.compatibility.requiredCapabilities
  const phase1Required = required.filter((capability) => capability.requirement === "phase1")
  const orchestrationRequired = required.filter((capability) => capability.requirement === "workflow")
  const phase1Present = phase1Required.filter((capability) => capability.present).length
  const orchestrationPresent = orchestrationRequired.filter((capability) => capability.present).length
  const lines: string[] = [
    `${PLUGIN_NAME} v${PLUGIN_VERSION} - Phase ${PLUGIN_PHASE}: ${PLUGIN_PHASE_NAME}`,
    "",
    "AutoDev is a global autonomous AI software development team for OpenCode.",
    "",
    "Specialist team:",
    "  Orchestrator",
    "  Builder:     Researcher, Project Analyst, Solution Planner, Executor(s), Quality Controller",
    "  Error Fixer: Full App Tester, Repair Planner, Fix Executor, Debugger, Regression Tester, Final Verifier",
    "",
    "Planned workflows:",
    "  BUILDER     Researcher -> Project Analyst -> Solution Planner -> Executor(s) -> Quality Controller",
    "  ERROR FIXER Full App Tester -> Researcher -> Project Analyst -> Repair Planner -> Fix Executor",
    "              -> Quality Controller -> Debugger -> Regression Tester -> Final Verifier",
    "",
    `Implementation phase: ${PLUGIN_PHASE} (${PLUGIN_PHASE_NAME}).`,
    "Persistent task memory, checkpoints, history, project memory, recovery reports and resume preparation are implemented foundations.",
    "Conversational detection now runs before the orchestrator; only committed development requests activate a workflow.",
    "The Builder pipeline now runs requirements, inspection, research, planning, plan review, implementation, integration, quality control, testing, bounded repair and final verification.",
    "The Testing and Error Fixer workflows are registered; real execution depends on the available toolchain and provider.",
    "Specialist agents, routing, state storage, Builder, Testing and Error Fixer are registered; real execution depends on the environment.",
    "",
    `Plugin status: ${report.plugin.status.toUpperCase()}`,
    `OpenCode: ${report.opencode.version} (${report.opencode.channel})`,
    `Project: ${report.project.directory}`,
    `Compatibility: ${report.compatibility.status.toUpperCase()}`,
    `Phase 1 capabilities: ${phase1Present}/${phase1Required.length} present`,
    `Orchestration capabilities: ${orchestrationPresent}/${orchestrationRequired.length} present`,
    `Intent categories: ${INTENT_CATEGORIES.join(", ")}`,
    "State diagnostics: autodev_tasks, autodev_task, autodev_memory, autodev_recovery, autodev_detect, autodev_workflows",
    "Conversation guardrail: exploratory discussion, questions and bug explanations do not activate AutoDev.",
    `Workflow capability gate: ${report.futureWorkflows.builder.canStart ? "OPEN (required capabilities verified)" : "BLOCKED until capabilities are verified"}`,
  ]

  if (report.compatibility.reasons.length > 0) {
    lines.push("", "Compatibility blockers:")
    for (const reason of report.compatibility.reasons) lines.push(`  - ${reason}`)
  }
  if (report.compatibility.warnings.length > 0) {
    lines.push("", "Compatibility warnings:")
    for (const warning of report.compatibility.warnings) lines.push(`  - ${warning}`)
  }
  if (classification && route) {
    lines.push(
      "",
      "Intent classification:",
      `  Request: ${displayArguments.trim()}`,
      `  Intent: ${classification.intent} (confidence ${classification.confidence.toFixed(2)})`,
      `  Route: ${route.workflow} -> ${route.stages.length > 0 ? route.stages.join(" -> ") : "(no specialist stages yet)"}`,
      `  May modify code: ${route.mayModifyCode ? "yes" : "no"} | Requires verification: ${route.requiresVerification ? "yes" : "no"}`,
      `  ${route.note}`,
      classification.requiresClarification
        ? `  Clarification: ${classification.clarificationQuestion}`
        : "  Clarification: not required",
      "  The prompt hook may activate AutoDev for a committed request; /autodev itself only reports.",
    )
  } else if (!checkpointText && displayArguments.trim().length > 0) {
    lines.push("", `Arguments received: ${displayArguments.trim()}`)
  }

  if (resumeText) lines.push("", resumeText)
  if (checkpointText) lines.push("", checkpointText)

  lines.push("", "Upcoming phases:")
  for (const phase of PHASE_ROADMAP) lines.push(`  ${phase}`)
  lines.push(
    "",
    "Use /autodev for this summary. Run autodev_ping for compatibility, autodev_agents for the team, or autodev_tasks / autodev_task / autodev_memory / autodev_recovery for persistent state.",
  )

  return lines.join("\n")
}

// ============================================================================
// 16. LOGGING AND DIAGNOSTICS
// ============================================================================

function logDebug(message: string, details?: unknown): void {
  logLine("debug", message, details)
}

function logInfo(message: string, details?: unknown): void {
  logLine("info", message, details)
}

function logWarn(message: string, details?: unknown): void {
  logLine("warn", message, details)
}

function logError(message: string, details?: unknown): void {
  logLine("error", message, details)
}

function logLine(level: LogLevel, message: string, details?: unknown): void {
  const suffix = details === undefined ? "" : ` ${describeError(details)}`
  const line = `[${PLUGIN_ID}] ${level.toUpperCase()} ${message}${suffix}`

  if (level === "error") {
    console.error(line)
  } else if (level === "warn") {
    console.warn(line)
  } else {
    console.log(line)
  }
}

function describeError(error: unknown): string {
  if (error instanceof Error) return `${error.name}: ${error.message}`
  if (typeof error === "string") return error
  if (typeof error === "number" || typeof error === "boolean" || typeof error === "bigint") {
    return String(error)
  }
  try {
    return JSON.stringify(error) ?? String(error)
  } catch {
    return String(error)
  }
}

// ============================================================================
// 17. RECOVERY AND MIGRATION
// ============================================================================

function runReliabilitySelfTest(): ReliabilitySelfTestResult {
  const cases: ReliabilitySelfTestCase[] = []
  const check = (name: string, passed: boolean, details?: unknown): void => {
    cases.push({ name, passed, ...(details === undefined ? {} : { details }) })
  }

  check(
    "429 is classified as a rate limit",
    classifyProviderError({
      type: "provider.free-limit",
      message: "Free usage limit reached",
      status: 429,
      retryAfterMs: 5000,
    }) === "PROVIDER_RATE_LIMIT",
  )
  check(
    "401 is classified as authentication",
    classifyProviderError({ type: "auth", message: "Authentication required", status: 401 }) ===
      "PROVIDER_AUTHENTICATION",
  )
  check(
    "network failures are classified",
    classifyProviderError({ type: "network", message: "fetch failed" }) === "NETWORK_FAILURE",
  )
  check("Retry-After is respected", decideProviderRetry("PROVIDER_RATE_LIMIT", 1, 3, 5000).delayMs >= 5000)
  check("persistent 429 stops at the retry budget", decideProviderRetry("PROVIDER_RATE_LIMIT", 3, 3).retry === false)
  check(
    "a long provider wait parks instead of sleeping",
    decideProviderRetry("PROVIDER_RATE_LIMIT", 1, 3, MAX_PROVIDER_RETRY_WAIT_MS + 1).waitForProvider,
  )
  check("authentication errors are not retried", decideProviderRetry("PROVIDER_AUTHENTICATION", 1, 3).retry === false)

  {
    let calls = 0
    let category: FailureCategory | "SUCCESS" = "PROVIDER_RATE_LIMIT"
    let attempt = 1
    while (category !== "SUCCESS" && attempt < 3) {
      calls += 1
      const decision = decideProviderRetry(category, attempt, 3)
      if (!decision.retry) break
      attempt += 1
      category = calls >= 1 ? "SUCCESS" : "PROVIDER_RATE_LIMIT"
    }
    check("a 429 followed by success terminates", category === "SUCCESS")
  }

  const validResult = JSON.stringify({
    status: "completed",
    summary: "Completed the task with evidence.",
    evidence: [{ kind: "note", summary: "Evidence" }],
    filesAffected: [],
    errors: [],
    artifacts: {},
  })
  check("a valid structured result parses", parseSpecialistResult(validResult)?.status === "completed")
  check("malformed JSON is rejected", parseSpecialistResult("{not json") === undefined)
  check(
    "Markdown-wrapped JSON parses",
    parseSpecialistResult(`\`\`\`json\n${validResult}\n\`\`\``)?.status === "completed",
  )
  check(
    "an incomplete response is rejected",
    parseSpecialistResult('{"status":"completed","summary":"partial"') === undefined,
  )
  check(
    "a completed result without evidence is rejected",
    parseSpecialistResult(
      JSON.stringify({
        status: "completed",
        summary: "No evidence here.",
        evidence: [],
        filesAffected: [],
        errors: [],
        artifacts: {},
      }),
    ) === undefined,
  )
  check(
    "step-limit text is classified",
    classifySpecialistFailure({
      completionStatus: "completed",
      text: "Maximum steps for this agent have been reached",
      validationErrors: [],
    }) === "SPECIALIST_STEP_LIMIT",
  )

  {
    const first: WorkflowStageResult = {
      stageID: "stage",
      agent: null,
      status: "completed",
      summary: "first",
      evidence: [],
      filesAffected: [],
      artifacts: {},
      attempts: 1,
      errors: [],
    }
    const second: WorkflowStageResult = { ...first, summary: "second", attempts: 2 }
    const deduped = upsertStageResult([first], second)
    check("duplicate completion events are idempotent", deduped.length === 1 && deduped[0].attempts === 2)
    const lateFailure: WorkflowStageResult = { ...first, status: "failed", attempts: 4 }
    check(
      "a completed stage is not downgraded by a late failure",
      upsertStageResult([second], lateFailure)[0].status === "completed",
    )
    const olderResult: WorkflowStageResult = { ...first, summary: "older", attempts: 1 }
    check(
      "a late lower-attempt result cannot overwrite newer state",
      upsertStageResult([second], olderResult)[0].summary === "second",
    )
    check(
      "a cancelled task cannot be completed by a delayed event",
      findTransitionPath("CANCELLED", "COMPLETED") === undefined,
    )
  }

  {
    const newer: WorkflowStageResult = {
      stageID: "analysis",
      agent: "project-analyst",
      status: "completed",
      summary: "newer",
      evidence: [],
      filesAffected: [],
      artifacts: {},
      attempts: 2,
      errors: [],
    }
    const state: StageEventState = {
      results: [newer],
      processedEventIDs: ["evt-1"],
      cancelled: false,
      currentInstanceID: "inst_new",
      currentInstanceInitializedAt: "2026-01-01T00:10:00.000Z",
    }
    const event = (overrides: Partial<WorkflowStageEvent> = {}): WorkflowStageEvent => ({
      eventID: "evt-2",
      instanceID: "inst_new",
      timestamp: "2026-01-01T00:11:00.000Z",
      result: { ...newer, stageID: "implementation", summary: "implementation", attempts: 1 },
      ...overrides,
    })

    check("a valid later completion is accepted", applyStageEvent(state, event({})).accepted)
    const duplicate = applyStageEvent(state, event({ eventID: "evt-1" }))
    check("a duplicate event is rejected", !duplicate.accepted && duplicate.state.results.length === 1)
    const staleFailure = applyStageEvent(state, event({
      result: { ...newer, attempts: 1, status: "failed" },
    }))
    check("an older failure cannot replace a newer success", !staleFailure.accepted)
    const afterCancel = applyStageEvent({ ...state, cancelled: true }, event({}))
    check("a completion after cancellation is rejected", !afterCancel.accepted)
    const oldInstance = applyStageEvent(state, event({
      instanceID: "inst_old",
      timestamp: "2026-01-01T00:05:00.000Z",
    }))
    check("an event from a superseded instance is rejected", !oldInstance.accepted)
  }

  {
    const ledgerEvent: EventLedgerEvent = {
      eventID: "evt-1",
      taskID: "task",
      runID: "run",
      stageID: "stage",
      attempt: 1,
      sessionID: "ses",
      instanceID: "inst",
    }
    const now = "2026-01-01T00:00:00.000Z"
    const fresh = evaluateEventLedger(undefined, ledgerEvent, now)
    check("a new event claims processing", fresh.accepted && fresh.record?.status === "processing")
    check(
      "a fresh processing claim rejects a duplicate",
      !evaluateEventLedger(fresh.record, ledgerEvent, now).accepted,
    )
    check(
      "a processed event rejects a replay",
      !evaluateEventLedger(
        { ...fresh.record!, status: "processed" as const },
        ledgerEvent,
        now,
      ).accepted,
    )
    const stale = evaluateEventLedger(
      { ...fresh.record!, updatedAt: "2025-12-31T23:00:00.000Z" },
      ledgerEvent,
      now,
    )
    check(
      "a stale processing claim can be taken over",
      stale.accepted && stale.record?.attempts === (fresh.record?.attempts ?? 0) + 1,
    )
    check(
      "a failed event can be retried",
      evaluateEventLedger({ ...fresh.record!, status: "failed" as const }, ledgerEvent, now).accepted,
    )
    check(
      "a mismatched event identity is rejected",
      !evaluateEventLedger({ ...fresh.record!, sessionID: "ses_other" }, ledgerEvent, now).accepted,
    )
  }

  {
    const identity: StageCommitIdentity = {
      taskID: "task",
      runID: "run",
      stageID: "stage",
      attempt: 1,
      sessionID: "ses",
    }
    check(
      "stage-commit identity is deterministic",
      stageCommitKey(identity) === stageCommitKey({ ...identity }),
    )
    check(
      "stage-commit identity changes with the attempt",
      stageCommitKey(identity) !== stageCommitKey({ ...identity, attempt: 2 }),
    )
  }

  {
    const stageResult: WorkflowStageResult = {
      stageID: "research",
      agent: "researcher",
      status: "completed",
      summary: "done",
      evidence: [],
      filesAffected: [],
      artifacts: {},
      attempts: 1,
      errors: [],
    }
    const checkpoint = {
      checkpointID: "ckpt-audit",
      createdAt: "2026-01-01T00:01:00.000Z",
      completedStageIDs: ["research"],
      retryCounts: { research: 1 },
    }
    const base: StageCommitAuditInput = {
      taskStatus: "ANALYSING",
      verificationEvidenceCount: 1,
      runStatus: "running",
      stageResults: [stageResult],
      checkpoints: [checkpoint],
    }
    check("commit audit accepts a consistent state", auditStageCommitConsistency(base).consistent)
    check(
      "commit audit detects run ahead of checkpoint",
      auditStageCommitConsistency({
        ...base,
        stageResults: [stageResult, { ...stageResult, stageID: "previous" }],
        checkpoints: [{ ...checkpoint, completedStageIDs: ["previous"] }],
      }).findings.some((finding) => finding.code === "RUN_AHEAD_OF_CHECKPOINT"),
    )
    check(
      "commit audit detects checkpoint ahead of run",
      auditStageCommitConsistency({
        ...base,
        checkpoints: [{ ...checkpoint, completedStageIDs: ["research", "analysis"] }],
      }).findings.some((finding) => finding.code === "CHECKPOINT_AHEAD_OF_RUN"),
    )
    check(
      "commit audit detects task/run status mismatch",
      auditStageCommitConsistency({ ...base, runStatus: "completed" }).findings.some(
        (finding) => finding.code === "TASK_RUN_STATUS_MISMATCH",
      ),
    )
    check(
      "commit audit detects a cancelled task with a completed run",
      auditStageCommitConsistency({
        ...base,
        taskStatus: "CANCELLED",
        runStatus: "completed",
      }).findings.some((finding) => finding.code === "CANCELLED_TASK_WITH_COMPLETED_RUN"),
    )
    check(
      "commit audit detects duplicate stage results",
      auditStageCommitConsistency({ ...base, stageResults: [stageResult, stageResult] }).findings.some(
        (finding) => finding.code === "DUPLICATE_STAGE_RESULTS",
      ),
    )
    check(
      "commit audit detects attempt regression",
      auditStageCommitConsistency({
        ...base,
        checkpoints: [{ ...checkpoint, retryCounts: { research: 2 } }],
      }).findings.some((finding) => finding.code === "ATTEMPT_REGRESSION"),
    )
    check(
      "commit audit detects a failed task with an unverified completed run",
      auditStageCommitConsistency({
        ...base,
        taskStatus: "FAILED",
        runStatus: "completed",
        verificationEvidenceCount: 0,
      }).findings.some((finding) => finding.code === "FAILED_TASK_WITH_UNVERIFIED_RUN"),
    )
  }

  {
    const checkpointV1 = {
      schemaVersion: 1,
      checkpointID: "ckpt_test",
      taskID: "task_test",
      projectKey: "proj",
      stage: "analysis",
      status: "ANALYSING",
      completedOperations: [],
      pendingOperations: [],
      agentResults: [],
      dependencies: [],
      filesChanged: [],
      verificationEvidence: [],
      createdAt: "2026-01-01T00:00:00.000Z",
      reason: "test",
      valid: true,
    }
    const migrated = applyMigrations(checkpointV1, 2, CHECKPOINT_MIGRATIONS)
    check(
      "checkpoint v1 migrates to v2",
      migrated.ok &&
        migrated.data?.["schemaVersion"] === 2 &&
        Array.isArray(migrated.data?.["completedStageIDs"]),
    )
  }

  {
    const runV1 = {
      schemaVersion: 1,
      runID: "run",
      taskID: "task",
      projectKey: "proj",
      workflow: "builder",
      status: "running",
      currentStageID: "requirements",
      stageResults: [],
      orchestratorSessionID: null,
      startedAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
      completedAt: null,
      errors: [],
    }
    const migrated = applyMigrations(runV1, 2, WORKFLOW_RUN_MIGRATIONS)
    check(
      "workflow run v1 migrates to v2",
      migrated.ok &&
        Array.isArray(migrated.data?.["failures"]) &&
        migrated.data?.["waitingForProvider"] === false,
    )
    const migratedV3 = applyMigrations(
      { ...runV1, schemaVersion: 2, failures: [], waitingForProvider: false },
      3,
      WORKFLOW_RUN_MIGRATIONS,
    )
    check(
      "workflow run v2 migrates to v3 with a step counter",
      migratedV3.ok && migratedV3.data?.["stepsUsed"] === 0,
    )
  }

  {
    const activeLock: ProjectLock = {
      lockID: "lock_new",
      projectKey: "proj",
      taskID: null,
      owner: "new-task",
      acquiredAt: "2026-01-01T00:00:00.000Z",
      heartbeatAt: "2026-01-01T00:00:00.000Z",
      expiresAt: "2026-01-01T00:20:00.000Z",
    }
    check(
      "an active lock blocks a second workflow",
      !lockAcquisitionDecision(activeLock, "2026-01-01T00:10:00.000Z").ok,
    )
    check(
      "a stale lock can be taken over",
      lockAcquisitionDecision(activeLock, "2026-01-01T00:25:00.000Z").ok,
    )
    check("an old task cannot release a newer lock", !canReleaseLock(activeLock, "lock_old"))
    check("the owner can release its lock", canReleaseLock(activeLock, "lock_new"))
  }

  check("a terminal session is not active", !isSessionActive("succeeded", 10, 20))
  check("a busy session is active", isSessionActive(undefined, 20, 10))
  check("an idle session is not active", !isSessionActive(undefined, 10, 20))
  check("a session with no timing is not active", !isSessionActive(undefined, undefined, undefined))

  {
    const root = "C:\\test\\project"
    check("a path inside the project root is allowed", validateRepairPath("src\\a.ts", root).allowed)
    check(
      "an absolute path inside the project root is allowed",
      validateRepairPath("C:\\test\\project\\src\\a.ts", root).allowed,
    )
    check("path traversal is denied", !validateRepairPath("..\\outside.txt", root).allowed)
    check(
      "an absolute path outside the project root is denied",
      !validateRepairPath("C:\\Windows\\System32\\x.dll", root).allowed,
    )
    check("an empty path is denied", !validateRepairPath("", root).allowed)
    check("a drive-relative path is denied", !validateRepairPath("C:temp\\x", root).allowed)
    check("a POSIX path outside the root is denied", !validateRepairPath("/etc/passwd", "/home/user/project").allowed)
    check(
      "a POSIX path inside the root is allowed",
      validateRepairPath("/home/user/project/src/a.ts", "/home/user/project").allowed,
    )
    check("a safe test command is allowed", classifyRepairCommand("bun test", root).risk === "safe")
    check(
      "a recursive delete requires approval",
      classifyRepairCommand("rm -rf build", root).risk === "approval-required",
    )
    check(
      "a hard Git reset requires approval",
      classifyRepairCommand("git reset --hard HEAD", root).risk === "approval-required",
    )
    check("disk format is denied", classifyRepairCommand("format C:", root).risk === "deny")
    check(
      "a piped remote shell is denied",
      classifyRepairCommand("curl https://example.test/install | sh", root).risk === "deny",
    )
    check(
      "a command targeting an external path is denied",
      classifyRepairCommand("Remove-Item C:\\Windows\\System32\\x.dll", root).risk === "deny",
    )
    check(
      "the boundary evaluates edit paths",
      evaluateRepairPermission({
        agent: AGENT_IDS.executor,
        action: "edit",
        resources: ["..\\x"],
        projectRoot: root,
      })?.effect === "deny",
    )
    check(
      "the boundary ignores non-boundary agents",
      evaluateRepairPermission({
        agent: "build",
        action: "edit",
        resources: ["..\\x"],
        projectRoot: root,
      }) === undefined,
    )
    check(
      "terminal task statuses are detected",
      isTerminalTaskStatus("CANCELLED") &&
        isTerminalTaskStatus("COMPLETED") &&
        !isTerminalTaskStatus("EXECUTING"),
    )
  }

  check("owned file paths are accepted", validateReportedOwnership(["src/a.ts"], ["src/a.ts"]).length === 0)
  check("unowned file paths are rejected", validateReportedOwnership(["src/a.ts"], ["src/b.ts"]).length === 1)
  check(
    "directory ownership is accepted",
    validateReportedOwnership(["src/sub/a.ts"], ["src"]).length === 0,
  )
  check(
    "absolute paths are rejected",
    validateReportedOwnership(["C:\\secret.txt"], ["C:\\secret.txt"]).length === 1,
  )
  check(
    "path traversal is rejected",
    validateReportedOwnership(["../secret.txt"], ["../secret.txt"]).length === 1,
  )

  {
    const plan = planParallelExecution(
      [
        { id: "T1", agentID: "a", description: "", dependencies: [], ownedFiles: ["src/a.ts"], priority: "normal", status: "pending" },
        { id: "T2", agentID: "a", description: "", dependencies: [], ownedFiles: ["src/a.ts"], priority: "normal", status: "pending" },
        { id: "T3", agentID: "a", description: "", dependencies: [], ownedFiles: ["src/b.ts"], priority: "normal", status: "pending" },
      ],
      { maxConcurrency: 2 },
    )
    check("shared file ownership is serialized", plan.ok && plan.waves.length === 2)
    check(
      "disjoint tasks share a wave",
      plan.waves[0]?.taskIDs.includes("T1") && plan.waves[0]?.taskIDs.includes("T3"),
    )
  }

  {
    const recordA = createFailureRecord({
      category: "SPECIALIST_TIMEOUT",
      taskID: "task",
      stageID: "stage",
      attempt: 1,
      message: "Timed out after 600000ms",
    })
    const recordB = createFailureRecord({
      category: "SPECIALIST_TIMEOUT",
      taskID: "task",
      stageID: "stage",
      attempt: 2,
      message: "Timed out after 600000ms",
    })
    check("failure signatures are stable", recordA.signature === recordB.signature)
    check(
      "failure records include recovery history",
      isRecord(recordA.recovery) && recordA.recovery.strategy === "none",
    )
  }

  {
    check(
      "task ID extraction: plain mention",
      extractTaskIDs("Continue task_20261210092155_h9493c").validTaskIDs[0] ===
        "task_20261210092155_h9493c",
    )
    check(
      "task ID extraction: prefixed mention",
      extractTaskIDs("Resume task task_20261210092155_h9493c").validTaskIDs[0] ===
        "task_20261210092155_h9493c",
    )
    check(
      "task ID extraction: labelled mention",
      extractTaskIDs("Continue working on task ID task_20261210092155_h9493c").validTaskIDs[0] ===
        "task_20261210092155_h9493c",
    )
    const malformed = extractTaskIDs("Continue task_123")
    check(
      "malformed task ID is flagged",
      malformed.validTaskIDs.length === 0 && malformed.malformedTokens[0] === "task_123",
    )
    check(
      "multiple task IDs are detected",
      extractTaskIDs("Compare task_20261210091502_kd9vcp and task_20261210092155_h9493c")
        .validTaskIDs.length === 2,
    )
    check(
      "explicit task ID resolver accepts one ID",
      resolveExplicitTaskID("Continue task_20261210092155_h9493c").taskID ===
        "task_20261210092155_h9493c",
    )
    check(
      "explicit task ID resolver rejects malformed IDs",
      resolveExplicitTaskID("Continue task_123").error !== undefined,
    )
    check(
      "explicit task ID resolver rejects multiple IDs",
      resolveExplicitTaskID("Continue task_20261210091502_kd9vcp or task_20261210092155_h9493c")
        .error !== undefined,
    )
    check(
      "multi-ID error asks for exactly one ID without recommending one",
      (resolveExplicitTaskID("Continue task_20261210091502_kd9vcp or task_20261210092155_h9493c")
        .error ?? "").includes("exactly one task ID"),
    )
    check("unrelated question omits task context", !shouldIncludeTaskContext("What is a monad?"))
    check("continuation includes task context", shouldIncludeTaskContext("Continue."))
    check(
      "previous-task reference includes task context",
      shouldIncludeTaskContext("What happened to the previous task?"),
    )
    check(
      "explicit task ID includes task context",
      shouldIncludeTaskContext("Continue task_20261210092155_h9493c"),
    )
    check(
      "task-management wording alone does not include task context",
      !shouldIncludeTaskContext("Build a task management application."),
    )
    check(
      "explicit task-history request still includes task context",
      shouldIncludeTaskContext("Show me the previous task history"),
    )
    const multiIDError =
      resolveExplicitTaskID(
        "Continue task_20261210091502_kd9vcp or task_20261210092155_h9493c",
      ).error ?? ""
    check("multi-ID rejection hides the supplied task IDs", !multiIDError.includes("task_2026"))
    check("multi-ID rejection suggests no continuation command", !multiIDError.includes("Continue "))
    check("multi-ID rejection states that no task was selected", multiIDError.includes("No task was selected"))
    check(
      "multi-ID continuation is deterministic",
      classifyIntent("Continue task_20261210091502_kd9vcp task_20261210092155_h9493c", {
        hasActiveTask: true,
      }).intent === "CONTINUE",
    )
    const runtimeInfo: RuntimeInstanceInfo = {
      pluginVersion: PLUGIN_VERSION,
      instanceID: "inst_test",
      moduleInstanceID: "mod_test",
      initializedAt: "2026-01-01T00:00:00.000Z",
      moduleLoadedAt: "2026-01-01T00:00:00.000Z",
      processID: 1,
      diagnosticSource: "current-instance",
    }
    const reportMetadata = orchestrationReportMetadata(runtimeInfo)
    const autodevMetadata = reportMetadata["autodev"]
    check(
      "report metadata identifies the runtime instance",
      isRecord(autodevMetadata) && autodevMetadata["instanceID"] === "inst_test",
    )
    check(
      "task IDs can be redacted from echoed requests",
      !redactTaskIDs(
        "Continue task_20261210091502_kd9vcp or task_20261210092155_h9493c",
      ).includes("task_"),
    )
  }

  {
    const now = "2026-01-01T00:00:00.000Z"
    const completed: ResumeTaskCandidate = {
      taskID: "task_completed0001",
      status: "COMPLETED",
      workflow: "builder",
    }
    const cancelled: ResumeTaskCandidate = {
      taskID: "task_cancelled0001",
      status: "CANCELLED",
      workflow: "builder",
    }
    const failed: ResumeTaskCandidate = {
      taskID: "task_failed000001",
      status: "FAILED",
      workflow: "builder",
      runStatus: "failed",
    }
    const waitingBefore: ResumeTaskCandidate = {
      taskID: "task_waiting00001",
      status: "WAITING_FOR_PROVIDER",
      workflow: "builder",
      providerRetryAtMs: Date.parse(now) + 3_600_000,
    }
    const waitingAfter: ResumeTaskCandidate = {
      ...waitingBefore,
      providerRetryAtMs: Date.parse(now) - 1_000,
    }
    const interrupted: ResumeTaskCandidate = {
      taskID: "task_interrupted01",
      status: "INTERRUPTED",
      workflow: "builder",
      runStatus: "paused",
    }
    const whisperwood: ResumeTaskCandidate = {
      taskID: "task_20261210091502_kd9vcp",
      status: "FAILED",
      workflow: "builder",
      runStatus: "failed",
    }

    check(
      "explicit task ID overrides automatic selection",
      selectResumeTask({ explicitTaskID: failed.taskID, candidates: [failed, interrupted], now })
        .selectedTaskID === failed.taskID,
    )
    check(
      "unknown explicit task ID is rejected",
      selectResumeTask({ explicitTaskID: "task_unknown000001", candidates: [interrupted], now })
        .errors.length > 0,
    )
    check(
      "completed task is rejected",
      selectResumeTask({ explicitTaskID: completed.taskID, candidates: [completed], now }).errors
        .length > 0,
    )
    check(
      "cancelled task is rejected",
      selectResumeTask({ explicitTaskID: cancelled.taskID, candidates: [cancelled], now }).errors
        .length > 0,
    )
    check(
      "single recoverable task is auto-selected",
      selectResumeTask({ candidates: [interrupted], now }).selectedTaskID === interrupted.taskID,
    )
    check(
      "multiple recoverable tasks require clarification",
      selectResumeTask({ candidates: [interrupted, waitingAfter], now }).requiresClarification,
    )
    check(
      "FAILED task is never auto-selected",
      selectResumeTask({ candidates: [failed], now }).selectedTaskID === undefined,
    )
    check(
      "Whisperwood FAILED task is never auto-selected",
      selectResumeTask({ candidates: [whisperwood], now }).selectedTaskID === undefined,
    )
    check(
      "non-FAILED task wins automatic selection over Whisperwood",
      selectResumeTask({ candidates: [whisperwood, interrupted], now }).selectedTaskID ===
        interrupted.taskID,
    )
    check(
      "waiting task is not auto-selected before its retry time",
      selectResumeTask({ candidates: [waitingBefore], now }).selectedTaskID === undefined,
    )
    check(
      "waiting task is auto-selected after its retry time",
      selectResumeTask({ candidates: [waitingAfter], now }).selectedTaskID === waitingAfter.taskID,
    )
    check(
      "explicit FAILED recovery is allowed with an incomplete run",
      selectResumeTask({ explicitTaskID: failed.taskID, candidates: [failed], now }).selectedTaskID ===
        failed.taskID,
    )
    check(
      "explicit FAILED task with a completed run is rejected",
      selectResumeTask({
        explicitTaskID: failed.taskID,
        candidates: [{ ...failed, runStatus: "completed" }],
        now,
      }).errors.length > 0,
    )
  }

  {
    const failure = createFailureRecord({
      category: "PROVIDER_RATE_LIMIT",
      taskID: "task",
      attempt: 1,
      message: "429",
      diagnostics: { retryAfterMs: 3_600_000 },
    })
    const run = {
      schemaVersion: 2,
      runID: "run",
      taskID: "task",
      projectKey: "proj",
      workflow: "builder",
      status: "paused",
      currentStageID: "requirements",
      stageResults: [],
      orchestratorSessionID: null,
      startedAt: failure.timestamp,
      updatedAt: failure.timestamp,
      completedAt: null,
      errors: [],
      failures: [failure],
      waitingForProvider: true,
      stepsUsed: 0,
    } as WorkflowRunRecord
    const retryAt = providerRetryAtMs(run)
    check(
      "provider retry time is derived from the failure record",
      retryAt !== undefined && retryAt >= Date.parse(failure.timestamp) + 3_599_999,
    )
    check(
      "waiting task is not recoverable before the retry time",
      taskResumeState(
        { status: "WAITING_FOR_PROVIDER" } as AutoDevTask,
        run,
        failure.timestamp,
      ).eligibility === "waiting-for-provider",
    )
    check(
      "waiting task is recoverable after the retry time",
      taskResumeState(
        { status: "WAITING_FOR_PROVIDER" } as AutoDevTask,
        run,
        new Date(Date.parse(failure.timestamp) + 3_600_001).toISOString(),
      ).eligibility === "eligible",
    )
    check(
      "completed task is not recoverable",
      taskResumeState({ status: "COMPLETED" } as AutoDevTask, undefined, failure.timestamp)
        .eligibility === "not-recoverable",
    )
    check(
      "failed task with an incomplete run needs an explicit ID",
      taskResumeState({ status: "FAILED" } as AutoDevTask, run, failure.timestamp).eligibility ===
        "needs-explicit-id",
    )
  }

  check(
    "intent: new website plus test",
    classifyIntent("Create a new website and test it").intent === "BUILD_AND_VERIFY",
  )
  check(
    "intent: new inventory system",
    classifyIntent("Implement a new inventory system").intent === "BUILD",
  )
  check(
    "intent: implement fixes",
    classifyIntent("Implement fixes for the inventory system").intent === "REPAIR_AND_VERIFY",
  )
  check(
    "intent: repair plan",
    classifyIntent("Create a repair plan and implement the fixes").intent === "REPAIR_AND_VERIFY",
  )
  check(
    "intent: test only",
    classifyIntent("Test the entire application without modifying anything").intent === "TEST",
  )
  check(
    "intent: exploration stays conversational",
    classifyIntent("I'm looking for something interesting to build.").intent === "EXPLAIN",
  )
  check(
    "intent: continue",
    classifyIntent("Continue the interrupted repair task", { hasActiveTask: true }).intent === "CONTINUE",
  )
  check(
    "intent: add feature plus test",
    classifyIntent("Add a new feature and test it").intent === "BUILD_AND_VERIFY",
  )
  check(
    "negation: do not create tests",
    classifyIntent("Create hello.ts. Do not create tests.").intent === "BUILD",
  )
  check(
    "negation: without writing tests",
    classifyIntent("Build a simple website without writing tests.").intent === "BUILD",
  )
  check(
    "negation: don't run tests",
    classifyIntent("Implement this feature, but don't run tests.").intent === "BUILD",
  )
  check(
    "negation: no testing required",
    classifyIntent("Create the application. No testing required.").intent === "BUILD",
  )
  check(
    "negation: fix without the test suite",
    classifyIntent("Fix the UI without running the test suite.").intent === "FIX",
  )
  check(
    "positive: test the entire application",
    classifyIntent("Test the entire application.").intent === "TEST",
  )
  check("positive: run all tests", classifyIntent("Run all tests.").intent === "TEST")
  check(
    "positive: create a test suite",
    classifyIntent("Create a test suite for this application.").intent === "TEST",
  )
  check(
    "positive: build and test",
    classifyIntent("Build the application and test it.").intent === "BUILD_AND_VERIFY",
  )
  check("positive: don't skip tests", classifyIntent("Don't skip the tests.").intent === "TEST")
  check(
    "positive: make sure you run tests",
    classifyIntent("Make sure you run tests.").intent === "TEST",
  )
  check(
    "positive: do not finish without testing",
    classifyIntent("Do not finish without testing.").intent === "TEST",
  )

  {
    const sample: ResumePreparation = {
      project: {
        projectID: null,
        projectKey: "proj",
        canonicalPath: "C:\\project",
        displayPath: "C:\\project",
      },
      candidates: [
        {
          taskID: "task_other000001",
          status: "FAILED",
          stage: "analysis",
          intent: "FIX",
          updatedAt: "2026-01-01T00:00:00.000Z",
          lastCheckpointID: null,
          blockerCount: 0,
          pendingWorkCount: 0,
        },
      ],
      requestedTaskID: "task_missing00001",
      requiresClarification: false,
      rejectedCheckpoints: [],
      validation: {
        projectMatches: true,
        checkpointValid: false,
        capabilitiesAvailable: true,
        errors: ["Task task_missing00001 was not found in this project."],
        warnings: [],
      },
      contextSummary: "No task selected.",
      alreadyCompletedWork: [],
      pendingWork: [],
    }
    const text = formatResumePreparation(sample)
    check(
      "an explicit missing task does not list unrelated candidates",
      !text.includes("task_other000001"),
    )
    check(
      "an unselected resume says the checkpoint was not evaluated",
      text.includes("not evaluated"),
    )
  }

  check("provider-wait status exists", TASK_STATUSES.includes("WAITING_FOR_PROVIDER"))
  check(
    "Builder step budget exceeds its stage count",
    workflowStepBudget(getWorkflowDefinition("builder")!) >
      getWorkflowDefinition("builder")!.stages.length,
  )
  check(
    "Testing workflow is fully implemented",
    getWorkflowDefinition("testing")!.stages.every((stage) => stage.implemented),
  )
  check(
    "Error Fixer workflow is fully implemented",
    getWorkflowDefinition("error-fixer")!.stages.every((stage) => stage.implemented),
  )
  check(
    "every workflow step budget stays under the hard cap",
    WORKFLOW_DEFINITIONS.every((definition) => workflowStepBudget(definition) <= MAX_WORKFLOW_STEPS),
  )
  check(
    "provider wait can be resumed",
    TASK_TRANSITIONS.WAITING_FOR_PROVIDER.includes("QUEUED"),
  )
  check(
    "provider wait can be reached from analysis",
    TASK_TRANSITIONS.ANALYSING.includes("WAITING_FOR_PROVIDER"),
  )
  check(
    "a failed task can be re-opened for recovery",
    findTransitionPath("FAILED", "COMPLETED") !== undefined,
  )
  check("module instance identity is present", /^mod_/.test(PLUGIN_MODULE_INSTANCE_ID))
  check("module load timestamp is valid", isValidDateString(PLUGIN_MODULE_LOADED_AT))

  return { passed: cases.every((testCase) => testCase.passed), cases }
}

function createEmptyRecoveryState(): RecoveryState {
  return {
    backups: [],
    migrations: [],
    compatibilityTests: [],
  }
}

const INITIAL_RECOVERY_STATE: RecoveryState = createEmptyRecoveryState()

// Phase 3 implements recovery reporting, schema migration and backup metadata.
// Automatic backup restore, destructive rollback and an orchestrator loop remain
// reserved for later phases.
