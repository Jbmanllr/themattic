import { describe, it } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join, resolve } from "node:path"
import {
  MAX_ALTERNATIVES_PER_SITE,
  attachTransitions,
  transitions,
  validateTransitions,
} from "../gen/transitions.mjs"
import { applyFileRules } from "../src/tokens.mjs"

const coreRoot = resolve(import.meta.dirname, "..")
const pkg = JSON.parse(readFileSync(join(coreRoot, "package.json"), "utf8"))
const rulesDoc = JSON.parse(readFileSync(join(coreRoot, "rules.json"), "utf8"))

describe("Core transitions registry invariants", () => {
  it("validates the active transitions registry against package.json version", () => {
    assert.doesNotThrow(() => validateTransitions(transitions, pkg.version))
    assert.equal(MAX_ALTERNATIVES_PER_SITE, 2)
  })

  it("rejects more than 2 alternatives per site key", () => {
    const tooMany = {
      "button.tsx": {
        "buttonVariants/variant/default": [
          { deprecatedIn: "0.1.1", removeIn: "0.2.0", note: "a", replace: {} },
          { deprecatedIn: "0.1.2", removeIn: "0.2.0", note: "b", replace: {} },
          { deprecatedIn: "0.1.3", removeIn: "0.2.0", note: "c", replace: {} },
        ],
      },
    }
    assert.throws(
      () => validateTransitions(tooMany, "0.1.3"),
      /max allowed is 2/
    )
  })

  it("rejects transitions exceeding one 0.x minor release window", () => {
    const tooWide = {
      "button.tsx": {
        "buttonVariants/variant/default": [
          {
            deprecatedIn: "0.1.1",
            removeIn: "0.3.0",
            note: "too wide",
            replace: {},
          },
        ],
      },
    }
    assert.throws(
      () => validateTransitions(tooWide, "0.1.1"),
      /exceeds one 0\.x minor window/
    )
  })

  it("rejects expired transitions where removeIn <= package.json version", () => {
    const expired = {
      "button.tsx": {
        "buttonVariants/variant/default": [
          {
            deprecatedIn: "0.1.1",
            removeIn: "0.2.0",
            note: "expired at 0.2.0",
            replace: {},
          },
        ],
      },
    }
    assert.throws(
      () => validateTransitions(expired, "0.2.0"),
      /Expired transition/
    )
  })

  it("rejects non-declarative keys in transition rules", () => {
    const imperative = {
      "button.tsx": {
        "buttonVariants/variant/default": [
          {
            deprecatedIn: "0.1.1",
            removeIn: "0.2.0",
            note: "bad",
            transform: () => "",
          },
        ],
      },
    }
    assert.throws(
      () => validateTransitions(imperative, "0.1.1"),
      /Disallowed key/
    )
  })

  it("evaluates primary first, then alternatives reverse-chronologically, and preserves output equivalence", () => {
    const clonedFiles = structuredClone(rulesDoc.files)
    const secondaryRule = clonedFiles["button.tsx"].find(
      (r) => r.key === "buttonVariants/variant/secondary"
    )
    const stockButton = readFileSync(join(coreRoot, "stock/button.tsx"), "utf8")
    const currentHover =
      "hover:bg-[color-mix(in_oklch,var(--secondary),var(--foreground)_5%)]"
    const hoverTarget = secondaryRule.replace[currentHover]

    const altReplace = { ...secondaryRule.replace }
    delete altReplace[currentHover]
    altReplace["hover:bg-secondary/80"] = hoverTarget

    attachTransitions(
      clonedFiles,
      {
        "button.tsx": {
          "buttonVariants/variant/secondary": [
            {
              deprecatedIn: "0.1.0",
              removeIn: "0.2.0",
              note: "older fallback",
              replace: altReplace,
            },
            {
              deprecatedIn: "0.1.2",
              removeIn: "0.2.0",
              note: "newer fallback",
              replace: altReplace,
            },
          ],
        },
      },
      "0.1.2"
    )

    const primaryOut = applyFileRules(
      "button.tsx",
      stockButton,
      clonedFiles["button.tsx"]
    )
    assert.equal(primaryOut.errors.length, 0)
    assert.equal(primaryOut.warnings.length, 0)

    const legacyButton = stockButton.replace(
      currentHover,
      "hover:bg-secondary/80"
    )
    const legacyOut = applyFileRules(
      "button.tsx",
      legacyButton,
      clonedFiles["button.tsx"]
    )
    assert.equal(legacyOut.errors.length, 0)
    assert.equal(legacyOut.warnings.length, 1)
    assert.equal(legacyOut.warnings[0].deprecatedIn, "0.1.2")
    assert.equal(legacyOut.text, primaryOut.text)

    // Structural break still fails closed even with alternatives present
    const broken = stockButton.replace("bg-secondary", "bg-cyan-500")
    const brokenOut = applyFileRules(
      "button.tsx",
      broken,
      clonedFiles["button.tsx"]
    )
    assert.ok(brokenOut.errors.length > 0)
  })
})
