export type InvalidBehavior = "revert" | "retain"

export type ValueEntryState = {
  readonly pendingText: string | undefined
  readonly invalid: boolean
  readonly skipBlurCommit: boolean
}

export const INITIAL_VALUE_ENTRY_STATE: ValueEntryState = {
  pendingText: undefined,
  invalid: false,
  skipBlurCommit: false,
}

export type NumericStepOptions = {
  readonly value: number
  readonly min: number
  readonly max: number
  readonly step?: number
  readonly shiftStep?: number
  readonly altStep?: number
}

export type ValueEntryConfig = {
  readonly value: string
  readonly editValue?: string
  readonly normalize?: (text: string) => string
  readonly validate?: (normalized: string) => boolean
  readonly invalidBehavior?: InvalidBehavior
  readonly selectOnFocus?: boolean
  readonly multiline?: boolean
  readonly numeric?: NumericStepOptions
}

export type ValueEntryEvent =
  | { readonly type: "focus" }
  | { readonly type: "change"; readonly text: string }
  | {
      readonly type: "keydown"
      readonly key: string
      readonly shiftKey?: boolean
      readonly altKey?: boolean
    }
  | { readonly type: "blur" }
  | { readonly type: "commitResult"; readonly accepted: boolean }
  | { readonly type: "reset" }
  | { readonly type: "clear" }

type ValueEntryEffects = {
  readonly preventDefault?: boolean
  readonly stopPropagation?: boolean
  readonly blur?: boolean
  readonly select?: boolean
  readonly commitText?: string
  readonly commitNumber?: number
}

type ValueEntryTransition = {
  readonly state: ValueEntryState
  readonly effects: ValueEntryEffects
}

type ValueEntryView = {
  readonly displayValue: string
  readonly invalid: boolean
  readonly ariaInvalid: true | undefined
}

const EMPTY_EFFECTS: ValueEntryEffects = {}
const DECIMAL_RE = /^[-+]?(?:\d+[.,]?\d*|[.,]\d+)$/

function stepDecimals(delta: number): number {
  const abs = Math.abs(delta)
  if (!Number.isFinite(abs) || abs === 0) return 5
  return Math.min(10, Math.max(5, Math.ceil(-Math.log10(abs)) + 2))
}

function normalizeText(config: ValueEntryConfig, text: string): string {
  return config.normalize ? config.normalize(text) : text.trim()
}

export function parseNumericText(
  text: string,
  min: number,
  max: number
): number | undefined {
  const trimmed = text.trim()
  if (!DECIMAL_RE.test(trimmed)) return undefined
  const parsed = Number(trimmed.replace(",", "."))
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) return undefined
  return parsed === 0 ? 0 : parsed
}

export function getValueEntryView(
  state: ValueEntryState,
  restingValue: string
): ValueEntryView {
  return {
    displayValue: state.pendingText ?? restingValue,
    invalid: state.invalid,
    ariaInvalid: state.invalid || undefined,
  }
}

export function stepValueEntry(
  state: ValueEntryState,
  event: ValueEntryEvent,
  config: ValueEntryConfig
): ValueEntryTransition {
  switch (event.type) {
    case "focus": {
      const nextPendingText =
        state.pendingText === undefined && config.editValue !== undefined
          ? config.editValue
          : state.pendingText
      return {
        state: {
          pendingText: nextPendingText,
          invalid: state.invalid,
          skipBlurCommit: false,
        },
        effects:
          (config.selectOnFocus ?? true) ? { select: true } : EMPTY_EFFECTS,
      }
    }
    case "change": {
      const normalized = normalizeText(config, event.text)
      const invalid = config.validate ? !config.validate(normalized) : false
      return {
        state: {
          pendingText: event.text,
          invalid,
          skipBlurCommit: false,
        },
        effects: EMPTY_EFFECTS,
      }
    }
    case "keydown": {
      if (event.key === "Escape") {
        return {
          state: {
            pendingText: undefined,
            invalid: false,
            skipBlurCommit: true,
          },
          effects: {
            preventDefault: true,
            stopPropagation: true,
            blur: true,
          },
        }
      }
      if (event.key === "Enter") {
        if (config.multiline && event.shiftKey) {
          return { state, effects: EMPTY_EFFECTS }
        }
        if (config.validate && state.invalid) {
          return { state, effects: { preventDefault: true } }
        }
        return { state, effects: { preventDefault: true, blur: true } }
      }
      if (
        config.numeric &&
        (event.key === "ArrowUp" || event.key === "ArrowDown")
      ) {
        const { value, min, max, step = 1 } = config.numeric
        const shiftStep = config.numeric.shiftStep ?? step * 10
        const altStep = config.numeric.altStep ?? step * 0.1
        const delta = event.shiftKey ? shiftStep : event.altKey ? altStep : step
        const parsedPending =
          state.pendingText === undefined
            ? undefined
            : parseNumericText(state.pendingText, min, max)
        const base = parsedPending ?? value
        const raw = base + (event.key === "ArrowUp" ? delta : -delta)
        const precisionRef =
          Math.abs(delta) > 0 && Math.abs(step) > 0
            ? Math.min(Math.abs(step), Math.abs(delta))
            : Math.abs(delta) || Math.abs(step)
        const rounded = Number(raw.toFixed(stepDecimals(precisionRef)))
        const clamped = Math.min(
          max,
          Math.max(min, rounded === 0 ? 0 : rounded)
        )
        return {
          state: INITIAL_VALUE_ENTRY_STATE,
          effects:
            clamped === value
              ? { preventDefault: true }
              : { preventDefault: true, commitNumber: clamped },
        }
      }
      return { state, effects: EMPTY_EFFECTS }
    }
    case "blur": {
      if (state.skipBlurCommit || state.pendingText === undefined) {
        return { state: INITIAL_VALUE_ENTRY_STATE, effects: EMPTY_EFFECTS }
      }
      const normalized = normalizeText(config, state.pendingText)
      const behavior = config.invalidBehavior ?? "revert"
      if (config.validate && !config.validate(normalized)) {
        if (behavior === "retain") {
          return {
            state: {
              pendingText: state.pendingText,
              invalid: true,
              skipBlurCommit: false,
            },
            effects: EMPTY_EFFECTS,
          }
        }
        return { state: INITIAL_VALUE_ENTRY_STATE, effects: EMPTY_EFFECTS }
      }
      const committed = config.editValue ?? config.value
      if (normalized === committed) {
        return { state: INITIAL_VALUE_ENTRY_STATE, effects: EMPTY_EFFECTS }
      }
      if (!config.validate && behavior === "retain") {
        return {
          state: {
            pendingText: state.pendingText,
            invalid: false,
            skipBlurCommit: false,
          },
          effects: { commitText: normalized },
        }
      }
      return {
        state: INITIAL_VALUE_ENTRY_STATE,
        effects: { commitText: normalized },
      }
    }
    case "commitResult": {
      const behavior = config.invalidBehavior ?? "revert"
      if (event.accepted || behavior === "revert") {
        return { state: INITIAL_VALUE_ENTRY_STATE, effects: EMPTY_EFFECTS }
      }
      return {
        state: {
          pendingText: state.pendingText,
          invalid: true,
          skipBlurCommit: false,
        },
        effects: EMPTY_EFFECTS,
      }
    }
    case "reset":
    case "clear": {
      return { state: INITIAL_VALUE_ENTRY_STATE, effects: EMPTY_EFFECTS }
    }
    default: {
      const _exhaustive: never = event
      return _exhaustive
    }
  }
}
