import { randomBytes } from "node:crypto"
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  unlinkSync,
  writeFileSync,
} from "node:fs"
import { basename, dirname, join, resolve } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"

/**
 * Determine whether a module was invoked directly as the Node CLI entry point,
 * handling symlinked paths (e.g. macOS `/var` -> `/private/var` or symlinked
 * script files) as well as `--preserve-symlinks-main`.
 *
 * @param {string} metaUrl
 * @param {string | undefined} [entry]
 */
export function isDirectRun(metaUrl, entry = process.argv[1]) {
  if (!entry) return false
  const resolved = resolve(entry)
  if (metaUrl === pathToFileURL(resolved).href) return true
  try {
    const entryReal = realpathSync(resolved)
    if (metaUrl === pathToFileURL(entryReal).href) return true
    return realpathSync(fileURLToPath(metaUrl)) === entryReal
  } catch {
    return false
  }
}

/**
 * Atomically write UTF-8 text to `filePath` via a unique sibling temp file
 * and POSIX rename so partial writes can never corrupt generated outputs.
 *
 * @param {string} filePath
 * @param {string} content
 */
export function atomicWriteFile(filePath, content) {
  const target = resolve(filePath)
  const dir = dirname(target)
  mkdirSync(dir, { recursive: true })
  const suffix = randomBytes(6).toString("hex")
  const tempPath = join(
    dir,
    `.${basename(target)}.${process.pid}.${suffix}.tmp`
  )
  try {
    writeFileSync(tempPath, content, "utf8")
    renameSync(tempPath, target)
  } catch (error) {
    try {
      rmSync(tempPath, { force: true })
    } catch {
      // Best-effort cleanup of temp sibling file.
    }
    throw error
  }
}

/**
 * @typedef {object} WriteOrCheckOptions
 * @property {boolean} [check]
 * @property {string} [pruneDir]
 * @property {string} [pruneExt]
 * @property {string} [label]
 */

/**
 * @typedef {object} WriteOrCheckResult
 * @property {boolean} ok
 * @property {string[]} missing
 * @property {string[]} drifted
 * @property {string[]} stale
 * @property {string[]} written
 * @property {string[]} pruned
 * @property {string} report
 */

/**
 * Write generated outputs atomically (pruning stale files when configured) or
 * perform a read-only `--check` drift comparison reporting missing, drifted,
 * and stale files.
 *
 * Rejects exact and case-colliding duplicate output paths cross-platform, and
 * unlinks any case-colliding stale entries before writing canonical-cased
 * replacements so case-insensitive filesystems (macOS APFS, Windows) never
 * delete freshly written outputs.
 *
 * @param {ReadonlyArray<readonly [string, string]>} outputs
 * @param {WriteOrCheckOptions} [options]
 * @returns {WriteOrCheckResult}
 */
export function writeOrCheckOutputs(
  outputs,
  { check = false, pruneDir, pruneExt, label = "Generated files" } = {}
) {
  const seenTargets = new Set()
  /** @type {Map<string, string>} */
  const seenFolded = new Map()
  /** @type {Array<[string, string, string]>} */
  const normalized = []

  for (const [file, content] of outputs) {
    const resolved = resolve(file)
    const folded = resolved.toLowerCase()
    if (seenTargets.has(resolved)) {
      throw new Error(`Duplicate generated output path: ${file}`)
    }
    const colliding = seenFolded.get(folded)
    if (colliding !== undefined) {
      throw new Error(
        `Case-colliding generated output paths: ${file} and ${colliding}`
      )
    }
    seenTargets.add(resolved)
    seenFolded.set(folded, file)
    normalized.push([file, resolved, content])
  }

  /** @type {string[]} */
  const stale = []
  /** @type {string[]} */
  const staleBeforeWrite = []
  /** @type {string[]} */
  const staleAfterWrite = []
  if (pruneDir) {
    const resolvedPruneDir = resolve(pruneDir)
    if (existsSync(resolvedPruneDir)) {
      for (const entry of readdirSync(resolvedPruneDir).sort()) {
        if (pruneExt && !entry.endsWith(pruneExt)) continue
        const fullPath = join(pruneDir, entry)
        const resolvedEntry = resolve(resolvedPruneDir, entry)
        if (seenTargets.has(resolvedEntry)) continue
        const info = lstatSync(resolvedEntry, { throwIfNoEntry: false })
        if (!info || info.isDirectory()) continue
        stale.push(fullPath)
        if (seenFolded.has(resolvedEntry.toLowerCase())) {
          staleBeforeWrite.push(fullPath)
        } else {
          staleAfterWrite.push(fullPath)
        }
      }
    }
  }

  if (check) {
    /** @type {string[]} */
    const missing = []
    /** @type {string[]} */
    const drifted = []
    /** @type {string[]} */
    const issues = []

    for (const [file, resolved, content] of normalized) {
      if (!existsSync(resolved)) {
        missing.push(file)
        issues.push(`${file} (missing)`)
      } else if (readFileSync(resolved, "utf8") !== content) {
        drifted.push(file)
        issues.push(`${file} (drifted)`)
      }
    }
    for (const staleFile of stale) {
      issues.push(`${staleFile} (stale)`)
    }

    return {
      ok: issues.length === 0,
      missing,
      drifted,
      stale,
      written: [],
      pruned: [],
      report:
        issues.length > 0
          ? `${label} are out of date:\n${issues.join("\n")}`
          : "",
    }
  }

  /** @type {string[]} */
  const pruned = []
  for (const staleFile of staleBeforeWrite) {
    unlinkSync(resolve(staleFile))
    pruned.push(staleFile)
  }

  /** @type {string[]} */
  const written = []
  for (const [file, resolved, content] of normalized) {
    atomicWriteFile(resolved, content)
    written.push(file)
  }

  for (const staleFile of staleAfterWrite) {
    unlinkSync(resolve(staleFile))
    pruned.push(staleFile)
  }

  return {
    ok: true,
    missing: [],
    drifted: [],
    stale: [],
    written,
    pruned,
    report: "",
  }
}
