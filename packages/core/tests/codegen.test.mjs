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
import {
  isZoneToken,
  resolvePreset,
  roleToKebab,
  roles as chromaRoles,
  zoneRoles,
} from "@themattic/theme"
import {
  serializeConsumerThemeCss,
  studioOnlyTokens,
} from "@themattic/theme/export"
import { palettes } from "@themattic/theme/palettes"
import { atomicWriteFile, writeOrCheckOutputs } from "../gen/io.mjs"
import { runPrepare } from "../gen/prepare.mjs"
import { runThemes, validateEmittedThemes } from "../gen/themes.mjs"

const coreRoot = resolve(import.meta.dirname, "..")
const realPkg = JSON.parse(readFileSync(join(coreRoot, "package.json"), "utf8"))
const realUpstream = JSON.parse(
  readFileSync(join(coreRoot, "gen/upstream.json"), "utf8")
)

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
      assert.match(themesRes.stdout, /23 themes \(check passed\)/)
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
    assert.equal(checkResult.themeCount, 23)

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
      assert.equal(writeResult.themeCount, 23)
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
})

describe("Zones parity with @themattic/theme in emitted core.css", () => {
  it("emits [data-tm-surface] selectors and private role bindings for every surface and role in core.css", () => {
    const expectedZones = [
      "page",
      "dialog",
      "menu",
      "card",
      "sidebar",
      "selected",
      "tooltip",
      "custom",
    ]
    const expectedRoles = [
      ...new Set([
        ...Object.values(zoneRoles),
        ...chromaRoles.map(roleToKebab),
        "outline-edge",
      ]),
    ]

    const css = readFileSync(join(coreRoot, "core.css"), "utf8")
    for (const surface of expectedZones) {
      assert.ok(
        css.includes(`[data-tm-surface="${surface}"]`),
        `Expected core.css to define [data-tm-surface="${surface}"]`
      )
      for (const role of expectedRoles) {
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
    assert.equal(sheets.length, 23)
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
