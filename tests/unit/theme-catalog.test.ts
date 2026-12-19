import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { themeCatalogSchema } from "@themattic/theme"
import themesJson from "../../src/generated/themes.json" with { type: "json" }

const theme = {
  light: { background: "oklch(1 0 0)", radius: "0.5rem" },
  dark: { background: "oklch(0.2 0 0)", radius: "0.5rem" },
}

describe("Theme catalog validation", () => {
  it("accepts the generated Preset catalog without altering Themes, tokens, or their order", () => {
    const catalog = themeCatalogSchema.parse(themesJson)

    assert.ok(Object.keys(catalog).length > 0)
    assert.deepEqual(catalog, themesJson)
    assert.equal(JSON.stringify(catalog), JSON.stringify(themesJson))
  })

  it("rejects malformed catalogs instead of repairing them", () => {
    const malformed: Record<string, unknown> = {
      "catalog is not an object": [theme],
      "catalog is null": null,
      "Theme is missing a mode": { Nova: { light: theme.light } },
      "Theme is not an object": { Nova: "oklch(1 0 0)" },
      "token value is not a string": {
        Nova: { ...theme, dark: { ...theme.dark, radius: 8 } },
      },
      "Theme carries an unknown key": {
        Nova: { ...theme, sepia: theme.light },
      },
    }

    for (const [label, catalog] of Object.entries(malformed)) {
      assert.equal(themeCatalogSchema.safeParse(catalog).success, false, label)
    }
  })
})
