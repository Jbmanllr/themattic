import { existsSync, readdirSync, readFileSync, statSync } from "node:fs"
import { createRequire } from "node:module"
import { join, resolve } from "node:path"
import { cloudflare } from "@cloudflare/vite-plugin"
import tailwindcss from "@tailwindcss/vite"
import { themeSchema } from "@themattic/theme"
import react from "@vitejs/plugin-react"
import { defineConfig, loadEnv, type Plugin } from "vite"
import { z } from "zod"

const themeCatalogSchema = z.record(z.string(), themeSchema)
const require = createRequire(import.meta.url)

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
          res.statusCode = 200
          res.setHeader("Content-Type", "text/plain; charset=utf-8")
          res.setHeader("Cache-Control", "public, max-age=0, must-revalidate")
          res.end(readFileSync(noticePath, "utf8"))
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
            res.statusCode = 200
            res.setHeader("Content-Type", "text/plain; charset=utf-8")
            res.setHeader("Cache-Control", "public, max-age=0, must-revalidate")
            res.end(readFileSync(filePath, "utf8"))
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

function themeBootstrapPlugin(): Plugin {
  const bootstrapId = "virtual:themattic-bootstrap"
  const resolvedBootstrapId = "\0" + bootstrapId
  const palettesId = "virtual:themattic-palettes"
  const resolvedPalettesId = "\0" + palettesId
  const rootDir = import.meta.dirname
  const themesPath = resolve(rootDir, "src/generated/themes.json")
  const palettesPath = require.resolve("@themattic/theme/palettes.json")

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
        const palettes = themeCatalogSchema.parse(
          JSON.parse(readFileSync(palettesPath, "utf8"))
        )
        return `export default ${JSON.stringify(palettes)};`
      }
      if (id !== resolvedBootstrapId) return null
      this.addWatchFile(themesPath)
      this.addWatchFile(palettesPath)
      const themes = themeCatalogSchema.parse(
        JSON.parse(readFileSync(themesPath, "utf8"))
      )
      const palettes = themeCatalogSchema.parse(
        JSON.parse(readFileSync(palettesPath, "utf8"))
      )
      const themeNames = Object.keys(themes)
      const defaultThemeName = Object.hasOwn(themes, "Linear")
        ? "Linear"
        : (themeNames[0] ?? "Linear")
      const defaultTheme = themes[defaultThemeName]
      const paletteNames = Object.keys(palettes)
      const typefaces = Array.from(
        new Set(
          Object.values(themes)
            .flatMap(({ light }) => [
              light["font-sans"],
              light["font-serif"],
              light["font-mono"],
              light["tm-heading-font"],
              light["tm-action-font"],
            ])
            .filter((v): v is string => Boolean(v && !v.startsWith("var(")))
        )
      )
      return [
        `export const defaultThemeName = ${JSON.stringify(defaultThemeName)};`,
        `export const defaultTheme = ${JSON.stringify(defaultTheme)};`,
        `export const themeNames = ${JSON.stringify(themeNames)};`,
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
  const siteUrl = env.VITE_SITE_URL ?? process.env.VITE_SITE_URL ?? ""

  return {
    base: "/",
    environments: {
      client: {
        build: {
          license: { fileName: "dependencies.md" },
          rolldownOptions: {
            input: ["index.html", "preview.html", "consumer.html"],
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
