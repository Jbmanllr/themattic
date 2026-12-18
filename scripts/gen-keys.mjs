import {
  arc,
  bars,
  dots,
  frost,
  glass,
  glassScope,
  gradientBars,
  paintTargets,
} from "@themattic/theme"
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { parseArgs } from "node:util"

const { values: flags } = parseArgs({
  options: { check: { type: "boolean", default: false } },
})

const repoRoot = resolve(import.meta.dirname, "..")
const rulesPath = join(repoRoot, "packages/core/rules.json")
const coreCssPath = join(repoRoot, "packages/core/core.css")
const overviewCssPath = join(repoRoot, "src/overview.css")
const motifsCssPath = join(repoRoot, "src/motifs.css")
const outPath = join(repoRoot, "src/generated/keys.json")

const finishValues = [
  dots,
  arc,
  glass,
  bars,
  gradientBars,
  ...Object.values(frost),
].join("\n")

const glassFrostValues = paintTargets
  .map((target) => glassScope(target)?.frost ?? "")
  .join("\n")

const corpus = [
  readFileSync(rulesPath, "utf8"),
  readFileSync(coreCssPath, "utf8"),
  finishValues,
  glassFrostValues,
  readFileSync(overviewCssPath, "utf8"),
  readFileSync(motifsCssPath, "utf8"),
].join("\n")

const keys = [...new Set(corpus.match(/--tm-[\w-]+/g) ?? [])]
  .filter((key) => !key.startsWith("--tm-zone-"))
  .map((key) => key.slice(2))
  .sort()

const output = JSON.stringify(keys)

if (flags.check) {
  if (!existsSync(outPath) || readFileSync(outPath, "utf8") !== output) {
    console.error("Studio key catalog is out of date:", outPath)
    process.exit(1)
  }
  console.log(keys.length, "keys (check passed)")
} else {
  mkdirSync(dirname(outPath), { recursive: true })
  writeFileSync(outPath, output)
  console.log(keys.length, "keys")
}
