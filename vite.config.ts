import { existsSync, readdirSync, readFileSync, statSync } from "node:fs"
import { join, resolve } from "node:path"
import { cloudflare } from "@cloudflare/vite-plugin"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig, type Plugin } from "vite"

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

export default defineConfig({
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
  plugins: [react(), tailwindcss(), legalNoticesPlugin(), cloudflare()],
  resolve: { alias: { "@": resolve(import.meta.dirname, "./src") } },
})
