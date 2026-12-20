import { useEffect, useMemo } from "react"
import { Label } from "@/components/ui/label"
import {
  DEFAULT_MONO_STACK,
  DEFAULT_SANS_STACK,
  DEFAULT_SERIF_STACK,
  PRESET_HEADING_STACKS,
  PRESET_MONO_STACKS,
  PRESET_SANS_STACKS,
  PRESET_SERIF_STACKS,
} from "../fontCatalog"
import { Picker } from "@/components/Picker"
import { loadAllDisplayFonts } from "../themeFonts"
import { fontChoices } from "./foundationTokens"
import { StudioSection, TokenField } from "./StudioField"
import type { InspectorHelpers } from "./types"

export function TypographySection({
  helpers,
  typefaces,
  open,
  onOpenChange,
}: {
  helpers: InspectorHelpers
  typefaces: readonly string[]
  open: boolean
  onOpenChange: (next: boolean) => void
}) {
  const { actual, edit, reset } = helpers

  useEffect(() => {
    if (open) void loadAllDisplayFonts()
  }, [open])

  const bodyFonts = useMemo(
    () =>
      fontChoices([
        actual["font-sans"] || DEFAULT_SANS_STACK,
        ...typefaces,
        ...PRESET_SANS_STACKS,
      ]),
    [actual, typefaces]
  )

  const serifFonts = useMemo(
    () =>
      fontChoices([
        actual["font-serif"] || DEFAULT_SERIF_STACK,
        ...PRESET_SERIF_STACKS,
        ...typefaces,
      ]),
    [actual, typefaces]
  )

  const monoFonts = useMemo(
    () =>
      fontChoices([
        actual["font-mono"] || DEFAULT_MONO_STACK,
        ...PRESET_MONO_STACKS,
        ...typefaces,
      ]),
    [actual, typefaces]
  )

  const headingFonts = useMemo(
    () =>
      fontChoices([
        actual["tm-heading-font"] || "var(--font-sans)",
        ...PRESET_HEADING_STACKS,
        ...typefaces,
      ]),
    [actual, typefaces]
  )

  return (
    <StudioSection title="Typography" open={open} onOpenChange={onOpenChange}>
      <div className="line font">
        <Label htmlFor="font-choice">Font sans</Label>
        {reset("font-sans")}
        <Picker
          id="font-choice"
          label="Font sans"
          value={actual["font-sans"] || DEFAULT_SANS_STACK}
          items={bodyFonts}
          onChange={(font) => edit("font-sans", font)}
        />
      </div>
      <div className="line font">
        <Label htmlFor="heading-choice">Heading font</Label>
        {reset("tm-heading-font")}
        <Picker
          id="heading-choice"
          label="Heading font"
          value={actual["tm-heading-font"] || "var(--font-sans)"}
          items={headingFonts}
          onChange={(v) => edit("tm-heading-font", v)}
        />
      </div>
      <div className="line font">
        <Label htmlFor="serif-choice">Font serif</Label>
        {reset("font-serif")}
        <Picker
          id="serif-choice"
          label="Font serif"
          value={actual["font-serif"] || DEFAULT_SERIF_STACK}
          items={serifFonts}
          onChange={(font) => edit("font-serif", font)}
        />
      </div>
      <div className="line font">
        <Label htmlFor="mono-choice">Font mono</Label>
        {reset("font-mono")}
        <Picker
          id="mono-choice"
          label="Font mono"
          value={actual["font-mono"] || DEFAULT_MONO_STACK}
          items={monoFonts}
          onChange={(font) => edit("font-mono", font)}
        />
      </div>
      <TokenField
        helpers={helpers}
        label="Tracking normal"
        token="tracking-normal"
        fallback="normal"
        kind="text"
      />
      <TokenField
        helpers={helpers}
        label="Heading size"
        token="tm-heading-size"
        fallback="1.55rem"
        kind="length"
        limit={72}
      />
      <TokenField
        helpers={helpers}
        label="Action size"
        token="tm-action-size"
        kind="length"
        limit={24}
      />
      <TokenField
        helpers={helpers}
        label="Action weight"
        token="tm-action-weight"
        kind="text"
      />
      <TokenField
        helpers={helpers}
        label="Action line height"
        token="tm-action-leading"
        kind="text"
      />
      <TokenField
        helpers={helpers}
        label="Action tracking"
        token="tm-action-tracking"
        fallback="normal"
        kind="text"
      />
      <TokenField
        helpers={helpers}
        label="Field size"
        token="tm-field-size"
        kind="length"
        limit={24}
      />
      <TokenField
        helpers={helpers}
        label="Label size"
        token="tm-label-size"
        fallback="var(--text-sm)"
        kind="length"
        limit={32}
      />
      <TokenField
        helpers={helpers}
        label="Card title size"
        token="tm-title-size"
        fallback="var(--text-base)"
        kind="length"
        limit={32}
      />
    </StudioSection>
  )
}
