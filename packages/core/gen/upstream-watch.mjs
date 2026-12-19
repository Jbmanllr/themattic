import { spawnSync } from "node:child_process"
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { sha256 } from "./hash.mjs"
import { isDirectRun } from "./io.mjs"
import {
  createUpstreamSession,
  isRetryableError,
  withRetry,
} from "./upstream-fetch.mjs"

const DRIFT_LABEL = "upstream-drift"
const DRIFT_ISSUE_TITLE = "Upstream shadcn/ui Base Nova drift"
const GITHUB_TIMEOUT_MS = 15_000
const SYNC_ERROR_FILE_RE = /^([a-z0-9-]+\.tsx)\s+(?:\(|is not valid TSX:)/i

function parseSyncErrors(errors, mode = null) {
  const inputs = Array.isArray(errors) ? errors : [errors ?? ""]
  const entries = []
  for (const raw of inputs) {
    for (const line of String(raw).split(/\r?\n/)) {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith("Warning (deprecated):")) continue
      if (/^\s+/.test(line) && entries.length > 0) {
        entries[entries.length - 1].detail += `; ${trimmed}`
        continue
      }
      const match = SYNC_ERROR_FILE_RE.exec(trimmed)
      entries.push({
        file: match ? match[1] : "unknown",
        ...(mode !== null ? { mode } : {}),
        detail: trimmed,
      })
    }
  }
  return entries
}

export function classifyDrift({
  trackedComponents,
  ignored = {},
  upstreamUiNames,
  canonicalDigests,
  canonicalSyncErrors = [],
  rtlSyncErrors = [],
  includeIgnored = false,
}) {
  const missingTracked = Object.keys(trackedComponents)
    .filter(
      (file) =>
        !Object.hasOwn(canonicalDigests, file) ||
        canonicalDigests[file] === undefined
    )
    .map((file) => ({
      file,
      mode: "canonical",
      detail: `${file}: tracked component removed upstream (missing from canonical materialization)`,
    }))

  const tierA = [
    ...missingTracked,
    ...parseSyncErrors(canonicalSyncErrors, "canonical"),
    ...parseSyncErrors(rtlSyncErrors, "rtl"),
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

function extractMarker(body, name) {
  const match = new RegExp(`<!--\\s*${name}:\\s*([a-f0-9]{64})\\s*-->`).exec(
    body ?? ""
  )
  return match ? match[1] : null
}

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

function interpretSyncSpawnResult(res, stepLabel) {
  if (res.error) {
    throw new Error(
      `CLI sync (${stepLabel}) failed to spawn: ${res.error.message}`,
      { cause: res.error }
    )
  }
  if (res.signal) {
    throw new Error(
      `CLI sync (${stepLabel}) terminated by signal ${res.signal}`
    )
  }
  if (res.status === 0) return null
  if (res.status === 1) {
    const entries = parseSyncErrors(res.stderr ?? "")
    if (entries.length === 0) {
      throw new Error(
        `CLI sync (${stepLabel}) exited with code 1 without diagnostic stderr`
      )
    }
    return entries.map((entry) => entry.detail)
  }
  const detail = (res.stderr || res.stdout || "").trim()
  throw new Error(
    `CLI sync (${stepLabel}) failed with exit code ${res.status}${detail ? `: ${detail}` : ""}`
  )
}

function runCliSyncVerification(cliPath, filesMap) {
  if (!existsSync(cliPath)) {
    throw new Error(
      `Missing built CLI at ${cliPath}; run \`pnpm --filter @themattic/core run build:cli\` before upstream-watch.`
    )
  }
  const dir = mkdtempSync(join(tmpdir(), "tm-watch-sync-"))
  try {
    const src = join(dir, "stock")
    const out = join(dir, "out")
    mkdirSync(src, { recursive: true })
    for (const [file, content] of filesMap.entries()) {
      writeFileSync(join(src, file), content)
    }

    const writeRes = spawnSync(
      process.execPath,
      [cliPath, "sync", "--from", src, "--out", out],
      { encoding: "utf8" }
    )
    const writeErrors = interpretSyncSpawnResult(writeRes, "write")
    if (writeErrors !== null) return writeErrors

    const checkRes = spawnSync(
      process.execPath,
      [cliPath, "sync", "--from", src, "--out", out, "--check"],
      { encoding: "utf8" }
    )
    const checkErrors = interpretSyncSpawnResult(checkRes, "check")
    if (checkErrors !== null) return checkErrors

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
  const headers = {
    Accept: "application/vnd.github+json",
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
    "User-Agent": "themattic-core-upstream-watch",
  }

  async function request(path, init = {}) {
    return withRetry(
      async () => {
        const res = await fetchImpl(`${baseUrl}${path}`, {
          ...init,
          headers: { ...headers, ...init.headers },
          signal: init.signal ?? AbortSignal.timeout(GITHUB_TIMEOUT_MS),
        })
        if (!res.ok) {
          const text = await res.text()
          /** @type {Error & { status?: number }} */
          const error = new Error(
            `GitHub API ${init.method ?? "GET"} ${path} failed (${res.status}): ${text}`
          )
          error.status = res.status
          throw error
        }
        return res.json()
      },
      {
        maxAttempts,
        baseDelayMs,
        sleep,
        shouldRetry: isRetryableError,
      }
    )
  }

  return {
    async findOpenDriftIssue() {
      const issues = /** @type {any[]} */ (
        await request(
          `/issues?state=open&labels=${encodeURIComponent(DRIFT_LABEL)}&per_page=10`
        )
      )
      return issues.find((issue) => !issue.pull_request) ?? null
    },
    async createIssue({ title, body, labels }) {
      // Ensure label exists (ignore 422 if already present).
      await fetchImpl(`${baseUrl}/labels`, {
        method: "POST",
        headers,
        signal: AbortSignal.timeout(GITHUB_TIMEOUT_MS),
        body: JSON.stringify({
          name: DRIFT_LABEL,
          color: "fbca04",
          description: "Automated upstream shadcn/ui Base Nova drift tracking",
        }),
      }).catch(() => {})
      return request("/issues", {
        method: "POST",
        body: JSON.stringify({ title, body, labels }),
      })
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
 * @param {any} [options.adapter]
 * @param {any} [options.issueClient]
 * @param {boolean} [options.includeIgnored]
 * @param {(filesMap: Map<string, string>) => string[]} [options.syncVerifier]
 * @param {number} [options.maxAttempts]
 * @param {number} [options.baseDelayMs]
 * @param {(ms: number) => Promise<void>} [options.sleep]
 */
export async function runUpstreamWatch({
  coreRoot = resolve(import.meta.dirname, ".."),
  adapter,
  issueClient,
  includeIgnored = false,
  syncVerifier,
  maxAttempts = 3,
  baseDelayMs = 1000,
  sleep,
} = {}) {
  const upstreamConfig = JSON.parse(
    readFileSync(join(coreRoot, "gen/upstream.json"), "utf8")
  )
  const rulesDoc = JSON.parse(
    readFileSync(join(coreRoot, "rules.json"), "utf8")
  )
  const cliPath = join(coreRoot, "dist/cli.mjs")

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
  const trackedNames = Object.keys(rulesDoc.upstream.components)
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

  const verify =
    syncVerifier ?? ((filesMap) => runCliSyncVerification(cliPath, filesMap))
  const canonicalSyncErrors = verify(canonical.files)
  const rtlSyncErrors = verify(rtl.files)

  const drift = classifyDrift({
    trackedComponents: rulesDoc.upstream.components,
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
    console.error(error instanceof Error ? error.message : String(error))
    process.exitCode = 1
  })
}
