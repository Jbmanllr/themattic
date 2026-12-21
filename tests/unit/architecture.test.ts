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
} from "../../src/routeCodec.ts"

const ROOT = resolve(import.meta.dirname, "../..")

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
  readonly isTypeOnly: boolean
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

function isTypeOnlyImport(node: ts.ImportDeclaration): boolean {
  const clause = node.importClause
  if (!clause) return false
  if (clause.isTypeOnly) return true
  if (clause.name) return false
  if (
    clause.namedBindings &&
    ts.isNamedImports(clause.namedBindings) &&
    clause.namedBindings.elements.length > 0
  ) {
    return clause.namedBindings.elements.every((el) => el.isTypeOnly)
  }
  return false
}

function isTypeOnlyExport(node: ts.ExportDeclaration): boolean {
  if (node.isTypeOnly) return true
  if (
    node.exportClause &&
    ts.isNamedExports(node.exportClause) &&
    node.exportClause.elements.length > 0
  ) {
    return node.exportClause.elements.every((el) => el.isTypeOnly)
  }
  return false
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
        isTypeOnly: isTypeOnlyImport(node),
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
        isTypeOnly: isTypeOnlyExport(node),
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
        isTypeOnly: false,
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
        isTypeOnly: true,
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
    ...walkFiles(join(ROOT, "scripts"), {
      extensions: new Set([".ts"]),
    }),
    ...walkFiles(join(ROOT, "src"), {
      extensions: new Set([".ts", ".tsx"]),
      excludePrefixes: ["src/components/ui", "src/generated"],
    }),
  ]

  const graphModules = relPaths.map(parseModule)
  const viteConfig = parseModule("vite.config.ts")
  return { graphModules, viteConfig }
}

function loadThemeExports(): ReadonlyMap<string, string> {
  const pkg = JSON.parse(
    readFileSync(join(ROOT, "packages/theme/package.json"), "utf8")
  ) as { exports?: Record<string, unknown> }
  const targets = new Map<string, string>()
  for (const [subpath, rawTarget] of Object.entries(pkg.exports ?? {})) {
    const target =
      typeof rawTarget === "string"
        ? rawTarget
        : typeof rawTarget === "object" &&
            rawTarget !== null &&
            "default" in rawTarget &&
            typeof rawTarget.default === "string"
          ? rawTarget.default
          : null
    if (!target) continue
    const specifier =
      subpath === "."
        ? "@themattic/theme"
        : `@themattic/theme/${subpath.replace(/^\.\//, "")}`
    targets.set(
      specifier,
      posix.normalize(posix.join("packages/theme", target))
    )
  }
  return targets
}

const themeExportTargets = loadThemeExports()

function resolveWorkspaceTarget(
  fromRelPath: string,
  specifier: string,
  knownFiles: ReadonlySet<string>
): string | null {
  if (specifier.startsWith("virtual:") || ASSET_EXTENSION_RE.test(specifier)) {
    return null
  }
  const themeTarget = themeExportTargets.get(specifier)
  if (themeTarget) {
    return knownFiles.has(themeTarget) ? themeTarget : null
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

function resolveAnyWorkspaceTarget(
  fromRelPath: string,
  specifier: string,
  knownFiles: ReadonlySet<string>
): string | null {
  return (
    resolveWorkspaceTarget(fromRelPath, specifier, knownFiles) ??
    themeExportTargets.get(specifier) ??
    resolveRawRelativePath(fromRelPath, specifier)
  )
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

function isImportMetaExpr(node: ts.Expression): boolean {
  return (
    ts.isMetaProperty(node) && node.keywordToken === ts.SyntaxKind.ImportKeyword
  )
}

function bindingPropertyName(node: ts.BindingElement): string | null {
  if (!node.propertyName) {
    return ts.isIdentifier(node.name) ? node.name.text : null
  }
  if (
    ts.isIdentifier(node.propertyName) ||
    ts.isStringLiteralLike(node.propertyName)
  ) {
    return node.propertyName.text
  }
  if (
    ts.isComputedPropertyName(node.propertyName) &&
    ts.isStringLiteralLike(node.propertyName.expression)
  ) {
    return node.propertyName.expression.text
  }
  return null
}

function objectPatternHasProp(
  pattern: ts.ObjectBindingPattern,
  name: string
): boolean {
  return pattern.elements.some((el) => bindingPropertyName(el) === name)
}

function objectAssignmentHasProp(
  obj: ts.ObjectLiteralExpression,
  name: string
): boolean {
  for (const prop of obj.properties) {
    if (ts.isShorthandPropertyAssignment(prop) && prop.name.text === name) {
      return true
    }
    if (ts.isPropertyAssignment(prop)) {
      if (
        (ts.isIdentifier(prop.name) || ts.isStringLiteralLike(prop.name)) &&
        prop.name.text === name
      ) {
        return true
      }
      if (
        ts.isComputedPropertyName(prop.name) &&
        ts.isStringLiteralLike(prop.name.expression) &&
        prop.name.expression.text === name
      ) {
        return true
      }
    }
  }
  return false
}

function hasImportMetaDirname(sourceFile: ts.SourceFile): boolean {
  let found = false

  function visit(node: ts.Node) {
    if (found) return
    if (
      ts.isPropertyAccessExpression(node) &&
      isImportMetaExpr(node.expression) &&
      node.name.text === "dirname"
    ) {
      found = true
      return
    }
    if (
      ts.isElementAccessExpression(node) &&
      isImportMetaExpr(node.expression) &&
      ts.isStringLiteralLike(node.argumentExpression) &&
      node.argumentExpression.text === "dirname"
    ) {
      found = true
      return
    }
    if (
      (ts.isVariableDeclaration(node) || ts.isParameter(node)) &&
      ts.isObjectBindingPattern(node.name) &&
      node.initializer &&
      isImportMetaExpr(node.initializer) &&
      objectPatternHasProp(node.name, "dirname")
    ) {
      found = true
      return
    }
    if (
      ts.isBinaryExpression(node) &&
      node.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
      ts.isObjectLiteralExpression(node.left) &&
      isImportMetaExpr(node.right) &&
      objectAssignmentHasProp(node.left, "dirname")
    ) {
      found = true
      return
    }
    if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      ts.isIdentifier(node.expression.expression) &&
      node.expression.expression.text === "Reflect" &&
      node.expression.name.text === "get" &&
      node.arguments.length >= 2 &&
      isImportMetaExpr(node.arguments[0]) &&
      ts.isStringLiteralLike(node.arguments[1]) &&
      node.arguments[1].text === "dirname"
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
  const mediaUrlLocals = new Set<string>()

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
      if (target === "src/lib/media" || target === "src/lib/media.ts") {
        for (const el of stmt.importClause.namedBindings.elements) {
          if ((el.propertyName?.text ?? el.name.text) === "mediaUrl") {
            mediaUrlLocals.add(el.name.text)
          }
        }
      }
    }
  }

  function isMediaUrlArgument(node: ts.Node): boolean {
    const parent = node.parent
    return (
      Boolean(parent) &&
      ts.isCallExpression(parent) &&
      ts.isIdentifier(parent.expression) &&
      mediaUrlLocals.has(parent.expression.text) &&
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
      if (!isMediaUrlArgument(node)) {
        report(node, JSON.stringify(node.text))
      }
    } else if (
      ts.isTemplateExpression(node) &&
      node.head.text.startsWith("/screens/")
    ) {
      if (!isMediaUrlArgument(node)) {
        report(node, `\`${node.head.text}...\``)
      }
    }
    ts.forEachChild(node, visit)
  }

  visit(mod.sourceFile)
  return violations
}

const IFRAME_DOM_PROPERTIES = new Set(["contentDocument", "contentWindow"])

const IFRAME_DOM_ALLOWED_MODULES = new Set([
  "src/shell/previewSession.ts",
  "src/previewProtocol.ts",
])

function findIframeDomAccesses(mod: ParsedModule): string[] {
  const violations: string[] = []

  function report(node: ts.Node, description: string) {
    const { line } = mod.sourceFile.getLineAndCharacterOfPosition(
      node.getStart(mod.sourceFile)
    )
    violations.push(`${mod.relPath}:${line + 1}: ${description}`)
  }

  function visit(node: ts.Node) {
    if (
      ts.isPropertyAccessExpression(node) &&
      IFRAME_DOM_PROPERTIES.has(node.name.text)
    ) {
      report(node, `.${node.name.text}`)
    } else if (
      ts.isElementAccessExpression(node) &&
      ts.isStringLiteralLike(node.argumentExpression) &&
      IFRAME_DOM_PROPERTIES.has(node.argumentExpression.text)
    ) {
      report(node, `[${JSON.stringify(node.argumentExpression.text)}]`)
    } else if (
      ts.isBindingElement(node) &&
      ts.isObjectBindingPattern(node.parent)
    ) {
      const propName = bindingPropertyName(node)
      if (propName && IFRAME_DOM_PROPERTIES.has(propName)) {
        report(node, `{ ${propName} } destructuring`)
      }
    } else if (
      ts.isBinaryExpression(node) &&
      node.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
      ts.isObjectLiteralExpression(node.left)
    ) {
      for (const propName of IFRAME_DOM_PROPERTIES) {
        if (objectAssignmentHasProp(node.left, propName)) {
          report(node, `{ ${propName} } destructuring assignment`)
        }
      }
    } else if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      ts.isIdentifier(node.expression.expression) &&
      node.expression.expression.text === "Reflect" &&
      node.expression.name.text === "get" &&
      node.arguments.length >= 2 &&
      ts.isStringLiteralLike(node.arguments[1]) &&
      IFRAME_DOM_PROPERTIES.has(node.arguments[1].text)
    ) {
      report(
        node,
        `Reflect.get(..., ${JSON.stringify(node.arguments[1].text)})`
      )
    }
    ts.forEachChild(node, visit)
  }

  visit(mod.sourceFile)
  return violations
}

function isAllowedDemoOrPrimitiveTarget(resolvedTarget: string): boolean {
  return (
    resolvedTarget === "src/routeCodec.ts" ||
    resolvedTarget === "packages/theme/src/index.ts" ||
    resolvedTarget.startsWith("src/components/") ||
    resolvedTarget.startsWith("src/lib/") ||
    resolvedTarget.startsWith("src/hooks/") ||
    resolvedTarget.startsWith("src/demos/") ||
    resolvedTarget.startsWith("src/primitives/")
  )
}

function isDirCoveredBySources(
  dirRel: string,
  sources: { readonly resolvedDirs: readonly string[] }
): boolean {
  return sources.resolvedDirs.some(
    (dir) => dir === dirRel || dirRel.startsWith(`${dir}/`)
  )
}

function readNumericConst(mod: ParsedModule, name: string): number {
  for (const stmt of mod.sourceFile.statements) {
    if (!ts.isVariableStatement(stmt)) continue
    for (const decl of stmt.declarationList.declarations) {
      if (
        ts.isIdentifier(decl.name) &&
        decl.name.text === name &&
        decl.initializer &&
        ts.isNumericLiteral(decl.initializer)
      ) {
        return Number(decl.initializer.text)
      }
    }
  }
  throw new Error(`Expected numeric const ${name} in ${mod.relPath}`)
}

function readStringConst(mod: ParsedModule, name: string): string {
  for (const stmt of mod.sourceFile.statements) {
    if (!ts.isVariableStatement(stmt)) continue
    for (const decl of stmt.declarationList.declarations) {
      if (
        ts.isIdentifier(decl.name) &&
        decl.name.text === name &&
        decl.initializer &&
        ts.isStringLiteralLike(decl.initializer)
      ) {
        return decl.initializer.text
      }
    }
  }
  throw new Error(`Expected string const ${name} in ${mod.relPath}`)
}

function extractHeadersRuleDirective(
  headersText: string,
  route: string,
  headerName: string
): string | null {
  let currentRoute: string | null = null
  const prefix = `${headerName.toLowerCase()}:`
  for (const rawLine of headersText.split(/\r?\n/)) {
    const trimmed = rawLine.trim()
    if (!trimmed || trimmed.startsWith("#")) continue
    if (!/^\s/.test(rawLine)) {
      currentRoute = trimmed
      continue
    }
    if (currentRoute !== route || trimmed.startsWith("!")) continue
    if (trimmed.toLowerCase().startsWith(prefix)) {
      return trimmed.slice(prefix.length).trim()
    }
  }
  return null
}

function extractTmClassChecks(mod: ParsedModule): string[] {
  const tokens = new Set<string>()

  function visit(node: ts.Node) {
    if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      node.expression.name.text === "includes" &&
      node.arguments.length === 1 &&
      ts.isStringLiteralLike(node.arguments[0]) &&
      node.arguments[0].text.startsWith("tm-")
    ) {
      tokens.add(node.arguments[0].text)
    }
    ts.forEachChild(node, visit)
  }

  visit(mod.sourceFile)
  return [...tokens].sort()
}

const { graphModules, viteConfig } = loadWorkspaceModules()
const knownGraphFiles = new Set(graphModules.map((m) => m.relPath))
const graphModulesByPath = new Map(graphModules.map((m) => [m.relPath, m]))

const EAGER_BOOT_FORBIDDEN_SPECIFIERS = new Set([
  "@themattic/theme/contrast",
  "@themattic/theme/export",
  "@themattic/theme/palettes",
  "@themattic/theme/palettes.json",
  "virtual:themattic-palettes",
  "postcss",
])
const EAGER_BOOT_FORBIDDEN_SPECIFIER_PREFIXES = ["postcss/"] as const
const EAGER_BOOT_FORBIDDEN_RAW_TARGETS = new Set([
  "src/generated/themes.json",
  "src/generated/collection.json",
  "packages/theme/src/palettes.json",
])
const LAZY_SUBPATH_TARGETS = new Set([
  "src/workbench/colorWorkbench.ts",
  "src/inspector/importCss.ts",
  "packages/theme/src/export.ts",
  "packages/theme/src/palettes.ts",
])

interface EagerBootPolicy {
  readonly forbiddenSpecifiers?: ReadonlySet<string>
  readonly forbiddenSpecifierPrefixes?: readonly string[]
  readonly forbiddenRawTargets?: ReadonlySet<string>
  readonly forbiddenTargets?: ReadonlySet<string>
  readonly forbiddenTargetPrefixes?: readonly string[]
}

function findEagerBootViolations(
  entryRelPath: string,
  policy: EagerBootPolicy
): string[] {
  assert.ok(
    graphModulesByPath.has(entryRelPath),
    `Expected eager boot entry module ${entryRelPath}`
  )
  const visited = new Set<string>()
  const queue = [entryRelPath]
  const violations: string[] = []
  while (queue.length > 0) {
    const current = queue.shift()!
    if (visited.has(current)) continue
    visited.add(current)
    const mod = graphModulesByPath.get(current)
    if (!mod) continue
    for (const ref of mod.references) {
      if (ref.isTypeOnly || ref.kind === "dynamic-import") continue
      if (
        policy.forbiddenSpecifiers?.has(ref.specifier) ||
        policy.forbiddenSpecifierPrefixes?.some((prefix) =>
          ref.specifier.startsWith(prefix)
        )
      ) {
        violations.push(
          `${current}: eager Studio boot path imports forbidden specifier "${ref.specifier}"`
        )
        continue
      }
      const rawTarget = resolveRawRelativePath(current, ref.specifier)
      if (rawTarget && policy.forbiddenRawTargets?.has(rawTarget)) {
        violations.push(
          `${current}: eager Studio boot path statically imports lazy catalog "${rawTarget}"`
        )
        continue
      }
      const target = resolveWorkspaceTarget(
        current,
        ref.specifier,
        knownGraphFiles
      )
      if (!target) continue
      if (
        policy.forbiddenTargets?.has(target) ||
        policy.forbiddenTargetPrefixes?.some((prefix) =>
          target.startsWith(prefix)
        )
      ) {
        violations.push(
          `${current}: eager Studio boot path statically reaches lazy module "${target}"`
        )
        continue
      }
      if (
        target.startsWith("src/") ||
        target.startsWith("packages/theme/src/")
      ) {
        queue.push(target)
      }
    }
  }
  return violations
}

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

    // 5. Demo screens (src/demos/) and primitives (src/primitives/): strict allowlist seam
    for (const mod of graphModules.filter(
      (m) =>
        m.relPath.startsWith("src/demos/") ||
        m.relPath.startsWith("src/primitives/")
    )) {
      for (const ref of mod.references) {
        if (
          ref.specifier.startsWith("@themattic/") &&
          ref.specifier !== "@themattic/theme"
        ) {
          violations.push(
            `${mod.relPath}: demo/primitive must not import workspace subpath "${ref.specifier}"`
          )
          continue
        }
        if (ref.specifier.startsWith("virtual:")) {
          violations.push(
            `${mod.relPath}: demo/primitive must not import virtual module "${ref.specifier}"`
          )
          continue
        }
        const resolvedTarget =
          resolveWorkspaceTarget(mod.relPath, ref.specifier, knownGraphFiles) ??
          resolveRawRelativePath(mod.relPath, ref.specifier)
        if (!resolvedTarget) continue
        if (!isAllowedDemoOrPrimitiveTarget(resolvedTarget)) {
          violations.push(
            `${mod.relPath}: demo/primitive target "${ref.specifier}" (${resolvedTarget}) is outside the allowlist`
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

  it("isolates @themattic/theme/contrast one-way and keeps contrast runtime code off Studio initial boot", () => {
    const violations: string[] = []

    // 1. Inside @themattic/theme, core modules (surfaceSpec, surfacePlan,
    //    surfacePlanEdit, color, colorTheme, project, draft, tokenRules, etc.)
    //    must never import packages/theme/src/contrast/*,
    //    packages/theme/src/export.ts, or packages/theme/src/palettes*; lazy
    //    export.ts may only read pure quantized surface pair evaluation from
    //    contrast/evaluate.ts (never contrast/audit.ts or contrast solvers).
    for (const mod of graphModules) {
      if (
        !mod.relPath.startsWith("packages/theme/src/") ||
        mod.relPath.startsWith("packages/theme/src/contrast/") ||
        mod.relPath === "packages/theme/src/index.ts"
      ) {
        continue
      }
      for (const ref of mod.references) {
        const target = resolveAnyWorkspaceTarget(
          mod.relPath,
          ref.specifier,
          knownGraphFiles
        )
        if (target === "packages/theme/src/export.ts") {
          violations.push(
            `${mod.relPath}: must not import lazy export subpath ${target}`
          )
        }
        if (
          mod.relPath !== "packages/theme/src/palettes.ts" &&
          target?.startsWith("packages/theme/src/palettes")
        ) {
          violations.push(
            `${mod.relPath}: must not import lazy palettes module ${target}`
          )
        }
        if (target?.startsWith("packages/theme/src/contrast/")) {
          if (
            mod.relPath === "packages/theme/src/export.ts" &&
            target === "packages/theme/src/contrast/evaluate.ts"
          ) {
            continue
          }
          violations.push(
            `${mod.relPath}: non-contrast module must not import ${target} (strict one-way contrast -> surfacePlan)`
          )
        }
      }
    }

    // 2. @themattic/theme root barrel must export zero contrast, export, or palettes values/types.
    const themeRoot = graphModulesByPath.get("packages/theme/src/index.ts")
    assert.ok(themeRoot, "Expected packages/theme/src/index.ts")
    for (const stmt of themeRoot.sourceFile.statements) {
      if (
        (ts.isExportDeclaration(stmt) || ts.isImportDeclaration(stmt)) &&
        stmt.moduleSpecifier &&
        ts.isStringLiteral(stmt.moduleSpecifier)
      ) {
        const target = resolveAnyWorkspaceTarget(
          themeRoot.relPath,
          stmt.moduleSpecifier.text,
          knownGraphFiles
        )
        const isForbiddenSubpath =
          Boolean(target?.startsWith("packages/theme/src/contrast/")) ||
          target === "packages/theme/src/export.ts" ||
          Boolean(target?.startsWith("packages/theme/src/palettes"))
        if (isForbiddenSubpath) {
          const names: string[] = []
          if (
            ts.isExportDeclaration(stmt) &&
            stmt.exportClause &&
            ts.isNamedExports(stmt.exportClause)
          ) {
            for (const el of stmt.exportClause.elements) {
              names.push(el.name.text)
            }
          }
          violations.push(
            `packages/theme/src/index.ts: forbidden lazy-subpath re-export/import from ${stmt.moduleSpecifier.text}: ${names.join(", ") || "*"}`
          )
        }
      }
    }

    // 3. ContrastPreviewProvider and contrastPreview must exist and import zero runtime values from @themattic/theme/contrast.
    for (const rel of [
      "src/shell/ContrastPreviewProvider.tsx",
      "src/shell/contrastPreview.ts",
    ]) {
      const mod = graphModulesByPath.get(rel)
      if (!mod) {
        violations.push(`Missing expected contrast-free module ${rel}`)
        continue
      }
      for (const ref of mod.references) {
        if (
          !ref.isTypeOnly &&
          (ref.specifier === "@themattic/theme/contrast" ||
            resolveWorkspaceTarget(
              mod.relPath,
              ref.specifier,
              knownGraphFiles
            ) === "src/workbench/colorWorkbench.ts")
        ) {
          violations.push(
            `${rel}: must not hold runtime value import "${ref.specifier}"`
          )
        }
      }
    }

    // 4. Static runtime reachability from src/index.tsx (excluding dynamic import())
    //    must never reach lazy subpaths, palettes, postcss, importCss, or themes.json.
    violations.push(
      ...findEagerBootViolations("src/index.tsx", {
        forbiddenSpecifiers: EAGER_BOOT_FORBIDDEN_SPECIFIERS,
        forbiddenSpecifierPrefixes: EAGER_BOOT_FORBIDDEN_SPECIFIER_PREFIXES,
        forbiddenRawTargets: EAGER_BOOT_FORBIDDEN_RAW_TARGETS,
        forbiddenTargets: LAZY_SUBPATH_TARGETS,
        forbiddenTargetPrefixes: ["packages/theme/src/contrast/"],
      })
    )

    assert.deepEqual(
      violations,
      [],
      `Contrast seam / lazy-boot violations:\n  - ${violations.join("\n  - ")}`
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

    for (const requiredStudioDir of [
      "src/components/ui",
      "src/components",
      "src/inspector",
      "src/shell",
      "src/collection",
      "src/workbench",
    ]) {
      assert.ok(
        isDirCoveredBySources(requiredStudioDir, studioSources),
        `Expected directory @source covering ${requiredStudioDir} in src/studio.css`
      )
    }
    for (const requiredBaseDir of [
      "src/components/ui",
      "src/components",
      "src/workbench",
      "src/demos",
      "src/primitives",
    ]) {
      assert.ok(
        isDirCoveredBySources(requiredBaseDir, baseSources),
        `Expected directory @source covering ${requiredBaseDir} in src/base.css`
      )
    }

    // Preview/consumer-only .tsx files rendered outside studio.css (ColorDemo portals into preview.html/base.css).
    const previewOnlyFiles = new Set([
      "src/preview.tsx",
      "src/workbench/ColorDemo.tsx",
    ])
    const sharedPreviewFiles = [
      "src/workbench/ContrastChecks.tsx",
      "src/components/Picker.tsx",
      "src/components/DemoLink.tsx",
    ]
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

  it("keeps screen registry and navigation groups complete", () => {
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
  })

  it("enforces mediaUrl() routing for /screens/ and unified *.test.ts unit test naming", () => {
    // 1. Zero raw "/screens/" string/template literals outside src/lib/media.ts (ADR 0002)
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

    // 2. Every file in tests/unit/ and packages/theme/tests/ must match their `*.test.ts` runner globs
    const unmatchedUnitTests: string[] = []
    for (const unitDir of ["tests/unit", "packages/theme/tests"]) {
      for (const name of readdirSync(join(ROOT, unitDir))) {
        if (!name.endsWith(".test.ts")) {
          unmatchedUnitTests.push(`${unitDir}/${name}`)
        }
      }
    }
    assert.deepEqual(
      unmatchedUnitTests,
      [],
      `All unit test files in tests/unit/ and packages/theme/tests/ must end with .test.ts so test:unit runs them: ${unmatchedUnitTests.join(", ")}`
    )
  })

  it("keeps runtime-error collection attached in every Playwright spec", () => {
    const unguarded: string[] = []
    for (const dir of ["tests/e2e", "tests/audit", "packages/core/tests"]) {
      const specFiles = walkFiles(join(ROOT, dir)).filter((rel) =>
        /\.spec\.(?:ts|mjs)$/.test(rel)
      )
      for (const relPath of specFiles) {
        const mod = parseModule(relPath)
        let usesFixturesTest = false
        let callsAttachErrorListeners = false
        const attachListenerBindings = new Set<string>()

        function collectImports(node: ts.Node) {
          if (
            ts.isImportDeclaration(node) &&
            ts.isStringLiteral(node.moduleSpecifier) &&
            node.importClause?.namedBindings &&
            ts.isNamedImports(node.importClause.namedBindings)
          ) {
            const specText = node.moduleSpecifier.text
            for (const spec of node.importClause.namedBindings.elements) {
              const imported = (spec.propertyName ?? spec.name).text
              if (
                /(?:^|\/)helpers\/fixtures\.ts$/.test(specText) &&
                imported === "test"
              ) {
                usesFixturesTest = true
              }
              if (imported === "attachErrorListeners") {
                attachListenerBindings.add(spec.name.text)
              }
            }
          }
          ts.forEachChild(node, collectImports)
        }
        collectImports(mod.sourceFile)

        function visitCalls(node: ts.Node) {
          if (
            ts.isCallExpression(node) &&
            ts.isIdentifier(node.expression) &&
            attachListenerBindings.has(node.expression.text)
          ) {
            callsAttachErrorListeners = true
          }
          ts.forEachChild(node, visitCalls)
        }
        visitCalls(mod.sourceFile)

        if (!usesFixturesTest && !callsAttachErrorListeners) {
          unguarded.push(relPath)
        }
      }
    }
    assert.deepEqual(
      unguarded,
      [],
      `Playwright specs must import test from tests/helpers/fixtures.ts or call attachErrorListeners: ${unguarded.join(", ")}`
    )
  })

  it("restricts .contentDocument and .contentWindow accesses in Studio source modules strictly to PreviewSession and previewProtocol", () => {
    for (const allowed of IFRAME_DOM_ALLOWED_MODULES) {
      assert.ok(
        knownGraphFiles.has(allowed),
        `Expected iframe seam module ${allowed} to exist`
      )
    }

    const violations: string[] = []
    for (const mod of graphModules) {
      if (!mod.relPath.startsWith("src/")) continue
      if (IFRAME_DOM_ALLOWED_MODULES.has(mod.relPath)) continue
      violations.push(...findIframeDomAccesses(mod))
    }

    assert.deepEqual(
      violations,
      [],
      `Direct .contentDocument / .contentWindow access is restricted to PreviewSession and previewProtocol (ADR 0004):\n  - ${violations.join("\n  - ")}`
    )
  })

  it("keeps lazy-feature CSS class prefixes out of eager src/studio.css and keeps lazy Studio features off initial boot", () => {
    const studioCss = readFileSync(
      join(ROOT, "src/studio.css"),
      "utf8"
    ).replace(/\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, " ")
    const forbiddenPrefixes = [
      ".cp-",
      ".grad-",
      ".tw-",
      ".cc-",
      ".shadow-",
      ".paint-",
      ".export-",
      ".import-",
      ".inks",
      ".studio-section",
      ".color-pill",
      ".component-pill",
      ".raw-css-",
      ".axis-pair",
      ".cd-",
      ".contrast-checks",
    ] as const
    const cssViolations: string[] = []
    for (const prefix of forbiddenPrefixes) {
      const escaped = prefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
      const pattern = prefix.endsWith("-")
        ? new RegExp(`${escaped}[\\w-]+`, "g")
        : new RegExp(`${escaped}(?![\\w-])`, "g")
      for (const match of studioCss.matchAll(pattern)) {
        cssViolations.push(
          `src/studio.css: forbidden lazy selector "${match[0].trim()}"`
        )
      }
    }
    assert.deepEqual(
      cssViolations,
      [],
      `Lazy-feature CSS selectors must live in owning lazy stylesheets, not src/studio.css:\n  - ${cssViolations.join("\n  - ")}`
    )

    const lazyOnlyTargets = new Set([
      ...LAZY_SUBPATH_TARGETS,
      "src/collection/Collection.tsx",
      "src/shell/StudioAppearanceDropdown.tsx",
      "src/shell/ScreenSettingsPopover.tsx",
      "src/inspector/FoundationsTab.tsx",
      "src/inspector/ComponentsTab.tsx",
      "src/inspector/SearchPanel.tsx",
      "src/inspector/StudioField.tsx",
      "src/inspector/ColorPanel.tsx",
      "src/workbench/ColorDemo.tsx",
      "src/workbench/ContrastChecks.tsx",
      "src/inspector/ExportDialog.tsx",
      "src/inspector/ImportDialog.tsx",
      "src/inspector/TailwindColorPickerPopover.tsx",
      "src/inspector/StockClassesTab.tsx",
      "packages/theme/src/contrast/index.ts",
    ])
    const bootViolations = findEagerBootViolations("src/index.tsx", {
      forbiddenSpecifiers: EAGER_BOOT_FORBIDDEN_SPECIFIERS,
      forbiddenSpecifierPrefixes: EAGER_BOOT_FORBIDDEN_SPECIFIER_PREFIXES,
      forbiddenRawTargets: EAGER_BOOT_FORBIDDEN_RAW_TARGETS,
      forbiddenTargets: lazyOnlyTargets,
      forbiddenTargetPrefixes: ["packages/theme/src/contrast/"],
    })
    assert.deepEqual(
      bootViolations,
      [],
      `Lazy-boot isolation violations from src/index.tsx:\n  - ${bootViolations.join("\n  - ")}`
    )
  })

  it("enforces cross-layer parity for breakpoints, Range Worker Cache-Control, and button inspect classes", () => {
    // 1. Studio JS breakpoints match src/studio.css @media (max-width: ...px)
    const navMod = graphModulesByPath.get("src/shell/workspaceNavigation.ts")
    const colorDemoMod = graphModulesByPath.get("src/workbench/ColorDemo.tsx")
    assert.ok(navMod, "Expected src/shell/workspaceNavigation.ts")
    assert.ok(colorDemoMod, "Expected src/workbench/ColorDemo.tsx")

    const drawerBreakpoint = readNumericConst(navMod, "BREAKPOINT_DRAWER")
    const colorsSplitBreakpoint = readNumericConst(
      colorDemoMod,
      "BREAKPOINT_COLORS_SPLIT"
    )
    assert.equal(drawerBreakpoint, 820)
    assert.equal(colorsSplitBreakpoint, 600)

    const studioCss = readFileSync(
      join(ROOT, "src/studio.css"),
      "utf8"
    ).replace(/\/\*[\s\S]*?\*\//g, "")
    assert.match(
      studioCss,
      new RegExp(`@media\\s*\\(\\s*max-width:\\s*${drawerBreakpoint}px\\s*\\)`),
      `src/studio.css must declare @media (max-width: ${drawerBreakpoint}px) matching BREAKPOINT_DRAWER`
    )
    assert.match(
      studioCss,
      new RegExp(
        `@media\\s*\\(\\s*max-width:\\s*${colorsSplitBreakpoint}px\\s*\\)`
      ),
      `src/studio.css must declare @media (max-width: ${colorsSplitBreakpoint}px) matching BREAKPOINT_COLORS_SPLIT`
    )

    // 2. worker/index.ts MEDIA_CACHE_CONTROL matches /screens/* Cache-Control in public/_headers
    const workerMod = graphModulesByPath.get("worker/index.ts")
    assert.ok(workerMod, "Expected worker/index.ts")
    const workerCacheControl = readStringConst(workerMod, "MEDIA_CACHE_CONTROL")
    const headersText = readFileSync(join(ROOT, "public/_headers"), "utf8")
    const headersCacheControl = extractHeadersRuleDirective(
      headersText,
      "/screens/*",
      "Cache-Control"
    )
    assert.ok(
      headersCacheControl,
      "Expected Cache-Control directive under /screens/* in public/_headers"
    )
    assert.equal(
      workerCacheControl,
      headersCacheControl,
      "worker/index.ts MEDIA_CACHE_CONTROL must match public/_headers /screens/* Cache-Control"
    )

    // 3. matchElement.ts button size/action class checks exist in generated src/components/ui/button.tsx
    const matchMod = graphModulesByPath.get("src/shell/matchElement.ts")
    assert.ok(matchMod, "Expected src/shell/matchElement.ts")
    const checkedButtonTokens = extractTmClassChecks(matchMod)
    for (const required of [
      "tm-button-height-xs",
      "tm-button-height-sm",
      "tm-button-height-lg",
      "tm-action",
    ]) {
      assert.ok(
        checkedButtonTokens.includes(required),
        `Expected src/shell/matchElement.ts to check "${required}"`
      )
    }
    const buttonAdapter = readFileSync(
      join(ROOT, "src/components/ui/button.tsx"),
      "utf8"
    )
    for (const token of checkedButtonTokens) {
      const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
      const tokenRe = token.startsWith("tm-button-height-")
        ? new RegExp(`(?<![\\w-])--${escaped}(?![\\w-])`)
        : new RegExp(`(?<![\\w-])${escaped}(?![\\w-])`)
      assert.match(
        buttonAdapter,
        tokenRe,
        `Generated src/components/ui/button.tsx is missing "${token}" expected by src/shell/matchElement.ts`
      )
    }
  })

  it("bans internal --_tm-* Core CSS custom properties across non-generated Studio source files", () => {
    const internalTmVarRe = /(?<![\w-])--_tm-[\w-]*/g

    const blankPreservingNewlines = (slice: string): string =>
      slice.replace(/[^\r\n]/g, " ")

    const stripCommentsKeepingStrings = (
      relPath: string,
      text: string
    ): string => {
      if (relPath.endsWith(".css")) {
        let out = ""
        let quote = ""
        for (let i = 0; i < text.length; i += 1) {
          const ch = text[i]
          const next = text[i + 1]
          if (quote) {
            out += ch
            if (ch === "\\" && next !== undefined) {
              out += next
              i += 1
            } else if (ch === quote) {
              quote = ""
            }
            continue
          }
          if (ch === '"' || ch === "'") {
            quote = ch
            out += ch
            continue
          }
          if (ch === "/" && next === "*") {
            const end = text.indexOf("*/", i + 2)
            if (end === -1) {
              out += blankPreservingNewlines(text.slice(i))
              break
            }
            out += blankPreservingNewlines(text.slice(i, end + 2))
            i = end + 1
            continue
          }
          out += ch
        }
        return out
      }

      const scanner = ts.createScanner(
        ts.ScriptTarget.Latest,
        false,
        relPath.endsWith(".tsx")
          ? ts.LanguageVariant.JSX
          : ts.LanguageVariant.Standard,
        text
      )
      let out = ""
      let cursor = 0
      while (true) {
        const token = scanner.scan()
        if (token === ts.SyntaxKind.EndOfFileToken) break
        if (
          token === ts.SyntaxKind.SingleLineCommentTrivia ||
          token === ts.SyntaxKind.MultiLineCommentTrivia
        ) {
          const start = scanner.getTokenPos()
          const end = scanner.getTextPos()
          out += text.slice(cursor, start)
          out += blankPreservingNewlines(text.slice(start, end))
          cursor = end
        }
      }
      out += text.slice(cursor)
      return out
    }

    const findInternalTmVars = (relPath: string, text: string): string[] => {
      const stripped = stripCommentsKeepingStrings(relPath, text)
      const hits: string[] = []
      for (const [index, line] of stripped.split(/\r?\n/).entries()) {
        for (const match of line.matchAll(internalTmVarRe)) {
          hits.push(`${relPath}:${index + 1}: ${match[0]}`)
        }
      }
      return hits
    }

    assert.deepEqual(
      findInternalTmVars(
        "sample.tsx",
        [
          "// Never use --_tm-zone-primary here",
          "/* Also avoid --_tm-glass in comments */",
          'const ok = "public --tm-primary"',
          'const bad = <div className="[--_tm-zone-primary:initial]" />',
        ].join("\n")
      ),
      ["sample.tsx:4: --_tm-zone-primary"]
    )
    assert.deepEqual(
      findInternalTmVars(
        "sample.css",
        [
          "/* --_tm-zone-primary is private */",
          ".a { color: var(--_tm-zone-primary); }",
        ].join("\n")
      ),
      ["sample.css:2: --_tm-zone-primary"]
    )

    const studioSourceFiles = walkFiles(join(ROOT, "src"), {
      extensions: new Set([".ts", ".tsx", ".css"]),
      excludePrefixes: ["src/components/ui", "src/generated"],
    })
    assert.ok(
      studioSourceFiles.length > 0,
      "Expected non-generated Studio source files under src/"
    )

    const violations: string[] = []
    for (const relPath of studioSourceFiles) {
      violations.push(
        ...findInternalTmVars(
          relPath,
          readFileSync(join(ROOT, relPath), "utf8")
        )
      )
    }

    assert.deepEqual(
      violations,
      [],
      `Internal Core --_tm-* custom properties must not appear in Studio, demos, or primitives (use public Core tokens or data-tm-surface="custom"):\n  - ${violations.join("\n  - ")}`
    )
  })

  it("bans bare React.lazy outside src/lib/lazy.ts so every lazy chunk uses createRetryableLazy", () => {
    const violations: string[] = []

    for (const mod of graphModules) {
      if (
        !mod.relPath.startsWith("src/") ||
        mod.relPath === "src/lib/lazy.ts"
      ) {
        continue
      }
      const reactLazyLocals = new Set<string>()
      const reactNamespaces = new Set<string>()

      for (const stmt of mod.sourceFile.statements) {
        if (
          !ts.isImportDeclaration(stmt) ||
          !ts.isStringLiteral(stmt.moduleSpecifier) ||
          stmt.moduleSpecifier.text !== "react" ||
          !stmt.importClause
        ) {
          continue
        }
        if (stmt.importClause.name) {
          reactNamespaces.add(stmt.importClause.name.text)
        }
        const bindings = stmt.importClause.namedBindings
        if (bindings && ts.isNamespaceImport(bindings)) {
          reactNamespaces.add(bindings.name.text)
        } else if (bindings && ts.isNamedImports(bindings)) {
          for (const el of bindings.elements) {
            if ((el.propertyName?.text ?? el.name.text) === "lazy") {
              reactLazyLocals.add(el.name.text)
            }
          }
        }
      }

      const report = (node: ts.Node, desc: string) => {
        const { line } = mod.sourceFile.getLineAndCharacterOfPosition(
          node.getStart(mod.sourceFile)
        )
        violations.push(`${mod.relPath}:${line + 1}: ${desc}`)
      }

      const visit = (node: ts.Node) => {
        if (ts.isCallExpression(node)) {
          if (
            ts.isIdentifier(node.expression) &&
            reactLazyLocals.has(node.expression.text)
          ) {
            report(node, `${node.expression.text}()`)
          } else if (
            ts.isPropertyAccessExpression(node.expression) &&
            ts.isIdentifier(node.expression.expression) &&
            reactNamespaces.has(node.expression.expression.text) &&
            node.expression.name.text === "lazy"
          ) {
            report(node, `${node.expression.expression.text}.lazy()`)
          }
        }
        ts.forEachChild(node, visit)
      }
      visit(mod.sourceFile)
    }

    assert.deepEqual(
      violations,
      [],
      `Bare React.lazy() is banned outside src/lib/lazy.ts (use createRetryableLazy + LazyErrorBoundary):\n  - ${violations.join("\n  - ")}`
    )
  })

  it("keeps shadcn CLI version aligned across root package.json, packages/core/package.json, and upstream.json", () => {
    const rootPkg = JSON.parse(
      readFileSync(join(ROOT, "package.json"), "utf8")
    ) as { dependencies?: Record<string, string> }
    const corePkg = JSON.parse(
      readFileSync(join(ROOT, "packages/core/package.json"), "utf8")
    ) as { devDependencies?: Record<string, string> }
    const upstream = JSON.parse(
      readFileSync(join(ROOT, "packages/core/gen/upstream.json"), "utf8")
    ) as { shadcnVersion?: string }

    assert.ok(rootPkg.dependencies?.shadcn, "Expected root dependencies.shadcn")
    assert.equal(
      rootPkg.dependencies?.shadcn,
      corePkg.devDependencies?.shadcn,
      "Root package.json dependencies.shadcn must match packages/core/package.json devDependencies.shadcn"
    )
    assert.equal(
      corePkg.devDependencies?.shadcn,
      upstream.shadcnVersion,
      "packages/core/package.json devDependencies.shadcn must match packages/core/gen/upstream.json shadcnVersion"
    )
  })
})
