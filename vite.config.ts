import { existsSync, readdirSync, readFileSync, statSync } from "node:fs"
import type { ServerResponse } from "node:http"
import { join, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { cloudflare } from "@cloudflare/vite-plugin"
import tailwindcss from "@tailwindcss/vite"
import { themeCatalogSchema } from "@themattic/theme"
import react from "@vitejs/plugin-react"
import { defineConfig, loadEnv, type Plugin } from "vite"
import { HTML_ENTRIES } from "./scripts/lib.ts"
import { FONT_TOKEN_KEYS } from "./src/fontCatalog.ts"

function sendPlainText(res: ServerResponse, filePath: string) {
  res.statusCode = 200
  res.setHeader("Content-Type", "text/plain; charset=utf-8")
  res.setHeader("Cache-Control", "public, max-age=0, must-revalidate")
  res.end(readFileSync(filePath, "utf8"))
}

function legalNoticesPlugin(): Plugin {
  const rootDir = import.meta.dirname
  const noticePath = resolve(rootDir, "NOTICE")
  const licensesDir = resolve(rootDir, "LICENSES")

  return {
    name: "themattic-legal-notices",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const pathname = (req.url ?? "").split("?")[0]
        if (pathname === "/NOTICE") {
          sendPlainText(res, noticePath)
          return
        }
        if (pathname.startsWith("/LICENSES/")) {
          const rawName = pathname.slice("/LICENSES/".length)
          let name: string
          try {
            name = decodeURIComponent(rawName)
          } catch {
            next()
            return
          }
          if (
            !name ||
            name.includes("/") ||
            name.includes("\\") ||
            name.includes("..")
          ) {
            next()
            return
          }
          const filePath = join(licensesDir, name)
          if (existsSync(filePath) && statSync(filePath).isFile()) {
            sendPlainText(res, filePath)
            return
          }
        }
        next()
      })
    },
    generateBundle() {
      if (this.environment && this.environment.name !== "client") return
      this.emitFile({
        type: "asset",
        fileName: "NOTICE",
        source: readFileSync(noticePath, "utf8"),
      })
      for (const file of readdirSync(licensesDir).sort()) {
        const filePath = join(licensesDir, file)
        if (!statSync(filePath).isFile()) continue
        this.emitFile({
          type: "asset",
          fileName: `LICENSES/${file}`,
          source: readFileSync(filePath, "utf8"),
        })
      }
    },
  }
}

function parseCatalogFile(filePath: string) {
  return themeCatalogSchema.parse(JSON.parse(readFileSync(filePath, "utf8")))
}

function themeBootstrapPlugin(): Plugin {
  const bootstrapId = "virtual:themattic-bootstrap"
  const resolvedBootstrapId = "\0" + bootstrapId
  const palettesId = "virtual:themattic-palettes"
  const resolvedPalettesId = "\0" + palettesId
  const rootDir = import.meta.dirname
  const themesPath = resolve(rootDir, "src/generated/themes.json")
  const collectionPath = resolve(rootDir, "src/generated/collection.json")
  const palettesPath = fileURLToPath(
    import.meta.resolve("@themattic/theme/palettes.json")
  )

  return {
    name: "themattic-theme-bootstrap",
    resolveId(id) {
      if (id === bootstrapId) return resolvedBootstrapId
      if (id === palettesId) return resolvedPalettesId
      return null
    },
    load(id) {
      if (id === resolvedPalettesId) {
        this.addWatchFile(palettesPath)
        return `export default ${JSON.stringify(parseCatalogFile(palettesPath))};`
      }
      if (id !== resolvedBootstrapId) return null
      this.addWatchFile(themesPath)
      this.addWatchFile(collectionPath)
      this.addWatchFile(palettesPath)
      const themes = parseCatalogFile(themesPath)
      const palettes = parseCatalogFile(palettesPath)
      const rawCollection: unknown = JSON.parse(
        readFileSync(collectionPath, "utf8")
      )
      if (
        typeof rawCollection !== "object" ||
        rawCollection === null ||
        Array.isArray(rawCollection)
      ) {
        throw new Error(
          `Expected JSON object in ${collectionPath} for featuredThemeNames`
        )
      }
      const featuredThemeNames = Object.keys(rawCollection)
      const themeNames = Object.keys(themes)
      const defaultThemeName = Object.hasOwn(themes, "Linear")
        ? "Linear"
        : (themeNames[0] ?? "Linear")
      const defaultTheme = themes[defaultThemeName]
      const paletteNames = Object.keys(palettes)
      const typefaces = Array.from(
        new Set(
          Object.values(themes)
            .flatMap(({ light }) => FONT_TOKEN_KEYS.map((key) => light[key]))
            .filter((v): v is string => Boolean(v && !v.startsWith("var(")))
        )
      )
      return [
        `export const defaultThemeName = ${JSON.stringify(defaultThemeName)};`,
        `export const defaultTheme = ${JSON.stringify(defaultTheme)};`,
        `export const themeNames = ${JSON.stringify(themeNames)};`,
        `export const featuredThemeNames = ${JSON.stringify(featuredThemeNames)};`,
        `export const paletteNames = ${JSON.stringify(paletteNames)};`,
        `export const typefaces = ${JSON.stringify(typefaces)};`,
      ].join("\n")
    },
  }
}

function ogMetadataPlugin(siteUrl: string): Plugin {
  const origin = siteUrl.trim().replace(/\/+$/, "")
  const ogUrl = origin ? `${origin}/` : "/"
  const ogImage = origin ? `${origin}/og-image.png` : "/og-image.png"

  return {
    name: "themattic-og-metadata",
    transformIndexHtml(html) {
      return html
        .replaceAll("__THEMATTIC_OG_URL__", ogUrl)
        .replaceAll("__THEMATTIC_OG_IMAGE__", ogImage)
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, import.meta.dirname, "VITE_")
  const siteUrl = env.VITE_SITE_URL ?? ""

  return {
    base: "/",
    environments: {
      client: {
        build: {
          license: { fileName: "dependencies.md" },
          rolldownOptions: {
            input: [...HTML_ENTRIES],
          },
        },
      },
    },
    plugins: [
      react(),
      tailwindcss(),
      themeBootstrapPlugin(),
      ogMetadataPlugin(siteUrl),
      legalNoticesPlugin(),
      cloudflare(),
    ],
    resolve: { alias: { "@": resolve(import.meta.dirname, "./src") } },
  }
})
