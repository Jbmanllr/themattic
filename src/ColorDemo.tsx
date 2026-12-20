import { useMemo, useState, type CSSProperties } from "react"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { Input } from "@/components/ui/input"
import { Toggle } from "@/components/ui/toggle"
import { Label } from "@/components/ui/label"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
  TableCell,
} from "@/components/ui/table"
import {
  SlidersHorizontal,
  Pin,
  PanelTop,
  AppWindow,
  PanelsTopLeft,
  PanelLeft,
  SquareMousePointer,
  MessageSquare,
  Square,
  ChevronDown,
} from "lucide-react"
import { ContrastChecks } from "./ContrastChecks"
import {
  auditSurfaceRow,
  compile,
  cssVal,
  formatPaintedHex,
  getRule,
  isOutOfSrgbGamut,
  matrix,
  sameColor,
  zones,
  surfaces,
  roles,
  labels,
  type GeneratedContrastAudit,
  type Mode,
  type Plan,
  type Role,
  type Surface,
  type Tokens,
  type TokensContrastAudit,
} from "@themattic/theme"

export type Selection = { zone: Surface; key: Role }
const icons = {
  page: PanelTop,
  dialog: AppWindow,
  menu: PanelsTopLeft,
  sidebar: PanelLeft,
  selected: SquareMousePointer,
  card: Square,
  tooltip: MessageSquare,
}
const primaryZones = zones.slice(0, 3)
type Props = {
  plan: Plan
  initial: Plan
  other: Plan
  otherSeed: Plan
  current: Tokens
  edits: Tokens
  material: boolean
  tokensAudit: TokensContrastAudit | null
  generatedAudit: GeneratedContrastAudit | null
  onJumpToken: (token: string) => void
  onApplyTokenEdits: (edits: Tokens, summary: string) => void
  onApplyContrastPlan: (
    plan: Plan,
    focusRole: Role | undefined,
    summary: string
  ) => void
  switchMode: () => void
  mode: Mode
  selection: Selection
  select: (zone: Surface, key: Role) => void
  onSelectSurface: (zone: Surface) => void
  original: boolean
  compare: (value: boolean) => void
  enabled: boolean
  enable: () => void
  directColors: string[]
}
function simulatedHover(zone: Surface): CSSProperties {
  const prefix = "--tm-zone-" + zone + "-"
  return {
    "--tm-button-secondary-fill":
      "var(--tm-button-secondary-hover,var(--tm-action-secondary-hover,var(" +
      prefix +
      "hover)))",
    "--_tm-button-secondary-border": "var(--tm-button-secondary-hover-border)",
    "--tm-button-primary":
      "var(--tm-button-primary-hover,var(--tm-action-primary-hover,var(" +
      prefix +
      "action-hover)))",
  } as CSSProperties
}
export function ColorDemo({
  plan,
  initial,
  other,
  otherSeed,
  current,
  edits,
  material,
  tokensAudit,
  generatedAudit,
  onJumpToken,
  onApplyTokenEdits,
  onApplyContrastPlan,
  switchMode,
  mode,
  selection,
  select,
  onSelectSurface,
  original,
  compare,
  enabled,
  enable,
  directColors,
}: Props) {
  const [hover, setHover] = useState(false)
  const [all, showAll] = useState(false)
  const [filters, setFilters] = useState(false)
  const [filter, setFilter] = useState("")
  const [view, setView] = useState("")
  const [both, setBoth] = useState(false)
  const [pin, setPin] = useState<{ plan: Plan; mode: Mode; seed: Plan } | null>(
    null
  )
  const { zone } = selection
  const visible = all
    ? zones
    : primaryZones.includes(zone)
      ? primaryZones
      : [...primaryZones, zone]
  const colors = useMemo(() => matrix(plan, mode), [plan, mode])
  const sample = useMemo(
    () => (original ? matrix(initial, mode) : colors),
    [original, initial, mode, colors]
  )
  const otherMode = mode === "light" ? "dark" : "light"
  const otherColors = useMemo(
    () => (both ? matrix(other, otherMode) : null),
    [both, other, otherMode]
  )
  const pinnedColors = useMemo(
    () => (both && pin ? matrix(pin.plan, pin.mode) : null),
    [both, pin]
  )
  const previewChanges = useMemo(() => {
    if (enabled) return []
    return Object.entries(compile(plan, mode)).filter(
      ([k, v]) => !k.startsWith("tm-") && !sameColor(current[k], v)
    )
  }, [enabled, plan, mode, current])
  const columns = both
    ? [
        {
          z: zone,
          title: "Light",
          seed: mode === "light" ? initial : otherSeed,
          plan: mode === "light" ? plan : other,
          rows: mode === "light" ? colors : (otherColors ?? colors),
          alternate: mode === "dark",
        },
        {
          z: zone,
          title: "Dark",
          seed: mode === "dark" ? initial : otherSeed,
          plan: mode === "dark" ? plan : other,
          rows: mode === "dark" ? colors : (otherColors ?? colors),
          alternate: mode === "light",
        },
        ...(pin && pinnedColors
          ? [
              {
                z: zone,
                title: "Pinned · " + pin.mode,
                plan: pin.plan,
                seed: pin.seed,
                rows: pinnedColors,
                alternate: false,
                pinned: true,
              },
            ]
          : []),
      ]
    : visible.map((z) => ({
        z,
        title: surfaces[z],
        seed: initial,
        rows: colors,
        plan,
        alternate: false,
      }))
  const matching = roles.filter(
    (k) =>
      !filters ||
      columns.some((col) => {
        const v = col.rows[col.z][k]
        const query = [labels[k], surfaces[col.z], formatPaintedHex(v), k]
          .join(" ")
          .toLowerCase()
        if (!query.includes(filter.trim().toLowerCase())) return false
        if (view === "Rules") {
          const field = col.z === "page" ? "base" : col.z
          return (
            !!getRule(col.plan, col.z, k) ||
            (k === "surface" &&
              col.plan[field].some((n, idx) => n !== col.seed[field][idx]))
          )
        }
        if (view === "Gamut") return isOutOfSrgbGamut(v)
        if (view === "Contrast") {
          if (
            enabled &&
            generatedAudit &&
            !col.alternate &&
            !("pinned" in col)
          ) {
            return generatedAudit.surfaces[col.z].pairs.some(
              (p) => p.status !== "pass" && (p.fgRole === k || p.bgRole === k)
            )
          }
          return auditSurfaceRow(col.rows[col.z], col.z).pairs.some(
            (p) => p.status !== "pass" && (p.fgRole === k || p.bgRole === k)
          )
        }
        return true
      })
  )
  return (
    <div className="cd-canvas" data-mode={mode}>
      <div className="cd-inner">
        <div className="cd-title">
          <h1>Surfaces</h1>
          <Label htmlFor="cd-original">
            Original{" "}
            <Switch
              size="sm"
              id="cd-original"
              checked={original}
              onCheckedChange={compare}
            />
          </Label>
          <Label htmlFor="cd-hover">
            Hover{" "}
            <Switch
              size="sm"
              id="cd-hover"
              checked={hover}
              onCheckedChange={setHover}
            />
          </Label>
        </div>
        {!enabled && (
          <div className="cd-note">
            <Collapsible>
              <CollapsibleTrigger render={<Button size="sm" variant="ghost" />}>
                Preview only · Review changes <ChevronDown />
              </CollapsibleTrigger>
              <CollapsibleContent>
                <p>
                  Switching to Generated mode recalculates both modes. Status
                  and chart colors stay in place.
                </p>
                {previewChanges.map(([k, v]) => (
                  <p key={k}>
                    {k} · {current[k] || "inherited"} → {v}
                  </p>
                ))}
              </CollapsibleContent>
            </Collapsible>
            <Button size="sm" onClick={enable}>
              Switch to Generated
            </Button>
          </div>
        )}
        <div className="cd-samples">
          {visible.map((z) => {
            const Icon = icons[z]
            return (
              <div
                key={z}
                data-tm-surface={z}
                className="cd-sample"
                style={hover ? simulatedHover(z) : undefined}
              >
                <Button
                  variant="ghost"
                  className="cd-name"
                  aria-label={"Inspect " + surfaces[z] + " surface"}
                  onClick={() => select(z, "surface")}
                >
                  <Icon />
                  <span>
                    {surfaces[z]}
                    <code>L {sample[z].surface[0].toFixed(3)}</code>
                  </span>
                </Button>
                <div className="cd-actions">
                  <Button
                    variant="secondary"
                    onClick={() => select(z, hover ? "hover" : "control")}
                  >
                    Options
                  </Button>
                  <Button
                    onClick={() => select(z, hover ? "actionHover" : "primary")}
                  >
                    Create
                  </Button>
                </div>
              </div>
            )
          })}
        </div>
        <div className="cd-meta">
          <p>
            {original
              ? "The samples show the original palette. The table keeps your edits."
              : !enabled
                ? "Preview only — switch to Generated mode to inspect or override surface tokens."
                : "Select a surface, button or swatch to inspect its token."}
          </p>
          <div className="cd-tools">
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Compare and filter"
              title="Compare and filter"
              aria-expanded={filters}
              onClick={() => {
                setFilters(!filters)
                if (filters) setBoth(false)
                else if (pin) setBoth(true)
              }}
            >
              <SlidersHorizontal />{" "}
              <span className="cd-tool-name">Compare & filter</span>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              aria-expanded={all}
              onClick={() => showAll(!all)}
            >
              {all ? "Show fewer" : "All 7 surfaces"} <ChevronDown />
            </Button>
          </div>
        </div>
        {filters && (
          <div className="cd-row-tools">
            <div>
              <Input
                aria-label="Filter color tokens"
                placeholder="Filter by token or hex…"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              />
              {["Rules", "Contrast", "Gamut"].map((k) => (
                <Toggle
                  key={k}
                  size="sm"
                  pressed={view === k}
                  onPressedChange={(active) => setView(active ? k : "")}
                >
                  {k}
                </Toggle>
              ))}
            </div>
            <div>
              <Toggle size="sm" pressed={both} onPressedChange={setBoth}>
                Light & dark
              </Toggle>
              <Toggle
                size="sm"
                pressed={!!pin}
                onPressedChange={(active) => {
                  setPin(active ? { plan, mode, seed: initial } : null)
                  if (active) setBoth(true)
                }}
              >
                <Pin />
                {pin ? "Unpin" : "Pin current"}
              </Toggle>
              {both && <span>{surfaces[zone]} · select a surface above</span>}
            </div>
          </div>
        )}
        {enabled && directColors.length > 0 && (
          <p className="cd-override">
            The table shows generated colors. Direct overrides take priority in
            the preview and CSS · {directColors.map((k) => "--" + k).join(", ")}
          </p>
        )}
        <Table aria-label="Surface tokens" className="cd-matrix">
          <TableHeader>
            <TableRow>
              <TableHead scope="col">Tokens</TableHead>
              {columns.map((col) => (
                <TableHead scope="col" key={col.title}>
                  {col.title}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {!matching.length && (
              <TableRow>
                <TableCell colSpan={columns.length + 1}>
                  No matching tokens
                </TableCell>
              </TableRow>
            )}
            {matching.map((k) => (
              <TableRow key={k}>
                <TableHead scope="row">{labels[k]}</TableHead>
                {columns.map((col) => {
                  const { z, rows } = col
                  const pinned = "pinned" in col
                  const v = rows[z][k],
                    title = col.title + " · " + labels[k],
                    rule = getRule(col.plan, z, k)
                  return (
                    <TableCell key={col.title}>
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={title}
                        aria-current={
                          enabled &&
                          !pinned &&
                          !col.alternate &&
                          zone === z &&
                          selection.key === k
                            ? true
                            : undefined
                        }
                        title={[
                          title,
                          cssVal(v),
                          rule?.kind,
                          isOutOfSrgbGamut(v) ? "Clipped in sRGB" : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                        aria-disabled={pinned || !enabled || undefined}
                        onClick={() => {
                          if (pinned || !enabled) return
                          if (col.alternate) switchMode()
                          select(z, k)
                        }}
                      >
                        <i style={{ backgroundColor: cssVal(v) }} />
                        <code>{formatPaintedHex(v)}</code>
                        {rule && (
                          <span className="cd-dot" aria-label={rule.kind} />
                        )}
                      </Button>
                    </TableCell>
                  )
                })}
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {enabled && generatedAudit ? (
          <ContrastChecks
            kind="generated"
            variant="stage"
            audit={generatedAudit}
            plan={plan}
            mode={mode}
            edits={edits}
            resolvedTokens={current}
            selectedZone={zone}
            material={material}
            onSelectSurface={onSelectSurface}
            onJumpSurfaceRole={select}
            onApplyPlan={onApplyContrastPlan}
          />
        ) : tokensAudit ? (
          <ContrastChecks
            kind="tokens"
            variant="stage"
            audit={tokensAudit}
            tokens={current}
            mode={mode}
            material={material}
            onJumpToken={onJumpToken}
            onApplyTokenEdits={onApplyTokenEdits}
          />
        ) : null}
      </div>
    </div>
  )
}
