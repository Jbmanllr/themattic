import { useEffect, useRef } from "react"
import { ChevronRight, RotateCcw } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import {
  countPlanOverrides,
  cssVal,
  derivedZones,
  labels,
  roles,
  samePlan,
  setSurfaceColor,
  surfaces,
  zones,
  type SurfacePlan,
} from "@themattic/theme"
import { useSurfaceMatrix } from "../workbench/colorWorkbench"
import { Picker } from "@/components/Picker"
import { useColorWorkspace } from "../shell/ColorWorkspaceProvider"
import {
  shallowEqual,
  useWorkspaceNavigation,
  useWorkspaceSelector,
} from "../shell/workspaceAdapters"
import { Measure, Reset, Resolved, Seed, Swatch } from "./ColorInputs"
import { RoleEditor, SurfaceEditor } from "./ColorRuleEditor"
import { ColorTransfer } from "./ColorTransfer"
import { StudioSubsection } from "./StudioField"
import "./color-panel.css"

function ColorSettings() {
  const navigation = useWorkspaceNavigation()
  const { selection, surfaceOverridesOpen, pendingSurfaceJump } =
    useWorkspaceSelector(
      navigation,
      (s) => ({
        selection: s.selection,
        surfaceOverridesOpen: s.surfaceOverridesOpen,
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
      <ColorTransfer
        plan={plan}
        mode={mode}
        other={other}
        updateOther={updateOther}
      />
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
