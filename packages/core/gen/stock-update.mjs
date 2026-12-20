import { parseArgs } from "node:util"
import { existsSync, readFileSync, readdirSync } from "node:fs"
import { join, resolve } from "node:path"
import { atomicWriteFile, isDirectRun } from "./io.mjs"
import {
  COMMIT_SHA_RE,
  ISO_DATE_RE,
  createUpstreamSession,
  validateUpstreamConfig,
} from "./upstream-fetch.mjs"

function splitCsv(value) {
  if (!value) return []
  return value
    .split(",")
    .map((item) => item.trim().replace(/\.tsx$/, ""))
    .filter(Boolean)
}

/**
 * @param {object} [options]
 * @param {string} [options.coreRoot]
 * @param {any} [options.adapter]
 * @param {string[]} [options.components]
 * @param {string[]} [options.add]
 * @param {string} [options.commit]
 * @param {string} [options.date]
 * @param {boolean} [options.dryRun]
 * @param {(ms: number) => Promise<void>} [options.sleep]
 */
export async function runStockUpdate({
  coreRoot = resolve(import.meta.dirname, ".."),
  adapter,
  components = [],
  add = [],
  commit,
  date,
  dryRun = false,
  sleep,
} = {}) {
  const upstreamPath = join(coreRoot, "gen/upstream.json")
  const stockDir = join(coreRoot, "stock")
  const pkg = JSON.parse(readFileSync(join(coreRoot, "package.json"), "utf8"))
  const upstreamConfig = JSON.parse(readFileSync(upstreamPath, "utf8"))
  validateUpstreamConfig(upstreamConfig, pkg)

  if (commit !== undefined && !COMMIT_SHA_RE.test(commit)) {
    throw new Error(
      `--commit must be a 40-character lowercase SHA (got "${commit}")`
    )
  }
  if (date !== undefined && !ISO_DATE_RE.test(date)) {
    throw new Error(`--date must be YYYY-MM-DD (got "${date}")`)
  }

  const session = createUpstreamSession({
    adapter,
    upstreamConfig,
    sleep,
  })

  const available = await session.getUiComponentNames()
  const availableSet = new Set(available)

  const existingStockNames = readdirSync(stockDir)
    .filter((file) => file.endsWith(".tsx"))
    .map((file) => file.replace(/\.tsx$/, ""))
    .sort()
  const existingSet = new Set(existingStockNames)

  for (const name of components) {
    if (!existingSet.has(name)) {
      throw new Error(
        `Unknown tracked stock component "${name}". Use --add ${name} to start tracking a new component.`
      )
    }
  }

  for (const name of add) {
    if (!availableSet.has(name)) {
      throw new Error(
        `Component "${name}" was not found in upstream ${upstreamConfig.style} registry:ui index.`
      )
    }
  }

  const targetNames =
    components.length > 0 || add.length > 0
      ? [...new Set([...components, ...add])].sort()
      : existingStockNames

  const { files } = await session.materialize(targetNames, { rtl: false })

  const updated = []
  const added = []
  const unchanged = []

  for (const name of targetNames) {
    const file = `${name}.tsx`
    const nextContent = files.get(file)
    if (nextContent === undefined) {
      throw new Error(`Upstream materialization did not emit ${file}`)
    }
    const dest = join(stockDir, file)
    if (!existsSync(dest)) {
      added.push(file)
      if (!dryRun) atomicWriteFile(dest, nextContent)
      continue
    }
    const prevContent = readFileSync(dest, "utf8")
    if (prevContent !== nextContent) {
      updated.push(file)
      if (!dryRun) atomicWriteFile(dest, nextContent)
    } else {
      unchanged.push(file)
    }
  }

  let nextCommit = commit ?? upstreamConfig.commit
  let nextDate = date ?? upstreamConfig.date
  if (!commit && (updated.length > 0 || added.length > 0 || !dryRun)) {
    try {
      const latest = await session.getLatestCommit()
      nextCommit = latest.sha
      nextDate = date ?? latest.date
    } catch {
      // Keep existing commit metadata if offline or rate-limited and no --commit passed.
    }
  }

  if (!dryRun) {
    const nextIgnored = { ...(upstreamConfig.ignored ?? {}) }
    for (const name of add) delete nextIgnored[name]
    const nextMeta = {
      ...upstreamConfig,
      commit: nextCommit,
      date: nextDate,
      ignored: nextIgnored,
    }
    atomicWriteFile(upstreamPath, JSON.stringify(nextMeta, null, 2) + "\n")
  }

  return {
    updated,
    added,
    unchanged,
    commit: nextCommit,
    date: nextDate,
    dryRun,
  }
}

async function main() {
  const { values } = parseArgs({
    strict: true,
    options: {
      components: { type: "string" },
      add: { type: "string" },
      commit: { type: "string" },
      date: { type: "string" },
      "dry-run": { type: "boolean", default: false },
      help: { type: "boolean", short: "h", default: false },
    },
  })

  if (values.help) {
    process.stdout.write(
      `Usage: pnpm --filter @themattic/core stock:update [options]\n\n` +
        `Options:\n` +
        `  --components <a,b>  Refresh specific tracked Stock components\n` +
        `  --add <a,b>         Add new upstream Base Nova components to stock/\n` +
        `  --commit <sha>      Record explicit 40-char upstream commit SHA\n` +
        `  --date <YYYY-MM-DD> Record explicit ISO date\n` +
        `  --dry-run           Report changes without modifying files\n`
    )
    return
  }

  const result = await runStockUpdate({
    components: splitCsv(values.components),
    add: splitCsv(values.add),
    commit: values.commit,
    date: values.date,
    dryRun: values["dry-run"],
  })

  const tag = result.dryRun ? " (dry-run)" : ""
  console.log(
    `stock:update${tag}: ${result.updated.length} updated, ${result.added.length} added, ${result.unchanged.length} unchanged (commit ${result.commit.slice(0, 10)})`
  )
  if (result.updated.length)
    console.log("  updated:", result.updated.join(", "))
  if (result.added.length) console.log("  added:", result.added.join(", "))
}

if (isDirectRun(import.meta.url)) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : String(error))
    process.exitCode = 1
  })
}
