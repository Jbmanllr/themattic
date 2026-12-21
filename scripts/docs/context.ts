import { STANDARD_NON_TM_KEYS, zoneRoleNames, zones } from "@themattic/theme"
import { existsSync, readdirSync, readFileSync } from "node:fs"
import { join, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import ts from "typescript"
import { fontCatalog } from "../../src/fontCatalog.ts"
import { escapesDir, relPosix, walkFiles } from "../lib.ts"
import {
  listAllLinkCheckedMarkdownFiles,
  listPublishedDocFiles,
  parseMarkdownDocument,
} from "./markdown.ts"
import {
  corePackageJsonSchema,
  DECLARATION_RE,
  type CliOptionSpec,
  type CliSpec,
  type CoreExportsInfo,
  type CorePackageJson,
  type CoreTokenCatalog,
  type DocsContext,
  type MarkdownDocument,
  type UrlInventory,
} from "./types.ts"

let cachedTailwindNamespaces: ReadonlySet<string> | null = null
let cachedFontCatalogSpecifiers: ReadonlySet<string> | null = null

export function extractCssImportSpecifier(params: string): string | null {
  const trimmed = params.trim()
  if (!trimmed) return null
  const strMatch = /^(?:"([^"]+)"|'([^']+)')(?:\s|$)/.exec(trimmed)
  if (strMatch) return strMatch[1] ?? strMatch[2] ?? null
  const urlMatch =
    /^url\(\s*(?:"([^"]+)"|'([^']+)'|([^"'\s)]+))\s*\)(?:\s|$)/i.exec(trimmed)
  if (urlMatch) return urlMatch[1] ?? urlMatch[2] ?? urlMatch[3] ?? null
  return null
}

export function extractImportStatementSpecifier(
  statement: string
): string | null {
  const trimmed = statement.trim()
  const match = /^@import\s+(.+?);?\s*$/i.exec(trimmed)
  return extractCssImportSpecifier(match ? match[1] : trimmed)
}

function getTailwindNamespaces(): ReadonlySet<string> {
  if (cachedTailwindNamespaces) return cachedTailwindNamespaces
  const themeCssPath = fileURLToPath(
    import.meta.resolve("tailwindcss/theme.css")
  )
  const text = readFileSync(themeCssPath, "utf8")
  const namespaces = new Set<string>()
  for (const match of text.matchAll(DECLARATION_RE)) {
    const name = match[1]
    if (name) {
      namespaces.add(name.slice(2).split("-")[0])
    }
  }
  cachedTailwindNamespaces = namespaces
  return namespaces
}

function readCorePackageJson(rootDir: string): CorePackageJson {
  const pkgPath = join(rootDir, "packages/core/package.json")
  return corePackageJsonSchema.parse(JSON.parse(readFileSync(pkgPath, "utf8")))
}

function getObjectPropName(prop: ts.PropertyAssignment): string | null {
  if (ts.isIdentifier(prop.name) || ts.isStringLiteral(prop.name)) {
    return prop.name.text
  }
  return null
}

export function extractCliSpec(
  rootDir: string,
  parsedPkg: CorePackageJson = readCorePackageJson(rootDir)
): CliSpec {
  const binNames = Object.keys(parsedPkg.bin ?? {})
  const binName = binNames[0] ?? "themattic"

  const cliPath = join(rootDir, "packages/core/src/cli.mjs")
  const cliSource = readFileSync(cliPath, "utf8")
  const sourceFile = ts.createSourceFile(
    cliPath,
    cliSource,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.JS
  )

  const options: CliOptionSpec[] = []
  const subcommands = new Set<string>()
  let foundParseArgsOptions = false

  const visit = (node: ts.Node): void => {
    if (ts.isCallExpression(node)) {
      const callee = node.expression
      const isParseArgs =
        (ts.isIdentifier(callee) && callee.text === "parseArgs") ||
        (ts.isPropertyAccessExpression(callee) &&
          callee.name.text === "parseArgs")
      const firstArg = node.arguments[0]

      if (isParseArgs && firstArg && ts.isObjectLiteralExpression(firstArg)) {
        for (const prop of firstArg.properties) {
          if (
            !ts.isPropertyAssignment(prop) ||
            getObjectPropName(prop) !== "options" ||
            !ts.isObjectLiteralExpression(prop.initializer)
          ) {
            continue
          }
          foundParseArgsOptions = true
          for (const optProp of prop.initializer.properties) {
            if (!ts.isPropertyAssignment(optProp)) continue
            const optName = getObjectPropName(optProp)
            if (!optName) continue
            let optType: "string" | "boolean" = "boolean"
            let short: string | undefined
            if (ts.isObjectLiteralExpression(optProp.initializer)) {
              for (const cfgProp of optProp.initializer.properties) {
                if (!ts.isPropertyAssignment(cfgProp)) continue
                const cfgKey = getObjectPropName(cfgProp)
                const val = ts.isStringLiteral(cfgProp.initializer)
                  ? cfgProp.initializer.text
                  : null
                if (
                  cfgKey === "type" &&
                  (val === "string" || val === "boolean")
                ) {
                  optType = val
                } else if (cfgKey === "short" && val) {
                  short = val
                }
              }
            }
            options.push({
              name: optName,
              flag: `--${optName}`,
              type: optType,
              ...(short ? { short } : {}),
            })
          }
        }
      }
    }

    if (
      ts.isBinaryExpression(node) &&
      (node.operatorToken.kind === ts.SyntaxKind.ExclamationEqualsEqualsToken ||
        node.operatorToken.kind === ts.SyntaxKind.EqualsEqualsEqualsToken)
    ) {
      const checkPair = (
        member: ts.Expression,
        literal: ts.Expression
      ): void => {
        if (
          ts.isElementAccessExpression(member) &&
          ts.isIdentifier(member.expression) &&
          member.expression.text === "positionals" &&
          ts.isNumericLiteral(member.argumentExpression) &&
          Number(member.argumentExpression.text) === 0 &&
          ts.isStringLiteral(literal) &&
          literal.text.length > 0
        ) {
          subcommands.add(literal.text)
        }
      }
      checkPair(node.left, node.right)
      checkPair(node.right, node.left)
    }

    ts.forEachChild(node, visit)
  }

  visit(sourceFile)

  if (!foundParseArgsOptions) {
    throw new Error(
      `Could not extract parseArgs({ options }) from ${relPosix(rootDir, cliPath)}`
    )
  }
  if (subcommands.size === 0) {
    throw new Error(
      `Could not extract CLI subcommands from ${relPosix(rootDir, cliPath)}`
    )
  }

  const longFlags = new Set(options.map((o) => o.flag))
  const shortFlags = new Set(
    options.flatMap((o) => (o.short ? [`-${o.short}`] : []))
  )
  const stringFlags = new Set(
    options.filter((o) => o.type === "string").map((o) => o.flag)
  )
  const stringShortFlags = new Set(
    options
      .filter((o) => o.type === "string" && o.short)
      .map((o) => `-${o.short}`)
  )
  const shortToLong = new Map<string, string>()
  for (const opt of options) {
    if (opt.short) {
      shortToLong.set(`-${opt.short}`, opt.flag)
    }
  }
  const sortedSubcommands = [...subcommands].sort()

  return {
    binName,
    subcommands: sortedSubcommands,
    options,
    longFlags,
    shortFlags,
    stringFlags,
    stringShortFlags,
    shortToLong,
    validSubcommands: new Set(sortedSubcommands),
  }
}

function readCoreExports(
  rootDir: string,
  parsed: CorePackageJson
): CoreExportsInfo {
  const themesDir = join(rootDir, "packages/core/themes")
  const themeFiles = existsSync(themesDir)
    ? readdirSync(themesDir)
        .filter((f) => f.endsWith(".css"))
        .sort()
    : []

  const entrySymbols: string[] = []
  const jsSpecifiers = new Set<string>()
  const cssSpecifiers = new Set<string>()
  let hasRootCssExport = false

  for (const [key, target] of Object.entries(parsed.exports)) {
    const symbol =
      key === "." ? "@themattic/core" : `@themattic/core/${key.slice(2)}`
    entrySymbols.push(symbol)

    if (key === ".") {
      jsSpecifiers.add("@themattic/core")
      const isCss =
        (typeof target === "string" && target.endsWith(".css")) ||
        (typeof target === "object" &&
          (typeof target.style === "string" ||
            (typeof target.default === "string" &&
              target.default.endsWith(".css"))))
      if (isCss) {
        cssSpecifiers.add("@themattic/core")
        hasRootCssExport = true
      }
      continue
    }

    if (key === "./themes/*.css") {
      for (const file of themeFiles) {
        const spec = `@themattic/core/themes/${file}`
        jsSpecifiers.add(spec)
        cssSpecifiers.add(spec)
      }
      continue
    }

    if (!key.includes("*")) {
      jsSpecifiers.add(symbol)
      if (symbol.endsWith(".css")) {
        cssSpecifiers.add(symbol)
      }
    }
  }

  return {
    entrySymbols,
    themeFiles,
    jsSpecifiers,
    cssSpecifiers,
    hasRootCssExport,
  }
}

export function readCoreTokenCatalog(rootDir: string): CoreTokenCatalog {
  const coreCssPath = join(rootDir, "packages/core/core.css")
  const rulesJsonPath = join(rootDir, "packages/core/rules.json")
  const themesDir = join(rootDir, "packages/core/themes")
  const stockDir = join(rootDir, "packages/core/stock")

  const coreCss = existsSync(coreCssPath)
    ? readFileSync(coreCssPath, "utf8")
    : ""
  const rulesJson = existsSync(rulesJsonPath)
    ? readFileSync(rulesJsonPath, "utf8")
    : ""
  const presetHasZoneTokens = new Map<string, boolean>()
  const themeTexts: string[] = []
  if (existsSync(themesDir)) {
    for (const file of readdirSync(themesDir)
      .filter((f) => f.endsWith(".css"))
      .sort()) {
      const text = readFileSync(join(themesDir, file), "utf8")
      themeTexts.push(text)
      presetHasZoneTokens.set(file, /--tm-zone-[a-z0-9-]+\s*:/.test(text))
    }
  }
  const stockTexts = existsSync(stockDir)
    ? readdirSync(stockDir)
        .filter((f) => f.endsWith(".tsx"))
        .sort()
        .map((f) => readFileSync(join(stockDir, f), "utf8"))
    : []

  const coreAndRules = `${coreCss}\n${rulesJson}`
  const allGenerated = [coreCss, rulesJson, ...themeTexts].join("\n")

  const liveTmTokens = new Set<string>(
    allGenerated.match(/--tm-[a-z0-9-]+/g) ?? []
  )
  const liveDataTmHooks = new Set<string>(
    coreAndRules.match(/data-tm-[a-z0-9-]+/g) ?? []
  )

  const liveCardTokens = new Set<string>([
    ...([allGenerated, ...stockTexts].join("\n").match(/--card-[a-z0-9-]+/g) ??
      []),
    "--card-foreground",
  ])

  const stockDeclared = new Set<string>()
  for (const stockText of stockTexts) {
    for (const match of stockText.matchAll(DECLARATION_RE)) {
      if (match[1]) stockDeclared.add(match[1])
    }
  }
  for (const key of STANDARD_NON_TM_KEYS) {
    stockDeclared.add(`--${key}`)
  }

  const tailwindNamespaces = getTailwindNamespaces()
  const declaredInGenerated = new Set<string>()
  for (const match of allGenerated.matchAll(DECLARATION_RE)) {
    if (match[1]) declaredInGenerated.add(match[1])
  }

  const coreOwnedUnprefixed = [...declaredInGenerated]
    .filter(
      (name) =>
        !name.startsWith("--tm-") &&
        !name.startsWith("--_tm-") &&
        !name.startsWith("--tw-") &&
        !stockDeclared.has(name) &&
        !tailwindNamespaces.has(name.slice(2).split("-")[0])
    )
    .sort()

  const multiSegmentPrefixes = new Set<string>()
  const singleSegmentTokens = new Set<string>()

  for (const token of liveTmTokens) {
    if (token.startsWith("--tm-zone-")) continue
    const rest = token.slice("--tm-".length)
    const dashIdx = rest.indexOf("-")
    if (dashIdx === -1) {
      singleSegmentTokens.add(token)
    } else {
      multiSegmentPrefixes.add(rest.slice(0, dashIdx))
    }
  }

  const perZoneTokenSet = new Set(
    [...zones, "custom"].flatMap((zone) =>
      zoneRoleNames.map((role) => `--tm-zone-${zone}-${role}`)
    )
  )
  const directZoneTokens = [...liveTmTokens]
    .filter(
      (token) => token.startsWith("--tm-zone-") && !perZoneTokenSet.has(token)
    )
    .sort()

  return {
    liveTmTokens,
    liveDataTmHooks,
    liveCardTokens,
    coreOwnedUnprefixed,
    multiSegmentPrefixes,
    singleSegmentTokens,
    directZoneTokens,
    presetHasZoneTokens,
  }
}

export function getFontCatalogSpecifiers(): ReadonlySet<string> {
  if (cachedFontCatalogSpecifiers) return cachedFontCatalogSpecifiers
  const specifiers = new Set<string>()
  for (const entry of fontCatalog) {
    specifiers.add(entry.pkg)
    for (const imp of entry.imports) {
      const spec = extractImportStatementSpecifier(imp)
      if (spec) specifiers.add(spec)
    }
  }
  cachedFontCatalogSpecifiers = specifiers
  return specifiers
}

export function isFontsourceSpecifier(spec: string): boolean {
  return (
    spec === "@fontsource" ||
    spec === "@fontsource-variable" ||
    spec.startsWith("@fontsource/") ||
    spec.startsWith("@fontsource-variable/")
  )
}

export function isValidFontsourceSpecifier(
  spec: string,
  rootDir: string,
  catalogSpecifiers: ReadonlySet<string>
): boolean {
  if (catalogSpecifiers.has(spec)) return true
  const parts = spec.split("/")
  if (parts.length < 2 || parts.some((p) => !p || p === "." || p === "..")) {
    return false
  }
  const nodeModulesDir = join(rootDir, "node_modules")
  if (!existsSync(nodeModulesDir)) return false
  if (parts.length === 2) {
    return existsSync(join(nodeModulesDir, parts[0], parts[1], "package.json"))
  }
  const target = resolve(nodeModulesDir, ...parts)
  if (escapesDir(relPosix(nodeModulesDir, target))) return false
  return existsSync(target)
}

export function extractLiveViteEnvVars(rootDir: string): string[] {
  const files: string[] = []
  const viteConfig = join(rootDir, "vite.config.ts")
  if (existsSync(viteConfig)) files.push(viteConfig)
  for (const dir of ["src", "worker"]) {
    for (const absPath of walkFiles(join(rootDir, dir))) {
      if (/\.(?:ts|tsx)$/.test(absPath) && !absPath.endsWith(".d.ts")) {
        files.push(absPath)
      }
    }
  }

  const found = new Set<string>()
  const viteVarRe = /^VITE_[A-Z0-9_]+$/

  for (const file of files) {
    const sf = ts.createSourceFile(
      file,
      readFileSync(file, "utf8"),
      ts.ScriptTarget.Latest,
      true
    )
    const visit = (node: ts.Node): void => {
      if (
        (ts.isIdentifier(node) ||
          ts.isStringLiteral(node) ||
          ts.isNoSubstitutionTemplateLiteral(node)) &&
        viteVarRe.test(node.text)
      ) {
        found.add(node.text)
      }
      ts.forEachChild(node, visit)
    }
    visit(sf)
  }

  return [...found].sort()
}

export function createDocsContext(rootDir: string): DocsContext {
  const docCache = new Map<string, MarkdownDocument | null>()
  const dirEntriesCache = new Map<string, ReadonlySet<string> | null>()
  let publishedFiles: readonly string[] | null = null
  let allLinkCheckedFiles: readonly string[] | null = null
  let referenceFiles: readonly string[] | null = null
  let corePackageJson: CorePackageJson | null = null
  let coreExports: CoreExportsInfo | null = null
  let coreTokenCatalog: CoreTokenCatalog | null = null
  let cliSpec: CliSpec | null = null
  let urlInventory: UrlInventory | null = null

  const getCorePkg = (): CorePackageJson =>
    (corePackageJson ??= readCorePackageJson(rootDir))

  const getDirEntries = (absDir: string): ReadonlySet<string> | null => {
    const cached = dirEntriesCache.get(absDir)
    if (cached !== undefined) return cached
    if (!existsSync(absDir)) {
      dirEntriesCache.set(absDir, null)
      return null
    }
    try {
      const set = new Set(readdirSync(absDir))
      dirEntriesCache.set(absDir, set)
      return set
    } catch {
      dirEntriesCache.set(absDir, null)
      return null
    }
  }

  const ctx: DocsContext = {
    rootDir,
    getDoc(relFile: string): MarkdownDocument | null {
      const cached = docCache.get(relFile)
      if (cached !== undefined) return cached
      const absPath = join(rootDir, relFile)
      if (!existsSync(absPath)) {
        docCache.set(relFile, null)
        return null
      }
      const parsed = parseMarkdownDocument(
        relFile,
        readFileSync(absPath, "utf8")
      )
      docCache.set(relFile, parsed)
      return parsed
    },
    getPublishedFiles(): readonly string[] {
      publishedFiles ??= listPublishedDocFiles(rootDir)
      return publishedFiles
    },
    getAllLinkCheckedFiles(): readonly string[] {
      allLinkCheckedFiles ??= listAllLinkCheckedMarkdownFiles(rootDir)
      return allLinkCheckedFiles
    },
    getReferenceFiles(): readonly string[] {
      referenceFiles ??= walkFiles(join(rootDir, "docs/reference"))
        .filter((f) => f.endsWith(".md"))
        .map((absPath) => relPosix(rootDir, absPath))
        .sort()
      return referenceFiles
    },
    getCoreExports(): CoreExportsInfo {
      coreExports ??= readCoreExports(rootDir, getCorePkg())
      return coreExports
    },
    getCoreTokenCatalog(): CoreTokenCatalog {
      coreTokenCatalog ??= readCoreTokenCatalog(rootDir)
      return coreTokenCatalog
    },
    getCliSpec(): CliSpec {
      cliSpec ??= extractCliSpec(rootDir, getCorePkg())
      return cliSpec
    },
    getUrlInventory(): UrlInventory {
      if (urlInventory) return urlInventory
      const pages: Record<string, string[]> = {}
      for (const relFile of ctx.getPublishedFiles()) {
        const doc = ctx.getDoc(relFile)
        if (doc) {
          pages[relFile] = doc.headings.map((h) => h.anchor)
        }
      }
      urlInventory = { pages }
      return urlInventory
    },
    checkPathCase(resolvedRel: string): "ok" | "missing" | "case-mismatch" {
      if (resolvedRel === "" || resolvedRel === ".") return "ok"
      const absTarget = join(rootDir, resolvedRel)
      if (!existsSync(absTarget)) return "missing"
      const segments = resolvedRel.split("/").filter(Boolean)
      let curDir = rootDir
      for (const seg of segments) {
        const entries = getDirEntries(curDir)
        if (!entries || !entries.has(seg)) return "case-mismatch"
        curDir = join(curDir, seg)
      }
      return "ok"
    },
  }

  return ctx
}
