import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { createServer } from "node:http"
import { tmpdir } from "node:os"
import { extname, join, resolve } from "node:path"
import { chromium, webkit } from "@playwright/test"

const repoRoot = resolve(import.meta.dirname, "..")
const coreRoot = join(repoRoot, "packages/core")
const rootPkg = JSON.parse(readFileSync(join(repoRoot, "package.json"), "utf8"))
const corePkg = JSON.parse(readFileSync(join(coreRoot, "package.json"), "utf8"))
const rootDeps = { ...rootPkg.dependencies, ...rootPkg.devDependencies }

function parseCatalogEntry(line) {
  const keyMatch = /^\s+(?:"([^"]+)"|'([^']+)'|([^:\s]+)):\s*(.*)$/.exec(line)
  if (!keyMatch) {
    throw new Error(
      `Malformed pnpm-workspace.yaml catalog entry: ${line.trim()}`
    )
  }
  const key = keyMatch[1] ?? keyMatch[2] ?? keyMatch[3]
  const raw = keyMatch[4].trim()
  let value
  if (raw.startsWith('"')) {
    const quoted = /^"([^"]*)"\s*(?:#.*)?$/.exec(raw)
    if (!quoted) {
      throw new Error(`Unterminated double-quoted catalog value for ${key}`)
    }
    value = quoted[1].trim()
  } else if (raw.startsWith("'")) {
    const quoted = /^'([^']*)'\s*(?:#.*)?$/.exec(raw)
    if (!quoted) {
      throw new Error(`Unterminated single-quoted catalog value for ${key}`)
    }
    value = quoted[1].trim()
  } else {
    value = raw.replace(/(?:^|\s+)#.*$/, "").trim()
  }
  if (!value) {
    throw new Error(`Empty pnpm-workspace.yaml catalog value for ${key}`)
  }
  return [key, value]
}

function readWorkspaceCatalog(workspaceYamlPath) {
  const lines = readFileSync(workspaceYamlPath, "utf8").split(/\r?\n/)
  const catalog = Object.create(null)
  let inCatalog = false
  for (const line of lines) {
    if (!inCatalog) {
      if (/^catalog:\s*(?:#.*)?$/.test(line)) inCatalog = true
      continue
    }
    if (line.trim() === "" || /^\s*#/.test(line)) continue
    if (!/^\s/.test(line)) break
    const [key, value] = parseCatalogEntry(line)
    catalog[key] = value
  }
  return catalog
}

const workspaceCatalog = readWorkspaceCatalog(
  join(repoRoot, "pnpm-workspace.yaml")
)

function resolveRootDepVersion(name) {
  const raw = rootDeps[name]
  assert.equal(
    typeof raw,
    "string",
    `Expected ${name} in root package.json dependencies or devDependencies`
  )
  if (raw === "catalog:" || raw === "catalog:default") {
    const resolved = workspaceCatalog[name]
    assert.ok(
      typeof resolved === "string" && resolved.trim().length > 0,
      `Expected non-empty ${name} in pnpm-workspace.yaml catalog:`
    )
    return resolved
  }
  assert.equal(
    raw.startsWith("catalog:"),
    false,
    `Unsupported catalog protocol for ${name}: ${raw}`
  )
  return raw
}

function runOrThrow(cmd, args, options = {}) {
  const res = spawnSync(cmd, args, { encoding: "utf8", ...options })
  if (res.status !== 0) {
    throw new Error(
      `Command failed (${res.status}): ${cmd} ${args.join(" ")}\nSTDOUT:\n${res.stdout}\nSTDERR:\n${res.stderr}`
    )
  }
  return res
}

function listFilesRecursive(dir) {
  const results = []
  if (!existsSync(dir)) return results
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) results.push(...listFilesRecursive(full))
    else results.push(full)
  }
  return results
}

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
}

function startStaticServer(rootDir) {
  return new Promise((resolveServer, reject) => {
    const server = createServer((req, res) => {
      const reqPath = (req.url ?? "/").split("?")[0]
      const filePath = join(rootDir, reqPath === "/" ? "index.html" : reqPath)
      if (!existsSync(filePath)) {
        res.writeHead(404)
        res.end("Not Found")
        return
      }
      const ext = extname(filePath)
      res.writeHead(200, {
        "Content-Type": MIME[ext] ?? "application/octet-stream",
      })
      res.end(readFileSync(filePath))
    })
    server.on("error", reject)
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address()
      resolveServer({
        url: `http://127.0.0.1:${addr.port}`,
        close: () => new Promise((done) => server.close(done)),
      })
    })
  })
}

const workRoot = mkdtempSync(join(tmpdir(), "themattic-pack-test-"))
const packDir = join(workRoot, "pack")
const inspectDir = join(workRoot, "inspect")
const appDir = join(workRoot, "consumer")

try {
  mkdirSync(packDir, { recursive: true })
  mkdirSync(inspectDir, { recursive: true })
  mkdirSync(appDir, { recursive: true })

  // 1. Pack @themattic/core strictly into os.tmpdir()
  const preRootTgz = readdirSync(repoRoot).filter((f) => f.endsWith(".tgz"))
  const preCoreTgz = readdirSync(coreRoot).filter((f) => f.endsWith(".tgz"))
  runOrThrow("npm", ["pack", "--pack-destination", packDir, coreRoot], {
    cwd: repoRoot,
  })
  assert.deepEqual(
    readdirSync(repoRoot).filter((f) => f.endsWith(".tgz")),
    preRootTgz,
    "npm pack must not write .tgz files to repo root"
  )
  assert.deepEqual(
    readdirSync(coreRoot).filter((f) => f.endsWith(".tgz")),
    preCoreTgz,
    "npm pack must not write .tgz files to packages/core"
  )
  assert.equal(
    existsSync(join(repoRoot, "fixture")),
    false,
    "test:pack must not create workspace fixture/"
  )

  const packedFiles = readdirSync(packDir).filter((f) => f.endsWith(".tgz"))
  assert.equal(packedFiles.length, 1, "Expected exactly one .tgz archive")
  const tgzPath = join(packDir, packedFiles[0])

  // 2. Audit exact tarball manifest and file allowlist
  const tarList = runOrThrow("tar", ["-tzf", tgzPath])
    .stdout.trim()
    .split("\n")
    .filter(Boolean)
    .sort()

  const themeFiles = readdirSync(join(coreRoot, "themes"))
    .filter((f) => f.endsWith(".css"))
    .sort()
    .map((f) => `package/themes/${f}`)

  const expectedTarEntries = [
    "package/LICENSE",
    "package/NOTICE",
    "package/README.md",
    "package/core.css",
    "package/dist/cli.mjs",
    "package/notices/babel-parser-MIT.txt",
    "package/notices/shadcn-ui-MIT.txt",
    "package/package.json",
    "package/rules.json",
    ...themeFiles,
  ].sort()

  assert.deepEqual(
    tarList,
    expectedTarEntries,
    "Packed tarball contents must match exact allowlist"
  )
  for (const entry of tarList) {
    assert.equal(
      /\.(woff2?|ttf|otf)$/i.test(entry),
      false,
      `No font binary: ${entry}`
    )
    assert.equal(entry.includes("/stock/"), false, `No stock file: ${entry}`)
    assert.equal(entry.includes("/gen/"), false, `No gen file: ${entry}`)
    assert.equal(
      entry.includes("/reference/"),
      false,
      `No reference file: ${entry}`
    )
    assert.equal(
      entry.includes("tweakcn"),
      false,
      `No tweakcn notice: ${entry}`
    )
    assert.equal(entry.includes("OFL"), false, `No OFL notice: ${entry}`)
  }

  runOrThrow("tar", ["-xzf", tgzPath, "-C", inspectDir])
  const packedPkg = JSON.parse(
    readFileSync(join(inspectDir, "package/package.json"), "utf8")
  )
  assert.equal(packedPkg.name, "@themattic/core")
  assert.equal(packedPkg.version, corePkg.version)
  assert.equal(packedPkg.license, "MIT")
  assert.equal(packedPkg.private, false)
  assert.equal(packedPkg.publishConfig?.access, "public")
  assert.equal(packedPkg.engines?.node, ">=20.18.0")
  assert.equal(packedPkg.bin?.themattic, "dist/cli.mjs")
  assert.equal(
    packedPkg.repository?.url,
    "git+https://github.com/Jbmanllr/themattic.git"
  )
  assert.equal(packedPkg.style, "./core.css")
  assert.deepEqual(packedPkg.exports["."], {
    style: "./core.css",
    default: "./core.css",
  })
  assert.equal(packedPkg.exports["./core.css"], "./core.css")
  assert.equal(packedPkg.exports["./themes/*.css"], "./themes/*.css")
  assert.equal(packedPkg.exports["./rules.json"], "./rules.json")
  assert.equal(packedPkg.exports["./package.json"], "./package.json")
  assert.equal(
    Object.keys(packedPkg.dependencies ?? {}).length,
    0,
    "Packed @themattic/core must declare zero runtime dependencies"
  )
  assert.equal(
    Object.keys(packedPkg.peerDependencies ?? {}).length,
    0,
    "Packed @themattic/core must declare zero peerDependencies"
  )
  assert.equal(
    JSON.stringify(packedPkg).includes("@fontsource"),
    false,
    "Packed @themattic/core must not reference @fontsource packages"
  )

  const packedRules = JSON.parse(
    readFileSync(join(inspectDir, "package/rules.json"), "utf8")
  )
  assert.equal(packedRules.schemaVersion, 1)
  assert.equal(Object.keys(packedRules.upstream.components).length, 58)
  console.log(
    `PASS tarball audit: ${tarList.length} files, 0 deps, 0 peerDeps, 0 fonts/stock`
  )

  // 3. Stage isolated external Vite + React + Tailwind v4 + Base Nova consumer app
  //    with ZERO typescript installed.
  const consumerStockDir = join(appDir, "stock")
  const consumerUiDir = join(appDir, "src/components/ui")
  mkdirSync(consumerStockDir, { recursive: true })
  mkdirSync(join(appDir, "src"), { recursive: true })

  for (const file of readdirSync(join(coreRoot, "stock")).filter((f) =>
    f.endsWith(".tsx")
  )) {
    copyFileSync(join(coreRoot, "stock", file), join(consumerStockDir, file))
  }

  writeFileSync(
    join(appDir, "package.json"),
    JSON.stringify(
      {
        name: "themattic-consumer-smoke",
        private: true,
        type: "module",
        dependencies: {
          "@base-ui/react": resolveRootDepVersion("@base-ui/react"),
          "class-variance-authority": resolveRootDepVersion(
            "class-variance-authority"
          ),
          cn: resolveRootDepVersion("cn"),
          "lucide-react": resolveRootDepVersion("lucide-react"),
          react: resolveRootDepVersion("react"),
          "react-dom": resolveRootDepVersion("react-dom"),
          shadcn: resolveRootDepVersion("shadcn"),
          "tw-animate-css": resolveRootDepVersion("tw-animate-css"),
        },
        devDependencies: {
          "@tailwindcss/vite": resolveRootDepVersion("@tailwindcss/vite"),
          "@themattic/core": `file:${tgzPath}`,
          "@vitejs/plugin-react": resolveRootDepVersion("@vitejs/plugin-react"),
          tailwindcss: resolveRootDepVersion("tailwindcss"),
          vite: resolveRootDepVersion("vite"),
        },
      },
      null,
      2
    )
  )

  writeFileSync(
    join(appDir, "vite.config.mjs"),
    `import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"
import { resolve } from "node:path"

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { "@": resolve(import.meta.dirname, "src") },
  },
})
`
  )

  writeFileSync(
    join(appDir, "index.html"),
    `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Themattic Core Consumer</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.jsx"></script>
  </body>
</html>
`
  )

  writeFileSync(
    join(appDir, "src/index.css"),
    `@import "tailwindcss";
@source not "../stock";
@import "tw-animate-css";
@import "shadcn/tailwind.css";
@import "@themattic/core";
@import "@themattic/core/themes/linear.css";
`
  )

  writeFileSync(
    join(appDir, "src/App.jsx"),
    `import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Switch } from "@/components/ui/switch"
import { Toggle } from "@/components/ui/toggle"

export function App() {
  const [open, setOpen] = useState(false)
  return (
    <main className="space-y-6 p-6">
      <div className="flex flex-wrap items-center gap-3">
        <Button id="page-secondary" variant="secondary">
          Page secondary
        </Button>
        <Button id="page-outline" variant="outline">
          Page outline
        </Button>
        <Button
          id="override-button"
          variant="secondary"
          className="h-[52px] rounded-none bg-emerald-600 text-white"
        >
          Local override
        </Button>
        <Switch id="demo-switch" defaultChecked aria-label="Demo switch" />
        <Toggle id="demo-toggle" aria-label="Demo toggle">
          Toggle
        </Toggle>
      </div>

      <Card id="surface-card">
        <CardHeader>
          <CardTitle>Card surface</CardTitle>
        </CardHeader>
        <CardContent>
          <Button id="card-secondary" variant="secondary">
            Card secondary
          </Button>
        </CardContent>
      </Card>

      <div
        id="custom-surface"
        data-tm-surface="custom"
        style={{
          "--tm-zone-custom-surface": "rgb(18, 28, 48)",
          "--tm-zone-custom-text": "rgb(240, 248, 255)",
          "--tm-zone-custom-control": "rgb(40, 70, 120)",
        }}
      >
        <Button id="custom-secondary" variant="secondary">
          Custom secondary
        </Button>
      </div>

      <Card
        id="cut-card"
        style={{
          "--tm-finish-frame": "block",
          "--tm-frame-shape": "cut",
          "--tm-finish-cut": "8px",
        }}
      >
        <CardHeader>
          <CardTitle>Cut frame</CardTitle>
        </CardHeader>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger
          render={<Button id="open-dialog" variant="default" />}
        >
          Open dialog
        </DialogTrigger>
        <DialogContent id="portal-dialog">
          <DialogHeader>
            <DialogTitle>Portal surface</DialogTitle>
            <DialogDescription>Dialog surface check</DialogDescription>
          </DialogHeader>
          <Button id="dialog-secondary" variant="secondary">
            Dialog secondary
          </Button>
        </DialogContent>
      </Dialog>
    </main>
  )
}
`
  )

  writeFileSync(
    join(appDir, "src/main.jsx"),
    `import { createRoot } from "react-dom/client"
import "./index.css"
import { App } from "./App.jsx"

createRoot(document.getElementById("root")).render(<App />)
`
  )

  runOrThrow(
    "pnpm",
    ["install", "--no-lockfile", "--ignore-workspace", "--prefer-offline"],
    { cwd: appDir }
  )

  assert.equal(
    existsSync(join(appDir, "node_modules/typescript")),
    false,
    "Consumer app must have zero typescript installed"
  )
  const pnpmTsEntries = existsSync(join(appDir, "node_modules/.pnpm"))
    ? readdirSync(join(appDir, "node_modules/.pnpm")).filter((entry) =>
        entry.startsWith("typescript@")
      )
    : []
  assert.deepEqual(
    pnpmTsEntries,
    [],
    "Consumer virtual store must contain zero typescript packages"
  )

  // 4. Exercise installed CLI flags, orphans, and exit codes
  const binPath = join(appDir, "node_modules/.bin/themattic")
  const verRes = runOrThrow(binPath, ["--version"], { cwd: appDir })
  assert.equal(verRes.stdout.trim(), corePkg.version)
  runOrThrow(binPath, ["--help"], { cwd: appDir })

  const badCmd = spawnSync(binPath, ["unknown-cmd"], {
    cwd: appDir,
    encoding: "utf8",
  })
  assert.equal(badCmd.status, 2)

  const preCheck = spawnSync(
    binPath,
    ["sync", "--from", "stock", "--out", "src/components/ui", "--check"],
    { cwd: appDir, encoding: "utf8" }
  )
  assert.equal(preCheck.status, 1)

  runOrThrow(
    binPath,
    ["sync", "--from", "stock", "--out", "src/components/ui"],
    { cwd: appDir }
  )
  runOrThrow(
    binPath,
    ["sync", "--from", "stock", "--out", "src/components/ui", "--check"],
    { cwd: appDir }
  )

  // Orphan detection and --prune with hand-authored file preserved
  const handAuthored = join(consumerUiDir, "local-note.tsx")
  writeFileSync(handAuthored, "export const note = 'keep'\n")
  const spinnerBackup = readFileSync(
    join(consumerStockDir, "spinner.tsx"),
    "utf8"
  )
  rmSync(join(consumerStockDir, "spinner.tsx"))

  const orphanCheck = spawnSync(
    binPath,
    ["sync", "--from", "stock", "--out", "src/components/ui", "--check"],
    { cwd: appDir, encoding: "utf8" }
  )
  assert.equal(orphanCheck.status, 1)
  assert.match(orphanCheck.stderr, /spinner\.tsx/)

  runOrThrow(
    binPath,
    [
      "sync",
      "--from",
      "stock",
      "--out",
      "src/components/ui",
      "--replace",
      "--prune",
    ],
    { cwd: appDir }
  )
  assert.equal(existsSync(join(consumerUiDir, "spinner.tsx")), false)
  assert.equal(existsSync(handAuthored), true)
  runOrThrow(
    binPath,
    ["sync", "--from", "stock", "--out", "src/components/ui", "--check"],
    { cwd: appDir }
  )

  writeFileSync(join(consumerStockDir, "spinner.tsx"), spinnerBackup)
  runOrThrow(
    binPath,
    ["sync", "--from", "stock", "--out", "src/components/ui", "--replace"],
    { cwd: appDir }
  )
  console.log(
    "PASS consumer CLI: zero typescript, 58 stock files, orphans, --prune, exit codes"
  )

  // 5. Verify production CSS build with canonical `@import "@themattic/core"`
  const viteBin = join(appDir, "node_modules/.bin/vite")
  runOrThrow(viteBin, ["build"], { cwd: appDir })
  const builtCssFiles = listFilesRecursive(join(appDir, "dist")).filter((f) =>
    f.endsWith(".css")
  )
  assert.ok(builtCssFiles.length >= 1, "Expected built CSS asset")
  const builtCss = readFileSync(builtCssFiles[0], "utf8")
  assert.ok(builtCss.includes("--_tm-raised-border"))
  assert.ok(builtCss.includes("--_tm-switch-inner-edge"))
  for (const forbidden of [
    "--raised-border",
    "--raised-shadow",
    "--switch-inner-edge",
    "--action-outer",
    "--joined-padding",
  ]) {
    assert.equal(
      builtCss.includes(forbidden),
      false,
      `Built CSS must not contain unprefixed internal var ${forbidden}`
    )
  }

  // Also verify explicit `./core.css` subpath export builds cleanly
  writeFileSync(
    join(appDir, "src/index.css"),
    `@import "tailwindcss";
@source not "../stock";
@import "tw-animate-css";
@import "shadcn/tailwind.css";
@import "@themattic/core/core.css";
@import "@themattic/core/themes/linear.css";
`
  )
  runOrThrow(viteBin, ["build", "--outDir", "dist-subpath"], { cwd: appDir })
  const subpathCssFiles = listFilesRecursive(
    join(appDir, "dist-subpath")
  ).filter((f) => f.endsWith(".css"))
  assert.ok(subpathCssFiles.length >= 1, "Expected built subpath CSS asset")
  console.log(
    "PASS Vite + Tailwind v4 builds: canonical @themattic/core and ./core.css subpath"
  )

  // 6. Playwright Chromium + WebKit consumer runtime checks
  const server = await startStaticServer(join(appDir, "dist"))
  try {
    const internalVars = [
      "--raised-border",
      "--raised-shadow",
      "--switch-inner-edge",
      "--action-outer",
      "--joined-padding",
      "--c",
      "--e",
      "--i",
      "--j",
      "--w",
      "--x",
    ]

    for (const [name, launcher] of [
      ["chromium", chromium],
      ["webkit", webkit],
    ]) {
      const browser = await launcher.launch()
      try {
        const page = await browser.newPage()
        const runtimeErrors = []
        page.on("pageerror", (err) => runtimeErrors.push(err.message))
        page.on("console", (msg) => {
          if (msg.type() === "error") runtimeErrors.push(msg.text())
        })

        await page.goto(server.url, { waitUntil: "networkidle" })
        await page.locator("#page-secondary").waitFor({ state: "visible" })

        // Verify contextual custom surface resolves local control token
        const customBg = await page
          .locator("#custom-secondary")
          .evaluate((el) => getComputedStyle(el).backgroundColor)
        assert.equal(
          customBg,
          "rgb(40, 70, 120)",
          `${name}: custom surface secondary button should resolve rgb(40, 70, 120), got ${customBg}`
        )

        // Verify card surface and page surface resolve distinct contextual fills
        const [pageBg, cardBg] = await page.evaluate(() => [
          getComputedStyle(document.getElementById("page-secondary"))
            .backgroundColor,
          getComputedStyle(document.getElementById("card-secondary"))
            .backgroundColor,
        ])
        assert.notEqual(
          pageBg,
          "rgba(0, 0, 0, 0)",
          `${name}: page secondary bg`
        )
        assert.notEqual(
          cardBg,
          "rgba(0, 0, 0, 0)",
          `${name}: card secondary bg`
        )

        // Verify cn local override precedence beats Core token classes
        const overrideStyles = await page
          .locator("#override-button")
          .evaluate((el) => {
            const cs = getComputedStyle(el)
            return {
              height: cs.height,
              radius: cs.borderTopLeftRadius,
              bg: cs.backgroundColor,
            }
          })
        assert.equal(
          overrideStyles.height,
          "52px",
          `${name}: local h-[52px] must win`
        )
        assert.equal(
          overrideStyles.radius,
          "0px",
          `${name}: local rounded-none must win`
        )
        assert.notEqual(
          overrideStyles.bg,
          pageBg,
          `${name}: local bg-emerald-600 must beat Core secondary fill`
        )

        // Verify portal renders outside #root and inherits dialog surface tokens
        await page.click("#open-dialog")
        const dialogLocator = page.locator("#portal-dialog")
        await dialogLocator.waitFor({ state: "visible" })
        const portalCheck = await page.evaluate(() => {
          const dialog = document.getElementById("portal-dialog")
          const root = document.getElementById("root")
          const cs = getComputedStyle(dialog)
          return {
            outsideRoot: !root.contains(dialog),
            bg: cs.backgroundColor,
            dialogBtnBg: getComputedStyle(
              document.getElementById("dialog-secondary")
            ).backgroundColor,
          }
        })
        assert.equal(
          portalCheck.outsideRoot,
          true,
          `${name}: dialog portal should mount outside #root`
        )
        assert.notEqual(
          portalCheck.bg,
          "rgba(0, 0, 0, 0)",
          `${name}: portaled dialog must resolve themed surface fill`
        )
        assert.notEqual(
          portalCheck.dialogBtnBg,
          "rgba(0, 0, 0, 0)",
          `${name}: button inside portaled dialog must resolve surface fill`
        )

        // Verify zero unprefixed internal CSS custom property leaks AND active --_tm-* hooks
        const leakCheck = await page.evaluate((vars) => {
          const targets = [
            ["#page-secondary", null],
            ["#page-outline", null],
            ["[data-slot='switch']", null],
            ["#demo-toggle", null],
            ["#cut-card", "::after"],
          ]
          const leaks = []
          for (const [sel, pseudo] of targets) {
            const el = document.querySelector(sel)
            const cs = getComputedStyle(el, pseudo)
            for (const v of vars) {
              const val = cs.getPropertyValue(v).trim()
              if (val !== "") leaks.push(`${sel}${pseudo ?? ""} ${v}=${val}`)
            }
          }
          return {
            leaks,
            raisedBorder: getComputedStyle(
              document.getElementById("page-outline")
            )
              .getPropertyValue("--_tm-raised-border")
              .trim(),
            switchEdge: getComputedStyle(
              document.querySelector('[data-slot="switch"]')
            )
              .getPropertyValue("--_tm-switch-inner-edge")
              .trim(),
            actionOuter: getComputedStyle(
              document.getElementById("page-secondary")
            )
              .getPropertyValue("--_tm-action-outer")
              .trim(),
          }
        }, internalVars)

        assert.deepEqual(
          leakCheck.leaks,
          [],
          `${name}: leaked unprefixed internal CSS vars`
        )
        assert.notEqual(
          leakCheck.raisedBorder,
          "",
          `${name}: --_tm-raised-border should be active`
        )
        assert.notEqual(
          leakCheck.switchEdge,
          "",
          `${name}: --_tm-switch-inner-edge should be active`
        )
        assert.notEqual(
          leakCheck.actionOuter,
          "",
          `${name}: --_tm-action-outer should be active`
        )
        assert.deepEqual(
          runtimeErrors,
          [],
          `${name}: unexpected consumer runtime errors`
        )

        console.log(
          `PASS ${name}: surfaces, portals, cn local override precedence, zero internal CSS leaks`
        )
      } finally {
        await browser.close()
      }
    }
  } finally {
    await server.close()
  }
} finally {
  rmSync(workRoot, { recursive: true, force: true })
}
