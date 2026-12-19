import assert from "node:assert/strict"
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs"
import { dirname, extname, join, posix, relative, resolve } from "node:path"
import { describe, it } from "node:test"
import ts from "typescript"
import {
  allDemoPages,
  demoNavGroups,
  pageTitles,
  primaryPages,
  rovePages,
} from "../../src/routeCodec.ts"

const ROOT = resolve(import.meta.dirname, "../..")

const CODE_EXTENSIONS = new Set([".ts", ".tsx", ".mjs", ".js"])
const RESOLVE_SUFFIXES = [
  "",
  ".ts",
  ".tsx",
  ".mjs",
  ".js",
  "/index.ts",
  "/index.tsx",
  "/index.mjs",
]

const ASSET_EXTENSION_RE =
  /\.(?:css|webp|png|jpe?g|gif|svg|ico|woff2?|ttf|otf|mp3|mp4|json)$/i

type ModuleReference = {
  readonly specifier: string
  readonly kind: "import" | "export" | "dynamic-import" | "import-type"
  readonly isExportStar: boolean
}

type ParsedModule = {
  readonly relPath: string
  readonly absPath: string
  readonly text: string
  readonly sourceFile: ts.SourceFile
  readonly references: readonly ModuleReference[]
}

function toPosix(p: string): string {
  return p.split("\\").join("/")
}

function walkFiles(
  dir: string,
  options: {
    readonly extensions?: ReadonlySet<string>
    readonly excludePrefixes?: readonly string[]
  } = {}
): string[] {
  if (!existsSync(dir)) return []
  const results: string[] = []

  function visit(currentDir: string) {
    for (const entry of readdirSync(currentDir, { withFileTypes: true })) {
      const fullPath = join(currentDir, entry.name)
      const relPath = toPosix(relative(ROOT, fullPath))
      if (
        options.excludePrefixes?.some(
          (prefix) => relPath === prefix || relPath.startsWith(`${prefix}/`)
        )
      ) {
        continue
      }
      if (entry.isDirectory()) {
        visit(fullPath)
      } else if (entry.isFile()) {
        if (
          !options.extensions ||
          options.extensions.has(extname(entry.name))
        ) {
          results.push(relPath)
        }
      }
    }
  }

  visit(dir)
  return results.sort()
}

function scriptKindFor(filePath: string): ts.ScriptKind {
  switch (extname(filePath)) {
    case ".tsx":
      return ts.ScriptKind.TSX
    case ".ts":
      return ts.ScriptKind.TS
    default:
      return ts.ScriptKind.JS
  }
}

function extractModuleReferences(sourceFile: ts.SourceFile): ModuleReference[] {
  const refs: ModuleReference[] = []

  function visit(node: ts.Node) {
    if (
      ts.isImportDeclaration(node) &&
      ts.isStringLiteral(node.moduleSpecifier)
    ) {
      refs.push({
        specifier: node.moduleSpecifier.text,
        kind: "import",
        isExportStar: false,
      })
    } else if (
      ts.isExportDeclaration(node) &&
      node.moduleSpecifier &&
      ts.isStringLiteral(node.moduleSpecifier)
    ) {
      refs.push({
        specifier: node.moduleSpecifier.text,
        kind: "export",
        isExportStar: !node.exportClause,
      })
    } else if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword &&
      node.arguments.length > 0 &&
      ts.isStringLiteralLike(node.arguments[0])
    ) {
      refs.push({
        specifier: node.arguments[0].text,
        kind: "dynamic-import",
        isExportStar: false,
      })
    } else if (
      ts.isImportTypeNode(node) &&
      ts.isLiteralTypeNode(node.argument) &&
      ts.isStringLiteralLike(node.argument.literal)
    ) {
      refs.push({
        specifier: node.argument.literal.text,
        kind: "import-type",
        isExportStar: false,
      })
    }
    ts.forEachChild(node, visit)
  }

  visit(sourceFile)
  return refs
}

function parseModule(relPath: string): ParsedModule {
  const absPath = join(ROOT, relPath)
  const text = readFileSync(absPath, "utf8")
  const sourceFile = ts.createSourceFile(
    absPath,
    text,
    ts.ScriptTarget.Latest,
    true,
    scriptKindFor(absPath)
  )
  return {
    relPath,
    absPath,
    text,
    sourceFile,
    references: extractModuleReferences(sourceFile),
  }
}

function loadWorkspaceModules(): {
  readonly graphModules: readonly ParsedModule[]
  readonly viteConfig: ParsedModule
  readonly moduleByRelPath: ReadonlyMap<string, ParsedModule>
} {
  const relPaths = [
    ...walkFiles(join(ROOT, "packages/theme/src"), {
      extensions: new Set([".ts"]),
    }),
    ...walkFiles(join(ROOT, "packages/core/src"), {
      extensions: new Set([".mjs"]),
    }),
    ...walkFiles(join(ROOT, "packages/core/gen"), {
      extensions: new Set([".mjs"]),
    }),
    ...walkFiles(join(ROOT, "worker"), {
      extensions: new Set([".ts"]),
    }),
    ...walkFiles(join(ROOT, "src"), {
      extensions: new Set([".ts", ".tsx"]),
      excludePrefixes: ["src/components/ui", "src/generated"],
    }),
  ]

  const graphModules = relPaths.map(parseModule)
  const viteConfig = parseModule("vite.config.ts")
  const moduleByRelPath = new Map<string, ParsedModule>(
    graphModules.map((mod) => [mod.relPath, mod])
  )
  return { graphModules, viteConfig, moduleByRelPath }
}

function resolveWorkspaceTarget(
  fromRelPath: string,
  specifier: string,
  knownFiles: ReadonlySet<string>
): string | null {
  if (specifier.startsWith("virtual:") || ASSET_EXTENSION_RE.test(specifier)) {
    return null
  }
  if (specifier === "@themattic/theme") {
    return knownFiles.has("packages/theme/src/index.ts")
      ? "packages/theme/src/index.ts"
      : null
  }
  if (specifier === "@themattic/theme/palettes") {
    return knownFiles.has("packages/theme/src/palettes.ts")
      ? "packages/theme/src/palettes.ts"
      : null
  }

  let base: string | null = null
  if (specifier.startsWith("@/")) {
    base = posix.normalize(`src/${specifier.slice(2)}`)
  } else if (
    specifier === "." ||
    specifier === ".." ||
    specifier.startsWith("./") ||
    specifier.startsWith("../")
  ) {
    base = posix.normalize(posix.join(posix.dirname(fromRelPath), specifier))
  }
  if (!base) return null

  for (const suffix of RESOLVE_SUFFIXES) {
    const candidate = `${base}${suffix}`
    if (knownFiles.has(candidate)) return candidate
  }
  return null
}

function resolveRawRelativePath(
  fromRelPath: string,
  specifier: string
): string | null {
  if (specifier.startsWith("@/")) {
    return posix.normalize(`src/${specifier.slice(2)}`)
  }
  if (
    specifier === "." ||
    specifier === ".." ||
    specifier.startsWith("./") ||
    specifier.startsWith("../")
  ) {
    return posix.normalize(posix.join(posix.dirname(fromRelPath), specifier))
  }
  return null
}

function findImportCycles(
  modules: readonly ParsedModule[],
  knownFiles: ReadonlySet<string>
): string[] {
  const adjacency = new Map<string, string[]>()
  for (const mod of modules) {
    const targets: string[] = []
    const seen = new Set<string>()
    for (const ref of mod.references) {
      const target = resolveWorkspaceTarget(
        mod.relPath,
        ref.specifier,
        knownFiles
      )
      if (target && !seen.has(target)) {
        seen.add(target)
        targets.push(target)
      }
    }
    adjacency.set(mod.relPath, targets)
  }

  const state = new Map<string, "visiting" | "visited">()
  const stack: string[] = []
  const cycleSignatures = new Set<string>()
  const cycles: string[] = []

  function dfs(node: string) {
    state.set(node, "visiting")
    stack.push(node)

    for (const next of adjacency.get(node) ?? []) {
      const nextState = state.get(next)
      if (nextState === "visiting") {
        const startIdx = stack.indexOf(next)
        const loop = stack.slice(startIdx)
        const canonical = [...loop].sort().join("|")
        if (!cycleSignatures.has(canonical)) {
          cycleSignatures.add(canonical)
          cycles.push([...loop, next].join(" -> "))
        }
      } else if (!nextState) {
        dfs(next)
      }
    }

    stack.pop()
    state.set(node, "visited")
  }

  for (const mod of modules) {
    if (!state.has(mod.relPath)) {
      dfs(mod.relPath)
    }
  }

  return cycles
}

function extractCssSources(cssRelPath: string): {
  readonly rawEntries: readonly string[]
  readonly resolvedFiles: ReadonlySet<string>
  readonly resolvedDirs: readonly string[]
  readonly missing: readonly string[]
} {
  const cssAbs = join(ROOT, cssRelPath)
  const cssDir = dirname(cssAbs)
  const content = readFileSync(cssAbs, "utf8")
  const rawEntries: string[] = []
  const resolvedFiles = new Set<string>()
  const resolvedDirs: string[] = []
  const missing: string[] = []

  for (const match of content.matchAll(
    /@source\s+(?!not\b)["']([^"']+)["']\s*;/g
  )) {
    const raw = match[1]
    rawEntries.push(raw)
    const targetAbs = resolve(cssDir, raw)
    const targetRel = toPosix(relative(ROOT, targetAbs))
    if (!existsSync(targetAbs)) {
      missing.push(`${cssRelPath}: @source "${raw}" -> ${targetRel} (missing)`)
      continue
    }
    if (statSync(targetAbs).isDirectory()) {
      resolvedDirs.push(targetRel)
    } else {
      resolvedFiles.add(targetRel)
    }
  }

  return { rawEntries, resolvedFiles, resolvedDirs, missing }
}

function isCoveredBySources(
  relPath: string,
  sources: {
    readonly resolvedFiles: ReadonlySet<string>
    readonly resolvedDirs: readonly string[]
  }
): boolean {
  if (sources.resolvedFiles.has(relPath)) return true
  return sources.resolvedDirs.some((dir) => relPath.startsWith(`${dir}/`))
}

function extractPreviewMappings(previewModule: ParsedModule): {
  readonly viewKeys: readonly string[]
  readonly handlesColors: boolean
  readonly handlesCharts: boolean
  readonly handlesRove: boolean
} {
  const viewKeys: string[] = []
  let handlesColors = false
  let handlesCharts = false
  let handlesRove = false

  function inspectResolver(node: ts.Node) {
    if (
      ts.isBinaryExpression(node) &&
      node.operatorToken.kind === ts.SyntaxKind.EqualsEqualsEqualsToken &&
      ts.isIdentifier(node.left) &&
      node.left.text === "page" &&
      ts.isStringLiteral(node.right)
    ) {
      if (node.right.text === "Colors") handlesColors = true
      if (node.right.text === "Charts") handlesCharts = true
    } else if (
      ts.isCallExpression(node) &&
      ts.isIdentifier(node.expression) &&
      node.expression.text === "isRovePage"
    ) {
      handlesRove = true
    }
    ts.forEachChild(node, inspectResolver)
  }

  function visit(node: ts.Node) {
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.name.text === "views" &&
      node.initializer &&
      ts.isObjectLiteralExpression(node.initializer)
    ) {
      for (const prop of node.initializer.properties) {
        if (
          ts.isPropertyAssignment(prop) ||
          ts.isShorthandPropertyAssignment(prop)
        ) {
          if (ts.isIdentifier(prop.name) || ts.isStringLiteral(prop.name)) {
            viewKeys.push(prop.name.text)
          }
        }
      }
    } else if (
      ts.isFunctionDeclaration(node) &&
      node.name?.text === "resolvePreviewPage"
    ) {
      inspectResolver(node)
    }
    ts.forEachChild(node, visit)
  }

  visit(previewModule.sourceFile)
  return { viewKeys, handlesColors, handlesCharts, handlesRove }
}

function hasImportMetaDirname(sourceFile: ts.SourceFile): boolean {
  let found = false

  function visit(node: ts.Node) {
    if (found) return
    if (
      ts.isPropertyAccessExpression(node) &&
      ts.isMetaProperty(node.expression) &&
      node.expression.keywordToken === ts.SyntaxKind.ImportKeyword &&
      node.name.text === "dirname"
    ) {
      found = true
      return
    }
    if (
      ts.isElementAccessExpression(node) &&
      ts.isMetaProperty(node.expression) &&
      node.expression.keywordToken === ts.SyntaxKind.ImportKeyword &&
      ts.isStringLiteral(node.argumentExpression) &&
      node.argumentExpression.text === "dirname"
    ) {
      found = true
      return
    }
    ts.forEachChild(node, visit)
  }

  visit(sourceFile)
  return found
}

function findRawScreenLiterals(mod: ParsedModule): string[] {
  const violations: string[] = []
  let importsMediaUrl = false

  for (const stmt of mod.sourceFile.statements) {
    if (
      ts.isImportDeclaration(stmt) &&
      ts.isStringLiteral(stmt.moduleSpecifier) &&
      stmt.importClause?.namedBindings &&
      ts.isNamedImports(stmt.importClause.namedBindings)
    ) {
      const target = resolveRawRelativePath(
        mod.relPath,
        stmt.moduleSpecifier.text
      )
      if (
        (target === "src/lib/media" || target === "src/lib/media.ts") &&
        stmt.importClause.namedBindings.elements.some(
          (el) =>
            (el.propertyName?.text ?? el.name.text) === "mediaUrl" &&
            el.name.text === "mediaUrl"
        )
      ) {
        importsMediaUrl = true
      }
    }
  }

  function isMediaUrlArgument(node: ts.Node): boolean {
    const parent = node.parent
    return (
      Boolean(parent) &&
      ts.isCallExpression(parent) &&
      ts.isIdentifier(parent.expression) &&
      parent.expression.text === "mediaUrl" &&
      parent.arguments.length === 1 &&
      parent.arguments[0] === node
    )
  }

  function report(node: ts.Node, literalPreview: string) {
    const { line } = mod.sourceFile.getLineAndCharacterOfPosition(
      node.getStart(mod.sourceFile)
    )
    violations.push(`${mod.relPath}:${line + 1}: ${literalPreview}`)
  }

  function visit(node: ts.Node) {
    if (
      (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) &&
      node.text.startsWith("/screens/")
    ) {
      if (!isMediaUrlArgument(node) || !importsMediaUrl) {
        report(node, JSON.stringify(node.text))
      }
    } else if (
      ts.isTemplateExpression(node) &&
      node.head.text.startsWith("/screens/")
    ) {
      if (!isMediaUrlArgument(node) || !importsMediaUrl) {
        report(node, `\`${node.head.text}...\``)
      }
    }
    ts.forEachChild(node, visit)
  }

  visit(mod.sourceFile)
  return violations
}

const STUDIO_INTERNAL_MODULES = new Set([
  "src/StudioControls",
  "src/StudioControls.tsx",
  "src/Segments",
  "src/Segments.tsx",
  "src/index",
  "src/index.tsx",
  "src/themeCatalog",
  "src/themeCatalog.ts",
  "src/storage",
  "src/storage.ts",
  "src/editor",
  "src/editor.ts",
  "src/importCss",
  "src/importCss.ts",
  "src/exportColorFormat",
  "src/exportColorFormat.ts",
])

const { graphModules, viteConfig, moduleByRelPath } = loadWorkspaceModules()
const knownGraphFiles = new Set(graphModules.map((m) => m.relPath))

describe("architecture invariants", () => {
  it("has zero circular dependencies across theme, core, worker, and studio source modules", () => {
    const cycles = findImportCycles(graphModules, knownGraphFiles)
    assert.deepEqual(
      cycles,
      [],
      `Detected circular module dependencies:\n  - ${cycles.join("\n  - ")}`
    )
  })

  it("enforces one-way workspace DAG and clean package seams", () => {
    const violations: string[] = []

    // 1. @themattic/theme: pure, platform-agnostic, zero wildcard exports in index.ts
    for (const mod of graphModules.filter((m) =>
      m.relPath.startsWith("packages/theme/src/")
    )) {
      for (const ref of mod.references) {
        const spec = ref.specifier
        if (
          spec.startsWith("@/") ||
          spec === "@themattic/core" ||
          spec.startsWith("@themattic/core/") ||
          spec === "react" ||
          spec.startsWith("react/") ||
          spec === "react-dom" ||
          spec.startsWith("react-dom/") ||
          spec.startsWith("node:")
        ) {
          violations.push(`${mod.relPath}: forbidden import "${spec}"`)
        }
        const rawTarget = resolveRawRelativePath(mod.relPath, spec)
        if (rawTarget && !rawTarget.startsWith("packages/theme/src/")) {
          violations.push(
            `${mod.relPath}: relative import "${spec}" escapes packages/theme/src/ (${rawTarget})`
          )
        }
        if (mod.relPath === "packages/theme/src/index.ts" && ref.isExportStar) {
          violations.push(
            `${mod.relPath}: wildcard "export * from '${spec}'" is forbidden; use explicit curated exports`
          )
        }
      }
    }

    // 2. @themattic/core/src: Node >=20.18.0 compatibility (no import.meta.dirname) & zero external deps outside @babel/parser
    for (const mod of graphModules.filter((m) =>
      m.relPath.startsWith("packages/core/src/")
    )) {
      if (hasImportMetaDirname(mod.sourceFile)) {
        violations.push(
          `${mod.relPath}: uses import.meta.dirname (forbidden under Node >=20.18.0 CLI contract)`
        )
      }
      for (const ref of mod.references) {
        const spec = ref.specifier
        const isRelative = spec.startsWith("./") || spec.startsWith("../")
        if (isRelative) {
          const rawTarget = resolveRawRelativePath(mod.relPath, spec)
          if (rawTarget && !rawTarget.startsWith("packages/core/src/")) {
            violations.push(
              `${mod.relPath}: relative import "${spec}" escapes packages/core/src/ (${rawTarget})`
            )
          }
        } else if (!spec.startsWith("node:") && spec !== "@babel/parser") {
          violations.push(
            `${mod.relPath}: non-node external import "${spec}" (only bundled @babel/parser is allowed)`
          )
        }
      }
    }

    // 3. @themattic/core/gen: zero Studio imports
    for (const mod of graphModules.filter((m) =>
      m.relPath.startsWith("packages/core/gen/")
    )) {
      for (const ref of mod.references) {
        const spec = ref.specifier
        const rawTarget = resolveRawRelativePath(mod.relPath, spec)
        if (
          spec.startsWith("@/") ||
          rawTarget?.startsWith("src/") ||
          rawTarget?.startsWith("packages/theme/") ||
          spec.startsWith("@themattic/theme/src/")
        ) {
          violations.push(
            `${mod.relPath}: Core codegen must not import Studio or internal theme path "${spec}"`
          )
        }
      }
    }

    // 4. Studio (src/ + vite.config.ts): zero deep relative packages/* or internal subpath imports
    const studioModules = [
      ...graphModules.filter((m) => m.relPath.startsWith("src/")),
      viteConfig,
    ]
    for (const mod of studioModules) {
      for (const ref of mod.references) {
        const spec = ref.specifier
        const rawTarget = resolveRawRelativePath(mod.relPath, spec)
        if (
          rawTarget?.startsWith("packages/") ||
          spec.startsWith("@themattic/theme/src/") ||
          spec.startsWith("@themattic/core/src/") ||
          spec.startsWith("@themattic/core/gen/")
        ) {
          violations.push(
            `${mod.relPath}: must import workspace package via declared exports, not "${spec}"`
          )
        }
      }
    }

    // 5. Demo screens (src/demos/): zero Studio shell/inspector/editor internal imports
    for (const mod of graphModules.filter((m) =>
      m.relPath.startsWith("src/demos/")
    )) {
      for (const ref of mod.references) {
        const resolvedTarget =
          resolveWorkspaceTarget(mod.relPath, ref.specifier, knownGraphFiles) ??
          resolveRawRelativePath(mod.relPath, ref.specifier)
        if (!resolvedTarget) continue
        if (
          resolvedTarget === "src/shell" ||
          resolvedTarget.startsWith("src/shell/") ||
          resolvedTarget === "src/inspector" ||
          resolvedTarget.startsWith("src/inspector/") ||
          STUDIO_INTERNAL_MODULES.has(resolvedTarget)
        ) {
          violations.push(
            `${mod.relPath}: demo screen must not import Studio internal "${ref.specifier}" (${resolvedTarget})`
          )
        }
      }
    }

    assert.deepEqual(
      violations,
      [],
      `Workspace DAG / seam violations:\n  - ${violations.join("\n  - ")}`
    )
  })

  it("keeps src/studio.css and src/base.css @source declarations complete and valid", () => {
    const studioSources = extractCssSources("src/studio.css")
    const baseSources = extractCssSources("src/base.css")

    assert.ok(
      studioSources.rawEntries.length > 0,
      "Expected @source entries in src/studio.css"
    )
    assert.ok(
      baseSources.rawEntries.length > 0,
      "Expected @source entries in src/base.css"
    )
    assert.deepEqual(
      [...studioSources.missing, ...baseSources.missing],
      [],
      `Broken @source targets:\n  - ${[...studioSources.missing, ...baseSources.missing].join("\n  - ")}`
    )

    assert.ok(
      studioSources.resolvedDirs.includes("src/components/ui"),
      'Expected @source "./components/ui" in src/studio.css'
    )
    for (const requiredBaseDir of [
      "src/components/ui",
      "src/demos",
      "src/primitives",
    ]) {
      assert.ok(
        baseSources.resolvedDirs.includes(requiredBaseDir),
        `Expected directory @source covering ${requiredBaseDir} in src/base.css`
      )
    }

    // Preview/consumer-only .tsx files rendered outside studio.css (ColorDemo portals into preview.html/base.css).
    const previewOnlyFiles = new Set([
      "src/preview.tsx",
      "src/Overview.tsx",
      "src/Motifs.tsx",
      "src/Overrides.tsx",
      "src/ColorDemo.tsx",
    ])
    const sharedPreviewFiles = ["src/ContrastChecks.tsx", "src/Picker.tsx"]
    const consumerOnlyFiles = new Set(["src/consumer.tsx"])

    const allStudioCandidateTsx = walkFiles(join(ROOT, "src"), {
      extensions: new Set([".tsx"]),
      excludePrefixes: [
        "src/components/ui",
        "src/demos",
        "src/primitives",
        "src/generated",
      ],
    })

    const uncoveredStudio = allStudioCandidateTsx.filter(
      (file) =>
        !previewOnlyFiles.has(file) &&
        !consumerOnlyFiles.has(file) &&
        !isCoveredBySources(file, studioSources)
    )
    assert.deepEqual(
      uncoveredStudio,
      [],
      `Studio-rendered .tsx files missing from src/studio.css @source:\n  - ${uncoveredStudio.join("\n  - ")}`
    )

    const uncoveredPreview = [
      ...previewOnlyFiles,
      ...sharedPreviewFiles,
    ].filter((file) => !isCoveredBySources(file, baseSources))
    assert.deepEqual(
      uncoveredPreview,
      [],
      `Preview-rendered .tsx files missing from src/base.css @source:\n  - ${uncoveredPreview.join("\n  - ")}`
    )
  })

  it("keeps screen registry, navigation groups, and preview mappings complete", () => {
    const expectedPages = [...allDemoPages]
    const expectedSet = new Set<string>(expectedPages)

    // 1. Every DemoPage has a non-empty title, with no stale extra entries
    const titleKeys = Object.keys(pageTitles)
    assert.deepEqual(
      [...titleKeys].sort(),
      [...expectedPages].sort(),
      "pageTitles keys must match allDemoPages exactly"
    )
    for (const page of expectedPages) {
      assert.ok(
        pageTitles[page].trim().length > 0,
        `pageTitles["${page}"] must be non-empty`
      )
    }

    // 2. Navigation reachability: primaryPages + demoNavGroups cover every DemoPage exactly once
    const navPages = [
      ...primaryPages,
      ...demoNavGroups.flatMap((group) => group.pages),
    ]
    const seenNav = new Set<string>()
    const duplicateNav: string[] = []
    for (const page of navPages) {
      if (seenNav.has(page)) duplicateNav.push(page)
      seenNav.add(page)
    }
    assert.deepEqual(
      duplicateNav,
      [],
      `Duplicate pages across primaryPages / demoNavGroups: ${duplicateNav.join(", ")}`
    )
    const missingFromNav = expectedPages.filter((page) => !seenNav.has(page))
    const extraInNav = navPages.filter((page) => !expectedSet.has(page))
    assert.deepEqual(
      missingFromNav,
      [],
      `DemoPage entries unreachable from Studio navigation: ${missingFromNav.join(", ")}`
    )
    assert.deepEqual(
      extraInNav,
      [],
      `Unknown pages referenced in Studio navigation: ${extraInNav.join(", ")}`
    )

    // 3. Preview mapping: views + verified resolvePreviewPage branches cover every DemoPage
    const previewMod = moduleByRelPath.get("src/preview.tsx")
    assert.ok(previewMod, "Expected src/preview.tsx in workspace module graph")
    const previewInfo = extractPreviewMappings(previewMod)
    const previewMapped = new Set<string>([
      ...previewInfo.viewKeys,
      ...(previewInfo.handlesColors ? ["Colors"] : []),
      ...(previewInfo.handlesCharts ? ["Charts"] : []),
      ...(previewInfo.handlesRove ? rovePages : []),
    ])
    const missingFromPreview = expectedPages.filter(
      (page) => !previewMapped.has(page)
    )
    const extraInPreview = [...previewMapped].filter(
      (page) => !expectedSet.has(page)
    )
    assert.deepEqual(
      missingFromPreview,
      [],
      `DemoPage entries missing from src/preview.tsx mapping: ${missingFromPreview.join(", ")}`
    )
    assert.deepEqual(
      extraInPreview,
      [],
      `Stale preview mappings in src/preview.tsx not in allDemoPages: ${extraInPreview.join(", ")}`
    )
  })

  it("enforces single sources of truth and prevents legacy regressions", () => {
    // 1. upstream.json shadcnVersion === packages/core/package.json devDependencies.shadcn
    const upstreamJson: unknown = JSON.parse(
      readFileSync(join(ROOT, "packages/core/gen/upstream.json"), "utf8")
    )
    const corePkgJson: unknown = JSON.parse(
      readFileSync(join(ROOT, "packages/core/package.json"), "utf8")
    )
    assert.ok(
      typeof upstreamJson === "object" &&
        upstreamJson !== null &&
        "shadcnVersion" in upstreamJson &&
        typeof upstreamJson.shadcnVersion === "string" &&
        upstreamJson.shadcnVersion.length > 0,
      "Expected non-empty shadcnVersion in packages/core/gen/upstream.json"
    )
    assert.ok(
      typeof corePkgJson === "object" &&
        corePkgJson !== null &&
        "devDependencies" in corePkgJson &&
        typeof corePkgJson.devDependencies === "object" &&
        corePkgJson.devDependencies !== null &&
        "shadcn" in corePkgJson.devDependencies &&
        typeof corePkgJson.devDependencies.shadcn === "string",
      "Expected devDependencies.shadcn in packages/core/package.json"
    )
    assert.equal(
      upstreamJson.shadcnVersion,
      corePkgJson.devDependencies.shadcn,
      "packages/core/gen/upstream.json shadcnVersion must match packages/core/package.json devDependencies.shadcn"
    )

    // 2. Zero raw "/screens/" string/template literals outside src/lib/media.ts
    const screenViolations: string[] = []
    for (const mod of graphModules) {
      if (
        !mod.relPath.startsWith("src/") ||
        mod.relPath === "src/lib/media.ts"
      ) {
        continue
      }
      screenViolations.push(...findRawScreenLiterals(mod))
    }
    assert.deepEqual(
      screenViolations,
      [],
      `Raw "/screens/" literals must route through mediaUrl() from "@/lib/media":\n  - ${screenViolations.join("\n  - ")}`
    )

    // 3. Zero legacy "core-lab" references in src/
    const allSrcFiles = walkFiles(join(ROOT, "src"), {
      extensions: new Set([...CODE_EXTENSIONS, ".css"]),
      excludePrefixes: ["src/components/ui", "src/generated"],
    })
    const legacyHits: string[] = []
    for (const relPath of allSrcFiles) {
      const content = readFileSync(join(ROOT, relPath), "utf8")
      if (/core-lab/i.test(content)) {
        legacyHits.push(relPath)
      }
    }
    assert.deepEqual(
      legacyHits,
      [],
      `Legacy "core-lab" references found in src/: ${legacyHits.join(", ")}`
    )

    // 4. Deleted legacy/shallow ghost files stay deleted
    const deletedGhosts = [
      "src/demoRoutes.ts",
      "src/demos/index.tsx",
      "src/paintResolve.ts",
      "src/theme/clipboard.ts",
      "packages/theme/src/profiles.ts",
      "packages/core/gen/fields.mjs",
    ]
    const resurrected = deletedGhosts.filter((relPath) =>
      existsSync(join(ROOT, relPath))
    )
    assert.deepEqual(
      resurrected,
      [],
      `Deleted legacy/shallow modules were reintroduced: ${resurrected.join(", ")}`
    )

    const legacyMjsTests = readdirSync(join(ROOT, "tests/unit"))
      .filter((name) => name.endsWith("-test.mjs"))
      .map((name) => `tests/unit/${name}`)
    assert.deepEqual(
      legacyMjsTests,
      [],
      `Legacy tests/unit/*-test.mjs files must stay unified as *.test.ts: ${legacyMjsTests.join(", ")}`
    )
  })

  it("keeps runtime-error collection attached in every E2E spec", () => {
    const fixtureTestImport =
      /import\s*\{[^}]*\btest\b[^}]*\}\s*from\s*"\.\.\/helpers\/fixtures\.ts"/
    const unguarded = readdirSync(join(ROOT, "tests/e2e"))
      .filter((name) => name.endsWith(".spec.ts"))
      .filter((name) => {
        const text = readFileSync(join(ROOT, "tests/e2e", name), "utf8")
        return (
          !fixtureTestImport.test(text) &&
          !text.includes("attachErrorListeners(")
        )
      })
      .map((name) => `tests/e2e/${name}`)
    assert.deepEqual(
      unguarded,
      [],
      `E2E specs must import test from tests/helpers/fixtures.ts or call attachErrorListeners: ${unguarded.join(", ")}`
    )
  })
})
