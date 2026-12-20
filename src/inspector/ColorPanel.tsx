import { useEffect, useId, useMemo, useRef, useState } from "react"
import { ChevronRight, Pipette, RotateCcw } from "lucide-react"
import { Checkbox } from "@/components/ui/checkbox"
import { Button } from "@/components/ui/button"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ContrastChecks } from "../ContrastChecks"
import { summarizeTransferContrast, useSurfaceMatrix } from "../colorWorkbench"
import { Picker } from "../Picker"
import { useColorWorkspace } from "../shell/ColorWorkspaceProvider"
import {
  shallowEqual,
  useWorkspaceNavigation,
  useWorkspaceSelector,
} from "../shell/workspaceAdapters"
import type { ColorSelection } from "../shell/workspaceNavigation"
import { Scale } from "../StudioControls"
import { ColorSwatchInput } from "./ColorSwatchInput"
import { StudioSubsection } from "./StudioField"
import { TailwindColorPicker } from "./TailwindColorPicker"
import { useNumericEntry, useValueEntry } from "./useValueEntry"
import {
  countPlanOverrides,
  cssVal,
  derivedZones,
  formatOklch,
  formatPaintedHex,
  fromCss,
  getScopedRule,
  hasPlanOverride,
  isOutOfSrgbGamut,
  labels,
  originColor,
  origins,
  otherMode,
  planTransfer,
  resetSurface,
  resolveOriginAndDelta,
  roles,
  samePlan,
  setSurfaceColor,
  setSurfaceOffset,
  sources,
  surfaces,
  switchPlanRuleKind,
  updatePlanRule,
  zones,
  type Color,
  type Mode,
  type PlanMutationResult,
  type PlanTransferDescriptor,
  type Row,
  type Rule,
  type RuleKindChoice,
  type Surface,
  type SurfacePlan,
} from "@themattic/theme"
import "./color-panel.css"

type EditColor = (color: Color) => void

function Swatch({ color }: { color: Color }) {
  return (
    <i
      className="cp-swatch"
      aria-hidden="true"
      style={{ backgroundColor: cssVal(color) }}
    />
  )
}

function Reset({
  label,
  reset,
  disabled,
}: {
  label: string
  reset: () => void
  disabled: boolean
}) {
  return (
    <Button
      size="icon-xs"
      variant="ghost"
      className="revert"
      aria-label={label}
      title={label}
      onClick={reset}
      disabled={disabled}
    >
      <RotateCcw />
    </Button>
  )
}

function Measure({
  name,
  caption,
  value,
  min,
  max,
  step,
  change,
}: {
  name: string
  caption: string
  value: number
  min: number
  max: number
  step: number
  change: (value: number) => void
}) {
  const id = useId()
  const { invalid, inputProps } = useNumericEntry({
    value,
    min,
    max,
    step,
    onChange: change,
  })
  return (
    <Field
      orientation="horizontal"
      className="cp-measure"
      data-invalid={invalid}
    >
      <FieldLabel htmlFor={id}>{caption}</FieldLabel>
      <Scale
        label={name}
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={change}
      />
      <Input
        id={id}
        aria-label={name}
        title={name + " (" + min + " to " + max + ")"}
        {...inputProps}
      />
      {invalid && (
        <FieldError>
          Enter a value between {min} and {max}.
        </FieldError>
      )}
    </Field>
  )
}

const channels = [
  { name: "L", max: 100, step: 0.1 },
  { name: "C", max: 150, step: 0.1 },
  { name: "H", max: 360, step: 1 },
  { name: "A", max: 1, step: 0.01 },
]

function Channels({
  name,
  value,
  relative,
  change,
}: {
  name: string
  value: Color
  relative: boolean
  change: EditColor
}) {
  return channels.map(({ name: channel, max, step }, i) => (
    <Measure
      key={channel}
      caption={(relative ? "Δ" : "") + channel}
      name={name + " " + channel}
      value={value[i]}
      min={relative ? -max : 0}
      max={max}
      step={step}
      change={(x) => {
        const next: Color = [...value]
        next[i] = x
        change(next)
      }}
    />
  ))
}

declare const EyeDropper: new () => { open(): Promise<{ sRGBHex: string }> }

function CssColor({
  name,
  value,
  change,
}: {
  name: string
  value: Color
  change: EditColor
}) {
  const committed = cssVal(value)
  const [error, setError] = useState("")
  const [prevCommitted, setPrevCommitted] = useState(committed)
  if (prevCommitted !== committed) {
    setPrevCommitted(committed)
    if (error) setError("")
  }
  const id = useId()
  const canSample = typeof EyeDropper !== "undefined"
  const { invalid, clear, inputProps } = useValueEntry<HTMLInputElement>({
    value: committed,
    validate: (text) => Boolean(fromCss(text)),
    invalidBehavior: "retain",
    onCommit: (text) => {
      const color = fromCss(text)
      if (!color) return
      setError("")
      change(color)
    },
  })
  function applyExternal(text: string) {
    const color = fromCss(text.trim())
    if (!color) return
    setError("")
    clear()
    change(color)
  }
  async function pick() {
    if (!canSample) return
    try {
      applyExternal((await new EyeDropper().open()).sRGBHex)
    } catch (reason) {
      if (!(reason instanceof DOMException && reason.name === "AbortError"))
        setError("Could not sample a color. Enter a CSS color instead.")
    }
  }
  const swatchHex = formatPaintedHex(value, { alpha: false })
  function pickNative(nextHex: string) {
    const color = fromCss(nextHex)
    if (!color) return
    setError("")
    clear()
    change([color[0], color[1], color[2], value[3] === 0 ? 1 : value[3]])
  }
  return (
    <Field className="cp-css" data-invalid={invalid}>
      <FieldLabel htmlFor={id}>CSS</FieldLabel>
      <div className="color-pill">
        <ColorSwatchInput
          ariaLabel={name + " color picker"}
          value={swatchHex}
          transparent={value[3] === 0}
          onChange={pickNative}
        />
        <Input
          id={id}
          type="text"
          className="color-text-input"
          aria-label={name + " CSS"}
          aria-describedby={invalid || error ? id + "-error" : undefined}
          title="Paste a CSS color, including HEX, LCH or OKLCH"
          {...inputProps}
          onChange={(e) => {
            if (error) setError("")
            inputProps.onChange(e)
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape" && error) setError("")
            inputProps.onKeyDown(e)
          }}
        />
        <TailwindColorPicker
          label={name}
          value={committed}
          onSelect={(swatch) => applyExternal(swatch.oklch)}
        />
      </div>
      {canSample && (
        <Button
          variant="ghost"
          size="icon-xs"
          title="Sample a screen color"
          aria-label={"Sample " + name.toLowerCase() + " color"}
          onClick={pick}
        >
          <Pipette />
        </Button>
      )}
      {(invalid || error) && (
        <FieldError id={id + "-error"}>
          {error ||
            "Invalid color. Try #6366f1, LCH or OKLCH. Esc restores the current value."}
        </FieldError>
      )}
    </Field>
  )
}

function Seed({
  name,
  value,
  initial,
  change,
}: {
  name: string
  value: Color
  initial: Color
  change: EditColor
}) {
  const [open, setOpen] = useState(false)
  const swatchHex = formatPaintedHex(value, { alpha: false })
  function applyQuick(css: string) {
    const color = fromCss(css)
    if (color) change(color)
  }
  function pickQuick(nextHex: string) {
    const color = fromCss(nextHex)
    if (color)
      change([color[0], color[1], color[2], value[3] === 0 ? 1 : value[3]])
  }
  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <div className="cp-row">
        {!open && (
          <ColorSwatchInput
            className="cp-seed-swatch"
            ariaLabel={name + " color picker"}
            value={swatchHex}
            transparent={value[3] === 0}
            onChange={pickQuick}
          />
        )}
        <CollapsibleTrigger
          aria-label={name + " color"}
          render={<Button className="cp-seed" variant="ghost" size="sm" />}
        >
          {open && <Swatch color={value} />}
          {name}
          <code>{formatPaintedHex(value)}</code>
          <ChevronRight data-icon="inline-end" />
        </CollapsibleTrigger>
        {!open && (
          <TailwindColorPicker
            label={name}
            value={cssVal(value)}
            onSelect={(swatch) => applyQuick(swatch.oklch)}
          />
        )}
        <Reset
          label={"Reset " + name.toLowerCase() + " color"}
          disabled={initial.every((n, i) => n === value[i])}
          reset={() => change(initial)}
        />
      </div>
      <CollapsibleContent>
        <div className="cp-settings">
          <CssColor name={name} value={value} change={change} />
          <Channels
            name={name}
            value={value}
            change={change}
            relative={false}
          />
          {isOutOfSrgbGamut(value) && (
            <p>Outside sRGB. HEX shows the fallback.</p>
          )}
        </div>
      </CollapsibleContent>
    </Collapsible>
  )
}

function Resolved({ value }: { value: Color }) {
  return (
    <div className="cp-result">
      <Swatch color={value} />
      <div>
        <code>{formatPaintedHex(value)}</code>
        {isOutOfSrgbGamut(value) && <span> · outside sRGB</span>}
        <code>{cssVal(value)}</code>
        <code>{formatOklch(value)}</code>
      </div>
    </div>
  )
}

function SurfaceEditor({
  plan,
  initial,
  zone,
  onChange,
  row,
}: {
  plan: SurfacePlan
  initial: SurfacePlan
  onChange: (plan: SurfacePlan) => void
  zone: Surface
  row: Row
}) {
  const name = surfaces[zone]
  const apply = (result: PlanMutationResult) => {
    if (result.ok) onChange(result.plan)
  }
  return (
    <>
      <div className="cp-row">
        <p>{zone === "page" ? "Page base" : "Offsets from the page base"}</p>
        <Reset
          label={"Reset " + name + " surface"}
          disabled={!hasPlanOverride(plan, initial, zone, "surface")}
          reset={() => apply(resetSurface(plan, initial, zone))}
        />
      </div>
      <CssColor
        name="Surface"
        value={row.surface}
        change={(color) => apply(setSurfaceColor(plan, zone, color))}
      />
      <Channels
        name="Surface"
        relative={zone !== "page"}
        value={zone === "page" ? plan.base : plan[zone]}
        change={(value) =>
          apply(
            zone === "page"
              ? setSurfaceColor(plan, zone, value)
              : setSurfaceOffset(plan, zone, value)
          )
        }
      />
    </>
  )
}

function RoleEditor({
  plan,
  mode,
  onChange,
  selection,
  row,
}: {
  plan: SurfacePlan
  mode: Mode
  selection: ColorSelection
  onChange: (plan: SurfacePlan) => void
  row: Row
}) {
  const { zone, key } = selection
  const own = getScopedRule(plan, zone, key)
  const [explicitLocal, setLocal] = useState<boolean>()
  const local = explicitLocal ?? Boolean(own)
  const [error, setError] = useState("")
  const scope = local ? zone : "all"
  const rule = getScopedRule(plan, scope, key)
  const scopeName = surfaces[zone] + " only"
  const {
    effective,
    origin: visibleSource,
    delta: visibleDelta,
  } = resolveOriginAndDelta(plan, row, zone, key)

  function apply(result: PlanMutationResult) {
    if (!result.ok) {
      setError(result.error)
      return
    }
    setError("")
    onChange(result.plan)
  }

  function change(next: Rule | undefined) {
    apply(updatePlanRule(plan, scope, key, next))
  }

  function choose(kind: RuleKindChoice) {
    apply(
      switchPlanRuleKind({
        plan,
        mode,
        zone,
        role: key,
        scope,
        row,
        nextKind: kind,
      })
    )
  }

  const allowed = sources(key)
  return (
    <>
      <div className="cp-setting">
        <span>Apply to</span>
        <Picker
          label="Color scope"
          value={scope}
          items={[
            { value: "all", label: "All surfaces" },
            { value: zone, label: scopeName },
          ]}
          onChange={(value) => {
            setLocal(value === zone)
            setError("")
          }}
        />
      </div>
      <div className="cp-setting">
        <span>Value</span>
        <div className="cp-row">
          <Picker<RuleKindChoice>
            label="Color rule"
            value={rule?.kind ?? "auto"}
            items={[
              { value: "auto", label: local ? "Inherit" : "Auto" },
              { value: "relative", label: "Relative" },
              { value: "token", label: "Reference" },
              { value: "fixed", label: "Fixed" },
            ]}
            onChange={choose}
          />
          <Reset
            label="Reset color rule"
            disabled={!rule}
            reset={() => change(undefined)}
          />
        </div>
      </div>
      {rule && rule.kind !== "fixed" && (
        <div className="cp-setting">
          <span>Source</span>
          <Picker
            label="Color source"
            value={rule.from}
            items={allowed.map((value) => ({
              value,
              label: origins[value],
              icon: <Swatch color={originColor(plan, row, value)} />,
            }))}
            onChange={(from) => change({ ...rule, from })}
          />
        </div>
      )}
      {error && <FieldError>{error}</FieldError>}
      {!local && own && (
        <p className="cp-warning">
          The {surfaces[zone]} exception still takes priority. Choose “
          {scopeName}” to edit it.
        </p>
      )}
      {rule && rule.kind !== "token" && (
        <div className="cp-settings" key={scope + rule.kind}>
          {rule.kind === "fixed" && (
            <CssColor
              name="Token"
              value={rule.value}
              change={(value) => change({ ...rule, value })}
            />
          )}
          <Channels
            name="Token"
            value={rule.value}
            relative={rule.kind === "relative"}
            change={(value) => change({ ...rule, value })}
          />
        </div>
      )}
      <div className="cp-trace">
        <p>
          {own ? scopeName : effective ? "All surfaces" : "Auto"}
          {" · "}
          {visibleSource
            ? (effective?.kind === "token" ? "Linked to " : "From ") +
              origins[visibleSource]
            : "Fixed"}
        </p>
        {visibleDelta && effective?.kind !== "token" && (
          <code>
            {channels
              .map(
                ({ name }, i) =>
                  "Δ" + name + " " + Number(visibleDelta[i].toFixed(3))
              )
              .join("  ")}
          </code>
        )}
      </div>
    </>
  )
}

function describeRule(rule: Rule | undefined): string {
  if (!rule) return "Inherited"
  if (rule.kind === "fixed") return cssVal(rule.value)
  return (
    origins[rule.from] +
    (rule.kind === "token" ? "" : " Δ " + rule.value.join(" "))
  )
}

function formatTransferItem(item: PlanTransferDescriptor): {
  key: string
  label: string
  before: string
  after: string
} {
  switch (item.kind) {
    case "base":
      return {
        key: item.key,
        label: "Base",
        before: cssVal(item.before),
        after: cssVal(item.after),
      }
    case "accent":
      return {
        key: item.key,
        label: "Accent",
        before: cssVal(item.before),
        after: cssVal(item.after),
      }
    case "contrast":
      return {
        key: item.key,
        label: "Contrast",
        before: item.before + "%",
        after: item.after + "%",
      }
    case "surfaceOffset":
      return {
        key: item.key,
        label: surfaces[item.zone] + " offsets",
        before: "Δ " + item.before.join(" "),
        after: "Δ " + item.after.join(" "),
      }
    case "rule":
      return {
        key: item.key,
        label:
          labels[item.role] +
          " · " +
          (item.scope === "all" ? "All surfaces" : surfaces[item.scope]),
        before: describeRule(item.before),
        after: describeRule(item.after),
      }
    default: {
      const _exhaustive: never = item
      return _exhaustive
    }
  }
}

function ColorDiff({
  before,
  after,
  mode,
}: {
  before: SurfacePlan
  after: SurfacePlan
  mode: Mode
}) {
  const { changed, beforeIssues, afterIssues } = useMemo(
    () => summarizeTransferContrast(before, after, mode),
    [before, after, mode]
  )
  return (
    <div className="cp-diff">
      <p>
        {mode === "dark" ? "Dark" : "Light"} · {changed.length} generated colors
        changed
      </p>
      <p>
        Failed or unknown checks · {beforeIssues} → {afterIssues}
      </p>
      {changed.length > 0 && (
        <div
          className="cp-window"
          tabIndex={0}
          role="region"
          aria-label="Color changes"
        >
          {changed.map(({ zone, role, from, to }) => (
            <div key={zone + "/" + role}>
              <b>
                {surfaces[zone]} · {labels[role]}
              </b>
              <div className="cp-samples">
                <Swatch color={from} />
                <code title={cssVal(from)}>{formatPaintedHex(from)}</code>→{" "}
                <Swatch color={to} />
                <code title={cssVal(to)}>{formatPaintedHex(to)}</code>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function Transfer({
  plan,
  mode,
  other,
  updateOther,
}: {
  plan: SurfacePlan
  mode: Mode
  other: SurfacePlan
  updateOther: (plan: SurfacePlan) => void
}) {
  const target = otherMode(mode)
  const [picked, choose] = useState<string[]>([])
  const { items: descriptors, candidate } = useMemo(
    () => planTransfer(plan, other, picked),
    [plan, other, picked]
  )
  const items = useMemo(
    () => descriptors.map(formatTransferItem),
    [descriptors]
  )
  return (
    <Collapsible onOpenChange={() => choose([])}>
      <CollapsibleTrigger
        aria-label={"Copy to " + target}
        render={<Button size="sm" variant="ghost" className="cp-seed" />}
      >
        <ChevronRight data-icon="inline-start" /> Copy to {target}
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="cp-settings">
          <p>
            {items.length
              ? "Choose inputs or rules to copy once. Unselected settings stay in place."
              : "No different inputs or rules to copy."}
          </p>
          {items.length > 0 && (
            <div className="cp-window">
              {items.map(({ key, label, before, after }) => (
                <Label key={key} className="cp-transfer">
                  <Checkbox
                    checked={picked.includes(key)}
                    aria-label={"Copy " + label}
                    onCheckedChange={(on) =>
                      choose((prev) =>
                        on ? [...prev, key] : prev.filter((k) => k !== key)
                      )
                    }
                  />
                  <span>
                    {label}
                    {picked.includes(key) && (
                      <code>
                        {before} → {after}
                      </code>
                    )}
                  </span>
                </Label>
              ))}
            </div>
          )}
          {candidate &&
            (candidate.ok ? (
              <>
                <ColorDiff
                  before={other}
                  after={candidate.plan}
                  mode={target}
                />
                <div className="cp-row">
                  <Button variant="ghost" size="sm" onClick={() => choose([])}>
                    Clear selection
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => {
                      updateOther(candidate.plan)
                      choose([])
                    }}
                  >
                    Apply to {target}
                  </Button>
                </div>
              </>
            ) : (
              <FieldError>{candidate.error}</FieldError>
            ))}
        </div>
      </CollapsibleContent>
    </Collapsible>
  )
}

function ColorSettings() {
  const navigation = useWorkspaceNavigation()
  const { selection, surfaceOverridesOpen, isColorsPage, pendingSurfaceJump } =
    useWorkspaceSelector(
      navigation,
      (s) => ({
        selection: s.selection,
        surfaceOverridesOpen: s.surfaceOverridesOpen,
        isColorsPage: s.page === "Colors",
        pendingSurfaceJump:
          s.surfaceOverridesOpen && s.pendingJump?.kind === "surface-role"
            ? s.pendingJump
            : null,
      }),
      shallowEqual
    )
  const {
    plans,
    seeds,
    mode,
    otherMode: oppositeMode,
    setSurfacePlan,
  } = useColorWorkspace()

  const inspectRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!pendingSurfaceJump) return
    const inspectEl = inspectRef.current
    if (!inspectEl) return
    inspectEl.scrollIntoView({ block: "start" })
    const focusable = inspectEl.querySelector<HTMLElement>(
      'input:not([disabled]), button[data-slot="select-trigger"]:not([disabled])'
    )
    focusable?.focus()
    navigation.completePendingJump(pendingSurfaceJump.id)
  }, [pendingSurfaceJump, navigation])

  const plan = plans[mode]
  const initial = seeds[mode]
  const other = plans[oppositeMode]
  const onChange = (next: SurfacePlan) => setSurfacePlan(mode, next)
  const updateOther = (next: SurfacePlan) => setSurfacePlan(oppositeMode, next)

  const { zone, key } = selection
  const rows = useSurfaceMatrix(plan, mode)
  const row = rows[zone]
  const surfaceOverrideCount = countPlanOverrides(plan, initial)
  return (
    <>
      <div className="cp-settings">
        <div className="cp-row">
          <b>Theme inputs</b>
          <Button
            size="xs"
            variant="ghost"
            disabled={samePlan(initial, plan)}
            onClick={() => onChange(initial)}
          >
            <RotateCcw data-icon="inline-start" /> Reset {mode}
          </Button>
        </div>
        <Seed
          name="Base"
          value={plan.base}
          initial={initial.base}
          change={(base) => {
            const res = setSurfaceColor(plan, "page", base)
            if (res.ok) onChange(res.plan)
          }}
        />
        <Seed
          name="Accent"
          value={plan.accent}
          initial={initial.accent}
          change={(accent) => onChange({ ...plan, accent })}
        />
        <div className="cp-row cp-contrast">
          <Measure
            name="Theme contrast"
            caption="Contrast %"
            value={plan.contrast}
            min={50}
            max={150}
            step={1}
            change={(contrast) => onChange({ ...plan, contrast })}
          />
          <Reset
            label="Reset contrast"
            disabled={initial.contrast === plan.contrast}
            reset={() => onChange({ ...plan, contrast: initial.contrast })}
          />
        </div>
      </div>
      <ContrastChecks />
      <Transfer
        plan={plan}
        mode={mode}
        other={other}
        updateOther={updateOther}
      />
      {!isColorsPage && (
        <Button
          size="sm"
          variant="outline"
          onClick={() => navigation.navigate("Colors")}
        >
          Compare surfaces
        </Button>
      )}
      <StudioSubsection
        title="Surface overrides"
        open={surfaceOverridesOpen}
        onOpenChange={navigation.setSurfaceOverridesOpen}
        count={surfaceOverrideCount}
      >
        <Collapsible>
          <CollapsibleTrigger
            aria-label="Derived surfaces"
            render={<Button variant="ghost" size="sm" className="cp-seed" />}
          >
            <ChevronRight data-icon="inline-start" /> Derived surfaces
            <span className="cp-chips">
              {derivedZones.map((z) => (
                <Swatch key={z} color={rows[z].surface} />
              ))}
            </span>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <div className="cp-list">
              {derivedZones.map((z) => (
                <Button
                  key={z}
                  size="sm"
                  variant="ghost"
                  className="cp-seed"
                  aria-label={"Edit " + surfaces[z] + " surface"}
                  title={cssVal(rows[z].surface)}
                  onClick={() => navigation.selectColor(z, "surface")}
                >
                  <Swatch color={rows[z].surface} />
                  {surfaces[z]}
                  <code>
                    ΔL {+plan[z][0].toFixed(3)} · ΔC {+plan[z][1].toFixed(3)}
                  </code>
                </Button>
              ))}
              <p>Select a surface to edit its offsets below.</p>
            </div>
          </CollapsibleContent>
        </Collapsible>
        <div ref={inspectRef} className="cp-inspect cp-settings">
          <b>Inspect color</b>
          <div className="cp-setting">
            <span>Surface</span>
            <Picker
              label="Color surface"
              value={zone}
              items={zones.map((value) => ({
                value,
                label: surfaces[value],
                icon: <Swatch color={rows[value].surface} />,
              }))}
              onChange={(nextZone) => navigation.selectColor(nextZone, key)}
            />
          </div>
          <div className="cp-setting">
            <span>Role</span>
            <Picker
              label="Color role"
              value={key}
              items={roles.map((value) => ({
                value,
                label: labels[value],
                icon: <Swatch color={row[value]} />,
              }))}
              onChange={(nextRole) => navigation.selectColor(zone, nextRole)}
            />
          </div>
          <Resolved value={row[key]} />
          {key === "surface" ? (
            <SurfaceEditor
              key={zone}
              plan={plan}
              initial={initial}
              onChange={onChange}
              row={row}
              zone={zone}
            />
          ) : (
            <RoleEditor
              key={zone + key}
              plan={plan}
              mode={mode}
              onChange={onChange}
              selection={selection}
              row={row}
            />
          )}
        </div>
      </StudioSubsection>
    </>
  )
}

export function ColorPanel() {
  const { mode } = useColorWorkspace()
  return (
    <div className="color-panel">
      <ColorSettings key={mode} />
    </div>
  )
}
