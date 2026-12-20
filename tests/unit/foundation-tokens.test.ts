import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  directOverrideTokens,
  fontChoices,
  groupForToken,
  tokenGroups,
} from "../../src/inspector/foundationTokens.ts"

describe("foundationTokens catalog & helpers", () => {
  it("assigns every token in tokenGroups uniquely and routes hover overrides and unknown tokens", () => {
    const seen = new Set<string>()
    for (const group of tokenGroups) {
      for (const item of group.items) {
        assert.equal(
          seen.has(item.token),
          false,
          `duplicate token across foundation groups: ${item.token}`
        )
        seen.add(item.token)
      }
    }
    assert.equal(groupForToken("tm-button-outline-hover"), "Hover overrides")
    assert.equal(groupForToken("tm-button-ghost-hover"), "Hover overrides")
    assert.equal(groupForToken("unknown-token"), "Brand & States")
  })

  it("resolves direct hover override fallback chain from action hover before primary", () => {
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
