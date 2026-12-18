import { build } from "esbuild"
import { chmodSync, mkdirSync, statSync } from "node:fs"
import { join, resolve } from "node:path"

const coreRoot = resolve(import.meta.dirname, "..")
const entry = join(coreRoot, "src/cli.mjs")
const outDir = join(coreRoot, "dist")
const outfile = join(outDir, "cli.mjs")

mkdirSync(outDir, { recursive: true })

await build({
  entryPoints: [entry],
  outfile,
  bundle: true,
  format: "esm",
  platform: "node",
  target: "node20",
  minify: true,
  banner: {
    js: "#!/usr/bin/env node",
  },
  legalComments: "none",
})

chmodSync(outfile, 0o755)
const { size } = statSync(outfile)
console.log(`Built dist/cli.mjs (${(size / 1024).toFixed(1)} KB)`)
