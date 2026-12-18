import {
  addRegistryItems,
  getRegistry,
  resolveRegistryItems,
} from "shadcn/registry"
import { createHash } from "node:crypto"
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

export function normalizeStockContent(content, { rsc = false } = {}) {
  let normalized = content.replace(/\r\n/g, "\n")
  if (!rsc) {
    // Work around @shadcn/registry@0.2.2 stateful /g regex in transform-rsc
    // so rsc: false outputs strip leading "use client" deterministically.
    normalized = normalized.replace(/^["']use client["']\n(?:\n)?/, "")
  }
  return normalized
}

export function sha256Lf(content) {
  const lf = content.replace(/\r\n/g, "\n")
  return "sha256:" + createHash("sha256").update(lf, "utf8").digest("hex")
}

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
      if (attempt < maxAttempts) {
        const delay = baseDelayMs * 2 ** (attempt - 1)
        await sleep(delay)
      }
    }
  }
  throw lastError
}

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

export function createShadcnAdapter({
  style = "base-nova",
  repo = "shadcn-ui/ui",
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
      const headers = {
        Accept: "application/vnd.github+json",
        "User-Agent": "themattic-core-upstream-sync",
      }
      if (process.env.GITHUB_TOKEN) {
        headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`
      }
      const res = await fetch(
        `https://api.github.com/repos/${repo}/commits/main`,
        { headers }
      )
      if (!res.ok) {
        throw new Error(
          `GitHub API failed fetching ${repo} HEAD: HTTP ${res.status}`
        )
      }
      const data = await res.json()
      const sha = String(data.sha ?? "")
      const rawDate = String(
        data.commit?.committer?.date ?? data.commit?.author?.date ?? ""
      )
      if (!/^[0-9a-f]{40}$/.test(sha)) {
        throw new Error(`Invalid commit SHA from GitHub API: ${sha}`)
      }
      return {
        sha,
        date: rawDate.slice(0, 10) || new Date().toISOString().slice(0, 10),
      }
    },
  }
}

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

  let cachedUiNames = null
  let cachedDeps = null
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

  async function resolveStubDependencies(names, config) {
    if (cachedDeps) return cachedDeps
    const resolved = await withRetry(
      () => effectiveAdapter.resolveRegistryItems(names, { config }),
      { maxAttempts, baseDelayMs, sleep }
    )
    const allDeps = [
      ...(resolved.dependencies ?? []),
      ...(resolved.devDependencies ?? []),
    ]
    cachedDeps = Object.fromEntries(
      allDeps.map((dep) => [dep.replace(/(?!^)@.*$/, ""), "*"])
    )
    return cachedDeps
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

      const files = new Map()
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
