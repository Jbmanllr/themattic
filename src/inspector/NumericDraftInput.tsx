import { useRef, useState, type ComponentProps } from "react"
import { Input } from "@/components/ui/input"

const DECIMAL_RE = /^[-+]?(?:\d+[.,]?\d*|[.,]\d+)$/

export function parseNumericDraft(
  text: string,
  min: number,
  max: number
): number | undefined {
  if (!DECIMAL_RE.test(text)) return undefined
  const parsed = Number(text.replace(",", "."))
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) return undefined
  return parsed
}

export type UseNumericDraftOptions = {
  value: number
  min: number
  max: number
  step?: number
  shiftStep?: number
  altStep?: number
  commitOn: "live" | "blur"
  escapeAction?: "blur" | "select"
  onChange: (value: number) => void
}

export type NumericDraftInputProps = Pick<
  ComponentProps<typeof Input>,
  | "type"
  | "inputMode"
  | "value"
  | "aria-invalid"
  | "onFocus"
  | "onChange"
  | "onBlur"
  | "onKeyDown"
>

export function useNumericDraft({
  value,
  min,
  max,
  step = 1,
  shiftStep = step * 10,
  altStep = step * 0.1,
  commitOn,
  escapeAction = commitOn === "live" ? "blur" : "select",
  onChange,
}: UseNumericDraftOptions): {
  invalid: boolean
  inputProps: NumericDraftInputProps
} {
  const [draft, setDraft] = useState<string>()
  const skipBlurCommitRef = useRef(false)
  const parsed =
    draft === undefined ? value : parseNumericDraft(draft, min, max)
  const invalid = draft !== undefined && parsed === undefined

  return {
    invalid,
    inputProps: {
      type: "text",
      inputMode: "decimal",
      value: draft ?? String(value),
      "aria-invalid": invalid,
      onFocus: (e) => {
        skipBlurCommitRef.current = false
        e.currentTarget.select()
      },
      onChange: (e) => {
        const nextDraft = e.currentTarget.value
        setDraft(nextDraft)
        if (commitOn === "live") {
          const nextValue = parseNumericDraft(nextDraft, min, max)
          if (nextValue !== undefined) onChange(nextValue)
        }
      },
      onBlur: () => {
        const skipCommit = skipBlurCommitRef.current
        skipBlurCommitRef.current = false
        if (
          !skipCommit &&
          commitOn === "blur" &&
          draft !== undefined &&
          parsed !== undefined &&
          parsed !== value
        ) {
          onChange(parsed)
        }
        setDraft(undefined)
      },
      onKeyDown: (e) => {
        if (e.key === "ArrowUp" || e.key === "ArrowDown") {
          e.preventDefault()
          const delta = e.shiftKey ? shiftStep : e.altKey ? altStep : step
          const base = parsed ?? value
          const raw = base + (e.key === "ArrowUp" ? delta : -delta)
          const clamped = Math.min(max, Math.max(min, Number(raw.toFixed(5))))
          setDraft(undefined)
          onChange(clamped)
        } else if (e.key === "Escape") {
          e.preventDefault()
          setDraft(undefined)
          if (escapeAction === "blur") {
            skipBlurCommitRef.current = true
            e.currentTarget.blur()
          } else {
            e.currentTarget.select()
          }
        } else if (e.key === "Enter") {
          if (commitOn === "live" || !invalid) {
            e.currentTarget.blur()
          }
        }
      },
    },
  }
}

export function NumericDraftInput({
  id,
  className,
  ariaLabel,
  title,
  value,
  min,
  max,
  step,
  shiftStep,
  altStep,
  commitOn,
  escapeAction,
  onChange,
}: UseNumericDraftOptions & {
  id?: string
  className?: string
  ariaLabel: string
  title?: string
}) {
  const { inputProps } = useNumericDraft({
    value,
    min,
    max,
    step,
    shiftStep,
    altStep,
    commitOn,
    escapeAction,
    onChange,
  })
  return (
    <Input
      id={id}
      className={className}
      aria-label={ariaLabel}
      title={title}
      {...inputProps}
    />
  )
}
