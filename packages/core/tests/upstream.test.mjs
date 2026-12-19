import { describe, it } from "node:test"
import assert from "node:assert/strict"
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { join } from "node:path"
import { tmpdir } from "node:os"
import {
  createShadcnAdapter,
  createUpstreamSession,
  normalizeStockContent,
  sha256Lf,
  withRetry,
} from "../gen/upstream-fetch.mjs"
import { runStockUpdate } from "../gen/stock-update.mjs"
import {
  buildDriftReport,
  classifyDrift,
  createGitHubIssueClient,
  reconcileDriftIssue,
  runUpstreamWatch,
} from "../gen/upstream-watch.mjs"

function makeFakeAdapter({
  uiItems = ["button", "card", "carousel"],
  filesByRtl = {
    false: {
      "button.tsx": '"use client"\n\nexport const Button = () => null\n',
      "card.tsx": "export const Card = () => null\n",
    },
    true: {
      "button.tsx": 'export const Button = () => <div className="ps-2" />\n',
      "card.tsx": "export const Card = () => null\n",
    },
  },
  latestCommit = {
    sha: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
    date: "2026-12-18",
  },
  failAttempts = 0,
} = {}) {
  let indexCalls = 0
  let resolveCalls = 0
  let addCalls = 0
  let commitCalls = 0
  let remainingFailures = failAttempts

  return {
    get counts() {
      return { indexCalls, resolveCalls, addCalls, commitCalls }
    },
    async getRegistryIndex() {
      indexCalls++
      if (remainingFailures > 0) {
        remainingFailures--
        throw new Error("503 Service Unavailable")
      }
      return uiItems.map((name) => ({ name, type: "registry:ui" }))
    },
    async resolveRegistryItems(names) {
      resolveCalls++
      if (remainingFailures > 0) {
        remainingFailures--
        throw new Error("502 Bad Gateway")
      }
      return {
        dependencies: ["cn", "@base-ui/react"],
        devDependencies: [],
        files: names.map((name) => ({
          path: `registry/base-nova/ui/${name}.tsx`,
          type: "registry:ui",
        })),
      }
    },
    async addRegistryItems(names, { cwd, config }) {
      addCalls++
      const uiDir = config.resolvedPaths.ui
      mkdirSync(uiDir, { recursive: true })
      const sourceMap = filesByRtl[String(Boolean(config.rtl))] ?? {}
      for (const name of names) {
        const file = `${name}.tsx`
        const content =
          sourceMap[file] ?? `export const ${name.replace(/-/g, "_")} = true\n`
        writeFileSync(join(uiDir, file), content)
      }
      // Verify stub package.json was staged in cwd
      assert.ok(
        readFileSync(join(cwd, "package.json"), "utf8").includes("stub")
      )
    },
    async getLatestCommit() {
      commitCalls++
      return latestCommit
    },
  }
}

describe("upstream materialization seam", () => {
  it("fetches registry index once per session and normalizes rsc:false output deterministically", async () => {
    const adapter = makeFakeAdapter()
    const session = createUpstreamSession({
      adapter,
      upstreamConfig: {
        repo: "shadcn-ui/ui",
        style: "base-nova",
        config: {
          rsc: false,
          tsx: true,
          iconLibrary: "lucide",
          rtl: false,
          menuColor: "default",
          menuAccent: "subtle",
          tailwindPrefix: "",
        },
      },
      sleep: async () => {},
    })

    const idx1 = await session.getUiComponentNames()
    const idx2 = await session.getUiComponentNames()
    assert.deepEqual(idx1, ["button", "card", "carousel"])
    assert.deepEqual(idx2, idx1)
    assert.equal(adapter.counts.indexCalls, 1)

    const canonical = await session.materialize(["button", "card"], {
      rtl: false,
    })
    assert.equal(
      canonical.files.get("button.tsx"),
      "export const Button = () => null\n"
    )
    assert.equal(
      canonical.digests["button.tsx"],
      sha256Lf("export const Button = () => null\n")
    )

    const rtl = await session.materialize(["button", "card"], { rtl: true })
    assert.match(rtl.files.get("button.tsx"), /ps-2/)
    assert.equal(adapter.counts.resolveCalls, 1)
    assert.equal(adapter.counts.addCalls, 2)
  })

  it("retries transient upstream errors 3x with exponential backoff", async () => {
    const delays = []
    let attempts = 0
    const value = await withRetry(
      async () => {
        attempts++
        if (attempts < 3) throw new Error("transient network error")
        return "ok"
      },
      {
        maxAttempts: 3,
        baseDelayMs: 100,
        sleep: async (ms) => {
          delays.push(ms)
        },
      }
    )
    assert.equal(value, "ok")
    assert.equal(attempts, 3)
    assert.deepEqual(delays, [100, 200])
  })

  it("strips leading use client only when rsc is false and normalizes CRLF to LF", () => {
    assert.equal(
      normalizeStockContent('"use client"\r\n\r\nexport const A = 1\r\n', {
        rsc: false,
      }),
      "export const A = 1\n"
    )
    assert.equal(
      normalizeStockContent('"use client"\r\n\r\nexport const A = 1\r\n', {
        rsc: true,
      }),
      '"use client"\n\nexport const A = 1\n'
    )
  })

  it("isolates stub-dependency cache per component set without returning stale deps", async () => {
    const observedPkgDeps = []
    let resolveCalls = 0
    const adapter = {
      async getRegistryIndex() {
        return [
          { name: "button", type: "registry:ui" },
          { name: "dialog", type: "registry:ui" },
        ]
      },
      async resolveRegistryItems(names) {
        resolveCalls++
        return {
          dependencies: names.map((name) => `pkg-${name}`),
          devDependencies: [],
        }
      },
      async addRegistryItems(names, { cwd, config }) {
        const pkg = JSON.parse(readFileSync(join(cwd, "package.json"), "utf8"))
        observedPkgDeps.push({ names: [...names], deps: pkg.dependencies })
        mkdirSync(config.resolvedPaths.ui, { recursive: true })
        for (const name of names) {
          writeFileSync(
            join(config.resolvedPaths.ui, `${name}.tsx`),
            `export const ${name} = true\n`
          )
        }
      },
      async getLatestCommit() {
        return {
          sha: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
          date: "2026-12-18",
        }
      },
    }

    const session = createUpstreamSession({
      adapter,
      upstreamConfig: {
        repo: "shadcn-ui/ui",
        style: "base-nova",
        config: {
          rsc: false,
          tsx: true,
          iconLibrary: "lucide",
          rtl: false,
          menuColor: "default",
          menuAccent: "subtle",
          tailwindPrefix: "",
        },
      },
      sleep: async () => {},
    })

    await session.materialize(["button"], { rtl: false })
    await session.materialize(["dialog"], { rtl: false })
    await session.materialize(["dialog"], { rtl: true })

    assert.equal(resolveCalls, 2)
    assert.deepEqual(observedPkgDeps[0].deps, { "pkg-button": "*" })
    assert.deepEqual(observedPkgDeps[1].deps, { "pkg-dialog": "*" })
    assert.deepEqual(observedPkgDeps[2].deps, { "pkg-dialog": "*" })
  })

  it("does not retry non-transient 4xx or validation errors in withRetry, while retrying 429/5xx/network errors", async () => {
    for (const status of [400, 401, 403, 404]) {
      let attempts = 0
      const delays = []
      await assert.rejects(
        () =>
          withRetry(
            async () => {
              attempts++
              const err = new Error(`HTTP ${status}`)
              err.status = status
              throw err
            },
            {
              maxAttempts: 3,
              baseDelayMs: 10,
              sleep: async (ms) => delays.push(ms),
            }
          ),
        new RegExp(`HTTP ${status}`)
      )
      assert.equal(attempts, 1, `HTTP ${status} must not be retried`)
      assert.deepEqual(delays, [])
    }

    // Validation / explicit non-retryable error must not be retried
    let valAttempts = 0
    await assert.rejects(
      () =>
        withRetry(
          async () => {
            valAttempts++
            const err = new Error("Invalid commit SHA")
            err.retryable = false
            throw err
          },
          { maxAttempts: 3, baseDelayMs: 10, sleep: async () => {} }
        ),
      /Invalid commit SHA/
    )
    assert.equal(valAttempts, 1)

    // 429 and 503 ARE retried
    let transientAttempts = 0
    const delays = []
    const ok = await withRetry(
      async () => {
        transientAttempts++
        if (transientAttempts === 1) {
          const err = new Error("Too Many Requests")
          err.status = 429
          throw err
        }
        if (transientAttempts === 2) {
          const err = new Error("Service Unavailable")
          err.status = 503
          throw err
        }
        return "recovered"
      },
      {
        maxAttempts: 3,
        baseDelayMs: 25,
        sleep: async (ms) => delays.push(ms),
      }
    )
    assert.equal(ok, "recovered")
    assert.equal(transientAttempts, 3)
    assert.deepEqual(delays, [25, 50])

    // Custom shouldRetry predicate is honored
    let customAttempts = 0
    await assert.rejects(
      () =>
        withRetry(
          async () => {
            customAttempts++
            throw new Error("stop-now")
          },
          {
            maxAttempts: 3,
            baseDelayMs: 10,
            sleep: async () => {},
            shouldRetry: () => false,
          }
        ),
      /stop-now/
    )
    assert.equal(customAttempts, 1)

    // Explicit AbortError is NOT retried (1 attempt, 0 sleeps)
    let abortAttempts = 0
    const abortDelays = []
    const controller = new AbortController()
    controller.abort()
    await assert.rejects(
      () =>
        withRetry(
          async () => {
            abortAttempts++
            throw controller.signal.reason
          },
          {
            maxAttempts: 3,
            baseDelayMs: 10,
            sleep: async (ms) => abortDelays.push(ms),
          }
        ),
      (err) => err?.name === "AbortError"
    )
    assert.equal(abortAttempts, 1)
    assert.deepEqual(abortDelays, [])

    // TimeoutError (from AbortSignal.timeout) IS retried
    let timeoutAttempts = 0
    const timeoutDelays = []
    const recoveredAfterTimeout = await withRetry(
      async () => {
        timeoutAttempts++
        if (timeoutAttempts === 1) {
          throw new DOMException("The operation timed out", "TimeoutError")
        }
        return "ok-after-timeout"
      },
      {
        maxAttempts: 3,
        baseDelayMs: 15,
        sleep: async (ms) => timeoutDelays.push(ms),
      }
    )
    assert.equal(recoveredAfterTimeout, "ok-after-timeout")
    assert.equal(timeoutAttempts, 2)
    assert.deepEqual(timeoutDelays, [15])
  })

  it("passes AbortSignal.timeout in getLatestCommit and skips retries on 404 or invalid SHA", async () => {
    const signals = []
    let calls404 = 0
    const adapter404 = createShadcnAdapter({
      repo: "shadcn-ui/ui",
      fetchImpl: async (_url, init) => {
        calls404++
        signals.push(init?.signal)
        return {
          ok: false,
          status: 404,
          async text() {
            return "Not Found"
          },
        }
      },
    })
    const session404 = createUpstreamSession({
      adapter: adapter404,
      upstreamConfig: {
        repo: "shadcn-ui/ui",
        style: "base-nova",
        config: { rsc: false, tsx: true, iconLibrary: "lucide", rtl: false },
      },
      maxAttempts: 3,
      baseDelayMs: 10,
      sleep: async () => {},
    })
    await assert.rejects(() => session404.getLatestCommit(), /HTTP 404/)
    assert.equal(calls404, 1)
    assert.ok(signals[0] instanceof AbortSignal)

    let callsInvalidSha = 0
    const adapterBadSha = createShadcnAdapter({
      repo: "shadcn-ui/ui",
      fetchImpl: async () => {
        callsInvalidSha++
        return {
          ok: true,
          status: 200,
          async json() {
            return { sha: "bad" }
          },
        }
      },
    })
    const sessionBadSha = createUpstreamSession({
      adapter: adapterBadSha,
      upstreamConfig: {
        repo: "shadcn-ui/ui",
        style: "base-nova",
        config: { rsc: false, tsx: true, iconLibrary: "lucide", rtl: false },
      },
      maxAttempts: 3,
      baseDelayMs: 10,
      sleep: async () => {},
    })
    await assert.rejects(
      () => sessionBadSha.getLatestCommit(),
      /Invalid commit SHA/
    )
    assert.equal(callsInvalidSha, 1)
  })
})

describe("stock:update CLI seam", () => {
  it("supports --dry-run, --components, --add, and --commit without network calls", async () => {
    const tempCore = mkdtempSync(join(tmpdir(), "tm-stock-upd-"))
    try {
      mkdirSync(join(tempCore, "stock"), { recursive: true })
      mkdirSync(join(tempCore, "gen"), { recursive: true })
      writeFileSync(
        join(tempCore, "stock/button.tsx"),
        "export const Button = () => 'old'\n"
      )
      writeFileSync(
        join(tempCore, "stock/card.tsx"),
        "export const Card = () => null\n"
      )
      writeFileSync(
        join(tempCore, "gen/upstream.json"),
        JSON.stringify(
          {
            repo: "shadcn-ui/ui",
            style: "base-nova",
            shadcnVersion: "4.23.1",
            commit: "1111111111111111111111111111111111111111",
            date: "2026-12-17",
            config: {
              rsc: false,
              tsx: true,
              iconLibrary: "lucide",
              rtl: false,
              menuColor: "default",
              menuAccent: "subtle",
              tailwindPrefix: "",
            },
            ignored: { carousel: "ignored" },
          },
          null,
          2
        ) + "\n"
      )

      const adapter = makeFakeAdapter({
        uiItems: ["button", "card", "carousel", "stepper"],
        filesByRtl: {
          false: {
            "button.tsx": "export const Button = () => 'new'\n",
            "card.tsx": "export const Card = () => null\n",
            "stepper.tsx": "export const Stepper = () => null\n",
          },
        },
      })

      // Dry run does not write disk
      const dry = await runStockUpdate({
        coreRoot: tempCore,
        adapter,
        dryRun: true,
        components: ["button"],
        sleep: async () => {},
      })
      assert.deepEqual(dry.updated, ["button.tsx"])
      assert.equal(
        readFileSync(join(tempCore, "stock/button.tsx"), "utf8"),
        "export const Button = () => 'old'\n"
      )

      // Real run with --components, --add, and explicit --commit
      const explicitSha = "2222222222222222222222222222222222222222"
      const res = await runStockUpdate({
        coreRoot: tempCore,
        adapter,
        dryRun: false,
        components: ["button"],
        add: ["stepper"],
        commit: explicitSha,
        date: "2026-12-19",
        sleep: async () => {},
      })
      assert.deepEqual(res.updated, ["button.tsx"])
      assert.deepEqual(res.added, ["stepper.tsx"])
      assert.equal(
        readFileSync(join(tempCore, "stock/button.tsx"), "utf8"),
        "export const Button = () => 'new'\n"
      )
      assert.equal(
        readFileSync(join(tempCore, "stock/stepper.tsx"), "utf8"),
        "export const Stepper = () => null\n"
      )
      const updatedMeta = JSON.parse(
        readFileSync(join(tempCore, "gen/upstream.json"), "utf8")
      )
      assert.equal(updatedMeta.commit, explicitSha)
      assert.equal(updatedMeta.date, "2026-12-19")
    } finally {
      rmSync(tempCore, { recursive: true, force: true })
    }
  })
})

describe("upstream-watch classification and rolling issue reconciliation", () => {
  it("classifies Tier A (breaking sync), Tier B (non-breaking digest), and Tier C (new unignored)", () => {
    const drift = classifyDrift({
      trackedComponents: {
        "button.tsx": sha256Lf("button-old"),
        "card.tsx": sha256Lf("card-old"),
        "badge.tsx": sha256Lf("badge-same"),
      },
      ignored: { carousel: "excluded" },
      upstreamUiNames: ["badge", "button", "card", "carousel", "stepper"],
      canonicalDigests: {
        "button.tsx": sha256Lf("button-new"),
        "card.tsx": sha256Lf("card-new"),
        "badge.tsx": sha256Lf("badge-same"),
      },
      canonicalSyncErrors: [
        "button.tsx (buttonVariants/base): missing required token(s): rounded-lg",
      ],
      rtlSyncErrors: [],
      includeIgnored: false,
    })

    assert.equal(drift.tierA.length, 1)
    assert.equal(drift.tierA[0].file, "button.tsx")
    assert.deepEqual(drift.tierB, ["card.tsx"])
    assert.deepEqual(drift.tierC, ["stepper"])
    assert.equal(drift.hasDrift, true)

    const withIgnored = classifyDrift({
      trackedComponents: { "button.tsx": sha256Lf("button-same") },
      ignored: { carousel: "excluded" },
      upstreamUiNames: ["button", "carousel"],
      canonicalDigests: { "button.tsx": sha256Lf("button-same") },
      canonicalSyncErrors: [],
      rtlSyncErrors: [],
      includeIgnored: true,
    })
    assert.deepEqual(withIgnored.tierC, ["carousel"])
  })

  it("handles rolling issue create, no-op on same fingerprint, quiet update on Tier B, comment on Tier A/C, and auto-close on zero drift", async () => {
    const actions = []
    let openIssue = null
    const issueClient = {
      async findOpenDriftIssue() {
        return openIssue
      },
      async createIssue({ title, body, labels }) {
        actions.push({ type: "create", title, labels })
        openIssue = { number: 99, title, body, state: "open" }
        return openIssue
      },
      async updateIssue(number, { body }) {
        actions.push({ type: "update", number })
        openIssue = { ...openIssue, body }
      },
      async commentIssue(number, body) {
        actions.push({ type: "comment", number, body })
      },
      async closeIssue(number) {
        actions.push({ type: "close", number })
        openIssue = null
      },
    }

    // 1. Tier B drift creates rolling issue with drift-fingerprint comment
    const tierB1 = buildDriftReport({
      drift: {
        tierA: [],
        tierB: ["card.tsx"],
        tierC: [],
        hasDrift: true,
      },
      upstreamMeta: {
        repo: "shadcn-ui/ui",
        style: "base-nova",
        commit: "1111111111111111111111111111111111111111",
        latestCommit: "2222222222222222222222222222222222222222",
      },
    })
    assert.match(tierB1.body, /<!-- drift-fingerprint: [a-f0-9]{64} -->/)
    await reconcileDriftIssue({ report: tierB1, issueClient })
    assert.deepEqual(
      actions.map((a) => a.type),
      ["create"]
    )

    // 2. Identical fingerprint is a complete no-op
    actions.length = 0
    await reconcileDriftIssue({ report: tierB1, issueClient })
    assert.deepEqual(actions, [])

    // 3. Another Tier B change updates body quietly WITHOUT commenting
    const tierB2 = buildDriftReport({
      drift: {
        tierA: [],
        tierB: ["badge.tsx", "card.tsx"],
        tierC: [],
        hasDrift: true,
      },
      upstreamMeta: {
        repo: "shadcn-ui/ui",
        style: "base-nova",
        commit: "1111111111111111111111111111111111111111",
        latestCommit: "2222222222222222222222222222222222222222",
      },
    })
    actions.length = 0
    await reconcileDriftIssue({ report: tierB2, issueClient })
    assert.deepEqual(
      actions.map((a) => a.type),
      ["update"]
    )

    // 4. Tier A or Tier C change updates body AND posts notification comment
    const tierAC = buildDriftReport({
      drift: {
        tierA: [
          {
            file: "button.tsx",
            mode: "canonical",
            detail: "button.tsx (buttonVariants/base): missing rounded-lg",
          },
        ],
        tierB: ["card.tsx"],
        tierC: ["stepper"],
        hasDrift: true,
      },
      upstreamMeta: {
        repo: "shadcn-ui/ui",
        style: "base-nova",
        commit: "1111111111111111111111111111111111111111",
        latestCommit: "3333333333333333333333333333333333333333",
      },
    })
    actions.length = 0
    await reconcileDriftIssue({ report: tierAC, issueClient })
    assert.deepEqual(
      actions.map((a) => a.type),
      ["update", "comment"]
    )

    // 5. Zero drift auto-closes the rolling issue
    const zeroDrift = buildDriftReport({
      drift: { tierA: [], tierB: [], tierC: [], hasDrift: false },
      upstreamMeta: {
        repo: "shadcn-ui/ui",
        style: "base-nova",
        commit: "3333333333333333333333333333333333333333",
        latestCommit: "3333333333333333333333333333333333333333",
      },
    })
    actions.length = 0
    await reconcileDriftIssue({ report: zeroDrift, issueClient })
    assert.deepEqual(
      actions.map((a) => a.type),
      ["comment", "close"]
    )
    assert.equal(openIssue, null)
  })

  it("retries transient upstream failures 3x and NEVER mutates issues when retries fail", async () => {
    const adapter = makeFakeAdapter({ failAttempts: 5 })
    let mutated = false
    const issueClient = {
      async findOpenDriftIssue() {
        mutated = true
        return null
      },
      async createIssue() {
        mutated = true
      },
      async updateIssue() {
        mutated = true
      },
      async commentIssue() {
        mutated = true
      },
      async closeIssue() {
        mutated = true
      },
    }
    const delays = []
    await assert.rejects(
      () =>
        runUpstreamWatch({
          adapter,
          issueClient,
          sleep: async (ms) => delays.push(ms),
          baseDelayMs: 50,
        }),
      /503 Service Unavailable/
    )
    assert.equal(adapter.counts.indexCalls, 3)
    assert.deepEqual(delays, [50, 100])
    assert.equal(mutated, false)
  })

  it("groups multi-line formatMismatchDiff blocks into a single Tier A entry instead of bogus unknown entries", () => {
    const drift = classifyDrift({
      trackedComponents: {
        "button.tsx": sha256Lf("button-old"),
      },
      ignored: {},
      upstreamUiNames: ["button"],
      canonicalDigests: {
        "button.tsx": sha256Lf("button-new"),
      },
      canonicalSyncErrors: [
        "button.tsx (buttonVariants/variant/default): missing required token(s): hover:bg-primary/80",
        "  found tokens: hover:bg-rose-900",
      ],
      rtlSyncErrors: [
        "button.tsx (buttonVariants/size/default): missing required token(s): h-8\n  found tokens: h-9",
      ],
      includeIgnored: false,
    })

    assert.equal(drift.tierA.length, 2)
    assert.equal(
      drift.tierA.some((e) => e.file === "unknown"),
      false,
      `Must not emit unknown file entries: ${JSON.stringify(drift.tierA)}`
    )
    assert.equal(drift.tierA[0].file, "button.tsx")
    assert.equal(drift.tierA[0].mode, "canonical")
    assert.match(drift.tierA[0].detail, /hover:bg-primary\/80/)
    assert.match(drift.tierA[0].detail, /found tokens: hover:bg-rose-900/)
    assert.equal(drift.tierA[1].file, "button.tsx")
    assert.equal(drift.tierA[1].mode, "rtl")
    assert.match(drift.tierA[1].detail, /found tokens: h-9/)
  })

  it("aborts runUpstreamWatch when dist/cli.mjs is missing or exits with UsageError (2) / crash, and parses 2-line exit-1 stderr", async () => {
    const tempCore = mkdtempSync(join(tmpdir(), "tm-watch-cli-"))
    try {
      mkdirSync(join(tempCore, "gen"), { recursive: true })
      writeFileSync(
        join(tempCore, "gen/upstream.json"),
        JSON.stringify({
          repo: "shadcn-ui/ui",
          style: "base-nova",
          shadcnVersion: "4.23.1",
          commit: "1111111111111111111111111111111111111111",
          date: "2026-12-18",
          config: {
            rsc: false,
            tsx: true,
            iconLibrary: "lucide",
            rtl: false,
            menuColor: "default",
            menuAccent: "subtle",
            tailwindPrefix: "",
          },
          ignored: {},
        })
      )
      writeFileSync(
        join(tempCore, "rules.json"),
        JSON.stringify({
          schemaVersion: 1,
          upstream: {
            components: {
              "button.tsx": sha256Lf("export const Button = () => null\n"),
            },
          },
          files: {},
        })
      )

      const makeAdapter = () =>
        makeFakeAdapter({
          uiItems: ["button"],
          filesByRtl: {
            false: { "button.tsx": "export const Button = () => null\n" },
            true: { "button.tsx": "export const Button = () => null\n" },
          },
        })

      let mutated = false
      const issueClient = {
        async findOpenDriftIssue() {
          mutated = true
          return null
        },
        async createIssue() {
          mutated = true
        },
        async updateIssue() {
          mutated = true
        },
        async commentIssue() {
          mutated = true
        },
        async closeIssue() {
          mutated = true
        },
      }

      // 1. Missing dist/cli.mjs must throw (never classify as Tier A or clean)
      await assert.rejects(
        () =>
          runUpstreamWatch({
            coreRoot: tempCore,
            adapter: makeAdapter(),
            issueClient,
            sleep: async () => {},
          }),
        /cli\.mjs|missing|build:cli/i
      )
      assert.equal(mutated, false)

      // 2. CLI exiting with code 2 (UsageError) must throw instead of producing Tier A drift
      mkdirSync(join(tempCore, "dist"), { recursive: true })
      writeFileSync(
        join(tempCore, "dist/cli.mjs"),
        'process.stderr.write("Failed to load rules.json\\n"); process.exit(2);\n'
      )
      await assert.rejects(
        () =>
          runUpstreamWatch({
            coreRoot: tempCore,
            adapter: makeAdapter(),
            issueClient,
            sleep: async () => {},
          }),
        /exit code 2|UsageError|CLI sync failed/i
      )
      assert.equal(mutated, false)

      // 3. CLI exiting with code 1 and realistic 2-line formatMismatchDiff stderr produces 1 Tier A entry
      writeFileSync(
        join(tempCore, "dist/cli.mjs"),
        [
          'process.stderr.write("Warning (deprecated): ignored\\n");',
          'process.stderr.write("button.tsx (buttonVariants/variant/default): missing required token(s): hover:bg-primary/80\\n  found tokens: hover:bg-rose-900\\n");',
          "process.exit(1);",
        ].join("\n")
      )
      const res = await runUpstreamWatch({
        coreRoot: tempCore,
        adapter: makeAdapter(),
        sleep: async () => {},
      })
      assert.equal(res.drift.tierA.length, 2) // 1 canonical + 1 rtl
      assert.ok(res.drift.tierA.every((e) => e.file === "button.tsx"))
      assert.ok(
        res.drift.tierA.every((e) =>
          e.detail.includes("found tokens: hover:bg-rose-900")
        )
      )
    } finally {
      rmSync(tempCore, { recursive: true, force: true })
    }
  })

  it("flags tracked components missing from canonicalDigests as Tier A (removed upstream)", () => {
    const drift = classifyDrift({
      trackedComponents: {
        "button.tsx": sha256Lf("button-same"),
        "card.tsx": sha256Lf("card-tracked"),
      },
      ignored: {},
      upstreamUiNames: ["button"],
      canonicalDigests: {
        "button.tsx": sha256Lf("button-same"),
      },
      canonicalSyncErrors: [],
      rtlSyncErrors: [],
      includeIgnored: false,
    })

    assert.equal(drift.hasDrift, true)
    assert.equal(drift.tierA.length, 1)
    assert.equal(drift.tierA[0].file, "card.tsx")
    assert.equal(drift.tierA[0].mode, "canonical")
    assert.match(drift.tierA[0].detail, /removed upstream/i)
    assert.deepEqual(drift.tierB, [])

    const report = buildDriftReport({
      drift,
      upstreamMeta: {
        repo: "shadcn-ui/ui",
        style: "base-nova",
        commit: "1111111111111111111111111111111111111111",
        latestCommit: "2222222222222222222222222222222222222222",
      },
    })
    assert.equal(report.hasTierAC, true)
    assert.match(report.body, /card\.tsx/)
    assert.match(report.body, /removed upstream/i)
  })

  it("parses sites.mjs 'is not valid TSX:' syntax errors with the real filename instead of unknown", async () => {
    const drift = classifyDrift({
      trackedComponents: {
        "dialog.tsx": sha256Lf("dialog-old"),
      },
      ignored: {},
      upstreamUiNames: ["dialog"],
      canonicalDigests: {
        "dialog.tsx": sha256Lf("dialog-broken"),
      },
      canonicalSyncErrors: [
        "dialog.tsx is not valid TSX: Unexpected token (1:14)",
      ],
      rtlSyncErrors: [],
      includeIgnored: false,
    })

    assert.equal(drift.tierA.length, 1)
    assert.equal(drift.tierA[0].file, "dialog.tsx")
    assert.match(drift.tierA[0].detail, /is not valid TSX: Unexpected token/)
    assert.deepEqual(drift.tierB, [])

    // Also verify end-to-end through runUpstreamWatch CLI stderr parsing
    const tempCore = mkdtempSync(join(tmpdir(), "tm-watch-tsx-"))
    try {
      mkdirSync(join(tempCore, "gen"), { recursive: true })
      mkdirSync(join(tempCore, "dist"), { recursive: true })
      writeFileSync(
        join(tempCore, "gen/upstream.json"),
        JSON.stringify({
          repo: "shadcn-ui/ui",
          style: "base-nova",
          shadcnVersion: "4.23.1",
          commit: "1111111111111111111111111111111111111111",
          date: "2026-12-18",
          config: {
            rsc: false,
            tsx: true,
            iconLibrary: "lucide",
            rtl: false,
            menuColor: "default",
            menuAccent: "subtle",
            tailwindPrefix: "",
          },
          ignored: {},
        })
      )
      writeFileSync(
        join(tempCore, "rules.json"),
        JSON.stringify({
          schemaVersion: 1,
          upstream: {
            components: {
              "dialog.tsx": sha256Lf("export const Dialog = () => null\n"),
            },
          },
          files: {},
        })
      )
      writeFileSync(
        join(tempCore, "dist/cli.mjs"),
        'process.stderr.write("dialog.tsx is not valid TSX: Unexpected token (2:5)\\n"); process.exit(1);\n'
      )

      const res = await runUpstreamWatch({
        coreRoot: tempCore,
        adapter: makeFakeAdapter({
          uiItems: ["dialog"],
          filesByRtl: {
            false: { "dialog.tsx": "export const Dialog = () => <\n" },
            true: { "dialog.tsx": "export const Dialog = () => <\n" },
          },
        }),
        sleep: async () => {},
      })
      assert.equal(res.drift.tierA.length, 2)
      assert.ok(res.drift.tierA.every((e) => e.file === "dialog.tsx"))
      assert.deepEqual(res.drift.tierB, [])
    } finally {
      rmSync(tempCore, { recursive: true, force: true })
    }
  })

  it("retries 5xx, 429, and network errors in createGitHubIssueClient with timeout, and never retries 400/401/403/404", async () => {
    // 1. Transient 503 -> 429 -> 200 succeeds with AbortSignal
    let transientCalls = 0
    const transientSignals = []
    const delays = []
    const retryClient = createGitHubIssueClient({
      repo: "themattic/themattic",
      token: "test-token",
      maxAttempts: 3,
      baseDelayMs: 20,
      sleep: async (ms) => delays.push(ms),
      fetchImpl: async (_url, init) => {
        transientCalls++
        transientSignals.push(init?.signal)
        if (transientCalls === 1) {
          return {
            ok: false,
            status: 503,
            async text() {
              return "upstream down"
            },
          }
        }
        if (transientCalls === 2) {
          return {
            ok: false,
            status: 429,
            async text() {
              return "rate limited"
            },
          }
        }
        return {
          ok: true,
          status: 200,
          async json() {
            return [{ number: 42, body: "drift" }]
          },
        }
      },
    })

    const issue = await retryClient.findOpenDriftIssue()
    assert.equal(issue?.number, 42)
    assert.equal(transientCalls, 3)
    assert.deepEqual(delays, [20, 40])
    assert.ok(transientSignals.every((s) => s instanceof AbortSignal))

    // 2. Network error recovers on retry
    let netCalls = 0
    const netClient = createGitHubIssueClient({
      repo: "themattic/themattic",
      token: "test-token",
      maxAttempts: 3,
      baseDelayMs: 10,
      sleep: async () => {},
      fetchImpl: async () => {
        netCalls++
        if (netCalls === 1) throw new TypeError("fetch failed")
        return {
          ok: true,
          status: 200,
          async json() {
            return []
          },
        }
      },
    })
    assert.equal(await netClient.findOpenDriftIssue(), null)
    assert.equal(netCalls, 2)

    // 3. Client 4xx (400/401/403/404) are NEVER retried
    for (const status of [400, 401, 403, 404]) {
      let calls = 0
      const noRetryDelays = []
      const client = createGitHubIssueClient({
        repo: "themattic/themattic",
        token: "test-token",
        maxAttempts: 3,
        baseDelayMs: 10,
        sleep: async (ms) => noRetryDelays.push(ms),
        fetchImpl: async () => {
          calls++
          return {
            ok: false,
            status,
            async text() {
              return `error ${status}`
            },
          }
        },
      })
      await assert.rejects(
        () => client.findOpenDriftIssue(),
        new RegExp(`\\(${status}\\)`)
      )
      assert.equal(calls, 1, `GitHub API ${status} must not be retried`)
      assert.deepEqual(noRetryDelays, [])
    }
  })
})
