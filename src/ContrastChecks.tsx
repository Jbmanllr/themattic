import { useEffect, useId, useMemo, useState } from "react"
import { AlertTriangle, Check, ChevronRight, Wand2 } from "lucide-react"
import { cn } from "cn"
import { Button } from "@/components/ui/button"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import { Toggle } from "@/components/ui/toggle"
import { surfaces, zones } from "@themattic/theme"
import {
  solveContrastFix,
  type ContrastFixScope,
  type ContrastPairResult,
} from "@themattic/theme/contrast"
import { useContrastAudit } from "./colorWorkbench"
import { useColorWorkspace } from "./shell/ColorWorkspaceProvider"
import { useContrastPreview } from "./shell/ContrastPreviewProvider"
import {
  useWorkspaceNavigation,
  useWorkspaceNavigationState,
} from "./shell/workspaceAdapters"
import "./contrast-checks.css"

export type ContrastChecksProps = {
  variant?: "inspector" | "stage"
}

function SwatchChip({ hex }: { hex: string | null }) {
  if (!hex) {
    return (
      <span className="cc-swatch cc-swatch-unknown" aria-hidden="true">
        ?
      </span>
    )
  }
  return (
    <span
      className="cc-swatch"
      aria-hidden="true"
      style={{ backgroundColor: hex }}
    />
  )
}

function formatRatio(score: number | null): string {
  return score === null ? "Unknown" : `${score.toFixed(2)}:1`
}

export function ContrastChecks({ variant = "inspector" }: ContrastChecksProps) {
  const panelId = useId()
  const [open, setOpen] = useState(false)
  const [issuesOnly, setIssuesOnly] = useState(false)

  const navigation = useWorkspaceNavigation()
  const { selection } = useWorkspaceNavigationState(navigation)
  const workspace = useColorWorkspace()
  const audit = useContrastAudit(workspace.contrastTarget)
  const {
    snapshot,
    activePreview,
    unsolvableMsg,
    setPreview,
    setUnsolvable,
    cancelPreview,
    applyPreview,
    setPanelOpen,
  } = useContrastPreview()

  useEffect(() => () => setPanelOpen(panelId, false), [panelId, setPanelOpen])

  const selectedZone = selection.zone
  const isGenerated = audit.colorMode === "generated"

  const pairs: readonly ContrastPairResult[] = isGenerated
    ? audit.surfaces[selectedZone].pairs
    : audit.pairs

  const failedCount = isGenerated
    ? audit.surfaces[selectedZone].failed
    : audit.failed
  const unknownCount = isGenerated
    ? audit.surfaces[selectedZone].unknown
    : audit.unknown
  const issueCount = failedCount + unknownCount

  const fixableFailedCount = pairs.filter(
    (p) => p.status === "fail" && !p.pinned
  ).length
  const hasPinned = pairs.some((p) => p.pinned)

  const otherFailingSurfaces = isGenerated
    ? zones
        .filter((z) => z !== selectedZone && audit.surfaces[z].failed > 0)
        .map((z) => ({ zone: z, count: audit.surfaces[z].failed }))
    : []

  const visiblePairs = issuesOnly
    ? pairs.filter((p) => p.status !== "pass")
    : pairs

  const affectedMap = useMemo(() => {
    if (!activePreview) return null
    return new Map(activePreview.result.affectedPairs.map((p) => [p.pairId, p]))
  }, [activePreview])

  const summaryText =
    failedCount > 0 && unknownCount > 0
      ? `${failedCount} below · ${unknownCount} unknown`
      : failedCount > 0
        ? `${failedCount} below target`
        : unknownCount > 0
          ? `${unknownCount} unknown`
          : "All passed"

  function runSolve(scope: "single" | "all", pair?: ContrastPairResult) {
    const fixScope: ContrastFixScope = pair
      ? { kind: "pair", pairId: pair.id }
      : {
          kind: "all",
          zone: isGenerated ? selectedZone : undefined,
        }
    const result = solveContrastFix(workspace.contrastTarget, fixScope)
    if (!result.ok) {
      setUnsolvable(snapshot, result.reason)
      return
    }
    setPreview(scope, snapshot, result)
  }

  function handleApply() {
    if (!activePreview) return
    const { result } = activePreview
    const n = result.changes.length
    const summary =
      result.colorMode === "tokens"
        ? `Applied contrast fix (${n} ${n === 1 ? "token" : "tokens"} updated).`
        : `Applied contrast fix on ${surfaces[selectedZone]} (${n} ${n === 1 ? "color" : "colors"} updated).`
    workspace.applyContrastFix(result.patch, {
      focusRole: result.focusRole,
      summary,
    })
    applyPreview()
  }

  function handleJump(pair: ContrastPairResult) {
    if (pair.jump.kind === "token") {
      navigation.revealToken(pair.jump.token)
    } else {
      navigation.revealSurfaceRole(pair.jump.zone, pair.jump.role)
    }
  }

  return (
    <Collapsible
      open={open}
      className={cn(
        "contrast-checks",
        variant === "stage" ? "cc-stage" : "cc-inspector"
      )}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen)
        setPanelOpen(panelId, nextOpen)
      }}
    >
      <CollapsibleTrigger
        render={<Button size="sm" variant="ghost" className="cc-trigger" />}
      >
        <ChevronRight className="cc-chevron" aria-hidden="true" />
        <span className="cc-title">
          Contrast checks
          {isGenerated ? ` · ${surfaces[selectedZone]}` : ""}
        </span>
        <code
          className="cc-summary"
          data-low={failedCount > 0 || undefined}
          data-ok={(failedCount === 0 && unknownCount === 0) || undefined}
        >
          {failedCount > 0 || unknownCount > 0 ? (
            <AlertTriangle className="cc-status-icon" aria-hidden="true" />
          ) : (
            <Check className="cc-status-icon" aria-hidden="true" />
          )}
          {summaryText}
        </code>
      </CollapsibleTrigger>

      <CollapsibleContent>
        <div className="cc-body">
          <p className="cc-meta-note">
            {isGenerated
              ? `${surfaces[selectedZone]} · Text 4.5:1, borders & focus 3:1 (8-bit sRGB).`
              : "Text 4.5:1, borders & focus 3:1 (8-bit sRGB). Click any pair to jump to its token."}
          </p>

          {otherFailingSurfaces.length > 0 && isGenerated && (
            <div className="cc-cross-banner" role="status">
              <span>Other surfaces below target:</span>
              <div className="cc-surface-pills">
                {otherFailingSurfaces.map(({ zone, count }) => (
                  <Button
                    key={zone}
                    size="xs"
                    variant="outline"
                    type="button"
                    className="cc-surface-pill"
                    onClick={() => navigation.selectSurface(zone)}
                  >
                    {surfaces[zone]} · {count}
                  </Button>
                ))}
              </div>
            </div>
          )}

          {hasPinned && (
            <p className="cc-caveat">
              Direct CSS overrides are included. Reset the override to unlock
              automatic fixes for locked pairs.
            </p>
          )}

          {workspace.material && (
            <p className="cc-caveat">
              Solid colors only. Gradients and translucent materials can shift
              final contrast — verify directly in the preview.
            </p>
          )}

          <div className="cc-toolbar">
            <Toggle
              size="sm"
              variant="outline"
              className="cc-issues-toggle"
              pressed={issuesOnly}
              onPressedChange={setIssuesOnly}
            >
              Issues only ({issueCount})
            </Toggle>
            {fixableFailedCount > 0 && (
              <Button
                size="xs"
                variant="outline"
                type="button"
                onClick={() => runSolve("all")}
              >
                <Wand2 data-icon="inline-start" />
                Fix all ({fixableFailedCount})
              </Button>
            )}
          </div>

          {visiblePairs.length === 0 ? (
            <p className="cc-empty">All pairs pass WCAG contrast targets.</p>
          ) : (
            <div className="cc-list">
              {visiblePairs.map((pair) => {
                const delta = affectedMap?.get(pair.id)
                return (
                  <div className="cc-pair" key={pair.id}>
                    <button
                      type="button"
                      className="cc-pair-jump"
                      onClick={() => handleJump(pair)}
                      title={
                        pair.jump.kind === "token"
                          ? `Jump to --${pair.jump.token}`
                          : `Inspect ${surfaces[pair.jump.zone]} ${pair.label}`
                      }
                    >
                      <span className="cc-chips">
                        <SwatchChip hex={pair.fgHex} />
                        <SwatchChip hex={pair.bgHex} />
                      </span>
                      <span className="cc-pair-label">{pair.label}</span>
                    </button>

                    <code
                      className="cc-score"
                      data-low={pair.status === "fail" || undefined}
                      title={`Target ${pair.target}:1${pair.note ? ` · ${pair.note}` : ""}`}
                    >
                      {formatRatio(pair.score)}
                      {delta && (
                        <span className="cc-score-delta">
                          {" "}
                          → {formatRatio(delta.afterScore)}
                        </span>
                      )}
                    </code>

                    <span className="cc-action">
                      {pair.pinned ? (
                        <small className="cc-tag">Override</small>
                      ) : pair.status === "fail" ? (
                        <Button
                          size="xs"
                          variant="outline"
                          type="button"
                          aria-label={`Fix ${pair.label}`}
                          onClick={() => runSolve("single", pair)}
                        >
                          Fix
                        </Button>
                      ) : null}
                    </span>
                  </div>
                )
              })}
            </div>
          )}

          {unsolvableMsg && (
            <div role="alert" className="cc-error">
              {unsolvableMsg}
            </div>
          )}

          {activePreview && (
            <div
              className="cc-preview"
              role="region"
              aria-label="Contrast fix preview"
            >
              <div className="cc-preview-head">
                <b>
                  {activePreview.scope === "all"
                    ? `Preview · ${activePreview.result.changes.length} ${activePreview.result.changes.length === 1 ? "color" : "colors"} to update`
                    : "Preview contrast fix"}
                </b>
              </div>

              <div className="cc-preview-changes">
                {activePreview.result.changes.map((change) => (
                  <div key={change.id} className="cc-change-row">
                    <span className="cc-change-label">{change.label}</span>
                    <span className="cc-change-swatches">
                      <SwatchChip hex={change.beforeHex} />
                      <code>{change.beforeHex}</code>
                      <span aria-hidden="true">→</span>
                      <SwatchChip hex={change.afterHex} />
                      <code>{change.afterHex}</code>
                    </span>
                  </div>
                ))}
              </div>

              {activePreview.result.affectedPairs.length > 0 && (
                <div className="cc-preview-affected">
                  <small>
                    Affected pairs ({activePreview.result.affectedPairs.length})
                  </small>
                  {activePreview.result.affectedPairs.map((ap) => (
                    <div key={ap.pairId} className="cc-affected-row">
                      <span>
                        {ap.zone && isGenerated && ap.zone !== selectedZone
                          ? `${surfaces[ap.zone]} · ${ap.label}`
                          : ap.label}
                      </span>
                      <code data-low={ap.afterStatus === "fail" || undefined}>
                        {formatRatio(ap.beforeScore)} →{" "}
                        {formatRatio(ap.afterScore)}
                      </code>
                    </div>
                  ))}
                </div>
              )}

              {activePreview.result.unsolved.length > 0 && (
                <div className="cc-preview-unsolved" role="status">
                  {activePreview.result.unsolved.map((item) => (
                    <p key={item.pairId}>
                      <strong>{item.label}:</strong> {item.reason}
                    </p>
                  ))}
                </div>
              )}

              <div className="cc-preview-actions">
                <Button
                  size="sm"
                  variant="ghost"
                  type="button"
                  onClick={cancelPreview}
                >
                  Cancel
                </Button>
                <Button size="sm" type="button" onClick={handleApply}>
                  {activePreview.scope === "all" ? "Apply all" : "Apply fix"}
                </Button>
              </div>
            </div>
          )}
        </div>
      </CollapsibleContent>
    </Collapsible>
  )
}
