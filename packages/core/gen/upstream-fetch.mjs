import {
  addRegistryItems,
  getRegistry,
  resolveRegistryItems,
} from "shadcn/registry"
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { delimiter, join } from "node:path"
import { isPlainObject, parseSemver } from "../src/validate.mjs"
import { sha256Lf } from "./hash.mjs"

/**
 * @typedef {"default" | "inverted" | "default-translucent" | "inverted-translucent"} MenuColor
 * @typedef {"subtle" | "bold"} MenuAccent
 *
 * @typedef {object} UpstreamInnerConfig
 * @property {boolean} rsc
 * @property {boolean} tsx
 * @property {string} iconLibrary
 * @property {boolean} rtl
 * @property {MenuColor} menuColor
 * @property {MenuAccent} menuAccent
 * @property {string} tailwindPrefix
 *
 * @typedef {object} UpstreamConfig
 * @property {string} repo
 * @property {string} style
 * @property {string} shadcnVersion
 * @property {string} commit
 * @property {string} date
 * @property {UpstreamInnerConfig} config
 * @property {Record<string, string>} [ignored]
 *
 * @typedef {object} CorePackageJson
 * @property {string} version
 * @property {Record<string, string>} devDependencies
 *
 * @typedef {ReturnType<typeof buildConfig>["config"]} ShadcnConfig
 *
 * @typedef {object} ShadcnAdapter
 * @property {() => Promise<Array<{ name: string, type: string }>>} getRegistryIndex
 * @property {(names: string[], opts: { config: ShadcnConfig }) => Promise<{ dependencies?: string[], devDependencies?: string[] } | null>} resolveRegistryItems
 * @property {(names: string[], opts: { cwd: string, config: ShadcnConfig }) => Promise<void>} addRegistryItems
 * @property {() => Promise<{ sha: string, date: string }>} getLatestCommit
 */

const MENU_COLORS = new Set([
  "default",
  "inverted",
  "default-translucent",
  "inverted-translucent",
])
const MENU_ACCENTS = new Set(["subtle", "bold"])

export const COMMIT_SHA_RE = /^[0-9a-f]{40}$/
export const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const GITHUB_TIMEOUT_MS = 15_000

/**
 * Validate `gen/upstream.json` shape and assert that its pinned `shadcnVersion`
 * matches `packages/core/package.json`'s `devDependencies.shadcn`.
 *
 * @param {unknown} upstreamConfig
 * @param {unknown} pkg
 */
function validateUpstreamConfig(upstreamConfig, pkg) {
  if (!isPlainObject(upstreamConfig)) {
    throw new Error("Invalid gen/upstream.json: expected a JSON object")
  }
  const cfg = /** @type {Record<string, unknown>} */ (upstreamConfig)
  if (typeof cfg.repo !== "string" || !/^[^/\s]+\/[^/\s]+$/.test(cfg.repo)) {
    throw new Error(
      `Invalid gen/upstream.json repo: expected "owner/name" (got ${JSON.stringify(cfg.repo)})`
    )
  }
  if (typeof cfg.style !== "string" || cfg.style.trim().length === 0) {
    throw new Error(
      "Invalid gen/upstream.json style: expected non-empty string"
    )
  }
  if (
    typeof cfg.shadcnVersion !== "string" ||
    !parseSemver(cfg.shadcnVersion)
  ) {
    throw new Error(
      `Invalid gen/upstream.json shadcnVersion: expected semver x.y.z (got ${JSON.stringify(cfg.shadcnVersion)})`
    )
  }
  if (typeof cfg.commit !== "string" || !COMMIT_SHA_RE.test(cfg.commit)) {
    throw new Error(
      `Invalid gen/upstream.json commit: expected 40-char lowercase SHA (got ${JSON.stringify(cfg.commit)})`
    )
  }
  if (typeof cfg.date !== "string" || !ISO_DATE_RE.test(cfg.date)) {
    throw new Error(
      `Invalid gen/upstream.json date: expected YYYY-MM-DD (got ${JSON.stringify(cfg.date)})`
    )
  }
  if (!isPlainObject(cfg.config)) {
    throw new Error("Invalid gen/upstream.json config: expected an object")
  }
  const config = /** @type {Record<string, unknown>} */ (cfg.config)
  for (const boolKey of ["rsc", "tsx", "rtl"]) {
    if (typeof config[boolKey] !== "boolean") {
      throw new Error(
        `Invalid gen/upstream.json config.${boolKey}: expected boolean`
      )
    }
  }
  if (
    typeof config.iconLibrary !== "string" ||
    config.iconLibrary.trim().length === 0
  ) {
    throw new Error(
      "Invalid gen/upstream.json config.iconLibrary: expected non-empty string"
    )
  }
  if (
    typeof config.menuColor !== "string" ||
    !MENU_COLORS.has(config.menuColor)
  ) {
    throw new Error(
      `Invalid gen/upstream.json config.menuColor: expected one of ${[...MENU_COLORS].join(", ")}`
    )
  }
  if (
    typeof config.menuAccent !== "string" ||
    !MENU_ACCENTS.has(config.menuAccent)
  ) {
    throw new Error(
      `Invalid gen/upstream.json config.menuAccent: expected one of ${[...MENU_ACCENTS].join(", ")}`
    )
  }
  if (typeof config.tailwindPrefix !== "string") {
    throw new Error(
      "Invalid gen/upstream.json config.tailwindPrefix: expected string"
    )
  }
  if (cfg.ignored !== undefined) {
    if (!isPlainObject(cfg.ignored)) {
      throw new Error(
        "Invalid gen/upstream.json ignored: expected an object mapping component names to rationales"
      )
    }
    for (const [name, rationale] of Object.entries(
      /** @type {Record<string, unknown>} */ (cfg.ignored)
    )) {
      if (typeof rationale !== "string" || rationale.trim().length === 0) {
        throw new Error(
          `Invalid gen/upstream.json ignored["${name}"]: expected non-empty rationale string`
        )
      }
    }
  }
  if (!isPlainObject(pkg)) {
    throw new Error(
      "Invalid packages/core/package.json: expected devDependencies object"
    )
  }
  const pkgObj = /** @type {Record<string, unknown>} */ (pkg)
  if (
    typeof pkgObj.version !== "string" ||
    pkgObj.version.trim().length === 0
  ) {
    throw new Error(
      "Invalid packages/core/package.json: expected non-empty version string"
    )
  }
  if (!isPlainObject(pkgObj.devDependencies)) {
    throw new Error(
      "Invalid packages/core/package.json: expected devDependencies object"
    )
  }
  const devDeps = /** @type {Record<string, unknown>} */ (
    pkgObj.devDependencies
  )
  const pinnedShadcn = devDeps.shadcn
  if (cfg.shadcnVersion !== pinnedShadcn) {
    throw new Error(
      `upstream.json shadcnVersion (${cfg.shadcnVersion}) does not match package.json devDependencies.shadcn (${String(pinnedShadcn)})`
    )
  }
}

/**
 * Read and validate `gen/upstream.json` against `package.json` under `coreRoot`.
 *
 * @param {string} coreRoot
 * @returns {{ pkg: CorePackageJson, upstreamConfig: UpstreamConfig, upstreamPath: string }}
 */
export function loadUpstreamConfig(coreRoot) {
  const upstreamPath = join(coreRoot, "gen/upstream.json")
  const pkg = JSON.parse(readFileSync(join(coreRoot, "package.json"), "utf8"))
  const upstreamConfig = JSON.parse(readFileSync(upstreamPath, "utf8"))
  validateUpstreamConfig(upstreamConfig, pkg)
  return {
    pkg: /** @type {CorePackageJson} */ (pkg),
    upstreamConfig: /** @type {UpstreamConfig} */ (upstreamConfig),
    upstreamPath,
  }
}

/**
 * @param {string} url
 * @param {object} [options]
 * @param {typeof fetch} [options.fetchImpl]
 * @param {string} [options.token]
 * @param {string} [options.userAgent]
 * @param {RequestInit} [options.init]
 * @param {string} [options.errorLabel]
 */
export async function githubFetchJson(
  url,
  {
    fetchImpl = fetch,
    token,
    userAgent = "themattic-core-upstream-sync",
    init = {},
    errorLabel = url,
  } = {}
) {
  const extraHeaders = /** @type {Record<string, string> | undefined} */ (
    init.headers
  )
  /** @type {Record<string, string>} */
  const headers = {
    Accept: "application/vnd.github+json",
    "User-Agent": userAgent,
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(extraHeaders ?? {}),
  }
  const res = await fetchImpl(url, {
    ...init,
    headers,
    signal: init.signal ?? AbortSignal.timeout(GITHUB_TIMEOUT_MS),
  })
  if (!res.ok) {
    const text = typeof res.text === "function" ? await res.text() : ""
    /** @type {Error & { status?: number }} */
    const error = new Error(
      `GitHub API ${errorLabel} failed (HTTP ${res.status})${text ? `: ${text}` : ""}`
    )
    error.status = res.status
    throw error
  }
  return res.json()
}

/**
 * @param {string} content
 * @param {{ rsc?: boolean }} [options]
 * @returns {string}
 */
function normalizeStockContent(content, { rsc = false } = {}) {
  let normalized = content.replace(/\r\n/g, "\n")
  if (!rsc) {
    // Work around @shadcn/registry@0.2.2 stateful /g regex in transform-rsc
    // so rsc: false outputs strip leading "use client" deterministically.
    normalized = normalized.replace(/^["']use client["']\n(?:\n)?/, "")
  }
  return normalized
}

const NON_RETRYABLE_ERROR_CODES = new Set([
  "NOT_FOUND",
  "GONE",
  "UNAUTHORIZED",
  "FORBIDDEN",
  "NOT_CONFIGURED",
  "INVALID_CONFIG",
  "MISSING_ENV_VARS",
  "LOCAL_FILE_ERROR",
  "PARSE_ERROR",
  "VALIDATION_ERROR",
])

/**
 * @param {unknown} error
 * @returns {boolean}
 */
function isRetryableError(error) {
  if (!error || typeof error !== "object") return true
  const err = /** @type {Record<string, unknown>} */ (error)
  if (err.retryable === false) return false
  if (
    error instanceof SyntaxError ||
    err.name === "AbortError" ||
    err.name === "ZodError" ||
    err.name === "ValidationError"
  ) {
    return false
  }
  const responseStatus =
    isPlainObject(err.response) && typeof err.response.status === "number"
      ? err.response.status
      : null
  const status =
    typeof err.status === "number"
      ? err.status
      : typeof err.statusCode === "number"
        ? err.statusCode
        : responseStatus
  if (status !== null) {
    return status === 429 || status >= 500
  }
  if (typeof err.code === "string" && NON_RETRYABLE_ERROR_CODES.has(err.code)) {
    return false
  }
  if (typeof err.message === "string") {
    const httpMatch = /\b(?:HTTP\s+|failed\s+\()(4\d\d)\b/i.exec(err.message)
    if (httpMatch && Number(httpMatch[1]) !== 429) return false
  }
  return true
}

/**
 * @template T
 * @param {(attempt: number) => Promise<T>} fn
 * @param {object} [options]
 * @param {number} [options.maxAttempts]
 * @param {number} [options.baseDelayMs]
 * @param {(ms: number) => Promise<void>} [options.sleep]
 * @returns {Promise<T>}
 */
export async function withRetry(
  fn,
  {
    maxAttempts = 3,
    baseDelayMs = 1000,
    sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  } = {}
) {
  let lastError
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn(attempt)
    } catch (error) {
      lastError = error
      if (attempt >= maxAttempts || !isRetryableError(error)) {
        throw error
      }
      const delay = baseDelayMs * 2 ** (attempt - 1)
      await sleep(delay)
    }
  }
  throw lastError
}

/**
 * @param {UpstreamConfig} baseConfig
 * @param {string} dir
 * @param {{ rtl: boolean }} options
 */
function buildConfig(baseConfig, dir, { rtl }) {
  const uiDir = join(dir, "src/components/ui")
  const rawConfig = {
    $schema: "https://ui.shadcn.com/schema.json",
    style: baseConfig.style,
    rsc: baseConfig.config.rsc,
    tsx: baseConfig.config.tsx,
    tailwind: {
      config: "",
      css: "src/index.css",
      baseColor: "neutral",
      cssVariables: true,
      prefix: baseConfig.config.tailwindPrefix ?? "",
    },
    iconLibrary: baseConfig.config.iconLibrary,
    rtl,
    menuColor: baseConfig.config.menuColor,
    menuAccent: baseConfig.config.menuAccent,
    aliases: {
      components: "@/components",
      utils: "@/lib/utils",
      ui: "@/components/ui",
      lib: "@/lib",
      hooks: "@/hooks",
    },
  }
  return {
    rawConfig,
    config: {
      ...rawConfig,
      resolvedPaths: {
        cwd: dir,
        tailwindConfig: "",
        tailwindCss: join(dir, "src/index.css"),
        utils: join(dir, "src/lib/utils"),
        components: join(dir, "src/components"),
        lib: join(dir, "src/lib"),
        hooks: join(dir, "src/hooks"),
        ui: uiDir,
      },
    },
    uiDir,
  }
}

/**
 * @param {object} [options]
 * @param {string} [options.style]
 * @param {string} [options.repo]
 * @param {typeof fetch} [options.fetchImpl]
 * @returns {ShadcnAdapter}
 */
export function createShadcnAdapter({
  style = "base-nova",
  repo = "shadcn-ui/ui",
  fetchImpl = fetch,
} = {}) {
  return {
    async getRegistryIndex() {
      const registry = await getRegistry("@shadcn", { config: { style } })
      return registry.items
    },
    async resolveRegistryItems(names, { config }) {
      return resolveRegistryItems(names, { config })
    },
    async addRegistryItems(names, { cwd, config }) {
      const binDir = join(cwd, ".stub-bin")
      mkdirSync(binDir, { recursive: true })
      const npmStub = join(binDir, "npm")
      writeFileSync(npmStub, "#!/bin/sh\nexit 0\n")
      chmodSync(npmStub, 0o755)
      writeFileSync(join(cwd, "package-lock.json"), "{}\n")

      const prevPath = process.env.PATH ?? ""
      process.env.PATH = `${binDir}${delimiter}${prevPath}`
      try {
        await addRegistryItems(names, {
          cwd,
          config,
          overwrite: true,
          silent: true,
          skipFonts: true,
        })
      } finally {
        process.env.PATH = prevPath
      }
    },
    async getLatestCommit() {
      const raw = await githubFetchJson(
        `https://api.github.com/repos/${repo}/commits/main`,
        {
          fetchImpl,
          token: process.env.GITHUB_TOKEN,
          errorLabel: `GET /repos/${repo}/commits/main`,
        }
      )
      const data = isPlainObject(raw) ? raw : {}
      const commit = isPlainObject(data.commit) ? data.commit : {}
      const committer = isPlainObject(commit.committer) ? commit.committer : {}
      const author = isPlainObject(commit.author) ? commit.author : {}
      const sha = typeof data.sha === "string" ? data.sha : ""
      const rawDate =
        typeof committer.date === "string"
          ? committer.date
          : typeof author.date === "string"
            ? author.date
            : ""
      if (!COMMIT_SHA_RE.test(sha)) {
        /** @type {Error & { retryable?: boolean }} */
        const error = new Error(`Invalid commit SHA from GitHub API: ${sha}`)
        error.retryable = false
        throw error
      }
      return {
        sha,
        date: rawDate.slice(0, 10) || new Date().toISOString().slice(0, 10),
      }
    },
  }
}

/**
 * @param {object} options
 * @param {ShadcnAdapter} [options.adapter]
 * @param {UpstreamConfig} options.upstreamConfig
 * @param {number} [options.maxAttempts]
 * @param {number} [options.baseDelayMs]
 * @param {(ms: number) => Promise<void>} [options.sleep]
 */
export function createUpstreamSession({
  adapter,
  upstreamConfig,
  maxAttempts = 3,
  baseDelayMs = 1000,
  sleep,
}) {
  const effectiveAdapter =
    adapter ??
    createShadcnAdapter({
      style: upstreamConfig.style,
      repo: upstreamConfig.repo,
    })

  /** @type {string[] | null} */
  let cachedUiNames = null
  /** @type {Map<string, Record<string, string>>} */
  const cachedDeps = new Map()
  /** @type {{ sha: string, date: string } | null} */
  let cachedCommit = null

  async function getUiComponentNames() {
    if (cachedUiNames) return cachedUiNames
    const items = await withRetry(() => effectiveAdapter.getRegistryIndex(), {
      maxAttempts,
      baseDelayMs,
      sleep,
    })
    cachedUiNames = items
      .filter((item) => item.type === "registry:ui")
      .map((item) => item.name)
      .sort()
    return cachedUiNames
  }

  /**
   * @param {string[]} names
   * @param {ReturnType<typeof buildConfig>["config"]} config
   */
  async function resolveStubDependencies(names, config) {
    const sortedNames = [...new Set(names)].sort()
    const cacheKey = `${config.style ?? ""}\0${Boolean(config.rsc)}\0${config.iconLibrary ?? ""}\0${sortedNames.join(",")}`
    const cached = cachedDeps.get(cacheKey)
    if (cached) return cached
    const resolved = await withRetry(
      () => effectiveAdapter.resolveRegistryItems(sortedNames, { config }),
      { maxAttempts, baseDelayMs, sleep }
    )
    const allDeps = [
      ...(resolved?.dependencies ?? []),
      ...(resolved?.devDependencies ?? []),
    ]
    const deps = Object.fromEntries(
      allDeps.map((dep) => [dep.replace(/(?!^)@.*$/, ""), "*"])
    )
    cachedDeps.set(cacheKey, deps)
    return deps
  }

  async function getLatestCommit() {
    if (cachedCommit) return cachedCommit
    cachedCommit = await withRetry(() => effectiveAdapter.getLatestCommit(), {
      maxAttempts,
      baseDelayMs,
      sleep,
    })
    return cachedCommit
  }

  /**
   * @param {string[]} names
   * @param {{ rtl?: boolean }} [options]
   */
  async function materialize(names, { rtl = false } = {}) {
    const sortedNames = [...new Set(names)].sort()
    const dir = mkdtempSync(
      join(tmpdir(), `tm-upstream-${rtl ? "rtl" : "ltr"}-`)
    )
    try {
      const { rawConfig, config, uiDir } = buildConfig(upstreamConfig, dir, {
        rtl,
      })
      mkdirSync(uiDir, { recursive: true })
      writeFileSync(
        join(dir, "src/index.css"),
        '@import "tailwindcss";\n@theme inline { --font-heading: var(--font-sans); }\n'
      )
      writeFileSync(
        join(dir, "tsconfig.json"),
        JSON.stringify(
          { compilerOptions: { baseUrl: ".", paths: { "@/*": ["./src/*"] } } },
          null,
          2
        )
      )
      writeFileSync(
        join(dir, "components.json"),
        JSON.stringify(rawConfig, null, 2)
      )

      const deps = await resolveStubDependencies(sortedNames, config)
      writeFileSync(
        join(dir, "package.json"),
        JSON.stringify(
          {
            name: "themattic-upstream-stub",
            private: true,
            dependencies: deps,
          },
          null,
          2
        )
      )

      await withRetry(
        () =>
          effectiveAdapter.addRegistryItems(sortedNames, {
            cwd: dir,
            config,
          }),
        { maxAttempts, baseDelayMs, sleep }
      )

      /** @type {Map<string, string>} */
      const files = new Map()
      /** @type {Record<string, string>} */
      const digests = {}
      const expected = new Set(sortedNames.map((n) => `${n}.tsx`))
      if (existsSync(uiDir)) {
        for (const file of readdirSync(uiDir)
          .filter((entry) => entry.endsWith(".tsx"))
          .sort()) {
          if (!expected.has(file)) continue
          const raw = readFileSync(join(uiDir, file), "utf8")
          const normalized = normalizeStockContent(raw, {
            rsc: upstreamConfig.config.rsc,
          })
          files.set(file, normalized)
          digests[file] = sha256Lf(normalized)
        }
      }
      return { files, digests }
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  }

  return {
    getUiComponentNames,
    getLatestCommit,
    materialize,
  }
}
