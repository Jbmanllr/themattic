import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react"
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
import {
  cssVal,
  formatPaintedHex,
  getRule,
  hasPlanOverride,
  isColorToken,
  isOutOfSrgbGamut,
  labels,
  matrix,
  previewPlanTokenChanges,
  roles,
  surfaces,
  zones,
  type Mode,
  type Role,
  type Row,
  type Surface,
  type SurfacePlan,
  type Tokens,
} from "@themattic/theme"
import {
  auditContrast,
  type GeneratedContrastAudit,
} from "@themattic/theme/contrast"
import { ContrastChecks } from "./ContrastChecks"
import { useContrastAudit, useSurfaceMatrix } from "./colorWorkbench"
import { useColorWorkspace } from "../shell/ColorWorkspaceProvider"
import {
  shallowEqual,
  useWorkspaceNavigation,
  useWorkspaceSelector,
} from "../shell/workspaceAdapters"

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
const BREAKPOINT_COLORS_SPLIT = 600

type CompareColumn = {
  readonly z: Surface
  readonly title: string
  readonly seed: SurfacePlan
  readonly plan: SurfacePlan
  readonly rows: Record<Surface, Row>
  readonly audit: GeneratedContrastAudit | null
  readonly alternate: boolean
  readonly pinned?: boolean
}

type PinnedSnapshot = {
  readonly plan: SurfacePlan
  readonly mode: Mode
  readonly seed: SurfacePlan
}

function buildCompareColumns({
  both,
  zone,
  mode,
  visible,
  plan,
  initial,
  other,
  otherSeed,
  colors,
  otherColors,
  pinnedColors,
  pin,
  activePlanAudit,
  otherAudit,
  pinnedAudit,
}: {
  readonly both: boolean
  readonly zone: Surface
  readonly mode: Mode
  readonly visible: readonly Surface[]
  readonly plan: SurfacePlan
  readonly initial: SurfacePlan
  readonly other: SurfacePlan
  readonly otherSeed: SurfacePlan
  readonly colors: Record<Surface, Row>
  readonly otherColors: Record<Surface, Row> | null
  readonly pinnedColors: Record<Surface, Row> | null
  readonly pin: PinnedSnapshot | null
  readonly activePlanAudit: GeneratedContrastAudit | null
  readonly otherAudit: GeneratedContrastAudit | null
  readonly pinnedAudit: GeneratedContrastAudit | null
}): CompareColumn[] {
  if (!both) {
    return visible.map((z) => ({
      z,
      title: surfaces[z],
      seed: initial,
      rows: colors,
      plan,
      audit: activePlanAudit,
      alternate: false,
    }))
  }
  return [
    {
      z: zone,
      title: "Light",
      seed: mode === "light" ? initial : otherSeed,
      plan: mode === "light" ? plan : other,
      rows: mode === "light" ? colors : (otherColors ?? colors),
      audit: mode === "light" ? activePlanAudit : otherAudit,
      alternate: mode === "dark",
    },
    {
      z: zone,
      title: "Dark",
      seed: mode === "dark" ? initial : otherSeed,
      plan: mode === "dark" ? plan : other,
      rows: mode === "dark" ? colors : (otherColors ?? colors),
      audit: mode === "dark" ? activePlanAudit : otherAudit,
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
            audit: pinnedAudit,
            alternate: false,
            pinned: true,
          },
        ]
      : []),
  ]
}

function simulatedHover(zone: Surface, resolvedTokens: Tokens): CSSProperties {
  const prefix = "--tm-zone-" + zone + "-"
  const hoverBorder = resolvedTokens["tm-button-secondary-hover-border"]
  return {
    "--tm-button-secondary-fill":
      "var(--tm-button-secondary-hover,var(--tm-action-secondary-hover,var(" +
      prefix +
      "hover)))",
    ...(hoverBorder && hoverBorder !== "initial"
      ? { "--tm-button-secondary-border": hoverBorder }
      : {}),
    "--tm-button-primary":
      "var(--tm-button-primary-hover,var(--tm-action-primary-hover,var(" +
      prefix +
      "action-hover)))",
  } as CSSProperties
}

export function ColorDemo() {
  const navigation = useWorkspaceNavigation()
  const { selection, pendingJump } = useWorkspaceSelector(
    navigation,
    (s) => ({
      selection: s.selection,
      pendingJump:
        s.pendingJump?.kind === "surface-role" ? s.pendingJump : null,
    }),
    shallowEqual
  )
  const {
    mode,
    otherMode,
    colorMode,
    plans,
    seeds,
    resolvedTokens,
    modeEdits,
    contrastTarget,
    compareOriginal,
    setCompareOriginal,
    setColorMode,
    toggleMode,
  } = useColorWorkspace()

  const plan = plans[mode]
  const initial = seeds[mode]
  const other = plans[otherMode]
  const otherSeed = seeds[otherMode]
  const isGenerated = colorMode === "generated"

  const surfaceCardRefs = useRef(new Map<Surface, HTMLDivElement>())
  const lastScrolledJumpIdRef = useRef<number | null>(null)
  const scrollRafRef = useRef(0)

  useEffect(() => {
    if (
      pendingJump?.kind !== "surface-role" ||
      lastScrolledJumpIdRef.current === pendingJump.id
    ) {
      return
    }
    lastScrolledJumpIdRef.current = pendingJump.id
    if (window.innerWidth > BREAKPOINT_COLORS_SPLIT) return
    const targetZone = pendingJump.zone
    surfaceCardRefs.current.get(targetZone)?.scrollIntoView({ block: "center" })
    cancelAnimationFrame(scrollRafRef.current)
    scrollRafRef.current = requestAnimationFrame(() => {
      scrollRafRef.current = 0
      surfaceCardRefs.current
        .get(targetZone)
        ?.scrollIntoView({ block: "center" })
    })
  }, [pendingJump])

  useEffect(() => () => cancelAnimationFrame(scrollRafRef.current), [])

  function inspectColor(z: Surface, key: Role) {
    if (!isGenerated) {
      navigation.selectColor(z, key)
      return
    }
    navigation.revealSurfaceRole(z, key)
  }

  const [hover, setHover] = useState(false)
  const [all, showAll] = useState(false)
  const [filters, setFilters] = useState(false)
  const [filter, setFilter] = useState("")
  const [view, setView] = useState("")
  const [both, setBoth] = useState(false)
  const [pin, setPin] = useState<PinnedSnapshot | null>(null)

  const { zone } = selection
  const visible = all
    ? zones
    : primaryZones.includes(zone)
      ? primaryZones
      : [...primaryZones, zone]

  const colors = useSurfaceMatrix(plan, mode)
  const sample = useMemo(
    () => (compareOriginal ? matrix(initial, mode) : colors),
    [compareOriginal, initial, mode, colors]
  )
  const otherColors = useMemo(
    () => (both ? matrix(other, otherMode) : null),
    [both, other, otherMode]
  )
  const pinnedColors = useMemo(
    () => (both && pin ? matrix(pin.plan, pin.mode) : null),
    [both, pin]
  )
  const previewChanges = useMemo(
    () =>
      isGenerated ? [] : previewPlanTokenChanges(plan, mode, resolvedTokens),
    [isGenerated, plan, mode, resolvedTokens]
  )
  const directColors = useMemo(
    () => Object.keys(modeEdits).filter(isColorToken),
    [modeEdits]
  )

  const activeAudit = useContrastAudit(contrastTarget)
  const contrastFilterActive = filters && view === "Contrast"

  // Memoize once per column when filtering by Contrast: active Generated mode reuses
  // the single-run cached audit; Tokens preview, alternate mode, and pinned columns
  // each evaluate auditContrast at most once per (plan, mode) change.
  const activePlanAudit = useMemo<GeneratedContrastAudit | null>(() => {
    if (!contrastFilterActive) return null
    if (activeAudit.colorMode === "generated") return activeAudit
    return auditContrast({ colorMode: "generated", plan, mode })
  }, [contrastFilterActive, activeAudit, plan, mode])

  const otherAudit = useMemo<GeneratedContrastAudit | null>(() => {
    if (!contrastFilterActive || !both) return null
    return auditContrast({
      colorMode: "generated",
      plan: other,
      mode: otherMode,
    })
  }, [contrastFilterActive, both, other, otherMode])

  const pinnedAudit = useMemo<GeneratedContrastAudit | null>(() => {
    if (!contrastFilterActive || !both || !pin) return null
    return auditContrast({
      colorMode: "generated",
      plan: pin.plan,
      mode: pin.mode,
    })
  }, [contrastFilterActive, both, pin])

  const columns = buildCompareColumns({
    both,
    zone,
    mode,
    visible,
    plan,
    initial,
    other,
    otherSeed,
    colors,
    otherColors,
    pinnedColors,
    pin,
    activePlanAudit,
    otherAudit,
    pinnedAudit,
  })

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
          return hasPlanOverride(col.plan, col.seed, col.z, k)
        }
        if (view === "Gamut") return isOutOfSrgbGamut(v)
        if (view === "Contrast") {
          return (
            col.audit?.surfaces[col.z].pairs.some(
              (p) => p.status !== "pass" && (p.fgRole === k || p.bgRole === k)
            ) ?? false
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
              checked={compareOriginal}
              onCheckedChange={setCompareOriginal}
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
        {!isGenerated && (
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
                {previewChanges.map(({ key, before, after }) => (
                  <p key={key}>
                    {key} · {before || "inherited"} → {after}
                  </p>
                ))}
              </CollapsibleContent>
            </Collapsible>
            <Button size="sm" onClick={() => setColorMode("generated")}>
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
                ref={(el) => {
                  if (el) surfaceCardRefs.current.set(z, el)
                  else surfaceCardRefs.current.delete(z)
                }}
                data-tm-surface={z}
                className="cd-sample"
                style={hover ? simulatedHover(z, resolvedTokens) : undefined}
              >
                <Button
                  variant="ghost"
                  className="cd-name"
                  aria-label={"Inspect " + surfaces[z] + " surface"}
                  onClick={() => inspectColor(z, "surface")}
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
                    onClick={() => inspectColor(z, hover ? "hover" : "control")}
                  >
                    Options
                  </Button>
                  <Button
                    onClick={() =>
                      inspectColor(z, hover ? "actionHover" : "primary")
                    }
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
            {compareOriginal
              ? "The samples show the original palette. The table keeps your edits."
              : !isGenerated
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
        {isGenerated && directColors.length > 0 && (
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
                  const pinned = Boolean(col.pinned)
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
                          isGenerated &&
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
                        aria-disabled={pinned || !isGenerated || undefined}
                        onClick={() => {
                          if (pinned || !isGenerated) return
                          if (col.alternate) toggleMode()
                          inspectColor(z, k)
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
        <ContrastChecks variant="stage" />
      </div>
    </div>
  )
}
