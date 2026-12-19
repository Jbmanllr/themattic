import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  CHART_DOT_KEYS,
  SHARED_PAINT_KEYS,
  SHARED_PAINT_LABELS,
  chartsAndStatusTokens,
  directOverrideTokens,
  fontChoices,
  groupForToken,
  tokenGroups,
} from "../../src/inspector/foundationTokens.ts"

describe("foundationTokens catalog & helpers", () => {
  it("maps every cataloged color token back to its owning accordion group", () => {
    assert.equal(tokenGroups.length, 6)
    for (const group of tokenGroups) {
      assert.ok(group.items.length > 0)
      for (const item of group.items) {
        assert.equal(groupForToken(item.token), group.title)
      }
    }
    assert.equal(groupForToken("tm-button-outline-hover"), "Hover overrides")
    assert.equal(groupForToken("tm-button-ghost-hover"), "Hover overrides")
    assert.equal(groupForToken("unknown-token"), "Brand & States")
  })

  it("provides consistent shared paint metadata, chart dots, and fallback resolution", () => {
    assert.equal(CHART_DOT_KEYS.length, 5)
    assert.ok(SHARED_PAINT_KEYS.includes("tm-surface-image"))
    assert.equal(SHARED_PAINT_LABELS["tm-surface-image"], "Shared panels")
    assert.ok(chartsAndStatusTokens.some((item) => item.token === "chart-1"))
    assert.ok(
      directOverrideTokens.some(
        (item) => item.token === "tm-action-primary-hover"
      )
    )

    const hoverSpec = directOverrideTokens.find(
      (item) => item.token === "tm-button-primary-hover"
    )
    assert.ok(hoverSpec?.fallback)
    assert.equal(hoverSpec.fallback({ primary: "#111111" }), "#111111")
    assert.equal(
      hoverSpec.fallback({
        "tm-action-primary-hover": "#222222",
        primary: "#111111",
      }),
      "#222222"
    )
  })

  it("formats CSS variable font stacks and deduplicates repeated family labels", () => {
    const items = fontChoices([
      "var(--font-sans)",
      '"Inter Variable", sans-serif',
      "'Inter Variable', system-ui",
      "var(--font-serif)",
      "var(--font-mono)",
      "",
      "system-ui",
    ])
    assert.deepEqual(items, [
      { value: "var(--font-sans)", label: "Font sans" },
      { value: '"Inter Variable", sans-serif', label: "Inter Variable" },
      { value: "var(--font-serif)", label: "Font serif" },
      { value: "var(--font-mono)", label: "Font mono" },
      { value: "system-ui", label: "system-ui" },
    ])
  })
})
