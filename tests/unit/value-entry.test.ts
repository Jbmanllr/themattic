import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  INITIAL_VALUE_ENTRY_STATE,
  getValueEntryView,
  parseNumericText,
  stepValueEntry,
  type ValueEntryConfig,
} from "../../src/inspector/valueEntry.ts"

describe("valueEntry Level-0 Escape contract and aria-invalid", () => {
  it("applies uniform Level-0 Escape across clean, dirty, live-invalid, and retained-invalid states", () => {
    const liveConfig: ValueEntryConfig = {
      value: "lch(50% 40 250)",
      validate: (text) => text.startsWith("#") || text.startsWith("lch("),
      invalidBehavior: "retain",
    }

    const scenarios = [
      {
        name: "clean",
        state: INITIAL_VALUE_ENTRY_STATE,
      },
      {
        name: "dirty valid",
        state: stepValueEntry(
          INITIAL_VALUE_ENTRY_STATE,
          { type: "change", text: "#ff0000" },
          liveConfig
        ).state,
      },
      {
        name: "live-invalid",
        state: stepValueEntry(
          INITIAL_VALUE_ENTRY_STATE,
          { type: "change", text: "not-a-color" },
          liveConfig
        ).state,
      },
      {
        name: "retained-invalid after blur",
        state: stepValueEntry(
          stepValueEntry(
            INITIAL_VALUE_ENTRY_STATE,
            { type: "change", text: "not-a-color" },
            liveConfig
          ).state,
          { type: "blur" },
          liveConfig
        ).state,
      },
    ]

    for (const scenario of scenarios) {
      const escaped = stepValueEntry(
        scenario.state,
        { type: "keydown", key: "Escape" },
        liveConfig
      )
      assert.deepEqual(
        escaped.effects,
        {
          preventDefault: true,
          stopPropagation: true,
          blur: true,
        },
        `${scenario.name}: Escape must preventDefault, stopPropagation, and blur`
      )
      assert.deepEqual(
        escaped.state,
        {
          pendingText: undefined,
          invalid: false,
          skipBlurCommit: true,
        },
        `${scenario.name}: Escape must clear pendingText/invalid and arm skipBlurCommit`
      )

      const blurred = stepValueEntry(
        escaped.state,
        { type: "blur" },
        liveConfig
      )
      assert.deepEqual(
        blurred.effects,
        {},
        `${scenario.name}: synchronous blur after Escape must not commit`
      )
      assert.deepEqual(blurred.state, INITIAL_VALUE_ENTRY_STATE)
    }
  })

  it("emits ariaInvalid as true when invalid and undefined when valid", () => {
    const config: ValueEntryConfig = {
      value: "50",
      validate: (text) => text === "50",
    }

    const validView = getValueEntryView(INITIAL_VALUE_ENTRY_STATE, config.value)
    assert.deepEqual(validView, {
      displayValue: "50",
      invalid: false,
      ariaInvalid: undefined,
    })

    const bad = stepValueEntry(
      INITIAL_VALUE_ENTRY_STATE,
      { type: "change", text: "999" },
      config
    )
    const invalidView = getValueEntryView(bad.state, config.value)
    assert.deepEqual(invalidView, {
      displayValue: "999",
      invalid: true,
      ariaInvalid: true,
    })

    const recovered = stepValueEntry(
      bad.state,
      { type: "change", text: "50" },
      config
    )
    const recoveredView = getValueEntryView(recovered.state, config.value)
    assert.deepEqual(recoveredView, {
      displayValue: "50",
      invalid: false,
      ariaInvalid: undefined,
    })
  })
})

describe("valueEntry resting display vs editValue and reset synchronization", () => {
  it("reveals and selects editValue on focus, restores resting display on Escape or unchanged blur, and commits edits against editValue", () => {
    const tokenConfig: ValueEntryConfig = {
      value: "36px",
      editValue: "var(--tm-control-height)",
    }

    assert.equal(
      getValueEntryView(INITIAL_VALUE_ENTRY_STATE, tokenConfig.value)
        .displayValue,
      "36px"
    )

    const focused = stepValueEntry(
      INITIAL_VALUE_ENTRY_STATE,
      { type: "focus" },
      tokenConfig
    )
    assert.deepEqual(focused.effects, { select: true })
    assert.equal(
      getValueEntryView(focused.state, tokenConfig.value).displayValue,
      "var(--tm-control-height)"
    )

    // Blur without edits must not commit and must restore resting display.
    const unchangedBlur = stepValueEntry(
      focused.state,
      { type: "blur" },
      tokenConfig
    )
    assert.deepEqual(unchangedBlur.effects, {})
    assert.equal(
      getValueEntryView(unchangedBlur.state, tokenConfig.value).displayValue,
      "36px"
    )

    // Late pixel measurement arrival refreshes unfocused resting display without
    // touching active typing when focused.
    const typing = stepValueEntry(
      focused.state,
      { type: "change", text: "42px" },
      tokenConfig
    )
    assert.equal(getValueEntryView(typing.state, "40px").displayValue, "42px")
    assert.equal(
      getValueEntryView(INITIAL_VALUE_ENTRY_STATE, "40px").displayValue,
      "40px"
    )

    // Escape discards edits, suppresses blur commit, and restores resting display.
    const escaped = stepValueEntry(
      typing.state,
      { type: "keydown", key: "Escape" },
      tokenConfig
    )
    assert.deepEqual(escaped.effects, {
      preventDefault: true,
      stopPropagation: true,
      blur: true,
    })
    assert.equal(
      getValueEntryView(escaped.state, tokenConfig.value).displayValue,
      "36px"
    )
    const afterEscapeBlur = stepValueEntry(
      escaped.state,
      { type: "blur" },
      tokenConfig
    )
    assert.deepEqual(afterEscapeBlur.effects, {})

    // Blur with modified text commits normalized text and clears pendingText.
    const committed = stepValueEntry(
      typing.state,
      { type: "blur" },
      tokenConfig
    )
    assert.deepEqual(committed.effects, { commitText: "42px" })
    assert.deepEqual(committed.state, INITIAL_VALUE_ENTRY_STATE)

    // Rejected commit on invalidBehavior: "revert" stays reverted cleanly.
    const rejectedRevert = stepValueEntry(
      committed.state,
      { type: "commitResult", accepted: false },
      tokenConfig
    )
    assert.deepEqual(rejectedRevert.state, INITIAL_VALUE_ENTRY_STATE)

    // Inherited (empty editValue) token field: unchanged focus/blur does not commit,
    // while clearing an edited token commits "".
    const inheritedConfig: ValueEntryConfig = { value: "", editValue: "" }
    const focusedEmpty = stepValueEntry(
      INITIAL_VALUE_ENTRY_STATE,
      { type: "focus" },
      inheritedConfig
    )
    assert.deepEqual(
      stepValueEntry(focusedEmpty.state, { type: "blur" }, inheritedConfig)
        .effects,
      {}
    )
    const clearedEdit = stepValueEntry(
      stepValueEntry(
        INITIAL_VALUE_ENTRY_STATE,
        { type: "change", text: "   " },
        { value: "20px", editValue: "20px" }
      ).state,
      { type: "blur" },
      { value: "20px", editValue: "20px" }
    )
    assert.deepEqual(clearedEdit.effects, { commitText: "" })
  })

  it("clears stale pendingText and invalid state on external reset without emitting effects", () => {
    const config: ValueEntryConfig = {
      value: "12px",
      editValue: "12px",
      validate: (text) => text.endsWith("px"),
      invalidBehavior: "retain",
    }
    const invalidState = stepValueEntry(
      INITIAL_VALUE_ENTRY_STATE,
      { type: "change", text: "bogus" },
      config
    ).state
    assert.equal(invalidState.invalid, true)

    const reset = stepValueEntry(invalidState, { type: "reset" }, config)
    assert.deepEqual(reset.state, INITIAL_VALUE_ENTRY_STATE)
    assert.deepEqual(reset.effects, {})
  })

  it("respects selectOnFocus: false and preserves retained pendingText on refocus", () => {
    const rawCssConfig: ValueEntryConfig = {
      value: "0 0 #0000",
      selectOnFocus: false,
      invalidBehavior: "retain",
    }
    const focused = stepValueEntry(
      INITIAL_VALUE_ENTRY_STATE,
      { type: "focus" },
      rawCssConfig
    )
    assert.deepEqual(focused.effects, {})
    assert.deepEqual(focused.state, INITIAL_VALUE_ENTRY_STATE)
  })
})

describe("valueEntry invalidBehavior, commitResult, and explicit clear", () => {
  it("reverts live-invalid Measure edits on blur without committing", () => {
    const measureConfig: ValueEntryConfig = {
      value: "50",
      validate: (text) => text === "50" || text === "75",
      invalidBehavior: "revert",
    }
    const invalid = stepValueEntry(
      INITIAL_VALUE_ENTRY_STATE,
      { type: "change", text: "999" },
      measureConfig
    )
    assert.equal(invalid.state.invalid, true)

    const blurred = stepValueEntry(
      invalid.state,
      { type: "blur" },
      measureConfig
    )
    assert.deepEqual(blurred.effects, {})
    assert.deepEqual(blurred.state, INITIAL_VALUE_ENTRY_STATE)
    assert.equal(
      getValueEntryView(blurred.state, measureConfig.value).displayValue,
      "50"
    )
  })

  it("retains live-invalid CssColor edits on blur and clears them via explicit clear even when value is unchanged", () => {
    const cssColorConfig: ValueEntryConfig = {
      value: "lch(50% 40 250)",
      validate: (text) => text.startsWith("#") || text.startsWith("lch("),
      invalidBehavior: "retain",
    }
    const invalid = stepValueEntry(
      INITIAL_VALUE_ENTRY_STATE,
      { type: "change", text: "not-a-color" },
      cssColorConfig
    )
    const blurred = stepValueEntry(
      invalid.state,
      { type: "blur" },
      cssColorConfig
    )
    assert.deepEqual(blurred.effects, {})
    assert.deepEqual(blurred.state, {
      pendingText: "not-a-color",
      invalid: true,
      skipBlurCommit: false,
    })

    // Refocusing keeps retained invalid text intact.
    const refocused = stepValueEntry(
      blurred.state,
      { type: "focus" },
      cssColorConfig
    )
    assert.equal(refocused.state.pendingText, "not-a-color")
    assert.equal(refocused.state.invalid, true)
    assert.deepEqual(refocused.effects, { select: true })

    // Explicit clear (e.g. re-picking the already-committed color via swatch/Tailwind/EyeDropper)
    // resets retained invalid text even when value is unchanged.
    const cleared = stepValueEntry(
      blurred.state,
      { type: "clear" },
      cssColorConfig
    )
    assert.deepEqual(cleared.state, INITIAL_VALUE_ENTRY_STATE)
    assert.deepEqual(cleared.effects, {})
    assert.equal(
      getValueEntryView(cleared.state, cssColorConfig.value).displayValue,
      "lch(50% 40 250)"
    )
  })

  it("retains rejected commit-time RawCssField text, clears invalid immediately on change, and reconciles accepted no-op commits", () => {
    const rawCssConfig: ValueEntryConfig = {
      value: "0 0 #0000",
      invalidBehavior: "retain",
      selectOnFocus: false,
    }

    const edited = stepValueEntry(
      INITIAL_VALUE_ENTRY_STATE,
      { type: "change", text: "not a shadow" },
      rawCssConfig
    )
    const blurred = stepValueEntry(edited.state, { type: "blur" }, rawCssConfig)
    assert.deepEqual(blurred.effects, { commitText: "not a shadow" })

    const rejected = stepValueEntry(
      blurred.state,
      { type: "commitResult", accepted: false },
      rawCssConfig
    )
    assert.deepEqual(rejected.state, {
      pendingText: "not a shadow",
      invalid: true,
      skipBlurCommit: false,
    })
    assert.equal(
      getValueEntryView(rejected.state, rawCssConfig.value).ariaInvalid,
      true
    )

    // Typing withdraws invalid immediately so a second rejection re-announces role="alert".
    const retyped = stepValueEntry(
      rejected.state,
      { type: "change", text: "still not a shadow" },
      rawCssConfig
    )
    assert.equal(retyped.state.invalid, false)
    assert.equal(
      getValueEntryView(retyped.state, rawCssConfig.value).ariaInvalid,
      undefined
    )
    const secondBlur = stepValueEntry(
      retyped.state,
      { type: "blur" },
      rawCssConfig
    )
    assert.deepEqual(secondBlur.effects, { commitText: "still not a shadow" })
    const secondRejected = stepValueEntry(
      secondBlur.state,
      { type: "commitResult", accepted: false },
      rawCssConfig
    )
    assert.equal(secondRejected.state.invalid, true)
    assert.equal(secondRejected.state.pendingText, "still not a shadow")

    // Accepted commit that normalizes back to the unchanged canonical value
    // (e.g. typing "none" when active shadow is already "0 0 #0000") clears pendingText immediately.
    const typedNone = stepValueEntry(
      secondRejected.state,
      { type: "change", text: "  none  " },
      rawCssConfig
    )
    const noneBlur = stepValueEntry(
      typedNone.state,
      { type: "blur" },
      rawCssConfig
    )
    assert.deepEqual(noneBlur.effects, { commitText: "none" })
    const acceptedNoOp = stepValueEntry(
      noneBlur.state,
      { type: "commitResult", accepted: true },
      rawCssConfig
    )
    assert.deepEqual(acceptedNoOp.state, INITIAL_VALUE_ENTRY_STATE)
    assert.equal(
      getValueEntryView(acceptedNoOp.state, rawCssConfig.value).displayValue,
      "0 0 #0000"
    )
  })
})

describe("valueEntry Enter and multiline Shift+Enter rules", () => {
  it("keeps focus on live-invalid fields on Enter and blurs on valid fields", () => {
    const liveConfig: ValueEntryConfig = {
      value: "50",
      validate: (text) => text === "50" || text === "75",
      invalidBehavior: "revert",
    }

    const bad = stepValueEntry(
      INITIAL_VALUE_ENTRY_STATE,
      { type: "change", text: "200" },
      liveConfig
    ).state
    const enterInvalid = stepValueEntry(
      bad,
      { type: "keydown", key: "Enter" },
      liveConfig
    )
    assert.deepEqual(enterInvalid.effects, { preventDefault: true })
    assert.deepEqual(enterInvalid.state, bad)

    const good = stepValueEntry(
      bad,
      { type: "change", text: "75" },
      liveConfig
    ).state
    const enterValid = stepValueEntry(
      good,
      { type: "keydown", key: "Enter" },
      liveConfig
    )
    assert.deepEqual(enterValid.effects, { preventDefault: true, blur: true })
    assert.deepEqual(enterValid.state, good)
  })

  it("blurs commit-time fields on Enter and leaves Shift+Enter unhandled on multiline fields", () => {
    const singleLineConfig: ValueEntryConfig = {
      value: "12px",
    }
    const singleEnter = stepValueEntry(
      INITIAL_VALUE_ENTRY_STATE,
      { type: "keydown", key: "Enter", shiftKey: true },
      singleLineConfig
    )
    assert.deepEqual(singleEnter.effects, { preventDefault: true, blur: true })

    const multilineConfig: ValueEntryConfig = {
      value: "0 0 #0000",
      invalidBehavior: "retain",
      selectOnFocus: false,
      multiline: true,
    }
    const shiftEnter = stepValueEntry(
      INITIAL_VALUE_ENTRY_STATE,
      { type: "keydown", key: "Enter", shiftKey: true },
      multilineConfig
    )
    assert.deepEqual(shiftEnter.effects, {})

    const plainEnter = stepValueEntry(
      INITIAL_VALUE_ENTRY_STATE,
      { type: "keydown", key: "Enter", shiftKey: false },
      multilineConfig
    )
    assert.deepEqual(plainEnter.effects, { preventDefault: true, blur: true })
  })
})

describe("valueEntry normalization, numeric parsing, and ArrowUp/ArrowDown stepping", () => {
  it("trims by default without mutating commas in CSS expressions, and supports Sizing.Metric comma-to-dot override", () => {
    const gradientConfig: ValueEntryConfig = {
      value: "#ffffff",
    }
    const editedRgb = stepValueEntry(
      INITIAL_VALUE_ENTRY_STATE,
      { type: "change", text: "  rgb(10, 20, 30)  " },
      gradientConfig
    )
    const blurredRgb = stepValueEntry(
      editedRgb.state,
      { type: "blur" },
      gradientConfig
    )
    assert.deepEqual(blurredRgb.effects, { commitText: "rgb(10, 20, 30)" })

    const sizingConfig: ValueEntryConfig = {
      value: "100%",
      normalize: (s) => s.trim().replace(",", "."),
    }
    const editedLocale = stepValueEntry(
      INITIAL_VALUE_ENTRY_STATE,
      { type: "change", text: " 112,5% " },
      sizingConfig
    )
    const blurredLocale = stepValueEntry(
      editedLocale.state,
      { type: "blur" },
      sizingConfig
    )
    assert.deepEqual(blurredLocale.effects, { commitText: "112.5%" })

    const unchangedLocale = stepValueEntry(
      stepValueEntry(
        INITIAL_VALUE_ENTRY_STATE,
        { type: "change", text: " 0,25rem " },
        { value: "0.25rem", normalize: (s) => s.trim().replace(",", ".") }
      ).state,
      { type: "blur" },
      { value: "0.25rem", normalize: (s) => s.trim().replace(",", ".") }
    )
    assert.deepEqual(unchangedLocale.effects, {})
  })

  it("parses trimmed decimal and comma-formatted numbers within inclusive bounds", () => {
    assert.equal(parseNumericText("42", 0, 100), 42)
    assert.equal(parseNumericText(" -3.5 ", -100, 100), -3.5)
    assert.equal(parseNumericText("  -3,5  ", -100, 100), -3.5)
    assert.equal(parseNumericText("+.25", 0, 1), 0.25)
    assert.equal(parseNumericText(",5", 0, 1), 0.5)
    assert.equal(parseNumericText("50", 50, 150), 50)
    assert.equal(parseNumericText("150", 50, 150), 150)
    assert.ok(Object.is(parseNumericText("-0", -10, 10), 0))

    for (const bad of [
      "",
      "   ",
      "-",
      "+",
      ".",
      ",",
      "1..2",
      "1,2,3",
      "12px",
      "1e2",
      "NaN",
      "Infinity",
      "49.99",
      "150.01",
    ]) {
      assert.equal(
        parseNumericText(bad, 50, 150),
        undefined,
        `expected "${bad}" to fail parsing for [50, 150]`
      )
    }
  })

  it("steps ArrowUp/ArrowDown with default, Shift, and Alt modifiers, clamps inclusively, and skips no-op clamped commits", () => {
    const colorMeasureConfig: ValueEntryConfig = {
      value: "0.1",
      validate: (text) => parseNumericText(text, 0, 1) !== undefined,
      invalidBehavior: "revert",
      numeric: { value: 0.1, min: 0, max: 1, step: 0.01 },
    }

    // Default step (+0.01), Shift (+0.1), Alt (+0.001) without floating-point drift.
    assert.deepEqual(
      stepValueEntry(
        INITIAL_VALUE_ENTRY_STATE,
        { type: "keydown", key: "ArrowUp" },
        colorMeasureConfig
      ).effects,
      { preventDefault: true, commitNumber: 0.11 }
    )
    assert.deepEqual(
      stepValueEntry(
        INITIAL_VALUE_ENTRY_STATE,
        { type: "keydown", key: "ArrowUp", shiftKey: true },
        colorMeasureConfig
      ).effects,
      { preventDefault: true, commitNumber: 0.2 }
    )
    assert.deepEqual(
      stepValueEntry(
        INITIAL_VALUE_ENTRY_STATE,
        { type: "keydown", key: "ArrowUp", altKey: true },
        colorMeasureConfig
      ).effects,
      { preventDefault: true, commitNumber: 0.101 }
    )

    // Shadow measure custom Alt override (step=1, shiftStep=10, altStep=0.5) & commit-on-blur/Enter parity.
    const shadowMeasureConfig: ValueEntryConfig = {
      value: "0",
      validate: (text) => parseNumericText(text, -100, 100) !== undefined,
      invalidBehavior: "revert",
      numeric: {
        value: 0,
        min: -100,
        max: 100,
        step: 1,
        shiftStep: 10,
        altStep: 0.5,
      },
    }
    assert.deepEqual(
      stepValueEntry(
        INITIAL_VALUE_ENTRY_STATE,
        { type: "keydown", key: "ArrowDown", altKey: true },
        shadowMeasureConfig
      ).effects,
      { preventDefault: true, commitNumber: -0.5 }
    )

    // Typing a negative decimal in ShadowEditor.Measure does not commit mid-keystroke
    // and reverts completely on Escape without committing.
    const minus = stepValueEntry(
      INITIAL_VALUE_ENTRY_STATE,
      { type: "change", text: "-" },
      shadowMeasureConfig
    )
    assert.equal(minus.state.invalid, true)
    assert.deepEqual(minus.effects, {})
    const negDec = stepValueEntry(
      minus.state,
      { type: "change", text: "-3.5" },
      shadowMeasureConfig
    )
    assert.equal(negDec.state.invalid, false)
    assert.deepEqual(negDec.effects, {})
    const stepFromPending = stepValueEntry(
      negDec.state,
      { type: "keydown", key: "ArrowUp", altKey: true },
      shadowMeasureConfig
    )
    assert.deepEqual(stepFromPending.effects, {
      preventDefault: true,
      commitNumber: -3,
    })
    assert.deepEqual(stepFromPending.state, INITIAL_VALUE_ENTRY_STATE)

    // Stepping from invalid pendingText falls back to committed value and clears invalid.
    const stepFromInvalid = stepValueEntry(
      minus.state,
      { type: "keydown", key: "ArrowUp" },
      shadowMeasureConfig
    )
    assert.deepEqual(stepFromInvalid.effects, {
      preventDefault: true,
      commitNumber: 1,
    })
    assert.deepEqual(stepFromInvalid.state, INITIAL_VALUE_ENTRY_STATE)

    // Already clamped at max/min skips redundant commitNumber while keeping preventDefault.
    const atMax: ValueEntryConfig = {
      value: "150",
      validate: (text) => parseNumericText(text, 50, 150) !== undefined,
      invalidBehavior: "revert",
      numeric: { value: 150, min: 50, max: 150, step: 1 },
    }
    const clampedMax = stepValueEntry(
      INITIAL_VALUE_ENTRY_STATE,
      { type: "keydown", key: "ArrowUp", shiftKey: true },
      atMax
    )
    assert.deepEqual(clampedMax.effects, { preventDefault: true })
    assert.deepEqual(clampedMax.state, INITIAL_VALUE_ENTRY_STATE)

    // Stepping from valid pendingText that clamps back onto committed value skips commitNumber
    // while still clearing pendingText.
    const clampedFromPending = stepValueEntry(
      stepValueEntry(
        INITIAL_VALUE_ENTRY_STATE,
        { type: "change", text: "145" },
        atMax
      ).state,
      { type: "keydown", key: "ArrowUp", shiftKey: true },
      atMax
    )
    assert.deepEqual(clampedFromPending.effects, { preventDefault: true })
    assert.deepEqual(clampedFromPending.state, INITIAL_VALUE_ENTRY_STATE)

    const atMin: ValueEntryConfig = {
      value: "50",
      validate: (text) => parseNumericText(text, 50, 150) !== undefined,
      invalidBehavior: "revert",
      numeric: { value: 50, min: 50, max: 150, step: 1 },
    }
    const clampedMin = stepValueEntry(
      INITIAL_VALUE_ENTRY_STATE,
      { type: "keydown", key: "ArrowDown" },
      atMin
    )
    assert.deepEqual(clampedMin.effects, { preventDefault: true })
    assert.deepEqual(clampedMin.state, INITIAL_VALUE_ENTRY_STATE)

    // Non-numeric controls leave ArrowUp/ArrowDown unhandled.
    const nonNumeric = stepValueEntry(
      INITIAL_VALUE_ENTRY_STATE,
      { type: "keydown", key: "ArrowUp" },
      { value: "100%" }
    )
    assert.deepEqual(nonNumeric.effects, {})
  })

  it("preserves precision for very small ArrowUp/ArrowDown steps without rounding back to zero", () => {
    const microConfig: ValueEntryConfig = {
      value: "0",
      numeric: { value: 0, min: -1, max: 1, step: 1e-6 },
    }
    assert.deepEqual(
      stepValueEntry(
        INITIAL_VALUE_ENTRY_STATE,
        { type: "keydown", key: "ArrowUp" },
        microConfig
      ).effects,
      { preventDefault: true, commitNumber: 1e-6 }
    )
    assert.deepEqual(
      stepValueEntry(
        INITIAL_VALUE_ENTRY_STATE,
        { type: "keydown", key: "ArrowDown" },
        microConfig
      ).effects,
      { preventDefault: true, commitNumber: -1e-6 }
    )
    assert.deepEqual(
      stepValueEntry(
        INITIAL_VALUE_ENTRY_STATE,
        { type: "keydown", key: "ArrowUp", altKey: true },
        microConfig
      ).effects,
      { preventDefault: true, commitNumber: 1e-7 }
    )

    const tinyStepConfig: ValueEntryConfig = {
      value: "0.1",
      numeric: { value: 0.1, min: 0, max: 1, step: 1e-8 },
    }
    assert.deepEqual(
      stepValueEntry(
        INITIAL_VALUE_ENTRY_STATE,
        { type: "keydown", key: "ArrowUp" },
        tinyStepConfig
      ).effects,
      { preventDefault: true, commitNumber: 0.10000001 }
    )
  })
})
