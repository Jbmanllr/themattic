import {
  finishValues,
  glassScope,
  paintTargets,
  studioOnlyTokens,
} from "@themattic/theme"
import { readFileSync } from "node:fs"
import { join, resolve } from "node:path"
import { parseArgs } from "node:util"
import { writeOrCheckOutputs } from "../packages/core/gen/io.mjs"

const repoRoot = resolve(import.meta.dirname, "..")

const { values: flags } = parseArgs({
  options: { check: { type: "boolean", default: false } },
})

const glassFrostValues = paintTargets
  .map((target) => glassScope(target)?.frost ?? "")
  .join("\n")

const corpus = [
  readFileSync(join(repoRoot, "packages/core/rules.json"), "utf8"),
  readFileSync(join(repoRoot, "packages/core/core.css"), "utf8"),
  finishValues.join("\n"),
  glassFrostValues,
].join("\n")

const keys = [
  ...new Set([
    ...(corpus.match(/--tm-[\w-]+/g) ?? []).map((key) => key.slice(2)),
    ...studioOnlyTokens,
  ]),
]
  .filter((key) => !key.startsWith("tm-zone-"))
  .sort()

const io = writeOrCheckOutputs(
  [[join(repoRoot, "src/generated/keys.json"), JSON.stringify(keys)]],
  {
    check: flags.check,
    label: "Studio key catalog",
  }
)

if (!io.ok) {
  console.error(io.report)
  process.exitCode = 1
} else {
  console.log(
    flags.check ? `${keys.length} keys (check passed)` : `${keys.length} keys`
  )
}
