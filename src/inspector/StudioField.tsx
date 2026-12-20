import type { ReactNode, Ref } from "react"
import { ChevronRight, Plus } from "lucide-react"
import { cn } from "cn"
import { Button } from "@/components/ui/button"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  formatPaintedHex,
  isTokenModeOwned,
  parseCssColor,
  presetToken,
  resolveVarExpr,
} from "@themattic/theme"
import { Picker } from "@/components/Picker"
import { Scale } from "./ScaleControl"
import { ColorPill } from "./ColorPill"
import type { InspectorHelpers } from "./types"
import { useValueEntry } from "./useValueEntry"
import "./inspector-fields.css"

export function TokenField({
  helpers,
  label,
  token,
  fallback = "",
  kind = "length",
  limit = 64,
  step,
  onActivate,
}: {
  helpers: InspectorHelpers
  label: string
  token: string
  fallback?: string
  kind?: "color" | "length" | "text"
  limit?: number
  step?: number
  onActivate?: (token: string) => void
}) {
  const { actual, source, edits, mode, pixels, edit, reset } = helpers
  const raw = actual[token] || fallback
  const shared = actual[token] === undefined
  const unit = token.endsWith("-opacity") ? "%" : "px"
  const simple =
    (unit === "%" && /^([0-9.]+%)$/.test(raw)) || /^([0-9.]+px|0)$/.test(raw)
  const relative =
    /(?:^|[0-9.])(?:em|ex|ch|cap|ic|lh|cqw|cqh|cqi|cqb|cqmin|cqmax)\b/i.test(
      raw
    )
  const measure =
    kind === "length" && !simple && !!raw && !raw.includes("%") && !relative
  const number = simple ? parseFloat(raw) : pixels[raw]
  const slider = kind === "length" && Number.isFinite(number) && number < 9999
  const linked = raw.includes("var(")
  const resolved = measure && slider ? Number(number.toFixed(3)) + "px" : ""
  const display = shared ? "" : linked && resolved ? resolved : raw
  const info = [
    "--" + token,
    ...(relative
      ? ["Depends on the component. Edit the CSS value directly."]
      : []),
    ...(linked && raw
      ? ["Follows " + raw]
      : shared && fallback
        ? ["Default: " + fallback]
        : []),
    ...(resolved ? [resolved] : []),
    ...(isTokenModeOwned(token, source.dark, edits.dark)
      ? [mode + " mode"]
      : []),
  ].join(" · ")

  const activateProps = onActivate
    ? {
        onFocusCapture: () => onActivate(token),
        onPointerDownCapture: () => onActivate(token),
      }
    : undefined

  const committed = actual[token] ?? ""
  const { inputProps } = useValueEntry<HTMLInputElement>({
    value: display,
    editValue: committed,
    resetKey: JSON.stringify([token, committed, mode]),
    onCommit: (next) => {
      edit(token, next)
    },
  })
  const placeholder = shared && resolved ? resolved : fallback || "inherit"

  if (kind === "color") {
    const resolvedColor =
      resolveVarExpr(raw, actual, { initialStack: [token] }) ?? raw
    const swatchHex = formatPaintedHex(resolvedColor, { alpha: false })
    const parsedColor = parseCssColor(resolvedColor)
    const isTransparent = Boolean(parsedColor && (parsedColor.alpha ?? 1) === 0)
    return (
      <div className="line color-line" title={info} {...activateProps}>
        <Label htmlFor={token}>
          <span className="line-label-text">{label}</span>
          {linked && raw && (
            <span className="linked" title={info} aria-hidden="true">
              ↗
            </span>
          )}
        </Label>
        <ColorPill
          swatchAriaLabel={label + " picker"}
          swatchValue={swatchHex}
          transparent={isTransparent}
          onSwatchChange={(hex) => edit(token, hex)}
          pickerLabel={label}
          pickerValue={resolvedColor}
          onPickTailwind={(swatch) => edit(token, swatch.oklch)}
          trailing={reset(token)}
        >
          <Input
            type="text"
            id={token}
            className="color-text-input"
            placeholder={placeholder}
            {...inputProps}
          />
        </ColorPill>
      </div>
    )
  }

  return (
    <div
      className={slider ? "line measured" : "line"}
      title={info}
      data-length={measure ? raw : undefined}
      {...activateProps}
    >
      <Label htmlFor={token}>
        {label}
        {(slider || (linked && raw)) && (
          <span
            className={cn("linked", !(linked && raw) && "invisible")}
            title={info}
            aria-hidden="true"
          >
            {" "}
            ↗
          </span>
        )}
      </Label>
      {reset(token)}
      {slider && (
        <Scale
          label={label}
          max={Math.max(limit, Math.ceil(number))}
          step={step ?? ((number * 2) % 1 !== 0 ? 0.25 : 0.5)}
          value={number}
          onChange={(v) => edit(token, v + unit)}
        />
      )}
      <Input
        type="text"
        id={token}
        className={slider ? "number" : undefined}
        placeholder={placeholder}
        {...inputProps}
      />
    </div>
  )
}

export function ChoiceField({
  helpers,
  label,
  token,
  options,
  fallback = "none",
}: {
  helpers: InspectorHelpers
  label: string
  token: string
  options: Record<string, string>
  fallback?: string
}) {
  const { actual, base, mode, edit, reset } = helpers
  const value = actual[token] ?? fallback
  const preset = presetToken(base, mode, token)
  const items = Object.entries(options).map(([optLabel, optValue]) => ({
    label: optLabel,
    value: optValue,
  }))
  const selected = items.find((item) => item.value === value)
  return (
    <div className="line" title={"--" + token}>
      <Label htmlFor={token}>{label}</Label>
      {reset(token)}
      <Picker
        key={token}
        id={token}
        label={label}
        value={selected?.value ?? null}
        placeholder="Custom"
        items={items}
        onChange={(v) => {
          const matchesDefault =
            (v === "initial" && (!preset || preset === "initial")) ||
            (preset ? v === preset : v === fallback)
          edit(token, matchesDefault ? "" : v)
        }}
      />
    </div>
  )
}

export function StudioSection({
  title,
  open,
  onOpenChange,
  defaultOpen,
  badge,
  badgeTone,
  active = false,
  optional = false,
  contentRef,
  children,
}: {
  title: string
  open?: boolean
  onOpenChange?: (next: boolean) => void
  defaultOpen?: boolean
  badge?: string
  badgeTone?: "danger"
  active?: boolean
  optional?: boolean
  contentRef?: Ref<HTMLDivElement>
  children: ReactNode
}) {
  const quiet = optional && !active
  return (
    <Collapsible
      render={<section className="studio-section" />}
      open={open}
      defaultOpen={open === undefined ? defaultOpen : undefined}
      onOpenChange={onOpenChange}
    >
      <CollapsibleTrigger
        render={
          <Button
            variant="ghost"
            className={cn("fold", quiet && "fold-quiet")}
          />
        }
      >
        <span className="fold-title">{title}</span>
        <span className="fold-trailing">
          {badge && (
            <span
              className={cn(
                "fold-badge",
                badgeTone === "danger"
                  ? "fold-badge-danger"
                  : active && "fold-badge-active"
              )}
            >
              {badge}
            </span>
          )}
          {quiet ? (
            <Plus className="fold-plus" aria-hidden="true" />
          ) : (
            <ChevronRight className="fold-chevron" aria-hidden="true" />
          )}
        </span>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div ref={contentRef} className="fields">
          {children}
        </div>
      </CollapsibleContent>
    </Collapsible>
  )
}

export function StudioSubsection({
  title,
  open,
  onOpenChange,
  defaultOpen = false,
  count = 0,
  trailing,
  children,
}: {
  title: string
  open?: boolean
  onOpenChange?: (next: boolean) => void
  defaultOpen?: boolean
  count?: number
  trailing?: ReactNode
  children: ReactNode
}) {
  return (
    <Collapsible
      open={open}
      defaultOpen={open === undefined ? defaultOpen : undefined}
      onOpenChange={onOpenChange}
      className="sub-disclosure"
    >
      <CollapsibleTrigger
        render={<Button variant="ghost" size="sm" className="sub-trigger" />}
      >
        <ChevronRight data-icon="inline-start" />
        <span>{title}</span>
        {(trailing || count > 0) && (
          <span className="sub-trailing">
            {trailing}
            {count > 0 && (
              <span className="fold-badge fold-badge-active">{count}</span>
            )}
          </span>
        )}
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="sub-fields">{children}</div>
      </CollapsibleContent>
    </Collapsible>
  )
}
