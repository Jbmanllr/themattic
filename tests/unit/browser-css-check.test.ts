import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { activeEditedKeys } from "@themattic/theme"
import { browserCssCheck } from "../../src/lib/browserCssCheck.ts"

describe("Studio editor helpers", () => {
  it("activeEditedKeys excludes light-only edits to dark-owned tokens in dark mode", () => {
    const edits = {
      light: {
        "tm-switch-off-opacity": "50%",
        "tm-outline-active": "25%",
        "tm-field-focus-edge": "#ff0000",
        "tm-card-space": "20px",
      },
      dark: {
        radius: "1rem",
      },
    }
    const sourceDark = {
      "tm-switch-off-opacity": "30%",
      "tm-outline-active": "12%",
      "tm-field-focus-edge": "var(--tm-field-border)",
    }

    const darkKeys = activeEditedKeys(edits, "dark", sourceDark)
    assert.equal(darkKeys.has("tm-switch-off-opacity"), false)
    assert.equal(darkKeys.has("tm-outline-active"), false)
    assert.equal(darkKeys.has("tm-field-focus-edge"), false)
    assert.equal(darkKeys.has("tm-card-space"), true)
    assert.equal(darkKeys.has("radius"), true)

    const lightKeys = activeEditedKeys(edits, "light", sourceDark)
    assert.equal(lightKeys.has("tm-switch-off-opacity"), true)
    assert.equal(lightKeys.has("tm-outline-active"), true)
    assert.equal(lightKeys.has("tm-field-focus-edge"), true)
    assert.equal(lightKeys.has("radius"), false)
  })

  it("browserCssCheck fails open cleanly in non-DOM Node environments", () => {
    assert.equal(browserCssCheck.probeDeclaration("rgb(1, 2, 3)"), true)
    assert.equal(browserCssCheck.supportsProperty("color", "#2563eb"), true)
  })
})
