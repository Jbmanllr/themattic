import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  isSafeCssValue,
  parseProjectFile,
  parseStoredDraft,
  profilesSchema,
  seedPlans,
  serializeStoredDraft,
  serializeThemeCss,
  themeCatalogSchema,
  truncateRecoveryPayload,
  updatePlanRule,
  type CssBrowserCheck,
  type Draft,
} from "../src/index.ts"
import { isValidTokenKey } from "../src/tokenRules.ts"
import {
  consumerTheme,
  exportProjectFile,
  serializeConsumerThemeCss,
  studioOnlyTokens,
} from "../src/export.ts"

const knownThemes = new Set(["Linear", "Nova", "Glass"])
const knownPalettes = new Set(["Default", "Amber Minimal", "Violet Bloom"])

function sampleDraft(): Draft {
  const lightPlanRes = updatePlanRule(
    seedPlans({
      light: { background: "#ffffff", primary: "#2563eb" },
      dark: { background: "#09090b", primary: "#60a5fa" },
    }).light,
    "card",
    "control",
    { kind: "fixed", value: [92, 4, 240, 1] }
  )
  assert.equal(lightPlanRes.ok, true, lightPlanRes.ok ? "" : lightPlanRes.error)
  const lightPlan = lightPlanRes.plan
  return {
    source: { kind: "preset", name: "Linear" },
    palette: "Amber Minimal",
    mode: "dark",
    edits: {
      light: {
        primary: "#2563eb",
        radius: "0.75rem",
        "font-sans": '"Inter Variable", sans-serif',
      },
      dark: {
        primary: "oklch(0.65 0.2 255)",
      },
    },
    surfacePlans: {
      "Amber Minimal": {
        enabled: true,
        light: lightPlan,
      },
    },
    links: { spacing: true, padding: false, gap: true },
  }
}

describe("@themattic/theme CSS serialization, catalog schema & safe CSS validation", () => {
  it("validates theme catalogs losslessly in order and rejects malformed catalogs", () => {
    const sampleTheme = {
      light: { background: "oklch(1 0 0)", radius: "0.5rem" },
      dark: { background: "oklch(0.2 0 0)", radius: "0.5rem" },
    }
    const validCatalog = { Linear: sampleTheme, Nova: sampleTheme }
    const parsed = themeCatalogSchema.parse(validCatalog)
    assert.deepEqual(parsed, validCatalog)
    assert.equal(JSON.stringify(parsed), JSON.stringify(validCatalog))

    const malformed: Record<string, unknown> = {
      "catalog is not an object": [sampleTheme],
      "catalog is null": null,
      "Theme is missing a mode": { Nova: { light: sampleTheme.light } },
      "Theme is not an object": { Nova: "oklch(1 0 0)" },
      "token value is not a string": {
        Nova: { ...sampleTheme, dark: { ...sampleTheme.dark, radius: 8 } },
      },
      "Theme carries an unknown key": {
        Nova: { ...sampleTheme, sepia: sampleTheme.light },
      },
    }
    for (const [label, catalog] of Object.entries(malformed)) {
      assert.equal(themeCatalogSchema.safeParse(catalog).success, false, label)
    }

    // Zod 4 own "__proto__" rejection on themeCatalogSchema and profilesSchema
    const protoCatalogRoot = JSON.parse(
      '{"__proto__":{"light":{},"dark":{}},"Linear":{"light":{},"dark":{}}}'
    )
    const protoCatalogNested = JSON.parse(
      '{"Linear":{"light":{"__proto__":"#fff"},"dark":{}}}'
    )
    assert.equal(themeCatalogSchema.safeParse(protoCatalogRoot).success, false)
    assert.equal(
      themeCatalogSchema.safeParse(protoCatalogNested).success,
      false
    )

    const protoProfilesRoot = JSON.parse(
      '{"__proto__":"palette","Linear":"palette"}'
    )
    assert.equal(profilesSchema.safeParse(protoProfilesRoot).success, false)
    assert.equal(profilesSchema.safeParse({ Linear: "palette" }).success, true)
  })

  it("serializes light and dark theme tokens to CSS while stripping invalid/internal keys", () => {
    const cssText = serializeThemeCss({
      light: {
        background: "#ffffff",
        "tm-button-radius": "8px",
        "_tm-internal": "1px",
        "studio-chrome": "#000",
        constructor: "bad",
      },
      dark: {
        background: "#111111",
      },
    })
    assert.equal(
      cssText,
      [
        ":root {",
        "  --background: #ffffff;",
        "  --tm-button-radius: 8px;",
        "}",
        ".dark {",
        "  --background: #111111;",
        "}",
        "",
      ].join("\n")
    )
  })

  it("omits Studio-only tokens from the consumer theme sheet while the Studio sheet and the Project file keep them", () => {
    const theme = {
      light: {
        background: "#ffffff",
        "tm-card-radius": "8px",
        "tm-chart-radius": "0",
        "tm-figure-size": "3rem",
        "_tm-internal": "1px",
      },
      dark: { background: "#111111", "tm-chart-alt-fill": "#333333" },
    }
    assert.equal(
      serializeConsumerThemeCss(theme),
      [
        ":root {",
        "  --background: #ffffff;",
        "  --tm-card-radius: 8px;",
        "}",
        ".dark {",
        "  --background: #111111;",
        "}",
        "",
      ].join("\n")
    )

    assert.equal(studioOnlyTokens.length, 9)
    for (const key of studioOnlyTokens) {
      const only = { light: { [key]: "0" }, dark: { [key]: "1" } }
      assert.equal(
        serializeConsumerThemeCss(only),
        ":root {\n\n}\n.dark {\n\n}\n"
      )
      assert.equal(
        serializeThemeCss(only),
        `:root {\n  --${key}: 0;\n}\n.dark {\n  --${key}: 1;\n}\n`
      )
      assert.deepEqual(
        consumerTheme({
          light: { ...only.light, radius: "4px" },
          dark: only.dark,
        }),
        { light: { radius: "4px" }, dark: {} }
      )

      const draft = sampleDraft()
      draft.edits.light[key] = "initial"
      const reopened = parseProjectFile(exportProjectFile(draft), {
        knownThemes,
        knownPalettes,
      })
      assert.equal(reopened.ok && reopened.draft.edits.light[key], "initial")
    }
  })

  it("validates token keys and rejects internal or studio-only keys", () => {
    assert.equal(isValidTokenKey("primary"), true)
    assert.equal(isValidTokenKey("tm-button-radius-sm"), true)
    assert.equal(isValidTokenKey("text-sm--line-height"), true)
    assert.equal(isValidTokenKey("_tm-raised-border"), false)
    assert.equal(isValidTokenKey("studio-chrome-bg"), false)
    assert.equal(isValidTokenKey("Primary"), false)
    assert.equal(isValidTokenKey("bad key"), false)
    assert.equal(isValidTokenKey("__proto__"), false)
    assert.equal(isValidTokenKey("constructor"), false)
    assert.equal(isValidTokenKey("prototype"), false)
  })

  it("validates safe CSS values and rejects injection / url() / unbalanced delimiters", () => {
    assert.equal(isSafeCssValue("#2563eb"), true)
    assert.equal(isSafeCssValue("oklch(0.65 0.2 255 / 0.8)"), true)
    assert.equal(
      isSafeCssValue('"Inter Variable", system-ui, sans-serif'),
      true
    )
    assert.equal(
      isSafeCssValue(
        "calc(var(--tm-padding-x, var(--tm-spacing-x, var(--spacing))) * 2.5)"
      ),
      true
    )
    assert.equal(isSafeCssValue("12px; color:red"), false)
    assert.equal(isSafeCssValue("url(https://evil.test/x.png)"), false)
    assert.equal(isSafeCssValue("URL('data:image/svg+xml,...')"), false)
    assert.equal(isSafeCssValue("expression(alert(1))"), false)
    assert.equal(isSafeCssValue("12px } body { display: none"), false)
    assert.equal(isSafeCssValue("rgb(1, 2, 3"), false)
    assert.equal(isSafeCssValue('"Inter Variable'), false)
    assert.equal(isSafeCssValue("red /* comment */"), false)
    assert.equal(isSafeCssValue("red !important"), false)
    assert.equal(isSafeCssValue("   "), false)
  })

  it("rejects CSS Images 4 image-set() and src() external-resource fetches case-insensitively", () => {
    for (const payload of [
      "image-set('https://evil.example/a.png' 1x)",
      'IMAGE-SET ( "https://evil.example/a.png" 1x )',
      "-webkit-image-set('https://evil.example/a.png' 1x)",
      "src('https://evil.example/a.png')",
      'SRC  ("https://evil.example/a.png")',
    ]) {
      assert.equal(
        isSafeCssValue(payload),
        false,
        `expected unsafe: ${payload}`
      )
    }
  })

  it("filters unsafe CSS values out of serializeThemeCss and serializeConsumerThemeCss", () => {
    const dirty = {
      light: {
        background: "#ffffff",
        foreground: "red; } body { display: none",
        "tm-card-image": "image-set('https://evil.example/a.png' 1x)",
        "tm-page-image": "src('https://evil.example/b.png')",
      },
      dark: {
        background: "#111111",
        primary: "url(https://evil.example/c.png)",
      },
    }
    const expected = [
      ":root {",
      "  --background: #ffffff;",
      "}",
      ".dark {",
      "  --background: #111111;",
      "}",
      "",
    ].join("\n")
    assert.equal(serializeThemeCss(dirty), expected)
    assert.equal(serializeConsumerThemeCss(dirty), expected)
  })

  it("truncates recovery payloads strictly to 256 KiB in UTF-8 bytes without splitting surrogate pairs", () => {
    const MAX_BYTES = 256 * 1024

    // Exact ASCII boundary stays intact; 1 extra byte is trimmed
    const exactAscii = "a".repeat(MAX_BYTES)
    assert.equal(truncateRecoveryPayload(exactAscii), exactAscii)
    const overAscii = "a".repeat(MAX_BYTES + 10)
    assert.equal(
      Buffer.byteLength(truncateRecoveryPayload(overAscii), "utf8"),
      MAX_BYTES
    )

    // 4-byte emoji (2 UTF-16 code units, 4 UTF-8 bytes)
    const emoji = "🎨".repeat(200_000)
    const truncatedEmoji = truncateRecoveryPayload(emoji)
    assert.equal(Buffer.byteLength(truncatedEmoji, "utf8"), MAX_BYTES)
    assert.equal(truncatedEmoji.length, (MAX_BYTES / 4) * 2)

    // Odd ASCII prefix + emoji must not split the surrogate pair at the byte limit
    const oddEmoji = "a" + "🎨".repeat(200_000)
    const truncatedOdd = truncateRecoveryPayload(oddEmoji)
    assert.ok(Buffer.byteLength(truncatedOdd, "utf8") <= MAX_BYTES)
    assert.equal(Buffer.byteLength(truncatedOdd, "utf8"), MAX_BYTES - 3)
    const lastUnit = truncatedOdd.charCodeAt(truncatedOdd.length - 1)
    assert.equal(
      lastUnit >= 0xd800 && lastUnit <= 0xdbff,
      false,
      "must not end with a lone high surrogate"
    )

    // 3-byte BMP characters
    const euro = "€".repeat(100_000)
    const truncatedEuro = truncateRecoveryPayload(euro)
    assert.equal(
      Buffer.byteLength(truncatedEuro, "utf8"),
      Math.floor(MAX_BYTES / 3) * 3
    )
  })
})

describe("@themattic/theme Project file (themattic.json) schema", () => {
  it("round-trips a complete Draft losslessly", () => {
    const draft = sampleDraft()
    const raw = exportProjectFile(draft)
    const parsedJson = JSON.parse(raw) as Record<string, unknown>
    assert.equal(parsedJson.format, "themattic.project")
    assert.equal(parsedJson.version, 1)

    const result = parseProjectFile(raw, { knownThemes, knownPalettes })
    assert.equal(result.ok, true)
    if (result.ok) {
      assert.deepEqual(result.draft, draft)
    }
  })

  it("supports lossless round-trip for a partial single-mode Imported theme", () => {
    const imported: Draft = {
      source: {
        kind: "imported",
        theme: {
          light: { primary: "#2563eb", background: "#ffffff" },
          dark: {},
        },
      },
      palette: "",
      mode: "light",
      edits: { light: {}, dark: {} },
    }
    const raw = exportProjectFile(imported)
    const result = parseProjectFile(raw, { knownThemes, knownPalettes })
    assert.equal(result.ok, true)
    if (result.ok) {
      assert.deepEqual(result.draft, imported)
    }
  })

  it("rejects malformed JSON, legacy format, unsupported version, unknown theme, and unsafe CSS", () => {
    const valid = sampleDraft()

    // Malformed JSON
    assert.equal(
      parseProjectFile("{not json", { knownThemes, knownPalettes }).ok,
      false
    )

    // Legacy prototype format "themattic.core"
    const legacy = JSON.stringify({
      format: "themattic.core",
      version: 1,
      draft: valid,
    })
    assert.equal(
      parseProjectFile(legacy, { knownThemes, knownPalettes }).ok,
      false
    )

    // Unsupported version
    const futureVersion = JSON.stringify({
      format: "themattic.project",
      version: 2,
      draft: valid,
    })
    assert.equal(
      parseProjectFile(futureVersion, { knownThemes, knownPalettes }).ok,
      false
    )

    // Unsafe CSS declaration: semicolon injection
    const injected = exportProjectFile({
      ...valid,
      edits: {
        light: { radius: "12px; color:red" },
        dark: {},
      },
    })
    assert.equal(
      parseProjectFile(injected, { knownThemes, knownPalettes }).ok,
      false
    )

    // Unsafe CSS declaration: url(...)
    const urlPayload = exportProjectFile({
      ...valid,
      edits: {
        light: { "tm-page-image": "url(https://evil.example/bg.png)" },
        dark: {},
      },
    })
    assert.equal(
      parseProjectFile(urlPayload, { knownThemes, knownPalettes }).ok,
      false
    )

    // Unknown preset name
    const unknownTheme = exportProjectFile({
      ...valid,
      source: { kind: "preset", name: "NonExistentPreset" },
    })
    assert.equal(
      parseProjectFile(unknownTheme, { knownThemes, knownPalettes }).ok,
      false
    )

    // Unknown palette
    const unknownPalette = exportProjectFile({
      ...valid,
      palette: "NoSuchPalette",
    })
    assert.equal(
      parseProjectFile(unknownPalette, { knownThemes, knownPalettes }).ok,
      false
    )

    // Empty imported Theme
    const emptyImported = exportProjectFile({
      ...valid,
      source: { kind: "imported", theme: { light: {}, dark: {} } },
      palette: "",
    })
    assert.equal(
      parseProjectFile(emptyImported, { knownThemes, knownPalettes }).ok,
      false
    )
  })

  it("rejects prototype-polluting token keys (constructor, prototype) in project files and sanitizes them in stored drafts", () => {
    const valid = sampleDraft()

    for (const key of ["constructor", "prototype"]) {
      const editsRaw = JSON.stringify({
        format: "themattic.project",
        version: 1,
        draft: {
          ...valid,
          edits: {
            light: { primary: "#2563eb", [key]: "#ff0000" },
            dark: {},
          },
        },
      })
      const editsRes = parseProjectFile(editsRaw, {
        knownThemes,
        knownPalettes,
      })
      assert.equal(editsRes.ok, false, `expected edits.${key} to be rejected`)

      const importedRaw = JSON.stringify({
        format: "themattic.project",
        version: 1,
        draft: {
          ...valid,
          source: {
            kind: "imported",
            theme: {
              light: { primary: "#2563eb", [key]: "#ff0000" },
              dark: {},
            },
          },
          palette: "",
          edits: { light: {}, dark: {} },
        },
      })
      const importedRes = parseProjectFile(importedRaw, {
        knownThemes,
        knownPalettes,
      })
      assert.equal(
        importedRes.ok,
        false,
        `expected source.theme.${key} to be rejected`
      )
    }

    const storedRaw = JSON.stringify({
      version: 1,
      draft: {
        source: { kind: "preset", name: "Linear" },
        palette: "",
        mode: "light",
        edits: {
          light: {
            primary: "#2563eb",
            constructor: "#ff0000",
            prototype: "#00ff00",
          },
          dark: {},
        },
      },
    })
    const storedRes = parseStoredDraft(storedRaw, {
      knownThemes,
      knownPalettes,
    })
    assert.equal(storedRes.kind, "sanitized")
    if (storedRes.kind === "sanitized") {
      assert.deepEqual(storedRes.draft.edits.light, { primary: "#2563eb" })
      assert.equal(
        Object.prototype.hasOwnProperty.call(
          storedRes.draft.edits.light,
          "constructor"
        ),
        false
      )
      assert.equal(
        Object.prototype.hasOwnProperty.call(
          storedRes.draft.edits.light,
          "prototype"
        ),
        false
      )
      assert.deepEqual([...storedRes.prunedTokens].sort(), [
        "constructor",
        "prototype",
      ])
    }
  })

  it("rejects raw own __proto__ keys in parseProjectFile and sanitizes them in parseStoredDraft", () => {
    const protoEditsProject = `{"format":"themattic.project","version":1,"draft":{"source":{"kind":"preset","name":"Linear"},"palette":"","mode":"light","edits":{"light":{"__proto__":"#ff0000","primary":"#2563eb"},"dark":{}}}}`
    assert.equal(
      parseProjectFile(protoEditsProject, { knownThemes, knownPalettes }).ok,
      false
    )

    const protoEditsDraft = `{"version":1,"draft":{"source":{"kind":"preset","name":"Linear"},"palette":"","mode":"light","edits":{"light":{"__proto__":"#ff0000","primary":"#2563eb"},"dark":{}}}}`
    const editsDraftRes = parseStoredDraft(protoEditsDraft, {
      knownThemes,
      knownPalettes,
    })
    assert.equal(editsDraftRes.kind, "sanitized")
    if (editsDraftRes.kind === "sanitized") {
      assert.deepEqual(editsDraftRes.draft.edits.light, { primary: "#2563eb" })
      assert.deepEqual(editsDraftRes.prunedTokens, ["__proto__"])
      assert.equal(
        Object.hasOwn(editsDraftRes.draft.edits.light, "__proto__"),
        false
      )
    }

    // Non-string __proto__ value in edits fails schema (corrupt)
    const badTypeProtoDraft = `{"version":1,"draft":{"source":{"kind":"preset","name":"Linear"},"palette":"","mode":"light","edits":{"light":{"__proto__":123,"primary":"#2563eb"},"dark":{}}}}`
    assert.equal(
      parseStoredDraft(badTypeProtoDraft, { knownThemes, knownPalettes }).kind,
      "corrupt"
    )

    // __proto__ in imported source theme alongside valid token
    const protoImportedProject = `{"format":"themattic.project","version":1,"draft":{"source":{"kind":"imported","theme":{"light":{"background":"oklch(1 0 0)","__proto__":"oklch(0 0 0)"},"dark":{}}},"palette":"","mode":"light","edits":{"light":{},"dark":{}}}}`
    assert.equal(
      parseProjectFile(protoImportedProject, { knownThemes, knownPalettes }).ok,
      false
    )
    const protoImportedDraft = `{"version":1,"draft":{"source":{"kind":"imported","theme":{"light":{"background":"oklch(1 0 0)","__proto__":"oklch(0 0 0)"},"dark":{}}},"palette":"","mode":"light","edits":{"light":{},"dark":{}}}}`
    const importedDraftRes = parseStoredDraft(protoImportedDraft, {
      knownThemes,
      knownPalettes,
    })
    assert.equal(importedDraftRes.kind, "sanitized")
    if (importedDraftRes.kind === "sanitized") {
      assert.deepEqual(importedDraftRes.prunedTokens, ["__proto__"])
      assert.equal(importedDraftRes.draft.source.kind, "imported")
      if (importedDraftRes.draft.source.kind === "imported") {
        assert.deepEqual(importedDraftRes.draft.source.theme.light, {
          background: "oklch(1 0 0)",
        })
      }
    }

    // __proto__ ONLY in imported source theme -> rejected / corrupt
    const protoOnlyImportedProject = `{"format":"themattic.project","version":1,"draft":{"source":{"kind":"imported","theme":{"light":{"__proto__":"oklch(0 0 0)"},"dark":{}}},"palette":"","mode":"light","edits":{"light":{},"dark":{}}}}`
    assert.equal(
      parseProjectFile(protoOnlyImportedProject, { knownThemes, knownPalettes })
        .ok,
      false
    )
    const protoOnlyImportedDraft = `{"version":1,"draft":{"source":{"kind":"imported","theme":{"light":{"__proto__":"oklch(0 0 0)"},"dark":{}}},"palette":"","mode":"light","edits":{"light":{},"dark":{}}}}`
    assert.equal(
      parseStoredDraft(protoOnlyImportedDraft, { knownThemes, knownPalettes })
        .kind,
      "corrupt"
    )

    // __proto__ in surfacePlans -> rejected in project file, sanitized in stored draft
    const protoSurfacePlansProject = `{"format":"themattic.project","version":1,"draft":{"source":{"kind":"preset","name":"Linear"},"palette":"","mode":"light","edits":{"light":{},"dark":{}},"surfacePlans":{"__proto__":{"enabled":true}}}}`
    const protoSurfacePlansRes = parseProjectFile(protoSurfacePlansProject, {
      knownThemes,
      knownPalettes,
    })
    assert.equal(protoSurfacePlansRes.ok, false)
    if (!protoSurfacePlansRes.ok) {
      assert.match(protoSurfacePlansRes.error, /Unknown Surface plan palette/)
    }
    const protoSurfacePlansDraft = `{"version":1,"draft":{"source":{"kind":"preset","name":"Linear"},"palette":"","mode":"light","edits":{"light":{},"dark":{}},"surfacePlans":{"__proto__":{"enabled":true}}}}`
    const surfacePlansDraftRes = parseStoredDraft(protoSurfacePlansDraft, {
      knownThemes,
      knownPalettes,
    })
    assert.equal(surfacePlansDraftRes.kind, "sanitized")
    if (surfacePlansDraftRes.kind === "sanitized") {
      assert.equal(surfacePlansDraftRes.resetUnknownPalette, true)
      assert.equal(surfacePlansDraftRes.draft.surfacePlans, undefined)
    }

    // Unknown palette key in surfacePlans -> rejected in project file with Surface plan error wording
    const unknownSurfacePlanRes = parseProjectFile(
      exportProjectFile({
        ...sampleDraft(),
        surfacePlans: { "Unknown Palette": { enabled: true } },
      }),
      { knownThemes, knownPalettes }
    )
    assert.equal(unknownSurfacePlanRes.ok, false)
    if (!unknownSurfacePlanRes.ok) {
      assert.equal(
        unknownSurfacePlanRes.error,
        "Unknown Surface plan palette “Unknown Palette”."
      )
    }

    // __proto__ inside Surface plan overrides -> rejected / corrupt
    const basePlanJson = JSON.stringify(
      seedPlans({
        light: { background: "#ffffff", primary: "#2563eb" },
        dark: { background: "#09090b", primary: "#60a5fa" },
      }).light
    ).replace(
      '"overrides":{}',
      '"overrides":{"__proto__":{"kind":"fixed","value":[50,0,0,1]}}'
    )
    const protoPlanProject = `{"format":"themattic.project","version":1,"draft":{"source":{"kind":"preset","name":"Linear"},"palette":"","mode":"light","edits":{"light":{},"dark":{}},"surfacePlans":{"default":{"enabled":true,"light":${basePlanJson}}}}}`
    assert.equal(
      parseProjectFile(protoPlanProject, { knownThemes, knownPalettes }).ok,
      false
    )
    const protoPlanDraft = `{"version":1,"draft":{"source":{"kind":"preset","name":"Linear"},"palette":"","mode":"light","edits":{"light":{},"dark":{}},"surfacePlans":{"default":{"enabled":true,"light":${basePlanJson}}}}}`
    assert.equal(
      parseStoredDraft(protoPlanDraft, { knownThemes, knownPalettes }).kind,
      "corrupt"
    )
  })
})

describe("@themattic/theme stored Draft (themattic.studio.draft) parsing & sanitization", () => {
  it("round-trips a valid versioned stored Draft envelope cleanly", () => {
    const draft = sampleDraft()
    const raw = serializeStoredDraft(draft)
    const parsedJson = JSON.parse(raw) as Record<string, unknown>
    assert.equal(parsedJson.version, 1)

    const result = parseStoredDraft(raw, { knownThemes, knownPalettes })
    assert.equal(result.kind, "ok")
    if (result.kind === "ok") {
      assert.deepEqual(result.draft, draft)
    }
  })

  it("prunes ONLY invalid declarations and falls back unknown Palette while keeping valid edits", () => {
    const draft: Draft = {
      source: { kind: "preset", name: "Linear" },
      palette: "Unknown Retired Palette",
      mode: "dark",
      edits: {
        light: {
          primary: "#2563eb",
          radius: "12px; color:red",
          "tm-page-image": "url(https://evil.test/x.png)",
          "studio-chrome-bg": "#000000",
        },
        dark: {
          background: "#0b0b0c",
          border: "bad !important",
        },
      },
      surfacePlans: {
        "Unknown Retired Palette": { enabled: true },
        default: { enabled: true },
      },
    }
    const raw = serializeStoredDraft(draft)
    const result = parseStoredDraft(raw, { knownThemes, knownPalettes })
    assert.equal(result.kind, "sanitized")
    if (result.kind === "sanitized") {
      assert.equal(result.draft.palette, "")
      assert.equal(result.resetUnknownPalette, true)
      assert.equal(result.prunedTokens.length, 4)
      assert.deepEqual(result.draft.edits.light, { primary: "#2563eb" })
      assert.deepEqual(result.draft.edits.dark, { background: "#0b0b0c" })
      assert.deepEqual(Object.keys(result.draft.surfacePlans ?? {}), [
        "default",
      ])
    }
  })

  it("enforces pure semantic token validation by default in Node and applies optional CssBrowserCheck probing", () => {
    const semanticallyInvalidCases: Array<[string, string]> = [
      ["tm-scale", "999%"],
      ["primary", "500"],
      ["tm-frame-shape", "triangle"],
      ["radius", "initial"],
    ]

    for (const [key, value] of semanticallyInvalidCases) {
      const projectRaw = exportProjectFile({
        ...sampleDraft(),
        edits: {
          light: { primary: "#2563eb", [key]: value },
          dark: {},
        },
      })
      const projectRes = parseProjectFile(projectRaw, {
        knownThemes,
        knownPalettes,
      })
      assert.equal(
        projectRes.ok,
        false,
        `parseProjectFile must reject --${key}: ${value} by default in Node`
      )
    }

    const storedInvalidRaw = serializeStoredDraft({
      source: { kind: "preset", name: "Linear" },
      palette: "",
      mode: "dark",
      edits: {
        light: {
          primary: "#2563eb",
          "tm-scale": "999%",
          background: "500",
          "tm-frame-shape": "triangle",
          radius: "initial",
        },
        dark: {},
      },
    })
    const pureSanitized = parseStoredDraft(storedInvalidRaw, {
      knownThemes,
      knownPalettes,
    })
    assert.equal(pureSanitized.kind, "sanitized")
    if (pureSanitized.kind === "sanitized") {
      assert.deepEqual(pureSanitized.draft.edits.light, { primary: "#2563eb" })
      assert.deepEqual([...pureSanitized.prunedTokens].sort(), [
        "background",
        "radius",
        "tm-frame-shape",
        "tm-scale",
      ])
    }

    const fakeBrowserCheck: CssBrowserCheck = {
      probeDeclaration: (value) => !value.includes("bad-probe"),
      supportsProperty: (prop, value) =>
        !(prop === "padding-left" && value.startsWith("-")),
    }
    const browserRejectedDraft: Draft = {
      source: { kind: "preset", name: "Linear" },
      palette: "",
      mode: "dark",
      edits: {
        light: {
          primary: "#2563eb",
          "shadow-blur": "-1px",
          "tm-page-image": "linear-gradient(bad-probe, red)",
        },
        dark: {},
      },
    }

    // Without browserCheck, pure validation accepts these syntax-safe declarations
    assert.equal(
      parseProjectFile(exportProjectFile(browserRejectedDraft), {
        knownThemes,
        knownPalettes,
      }).ok,
      true
    )

    // With browserCheck, parseProjectFile rejects and parseStoredDraft prunes them
    assert.equal(
      parseProjectFile(exportProjectFile(browserRejectedDraft), {
        knownThemes,
        knownPalettes,
        browserCheck: fakeBrowserCheck,
      }).ok,
      false
    )
    const browserSanitized = parseStoredDraft(
      serializeStoredDraft(browserRejectedDraft),
      {
        knownThemes,
        knownPalettes,
        browserCheck: fakeBrowserCheck,
      }
    )
    assert.equal(browserSanitized.kind, "sanitized")
    if (browserSanitized.kind === "sanitized") {
      assert.deepEqual(browserSanitized.draft.edits.light, {
        primary: "#2563eb",
      })
      assert.deepEqual([...browserSanitized.prunedTokens].sort(), [
        "shadow-blur",
        "tm-page-image",
      ])
    }
  })

  it("reports corrupt for malformed JSON, missing version envelope, incompatible version, or unknown theme", () => {
    assert.equal(
      parseStoredDraft("{bad json", { knownThemes, knownPalettes }).kind,
      "corrupt"
    )
    assert.equal(
      parseStoredDraft(JSON.stringify(sampleDraft()), {
        knownThemes,
        knownPalettes,
      }).kind,
      "corrupt"
    )
    assert.equal(
      parseStoredDraft(JSON.stringify({ version: 2, draft: sampleDraft() }), {
        knownThemes,
        knownPalettes,
      }).kind,
      "corrupt"
    )
    assert.equal(
      parseStoredDraft(
        JSON.stringify({
          version: 1,
          draft: {
            ...sampleDraft(),
            source: { kind: "preset", name: "Bogus" },
          },
        }),
        { knownThemes, knownPalettes }
      ).kind,
      "corrupt"
    )
  })

  it("keeps a stored imported Draft and prunes only its invalid declarations", () => {
    const raw = serializeStoredDraft({
      source: {
        kind: "imported",
        theme: {
          light: { primary: "#2563eb", radius: "12px; color:red" },
          dark: { background: "#0b0b0c" },
        },
      },
      palette: "",
      mode: "light",
      edits: { light: {}, dark: {} },
    })
    const result = parseStoredDraft(raw, { knownThemes, knownPalettes })
    assert.equal(result.kind, "sanitized")
    if (result.kind === "sanitized") {
      assert.deepEqual(result.draft.source, {
        kind: "imported",
        theme: {
          light: { primary: "#2563eb" },
          dark: { background: "#0b0b0c" },
        },
      })
      assert.deepEqual(result.prunedTokens, ["radius"])
    }

    const nothingLeft = serializeStoredDraft({
      source: {
        kind: "imported",
        theme: { light: { radius: "12px; color:red" }, dark: {} },
      },
      palette: "",
      mode: "light",
      edits: { light: {}, dark: {} },
    })
    assert.equal(
      parseStoredDraft(nothingLeft, { knownThemes, knownPalettes }).kind,
      "corrupt"
    )
  })

  it("rejects the retired name/custom Draft shape and sources that mix both kinds", () => {
    const edits = { light: {}, dark: {} }
    const theme = { light: { primary: "#2563eb" }, dark: {} }
    const retiredPreset = {
      name: "Linear",
      palette: "",
      mode: "dark",
      edits,
      custom: null,
    }
    const retiredImported = {
      name: "Imported",
      palette: "",
      mode: "dark",
      edits,
      custom: theme,
    }
    const mixedSource = {
      source: { kind: "preset", name: "Linear", theme },
      palette: "",
      mode: "dark",
      edits,
    }
    const namedImport = {
      source: { kind: "imported", name: "Imported", theme },
      palette: "",
      mode: "dark",
      edits,
    }

    const retiredRecipes = {
      source: { kind: "preset", name: "Linear" },
      palette: "",
      mode: "dark",
      edits,
      recipes: { default: { enabled: true } },
    }

    for (const draft of [
      retiredPreset,
      retiredImported,
      mixedSource,
      namedImport,
      retiredRecipes,
    ]) {
      const label = JSON.stringify(draft)
      assert.equal(
        parseStoredDraft(JSON.stringify({ version: 1, draft }), {
          knownThemes,
          knownPalettes,
        }).kind,
        "corrupt",
        label
      )
      assert.equal(
        parseProjectFile(
          JSON.stringify({
            format: "themattic.project",
            version: 1,
            draft,
          }),
          { knownThemes, knownPalettes }
        ).ok,
        false,
        label
      )
    }
  })
})
