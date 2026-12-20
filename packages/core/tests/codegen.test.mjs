import { describe, it } from "node:test"
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import { parse } from "@babel/parser"
import {
  EXTRA_ZONE_ROLES,
  foundation,
  isZoneToken,
  resolvePreset,
  zoneRoleNames,
  zones,
} from "@themattic/theme"
import {
  serializeConsumerThemeCss,
  studioOnlyTokens,
} from "@themattic/theme/export"
import { palettes } from "@themattic/theme/palettes"
import { atomicWriteFile, writeOrCheckOutputs } from "../gen/io.mjs"
import { runPrepare } from "../gen/prepare.mjs"
import { cssSpacing, cssTimes, twSpacing, twTimes } from "../gen/spacing.mjs"
import { expandPalette } from "../gen/theme-kit.mjs"
import { runThemes, validateEmittedThemes } from "../gen/themes.mjs"

const coreRoot = resolve(import.meta.dirname, "..")
const realPkg = JSON.parse(readFileSync(join(coreRoot, "package.json"), "utf8"))
const realUpstream = JSON.parse(
  readFileSync(join(coreRoot, "gen/upstream.json"), "utf8")
)
const generatedThemeFiles = readdirSync(join(coreRoot, "themes"))
  .filter((file) => file.endsWith(".css"))
  .sort()

/**
 * @template T
 * @param {(dir: string) => T} fn
 * @returns {T}
 */
function withTempDir(fn) {
  const dir = mkdtempSync(join(tmpdir(), "tm-codegen-test-"))
  try {
    return fn(dir)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

describe("Codegen I/O harness (io.mjs)", () => {
  it("writes files atomically, creates missing parent directories, and leaves no temp siblings", () => {
    withTempDir((dir) => {
      const target = join(dir, "nested/output.css")
      atomicWriteFile(target, ":root { --a: 1; }\n")
      assert.equal(readFileSync(target, "utf8"), ":root { --a: 1; }\n")

      // Overwrite existing file cleanly
      atomicWriteFile(target, ":root { --a: 2; }\n")
      assert.equal(readFileSync(target, "utf8"), ":root { --a: 2; }\n")
      assert.deepEqual(readdirSync(join(dir, "nested")), ["output.css"])
    })
  })

  it("reports missing, drifted, and stale files on --check and prunes stale files on write", () => {
    withTempDir((dir) => {
      const themesDir = join(dir, "themes")
      const alpha = join(themesDir, "alpha.css")
      const beta = join(themesDir, "beta.css")
      const staleCss = join(themesDir, "obsolete.css")
      const keepTxt = join(themesDir, "README.txt")

      /** @type {Array<[string, string]>} */
      const outputs = [
        [alpha, ":root { --x: 1; }\n"],
        [beta, ":root { --y: 2; }\n"],
      ]

      // 1. Missing files fail check
      const missingRes = writeOrCheckOutputs(outputs, {
        check: true,
        pruneDir: themesDir,
        pruneExt: ".css",
        label: "Test theme files",
      })
      assert.equal(missingRes.ok, false)
      assert.deepEqual(missingRes.missing, [alpha, beta])
      assert.match(missingRes.report, /Test theme files are out of date/)
      assert.match(missingRes.report, /\(missing\)/)

      // 2. Write outputs cleanly
      const writeRes = writeOrCheckOutputs(outputs, {
        check: false,
        pruneDir: themesDir,
        pruneExt: ".css",
        label: "Test theme files",
      })
      assert.equal(writeRes.ok, true)
      assert.deepEqual(writeRes.written, [alpha, beta])
      assert.deepEqual(writeRes.pruned, [])

      // 3. Clean check passes
      const cleanRes = writeOrCheckOutputs(outputs, {
        check: true,
        pruneDir: themesDir,
        pruneExt: ".css",
        label: "Test theme files",
      })
      assert.equal(cleanRes.ok, true)
      assert.equal(cleanRes.report, "")

      // 4. Introduce drift and a stale .css file alongside an unrelated .txt file
      writeFileSync(beta, ":root { --y: drifted; }\n")
      writeFileSync(staleCss, ":root {}\n")
      writeFileSync(keepTxt, "unrelated\n")

      const driftRes = writeOrCheckOutputs(outputs, {
        check: true,
        pruneDir: themesDir,
        pruneExt: ".css",
        label: "Test theme files",
      })
      assert.equal(driftRes.ok, false)
      assert.deepEqual(driftRes.missing, [])
      assert.deepEqual(driftRes.drifted, [beta])
      assert.deepEqual(driftRes.stale, [staleCss])
      assert.match(driftRes.report, /beta\.css \(drifted\)/)
      assert.match(driftRes.report, /obsolete\.css \(stale\)/)

      // 5. Write mode repairs drift and prunes only matching stale extension
      const repairRes = writeOrCheckOutputs(outputs, {
        check: false,
        pruneDir: themesDir,
        pruneExt: ".css",
        label: "Test theme files",
      })
      assert.equal(repairRes.ok, true)
      assert.deepEqual(repairRes.pruned, [staleCss])
      assert.equal(existsSync(staleCss), false)
      assert.equal(existsSync(keepTxt), true)
      assert.equal(readFileSync(beta, "utf8"), ":root { --y: 2; }\n")
    })
  })

  it("rejects duplicate and case-colliding destination paths in outputs", () => {
    withTempDir((dir) => {
      const file = join(dir, "dup.css")
      assert.throws(
        () =>
          writeOrCheckOutputs(
            [
              [file, "a"],
              [join(dir, "./dup.css"), "b"],
            ],
            { check: true }
          ),
        /Duplicate generated output path/
      )
      assert.throws(
        () =>
          writeOrCheckOutputs(
            [
              [join(dir, "foo.css"), "a"],
              [join(dir, "Foo.css"), "b"],
            ],
            { check: true }
          ),
        /Case-colliding generated output paths/
      )
    })
  })

  it("replaces wrong-cased stale files before writing canonical-cased outputs without deleting them", () => {
    withTempDir((dir) => {
      const themesDir = join(dir, "themes")
      mkdirSync(themesDir, { recursive: true })
      const wrongCase = join(themesDir, "Nova.css")
      const canonical = join(themesDir, "nova.css")
      const content = ":root { --ok: 1; }\n"
      writeFileSync(wrongCase, ":root { --old: 0; }\n")

      const checkBefore = writeOrCheckOutputs([[canonical, content]], {
        check: true,
        pruneDir: themesDir,
        pruneExt: ".css",
      })
      assert.equal(checkBefore.ok, false)
      assert.deepEqual(checkBefore.stale, [wrongCase])

      const writeRes = writeOrCheckOutputs([[canonical, content]], {
        check: false,
        pruneDir: themesDir,
        pruneExt: ".css",
      })
      assert.equal(writeRes.ok, true)
      assert.deepEqual(writeRes.pruned, [wrongCase])
      assert.deepEqual(readdirSync(themesDir), ["nova.css"])
      assert.equal(readFileSync(canonical, "utf8"), content)

      const checkAfter = writeOrCheckOutputs([[canonical, content]], {
        check: true,
        pruneDir: themesDir,
        pruneExt: ".css",
      })
      assert.equal(checkAfter.ok, true)
    })
  })

  it("executes CLI entry guards reliably through symlinks and skips auto-run on import without argv[1]", () => {
    withTempDir((dir) => {
      const realPrepare = join(coreRoot, "gen/prepare.mjs")
      const realThemes = join(coreRoot, "gen/themes.mjs")
      const linkedPrepare = join(dir, "prepare-link.mjs")
      const linkedThemes = join(dir, "themes-link.mjs")
      symlinkSync(realPrepare, linkedPrepare)
      symlinkSync(realThemes, linkedThemes)

      const evalImport = spawnSync(
        process.execPath,
        [
          "--input-type=module",
          "-e",
          `await import(${JSON.stringify(pathToFileURL(realPrepare).href)})`,
        ],
        { encoding: "utf8" }
      )
      assert.equal(evalImport.status, 0, evalImport.stderr)
      assert.equal(evalImport.stdout.trim(), "")

      const prepRes = spawnSync(process.execPath, [linkedPrepare, "--check"], {
        encoding: "utf8",
      })
      assert.equal(prepRes.status, 0, prepRes.stderr)
      assert.match(prepRes.stdout, /\d+ files \(check passed\)/)

      const themesRes = spawnSync(process.execPath, [linkedThemes, "--check"], {
        encoding: "utf8",
      })
      assert.equal(themesRes.status, 0, themesRes.stderr)
      assert.match(
        themesRes.stdout,
        new RegExp(`\\b${generatedThemeFiles.length} themes \\(check passed\\)`)
      )
    })
  })
})

describe("Core prepare contracts (prepare.mjs)", () => {
  it("validates gen/upstream.json against package.json devDependencies.shadcn", () => {
    const runWithConfigs = (upstreamObj, pkgObj) =>
      withTempDir((dir) => {
        mkdirSync(join(dir, "gen"), { recursive: true })
        writeFileSync(join(dir, "package.json"), JSON.stringify(pkgObj))
        writeFileSync(
          join(dir, "gen/upstream.json"),
          JSON.stringify(upstreamObj)
        )
        runPrepare({ coreRoot: dir, check: true })
      })

    const mismatchedPkg = {
      ...realPkg,
      devDependencies: { ...realPkg.devDependencies, shadcn: "9.9.9" },
    }
    assert.throws(
      () => runWithConfigs(realUpstream, mismatchedPkg),
      /does not match package\.json devDependencies\.shadcn/
    )

    assert.throws(
      () => runWithConfigs({ ...realUpstream, commit: "not-a-sha" }, realPkg),
      /40-char lowercase SHA/
    )

    assert.throws(
      () => runWithConfigs({ ...realUpstream, date: "12/17/2026" }, realPkg),
      /YYYY-MM-DD/
    )

    assert.throws(
      () =>
        runWithConfigs(
          { ...realUpstream, config: { ...realUpstream.config, rsc: "false" } },
          realPkg
        ),
      /config\.rsc: expected boolean/
    )
  })

  it("checks the real repository cleanly and writes/verifies an isolated coreRoot", () => {
    const checkResult = runPrepare({ coreRoot, check: true })
    assert.equal(checkResult.ok, true)
    assert.ok(checkResult.fileCount > 0)

    withTempDir((dir) => {
      mkdirSync(join(dir, "gen"), { recursive: true })
      cpSync(join(coreRoot, "package.json"), join(dir, "package.json"))
      cpSync(
        join(coreRoot, "gen/upstream.json"),
        join(dir, "gen/upstream.json")
      )
      cpSync(join(coreRoot, "stock"), join(dir, "stock"), { recursive: true })

      const written = runPrepare({ coreRoot: dir, check: false })
      assert.equal(written.ok, true)
      assert.equal(written.fileCount, checkResult.fileCount)

      const cleanCheck = runPrepare({ coreRoot: dir, check: true })
      assert.equal(cleanCheck.ok, true)

      // Drift detection on modified core.css
      writeFileSync(join(dir, "core.css"), "/* drifted */\n")
      const drifted = runPrepare({ coreRoot: dir, check: true })
      assert.equal(drifted.ok, false)
      assert.equal(drifted.drifted.length, 1)
    })
  })

  it("rejects gen/upstream.json ignored components that also exist in stock/", () => {
    withTempDir((dir) => {
      mkdirSync(join(dir, "gen"), { recursive: true })
      mkdirSync(join(dir, "stock"), { recursive: true })
      writeFileSync(join(dir, "package.json"), JSON.stringify(realPkg))
      writeFileSync(
        join(dir, "gen/upstream.json"),
        JSON.stringify({
          ...realUpstream,
          ignored: {
            ...realUpstream.ignored,
            button: "Conflicting ignored rationale",
          },
        })
      )
      cpSync(join(coreRoot, "stock/button.tsx"), join(dir, "stock/button.tsx"))
      assert.throws(
        () => runPrepare({ coreRoot: dir, check: true }),
        /ignored components also exist in stock\/: button/
      )
    })
  })
})

describe("Theme generation contracts (themes.mjs)", () => {
  const validTuple = Array.from({ length: 14 }, (_, i) => `${i}px`)
  const validEntry = {
    input: validTuple,
    button: [validTuple, validTuple, validTuple, validTuple],
    select: [validTuple, validTuple],
    toggle: [validTuple, validTuple],
    card: [validTuple, validTuple],
    switch: [validTuple, validTuple],
    thumb: [validTuple, validTuple],
  }

  it("validates chromium-theme-matrix.json tuple shapes before positional indexing", () => {
    const runWithMatrix = (matrixObj) =>
      withTempDir((dir) => {
        mkdirSync(join(dir, "reference/editor/src/theme"), { recursive: true })
        writeFileSync(
          join(dir, "reference/chromium-theme-matrix.json"),
          JSON.stringify(matrixObj)
        )
        writeFileSync(
          join(dir, "reference/editor/src/theme/measures.json"),
          "{}"
        )
        runThemes({ coreRoot: dir, check: true })
      })

    assert.throws(
      () =>
        runWithMatrix({
          Sample: {
            ...validEntry,
            button: [validTuple, validTuple],
          },
        }),
      /Sample\.button.*at least 4/
    )

    assert.throws(
      () =>
        runWithMatrix({
          Sample: {
            ...validEntry,
            input: ["1px", "2px"],
          },
        }),
      /Sample\.input.*14-string tuple/
    )

    assert.throws(
      () =>
        runWithMatrix({
          Sample: {
            ...validEntry,
            card: [validTuple, [...validTuple.slice(0, 13), 42]],
          },
        }),
      /Sample\.card\[1\].*14-string tuple/
    )
  })

  it("fails closed on malformed measures.json, invalid .dark blocks, and non-finite card-steps divisions", () => {
    const validTokenCss = [
      ":root {",
      "  --spacing: 0.25rem;",
      "  --background: #ffffff;",
      "}",
      ".dark {",
      "  --background: #09090b;",
      "}",
      "",
    ].join("\n")

    /**
     * @param {object} opts
     * @param {unknown} [opts.matrix]
     * @param {unknown} [opts.measures]
     * @param {string} [opts.tokenCss]
     */
    const runIsolatedThemes = ({
      matrix = { Sample: validEntry },
      measures = { Sample: { focus: 3, alpha: 50 } },
      tokenCss = validTokenCss,
    }) =>
      withTempDir((dir) => {
        mkdirSync(join(dir, "reference/editor/src/theme"), { recursive: true })
        mkdirSync(join(dir, "reference/tokens-css/tokens"), { recursive: true })
        writeFileSync(
          join(dir, "reference/chromium-theme-matrix.json"),
          JSON.stringify(matrix)
        )
        writeFileSync(
          join(dir, "reference/editor/src/theme/measures.json"),
          JSON.stringify(measures)
        )
        writeFileSync(
          join(dir, "reference/tokens-css/tokens/sample.css"),
          tokenCss
        )
        runThemes({ coreRoot: dir, check: true })
      })

    // Non-object measures.json
    assert.throws(
      () => runIsolatedThemes({ measures: [] }),
      /Invalid measures\.json: expected an object/
    )

    // Missing named measure and missing Nova fallback
    assert.throws(
      () => runIsolatedThemes({ measures: {} }),
      /Invalid measures\.json entry for "Sample \(fallback Nova\)": expected an object/
    )

    // Non-finite focus or alpha
    assert.throws(
      () =>
        runIsolatedThemes({ measures: { Sample: { focus: "3", alpha: 50 } } }),
      /Invalid measures\.json entry for "Sample\.focus": expected a finite number/
    )
    assert.throws(
      () =>
        runIsolatedThemes({ measures: { Sample: { focus: 3, alpha: null } } }),
      /Invalid measures\.json entry for "Sample\.alpha": expected a finite number/
    )

    // Missing or duplicate .dark { blocks
    assert.throws(
      () =>
        runIsolatedThemes({ tokenCss: ":root {\n  --spacing: 0.25rem;\n}\n" }),
      /expected exactly one "\.dark \{" block \(found 0\)/
    )
    assert.throws(
      () =>
        runIsolatedThemes({
          tokenCss: `${validTokenCss}.dark {\n  --foreground: #fff;\n}\n`,
        }),
      /expected exactly one "\.dark \{" block \(found 2\)/
    )

    // Non-finite card-steps / card-steps-sm division
    const badCardTuple = [...validTuple]
    badCardTuple[10] = "auto"
    assert.throws(
      () =>
        runIsolatedThemes({
          matrix: {
            Sample: {
              ...validEntry,
              card: [validTuple, badCardTuple],
            },
          },
        }),
      /Invalid card-steps measurement for "Sample"/
    )
    assert.throws(
      () =>
        runIsolatedThemes({
          matrix: {
            Sample: {
              ...validEntry,
              card: [badCardTuple, validTuple],
            },
          },
        }),
      /Invalid card-steps-sm measurement for "Sample"/
    )
  })

  it("enforces themeSchema, token key safety, CSS value safety, and zero NFD filename collisions", () => {
    const cleanThemes = {
      Sample: {
        light: {
          background: "#ffffff",
          foreground: "#111111",
          "tm-chart-radius": "0",
        },
        dark: { background: "#111111", foreground: "#ffffff" },
      },
    }
    const ok = validateEmittedThemes(cleanThemes, {})
    assert.equal(ok.cssFiles.length, 1)
    assert.equal(ok.cssFiles[0][0], "sample.css")
    assert.equal(
      ok.cssFiles[0][1],
      serializeConsumerThemeCss(resolvePreset(cleanThemes.Sample))
    )
    assert.ok(!ok.cssFiles[0][1].includes("--tm-chart-radius"))

    // Profiled presets route through @themattic/theme's unified resolvePreset
    const sampleCurve = {
      light: {
        control: [-3, 0],
        hover: [-4, 0],
        ink: [20, 0],
        muted: [40, 0],
        border: [-8, 0],
        actionHover: [-6, 0],
        field: [2, 0],
        fieldEdge: [-12, 0],
        fieldHover: [-8, 0],
        active: [-3, 0],
      },
      dark: {
        control: [5, 0],
        hover: [5, 0],
        ink: [90, 0],
        muted: [65, 0],
        border: [8, 0],
        actionHover: [5, 0],
        field: [7, 0],
        fieldEdge: [16, 0],
        fieldHover: [6, 0],
        active: [15, 0],
      },
    }
    const profiled = validateEmittedThemes(cleanThemes, { Sample: sampleCurve })
    assert.equal(
      profiled.cssFiles[0][1],
      serializeConsumerThemeCss(resolvePreset(cleanThemes.Sample, sampleCurve))
    )

    // Reject internal or malformed token keys
    assert.throws(
      () =>
        validateEmittedThemes(
          {
            BadKey: {
              light: { "_tm-leak": "#fff" },
              dark: {},
            },
          },
          {}
        ),
      /Invalid token key "--_tm-leak"/
    )

    // Reject unsafe CSS values (declaration injection, url(), !important)
    assert.throws(
      () =>
        validateEmittedThemes(
          {
            UnsafeVal: {
              light: { background: "#fff; color: red" },
              dark: {},
            },
          },
          {}
        ),
      /Unsafe CSS value/
    )

    // Reject NFD filename collisions (e.g. Écrin vs Ecrin)
    assert.equal(
      validateEmittedThemes(
        { Écrin: { light: { background: "#fff" }, dark: {} } },
        {}
      ).cssFiles[0][0],
      "ecrin.css"
    )
    assert.throws(
      () =>
        validateEmittedThemes(
          {
            Écrin: { light: { background: "#fff" }, dark: {} },
            Ecrin: { light: { background: "#eee" }, dark: {} },
          },
          {}
        ),
      /Theme filename collision.*ecrin\.css/
    )

    // Reject path traversal, empty, whitespace, and non-ASCII theme filenames
    for (const badName of ["../escaped", "", "   ", "foo bar", "ß"]) {
      assert.throws(
        () =>
          validateEmittedThemes(
            { [badName]: { light: { background: "#fff" }, dark: {} } },
            {}
          ),
        /Invalid theme name/,
        `Expected validateEmittedThemes(${JSON.stringify(badName)}) to fail`
      )
    }

    // Reject own "__proto__" token keys before Zod z.record can silently strip them
    const protoTokenTheme = JSON.parse(
      '{"light":{"__proto__":"#fff","background":"#000"},"dark":{}}'
    )
    assert.throws(
      () => validateEmittedThemes({ ProtoBad: protoTokenTheme }, {}),
      /Invalid token key "--__proto__"/
    )

    // Guard Object.prototype lookup on validatedProfiles (e.g. theme named "toString")
    const protoNameResult = validateEmittedThemes(
      {
        toString: {
          light: { background: "#ffffff" },
          dark: { background: "#000000" },
        },
      },
      {}
    )
    assert.equal(protoNameResult.cssFiles.length, 1)
    assert.equal(protoNameResult.cssFiles[0][0], "tostring.css")
  })

  it("rejects duplicate theme names and prunes stale theme sheets on write", () => {
    const checkResult = runThemes({ coreRoot, check: true })
    assert.equal(checkResult.ok, true)
    assert.ok(generatedThemeFiles.length > 0)
    assert.equal(checkResult.themeCount, generatedThemeFiles.length)

    // Duplicate theme name against measured matrix theme ("Nova") fails closed
    assert.throws(
      () =>
        runThemes({
          coreRoot,
          check: true,
          collectionModules: [
            {
              Nova: {
                style: "Duplicate",
                intent: "Should collide with measured Nova",
                light: {},
                dark: {},
              },
            },
          ],
        }),
      /Duplicate theme name "Nova"/
    )

    // Prototype-polluting theme names in collection fail closed
    assert.throws(
      () =>
        runThemes({
          coreRoot,
          check: true,
          collectionModules: [
            /** @type {any} */ ({
              constructor: {
                style: "Bad",
                intent: "Prototype key",
                light: {},
                dark: {},
              },
            }),
          ],
        }),
      /Disallowed theme name "constructor"/
    )

    withTempDir((dir) => {
      const themesDir = join(dir, "themes")
      const metaDir = join(dir, "meta")
      mkdirSync(themesDir, { recursive: true })
      const stalePath = join(themesDir, "stale-theme.css")
      const keepNote = join(themesDir, "notes.txt")
      writeFileSync(stalePath, ":root {}\n")
      writeFileSync(keepNote, "keep\n")

      const writeResult = runThemes({
        coreRoot: dir,
        metaOut: metaDir,
        check: false,
      })
      assert.equal(writeResult.ok, true)
      assert.equal(writeResult.themeCount, checkResult.themeCount)
      assert.deepEqual(writeResult.pruned, [stalePath])
      assert.equal(existsSync(stalePath), false)
      assert.equal(existsSync(keepNote), true)
      assert.equal(existsSync(join(metaDir, "themes.json")), true)
      assert.equal(existsSync(join(metaDir, "collection.json")), true)
      assert.equal(existsSync(join(metaDir, "profiles.json")), true)

      const verifyResult = runThemes({
        coreRoot: dir,
        metaOut: metaDir,
        check: true,
      })
      assert.equal(verifyResult.ok, true)
    })
  })

  it("applies expandPalette defaults without clobbering caller keys and honors declarative tm-* options", () => {
    const base = {
      background: "#ffffff",
      foreground: "#111111",
      card: "#f9f9f9",
      popover: "#fafafa",
      primary: "#0055ff",
      secondary: "#eeeeee",
      "secondary-foreground": "#222222",
      accent: "#ddeeff",
      border: "#cccccc",
      ring: "#0033cc",
    }

    const withDefaults = expandPalette(base)
    assert.equal(withDefaults["secondary-foreground"], "#222222")
    assert.equal(withDefaults["card-foreground"], "#111111")
    assert.equal(withDefaults["primary-foreground"], "#f9f9f9")
    assert.equal(withDefaults["chart-1"], "#0055ff")
    assert.equal(withDefaults["tm-dialog-fill"], "#f9f9f9")
    assert.equal(withDefaults["tm-field-hover-border"], "#0055ff")
    assert.equal(withDefaults["tm-sidebar-hover"], undefined)
    assert.equal(withDefaults["tm-tooltip-fill"], undefined)
    assert.equal(withDefaults["tm-tooltip-foreground"], undefined)

    const withPopoverTooltip = expandPalette(
      { ...base, "tm-dialog-fill": "#f0f0f0" },
      {
        tooltip: "popover",
        sidebarHover: "secondary",
        fieldHoverBorder: "ring",
      }
    )
    assert.equal(withPopoverTooltip["tm-dialog-fill"], "#f0f0f0")
    assert.equal(withPopoverTooltip["tm-sidebar-hover"], "#eeeeee")
    assert.equal(withPopoverTooltip["tm-field-hover-border"], "#0033cc")
    assert.equal(withPopoverTooltip["tm-tooltip-fill"], "#fafafa")
    assert.equal(withPopoverTooltip["tm-tooltip-foreground"], "#111111")

    const withInvertedTooltip = expandPalette(base, { tooltip: "inverted" })
    assert.equal(withInvertedTooltip["tm-tooltip-fill"], "#111111")
    assert.equal(withInvertedTooltip["tm-tooltip-foreground"], "#f9f9f9")
  })

  it("documents every generated packages/core/themes/*.css file in packages/core/README.md", () => {
    const readme = readFileSync(join(coreRoot, "README.md"), "utf8")
    assert.ok(generatedThemeFiles.length > 0, "Expected generated theme sheets")

    const missingFromReadme = generatedThemeFiles.filter(
      (file) => !readme.includes(`@themattic/core/themes/${file}`)
    )
    assert.deepEqual(
      missingFromReadme,
      [],
      `Generated theme sheets missing from packages/core/README.md: ${missingFromReadme.join(", ")}`
    )

    const documented = [
      ...new Set(
        [
          ...readme.matchAll(/@themattic\/core\/themes\/([a-z0-9-]+\.css)/g),
        ].map((match) => match[1])
      ),
    ].sort()
    assert.deepEqual(documented, generatedThemeFiles)
  })

  it("emits spaced calc() multiplication across every generated packages/core/themes/*.css sheet", () => {
    assert.equal(cssSpacing(4), "calc(var(--spacing) * 4)")
    assert.equal(
      cssTimes("var(--tm-padding-x)", 1.5),
      "calc(var(--tm-padding-x) * 1.5)"
    )
    assert.equal(twSpacing(4), "calc(var(--spacing)*4)")
    assert.equal(
      twTimes("var(--tm-padding-x)", 1.5),
      "calc(var(--tm-padding-x)*1.5)"
    )

    /** @param {string} css */
    const stripCssCommentsPreservingStrings = (css) => {
      let out = ""
      let quote = ""
      for (let i = 0; i < css.length; i += 1) {
        const ch = css[i]
        const next = css[i + 1]
        if (quote) {
          out += ch
          if (ch === "\\" && next !== undefined) {
            out += next
            i += 1
          } else if (ch === quote) {
            quote = ""
          }
          continue
        }
        if (ch === '"' || ch === "'") {
          quote = ch
          out += ch
          continue
        }
        if (ch === "/" && next === "*") {
          const end = css.indexOf("*/", i + 2)
          if (end === -1) break
          out += " "
          i = end + 1
          continue
        }
        out += ch
      }
      return out
    }

    /** @param {string} css */
    const findCompactCalcMultiplications = (css) => {
      const stripped = stripCssCommentsPreservingStrings(css)
      const calcRe = /\bcalc\(/gi
      /** @type {string[]} */
      const matches = []
      let match
      while ((match = calcRe.exec(stripped)) !== null) {
        let depth = 1
        let idx = match.index + match[0].length
        while (idx < stripped.length && depth > 0) {
          const ch = stripped[idx]
          if (ch === "(") depth += 1
          else if (ch === ")") depth -= 1
          idx += 1
        }
        const expr = stripped.slice(match.index, idx)
        const body = expr.slice(match[0].length, -1)
        if (/(?<!\s)\*|\*(?!\s)/.test(body)) {
          matches.push(expr.replace(/\s+/g, " ").trim())
        }
        calcRe.lastIndex = idx
      }
      return matches
    }

    assert.deepEqual(
      findCompactCalcMultiplications(
        [
          ":root {",
          "  /* calc(var(--spacing)*99) in comment is ignored */",
          "  --tm-compact: calc(var(--spacing)*4);",
          "  --tm-spaced: calc(var(--spacing) * 4);",
          "  --tm-multiline: CALC(",
          "    var(--spacing)*2",
          "  );",
          "  --tm-nested: calc(var(--tm-padding-x,var(--tm-spacing-x,var(--spacing)))*1.5);",
          "}",
          "* { --tm-safe: calc(var(--spacing) * 3); content: '*'; }",
        ].join("\n")
      ),
      [
        "calc(var(--spacing)*4)",
        "CALC( var(--spacing)*2 )",
        "calc(var(--tm-padding-x,var(--tm-spacing-x,var(--spacing)))*1.5)",
      ]
    )

    assert.ok(generatedThemeFiles.length > 0, "Expected generated theme sheets")
    /** @type {string[]} */
    const violations = []
    for (const file of generatedThemeFiles) {
      const css = readFileSync(join(coreRoot, "themes", file), "utf8")
      for (const line of findCompactCalcMultiplications(css)) {
        violations.push(`${file}: ${line}`)
      }
    }
    assert.deepEqual(
      violations,
      [],
      `Found compact calc() multiplication in generated themes:\n${violations.slice(0, 10).join("\n")}`
    )
  })

  it("keeps validation helpers decoupled from @babel/parser and src/tokens.mjs", () => {
    /**
     * Collect every static or dynamic module specifier and detect
     * `import.meta.dirname` via AST so multiline imports cannot slip past and
     * comments are ignored.
     *
     * @param {string} source
     * @returns {{ specifiers: string[], hasImportMetaDirname: boolean }}
     */
    const analyzeModule = (source) => {
      const ast = parse(source, { sourceType: "module" })
      /** @type {string[]} */
      const specifiers = []
      let hasImportMetaDirname = false
      /** @param {unknown} node */
      const walk = (node) => {
        if (!node || typeof node !== "object") return
        if (Array.isArray(node)) {
          for (const item of node) walk(item)
          return
        }
        const record = /** @type {Record<string, unknown>} */ (node)
        if (
          record.type === "ImportDeclaration" ||
          record.type === "ExportNamedDeclaration" ||
          record.type === "ExportAllDeclaration"
        ) {
          const src =
            /** @type {Record<string, unknown> | null | undefined} */ (
              record.source
            )
          if (src && typeof src.value === "string") {
            specifiers.push(src.value)
          }
        } else if (record.type === "ImportExpression") {
          const src = /** @type {Record<string, unknown> | undefined} */ (
            record.source
          )
          specifiers.push(
            src && typeof src.value === "string" ? src.value : "<dynamic>"
          )
        } else if (
          record.type === "CallExpression" &&
          record.callee &&
          typeof record.callee === "object" &&
          /** @type {Record<string, unknown>} */ (record.callee).type ===
            "Import"
        ) {
          const args = /** @type {unknown[]} */ (record.arguments ?? [])
          const first = /** @type {Record<string, unknown> | undefined} */ (
            args[0]
          )
          specifiers.push(
            first && typeof first.value === "string" ? first.value : "<dynamic>"
          )
        } else if (
          record.type === "MemberExpression" &&
          record.object &&
          typeof record.object === "object" &&
          /** @type {Record<string, unknown>} */ (record.object).type ===
            "MetaProperty"
        ) {
          const obj = /** @type {Record<string, unknown>} */ (record.object)
          const meta = /** @type {Record<string, unknown> | undefined} */ (
            obj.meta
          )
          const objProp = /** @type {Record<string, unknown> | undefined} */ (
            obj.property
          )
          const prop = /** @type {Record<string, unknown> | undefined} */ (
            record.property
          )
          if (
            meta?.name === "import" &&
            objProp?.name === "meta" &&
            ((record.computed === false && prop?.name === "dirname") ||
              (record.computed === true && prop?.value === "dirname"))
          ) {
            hasImportMetaDirname = true
          }
        }
        for (const [key, val] of Object.entries(record)) {
          if (key === "loc" || key === "start" || key === "end") continue
          walk(val)
        }
      }
      walk(ast.program)
      return { specifiers, hasImportMetaDirname }
    }

    assert.deepEqual(
      analyzeModule(
        `import {\n  a,\n  b,\n} from "../src/tokens.mjs"\nexport {\n  c,\n} from "./sites.mjs"\nconst p = import("@babel/parser")\nconst d = import.meta.dirname\n`
      ),
      {
        specifiers: ["../src/tokens.mjs", "./sites.mjs", "@babel/parser"],
        hasImportMetaDirname: true,
      }
    )

    const validateSrc = readFileSync(join(coreRoot, "src/validate.mjs"), "utf8")
    const validateInfo = analyzeModule(validateSrc)
    assert.deepEqual(
      validateInfo.specifiers,
      [],
      "src/validate.mjs must have zero import or export ... from statements"
    )
    assert.equal(
      validateInfo.hasImportMetaDirname,
      false,
      "src/validate.mjs must not use import.meta.dirname"
    )

    /** @param {string} spec */
    const isForbidden = (spec) =>
      spec === "@babel/parser" ||
      spec.startsWith("@babel/parser/") ||
      /(?:^|\/)(?:tokens|sites)\.mjs$/.test(spec)

    for (const rel of [
      "gen/themes.mjs",
      "gen/upstream-fetch.mjs",
      "gen/transitions.mjs",
    ]) {
      const content = readFileSync(join(coreRoot, rel), "utf8")
      assert.deepEqual(
        analyzeModule(content).specifiers.filter(isForbidden),
        [],
        `${rel} must not import @babel/parser, tokens.mjs, or sites.mjs`
      )
    }
  })
})

describe("Zones parity with @themattic/theme in emitted core.css", () => {
  it("emits [data-tm-surface] selectors and private role bindings for every surface and role in core.css", () => {
    const expectedZones = [...zones, "custom"]
    for (const extraRole of EXTRA_ZONE_ROLES) {
      assert.ok(
        zoneRoleNames.includes(extraRole),
        `Expected EXTRA_ZONE_ROLES entry "${extraRole}" in zoneRoleNames`
      )
    }

    const css = readFileSync(join(coreRoot, "core.css"), "utf8")
    for (const surface of expectedZones) {
      assert.ok(
        css.includes(`[data-tm-surface="${surface}"]`),
        `Expected core.css to define [data-tm-surface="${surface}"]`
      )
      for (const role of zoneRoleNames) {
        assert.equal(
          isZoneToken(`tm-zone-${surface}-${role}`),
          true,
          `Expected tm-zone-${surface}-${role} to be recognized by @themattic/theme isZoneToken`
        )
        assert.ok(
          css.includes(
            `--_tm-zone-${role}: var(--tm-zone-${surface}-${role});`
          ),
          `Expected core.css to bind --_tm-zone-${role} for ${surface}`
        )
      }
    }
  })

  it("keeps gen/base.css :root --tm-* defaults aligned with @themattic/theme foundation", () => {
    const baseCss = readFileSync(join(coreRoot, "gen/base.css"), "utf8")
    /** @param {string} val */
    const normalizeCssValue = (val) =>
      val
        .replace(/\s+/g, " ")
        .replace(/\(\s+/g, "(")
        .replace(/\s+\)/g, ")")
        .replace(/,\s+/g, ",")
        .trim()

    /** @type {Map<string, string>} */
    const baseRootDefaults = new Map()
    for (const block of baseCss.matchAll(/:root\s*\{([^}]*)\}/g)) {
      for (const decl of block[1].matchAll(/--(tm-[\w-]+)\s*:\s*([^;]+);/g)) {
        baseRootDefaults.set(decl[1], normalizeCssValue(decl[2]))
      }
    }

    assert.ok(
      baseRootDefaults.size > 0,
      "Expected :root --tm-* defaults in gen/base.css"
    )

    // `tm-control-base-height` and `tm-slider-thumb-{width,height}` are
    // base.css-only fallback defaults; every other :root --tm-* default must
    // stay in parity with `@themattic/theme` foundation.json.
    const BASE_ONLY_ROOT_DEFAULTS = new Set([
      "tm-control-base-height",
      "tm-slider-thumb-width",
      "tm-slider-thumb-height",
    ])
    const surfacesCss = readFileSync(join(coreRoot, "gen/surfaces.css"), "utf8")
    assert.equal(
      /:root\s*\{/.test(surfacesCss),
      false,
      "gen/surfaces.css must not declare :root defaults; keep all :root --tm-* defaults in gen/base.css"
    )
    const foundationMap = /** @type {Record<string, string>} */ (foundation)
    let matched = 0
    for (const [key, cssVal] of baseRootDefaults) {
      if (BASE_ONLY_ROOT_DEFAULTS.has(key)) continue
      assert.ok(
        Object.hasOwn(foundationMap, key),
        `gen/base.css :root default --${key} is missing from @themattic/theme foundation.json`
      )
      assert.equal(
        cssVal,
        normalizeCssValue(foundationMap[key]),
        `gen/base.css :root default --${key} drifted from @themattic/theme foundation.json`
      )
      matched++
    }
    assert.ok(matched >= 14, `Expected >= 14 shared defaults, got ${matched}`)
  })
})

describe("Core custom property namespaces (ADR 0003)", () => {
  /** @param {string} file */
  const readCore = (file) => readFileSync(join(coreRoot, file), "utf8")
  /**
   * @param {string} dir
   * @param {string} ext
   */
  const readCoreFiles = (dir, ext) =>
    readdirSync(join(coreRoot, dir))
      .filter((file) => file.endsWith(ext))
      .map((file) => readCore(join(dir, file)))
  /**
   * @param {string} dir
   * @param {string} ext
   */
  const readCoreDir = (dir, ext) => readCoreFiles(dir, ext).join("\n")

  // `--name: value` declarations in CSS and `[--name:value]` utilities in class lists.
  const DECLARATION_RE = /(?<![\w-])(--[\w-]+)\s*:/g
  /** @param {string} text */
  const declared = (text) =>
    new Set([...text.matchAll(DECLARATION_RE)].map((match) => match[1]))
  /** @param {string} name */
  const namespace = (name) => name.slice(2).split("-")[0]

  const stockShadcn = new Set([
    ...declared(readCoreDir("stock", ".tsx")),
    ...Object.keys(palettes.Neutral.light).map((key) => "--" + key),
  ])
  const tailwindNamespaces = new Set(
    [
      ...declared(
        readFileSync(
          fileURLToPath(import.meta.resolve("tailwindcss/theme.css")),
          "utf8"
        )
      ),
    ].map(namespace)
  )

  /** @param {string} generated */
  const coreOwnedUnprefixed = (generated) =>
    [...declared(generated)]
      .filter(
        (name) =>
          !name.startsWith("--tm-") &&
          !name.startsWith("--_tm-") &&
          !name.startsWith("--tw-") &&
          !stockShadcn.has(name) &&
          // First segment only: a leaked --radius-raised would pass as Tailwind's.
          !tailwindNamespaces.has(namespace(name))
      )
      .sort()

  it("defines only --card-inline and --card-gap outside the --tm-*, --_tm-*, stock shadcn/ui, and Tailwind namespaces", () => {
    const generated = [
      readCore("core.css"),
      readCore("rules.json"),
      readCoreDir("themes", ".css"),
    ].join("\n")

    assert.deepEqual(coreOwnedUnprefixed(generated), [
      "--card-gap",
      "--card-inline",
    ])
    for (const name of ["--card-gap", "--card-inline"]) {
      assert.ok(
        generated.includes(`(${name})`),
        `Expected a generated rule to read ${name}`
      )
    }

    // The census still sees a leaked internal next to stock, Tailwind, and tm names.
    assert.deepEqual(
      coreOwnedUnprefixed(
        ".a { --raised-border: 1px; --card-spacing: 0px; --radius-lg: 2px; --tw-ease: linear; --background: #fff; --tm-x: 1; --_tm-y: 2; }"
      ),
      ["--raised-border"]
    )
  })

  it("publishes theme sheets whose every --tm-* token is read by Core, never a Studio-only token", () => {
    // A read passes the token to a function: `var()`, a container `style()`
    // query, or Tailwind's `utility-(--name)`. A declaration is not a read.
    /** @param {string} text */
    const read = (text) =>
      new Set(
        [...text.matchAll(/\(\s*(--tm-[\w-]+)/g)].map((match) => match[1])
      )
    /**
     * @param {string} sheets
     * @param {string} core
     */
    const unread = (sheets, core) => {
      const coreReads = read(core)
      const sheetReads = read(sheets)
      return [...declared(sheets)]
        .filter(
          (name) =>
            name.startsWith("--tm-") &&
            !coreReads.has(name) &&
            !sheetReads.has(name)
        )
        .sort()
    }

    const sheets = readCoreFiles("themes", ".css")
    const core = readCore("core.css") + readCore("rules.json")
    const { themeCount } = runThemes({ coreRoot, check: true })
    assert.ok(sheets.length > 0)
    assert.equal(sheets.length, themeCount)
    assert.deepEqual(unread(sheets.join("\n"), core), [])

    // The census still sees a token that Core only declares, or nothing reads.
    assert.deepEqual(
      unread(
        ":root { --tm-a: 1; --tm-b: 2; --tm-c: var(--tm-d); --tm-d: 3; --tm-e: cut; --tm-f: 4px; }",
        ".x { --tm-a: 0; color: var(--tm-b); } @container style(--tm-e: cut) {} .y { @apply p-(--tm-f); }"
      ),
      ["--tm-a", "--tm-c"]
    )

    const coreTokens = new Set(core.match(/--tm-[\w-]+/g))
    for (const key of studioOnlyTokens) {
      assert.ok(
        !coreTokens.has("--" + key),
        `Core reads --${key}, so consumer theme sheets must keep it`
      )
    }
  })
})
