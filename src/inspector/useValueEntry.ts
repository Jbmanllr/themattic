import {
  useLayoutEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FocusEvent,
  type KeyboardEvent,
  type RefObject,
} from "react"
import {
  INITIAL_VALUE_ENTRY_STATE,
  getValueEntryView,
  parseNumericText,
  stepValueEntry,
  type InvalidBehavior,
  type NumericStepOptions,
  type ValueEntryConfig,
  type ValueEntryEvent,
  type ValueEntryState,
} from "./valueEntry"

export type UseValueEntryOptions = {
  readonly value: string
  readonly editValue?: string
  readonly resetKey?: string
  readonly normalize?: (text: string) => string
  readonly validate?: (normalized: string) => boolean
  readonly invalidBehavior?: InvalidBehavior
  readonly selectOnFocus?: boolean
  readonly multiline?: boolean
  readonly numeric?: NumericStepOptions
  readonly onCommit: (normalized: string) => boolean | void
  readonly onStepNumber?: (value: number) => void
}

export type ValueEntryInputProps<
  El extends HTMLInputElement | HTMLTextAreaElement = HTMLInputElement,
> = {
  readonly ref: RefObject<El | null>
  readonly value: string
  readonly "aria-invalid": true | undefined
  readonly onFocus: (event: FocusEvent<El>) => void
  readonly onChange: (event: ChangeEvent<El>) => void
  readonly onKeyDown: (event: KeyboardEvent<El>) => void
  readonly onBlur: (event: FocusEvent<El>) => void
}

export type UseValueEntryResult<
  El extends HTMLInputElement | HTMLTextAreaElement = HTMLInputElement,
> = {
  readonly invalid: boolean
  readonly clear: () => void
  readonly inputProps: ValueEntryInputProps<El>
}

export type UseNumericEntryOptions = {
  readonly value: number
  readonly min: number
  readonly max: number
  readonly step?: number
  readonly shiftStep?: number
  readonly altStep?: number
  readonly onChange: (value: number) => void
}

export type NumericEntryInputProps = ValueEntryInputProps<HTMLInputElement> & {
  readonly type: "text"
  readonly inputMode: "decimal"
}

export type UseNumericEntryResult = {
  readonly invalid: boolean
  readonly inputProps: NumericEntryInputProps
}

type EntrySnapshot = {
  readonly resetKey: string
  readonly state: ValueEntryState
}

export function useValueEntry<
  El extends HTMLInputElement | HTMLTextAreaElement = HTMLInputElement,
>({
  value,
  editValue,
  resetKey = value,
  normalize,
  validate,
  invalidBehavior,
  selectOnFocus,
  multiline,
  numeric,
  onCommit,
  onStepNumber,
}: UseValueEntryOptions): UseValueEntryResult<El> {
  const config: ValueEntryConfig = {
    value,
    editValue,
    normalize,
    validate,
    invalidBehavior,
    selectOnFocus,
    multiline,
    numeric,
  }

  const [entry, setEntry] = useState<EntrySnapshot>(() => ({
    resetKey,
    state: INITIAL_VALUE_ENTRY_STATE,
  }))
  const [selectTick, setSelectTick] = useState(0)
  const inputRef = useRef<El | null>(null)
  const snapshotRef = useRef<EntrySnapshot>({
    resetKey,
    state: INITIAL_VALUE_ENTRY_STATE,
  })

  let state = entry.state
  if (entry.resetKey !== resetKey) {
    state = stepValueEntry(entry.state, { type: "reset" }, config).state
    setEntry({ resetKey, state })
  }

  useLayoutEffect(() => {
    snapshotRef.current = { resetKey, state }
  }, [resetKey, state])

  useLayoutEffect(() => {
    if (selectTick === 0) return
    const element = inputRef.current
    if (element && document.activeElement === element) {
      element.select()
    }
  }, [selectTick])

  function readState(): ValueEntryState {
    return snapshotRef.current.resetKey === resetKey
      ? snapshotRef.current.state
      : stepValueEntry(snapshotRef.current.state, { type: "reset" }, config)
          .state
  }

  function commitState(nextState: ValueEntryState) {
    const nextSnapshot: EntrySnapshot = { resetKey, state: nextState }
    snapshotRef.current = nextSnapshot
    setEntry(nextSnapshot)
  }

  function dispatch(event: ValueEntryEvent) {
    const transition = stepValueEntry(readState(), event, config)
    commitState(transition.state)
    return transition
  }

  function clear() {
    dispatch({ type: "clear" })
  }

  const view = getValueEntryView(state, value)

  return {
    invalid: view.invalid,
    clear,
    inputProps: {
      ref: inputRef,
      value: view.displayValue,
      "aria-invalid": view.ariaInvalid,
      onFocus: () => {
        const { effects } = dispatch({ type: "focus" })
        if (effects.select) {
          setSelectTick((tick) => tick + 1)
        }
      },
      onChange: (event) => {
        dispatch({ type: "change", text: event.currentTarget.value })
      },
      onKeyDown: (event) => {
        const { effects } = dispatch({
          type: "keydown",
          key: event.key,
          shiftKey: event.shiftKey,
          altKey: event.altKey,
        })
        if (effects.preventDefault) event.preventDefault()
        if (effects.stopPropagation) event.stopPropagation()
        if (effects.commitNumber !== undefined) {
          onStepNumber?.(effects.commitNumber)
        }
        if (effects.blur) {
          event.currentTarget.blur()
        }
      },
      onBlur: () => {
        const first = stepValueEntry(readState(), { type: "blur" }, config)
        let nextState = first.state
        if (first.effects.commitText !== undefined) {
          const accepted = onCommit(first.effects.commitText) !== false
          nextState = stepValueEntry(
            nextState,
            { type: "commitResult", accepted },
            config
          ).state
        }
        commitState(nextState)
      },
    },
  }
}

export function useNumericEntry({
  value,
  min,
  max,
  step = 1,
  shiftStep = step * 10,
  altStep = step * 0.1,
  onChange,
}: UseNumericEntryOptions): UseNumericEntryResult {
  const { invalid, inputProps } = useValueEntry<HTMLInputElement>({
    value: String(value),
    validate: (text) => parseNumericText(text, min, max) !== undefined,
    invalidBehavior: "revert",
    numeric: { value, min, max, step, shiftStep, altStep },
    onCommit: (text) => {
      const parsed = parseNumericText(text, min, max)
      if (parsed !== undefined && parsed !== value) {
        onChange(parsed)
      }
    },
    onStepNumber: onChange,
  })

  return {
    invalid,
    inputProps: {
      type: "text",
      inputMode: "decimal",
      ...inputProps,
    },
  }
}
