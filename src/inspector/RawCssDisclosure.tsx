import { useId, type ReactNode } from "react"
import { ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import { Textarea } from "@/components/ui/textarea"
import { useValueEntry } from "./useValueEntry"
import "./raw-css-disclosure.css"

type RawCssFieldProps = {
  id?: string
  ariaLabel: string
  placeholder?: string
  value: string
  resetKey: string
  /** Returns whether the CSS was accepted. Rejected text stays in the field. */
  onCommit: (trimmed: string) => boolean
}

function RawCssField({
  id,
  ariaLabel,
  placeholder,
  value,
  resetKey,
  onCommit,
}: RawCssFieldProps) {
  const errorId = useId()
  const { invalid, inputProps } = useValueEntry<HTMLTextAreaElement>({
    value,
    resetKey,
    invalidBehavior: "retain",
    selectOnFocus: false,
    multiline: true,
    onCommit,
  })
  return (
    <>
      <Textarea
        id={id}
        aria-label={ariaLabel}
        aria-describedby={invalid ? errorId : undefined}
        spellCheck={false}
        placeholder={placeholder}
        {...inputProps}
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
  ...field
}: RawCssFieldProps & {
  className?: string
  meta: ReactNode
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
        <RawCssField {...field} />
      </CollapsibleContent>
    </Collapsible>
  )
}
