import { lazy, Suspense, type ReactNode } from "react"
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
import { Picker } from "../Picker"
import { Scale } from "../StudioControls"
import {
  formatPaintedHex,
  frost,
  glass,
  parseCssColor,
  presetToken,
  resolveVarExpr,
} from "@themattic/theme"
import { ColorSwatchInput } from "./ColorSwatchInput"
import type { InspectorHelpers } from "./types"

const TailwindColorPicker = lazy(() =>
  import("./TailwindColorPicker").then((m) => ({
    default: m.TailwindColorPicker,
  }))
)

function syncUnfocusedInput(display: string) {
  return (input: HTMLInputElement | null) => {
    if (input && input !== document.activeElement && input.value !== display) {
      input.value = display
    }
  }
}

export function TokenField({
  helpers,
  label,
  token,
  fallback = "",
  kind = "length",
  limit = 64,
  onActivate,
}: {
  helpers: InspectorHelpers
  label: string
  token: string
  fallback?: string
  kind?: "color" | "length" | "text"
  limit?: number
  onActivate?: (token: string) => void
}) {
  const { actual, source, mode, pixels, edit, reset } = helpers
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
    ...(Object.hasOwn(source.dark, token) ? [mode + " mode"] : []),
  ].join(" · ")

  const activateProps = onActivate
    ? {
        onFocusCapture: () => onActivate(token),
        onPointerDownCapture: () => onActivate(token),
      }
    : undefined

  const textInputProps = {
    type: "text" as const,
    id: token,
    defaultValue: display,
    ref: syncUnfocusedInput(display),
    placeholder: shared && resolved ? resolved : fallback || "inherit",
    onFocus: (e: React.FocusEvent<HTMLInputElement>) => {
      e.currentTarget.value = actual[token] || ""
      e.currentTarget.select()
    },
    onKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === "Enter") e.currentTarget.blur()
      if (e.key === "Escape") {
        e.preventDefault()
        e.stopPropagation()
        e.currentTarget.value = actual[token] || ""
        e.currentTarget.blur()
      }
    },
    onBlur: (e: React.FocusEvent<HTMLInputElement>) => {
      const value = e.target.value.trim()
      e.target.value = display
      if (value !== (actual[token] || "")) edit(token, value)
    },
  }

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
        <div className="color-pill">
          <ColorSwatchInput
            ariaLabel={label + " picker"}
            value={swatchHex}
            transparent={isTransparent}
            onChange={(hex) => edit(token, hex)}
          />
          <Input
            key={JSON.stringify([token, raw, mode])}
            className="color-text-input"
            {...textInputProps}
          />
          <Suspense fallback={null}>
            <TailwindColorPicker
              label={label}
              value={resolvedColor}
              onSelect={(swatch) => edit(token, swatch.oklch)}
            />
          </Suspense>
          {reset(token)}
        </div>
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
          step={token === "tm-input-gap" || (number * 2) % 1 !== 0 ? 0.25 : 0.5}
          value={number}
          onChange={(v) => edit(token, v + unit)}
        />
      )}
      <Input
        key={JSON.stringify([token, raw, mode])}
        className={slider ? "number" : undefined}
        {...textInputProps}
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

export function LocalGlassControls({
  helpers,
  label,
  prefix,
  base,
  frostValue,
}: {
  helpers: InspectorHelpers
  label: string
  prefix: string
  base: string
  frostValue: string
}) {
  const { actual } = helpers
  const isFrosted = actual[prefix + "filter"]?.includes(
    "var(--" + prefix + "blur"
  )
  return (
    <div className="material-filter">
      <ChoiceField
        helpers={helpers}
        label={label + " glass"}
        token={prefix + "filter"}
        options={{
          Inherit: "initial",
          Off: "none",
          Frosted: frostValue,
        }}
        fallback="initial"
      />
      {isFrosted && (
        <TokenField
          helpers={helpers}
          label={label + " blur"}
          token={prefix + "blur"}
          fallback={actual[base + "blur"] ?? "13px"}
          kind="length"
          limit={40}
        />
      )}
      <TokenField
        helpers={helpers}
        label={label + " tint"}
        token={prefix + "opacity"}
        fallback={actual[base + "opacity"] ?? "100%"}
        kind="length"
        limit={100}
      />
      <small className="hint">
        Follows{" "}
        {base === "tm-finish-"
          ? "Segmented backdrop"
          : base === "tm-surface-"
            ? "Panel glass"
            : "Control glass"}
        . Choose Frosted to adjust local blur.
      </small>
    </div>
  )
}

const SHARED_GLASS_CONFIG = {
  surface: {
    glassLabel: "Panel glass",
    blurLabel: "Panel blur",
    tintLabel: "Panel tint",
    blurLimit: 40,
    frostValue: frost.surface,
    isFrosted: (filter: string | undefined) =>
      Boolean(filter?.includes("var(--tm-surface-blur")),
  },
  control: {
    glassLabel: "Control glass",
    blurLabel: "Control blur",
    tintLabel: "Control tint",
    blurLimit: 40,
    frostValue: frost.control,
    isFrosted: (filter: string | undefined) =>
      Boolean(filter?.includes("var(--tm-control-blur")),
  },
  finish: {
    glassLabel: "Backdrop",
    blurLabel: "Blur",
    tintLabel: "Tint opacity",
    blurLimit: 32,
    frostValue: glass,
    isFrosted: (filter: string | undefined) =>
      Boolean(filter && filter !== "none"),
  },
} as const

export function SharedGlassControls({
  helpers,
  part,
}: {
  helpers: InspectorHelpers
  part: keyof typeof SHARED_GLASS_CONFIG
}) {
  const { actual } = helpers
  const prefix = "tm-" + part + "-"
  const config = SHARED_GLASS_CONFIG[part]
  return (
    <div className="material-filter">
      <ChoiceField
        helpers={helpers}
        label={config.glassLabel}
        token={prefix + "filter"}
        options={{
          Off: "none",
          Frosted: config.frostValue,
        }}
      />
      {config.isFrosted(actual[prefix + "filter"]) && (
        <TokenField
          helpers={helpers}
          label={config.blurLabel}
          token={prefix + "blur"}
          fallback="13px"
          kind="length"
          limit={config.blurLimit}
        />
      )}
      <TokenField
        helpers={helpers}
        label={config.tintLabel}
        token={prefix + "opacity"}
        fallback="100%"
        kind="length"
        limit={100}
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
  contentRef?: (el: HTMLDivElement | null) => void
  children: ReactNode
}) {
  const quiet = optional && !active
  return (
    <Collapsible
      render={<section className="studio-section" />}
      open={open}
      defaultOpen={defaultOpen}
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
  count = 0,
  trailing,
  children,
}: {
  title: string
  open?: boolean
  onOpenChange?: (next: boolean) => void
  count?: number
  trailing?: ReactNode
  children: ReactNode
}) {
  return (
    <Collapsible
      open={open}
      defaultOpen={open === undefined ? false : undefined}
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
