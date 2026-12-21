import {
  EXTRA_ZONE_ROLES,
  isZoneToken,
  roles,
  roleToKebab,
  themeCatalogSchema,
  zones,
} from "@themattic/theme"
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { type z } from "zod"
import { deriveFontInstallHints } from "../../src/inspector/fontHints.ts"
import { formatError } from "../lib.ts"
import {
  extractImportStatementSpecifier,
  extractLiveViteEnvVars,
} from "./context.ts"
import { isCheckedCodeBlock } from "./examples.ts"
import {
  collectSectionProseCodeValues,
  extractExactBacktickSymbol,
  sectionDocumentsValue,
  sectionHasLearnLink,
  sectionProseText,
  stripInlineCodeFromText,
} from "./markdown.ts"
import {
  createReporter,
  REQUIRED_REFERENCE_FILES,
  type CheckResult,
  type CliSpec,
  type CoreExportsInfo,
  type CoreTokenCatalog,
  type DocsContext,
  type DocViolation,
  type MarkdownDocument,
  type MarkdownH2Section,
  type ReportViolation,
} from "./types.ts"

function normalizeThemeFileName(name: string): string {
  return name.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase() + ".css"
}

function isTokenFamilySectionHeading(headingRaw: string): boolean {
  return /^`--tm-\*`\s+component token families$/i.test(headingRaw.trim())
}

function checkTwoWayEntrySet(
  relFile: string,
  doc: MarkdownDocument,
  expectedEntries: readonly string[],
  report: ReportViolation
): Map<string, MarkdownH2Section> {
  const expectedSet = new Set(expectedEntries)
  const foundMap = new Map<string, MarkdownH2Section>()

  for (const section of doc.h2Sections) {
    const symbol = extractExactBacktickSymbol(section.heading.raw)
    if (!symbol) {
      report(
        relFile,
        `Reference entry heading "${section.heading.raw}" must be backtick-wrapped exact symbol (e.g. \`## \`<symbol>\`\`).`,
        section.heading.line
      )
      continue
    }
    if (foundMap.has(symbol)) {
      report(
        relFile,
        `Duplicate Reference entry "${symbol}".`,
        section.heading.line
      )
      continue
    }
    foundMap.set(symbol, section)
    if (!expectedSet.has(symbol)) {
      report(
        relFile,
        `Stale or unknown Reference entry "${symbol}" does not exist in live source.`,
        section.heading.line
      )
    }
  }

  for (const expected of expectedEntries) {
    if (!foundMap.has(expected)) {
      report(relFile, `Missing Reference entry for "${expected}".`)
    }
  }

  return foundMap
}

function checkSectionDocumentsValues(
  doc: MarkdownDocument,
  section: MarkdownH2Section,
  groups: readonly {
    readonly values: readonly string[]
    readonly formatMessage: (value: string) => string
  }[],
  report: ReportViolation
): void {
  const codeValues = collectSectionProseCodeValues(doc, section)
  const proseNoCode = stripInlineCodeFromText(sectionProseText(section))
  for (const group of groups) {
    for (const value of group.values) {
      if (!sectionDocumentsValue(codeValues, proseNoCode, value)) {
        report(doc.file, group.formatMessage(value), section.heading.line)
      }
    }
  }
}

function checkPackageExports(
  doc: MarkdownDocument,
  exportsInfo: CoreExportsInfo,
  report: ReportViolation
): void {
  checkTwoWayEntrySet(doc.file, doc, exportsInfo.entrySymbols, report)
}

function checkPresets(
  doc: MarkdownDocument,
  rootDir: string,
  exportsInfo: CoreExportsInfo,
  tokenCatalog: CoreTokenCatalog,
  report: ReportViolation
): void {
  const expectedPresets = exportsInfo.themeFiles.map(
    (f) => `@themattic/core/themes/${f}`
  )
  const presetSections = checkTwoWayEntrySet(
    doc.file,
    doc,
    expectedPresets,
    report
  )

  const themesJsonPath = join(rootDir, "src/generated/themes.json")
  if (!existsSync(themesJsonPath)) {
    report(
      doc.file,
      `Missing "src/generated/themes.json"; cannot verify Preset font requirements.`
    )
    return
  }

  let themesCatalog: z.infer<typeof themeCatalogSchema>
  try {
    themesCatalog = themeCatalogSchema.parse(
      JSON.parse(readFileSync(themesJsonPath, "utf8"))
    )
  } catch (err) {
    report(
      "src/generated/themes.json",
      `Invalid src/generated/themes.json: ${formatError(err)}`
    )
    return
  }

  const themeByFile = new Map<
    string,
    { readonly name: string; readonly light: Record<string, string> }
  >()
  for (const [name, theme] of Object.entries(themesCatalog)) {
    themeByFile.set(normalizeThemeFileName(name), { name, light: theme.light })
  }

  for (const file of exportsInfo.themeFiles) {
    const symbol = `@themattic/core/themes/${file}`
    const section = presetSections.get(symbol)
    const themeEntry = themeByFile.get(file)
    if (!themeEntry) {
      report(
        doc.file,
        `Preset "${file}" exists in packages/core/themes/ but is missing from src/generated/themes.json.`,
        section?.heading.line
      )
      continue
    }
    if (!section) continue

    const prose = sectionProseText(section)
    const hints = deriveFontInstallHints(themeEntry.light)
    const expectedPkgs = new Set(hints.packages.map((p) => p.pkg))
    const expectedWeightImports = new Set<string>()
    for (const pkgHint of hints.packages) {
      for (const imp of pkgHint.imports) {
        const spec = extractImportStatementSpecifier(imp)
        if (spec && spec !== pkgHint.pkg) {
          expectedWeightImports.add(spec)
        }
      }
    }

    const mentionedPkgs = new Set(
      prose.match(/@fontsource(?:-variable)?\/[a-z0-9-]+/g) ?? []
    )
    const mentionedWeightImports = new Set(
      prose.match(/@fontsource(?:-variable)?\/[a-z0-9-]+\/[a-z0-9.-]+\.css/g) ??
        []
    )

    for (const pkg of expectedPkgs) {
      if (!mentionedPkgs.has(pkg)) {
        report(
          doc.file,
          `Preset entry "${symbol}" is missing required font package "${pkg}" (from deriveFontInstallHints for ${themeEntry.name}).`,
          section.heading.line
        )
      }
    }

    for (const pkg of mentionedPkgs) {
      if (!expectedPkgs.has(pkg)) {
        report(
          doc.file,
          `Preset entry "${symbol}" mentions unexpected font package "${pkg}" (${hints.systemOnly ? `${themeEntry.name} uses system fonts only` : `not required by ${themeEntry.name}`}).`,
          section.heading.line
        )
      }
    }

    for (const weightImport of expectedWeightImports) {
      if (!mentionedWeightImports.has(weightImport)) {
        report(
          doc.file,
          `Preset entry "${symbol}" is missing required static font weight import "${weightImport}" (from deriveFontInstallHints for ${themeEntry.name}).`,
          section.heading.line
        )
      }
    }

    for (const weightImport of mentionedWeightImports) {
      if (!expectedWeightImports.has(weightImport)) {
        report(
          doc.file,
          `Preset entry "${symbol}" mentions unexpected static font weight import "${weightImport}" (not required by ${themeEntry.name}).`,
          section.heading.line
        )
      }
    }

    for (const unlisted of hints.unlistedFamilies) {
      if (!prose.toLowerCase().includes(unlisted.toLowerCase())) {
        report(
          doc.file,
          `Preset entry "${symbol}" is missing unlisted font family note "${unlisted}" (from deriveFontInstallHints for ${themeEntry.name}).`,
          section.heading.line
        )
      }
    }

    const hasZones = tokenCatalog.presetHasZoneTokens.get(file) ?? false
    const claimsDeclaresZones = /\bdeclares\s+contextual\b/i.test(prose)
    const claimsNoZones = /\bdoes\s+not\s+declare\s+contextual\b/i.test(prose)
    if (hasZones && (!claimsDeclaresZones || claimsNoZones)) {
      report(
        doc.file,
        `Preset entry "${symbol}" must document that it declares contextual --tm-zone-* tokens (matching packages/core/themes/${file}).`,
        section.heading.line
      )
    } else if (!hasZones && (!claimsNoZones || claimsDeclaresZones)) {
      report(
        doc.file,
        `Preset entry "${symbol}" must document that it does not declare contextual --tm-zone-* tokens (matching packages/core/themes/${file}).`,
        section.heading.line
      )
    }
  }
}

function checkCli(
  doc: MarkdownDocument,
  cliSpec: CliSpec,
  report: ReportViolation
): void {
  const expectedCliEntries = [
    ...cliSpec.subcommands.map((cmd) => `${cliSpec.binName} ${cmd}`),
    ...cliSpec.options.map((opt) => opt.flag),
  ]
  const cliSections = checkTwoWayEntrySet(
    doc.file,
    doc,
    expectedCliEntries,
    report
  )
  for (const opt of cliSpec.options) {
    if (!opt.short) continue
    const section = cliSections.get(opt.flag)
    if (!section) continue
    checkSectionDocumentsValues(
      doc,
      section,
      [
        {
          values: [`-${opt.short}`],
          formatMessage: (shortFlag) =>
            `CLI entry "${opt.flag}" must document short flag "${shortFlag}".`,
        },
      ],
      report
    )
  }
}

function checkHtmlHooks(
  doc: MarkdownDocument,
  tokenCatalog: CoreTokenCatalog,
  report: ReportViolation
): void {
  const expectedHooks = [...tokenCatalog.liveDataTmHooks].sort()
  const hookSections = checkTwoWayEntrySet(doc.file, doc, expectedHooks, report)
  const surfaceSection = hookSections.get("data-tm-surface")
  if (surfaceSection) {
    checkSectionDocumentsValues(
      doc,
      surfaceSection,
      [
        {
          values: [...zones, "custom"],
          formatMessage: (surface) =>
            `Reference entry "data-tm-surface" is missing Surface value "${surface}" in prose.`,
        },
      ],
      report
    )
  }
  const segmentedSection = hookSections.get("data-tm-segmented")
  if (segmentedSection) {
    checkSectionDocumentsValues(
      doc,
      segmentedSection,
      [
        {
          values: ["true", "false"],
          formatMessage: (value) =>
            `Reference entry "data-tm-segmented" is missing value "${value}" in prose.`,
        },
      ],
      report
    )
  }
}

function checkTokens(
  doc: MarkdownDocument,
  tokenCatalog: CoreTokenCatalog,
  report: ReportViolation
): void {
  const unprefixedSet = new Set(tokenCatalog.coreOwnedUnprefixed)
  const documentedUnprefixed = new Set<string>()
  const dedicatedConcreteTmTokens = new Set<string>()
  const seenSymbols = new Set<string>()
  let zoneSection: MarkdownH2Section | null = null
  let familiesSection: MarkdownH2Section | null = null

  for (const section of doc.h2Sections) {
    if (isTokenFamilySectionHeading(section.heading.raw)) {
      if (familiesSection) {
        report(
          doc.file,
          `Duplicate "--tm-* component token families" entry.`,
          section.heading.line
        )
      } else {
        familiesSection = section
      }
      continue
    }

    const symbol = extractExactBacktickSymbol(section.heading.raw)
    if (!symbol) {
      report(
        doc.file,
        `Token entry heading "${section.heading.raw}" must be a backtick-wrapped token name or \`--tm-*\` component token families.`,
        section.heading.line
      )
      continue
    }

    if (seenSymbols.has(symbol)) {
      report(
        doc.file,
        `Duplicate token Reference entry "${symbol}".`,
        section.heading.line
      )
      continue
    }
    seenSymbols.add(symbol)

    if (symbol === "--tm-zone-*") {
      zoneSection = section
      continue
    }

    if (symbol.startsWith("--tm-")) {
      if (symbol.includes("*")) {
        report(
          doc.file,
          `Unexpected wildcard token heading "${symbol}" (only "--tm-zone-*" and "\`--tm-*\` component token families" may use wildcards).`,
          section.heading.line
        )
        continue
      }
      if (
        !tokenCatalog.liveTmTokens.has(symbol) &&
        !isZoneToken(symbol.slice(2))
      ) {
        report(
          doc.file,
          `Stale or unknown token entry "${symbol}" does not exist in live Core CSS, rules.json, or themes/*.css.`,
          section.heading.line
        )
      } else {
        dedicatedConcreteTmTokens.add(symbol)
      }
      continue
    }

    documentedUnprefixed.add(symbol)
    if (!unprefixedSet.has(symbol)) {
      report(
        doc.file,
        `Stale or unexpected unprefixed token entry "${symbol}" (live Core unprefixed vars: ${tokenCatalog.coreOwnedUnprefixed.join(", ")}).`,
        section.heading.line
      )
    }
  }

  for (const unprefixed of tokenCatalog.coreOwnedUnprefixed) {
    if (!documentedUnprefixed.has(unprefixed)) {
      report(
        doc.file,
        `Missing Reference entry for Core unprefixed CSS variable "${unprefixed}".`
      )
    }
  }

  if (!zoneSection) {
    report(doc.file, `Missing required Reference entry "\`--tm-zone-*\`".`)
  } else {
    checkSectionDocumentsValues(
      doc,
      zoneSection,
      [
        {
          values: [...zones, "custom"],
          formatMessage: (surface) =>
            `Reference entry "--tm-zone-*" is missing Surface "${surface}" in prose.`,
        },
        {
          values: [...roles.map(roleToKebab), ...EXTRA_ZONE_ROLES],
          formatMessage: (role) =>
            `Reference entry "--tm-zone-*" is missing Role "${role}" in prose.`,
        },
        {
          values: tokenCatalog.directZoneTokens,
          formatMessage: (directToken) =>
            `Reference entry "--tm-zone-*" is missing direct zone token "${directToken}" in prose.`,
        },
      ],
      report
    )
  }

  if (!familiesSection) {
    report(
      doc.file,
      `Missing required Reference entry "\`--tm-*\` component token families".`
    )
  } else {
    const codeValues = collectSectionProseCodeValues(doc, familiesSection)
    const documentedWildcardPrefixes = new Set<string>()
    const documentedSingleTokens = new Set<string>()
    for (const code of codeValues) {
      const wildMatch = /^--tm-([a-z0-9]+)-\*$/.exec(code)
      if (wildMatch) {
        documentedWildcardPrefixes.add(wildMatch[1])
        continue
      }
      if (/^--tm-[a-z0-9]+$/.test(code)) {
        documentedSingleTokens.add(code)
      }
    }

    for (const prefix of [...tokenCatalog.multiSegmentPrefixes].sort()) {
      const hasUncoveredLiveToken = [...tokenCatalog.liveTmTokens].some(
        (tok) =>
          tok.startsWith(`--tm-${prefix}-`) &&
          !dedicatedConcreteTmTokens.has(tok)
      )
      if (hasUncoveredLiveToken && !documentedWildcardPrefixes.has(prefix)) {
        report(
          doc.file,
          `Missing live Core token family "--tm-${prefix}-*" in "\`--tm-*\` component token families".`,
          familiesSection.heading.line
        )
      }
    }

    for (const singleToken of [...tokenCatalog.singleSegmentTokens].sort()) {
      const covered =
        dedicatedConcreteTmTokens.has(singleToken) ||
        documentedSingleTokens.has(singleToken)
      if (!covered) {
        report(
          doc.file,
          `Missing live Core token "${singleToken}" in docs/reference/tokens.md.`,
          familiesSection.heading.line
        )
      }
    }

    for (const singleToken of [...documentedSingleTokens].sort()) {
      if (!tokenCatalog.singleSegmentTokens.has(singleToken)) {
        report(
          doc.file,
          `Stale or nonexistent single-segment token "${singleToken}" documented in "\`--tm-*\` component token families".`,
          familiesSection.heading.line
        )
      }
    }

    for (const documentedPrefix of [...documentedWildcardPrefixes].sort()) {
      if (
        documentedPrefix !== "zone" &&
        !tokenCatalog.multiSegmentPrefixes.has(documentedPrefix)
      ) {
        report(
          doc.file,
          `Stale or nonexistent token family "--tm-${documentedPrefix}-*" documented in "\`--tm-*\` component token families".`,
          familiesSection.heading.line
        )
      }
    }
  }
}

function checkEnvironment(
  doc: MarkdownDocument,
  liveViteVars: readonly string[],
  report: ReportViolation
): void {
  checkTwoWayEntrySet(doc.file, doc, liveViteVars, report)
}

export function checkReferenceCoverageWithContext(
  ctx: DocsContext
): CheckResult {
  const rootDir = ctx.rootDir
  const violations: DocViolation[] = []
  const report = createReporter("coverage", violations)
  const exportsInfo = ctx.getCoreExports()
  const cliSpec = ctx.getCliSpec()
  const tokenCatalog = ctx.getCoreTokenCatalog()
  const liveViteVars = extractLiveViteEnvVars(rootDir)

  const requiredRefSet = new Set<string>(REQUIRED_REFERENCE_FILES)
  for (const relFile of ctx.getReferenceFiles()) {
    if (!requiredRefSet.has(relFile)) {
      report(
        relFile,
        `Unexpected extra Reference file "${relFile}" (expected only: ${REQUIRED_REFERENCE_FILES.join(", ")}).`
      )
    }
  }

  const docsByRel = new Map<string, MarkdownDocument>()
  for (const relFile of REQUIRED_REFERENCE_FILES) {
    const doc = ctx.getDoc(relFile)
    if (!doc) {
      report(relFile, `Missing required Reference file "${relFile}".`)
      continue
    }
    docsByRel.set(relFile, doc)
  }

  const exportsDoc = docsByRel.get("docs/reference/package-exports.md")
  if (exportsDoc) checkPackageExports(exportsDoc, exportsInfo, report)

  const presetsDoc = docsByRel.get("docs/reference/presets.md")
  if (presetsDoc) {
    checkPresets(presetsDoc, rootDir, exportsInfo, tokenCatalog, report)
  }

  const cliDoc = docsByRel.get("docs/reference/cli.md")
  if (cliDoc) checkCli(cliDoc, cliSpec, report)

  const hooksDoc = docsByRel.get("docs/reference/html-hooks.md")
  if (hooksDoc) checkHtmlHooks(hooksDoc, tokenCatalog, report)

  const tokensDoc = docsByRel.get("docs/reference/tokens.md")
  if (tokensDoc) checkTokens(tokensDoc, tokenCatalog, report)

  const envDoc = docsByRel.get("docs/reference/environment.md")
  if (envDoc) checkEnvironment(envDoc, liveViteVars, report)

  for (const doc of docsByRel.values()) {
    for (const section of doc.h2Sections) {
      if (!section.codeBlocks.some(isCheckedCodeBlock)) {
        report(
          doc.file,
          `Reference entry "${section.heading.raw}" must include a valid fenced signature code block (tsx, ts, css, json, bash, or sh).`,
          section.heading.line
        )
      }
      if (!sectionHasLearnLink(rootDir, doc, section)) {
        report(
          doc.file,
          `Reference entry "${section.heading.raw}" must contain at least one link to a docs/learn/ heading.`,
          section.heading.line
        )
      }
    }
  }

  return { ok: violations.length === 0, violations }
}
