import { Suspense, useEffect, useMemo, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { activeEditedKeys, type Tokens } from "@themattic/theme"
import { useContrastAudit } from "../workbench/colorWorkbench"
import { ContrastChecks } from "../workbench/ContrastChecks"
import { Picker, choices } from "@/components/Picker"
import { createRetryableLazy, LazyErrorBoundary } from "../lib/lazy"
import { LazyChunkFallback } from "../shell/LazyChunkFallback"
import { Segments } from "../shell/Segments"
import { useColorWorkspace } from "../shell/ColorWorkspaceProvider"
import {
  shallowEqual,
  useWorkspaceNavigation,
  useWorkspaceSelector,
} from "../shell/workspaceAdapters"
import {
  CHART_DOT_KEYS,
  chartsAndStatusTokens,
  directOverrideTokens,
  groupForToken,
  tokenGroups,
} from "./foundationTokens"
import { StudioSection, StudioSubsection, TokenField } from "./StudioField"
import type { InspectorHelpers } from "./types"

const colorPanelLazy = createRetryableLazy(() =>
  import("./ColorPanel").then((m) => ({ default: m.ColorPanel }))
)
const ColorPanel = colorPanelLazy.Component

function ChartDots({ actual }: { actual: Tokens }) {
  return (
    <span className="chart-dots" aria-hidden="true">
      {CHART_DOT_KEYS.map((key) => (
        <i key={key} style={{ background: actual[key] || "transparent" }} />
      ))}
    </span>
  )
}

export function ColorsSection({
  helpers,
  open,
  onOpenChange,
}: {
  helpers: InspectorHelpers
  open: boolean
  onOpenChange: (next: boolean) => void
}) {
  const { actual, source, edits, mode } = helpers
  const navigation = useWorkspaceNavigation()
  const { isColorsPage, pendingTokenJumpRaw } = useWorkspaceSelector(
    navigation,
    (s) => ({
      isColorsPage: s.page === "Colors",
      pendingTokenJumpRaw:
        s.foundationSection === "colors" && s.pendingJump?.kind === "token"
          ? s.pendingJump
          : null,
    }),
    shallowEqual
  )
  const {
    palette,
    paletteNames,
    setPalette,
    colorMode,
    setColorMode,
    contrastTarget,
  } = useColorWorkspace()
  const isGenerated = colorMode === "generated"
  const contrastAudit = useContrastAudit(contrastTarget)

  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    Base: true,
  })
  const colorsSectionRef = useRef<HTMLDivElement>(null)

  const pendingTokenJump = !isGenerated ? pendingTokenJumpRaw : null
  const pendingJumpGroup = pendingTokenJump
    ? groupForToken(pendingTokenJump.token)
    : null

  let currentOpenGroups = openGroups
  if (pendingJumpGroup && !openGroups[pendingJumpGroup]) {
    currentOpenGroups = { ...openGroups, [pendingJumpGroup]: true }
    setOpenGroups(currentOpenGroups)
  }

  useEffect(() => {
    if (!pendingTokenJump) return
    const targetGroup = groupForToken(pendingTokenJump.token)
    if (!currentOpenGroups[targetGroup]) return
    const container = colorsSectionRef.current
    if (!container) return
    const input = container.querySelector<HTMLElement>(
      `[id="${CSS.escape(pendingTokenJump.token)}"]`
    )
    if (!input) return
    input.scrollIntoView({ block: "center" })
    input.focus()
    navigation.completePendingJump(pendingTokenJump.id)
  }, [pendingTokenJump, currentOpenGroups, navigation])

  const contrastFailedCount =
    contrastAudit.colorMode === "generated"
      ? contrastAudit.totalFailed
      : contrastAudit.failed

  const editedKeys = useMemo(
    () => activeEditedKeys(edits, mode, source.dark),
    [edits, mode, source.dark]
  )

  const directOverrideCount = useMemo(
    () =>
      directOverrideTokens.filter((item) => editedKeys.has(item.token)).length,
    [editedKeys]
  )

  const chartsAndStatusCount = useMemo(
    () =>
      chartsAndStatusTokens.filter((item) => editedKeys.has(item.token)).length,
    [editedKeys]
  )

  const paletteItems = useMemo(
    () => [{ value: "", label: "From theme" }, ...choices([...paletteNames])],
    [paletteNames]
  )

  return (
    <StudioSection
      title="Colors"
      open={open}
      onOpenChange={onOpenChange}
      badge={
        !open && contrastFailedCount > 0
          ? `${contrastFailedCount} contrast`
          : undefined
      }
      badgeTone={contrastFailedCount > 0 ? "danger" : undefined}
      active={Boolean(palette || isGenerated)}
      contentRef={colorsSectionRef}
    >
      <div className="line">
        <Label htmlFor="palette-choice">Palette</Label>
        <Picker
          id="palette-choice"
          label="Palette"
          value={palette}
          items={paletteItems}
          onChange={setPalette}
        />
      </div>
      <div className="color-mode-switch">
        <Segments
          label="Color system"
          items={["Tokens", "Generated"] as const}
          value={isGenerated ? "Generated" : "Tokens"}
          onChange={(next) =>
            setColorMode(next === "Generated" ? "generated" : "tokens")
          }
        />
        <small className="hint">
          {isGenerated
            ? "Derive 7 surfaces from Base, Accent & Contrast"
            : "Direct 32-token shadcn palette"}
        </small>
      </div>
      <ContrastChecks />
      {isGenerated ? (
        <>
          <LazyErrorBoundary
            onError={() => {
              colorPanelLazy.reset()
            }}
            onRetry={() => {
              colorPanelLazy.reset()
            }}
            fallback={({ retry }) => (
              <LazyChunkFallback label="color controls" onRetry={retry} />
            )}
          >
            <Suspense
              fallback={<small className="hint">Loading color controls…</small>}
            >
              <ColorPanel />
            </Suspense>
          </LazyErrorBoundary>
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
        tokenGroups.map((group) => {
          const groupCount = group.items.filter((item) =>
            editedKeys.has(item.token)
          ).length
          return (
            <StudioSubsection
              key={group.title}
              title={group.title}
              open={Boolean(currentOpenGroups[group.title])}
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
        })
      )}
      {!isColorsPage && (
        <Button
          size="sm"
          variant="outline"
          onClick={() => navigation.navigate("Colors")}
        >
          Compare surfaces
        </Button>
      )}
    </StudioSection>
  )
}
