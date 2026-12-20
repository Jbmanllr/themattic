import { useMemo, useState } from "react"
import { AlertTriangle, Check, ChevronRight, Wand2 } from "lucide-react"
import { cn } from "cn"
import { Button } from "@/components/ui/button"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import { Toggle } from "@/components/ui/toggle"
import {
  solveGeneratedFixAll,
  solveGeneratedPairFix,
  solveTokensFixAll,
  solveTokensPairFix,
  surfaces,
  zones,
  type ContrastAffectedPair,
  type ContrastColorChange,
  type ContrastPairResult,
  type ContrastUnsolvedItem,
  type GeneratedContrastAudit,
  type Mode,
  type Plan,
  type Role,
  type Surface,
  type Tokens,
  type TokensContrastAudit,
} from "@themattic/theme"
import "./contrast-checks.css"

export type ContrastChecksProps =
  | {
      kind: "tokens"
      audit: TokensContrastAudit
      tokens: Tokens
      mode: Mode
      material: boolean
      onJumpToken: (token: string) => void
      onApplyTokenEdits: (edits: Tokens, summary: string) => void
      variant?: "inspector" | "stage"
    }
  | {
      kind: "generated"
      audit: GeneratedContrastAudit
      plan: Plan
      mode: Mode
      edits: Tokens
      resolvedTokens: Tokens
      selectedZone: Surface
      material: boolean
      onSelectSurface: (zone: Surface) => void
      onJumpSurfaceRole: (zone: Surface, role: Role) => void
      onApplyPlan: (
        plan: Plan,
        focusRole: Role | undefined,
        summary: string
      ) => void
      variant?: "inspector" | "stage"
    }

type TokensSnapshot = {
  readonly kind: "tokens"
  readonly mode: Mode
  readonly tokens: Tokens
}

type GeneratedSnapshot = {
  readonly kind: "generated"
  readonly mode: Mode
  readonly selectedZone: Surface
  readonly plan: Plan
  readonly edits: Tokens
}

type ContrastSnapshot = TokensSnapshot | GeneratedSnapshot

type ActivePreview =
  | {
      mode: "tokens"
      scope: "single" | "all"
      snapshot: TokensSnapshot
      changes: ContrastColorChange[]
      affectedPairs: ContrastAffectedPair[]
      unsolved: ContrastUnsolvedItem[]
      edits: Tokens
    }
  | {
      mode: "generated"
      scope: "single" | "all"
      snapshot: GeneratedSnapshot
      changes: ContrastColorChange[]
      affectedPairs: ContrastAffectedPair[]
      unsolved: ContrastUnsolvedItem[]
      nextPlan: Plan
      focusRole?: Role
    }

function matchesSnapshot(
  snapshot: ContrastSnapshot,
  props: ContrastChecksProps
): boolean {
  if (props.kind === "tokens" && snapshot.kind === "tokens") {
    return snapshot.mode === props.mode && snapshot.tokens === props.tokens
  }
  if (props.kind === "generated" && snapshot.kind === "generated") {
    return (
      snapshot.mode === props.mode &&
      snapshot.selectedZone === props.selectedZone &&
      snapshot.plan === props.plan &&
      snapshot.edits === props.edits
    )
  }
  return false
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

export function ContrastChecks(props: ContrastChecksProps) {
  const variant = props.variant ?? "inspector"
  const [issuesOnly, setIssuesOnly] = useState(false)
  const [preview, setPreview] = useState<ActivePreview | null>(null)
  const [unsolvable, setUnsolvable] = useState<{
    snapshot: ContrastSnapshot
    message: string
  } | null>(null)

  const activePreview =
    preview && matchesSnapshot(preview.snapshot, props) ? preview : null
  const unsolvableMsg =
    unsolvable && matchesSnapshot(unsolvable.snapshot, props)
      ? unsolvable.message
      : ""

  const pairs: readonly ContrastPairResult[] =
    props.kind === "tokens"
      ? props.audit.pairs
      : props.audit.surfaces[props.selectedZone].pairs

  const failedCount =
    props.kind === "tokens"
      ? props.audit.failed
      : props.audit.surfaces[props.selectedZone].failed
  const unknownCount =
    props.kind === "tokens"
      ? props.audit.unknown
      : props.audit.surfaces[props.selectedZone].unknown
  const issueCount = failedCount + unknownCount

  const fixableFailedCount = pairs.filter(
    (p) => p.status === "fail" && !p.pinned
  ).length
  const hasPinned = pairs.some((p) => p.pinned)

  const otherFailingSurfaces =
    props.kind === "generated"
      ? zones
          .filter(
            (z) =>
              z !== props.selectedZone && props.audit.surfaces[z].failed > 0
          )
          .map((z) => ({ zone: z, count: props.audit.surfaces[z].failed }))
      : []

  const visiblePairs = issuesOnly
    ? pairs.filter((p) => p.status !== "pass")
    : pairs

  const affectedMap = useMemo(() => {
    if (!activePreview) return null
    return new Map(activePreview.affectedPairs.map((p) => [p.pairId, p]))
  }, [activePreview])

  const summaryText =
    failedCount > 0 && unknownCount > 0
      ? `${failedCount} below · ${unknownCount} unknown`
      : failedCount > 0
        ? `${failedCount} below target`
        : unknownCount > 0
          ? `${unknownCount} unknown`
          : "All passed"

  function handleFixPair(pair: ContrastPairResult) {
    setUnsolvable(null)
    setPreview(null)
    if (props.kind === "tokens") {
      const snapshot: TokensSnapshot = {
        kind: "tokens",
        mode: props.mode,
        tokens: props.tokens,
      }
      const result = solveTokensPairFix(props.tokens, props.mode, pair.id)
      if (!result.ok) {
        setUnsolvable({ snapshot, message: result.reason })
        return
      }
      setPreview({
        mode: "tokens",
        scope: "single",
        snapshot,
        changes: result.changes,
        affectedPairs: result.affectedPairs,
        unsolved: result.unsolved,
        edits: result.edits,
      })
    } else {
      const snapshot: GeneratedSnapshot = {
        kind: "generated",
        mode: props.mode,
        selectedZone: props.selectedZone,
        plan: props.plan,
        edits: props.edits,
      }
      const result = solveGeneratedPairFix(
        props.plan,
        props.mode,
        props.edits,
        pair.id,
        props.resolvedTokens
      )
      if (!result.ok) {
        setUnsolvable({ snapshot, message: result.reason })
        return
      }
      setPreview({
        mode: "generated",
        scope: "single",
        snapshot,
        changes: result.changes,
        affectedPairs: result.affectedPairs,
        unsolved: result.unsolved,
        nextPlan: result.nextPlan,
        focusRole: pair.kind === "generated" ? pair.fgRole : undefined,
      })
    }
  }

  function handleFixAll() {
    setUnsolvable(null)
    setPreview(null)
    if (props.kind === "tokens") {
      const snapshot: TokensSnapshot = {
        kind: "tokens",
        mode: props.mode,
        tokens: props.tokens,
      }
      const result = solveTokensFixAll(props.tokens, props.mode)
      if (!result.ok) {
        setUnsolvable({ snapshot, message: result.reason })
        return
      }
      setPreview({
        mode: "tokens",
        scope: "all",
        snapshot,
        changes: result.changes,
        affectedPairs: result.affectedPairs,
        unsolved: result.unsolved,
        edits: result.edits,
      })
    } else {
      const snapshot: GeneratedSnapshot = {
        kind: "generated",
        mode: props.mode,
        selectedZone: props.selectedZone,
        plan: props.plan,
        edits: props.edits,
      }
      const result = solveGeneratedFixAll(
        props.plan,
        props.mode,
        props.edits,
        props.selectedZone,
        props.resolvedTokens
      )
      if (!result.ok) {
        setUnsolvable({ snapshot, message: result.reason })
        return
      }
      setPreview({
        mode: "generated",
        scope: "all",
        snapshot,
        changes: result.changes,
        affectedPairs: result.affectedPairs,
        unsolved: result.unsolved,
        nextPlan: result.nextPlan,
      })
    }
  }

  function handleApply() {
    if (!activePreview) return
    if (activePreview.mode === "tokens" && props.kind === "tokens") {
      const n = activePreview.changes.length
      props.onApplyTokenEdits(
        activePreview.edits,
        `Applied contrast fix (${n} ${n === 1 ? "token" : "tokens"} updated).`
      )
    } else if (
      activePreview.mode === "generated" &&
      props.kind === "generated"
    ) {
      const n = activePreview.changes.length
      props.onApplyPlan(
        activePreview.nextPlan,
        activePreview.focusRole,
        `Applied contrast fix on ${surfaces[props.selectedZone]} (${n} ${n === 1 ? "color" : "colors"} updated).`
      )
    }
    setPreview(null)
    setUnsolvable(null)
  }

  function handleJump(pair: ContrastPairResult) {
    if (pair.jump.kind === "token" && props.kind === "tokens") {
      props.onJumpToken(pair.jump.token)
    } else if (pair.jump.kind === "surface" && props.kind === "generated") {
      props.onJumpSurfaceRole(pair.jump.zone, pair.jump.role)
    }
  }

  return (
    <Collapsible
      className={cn(
        "contrast-checks",
        variant === "stage" ? "cc-stage" : "cc-inspector"
      )}
      onOpenChange={() => {
        setPreview(null)
        setUnsolvable(null)
      }}
    >
      <CollapsibleTrigger
        render={
          <Button
            size="sm"
            variant="ghost"
            className={cn("cc-trigger", variant === "inspector" && "cp-seed")}
          />
        }
      >
        <ChevronRight className="cc-chevron" aria-hidden="true" />
        <span className="cc-title">
          Contrast checks
          {props.kind === "generated"
            ? ` · ${surfaces[props.selectedZone]}`
            : ""}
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
            {props.kind === "generated"
              ? `${surfaces[props.selectedZone]} · Text 4.5:1, borders & focus 3:1 (8-bit sRGB).`
              : "Text 4.5:1, borders & focus 3:1 (8-bit sRGB). Click any pair to jump to its token."}
          </p>

          {otherFailingSurfaces.length > 0 && props.kind === "generated" && (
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
                    onClick={() => props.onSelectSurface(zone)}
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

          {props.material && (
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
                className="cc-fix-all-btn"
                onClick={handleFixAll}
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
                      data-unknown={pair.status === "unknown" || undefined}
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
                          onClick={() => handleFixPair(pair)}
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
                    ? `Preview · ${activePreview.changes.length} ${activePreview.changes.length === 1 ? "color" : "colors"} to update`
                    : "Preview contrast fix"}
                </b>
              </div>

              <div className="cc-preview-changes">
                {activePreview.changes.map((change) => (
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

              {activePreview.affectedPairs.length > 0 && (
                <div className="cc-preview-affected">
                  <small>
                    Affected pairs ({activePreview.affectedPairs.length})
                  </small>
                  {activePreview.affectedPairs.map((ap) => (
                    <div key={ap.pairId} className="cc-affected-row">
                      <span>
                        {ap.zone &&
                        props.kind === "generated" &&
                        ap.zone !== props.selectedZone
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

              {activePreview.unsolved.length > 0 && (
                <div className="cc-preview-unsolved" role="status">
                  {activePreview.unsolved.map((item) => (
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
                  onClick={() => setPreview(null)}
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
