import { execFileSync } from "node:child_process"
import { existsSync, readdirSync } from "node:fs"
import { join, relative } from "node:path"

export const HTML_ENTRIES = [
  "index.html",
  "preview.html",
  "consumer.html",
] as const

// `git rev-parse --local-env-vars`: git exports these to hooks, where they
// override repository discovery from `cwd`.
const GIT_REPOSITORY_ENV = [
  "GIT_ALTERNATE_OBJECT_DIRECTORIES",
  "GIT_CONFIG",
  "GIT_CONFIG_PARAMETERS",
  "GIT_CONFIG_COUNT",
  "GIT_OBJECT_DIRECTORY",
  "GIT_DIR",
  "GIT_WORK_TREE",
  "GIT_IMPLICIT_WORK_TREE",
  "GIT_GRAFT_FILE",
  "GIT_INDEX_FILE",
  "GIT_NO_REPLACE_OBJECTS",
  "GIT_REPLACE_REF_BASE",
  "GIT_PREFIX",
  "GIT_SHALLOW_FILE",
  "GIT_COMMON_DIR",
] as const

export function toPosix(p: string): string {
  return p.split("\\").join("/")
}

export function relPosix(rootDir: string, filePath: string): string {
  return toPosix(relative(rootDir, filePath))
}

export function escapesDir(relPath: string): boolean {
  return relPath === ".." || relPath.startsWith("../")
}

export function formatError(err: unknown): string {
  return err instanceof Error ? err.message : String(err)
}

/** Environment for a git child that must act on the repository at its `cwd`. */
export function gitEnvForCwd(
  env: NodeJS.ProcessEnv = process.env
): NodeJS.ProcessEnv {
  const scoped = { ...env }
  for (const name of GIT_REPOSITORY_ENV) delete scoped[name]
  return scoped
}

export function runGit(
  args: string[],
  rootDir: string,
  context: string
): string {
  try {
    return execFileSync("git", args, {
      cwd: rootDir,
      env: gitEnvForCwd(),
      encoding: "utf8",
      maxBuffer: 20 * 1024 * 1024,
      stdio: ["ignore", "pipe", "pipe"],
    })
  } catch (err) {
    const stderr =
      typeof err === "object" &&
      err !== null &&
      "stderr" in err &&
      typeof err.stderr === "string"
        ? err.stderr.trim()
        : ""
    const detail = stderr || formatError(err)
    throw new Error(`git ${args[0]} failed in ${context}: ${detail}`, {
      cause: err,
    })
  }
}

export function walkFiles(dir: string): string[] {
  if (!existsSync(dir)) return []
  const results: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const fullPath = join(dir, entry.name)
    if (entry.isDirectory()) {
      results.push(...walkFiles(fullPath))
    } else if (entry.isFile()) {
      results.push(fullPath)
    }
  }
  return results.sort()
}
