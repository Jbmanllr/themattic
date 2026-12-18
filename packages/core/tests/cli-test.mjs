import {
  mkdtempSync,
  readFileSync as read,
  writeFileSync as write,
  copyFileSync as cp,
  existsSync,
  mkdirSync,
} from "node:fs"
import { join, resolve } from "node:path"
import { tmpdir } from "node:os"
import { spawnSync } from "node:child_process"
import assert from "node:assert/strict"

const coreRoot = resolve(import.meta.dirname, "..")
const cliPath = join(coreRoot, "sync.mjs")
const stockDir = join(coreRoot, "stock")
const dir = mkdtempSync(join(tmpdir(), "tm-integration-"))
const src = join(dir, "in"),
  out = join(dir, "out")
mkdirSync(src)
function run(...args) {
  return spawnSync(
    process.execPath,
    [cliPath, "sync", "--from", src, "--out", out, ...args],
    { encoding: "utf8" }
  )
}
const original = read(join(stockDir, "button.tsx"), "utf8")
const user =
  '\nconst demo = <Button className="h-8 rounded-lg hover:bg-primary/80" />\n'
const button = join(src, "button.tsx")
write(button, original + user)
cp(join(stockDir, "card.tsx"), join(src, "card.tsx"))
write(join(src, "user.tsx"), user)
assert.equal(run("--check").status, 1)
assert.ok(!existsSync(out))
assert.equal(run().status, 0)
assert.ok(read(join(out, "button.tsx"), "utf8").endsWith(user))
assert.ok(read(join(out, "user.tsx"), "utf8").endsWith(user))
assert.equal(read(button, "utf8"), original + user)
assert.match(run().stdout, /0 written/)
assert.equal(run("--check").status, 0)
write(button, original.replace("hover:bg-primary/80", "hover:bg-rose-900"))
write(join(src, "add.tsx"), user)
assert.equal(run("--replace").status, 1)
assert.ok(!existsSync(join(out, "add.tsx")))
write(button, original)
write(join(out, "card.tsx"), user)
assert.equal(run("--replace").status, 1)
assert.equal(read(join(out, "card.tsx"), "utf8"), user)
console.log(
  "PASS CLI: dry run, exact class lists, unknown files, local JSX, unchanged input, idempotency, drift, protected output"
)
