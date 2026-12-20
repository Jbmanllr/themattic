import { useState } from "react"
import { FieldError } from "@/components/ui/field"
import {
  getScopedRule,
  hasPlanOverride,
  originColor,
  origins,
  resetSurface,
  resolveOriginAndDelta,
  setSurfaceColor,
  setSurfaceOffset,
  sources,
  surfaces,
  switchPlanRuleKind,
  updatePlanRule,
  type Mode,
  type PlanMutationResult,
  type Row,
  type Rule,
  type RuleKindChoice,
  type Surface,
  type SurfacePlan,
} from "@themattic/theme"
import { Picker } from "@/components/Picker"
import type { ColorSelection } from "../shell/workspaceNavigation"
import {
  COLOR_CHANNELS,
  Channels,
  CssColor,
  Reset,
  Swatch,
} from "./ColorInputs"

export function SurfaceEditor({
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

export function RoleEditor({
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
            {COLOR_CHANNELS.map(
              ({ name }, i) =>
                "Δ" + name + " " + Number(visibleDelta[i].toFixed(3))
            ).join("  ")}
          </code>
        )}
      </div>
    </>
  )
}
