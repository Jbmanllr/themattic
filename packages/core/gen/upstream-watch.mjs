import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { syncDirectory, validateRulesDoc } from "../src/sync.mjs"
import { errorMessage, isPlainObject } from "../src/validate.mjs"
import { sha256 } from "./hash.mjs"
import { isDirectRun } from "./io.mjs"
import {
  createUpstreamSession,
  githubFetchJson,
  loadUpstreamConfig,
  withRetry,
} from "./upstream-fetch.mjs"

/**
 * @typedef {{ file: string, mode: "canonical" | "rtl", detail: string }} DriftTierAEntry
 * @typedef {{ tierA: DriftTierAEntry[], tierB: string[], tierC: string[], hasDrift: boolean }} DriftClassification
 * @typedef {{ repo: string, style: string, commit: string, latestCommit?: string }} DriftUpstreamMeta
 * @typedef {{ fingerprint: string, acFingerprint: string, hasDrift: boolean, hasTierAC: boolean, title: string, body: string, acComment: string }} DriftReport
 * @typedef {{ number: number, body?: string | null, pull_request?: unknown }} GitHubIssue
 * @typedef {object} DriftIssueClient
 * @property {() => Promise<GitHubIssue | null>} findOpenDriftIssue
 * @property {(input: { title: string, body: string, labels: string[] }) => Promise<GitHubIssue>} createIssue
 * @property {(number: number, input: { body: string }) => Promise<unknown>} updateIssue
 * @property {(number: number, body: string) => Promise<unknown>} commentIssue
 * @property {(number: number) => Promise<unknown>} closeIssue
 */

const DRIFT_LABEL = "upstream-drift"
const DRIFT_ISSUE_TITLE = "Upstream shadcn/ui Base Nova drift"

/**
 * Collapse multiline token-diff continuations (`\n  found tokens: ...`) into
 * single-line text so GitHub issue bullets and drift fingerprints remain flat.
 *
 * @param {string} detail
 */
function normalizeDriftDetail(detail) {
  return String(detail ?? "")
    .trim()
    .replace(/\r?\n\s+/g, "; ")
}

/**
 * @param {ReadonlyArray<{ file: string, detail: string }>} errors
 * @param {"canonical" | "rtl"} mode
 * @returns {DriftTierAEntry[]}
 */
function normalizeSyncErrorEntries(errors, mode) {
  return errors.map((entry) => ({
    file: entry.file,
    mode,
    detail: normalizeDriftDetail(entry.detail),
  }))
}

/**
 * @param {object} input
 * @param {Record<string, string>} input.trackedComponents
 * @param {Record<string, string>} [input.ignored]
 * @param {readonly string[]} input.upstreamUiNames
 * @param {Record<string, string>} input.canonicalDigests
 * @param {ReadonlyArray<{ file: string, detail: string }>} [input.canonicalSyncErrors]
 * @param {ReadonlyArray<{ file: string, detail: string }>} [input.rtlSyncErrors]
 * @param {boolean} [input.includeIgnored]
 * @returns {DriftClassification}
 */
export function classifyDrift({
  trackedComponents,
  ignored = {},
  upstreamUiNames,
  canonicalDigests,
  canonicalSyncErrors = [],
  rtlSyncErrors = [],
  includeIgnored = false,
}) {
  /** @type {DriftTierAEntry[]} */
  const missingTracked = Object.keys(trackedComponents)
    .filter(
      (file) =>
        !Object.hasOwn(canonicalDigests, file) ||
        canonicalDigests[file] === undefined
    )
    .map((file) => ({
      file,
      mode: /** @type {const} */ ("canonical"),
      detail: `${file}: tracked component removed upstream (missing from canonical materialization)`,
    }))

  const tierA = [
    ...missingTracked,
    ...normalizeSyncErrorEntries(canonicalSyncErrors, "canonical"),
    ...normalizeSyncErrorEntries(rtlSyncErrors, "rtl"),
  ].sort(
    (a, b) =>
      a.file.localeCompare(b.file) ||
      a.mode.localeCompare(b.mode) ||
      a.detail.localeCompare(b.detail)
  )

  const tierAFiles = new Set(tierA.map((entry) => entry.file))

  const tierB = Object.entries(trackedComponents)
    .filter(([file, expectedDigest]) => {
      if (tierAFiles.has(file)) return false
      const actualDigest = canonicalDigests[file]
      return actualDigest !== undefined && actualDigest !== expectedDigest
    })
    .map(([file]) => file)
    .sort()

  const trackedNames = new Set(
    Object.keys(trackedComponents).map((file) => file.replace(/\.tsx$/, ""))
  )
  const ignoredSet = new Set(Object.keys(ignored))

  const tierC = upstreamUiNames
    .filter((name) => {
      if (trackedNames.has(name)) return false
      if (!includeIgnored && ignoredSet.has(name)) return false
      return true
    })
    .sort()

  return {
    tierA,
    tierB,
    tierC,
    hasDrift: tierA.length > 0 || tierB.length > 0 || tierC.length > 0,
  }
}

/**
 * @param {{ drift: DriftClassification, upstreamMeta: DriftUpstreamMeta }} input
 * @returns {DriftReport}
 */
export function buildDriftReport({ drift, upstreamMeta }) {
  const fingerprint = sha256(
    JSON.stringify({
      tierA: drift.tierA,
      tierB: drift.tierB,
      tierC: drift.tierC,
    })
  )
  const acFingerprint = sha256(
    JSON.stringify({
      tierA: drift.tierA,
      tierC: drift.tierC,
    })
  )

  const lines = [
    `<!-- drift-fingerprint: ${fingerprint} -->`,
    `<!-- drift-ac-fingerprint: ${acFingerprint} -->`,
    `## Upstream shadcn/ui Base Nova drift report`,
    ``,
    `- **Repository:** \`${upstreamMeta.repo}\` (\`${upstreamMeta.style}\`)`,
    `- **Pinned commit:** \`${upstreamMeta.commit}\``,
    `- **Latest upstream commit:** \`${upstreamMeta.latestCommit ?? "unknown"}\``,
    ``,
    `### Tier A — Breaking sync drift (${drift.tierA.length})`,
    drift.tierA.length > 0
      ? drift.tierA
          .map((e) => `- \`${e.file}\` (${e.mode}): \`${e.detail}\``)
          .join("\n")
      : "_None_",
    ``,
    `### Tier B — Non-breaking digest drift (${drift.tierB.length})`,
    drift.tierB.length > 0
      ? drift.tierB.map((file) => `- \`${file}\``).join("\n")
      : "_None_",
    ``,
    `### Tier C — New upstream components (${drift.tierC.length})`,
    drift.tierC.length > 0
      ? drift.tierC.map((name) => `- \`${name}\``).join("\n")
      : "_None_",
    ``,
    `See \`docs/upstream-maintenance.md\` for the maintainer refresh runbook. Run \`pnpm --filter @themattic/core stock:update --dry-run\` to inspect changes locally.`,
  ]

  const acSummaryLines = []
  if (drift.tierA.length > 0) {
    acSummaryLines.push(
      `**Tier A (breaking sync):** ${drift.tierA.map((e) => `\`${e.file}\` (${e.mode})`).join(", ")}`
    )
  }
  if (drift.tierC.length > 0) {
    acSummaryLines.push(
      `**Tier C (new components):** ${drift.tierC.map((n) => `\`${n}\``).join(", ")}`
    )
  }

  return {
    fingerprint,
    acFingerprint,
    hasDrift: drift.hasDrift,
    hasTierAC: drift.tierA.length > 0 || drift.tierC.length > 0,
    title: DRIFT_ISSUE_TITLE,
    body: lines.join("\n") + "\n",
    acComment:
      `Upstream drift update (\`${fingerprint.slice(0, 12)}\`):\n\n` +
      acSummaryLines.map((line) => `- ${line}`).join("\n") +
      "\n",
  }
}

/**
 * @param {string | null | undefined} body
 * @param {string} name
 * @returns {string | null}
 */
function extractMarker(body, name) {
  const match = new RegExp(`<!--\\s*${name}:\\s*([a-f0-9]{64})\\s*-->`).exec(
    body ?? ""
  )
  return match ? match[1] : null
}

/**
 * @param {{ report: DriftReport, issueClient: DriftIssueClient }} input
 */
export async function reconcileDriftIssue({ report, issueClient }) {
  const existing = await issueClient.findOpenDriftIssue()

  if (!report.hasDrift) {
    if (existing) {
      await issueClient.commentIssue(
        existing.number,
        "Upstream drift resolved against pinned `@themattic/core` rules. Auto-closing rolling issue."
      )
      await issueClient.closeIssue(existing.number)
      return { action: "closed", issueNumber: existing.number }
    }
    return { action: "noop-clean" }
  }

  if (!existing) {
    const created = await issueClient.createIssue({
      title: report.title,
      body: report.body,
      labels: [DRIFT_LABEL],
    })
    return { action: "created", issueNumber: created.number }
  }

  const prevFingerprint = extractMarker(existing.body, "drift-fingerprint")
  if (prevFingerprint === report.fingerprint) {
    return { action: "noop-unchanged", issueNumber: existing.number }
  }

  const prevAcFingerprint = extractMarker(existing.body, "drift-ac-fingerprint")
  await issueClient.updateIssue(existing.number, { body: report.body })

  if (report.hasTierAC && prevAcFingerprint !== report.acFingerprint) {
    await issueClient.commentIssue(existing.number, report.acComment)
    return { action: "updated-and-commented", issueNumber: existing.number }
  }

  return { action: "updated-quietly", issueNumber: existing.number }
}

/**
 * @param {unknown} rulesDoc
 * @param {Map<string, string>} filesMap
 */
function runInProcessSyncVerification(rulesDoc, filesMap) {
  const dir = mkdtempSync(join(tmpdir(), "tm-watch-sync-"))
  try {
    const src = join(dir, "stock")
    const out = join(dir, "out")
    mkdirSync(src, { recursive: true })
    for (const [file, content] of filesMap.entries()) {
      writeFileSync(join(src, file), content)
    }

    const writeRes = syncDirectory({ from: src, out, rules: rulesDoc })
    if (writeRes.errors.length > 0) return writeRes.errors

    const checkRes = syncDirectory({
      from: src,
      out,
      check: true,
      rules: rulesDoc,
    })
    if (checkRes.errors.length > 0) return checkRes.errors
    if (checkRes.exitCode !== 0) {
      throw new Error(
        `Sync verification (check) was not idempotent: pending=[${checkRes.pending.join(", ")}], orphans=[${checkRes.orphans.join(", ")}]`
      )
    }

    return []
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

/**
 * @param {object} options
 * @param {string} options.repo
 * @param {string} options.token
 * @param {typeof fetch} [options.fetchImpl]
 * @param {number} [options.maxAttempts]
 * @param {number} [options.baseDelayMs]
 * @param {(ms: number) => Promise<void>} [options.sleep]
 * @returns {DriftIssueClient}
 */
export function createGitHubIssueClient({
  repo,
  token,
  fetchImpl = fetch,
  maxAttempts = 3,
  baseDelayMs = 1000,
  sleep,
}) {
  const baseUrl = `https://api.github.com/repos/${repo}`

  /**
   * @param {string} path
   * @param {{ method?: string, body?: string, headers?: Record<string, string>, signal?: AbortSignal }} [init]
   */
  function fetchJson(path, init = {}) {
    return githubFetchJson(`${baseUrl}${path}`, {
      fetchImpl,
      token,
      userAgent: "themattic-core-upstream-watch",
      init: {
        ...init,
        headers: {
          "Content-Type": "application/json",
          ...(init.headers ?? {}),
        },
      },
      errorLabel: `${init.method ?? "GET"} ${path}`,
    })
  }

  /**
   * @param {string} path
   * @param {{ method?: string, body?: string, headers?: Record<string, string>, signal?: AbortSignal }} [init]
   */
  async function request(path, init = {}) {
    return withRetry(() => fetchJson(path, init), {
      maxAttempts,
      baseDelayMs,
      sleep,
    })
  }

  return {
    async findOpenDriftIssue() {
      const issues = /** @type {GitHubIssue[]} */ (
        await request(
          `/issues?state=open&labels=${encodeURIComponent(DRIFT_LABEL)}&per_page=10`
        )
      )
      return issues.find((issue) => !issue.pull_request) ?? null
    },
    async createIssue({ title, body, labels }) {
      // Ensure label exists (ignore 422 if already present).
      await fetchJson("/labels", {
        method: "POST",
        body: JSON.stringify({
          name: DRIFT_LABEL,
          color: "fbca04",
          description: "Automated upstream shadcn/ui Base Nova drift tracking",
        }),
      }).catch(() => {})
      return /** @type {Promise<GitHubIssue>} */ (
        request("/issues", {
          method: "POST",
          body: JSON.stringify({ title, body, labels }),
        })
      )
    },
    async updateIssue(number, { body }) {
      return request(`/issues/${number}`, {
        method: "PATCH",
        body: JSON.stringify({ body }),
      })
    },
    async commentIssue(number, body) {
      return request(`/issues/${number}/comments`, {
        method: "POST",
        body: JSON.stringify({ body }),
      })
    },
    async closeIssue(number) {
      return request(`/issues/${number}`, {
        method: "PATCH",
        body: JSON.stringify({ state: "closed" }),
      })
    },
  }
}

/**
 * @param {object} [options]
 * @param {string} [options.coreRoot]
 * @param {import("./upstream-fetch.mjs").ShadcnAdapter} [options.adapter]
 * @param {DriftIssueClient | null} [options.issueClient]
 * @param {boolean} [options.includeIgnored]
 * @param {number} [options.maxAttempts]
 * @param {number} [options.baseDelayMs]
 * @param {(ms: number) => Promise<void>} [options.sleep]
 */
export async function runUpstreamWatch({
  coreRoot = resolve(import.meta.dirname, ".."),
  adapter,
  issueClient,
  includeIgnored = false,
  maxAttempts = 3,
  baseDelayMs = 1000,
  sleep,
} = {}) {
  const { upstreamConfig } = loadUpstreamConfig(coreRoot)

  const rulesDoc = JSON.parse(
    readFileSync(join(coreRoot, "rules.json"), "utf8")
  )
  validateRulesDoc(rulesDoc)
  if (
    !isPlainObject(rulesDoc.upstream) ||
    !isPlainObject(rulesDoc.upstream.components)
  ) {
    throw new Error(
      "Malformed rules.json: missing upstream.components digest map"
    )
  }
  const trackedComponents = /** @type {Record<string, string>} */ (
    rulesDoc.upstream.components
  )

  const session = createUpstreamSession({
    adapter,
    upstreamConfig,
    maxAttempts,
    baseDelayMs,
    sleep,
  })

  // Fetch all upstream state BEFORE touching GitHub issues so transient errors
  // never mutate or close an open rolling issue.
  const upstreamUiNames = await session.getUiComponentNames()
  const trackedNames = Object.keys(trackedComponents)
    .map((file) => file.replace(/\.tsx$/, ""))
    .sort()

  const canonical = await session.materialize(trackedNames, { rtl: false })
  const rtl = await session.materialize(trackedNames, { rtl: true })
  let latestCommit = upstreamConfig.commit
  try {
    const commitInfo = await session.getLatestCommit()
    latestCommit = commitInfo.sha
  } catch {
    // Non-fatal: commit SHA display falls back to pinned commit.
  }

  const canonicalSyncErrors = runInProcessSyncVerification(
    rulesDoc,
    canonical.files
  )
  const rtlSyncErrors = runInProcessSyncVerification(rulesDoc, rtl.files)

  const drift = classifyDrift({
    trackedComponents,
    ignored: upstreamConfig.ignored ?? {},
    upstreamUiNames,
    canonicalDigests: canonical.digests,
    canonicalSyncErrors,
    rtlSyncErrors,
    includeIgnored,
  })

  const report = buildDriftReport({
    drift,
    upstreamMeta: {
      repo: upstreamConfig.repo,
      style: upstreamConfig.style,
      commit: upstreamConfig.commit,
      latestCommit,
    },
  })

  const reconciliation = issueClient
    ? await reconcileDriftIssue({ report, issueClient })
    : { action: "report-only" }

  return { drift, report, reconciliation }
}

async function main() {
  const includeIgnored = process.env.INCLUDE_IGNORED === "true"
  const token = process.env.GITHUB_TOKEN
  const repo = process.env.GITHUB_REPOSITORY
  const issueClient =
    token && repo ? createGitHubIssueClient({ repo, token }) : null

  const { drift, report, reconciliation } = await runUpstreamWatch({
    includeIgnored,
    issueClient,
  })

  console.log(
    `upstream-watch: tierA=${drift.tierA.length} tierB=${drift.tierB.length} tierC=${drift.tierC.length} fingerprint=${report.fingerprint.slice(0, 12)} action=${reconciliation.action}`
  )
}

if (isDirectRun(import.meta.url)) {
  main().catch((error) => {
    console.error(errorMessage(error))
    process.exitCode = 1
  })
}
