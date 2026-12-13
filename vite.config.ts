import { readFileSync, readdirSync } from "node:fs"
import { resolve } from "node:path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"
import { viteSingleFile } from "vite-plugin-singlefile"

export default defineConfig({
  build: { license: { fileName: "dependencies.md" } },
  plugins: [
    react(),
    tailwindcss(),
    viteSingleFile(),
    {
      name: "embed-notices",
      apply: "build",
      enforce: "post",
      generateBundle: {
        order: "post",
        handler(_, bundle) {
          const index = bundle["index.html"]
          const dependencies = bundle["dependencies.md"]
          if (index?.type !== "asset" || dependencies?.type !== "asset")
            throw new Error("Missing HTML or license output")
          const notices = [
            "NOTICE",
            ...readdirSync("LICENSES").map((name) => "LICENSES/" + name),
          ]
            .map((path) => readFileSync(path, "utf8"))
            .concat(String(dependencies.source))
            .join("\n\n")
          const html = String(index.source)
          const end = html.lastIndexOf("</body>")
          if (end < 0) throw new Error("Missing closing body tag")
          index.source =
            html.slice(0, end) +
            '<script type="text/plain" id="licenses">' +
            notices.replace(/<\/script/gi, "<\\/script") +
            "</script>\n" +
            html.slice(end)
          delete bundle["dependencies.md"]
        },
      },
    },
  ],
  resolve: {
    alias: { "@": resolve(import.meta.dirname, "./src") },
  },
})
