import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { paintTargetByKey } from "../paintResolve"
import { Picker, choices } from "../Picker"
import { Percent, Spacing, type Links } from "../Sizing"
import { Segments } from "../StudioControls"
import { loadAllDisplayFonts } from "../themeFonts"

const ColorPanel = lazy(() =>
  import("../ColorPanel").then((m) => ({ default: m.ColorPanel }))
)
const MaterialPaint = lazy(() =>
  import("../MaterialPaint").then((m) => ({ default: m.MaterialPaint }))
)
const ShadowEditor = lazy(() =>
  import("../ShadowEditor").then((m) => ({ default: m.ShadowEditor }))
)
import {
  bars,
  dots,
  gradientBars,
  type GeneratedContrastAudit,
  type PaintTarget,
  type Plan,
  type Role,
  type Surface,
  type Tokens,
  type TokensContrastAudit,
} from "@themattic/theme"
import { ContrastChecks } from "../ContrastChecks"
import {
  ChoiceField,
  SharedGlassControls,
  StudioSection,
  StudioSubsection,
  TokenField,
} from "./StudioField"
import { paintSummary, shadowSummary } from "./summary"
import type { FoundationSection, InspectorHelpers } from "./types"

const sharedShadowKeys = ["tm-surface-shadow", "tm-control-shadow"] as const
const sharedPaintKeys = [
  "tm-material-image",
  "tm-canvas-image",
  "tm-surface-image",
  "tm-page-image",
  "tm-chart-image",
] as const
const sharedPaintLabels: Record<string, string> = {
  "tm-surface-image": "Shared panels",
}

type ColorTokenSpec = {
  label: string
  token: string
  fallback?: (actual: Tokens) => string
}

const chartDotKeys = [
  "chart-1",
  "chart-2",
  "chart-3",
  "chart-4",
  "chart-5",
] as const

const tokenGroups: readonly {
  title: string
  defaultOpen?: boolean
  showChartDots?: boolean
  items: readonly ColorTokenSpec[]
}[] = [
  {
    title: "Base",
    defaultOpen: true,
    items: [
      { label: "Background", token: "background" },
      { label: "Foreground", token: "foreground" },
      { label: "Card", token: "card" },
      { label: "Card foreground", token: "card-foreground" },
      { label: "Popover", token: "popover" },
      { label: "Popover foreground", token: "popover-foreground" },
    ],
  },
  {
    title: "Brand & States",
    items: [
      { label: "Primary", token: "primary" },
      { label: "Primary foreground", token: "primary-foreground" },
      { label: "Secondary", token: "secondary" },
      { label: "Secondary foreground", token: "secondary-foreground" },
      { label: "Muted", token: "muted" },
      { label: "Muted foreground", token: "muted-foreground" },
      { label: "Accent", token: "accent" },
      { label: "Accent foreground", token: "accent-foreground" },
      { label: "Destructive", token: "destructive" },
      { label: "Destructive foreground", token: "destructive-foreground" },
    ],
  },
  {
    title: "Borders & Inputs",
    items: [
      { label: "Border", token: "border" },
      { label: "Input", token: "input" },
      { label: "Ring", token: "ring" },
    ],
  },
  {
    title: "Charts",
    showChartDots: true,
    items: [
      { label: "Chart 1", token: "chart-1" },
      { label: "Chart 2", token: "chart-2" },
      { label: "Chart 3", token: "chart-3" },
      { label: "Chart 4", token: "chart-4" },
      { label: "Chart 5", token: "chart-5" },
    ],
  },
  {
    title: "Sidebar",
    items: [
      { label: "Sidebar", token: "sidebar" },
      { label: "Sidebar foreground", token: "sidebar-foreground" },
      { label: "Sidebar primary", token: "sidebar-primary" },
      {
        label: "Sidebar primary foreground",
        token: "sidebar-primary-foreground",
      },
      { label: "Sidebar accent", token: "sidebar-accent" },
      {
        label: "Sidebar accent foreground",
        token: "sidebar-accent-foreground",
      },
      { label: "Sidebar border", token: "sidebar-border" },
      { label: "Sidebar ring", token: "sidebar-ring" },
    ],
  },
  {
    title: "Hover overrides",
    items: [
      {
        label: "Action primary hover",
        token: "tm-action-primary-hover",
        fallback: (a) => a["tm-zone-page-action-hover"] || a.primary || "",
      },
      {
        label: "Button primary hover",
        token: "tm-button-primary-hover",
        fallback: (a) =>
          a["tm-action-primary-hover"] ||
          a["tm-zone-page-action-hover"] ||
          a.primary ||
          "",
      },
      {
        label: "Action secondary hover",
        token: "tm-action-secondary-hover",
        fallback: (a) => a["tm-zone-page-hover"] || a.secondary || "",
      },
      {
        label: "Button secondary hover",
        token: "tm-button-secondary-hover",
        fallback: (a) =>
          a["tm-action-secondary-hover"] ||
          a["tm-zone-page-hover"] ||
          a.secondary ||
          "",
      },
      {
        label: "Action neutral hover",
        token: "tm-action-neutral-hover",
        fallback: (a) => a["tm-zone-page-hover"] || a.muted || "",
      },
      {
        label: "Outline hover",
        token: "tm-button-outline-hover",
        fallback: (a) =>
          a["tm-action-neutral-hover"] ||
          a["tm-zone-page-hover"] ||
          a.muted ||
          "",
      },
      {
        label: "Ghost hover",
        token: "tm-button-ghost-hover",
        fallback: (a) =>
          a["tm-action-neutral-hover"] ||
          a["tm-zone-page-hover"] ||
          a.muted ||
          "",
      },
      {
        label: "Action destructive hover",
        token: "tm-action-destructive-hover",
        fallback: (a) => a.destructive || "",
      },
      {
        label: "Button destructive hover",
        token: "tm-button-destructive-hover",
        fallback: (a) =>
          a["tm-action-destructive-hover"] || a.destructive || "",
      },
    ],
  },
]

const tokenGroupByKey = new Map<string, string>(
  tokenGroups.flatMap((group) =>
    group.items.map((item) => [item.token, group.title] as const)
  )
)

function groupForToken(token: string): string {
  return tokenGroupByKey.get(token) ?? "Brand & States"
}

const chartsAndStatusTokens: readonly ColorTokenSpec[] = [
  { label: "Chart 1", token: "chart-1" },
  { label: "Chart 2", token: "chart-2" },
  { label: "Chart 3", token: "chart-3" },
  { label: "Chart 4", token: "chart-4" },
  { label: "Chart 5", token: "chart-5" },
  { label: "Destructive", token: "destructive" },
  { label: "Destructive foreground", token: "destructive-foreground" },
  { label: "Muted", token: "muted" },
]

const directOverrideTokens: readonly ColorTokenSpec[] = [
  { label: "Primary", token: "primary" },
  { label: "Primary foreground", token: "primary-foreground" },
  {
    label: "Action primary hover",
    token: "tm-action-primary-hover",
    fallback: (a) => a["tm-zone-page-action-hover"] || a.primary || "",
  },
  {
    label: "Button primary hover",
    token: "tm-button-primary-hover",
    fallback: (a) =>
      a["tm-action-primary-hover"] ||
      a["tm-zone-page-action-hover"] ||
      a.primary ||
      "",
  },
  {
    label: "Action neutral hover",
    token: "tm-action-neutral-hover",
    fallback: (a) => a["tm-zone-page-hover"] || a.muted || "",
  },
  { label: "Secondary", token: "secondary" },
  {
    label: "Action secondary hover",
    token: "tm-action-secondary-hover",
    fallback: (a) => a["tm-zone-page-hover"] || a.secondary || "",
  },
  { label: "Accent", token: "accent" },
  { label: "Background", token: "background" },
  { label: "Foreground", token: "foreground" },
]

const defaultSerifStack =
  'ui-serif, Georgia, Cambria, "Times New Roman", Times, serif'
const defaultMonoStack =
  'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace'

function ChartDots({ actual }: { actual: Tokens }) {
  return (
    <span className="chart-dots" aria-hidden="true">
      {chartDotKeys.map((key) => (
        <i key={key} style={{ background: actual[key] || "transparent" }} />
      ))}
    </span>
  )
}

function fontChoices(stacks: string[]) {
  const seen = new Set<string>()
  return stacks.flatMap((value) => {
    if (!value) return []
    const label =
      value === "var(--font-sans)"
        ? "Font sans"
        : value === "var(--font-serif)"
          ? "Font serif"
          : value === "var(--font-mono)"
            ? "Font mono"
            : value.split(",")[0].trim().replaceAll(/['"]/g, "")
    if (seen.has(label)) return []
    seen.add(label)
    return [{ value, label }]
  })
}

function showControls(el: HTMLDivElement | null) {
  el?.scrollIntoView({ block: "start" })
}

export function FoundationsTab({
  helpers,
  section,
  setSection,
  themeName,
  palette,
  paletteNames,
  onPaletteChange,
  enabled,
  hasMaterial,
  tokensAudit,
  generatedAudit,
  onApplyContrastTokens,
  onApplyContrastPlan,
  onJumpSurfaceRole,
  pendingTokenJump,
  onTokenJumpHandled,
  plan,
  initialPlan,
  otherPlan,
  onColorChange,
  onUpdateOther,
  onToggleContextual,
  selection,
  onSelectColor,
  page,
  onCompareSurfaces,
  surfaceOverridesOpen,
  onSurfaceOverridesOpenChange,
  links,
  onLinkChange,
  typefaces,
  autoScrollMaterials,
}: {
  helpers: InspectorHelpers
  section: FoundationSection | ""
  setSection: (next: FoundationSection | "") => void
  themeName: string
  palette: string
  paletteNames: string[]
  onPaletteChange: (next: string) => void
  enabled: boolean
  hasMaterial: boolean
  tokensAudit: TokensContrastAudit | null
  generatedAudit: GeneratedContrastAudit | null
  onApplyContrastTokens: (edits: Tokens, summary: string) => void
  onApplyContrastPlan: (
    plan: Plan,
    focusRole: Role | undefined,
    summary: string
  ) => void
  onJumpSurfaceRole: (zone: Surface, role: Role) => void
  pendingTokenJump: { token: string; tick: number } | null
  onTokenJumpHandled: () => void
  plan: Plan
  initialPlan: Plan
  otherPlan: Plan
  onColorChange: (plan: Plan) => void
  onUpdateOther: (plan: Plan) => void
  onToggleContextual: (enabled: boolean) => void
  selection: { zone: Surface; key: Role }
  onSelectColor: (zone: Surface, key: Role) => void
  page: string
  onCompareSurfaces: () => void
  surfaceOverridesOpen: boolean
  onSurfaceOverridesOpenChange: (open: boolean) => void
  links: Links
  onLinkChange: (group: "spacing" | "padding" | "gap", value: boolean) => void
  typefaces: string[]
  autoScrollMaterials: boolean
}) {
  const { actual, base, edits, mode, pixels, edit, write, reset, indicate } =
    helpers
  const [sharedPaint, setSharedPaint] = useState<PaintTarget>(
    () =>
      paintTargetByKey.get("tm-surface-image") ??
      paintTargetByKey.get("tm-material-image")!
  )
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    Base: true,
  })

  const jumpRafRef = useRef<{ outer: number; inner: number }>({
    outer: 0,
    inner: 0,
  })

  const cancelPendingJump = useCallback(() => {
    cancelAnimationFrame(jumpRafRef.current.outer)
    cancelAnimationFrame(jumpRafRef.current.inner)
    jumpRafRef.current = { outer: 0, inner: 0 }
  }, [])

  const scheduleTokenJump = useCallback(
    (token: string, onDone?: () => void) => {
      const group = groupForToken(token)
      cancelPendingJump()
      jumpRafRef.current.outer = requestAnimationFrame(() => {
        jumpRafRef.current.outer = 0
        setOpenGroups((prev) =>
          prev[group] ? prev : { ...prev, [group]: true }
        )
        jumpRafRef.current.inner = requestAnimationFrame(() => {
          jumpRafRef.current.inner = 0
          const input = document.getElementById(token)
          if (input instanceof HTMLElement) {
            input.scrollIntoView({ block: "center" })
            input.focus()
          }
          onDone?.()
        })
      })
    },
    [cancelPendingJump]
  )

  const jumpToToken = useCallback(
    (token: string) => {
      scheduleTokenJump(token)
    },
    [scheduleTokenJump]
  )

  useEffect(() => {
    if (!pendingTokenJump) return
    scheduleTokenJump(pendingTokenJump.token, onTokenJumpHandled)
    return cancelPendingJump
  }, [
    pendingTokenJump,
    onTokenJumpHandled,
    scheduleTokenJump,
    cancelPendingJump,
  ])

  useEffect(() => cancelPendingJump, [cancelPendingJump])

  useEffect(() => {
    if (section === "typography") void loadAllDisplayFonts()
  }, [section])

  const sizing = useMemo(
    () => ({ tokens: actual, pixels, reset, write }),
    [actual, pixels, reset, write]
  )

  const contrastFailedCount = enabled
    ? (generatedAudit?.totalFailed ?? 0)
    : (tokensAudit?.failed ?? 0)

  const directOverrideCount = useMemo(
    () =>
      directOverrideTokens.filter((item) =>
        Object.hasOwn(edits[mode], item.token)
      ).length,
    [edits, mode]
  )

  const chartsAndStatusCount = useMemo(
    () =>
      chartsAndStatusTokens.filter((item) =>
        Object.hasOwn(edits[mode], item.token)
      ).length,
    [edits, mode]
  )

  const bodyFonts = useMemo(
    () =>
      fontChoices([
        actual["font-sans"] || "system-ui",
        ...typefaces,
        '"Inter Variable", sans-serif',
        '"Geist Variable", sans-serif',
        '"Source Serif 4 Variable", serif',
        '"JetBrains Mono Variable", monospace',
        "system-ui",
      ]),
    [actual, typefaces]
  )

  const serifFonts = useMemo(
    () =>
      fontChoices([
        actual["font-serif"] || defaultSerifStack,
        '"Source Serif 4 Variable", serif',
        '"Newsreader Variable", Georgia, serif',
        defaultSerifStack,
        "Georgia, serif",
        ...typefaces,
      ]),
    [actual, typefaces]
  )

  const monoFonts = useMemo(
    () =>
      fontChoices([
        actual["font-mono"] || defaultMonoStack,
        '"JetBrains Mono Variable", monospace',
        '"IBM Plex Mono", monospace',
        defaultMonoStack,
        ...typefaces,
      ]),
    [actual, typefaces]
  )

  const headingFonts = useMemo(
    () =>
      fontChoices([
        actual["tm-heading-font"] || "var(--font-sans)",
        "var(--font-sans)",
        "var(--font-serif)",
        "var(--font-mono)",
        ...typefaces,
      ]),
    [actual, typefaces]
  )

  const elevationSummary = useMemo(() => {
    const sh = shadowSummary(actual, sharedShadowKeys)
    const pt = paintSummary(actual, sharedPaintKeys, [
      "tm-surface-",
      "tm-control-",
    ])
    if (pt.active) return pt
    return sh
  }, [actual])

  const paletteItems = useMemo(
    () => [{ value: "", label: "From theme" }, ...choices(paletteNames)],
    [paletteNames]
  )

  const presetPaint =
    (mode === "dark" ? base.dark[sharedPaint.key] : undefined) ??
    base.light[sharedPaint.key]

  return (
    <div className="inspector-sections">
      <StudioSection
        title="Colors"
        open={section === "colors"}
        onOpenChange={(next) => setSection(next ? "colors" : "")}
        badge={
          section !== "colors" && contrastFailedCount > 0
            ? `${contrastFailedCount} contrast`
            : undefined
        }
        badgeTone={contrastFailedCount > 0 ? "danger" : undefined}
        active={Boolean(palette || enabled)}
      >
        <div className="line">
          <Label htmlFor="palette-choice">Palette</Label>
          <Picker
            id="palette-choice"
            label="Palette"
            value={palette}
            items={paletteItems}
            onChange={onPaletteChange}
          />
        </div>
        <div className="color-mode-switch">
          <Segments
            label="Color system"
            items={["Tokens", "Generated"]}
            value={enabled ? "Generated" : "Tokens"}
            onChange={(next) => onToggleContextual(next === "Generated")}
          />
          <small className="hint">
            {enabled
              ? "Derive 7 surfaces from Base, Accent & Contrast"
              : "Direct 32-token shadcn palette"}
          </small>
        </div>
        {enabled && generatedAudit ? (
          <>
            <Suspense
              fallback={<small className="hint">Loading color controls…</small>}
            >
              <ColorPanel
                edits={edits[mode]}
                resolvedTokens={actual}
                generatedAudit={generatedAudit}
                material={hasMaterial}
                plan={plan}
                other={otherPlan}
                updateOther={onUpdateOther}
                initial={initialPlan}
                mode={mode}
                selection={selection}
                select={onSelectColor}
                onJumpSurfaceRole={onJumpSurfaceRole}
                onChange={onColorChange}
                onApplyContrastPlan={onApplyContrastPlan}
                page={page}
                onCompareSurfaces={onCompareSurfaces}
                surfaceOverridesOpen={surfaceOverridesOpen}
                onSurfaceOverridesOpenChange={onSurfaceOverridesOpenChange}
              />
            </Suspense>
            <StudioSubsection
              title="Charts & Status"
              count={chartsAndStatusCount}
              trailing={<ChartDots actual={actual} />}
            >
              {chartsAndStatusTokens.map((item) => (
                <TokenField
                  key={item.token}
                  helpers={helpers}
                  label={item.label}
                  token={item.token}
                  fallback={item.fallback?.(actual)}
                  kind="color"
                />
              ))}
            </StudioSubsection>
            <StudioSubsection
              title="Advanced · Direct overrides"
              count={directOverrideCount}
            >
              <p>
                Direct overrides in {mode} mode take priority over generated
                colors. Reset a value to restore its link.
              </p>
              {directOverrideTokens.map((item) => (
                <TokenField
                  key={item.token}
                  helpers={helpers}
                  label={item.label}
                  token={item.token}
                  fallback={item.fallback?.(actual)}
                  kind="color"
                />
              ))}
            </StudioSubsection>
          </>
        ) : (
          <>
            {tokensAudit && (
              <ContrastChecks
                kind="tokens"
                audit={tokensAudit}
                tokens={actual}
                mode={mode}
                material={hasMaterial}
                onJumpToken={jumpToToken}
                onApplyTokenEdits={onApplyContrastTokens}
              />
            )}
            {tokenGroups.map((group) => {
              const groupCount = group.items.filter((item) =>
                Object.hasOwn(edits[mode], item.token)
              ).length
              return (
                <StudioSubsection
                  key={group.title}
                  title={group.title}
                  open={Boolean(openGroups[group.title])}
                  onOpenChange={(next) =>
                    setOpenGroups((prev) => ({ ...prev, [group.title]: next }))
                  }
                  count={groupCount}
                  trailing={
                    group.showChartDots ? <ChartDots actual={actual} /> : null
                  }
                >
                  {group.items.map((item) => (
                    <TokenField
                      key={item.token}
                      helpers={helpers}
                      label={item.label}
                      token={item.token}
                      fallback={item.fallback?.(actual)}
                      kind="color"
                    />
                  ))}
                </StudioSubsection>
              )
            })}
            {page !== "Colors" && (
              <Button size="sm" variant="outline" onClick={onCompareSurfaces}>
                Compare surfaces
              </Button>
            )}
          </>
        )}
      </StudioSection>

      <StudioSection
        title="Scale & Radius"
        open={section === "scale"}
        onOpenChange={(next) => setSection(next ? "scale" : "")}
        badge={actual["tm-scale"] ?? "100%"}
        active={Boolean(actual["tm-scale"] && actual["tm-scale"] !== "100%")}
      >
        <Percent {...sizing} />
        <Spacing
          key={themeName}
          {...sizing}
          links={links}
          link={onLinkChange}
        />
        <TokenField
          helpers={helpers}
          label="Radius"
          token="radius"
          fallback="0.625rem"
          kind="length"
          limit={32}
        />
        <small className="hint">
          Radius links preset corners to the scale. Component edits take
          priority. Reset restores preset shapes.
        </small>

        <div className="studio-subgroup">
          <div className="subgroup-head">
            <b>Shared controls</b>
            <small className="hint">
              Buttons, Inputs, and Selects inherit height, radius, and padding
              from these defaults unless overridden.
            </small>
          </div>
          <div
            onFocusCapture={() => indicate("tm-control-scale")}
            onPointerDownCapture={() => indicate("tm-control-scale")}
          >
            <Percent control {...sizing} />
          </div>
          <TokenField
            helpers={helpers}
            label="Base height"
            token="tm-control-height"
            fallback={
              actual["tm-control-base-height"] ??
              "var(--tm-control-base-height)"
            }
            kind="length"
            limit={64}
          />
          <TokenField
            helpers={helpers}
            label="Base radius"
            token="tm-control-radius"
            fallback="var(--radius)"
            kind="length"
            limit={32}
          />
          <TokenField
            helpers={helpers}
            label="Action padding"
            token="tm-action-padding"
            fallback="calc(var(--tm-padding-x, var(--tm-spacing-x, var(--spacing))) * 2.5)"
            kind="length"
            limit={40}
          />
          <TokenField
            helpers={helpers}
            label="Field padding"
            token="tm-field-padding"
            fallback="calc(var(--tm-padding-x, var(--tm-spacing-x, var(--spacing))) * 2.5)"
            kind="length"
            limit={40}
          />
        </div>
      </StudioSection>

      <StudioSection
        title="Typography"
        open={section === "typography"}
        onOpenChange={(next) => setSection(next ? "typography" : "")}
      >
        <div className="line font">
          <Label htmlFor="font-choice">Font sans</Label>
          {reset("font-sans")}
          <Picker
            id="font-choice"
            label="Font sans"
            value={actual["font-sans"] || "system-ui"}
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
            value={actual["font-serif"] || defaultSerifStack}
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
            value={actual["font-mono"] || defaultMonoStack}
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

      <StudioSection
        title="Materials & Elevation"
        open={section === "materials"}
        onOpenChange={(next) => setSection(next ? "materials" : "")}
        badge={elevationSummary.label}
        active={elevationSummary.active}
        optional
        contentRef={autoScrollMaterials ? showControls : undefined}
      >
        <div className="studio-subgroup studio-subgroup-first">
          <b className="subgroup-title">Shared shadows</b>
          {section === "materials" && (
            <Suspense
              fallback={<small className="hint">Loading shadow editor…</small>}
            >
              <ShadowEditor
                key={themeName + "-shared-shadows"}
                tokens={actual}
                base={base}
                mode={mode}
                edit={edit}
                reset={reset}
                allowedTargets={sharedShadowKeys}
              />
            </Suspense>
          )}
        </div>

        <div className="studio-subgroup">
          <b className="subgroup-title">Shared surfaces &amp; patterns</b>
          <ChoiceField
            helpers={helpers}
            label="Page texture"
            token="tm-page-image"
            options={{ Off: "none", Dots: dots }}
          />
          {actual["tm-page-image"] && actual["tm-page-image"] !== "none" && (
            <TokenField
              helpers={helpers}
              label="Texture repeat"
              token="tm-page-period"
              fallback="auto"
              kind="length"
              limit={64}
            />
          )}
          <ChoiceField
            helpers={helpers}
            label="Chart bars"
            token="tm-chart-image"
            options={{
              Solid: "none",
              Segments: bars,
              Gradient: gradientBars,
            }}
            fallback="none"
          />
          <small className="hint">
            Styles the Overview activity bars. Chart series colors live in
            Colors.
          </small>
          {section === "materials" && (
            <Suspense
              fallback={<small className="hint">Loading paint editor…</small>}
            >
              <MaterialPaint
                key={themeName + mode + "-shared-paint"}
                target={sharedPaint}
                choose={setSharedPaint}
                mode={mode}
                write={write}
                tokens={actual}
                preset={presetPaint}
                edit={edit}
                reset={reset(sharedPaint.key)}
                allowedTargets={sharedPaintKeys}
                labelOverrides={sharedPaintLabels}
              />
            </Suspense>
          )}
        </div>

        <div className="studio-subgroup">
          <b className="subgroup-title">Shared glass</b>
          <SharedGlassControls helpers={helpers} part="surface" />
          <SharedGlassControls helpers={helpers} part="control" />
          <small className="hint">
            Lower tint opacity below 100% to reveal frosted backdrops.
            Per-component overrides live in the Components tab.
          </small>
        </div>
      </StudioSection>

      <StudioSection
        title="Focus"
        open={section === "focus"}
        onOpenChange={(next) => setSection(next ? "focus" : "")}
      >
        <TokenField helpers={helpers} label="Ring" token="ring" kind="color" />
        <TokenField
          helpers={helpers}
          label="Focus width"
          token="tm-focus-width"
          fallback="3px"
          kind="length"
          limit={8}
        />
        <TokenField
          helpers={helpers}
          label="Focus opacity"
          token="tm-focus-opacity"
          fallback="50%"
          kind="length"
          limit={100}
        />
        <p>Press Tab in the preview to inspect keyboard focus.</p>
      </StudioSection>
    </div>
  )
}
