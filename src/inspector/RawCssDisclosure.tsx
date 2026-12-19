import type { ReactNode } from "react"
import { ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import { Textarea } from "@/components/ui/textarea"

export function RawCssDisclosure({
  className,
  meta,
  id,
  ariaLabel,
  placeholder,
  value,
  resetKey,
  onCommit,
}: {
  className?: string
  meta: ReactNode
  id?: string
  ariaLabel: string
  placeholder?: string
  value: string
  resetKey: string
  onCommit: (trimmed: string) => void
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
        <Textarea
          key={resetKey}
          id={id}
          aria-label={ariaLabel}
          spellCheck={false}
          placeholder={placeholder}
          defaultValue={value}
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
            if (text === value) return
            currentTarget.value = value
            onCommit(text)
          }}
        />
      </CollapsibleContent>
    </Collapsible>
  )
}
