import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  DRAFT_SCHEMA_VERSION,
  PROJECT_FORMAT,
  PROJECT_SCHEMA_VERSION,
  consumerTheme,
  isSafeCssValue,
  isValidTokenKey,
  parseProjectFile,
  parseStoredDraft,
  seed,
  serializeConsumerThemeCss,
  serializeProjectFile,
  serializeStoredDraft,
  serializeThemeCss,
  setRule,
  studioOnlyTokens,
  type Draft,
} from "../src/index.ts"

const knownThemes = new Set(["Linear", "Nova", "Glass"])
const knownPalettes = new Set(["Default", "Amber Minimal", "Violet Bloom"])

function sampleDraft(): Draft {
  const lightPlan = setRule(
    seed({ background: "#ffffff", primary: "#2563eb" }, "light"),
    "card",
    "control",
    { kind: "fixed", value: [92, 4, 240, 1] }
  )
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
    recipes: {
      "Amber Minimal": {
        enabled: true,
        light: lightPlan,
      },
    },
    links: { spacing: true, padding: false, gap: true },
  }
}

describe("@themattic/theme format constants, CSS serialization & safe CSS validation", () => {
  it("exports canonical format identifiers and schema versions", () => {
    assert.equal(PROJECT_FORMAT, "themattic.project")
    assert.equal(DRAFT_SCHEMA_VERSION, 1)
    assert.equal(PROJECT_SCHEMA_VERSION, 1)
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
      draft.edits.light[key] = "0"
      const reopened = parseProjectFile(serializeProjectFile(draft), {
        knownThemes,
        knownPalettes,
      })
      assert.equal(reopened.ok && reopened.draft.edits.light[key], "0")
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
})

describe("@themattic/theme Project file (themattic.json) schema", () => {
  it("round-trips a complete Draft losslessly", () => {
    const draft = sampleDraft()
    const raw = serializeProjectFile(draft)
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
    const raw = serializeProjectFile(imported)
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
    const injected = serializeProjectFile({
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
    const urlPayload = serializeProjectFile({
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
    const unknownTheme = serializeProjectFile({
      ...valid,
      source: { kind: "preset", name: "NonExistentPreset" },
    })
    assert.equal(
      parseProjectFile(unknownTheme, { knownThemes, knownPalettes }).ok,
      false
    )

    // Unknown palette
    const unknownPalette = serializeProjectFile({
      ...valid,
      palette: "NoSuchPalette",
    })
    assert.equal(
      parseProjectFile(unknownPalette, { knownThemes, knownPalettes }).ok,
      false
    )

    // Empty imported Theme
    const emptyImported = serializeProjectFile({
      ...valid,
      source: { kind: "imported", theme: { light: {}, dark: {} } },
      palette: "",
    })
    assert.equal(
      parseProjectFile(emptyImported, { knownThemes, knownPalettes }).ok,
      false
    )
  })

  it("rejects prototype-polluting token keys (constructor, prototype, __proto__) in project files and sanitizes them in stored drafts", () => {
    const valid = sampleDraft()

    for (const key of ["constructor", "prototype"]) {
      const editsRaw = JSON.stringify({
        format: PROJECT_FORMAT,
        version: PROJECT_SCHEMA_VERSION,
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
        format: PROJECT_FORMAT,
        version: PROJECT_SCHEMA_VERSION,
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

    const protoRaw = `{"format":"themattic.project","version":1,"draft":{"source":{"kind":"preset","name":"Linear"},"palette":"","mode":"light","edits":{"light":{"__proto__":"#ff0000","primary":"#2563eb"},"dark":{}}}}`
    const protoRes = parseProjectFile(protoRaw, { knownThemes, knownPalettes })
    if (protoRes.ok) {
      assert.equal(
        Object.prototype.hasOwnProperty.call(
          protoRes.draft.edits.light,
          "__proto__"
        ),
        false
      )
    }

    const storedRaw = JSON.stringify({
      version: DRAFT_SCHEMA_VERSION,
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
      recipes: {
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
      assert.deepEqual(Object.keys(result.draft.recipes ?? {}), ["default"])
    }
  })

  it("supports custom token validator callback for browser-level CSS validation during partial sanitization", () => {
    const draft: Draft = {
      source: { kind: "preset", name: "Linear" },
      palette: "",
      mode: "dark",
      edits: {
        light: {
          primary: "#2563eb",
          "tm-scale": "999%",
        },
        dark: {},
      },
    }
    const raw = serializeStoredDraft(draft)
    const result = parseStoredDraft(raw, {
      knownThemes,
      knownPalettes,
      validateToken: (k, v) => (k === "tm-scale" ? undefined : v),
    })
    assert.equal(result.kind, "sanitized")
    if (result.kind === "sanitized") {
      assert.deepEqual(result.draft.edits.light, { primary: "#2563eb" })
      assert.deepEqual(result.prunedTokens, ["tm-scale"])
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

    for (const draft of [
      retiredPreset,
      retiredImported,
      mixedSource,
      namedImport,
    ]) {
      const label = JSON.stringify(draft)
      assert.equal(
        parseStoredDraft(
          JSON.stringify({ version: DRAFT_SCHEMA_VERSION, draft }),
          { knownThemes, knownPalettes }
        ).kind,
        "corrupt",
        label
      )
      assert.equal(
        parseProjectFile(
          JSON.stringify({
            format: PROJECT_FORMAT,
            version: PROJECT_SCHEMA_VERSION,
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
