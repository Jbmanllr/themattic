import { useId, useState, type ReactNode } from "react"
import { ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import { Textarea } from "@/components/ui/textarea"

type RawCssFieldProps = {
  id?: string
  ariaLabel: string
  placeholder?: string
  value: string
  /** Returns whether the CSS was accepted. Rejected text stays in the field. */
  onCommit: (trimmed: string) => boolean
}

function RawCssField({
  id,
  ariaLabel,
  placeholder,
  value,
  onCommit,
}: RawCssFieldProps) {
  const [invalid, setInvalid] = useState(false)
  const errorId = useId()
  return (
    <>
      <Textarea
        id={id}
        aria-label={ariaLabel}
        aria-invalid={invalid || undefined}
        aria-describedby={invalid ? errorId : undefined}
        spellCheck={false}
        placeholder={placeholder}
        defaultValue={value}
        // Editing withdraws the error, so the next rejection is a new alert.
        onChange={() => setInvalid(false)}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.currentTarget.value = value
          }
          if (
            event.key === "Escape" ||
            (event.key === "Enter" && !event.shiftKey)
          ) {
            event.preventDefault()
            event.currentTarget.blur()
          }
        }}
        onBlur={({ currentTarget }) => {
          const text = currentTarget.value.trim()
          const accepted = text === value || onCommit(text)
          // An accepted commit that leaves the value unchanged gets no remount.
          if (accepted) currentTarget.value = value
          setInvalid(!accepted)
        }}
      />
      {invalid && (
        <small id={errorId} role="alert" className="hint">
          Invalid CSS. The last valid value is still active.
        </small>
      )}
    </>
  )
}

export function RawCssDisclosure({
  className,
  meta,
  resetKey,
  ...field
}: RawCssFieldProps & {
  className?: string
  meta: ReactNode
  resetKey: string
}) {
  return (
    <Collapsible defaultOpen={false} className={className}>
      <CollapsibleTrigger
        render={
          <Button variant="ghost" size="xs" className="raw-css-trigger" />
        }
      >
        <ChevronRight data-icon="inline-start" />
        Advanced · Raw CSS
        {meta}
      </CollapsibleTrigger>
      <CollapsibleContent>
        <RawCssField key={resetKey} {...field} />
      </CollapsibleContent>
    </Collapsible>
  )
}
