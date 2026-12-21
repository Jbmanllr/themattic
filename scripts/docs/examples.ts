import { isZoneToken } from "@themattic/theme"
import { existsSync } from "node:fs"
import { createRequire } from "node:module"
import { join, resolve } from "node:path"
import postcss, { type AtRule, type Declaration } from "postcss"
import ts from "typescript"
import { escapesDir, formatError, relPosix, toPosix } from "../lib.ts"
import {
  extractCssImportSpecifier,
  getFontCatalogSpecifiers,
  isFontsourceSpecifier,
  isValidFontsourceSpecifier,
} from "./context.ts"
import {
  CHECKED_CODE_LANGUAGES,
  createReporter,
  NON_CODE_LANGUAGES,
  SHELL_LANGUAGES,
  type CheckResult,
  type CliSpec,
  type CoreTokenCatalog,
  type DocsContext,
  type DocViolation,
  type MarkdownCodeBlock,
  type ReportViolation,
} from "./types.ts"

const FOLD_MARKER_RE = /^\s*\/\/\s*fold-(?:start|end)\b.*$/
const CSS_VAR_REF_RE = /(?:var|style)\(\s*(--[a-z0-9_-]+)/gi

const RUNNER_TOKENS = new Set([
  "npx",
  "pnpx",
  "pnpm",
  "exec",
  "dlx",
  "yarn",
  "bunx",
  "npm",
  "command",
  "env",
  "-y",
  "--yes",
  "-s",
  "--silent",
  "--",
])

const RUNNER_VALUE_FLAGS = new Set(["--filter", "-F", "--package", "-p", "-C"])

function isNotCodeBlock(block: MarkdownCodeBlock): boolean {
  return block.language === "not-code" || block.metaTokens.includes("not-code")
}

export function isCheckedCodeBlock(block: MarkdownCodeBlock): boolean {
  return (
    !block.unclosed &&
    !isNotCodeBlock(block) &&
    (CHECKED_CODE_LANGUAGES.has(block.language) ||
      SHELL_LANGUAGES.has(block.language))
  )
}

interface ShellWord {
  readonly text: string
  readonly lineOffset: number
}

function tokenizeShellCommands(script: string): ShellWord[][] {
  const commands: ShellWord[][] = []
  let current: ShellWord[] = []
  let word = ""
  let wordLine = 0
  let inWord = false
  let quote: "'" | '"' | null = null
  let lineOffset = 0

  const startWord = (): void => {
    if (!inWord) {
      inWord = true
      wordLine = lineOffset
    }
  }
  const flushWord = (): void => {
    if (inWord) {
      current.push({ text: word, lineOffset: wordLine })
      word = ""
      inWord = false
    }
  }
  const flushCommand = (): void => {
    flushWord()
    if (current.length > 0) {
      commands.push(current)
      current = []
    }
  }

  for (let i = 0; i < script.length; i++) {
    const ch = script[i]
    const next = script[i + 1]

    if (quote === "'") {
      if (ch === "'") {
        quote = null
      } else {
        startWord()
        if (ch === "\n") lineOffset += 1
        word += ch
      }
      continue
    }

    if (quote === '"') {
      if (ch === "\\" && next === "\n") {
        lineOffset += 1
        i += 1
        continue
      }
      if (ch === "\\" && next !== undefined) {
        startWord()
        word += next
        i += 1
        continue
      }
      if (ch === '"') {
        quote = null
      } else {
        startWord()
        if (ch === "\n") lineOffset += 1
        word += ch
      }
      continue
    }

    if (ch === "\\" && next === "\n") {
      lineOffset += 1
      i += 1
      continue
    }

    if (ch === "\\" && next !== undefined) {
      startWord()
      word += next
      i += 1
      continue
    }

    if (ch === "#" && !inWord) {
      while (i < script.length && script[i] !== "\n") i += 1
      if (i < script.length && script[i] === "\n") {
        flushCommand()
        lineOffset += 1
      }
      continue
    }

    if (ch === "'" || ch === '"') {
      startWord()
      quote = ch
      continue
    }

    if (ch === "\n") {
      flushCommand()
      lineOffset += 1
      continue
    }

    if (ch === ";" || ch === "|") {
      if (ch === "|" && next === "|") i += 1
      flushCommand()
      continue
    }

    if (ch === "&" && next === "&") {
      i += 1
      flushCommand()
      continue
    }

    if (ch === " " || ch === "\t" || ch === "\r") {
      flushWord()
      continue
    }

    startWord()
    word += ch
  }

  flushCommand()
  return commands
}

function findCliInvocationIndex(
  words: readonly ShellWord[],
  binName: string
): number {
  let i = 0
  while (i < words.length) {
    const text = words[i].text
    if (text === binName) return i
    if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(text)) {
      i += 1
      continue
    }
    if (RUNNER_VALUE_FLAGS.has(text)) {
      i += 2
      continue
    }
    const eqIdx = text.indexOf("=")
    if (eqIdx !== -1 && RUNNER_VALUE_FLAGS.has(text.slice(0, eqIdx))) {
      i += 1
      continue
    }
    if (RUNNER_TOKENS.has(text)) {
      i += 1
      continue
    }
    return -1
  }
  return -1
}

function validateShellBlock(
  block: MarkdownCodeBlock,
  cliSpec: CliSpec,
  report: ReportViolation
): void {
  const commands = tokenizeShellCommands(block.content)
  for (const words of commands) {
    const binIdx = findCliInvocationIndex(words, cliSpec.binName)
    if (binIdx === -1) continue

    const binLine = block.contentStartLine + words[binIdx].lineOffset
    let expectOptionFlag: {
      readonly flag: string
      readonly line: number
    } | null = null
    let afterDoubleDash = false
    const activeFlags = new Set<string>()
    const positionals: { readonly text: string; readonly line: number }[] = []

    for (let i = binIdx + 1; i < words.length; i++) {
      const token = words[i]
      const text = token.text
      const line = block.contentStartLine + token.lineOffset

      if (/^(?:\d?>|>>|<|\d?>&\d)$/.test(text)) {
        if (expectOptionFlag !== null) {
          report(
            block.file,
            `CLI option "${expectOptionFlag.flag}" is missing its required value before redirection "${text}".`,
            expectOptionFlag.line
          )
          expectOptionFlag = null
        }
        if (!text.includes("&")) i += 1
        continue
      }

      if (afterDoubleDash) {
        positionals.push({ text, line })
        continue
      }

      if (expectOptionFlag !== null) {
        if (text === "--" || (text.startsWith("-") && text.length >= 2)) {
          report(
            block.file,
            `CLI option "${expectOptionFlag.flag}" requires a value before "${text}".`,
            expectOptionFlag.line
          )
          expectOptionFlag = null
        } else {
          expectOptionFlag = null
          continue
        }
      }

      if (text === "--") {
        afterDoubleDash = true
        continue
      }

      if (text.startsWith("--")) {
        const eqIdx = text.indexOf("=")
        const flagName = eqIdx === -1 ? text : text.slice(0, eqIdx)
        if (!cliSpec.longFlags.has(flagName)) {
          report(
            block.file,
            `Unknown CLI flag "${flagName}" in "${cliSpec.binName}" command.`,
            line
          )
        } else if (cliSpec.stringFlags.has(flagName)) {
          activeFlags.add(flagName)
          if (eqIdx === -1) {
            expectOptionFlag = { flag: flagName, line }
          } else if (text.slice(eqIdx + 1).length === 0) {
            report(
              block.file,
              `CLI option "${flagName}" requires a non-empty value.`,
              line
            )
          }
        } else {
          activeFlags.add(flagName)
          if (eqIdx !== -1) {
            report(
              block.file,
              `Boolean CLI flag "${flagName}" does not accept a value ("${text}").`,
              line
            )
          }
        }
        continue
      }

      if (text.startsWith("-") && text.length >= 2) {
        for (let j = 1; j < text.length; j++) {
          const shortFlag = `-${text[j]}`
          if (!cliSpec.shortFlags.has(shortFlag)) {
            report(
              block.file,
              `Unknown CLI flag "${shortFlag}" in "${cliSpec.binName}" command.`,
              line
            )
            continue
          }
          const canonical = cliSpec.shortToLong.get(shortFlag) ?? shortFlag
          activeFlags.add(canonical)
          if (cliSpec.stringShortFlags.has(shortFlag)) {
            if (j === text.length - 1) {
              expectOptionFlag = { flag: shortFlag, line }
            }
            break
          }
          if (text[j + 1] === "=") {
            report(
              block.file,
              `Boolean CLI flag "${shortFlag}" does not accept a value ("${text}").`,
              line
            )
            break
          }
        }
        continue
      }

      positionals.push({ text, line })
    }

    if (expectOptionFlag !== null) {
      report(
        block.file,
        `CLI option "${expectOptionFlag.flag}" is missing its required value.`,
        expectOptionFlag.line
      )
    }

    if (
      activeFlags.has("--check") &&
      (activeFlags.has("--replace") || activeFlags.has("--prune"))
    ) {
      const conflicts = [
        ...(activeFlags.has("--replace") ? ["--replace"] : []),
        ...(activeFlags.has("--prune") ? ["--prune"] : []),
      ]
      report(
        block.file,
        `CLI flag "--check" cannot be combined with ${conflicts.join(" or ")} in "${cliSpec.binName}" command.`,
        binLine
      )
    }

    const skipsSubcommand =
      activeFlags.has("--help") || activeFlags.has("--version")
    if (!skipsSubcommand) {
      if (positionals.length === 0) {
        report(
          block.file,
          `Missing subcommand for "${cliSpec.binName}" (expected one of: ${cliSpec.subcommands.join(", ")}, or --help / --version).`,
          binLine
        )
      } else {
        if (!cliSpec.validSubcommands.has(positionals[0].text)) {
          report(
            block.file,
            `Unknown "${cliSpec.binName}" subcommand "${positionals[0].text}" (expected one of: ${cliSpec.subcommands.join(", ")}).`,
            positionals[0].line
          )
        }
        if (positionals.length > 1) {
          report(
            block.file,
            `Unexpected extra positional argument "${positionals[1].text}" in "${cliSpec.binName} ${positionals[0].text}" command.`,
            positionals[1].line
          )
        }
      }
    }
  }
}

interface CssSyntaxErrorShape {
  readonly name: string
  readonly line?: number
  readonly reason?: string
  readonly message: string
}

function isCssSyntaxError(err: unknown): err is CssSyntaxErrorShape {
  return (
    typeof err === "object" &&
    err !== null &&
    "name" in err &&
    err.name === "CssSyntaxError" &&
    "message" in err &&
    typeof err.message === "string"
  )
}

function validateCssTokenRef(
  token: string,
  catalog: CoreTokenCatalog,
  file: string,
  line: number,
  report: ReportViolation
): void {
  if (token.startsWith("--_tm-")) {
    report(
      file,
      `Private Core CSS custom property "${token}" must not appear in documented CSS examples.`,
      line
    )
    return
  }
  if (token.startsWith("--tm-")) {
    if (!catalog.liveTmTokens.has(token) && !isZoneToken(token.slice(2))) {
      report(
        file,
        `Unknown CSS custom property "${token}" (not defined in Core CSS, rules.json, themes/*.css, or Surface zone tokens).`,
        line
      )
    }
  } else if (token.startsWith("--card-")) {
    if (!catalog.liveCardTokens.has(token)) {
      report(file, `Unknown card custom property "${token}".`, line)
    }
  }
}

function validateCssVarRefs(
  text: string,
  catalog: CoreTokenCatalog,
  file: string,
  line: number,
  report: ReportViolation
): void {
  for (const match of text.matchAll(CSS_VAR_REF_RE)) {
    if (match[1]) {
      validateCssTokenRef(match[1], catalog, file, line, report)
    }
  }
}

function validateCssBlock(
  block: MarkdownCodeBlock,
  ctx: DocsContext,
  report: ReportViolation
): void {
  const exportsInfo = ctx.getCoreExports()
  const catalog = ctx.getCoreTokenCatalog()
  const validFontSpecifiers = getFontCatalogSpecifiers()
  const lines = block.content.split("\n")
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].includes("...")) {
      report(
        block.file,
        `Literal "..." placeholder is forbidden inside checked css blocks; write valid concrete CSS or mark as text/not-code.`,
        block.contentStartLine + i
      )
    }
  }

  let root: postcss.Root
  try {
    root = postcss.parse(block.content, {
      from: `${block.file}:${block.contentStartLine}`,
    })
  } catch (err) {
    if (isCssSyntaxError(err)) {
      report(
        block.file,
        `CSS syntax error: ${err.reason ?? err.message}`,
        block.contentStartLine + (err.line ?? 1) - 1
      )
    } else {
      report(
        block.file,
        `CSS parse error: ${formatError(err)}`,
        block.contentStartLine
      )
    }
    return
  }

  root.walkAtRules((atRule: AtRule) => {
    const line = block.contentStartLine + (atRule.source?.start?.line ?? 1) - 1
    const ruleName = atRule.name.toLowerCase()
    if (ruleName === "import") {
      const specifier = extractCssImportSpecifier(atRule.params)
      if (!specifier) {
        report(
          block.file,
          `Empty or unparseable CSS @import rule: "@import ${atRule.params}".`,
          line
        )
      } else if (
        specifier === "@themattic/core" ||
        specifier.startsWith("@themattic/core/")
      ) {
        if (!exportsInfo.cssSpecifiers.has(specifier)) {
          report(
            block.file,
            `Invalid CSS @import specifier "${specifier}" (not exported as a CSS asset by packages/core/package.json or packages/core/themes/*.css).`,
            line
          )
        }
      } else if (isFontsourceSpecifier(specifier)) {
        if (
          !isValidFontsourceSpecifier(
            specifier,
            ctx.rootDir,
            validFontSpecifiers
          )
        ) {
          report(
            block.file,
            `Invalid @fontsource CSS @import specifier "${specifier}" (not in src/fontCatalog.ts or installed node_modules).`,
            line
          )
        }
      }
    } else if (ruleName === "property") {
      const propName = atRule.params.trim().split(/\s+/)[0] ?? ""
      if (propName.startsWith("--")) {
        validateCssTokenRef(propName, catalog, block.file, line, report)
      }
    }

    validateCssVarRefs(atRule.params, catalog, block.file, line, report)
  })

  root.walkDecls((decl: Declaration) => {
    const line = block.contentStartLine + (decl.source?.start?.line ?? 1) - 1
    if (decl.prop.startsWith("--")) {
      validateCssTokenRef(decl.prop, catalog, block.file, line, report)
    }
    validateCssVarRefs(decl.value, catalog, block.file, line, report)
  })
}

function validateJsonBlock(
  block: MarkdownCodeBlock,
  report: ReportViolation
): void {
  try {
    JSON.parse(block.content)
  } catch (err) {
    report(
      block.file,
      `Invalid JSON: ${formatError(err)}`,
      block.contentStartLine
    )
  }
}

function stripFoldMarkersPreservingLines(source: string): string {
  return source
    .split("\n")
    .map((line) => (FOLD_MARKER_RE.test(line) ? "" : line))
    .join("\n")
}

function validateTypeScriptBlocks(
  ctx: DocsContext,
  blocks: readonly MarkdownCodeBlock[],
  report: ReportViolation
): void {
  if (blocks.length === 0) return

  const rootDir = ctx.rootDir
  const exportsInfo = ctx.getCoreExports()
  const validFontSpecifiers = getFontCatalogSpecifiers()

  const tsTypes: string[] = []
  if (existsSync(join(rootDir, "node_modules/vite/client.d.ts"))) {
    tsTypes.push("vite/client")
  }
  if (existsSync(join(rootDir, "node_modules/@types/node/index.d.ts"))) {
    tsTypes.push("node")
  }

  const compilerOptions: ts.CompilerOptions = {
    target: ts.ScriptTarget.ES2023,
    lib: ["lib.es2023.d.ts", "lib.dom.d.ts", "lib.dom.iterable.d.ts"],
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    jsx: ts.JsxEmit.ReactJSX,
    strict: true,
    noEmit: true,
    skipLibCheck: true,
    resolveJsonModule: true,
    allowArbitraryExtensions: true,
    allowImportingTsExtensions: true,
    moduleDetection: ts.ModuleDetectionKind.Force,
    ...(tsTypes.length > 0 ? { types: tsTypes } : {}),
    paths: {
      "@/*": [toPosix(join(rootDir, "src/*"))],
    },
  }

  const baseHost = ts.createCompilerHost(compilerOptions, true)
  const canonicalVirtualKey = (fileName: string): string =>
    baseHost.getCanonicalFileName(toPosix(fileName))
  const canonicalVirtualFiles = new Map<string, string>()
  const blockByVirtualPath = new Map<string, MarkdownCodeBlock>()

  for (let idx = 0; idx < blocks.length; idx++) {
    const block = blocks[idx]
    const ext = block.language === "tsx" ? "tsx" : "ts"
    const virtualPath = toPosix(
      join(rootDir, "__doc_examples__", `example-${idx}.${ext}`)
    )
    canonicalVirtualFiles.set(
      canonicalVirtualKey(virtualPath),
      stripFoldMarkersPreservingLines(block.content)
    )
    blockByVirtualPath.set(virtualPath, block)
  }

  const extraRoots: string[] = []
  if (exportsInfo.hasRootCssExport) {
    const coreAmbientPath = toPosix(
      join(rootDir, "__doc_examples__", "themattic-core-ambient.d.ts")
    )
    canonicalVirtualFiles.set(
      canonicalVirtualKey(coreAmbientPath),
      'declare module "@themattic/core" {}\n'
    )
    extraRoots.push(coreAmbientPath)
  }

  const viteEnvPath = toPosix(join(rootDir, "src/vite-env.d.ts"))
  if (existsSync(viteEnvPath)) {
    extraRoots.push(viteEnvPath)
  }

  const host: ts.CompilerHost = {
    ...baseHost,
    getCurrentDirectory: () => toPosix(rootDir),
    fileExists: (fileName) =>
      canonicalVirtualFiles.has(canonicalVirtualKey(fileName)) ||
      baseHost.fileExists(fileName),
    readFile: (fileName) =>
      canonicalVirtualFiles.get(canonicalVirtualKey(fileName)) ??
      baseHost.readFile(fileName),
    getSourceFile: (
      fileName,
      languageVersionOrOptions,
      onError,
      shouldCreateNewSourceFile
    ) => {
      const content = canonicalVirtualFiles.get(canonicalVirtualKey(fileName))
      if (content !== undefined) {
        return ts.createSourceFile(
          fileName,
          content,
          languageVersionOrOptions,
          true
        )
      }
      return baseHost.getSourceFile(
        fileName,
        languageVersionOrOptions,
        onError,
        shouldCreateNewSourceFile
      )
    },
  }

  const program = ts.createProgram(
    [...blockByVirtualPath.keys(), ...extraRoots],
    compilerOptions,
    host
  )

  const programLevelDiagnostics = [
    ...program.getOptionsDiagnostics(),
    ...program.getGlobalDiagnostics(),
  ]
  for (const diag of programLevelDiagnostics) {
    const text = ts.flattenDiagnosticMessageText(diag.messageText, " ")
    report(
      diag.file ? relPosix(rootDir, diag.file.fileName) : "docs",
      `TS${diag.code}: ${text}`
    )
  }

  const hasNodeModules = existsSync(join(rootDir, "node_modules"))
  const rootRequire = hasNodeModules
    ? createRequire(join(rootDir, "package.json"))
    : null

  for (const [virtualPath, block] of blockByVirtualPath.entries()) {
    const sf = program.getSourceFile(virtualPath)
    if (!sf) {
      report(
        block.file,
        `Failed to load TypeScript source file for virtual example "${virtualPath}".`,
        block.fenceLine
      )
      continue
    }

    const diagnostics = [
      ...program.getSyntacticDiagnostics(sf),
      ...program.getSemanticDiagnostics(sf),
    ]
    for (const diag of diagnostics) {
      let line = block.contentStartLine
      if (diag.file && diag.start !== undefined) {
        const pos = diag.file.getLineAndCharacterOfPosition(diag.start)
        line = block.contentStartLine + pos.line
      }
      const text = ts.flattenDiagnosticMessageText(diag.messageText, " ")
      report(block.file, `TS${diag.code}: ${text}`, line)
    }

    const checkModuleSpecifier = (specNode: ts.StringLiteralLike): void => {
      const spec = specNode.text
      const line =
        block.contentStartLine +
        sf.getLineAndCharacterOfPosition(specNode.getStart(sf)).line

      if (spec === "@themattic/core" || spec.startsWith("@themattic/core/")) {
        if (!exportsInfo.jsSpecifiers.has(spec)) {
          report(
            block.file,
            `Invalid @themattic/core import specifier "${spec}" (not exported by packages/core/package.json or packages/core/themes/*.css).`,
            line
          )
        }
        return
      }

      if (isFontsourceSpecifier(spec)) {
        if (!isValidFontsourceSpecifier(spec, rootDir, validFontSpecifiers)) {
          report(
            block.file,
            `Invalid @fontsource import specifier "${spec}" (not in src/fontCatalog.ts or installed node_modules).`,
            line
          )
        }
        return
      }

      if (spec.endsWith(".css")) {
        if (spec.startsWith("@/")) {
          const target = resolve(rootDir, "src", spec.slice(2))
          if (
            escapesDir(relPosix(join(rootDir, "src"), target)) ||
            !existsSync(target)
          ) {
            report(
              block.file,
              `Unresolved CSS import specifier "${spec}" (file does not exist under src/).`,
              line
            )
          }
          return
        }
        if (spec.startsWith("./") || spec.startsWith("../")) {
          const fromRoot = resolve(rootDir, spec)
          const fromSrc = resolve(rootDir, "src", spec)
          const validFromRoot =
            !escapesDir(relPosix(rootDir, fromRoot)) && existsSync(fromRoot)
          const validFromSrc =
            !escapesDir(relPosix(rootDir, fromSrc)) && existsSync(fromSrc)
          if (!validFromRoot && !validFromSrc) {
            report(
              block.file,
              `Unresolved relative CSS import specifier "${spec}" (file does not exist on disk).`,
              line
            )
          }
          return
        }
        if (rootRequire) {
          try {
            rootRequire.resolve(spec)
          } catch {
            report(
              block.file,
              `Unresolved CSS package import specifier "${spec}".`,
              line
            )
          }
        }
      }
    }

    const visitImports = (node: ts.Node): void => {
      if (
        (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
        node.moduleSpecifier &&
        ts.isStringLiteralLike(node.moduleSpecifier)
      ) {
        checkModuleSpecifier(node.moduleSpecifier)
      } else if (
        ts.isCallExpression(node) &&
        node.expression.kind === ts.SyntaxKind.ImportKeyword &&
        node.arguments.length >= 1 &&
        ts.isStringLiteralLike(node.arguments[0])
      ) {
        checkModuleSpecifier(node.arguments[0])
      } else if (
        ts.isImportTypeNode(node) &&
        ts.isLiteralTypeNode(node.argument) &&
        ts.isStringLiteralLike(node.argument.literal)
      ) {
        checkModuleSpecifier(node.argument.literal)
      } else if (
        ts.isExternalModuleReference(node) &&
        ts.isStringLiteralLike(node.expression)
      ) {
        checkModuleSpecifier(node.expression)
      }
      ts.forEachChild(node, visitImports)
    }
    visitImports(sf)
  }
}

export function checkDocExamplesWithContext(ctx: DocsContext): CheckResult {
  const violations: DocViolation[] = []
  const report = createReporter("examples", violations)
  const publishedFiles = ctx.getPublishedFiles()
  const cliSpec = ctx.getCliSpec()
  const tsBlocks: MarkdownCodeBlock[] = []

  for (const relFile of publishedFiles) {
    const doc = ctx.getDoc(relFile)
    if (!doc) continue

    for (const block of doc.codeBlocks) {
      if (block.unclosed) {
        report(block.file, "Unclosed fenced code block.", block.fenceLine)
        continue
      }

      if (!block.language) {
        report(
          block.file,
          "Fenced code block is missing a language info string (use tsx, ts, css, json, bash, sh, text, console, or not-code).",
          block.fenceLine
        )
        continue
      }

      if (isNotCodeBlock(block) || NON_CODE_LANGUAGES.has(block.language)) {
        continue
      }

      if (!isCheckedCodeBlock(block)) {
        report(
          block.file,
          `Unsupported code block language "${block.info}"; use tsx, ts, css, json, bash, sh, text, console, or mark with "not-code".`,
          block.fenceLine
        )
        continue
      }

      if (SHELL_LANGUAGES.has(block.language)) {
        validateShellBlock(block, cliSpec, report)
      } else if (block.language === "tsx" || block.language === "ts") {
        tsBlocks.push(block)
      } else if (block.language === "css") {
        validateCssBlock(block, ctx, report)
      } else if (block.language === "json") {
        validateJsonBlock(block, report)
      }
    }
  }

  validateTypeScriptBlocks(ctx, tsBlocks, report)

  return { ok: violations.length === 0, violations }
}
