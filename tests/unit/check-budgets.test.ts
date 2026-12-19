import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { randomBytes } from "node:crypto"
import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { describe, it } from "node:test"
import {
  DEFAULT_BUDGETS,
  evaluateBudgets,
} from "../../scripts/check-budgets.mjs"

const ROOT = resolve(import.meta.dirname, "../..")
const SCRIPT_PATH = join(ROOT, "scripts/check-budgets.mjs")

type FixtureSpec = {
  indexJs?: Record<string, Buffer | string>
  lazyJs?: Record<string, Buffer | string>
  entryCss?: Partial<
    Record<"index.html" | "preview.html" | "consumer.html", Buffer | string>
  >
  fonts?: Record<string, Buffer | string>
  rootFiles?: Record<string, Buffer | string>
  screens?: Record<string, Buffer | string>
  omitOutputDir?: boolean
}

function createFixture(spec: FixtureSpec = {}) {
  const dir = mkdtempSync(join(tmpdir(), "themattic-budgets-"))
  const outputDir = join(dir, ".cloudflare/output/v1")
  const assetsRoot = join(outputDir, "workers/default/assets")
  const assetsDir = join(assetsRoot, "assets")
  const screensDir = join(dir, "public/screens")

  mkdirSync(screensDir, { recursive: true })
  if (!spec.omitOutputDir) {
    mkdirSync(assetsDir, { recursive: true })

    const indexJs = spec.indexJs ?? {
      "index-entry.js": "console.log('studio');",
      "shared-chunk.js": "export const x = 1;",
    }
    const indexJsNames = Object.keys(indexJs)
    for (const [name, content] of Object.entries(indexJs)) {
      writeFileSync(join(assetsDir, name), content)
    }

    for (const [name, content] of Object.entries(spec.lazyJs ?? {})) {
      writeFileSync(join(assetsDir, name), content)
    }

    const cssByEntry = {
      "index.html": spec.entryCss?.["index.html"] ?? "body { margin: 0; }",
      "preview.html": spec.entryCss?.["preview.html"] ?? "body { margin: 0; }",
      "consumer.html":
        spec.entryCss?.["consumer.html"] ?? "body { margin: 0; }",
    }

    writeFileSync(join(assetsDir, "index-abc.css"), cssByEntry["index.html"])
    writeFileSync(
      join(assetsDir, "preview-abc.css"),
      cssByEntry["preview.html"]
    )
    writeFileSync(
      join(assetsDir, "consumer-abc.css"),
      cssByEntry["consumer.html"]
    )

    const [mainScript, ...preloads] = indexJsNames
    writeFileSync(
      join(assetsRoot, "index.html"),
      [
        "<!doctype html><html><head>",
        mainScript
          ? `<script type="module" crossorigin src="/assets/${mainScript}"></script>`
          : "",
        ...preloads.map(
          (name) =>
            `<link rel="modulepreload" crossorigin href="/assets/${name}">`
        ),
        `<link rel="stylesheet" crossorigin href="/assets/index-abc.css">`,
        "</head><body></body></html>",
      ].join("\n")
    )

    writeFileSync(
      join(assetsRoot, "preview.html"),
      [
        "<!doctype html><html><head>",
        `<link rel="stylesheet" crossorigin href="/assets/preview-abc.css">`,
        "</head><body></body></html>",
      ].join("\n")
    )

    writeFileSync(
      join(assetsRoot, "consumer.html"),
      [
        "<!doctype html><html><head>",
        `<link rel="stylesheet" crossorigin href="/assets/consumer-abc.css">`,
        "</head><body></body></html>",
      ].join("\n")
    )

    const fonts = spec.fonts ?? {
      "inter-latin-wght-normal-B123.woff2": Buffer.alloc(1024, 1),
      "barlow-condensed-latin-600-normal-D456.woff2": Buffer.alloc(1024, 2),
    }
    for (const [name, content] of Object.entries(fonts)) {
      writeFileSync(join(assetsDir, name), content)
    }

    for (const [relPath, content] of Object.entries(spec.rootFiles ?? {})) {
      const fullPath = join(assetsRoot, relPath)
      mkdirSync(join(fullPath, ".."), { recursive: true })
      writeFileSync(fullPath, content)
    }
  }

  const screens = spec.screens ?? {
    "video/0.mp4": Buffer.alloc(2048, 3),
    "music/0.mp3": Buffer.alloc(1024, 4),
    "rove/1.webp": Buffer.alloc(512, 5),
  }
  for (const [relPath, content] of Object.entries(screens)) {
    const fullPath = join(screensDir, relPath)
    mkdirSync(join(fullPath, ".."), { recursive: true })
    writeFileSync(fullPath, content)
  }

  return {
    dir,
    outputDir,
    screensDir,
    cleanup: () => rmSync(dir, { recursive: true, force: true }),
  }
}

describe("check-budgets seam", () => {
  it("passes when all assets are within ceilings and ignores unreferenced lazy JS chunks", () => {
    const fx = createFixture({
      lazyJs: {
        // Large lazy chunk not referenced in index.html must not bust initial JS budget.
        "lazy-heavy.js": randomBytes(350 * 1024),
      },
    })
    try {
      const report = evaluateBudgets({
        outputDir: fx.outputDir,
        screensDir: fx.screensDir,
      })
      assert.equal(report.ok, true)
      assert.deepEqual(report.failures, [])
      assert.equal(report.fonts.count, 2)
      assert.equal(report.screens.count, 3)
      assert.equal(report.entries.length, 3)
    } finally {
      fx.cleanup()
    }
  })

  it("fails cleanly when .cloudflare/output/v1/ build output is missing", () => {
    const fx = createFixture({ omitOutputDir: true })
    try {
      const report = evaluateBudgets({
        outputDir: fx.outputDir,
        screensDir: fx.screensDir,
      })
      assert.equal(report.ok, false)
      assert.ok(
        report.failures.some((msg) => /build output|missing/i.test(msg)),
        `Expected missing-output failure, got: ${JSON.stringify(report.failures)}`
      )
    } finally {
      fx.cleanup()
    }
  })

  it("fails when index.html initial JS gzipped size exceeds ceiling", () => {
    const fx = createFixture({
      indexJs: {
        "index-entry.js": randomBytes(200 * 1024),
        "shared-chunk.js": randomBytes(70 * 1024),
      },
    })
    try {
      const report = evaluateBudgets({
        outputDir: fx.outputDir,
        screensDir: fx.screensDir,
      })
      assert.equal(report.ok, false)
      assert.ok(
        report.initialJsGzipBytes > DEFAULT_BUDGETS.maxInitialJsGzipBytes
      )
      assert.ok(
        report.failures.some((msg) => /index\.html initial JS/i.test(msg)),
        `Unexpected failures: ${JSON.stringify(report.failures)}`
      )
    } finally {
      fx.cleanup()
    }
  })

  it("fails when any HTML entry CSS gzipped size exceeds ceiling", () => {
    for (const entry of [
      "index.html",
      "preview.html",
      "consumer.html",
    ] as const) {
      const fx = createFixture({
        entryCss: {
          [entry]: randomBytes(70 * 1024),
        },
      })
      try {
        const report = evaluateBudgets({
          outputDir: fx.outputDir,
          screensDir: fx.screensDir,
        })
        assert.equal(report.ok, false, `${entry} CSS should fail`)
        assert.ok(
          report.failures.some(
            (msg) => msg.includes(entry) && /CSS/i.test(msg)
          ),
          `${entry} failure missing: ${JSON.stringify(report.failures)}`
        )
      } finally {
        fx.cleanup()
      }
    }
  })

  it("fails on legacy .woff files, non-Latin font subsets, and font total size overflow", () => {
    const woffFx = createFixture({
      fonts: {
        "inter-latin-400-normal-abc.woff2": Buffer.alloc(1024, 1),
        "inter-latin-400-normal-abc.woff": Buffer.alloc(1024, 1),
      },
    })
    try {
      const report = evaluateBudgets({
        outputDir: woffFx.outputDir,
        screensDir: woffFx.screensDir,
      })
      assert.equal(report.ok, false)
      assert.ok(report.failures.some((msg) => /\.woff/i.test(msg)))
    } finally {
      woffFx.cleanup()
    }

    const nonLatinFx = createFixture({
      fonts: {
        "inter-latin-wght-normal-abc.woff2": Buffer.alloc(1024, 1),
        "inter-latin-ext-wght-normal-def.woff2": Buffer.alloc(1024, 1),
        "inter-cyrillic-wght-normal-ghi.woff2": Buffer.alloc(1024, 1),
      },
    })
    try {
      const report = evaluateBudgets({
        outputDir: nonLatinFx.outputDir,
        screensDir: nonLatinFx.screensDir,
      })
      assert.equal(report.ok, false)
      assert.ok(
        report.failures.some(
          (msg) => /non-Latin/i.test(msg) && msg.includes("latin-ext")
        )
      )
      assert.ok(
        report.failures.some(
          (msg) => /non-Latin/i.test(msg) && msg.includes("cyrillic")
        )
      )
    } finally {
      nonLatinFx.cleanup()
    }

    const oversizedFontFx = createFixture({
      fonts: {
        "newsreader-latin-standard-normal-abc.woff2": Buffer.alloc(
          DEFAULT_BUDGETS.maxFontsBytes + 1024,
          7
        ),
      },
    })
    try {
      const report = evaluateBudgets({
        outputDir: oversizedFontFx.outputDir,
        screensDir: oversizedFontFx.screensDir,
      })
      assert.equal(report.ok, false)
      assert.ok(report.failures.some((msg) => /emitted fonts/i.test(msg)))
    } finally {
      oversizedFontFx.cleanup()
    }
  })

  it("scans all of assetsRoot for emitted fonts, catching stray fonts outside assets/", () => {
    const strayFx = createFixture({
      rootFiles: {
        "fonts/stray-cyrillic-400.woff2": Buffer.alloc(1024, 3),
        "legacy.woff": Buffer.alloc(512, 4),
      },
    })
    try {
      const report = evaluateBudgets({
        outputDir: strayFx.outputDir,
        screensDir: strayFx.screensDir,
      })
      assert.equal(report.ok, false)
      assert.equal(report.fonts.count, 4)
      assert.ok(
        report.failures.some((msg) =>
          msg.includes("fonts/stray-cyrillic-400.woff2")
        ),
        `Expected stray root font subset failure, got: ${JSON.stringify(report.failures)}`
      )
      assert.ok(
        report.failures.some((msg) => msg.includes("legacy.woff")),
        `Expected stray root .woff failure, got: ${JSON.stringify(report.failures)}`
      )
    } finally {
      strayFx.cleanup()
    }
  })

  it("fails when public/screens total exceeds 14 MB or any single file exceeds its single-file ceiling", () => {
    const singleFileFx = createFixture({
      screens: {
        "video/huge.mp4": Buffer.alloc(
          DEFAULT_BUDGETS.maxScreenFileBytes + 1,
          9
        ),
      },
    })
    try {
      const report = evaluateBudgets({
        outputDir: singleFileFx.outputDir,
        screensDir: singleFileFx.screensDir,
      })
      assert.equal(report.ok, false)
      assert.ok(
        report.failures.some(
          (msg) => msg.includes("video/huge.mp4") && /2\.00 MB/i.test(msg)
        ),
        `Expected formatted default ceiling in failure, got: ${JSON.stringify(report.failures)}`
      )
    } finally {
      singleFileFx.cleanup()
    }

    const customLimitFx = createFixture({
      screens: {
        "video/custom.mp4": Buffer.alloc(1024 * 1024 + 1, 9),
      },
    })
    try {
      const report = evaluateBudgets({
        outputDir: customLimitFx.outputDir,
        screensDir: customLimitFx.screensDir,
        budgets: {
          ...DEFAULT_BUDGETS,
          maxScreenFileBytes: 1024 * 1024,
        },
      })
      assert.equal(report.ok, false)
      assert.ok(
        report.failures.some(
          (msg) =>
            msg.includes("video/custom.mp4") &&
            msg.includes("1.00 MB") &&
            !/2 MiB/i.test(msg)
        ),
        `Expected custom maxScreenFileBytes ceiling (1.00 MB), got: ${JSON.stringify(report.failures)}`
      )
    } finally {
      customLimitFx.cleanup()
    }

    const totalFx = createFixture({
      screens: {
        "video/1.mp4": Buffer.alloc(1024 * 1024, 1),
        "video/2.mp4": Buffer.alloc(1024 * 1024, 2),
      },
    })
    try {
      const report = evaluateBudgets({
        outputDir: totalFx.outputDir,
        screensDir: totalFx.screensDir,
        budgets: {
          ...DEFAULT_BUDGETS,
          maxScreensTotalBytes: 1500 * 1024,
        },
      })
      assert.equal(report.ok, false)
      assert.ok(report.failures.some((msg) => /public\/screens/i.test(msg)))
    } finally {
      totalFx.cleanup()
    }
  })

  it("CLI exits 0 on valid fixtures and 1 on budget violations", () => {
    const passFx = createFixture()
    try {
      const stdout = execFileSync(
        process.execPath,
        [
          SCRIPT_PATH,
          "--output-dir",
          passFx.outputDir,
          "--screens-dir",
          passFx.screensDir,
        ],
        { encoding: "utf8" }
      )
      assert.match(stdout, /PASS/)
    } finally {
      passFx.cleanup()
    }

    const failFx = createFixture({
      fonts: {
        "bad-latin-400.woff": Buffer.alloc(512, 1),
      },
    })
    try {
      assert.throws(
        () =>
          execFileSync(
            process.execPath,
            [
              SCRIPT_PATH,
              "--output-dir",
              failFx.outputDir,
              "--screens-dir",
              failFx.screensDir,
            ],
            { encoding: "utf8", stdio: "pipe" }
          ),
        (err: unknown) =>
          typeof err === "object" &&
          err !== null &&
          "status" in err &&
          (err as { status: number }).status === 1
      )
    } finally {
      failFx.cleanup()
    }
  })

  it("CLI still checks budgets when invoked through a symlinked path", () => {
    const linkRoot = mkdtempSync(join(tmpdir(), "themattic-budgets-link-"))
    const failFx = createFixture({
      fonts: {
        "bad-latin-400.woff": Buffer.alloc(512, 1),
      },
    })
    try {
      symlinkSync(join(ROOT, "scripts"), join(linkRoot, "scripts"), "dir")
      assert.throws(
        () =>
          execFileSync(
            process.execPath,
            [
              join(linkRoot, "scripts/check-budgets.mjs"),
              "--output-dir",
              failFx.outputDir,
              "--screens-dir",
              failFx.screensDir,
            ],
            { encoding: "utf8", stdio: "pipe" }
          ),
        (err: unknown) =>
          typeof err === "object" &&
          err !== null &&
          "status" in err &&
          (err as { status: number }).status === 1
      )
    } finally {
      failFx.cleanup()
      rmSync(linkRoot, { recursive: true, force: true })
    }
  })

  it("CLI exits 2 on unknown, missing-value, empty, or unexpected positional arguments", () => {
    const badInvocations: readonly (readonly string[])[] = [
      ["--unknown-flag"],
      ["--output-dir"],
      ["--screens-dir"],
      ["--output-dir", ""],
      ["--screens-dir", "   "],
      ["unexpected-positional"],
    ]
    for (const args of badInvocations) {
      assert.throws(
        () =>
          execFileSync(process.execPath, [SCRIPT_PATH, ...args], {
            encoding: "utf8",
            stdio: "pipe",
          }),
        (err: unknown) =>
          typeof err === "object" &&
          err !== null &&
          "status" in err &&
          err.status === 2,
        `Expected exit code 2 for args ${JSON.stringify(args)}`
      )
    }
  })
})
