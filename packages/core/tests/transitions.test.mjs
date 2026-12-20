import { describe, it } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join, resolve } from "node:path"
import { attachTransitions, transitions } from "../gen/transitions.mjs"
import { applyFileRules } from "../src/tokens.mjs"

const coreRoot = resolve(import.meta.dirname, "..")
const pkg = JSON.parse(readFileSync(join(coreRoot, "package.json"), "utf8"))
const rulesDoc = JSON.parse(readFileSync(join(coreRoot, "rules.json"), "utf8"))

describe("Core transitions registry invariants", () => {
  it("attaches and validates the active transitions registry against rules.json and package.json version", () => {
    assert.doesNotThrow(() =>
      attachTransitions(
        structuredClone(rulesDoc.files),
        transitions,
        pkg.version
      )
    )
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
      () =>
        attachTransitions(structuredClone(rulesDoc.files), tooMany, "0.1.3"),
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
      () =>
        attachTransitions(structuredClone(rulesDoc.files), tooWide, "0.1.1"),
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
      () =>
        attachTransitions(structuredClone(rulesDoc.files), expired, "0.2.0"),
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
      () =>
        attachTransitions(structuredClone(rulesDoc.files), imperative, "0.1.1"),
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

  it("validates optional targetMatch as a non-empty array of non-empty strings", () => {
    const badValues = [[], "data-active:bg-background", [123], [""], ["   "]]
    for (const targetMatch of badValues) {
      assert.throws(
        () =>
          attachTransitions(
            structuredClone(rulesDoc.files),
            {
              "tabs.tsx": {
                "TabsTrigger/cn": [
                  {
                    targetMatch,
                    deprecatedIn: "0.1.1",
                    removeIn: "0.2.0",
                    note: "bad targetMatch",
                    replace: {},
                  },
                ],
              },
            },
            "0.1.1"
          ),
        /targetMatch/i,
        `Expected targetMatch=${JSON.stringify(targetMatch)} to be rejected`
      )
    }

    assert.doesNotThrow(() =>
      attachTransitions(
        structuredClone(rulesDoc.files),
        {
          "tabs.tsx": {
            "TabsTrigger/cn": [
              {
                targetMatch: ["data-active:bg-background"],
                deprecatedIn: "0.1.1",
                removeIn: "0.2.0",
                note: "valid targetMatch",
                replace: {},
              },
            ],
          },
        },
        "0.1.1"
      )
    )
  })

  it("attaches transitions on duplicate (file, key) rules via targetMatch and fails closed on ambiguity or zero matches", () => {
    const clonedFiles = structuredClone(rulesDoc.files)
    const tabRules = clonedFiles["tabs.tsx"].filter(
      (r) => r.key === "TabsTrigger/cn"
    )
    assert.equal(tabRules.length, 2)

    // 1. Omitting targetMatch on duplicate (file, key) fails closed
    assert.throws(
      () =>
        attachTransitions(
          structuredClone(rulesDoc.files),
          {
            "tabs.tsx": {
              "TabsTrigger/cn": [
                {
                  deprecatedIn: "0.1.1",
                  removeIn: "0.2.0",
                  note: "ambiguous without targetMatch",
                  replace: {},
                },
              ],
            },
          },
          "0.1.1"
        ),
      /matched 2 rules; expected 1/
    )

    // 2. targetMatch matching 0 rules fails closed
    assert.throws(
      () =>
        attachTransitions(
          structuredClone(rulesDoc.files),
          {
            "tabs.tsx": {
              "TabsTrigger/cn": [
                {
                  targetMatch: ["nonexistent-token"],
                  deprecatedIn: "0.1.1",
                  removeIn: "0.2.0",
                  note: "zero match",
                  replace: {},
                },
              ],
            },
          },
          "0.1.1"
        ),
      /matched 0 rules; expected 1/
    )

    // 3. targetMatch matching >1 rules fails closed
    const syntheticDup = {
      "demo.tsx": [
        { key: "Demo/cn", match: ["shared-tok", "only-a"], replace: {} },
        { key: "Demo/cn", match: ["shared-tok", "only-b"], replace: {} },
      ],
    }
    assert.throws(
      () =>
        attachTransitions(
          syntheticDup,
          {
            "demo.tsx": {
              "Demo/cn": [
                {
                  targetMatch: ["shared-tok"],
                  deprecatedIn: "0.1.1",
                  removeIn: "0.2.0",
                  note: "still ambiguous",
                  replace: {},
                },
              ],
            },
          },
          "0.1.1"
        ),
      /matched 2 rules; expected 1/
    )

    // 4. Unique targetMatch attaches cleanly to each duplicate rule independently
    const altReplace0 = { ...tabRules[0].replace }
    altReplace0["h-[calc(100%-2px)]"] = altReplace0["h-[calc(100%-1px)]"]
    delete altReplace0["h-[calc(100%-1px)]"]

    const altReplace1 = { ...tabRules[1].replace }
    altReplace1["dark:data-active:bg-input/40"] =
      altReplace1["dark:data-active:bg-input/30"]
    delete altReplace1["dark:data-active:bg-input/30"]

    attachTransitions(
      clonedFiles,
      {
        "tabs.tsx": {
          "TabsTrigger/cn": [
            {
              targetMatch: ["aria-disabled:pointer-events-none"],
              deprecatedIn: "0.1.1",
              removeIn: "0.2.0",
              note: "Legacy tab height utility",
              replace: altReplace0,
            },
            {
              targetMatch: ["data-active:bg-background"],
              deprecatedIn: "0.1.1",
              removeIn: "0.2.0",
              note: "Legacy active dark input opacity",
              replace: altReplace1,
            },
          ],
        },
      },
      "0.1.1"
    )

    const updatedTabRules = clonedFiles["tabs.tsx"].filter(
      (r) => r.key === "TabsTrigger/cn"
    )
    assert.equal(updatedTabRules[0].alternatives?.length, 1)
    assert.equal(updatedTabRules[1].alternatives?.length, 1)
    assert.equal("targetMatch" in updatedTabRules[0].alternatives[0], false)
    assert.equal("targetMatch" in updatedTabRules[1].alternatives[0], false)

    const stockTabs = readFileSync(join(coreRoot, "stock/tabs.tsx"), "utf8")
    const primaryOut = applyFileRules(
      "tabs.tsx",
      stockTabs,
      clonedFiles["tabs.tsx"]
    )
    assert.equal(primaryOut.errors.length, 0)

    const legacyTabs = stockTabs
      .replace("h-[calc(100%-1px)]", "h-[calc(100%-2px)]")
      .replace("dark:data-active:bg-input/30", "dark:data-active:bg-input/40")
    const legacyOut = applyFileRules(
      "tabs.tsx",
      legacyTabs,
      clonedFiles["tabs.tsx"]
    )
    assert.equal(legacyOut.errors.length, 0)
    assert.equal(legacyOut.warnings.length, 2)
    assert.notEqual(
      legacyOut.warnings[0].ruleIndex,
      legacyOut.warnings[1].ruleIndex
    )
    assert.equal(legacyOut.text, primaryOut.text)

    // 5. Enforces MAX_ALTERNATIVES_PER_SITE even across distinct targetMatch subsets hitting the same rule
    const singleRuleMultiMatch = {
      "demo.tsx": [{ key: "Demo/cn", match: ["tok-a", "tok-b"], replace: {} }],
    }
    assert.throws(
      () =>
        attachTransitions(
          singleRuleMultiMatch,
          {
            "demo.tsx": {
              "Demo/cn": [
                {
                  targetMatch: ["tok-a"],
                  deprecatedIn: "0.1.1",
                  removeIn: "0.2.0",
                  note: "one",
                  replace: {},
                },
                {
                  targetMatch: ["tok-a"],
                  deprecatedIn: "0.1.2",
                  removeIn: "0.2.0",
                  note: "two",
                  replace: {},
                },
                {
                  targetMatch: ["tok-b"],
                  deprecatedIn: "0.1.3",
                  removeIn: "0.2.0",
                  note: "three on same rule",
                  replace: {},
                },
              ],
            },
          },
          "0.1.3"
        ),
      /max allowed is 2/
    )

    // 6. Inherited Object.prototype keys fail cleanly as unknown files
    assert.throws(
      () =>
        attachTransitions(
          structuredClone(rulesDoc.files),
          {
            toString: {
              "Demo/cn": [
                {
                  deprecatedIn: "0.1.1",
                  removeIn: "0.2.0",
                  note: "prototype key",
                  replace: {},
                },
              ],
            },
          },
          "0.1.1"
        ),
      /Transition targets unknown file toString/
    )
  })
})
