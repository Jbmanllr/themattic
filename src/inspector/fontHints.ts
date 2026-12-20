import type { Tokens } from "@themattic/theme"
import {
  FONT_TOKEN_KEYS,
  matchFontCatalogEntry,
  parseFontStack,
} from "../fontCatalog.ts"

export type FontPackageHint = {
  family: string
  pkg: string
  imports: readonly string[]
}

export type FontInstallHints = {
  packages: FontPackageHint[]
  unlistedFamilies: string[]
  systemOnly: boolean
  installCommand: string
  cssImports: string
}

const systemAndGenericFamilies = new Set([
  "sans-serif",
  "serif",
  "monospace",
  "cursive",
  "fantasy",
  "system-ui",
  "ui-sans-serif",
  "ui-serif",
  "ui-monospace",
  "ui-rounded",
  "emoji",
  "math",
  "fangsong",
  "-apple-system",
  "blinkmacsystemfont",
  "segoe ui",
  "roboto",
  "helvetica neue",
  "helvetica",
  "arial",
  "noto sans",
  "apple color emoji",
  "segoe ui emoji",
  "segoe ui symbol",
  "noto color emoji",
  "georgia",
  "cambria",
  "times new roman",
  "times",
  "sfmono-regular",
  "sfmono regular",
  "sf pro",
  "sf pro text",
  "sf pro display",
  "menlo",
  "monaco",
  "consolas",
  "liberation mono",
  "courier new",
  "courier",
  "inherit",
  "initial",
])

export function deriveFontInstallHints(tokens: Tokens): FontInstallHints {
  const packages: FontPackageHint[] = []
  const seenPackages = new Set<string>()
  const unlistedFamilies: string[] = []
  const seenUnlisted = new Set<string>()

  for (const key of FONT_TOKEN_KEYS) {
    const parts = parseFontStack(tokens[key])
    for (const family of parts) {
      const lower = family.toLowerCase()
      // Once a stack hits a guaranteed OS/generic system font (e.g.
      // `system-ui, -apple-system, "Inter Variable", sans-serif` in Liquid),
      // any trailing webfont fallback is unused.
      if (systemAndGenericFamilies.has(lower)) break
      const match = matchFontCatalogEntry(family)
      if (match) {
        if (!seenPackages.has(match.pkg)) {
          seenPackages.add(match.pkg)
          packages.push({
            family: match.label,
            pkg: match.pkg,
            imports: match.imports,
          })
        }
      } else if (!seenUnlisted.has(lower)) {
        seenUnlisted.add(lower)
        unlistedFamilies.push(family)
      }
    }
  }

  const systemOnly = packages.length === 0 && unlistedFamilies.length === 0
  const installCommand =
    packages.length > 0
      ? `pnpm add ${packages.map((p) => p.pkg).join(" ")}`
      : ""
  const cssImports = packages.flatMap((p) => p.imports).join("\n")

  return {
    packages,
    unlistedFamilies,
    systemOnly,
    installCommand,
    cssImports,
  }
}
