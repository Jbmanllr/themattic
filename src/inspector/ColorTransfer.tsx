import { useMemo, useState } from "react"
import { ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import { FieldError } from "@/components/ui/field"
import { Label } from "@/components/ui/label"
import {
  cssVal,
  formatPaintedHex,
  labels,
  origins,
  otherMode,
  planTransfer,
  surfaces,
  type Mode,
  type PlanTransferDescriptor,
  type Rule,
  type SurfacePlan,
} from "@themattic/theme"
import { summarizeTransferContrast } from "../workbench/colorWorkbench"
import { Swatch } from "./ColorInputs"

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

type ColorTransferProps = {
  plan: SurfacePlan
  mode: Mode
  other: SurfacePlan
  updateOther: (plan: SurfacePlan) => void
}

function ColorTransferBody({
  plan,
  other,
  target,
  updateOther,
}: Omit<ColorTransferProps, "mode"> & { target: Mode }) {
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
            <ColorDiff before={other} after={candidate.plan} mode={target} />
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
  )
}

export function ColorTransfer({
  plan,
  mode,
  other,
  updateOther,
}: ColorTransferProps) {
  const target = otherMode(mode)
  return (
    <Collapsible>
      <CollapsibleTrigger
        aria-label={"Copy to " + target}
        render={<Button size="sm" variant="ghost" className="cp-seed" />}
      >
        <ChevronRight data-icon="inline-start" /> Copy to {target}
      </CollapsibleTrigger>
      <CollapsibleContent>
        <ColorTransferBody
          plan={plan}
          other={other}
          target={target}
          updateOther={updateOther}
        />
      </CollapsibleContent>
    </Collapsible>
  )
}
