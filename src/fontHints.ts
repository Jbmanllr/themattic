import type { Tokens } from "@themattic/theme"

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

const fontsourceCatalog: readonly {
  pattern: RegExp
  hint: FontPackageHint
}[] = [
  {
    pattern: /^inter(?:\s+variable)?$/i,
    hint: {
      family: "Inter",
      pkg: "@fontsource-variable/inter",
      imports: ['@import "@fontsource-variable/inter";'],
    },
  },
  {
    pattern: /^geist(?:\s+variable)?$/i,
    hint: {
      family: "Geist",
      pkg: "@fontsource-variable/geist",
      imports: ['@import "@fontsource-variable/geist";'],
    },
  },
  {
    pattern: /^jetbrains\s+mono(?:\s+variable)?$/i,
    hint: {
      family: "JetBrains Mono",
      pkg: "@fontsource-variable/jetbrains-mono",
      imports: ['@import "@fontsource-variable/jetbrains-mono";'],
    },
  },
  {
    pattern: /^source\s+serif\s+4(?:\s+variable)?$/i,
    hint: {
      family: "Source Serif 4",
      pkg: "@fontsource-variable/source-serif-4",
      imports: ['@import "@fontsource-variable/source-serif-4";'],
    },
  },
  {
    pattern: /^space\s+grotesk(?:\s+variable)?$/i,
    hint: {
      family: "Space Grotesk",
      pkg: "@fontsource-variable/space-grotesk",
      imports: ['@import "@fontsource-variable/space-grotesk";'],
    },
  },
  {
    pattern: /^newsreader(?:\s+variable)?$/i,
    hint: {
      family: "Newsreader",
      pkg: "@fontsource-variable/newsreader",
      imports: ['@import "@fontsource-variable/newsreader";'],
    },
  },
  {
    pattern: /^source\s+sans\s+3(?:\s+variable)?$/i,
    hint: {
      family: "Source Sans 3",
      pkg: "@fontsource-variable/source-sans-3",
      imports: ['@import "@fontsource-variable/source-sans-3";'],
    },
  },
  {
    pattern: /^archivo(?:\s+variable)?$/i,
    hint: {
      family: "Archivo",
      pkg: "@fontsource-variable/archivo",
      imports: ['@import "@fontsource-variable/archivo";'],
    },
  },
  {
    pattern: /^nunito(?:\s+variable)?$/i,
    hint: {
      family: "Nunito",
      pkg: "@fontsource-variable/nunito",
      imports: ['@import "@fontsource-variable/nunito";'],
    },
  },
  {
    pattern: /^barlow\s+condensed$/i,
    hint: {
      family: "Barlow Condensed",
      pkg: "@fontsource/barlow-condensed",
      imports: [
        '@import "@fontsource/barlow-condensed/600.css";',
        '@import "@fontsource/barlow-condensed/700.css";',
        '@import "@fontsource/barlow-condensed/800.css";',
      ],
    },
  },
  {
    pattern: /^barlow$/i,
    hint: {
      family: "Barlow",
      pkg: "@fontsource/barlow",
      imports: [
        '@import "@fontsource/barlow/400.css";',
        '@import "@fontsource/barlow/500.css";',
        '@import "@fontsource/barlow/600.css";',
        '@import "@fontsource/barlow/700.css";',
      ],
    },
  },
  {
    pattern: /^ibm\s+plex\s+mono$/i,
    hint: {
      family: "IBM Plex Mono",
      pkg: "@fontsource/ibm-plex-mono",
      imports: [
        '@import "@fontsource/ibm-plex-mono/400.css";',
        '@import "@fontsource/ibm-plex-mono/500.css";',
        '@import "@fontsource/ibm-plex-mono/600.css";',
        '@import "@fontsource/ibm-plex-mono/700.css";',
      ],
    },
  },
  {
    pattern: /^josefin\s+sans$/i,
    hint: {
      family: "Josefin Sans",
      pkg: "@fontsource/josefin-sans",
      imports: [
        '@import "@fontsource/josefin-sans/400.css";',
        '@import "@fontsource/josefin-sans/500.css";',
        '@import "@fontsource/josefin-sans/600.css";',
        '@import "@fontsource/josefin-sans/700.css";',
      ],
    },
  },
  {
    pattern: /^jersey\s+10$/i,
    hint: {
      family: "Jersey 10",
      pkg: "@fontsource/jersey-10",
      imports: ['@import "@fontsource/jersey-10/400.css";'],
    },
  },
]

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

const fontTokenKeys = [
  "font-sans",
  "font-serif",
  "font-mono",
  "tm-heading-font",
  "tm-action-font",
] as const

export function deriveFontInstallHints(tokens: Tokens): FontInstallHints {
  const packages: FontPackageHint[] = []
  const seenPackages = new Set<string>()
  const unlistedFamilies: string[] = []
  const seenUnlisted = new Set<string>()

  for (const key of fontTokenKeys) {
    const raw = tokens[key]?.trim()
    if (
      !raw ||
      raw.startsWith("var(") ||
      raw === "initial" ||
      raw === "inherit"
    )
      continue
    const parts = raw
      .split(",")
      .map((s) => s.trim().replace(/^['"]|['"]$/g, ""))
      .filter(Boolean)

    for (const family of parts) {
      const lower = family.toLowerCase()
      // Once a stack hits a guaranteed OS/generic system font (e.g.
      // `system-ui, -apple-system, "Inter Variable", sans-serif` in Liquid),
      // any trailing webfont fallback is unused.
      if (systemAndGenericFamilies.has(lower)) break
      const match = fontsourceCatalog.find(({ pattern }) =>
        pattern.test(family)
      )
      if (match) {
        if (!seenPackages.has(match.hint.pkg)) {
          seenPackages.add(match.hint.pkg)
          packages.push(match.hint)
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
