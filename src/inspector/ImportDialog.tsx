import {
  useEffect,
  useId,
  useMemo,
  useReducer,
  useRef,
  type DragEvent,
} from "react"
import {
  AlertCircle,
  CheckCircle2,
  FileCode2,
  FileJson,
  FileUp,
  X,
} from "lucide-react"
import { cn } from "cn"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import {
  countDraftEdits,
  parseProjectFile,
  type Draft,
  type Theme,
} from "@themattic/theme"
import {
  buildImportedBaseTheme,
  parseCssImport,
  type SkippedGroup,
} from "../importCss"
import { browserCssCheck } from "../lib/browserCssCheck"
import { draftThemeLabel } from "../shell/draftSession"
import {
  INITIAL_IMPORT_SESSION_STATE,
  classifyImportFile,
  deriveCssDryRunState,
  importSessionReducer,
  nextImportReadSeq,
} from "./importSession"
import { StudioSubsection } from "./StudioField"
import "./inspector-dialogs.css"

const MAX_SKIPPED_ROWS = 50
const DRY_RUN_DEBOUNCE_MS = 150

function SkippedDisclosure({
  skippedCount,
  skippedGroups,
}: {
  skippedCount: number
  skippedGroups: readonly SkippedGroup[]
}) {
  if (skippedCount === 0 || skippedGroups.length === 0) return null

  let remaining = MAX_SKIPPED_ROWS
  const visibleGroups: {
    reason: string
    total: number
    items: SkippedGroup["items"]
  }[] = []

  for (const group of skippedGroups) {
    if (remaining <= 0) break
    const slice = group.items.slice(0, remaining)
    remaining -= slice.length
    visibleGroups.push({
      reason: group.reason,
      total: group.items.length,
      items: slice,
    })
  }
  const hiddenCount = Math.max(0, skippedCount - MAX_SKIPPED_ROWS)

  return (
    <StudioSubsection title={`Skipped declarations (${skippedCount})`}>
      <div className="import-skipped-list">
        {visibleGroups.map((group) => (
          <div key={group.reason} className="import-skipped-group">
            <div className="import-skipped-reason">
              <b>{group.reason}</b>
              <span>{group.total}</span>
            </div>
            <ul>
              {group.items.map((item, idx) => (
                <li key={`${group.reason}:${item.property}:${idx}`}>
                  <code>{item.property}</code>
                  <span className="import-skipped-val">{item.value}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
        {hiddenCount > 0 && (
          <p className="import-skipped-more">+{hiddenCount} more</p>
        )}
      </div>
    </StudioSubsection>
  )
}

export type CssImportCommit = {
  theme: Theme
  importedBase: Theme
  merge: boolean
  lightCount: number
  darkCount: number
  totalCount: number
  sourceLabel: string
}

export function ImportDialog({
  open,
  onOpenChange,
  knownThemes,
  knownPalettes,
  generatedMode,
  onImportProject,
  onImportCss,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  knownThemes: ReadonlySet<string>
  knownPalettes: ReadonlySet<string>
  generatedMode: boolean
  onImportProject: (draft: Draft, filename: string) => void
  onImportCss: (payload: CssImportCommit) => void
}) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const textareaId = useId()
  const mergeId = useId()

  const [state, dispatch] = useReducer(
    importSessionReducer,
    INITIAL_IMPORT_SESSION_STATE
  )

  const cssText = state.input.kind === "css" ? state.input.text : ""
  const cssFilename = state.input.kind === "css" ? state.input.filename : ""
  const projectInput = state.input.kind === "project" ? state.input : null
  const readingFile = state.activeReadSeq !== null

  const projectValidation = useMemo(
    () =>
      projectInput
        ? parseProjectFile(projectInput.text, {
            knownThemes,
            knownPalettes,
            browserCheck: browserCssCheck,
          })
        : null,
    [projectInput, knownThemes, knownPalettes]
  )

  useEffect(() => {
    if (!open || state.input.kind !== "css" || !cssText.trim()) return
    const timer = setTimeout(() => {
      dispatch({
        type: "finishDryRun",
        source: cssText,
        result: parseCssImport(cssText, { browserCheck: browserCssCheck }),
      })
    }, DRY_RUN_DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [open, state.input.kind, cssText])

  useEffect(() => {
    if (!open) dispatch({ type: "reset" })
    return () => dispatch({ type: "reset" })
  }, [open])

  function handleOpenChange(next: boolean) {
    if (!next) dispatch({ type: "reset" })
    onOpenChange(next)
  }

  async function ingestFile(f: File) {
    const kind = classifyImportFile(f.name)
    if (!kind) {
      dispatch({ type: "rejectFile", filename: f.name })
      return
    }
    const seq = nextImportReadSeq()
    dispatch({ type: "startFileRead", seq })
    try {
      const text = await f.text()
      dispatch({ type: "finishFileRead", seq, filename: f.name, kind, text })
    } catch {
      dispatch({ type: "failFileRead", seq, filename: f.name })
    }
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault()
    dispatch({ type: "setDragging", dragging: false })
    const dropped = e.dataTransfer.files?.[0]
    if (dropped) void ingestFile(dropped)
  }

  const isProjectMode = projectInput !== null
  const { activeDryRun, isDryRunPending } = deriveCssDryRunState(state)

  const canSubmitProject = Boolean(
    !readingFile && isProjectMode && projectValidation && projectValidation.ok
  )
  const canSubmitCss = Boolean(
    !readingFile && !isProjectMode && activeDryRun && activeDryRun.ok
  )

  function handleSubmit() {
    if (readingFile) return
    if (isProjectMode) {
      if (!projectValidation || !projectValidation.ok) return
      const draft = projectValidation.draft
      const filename = projectInput.filename
      dispatch({ type: "reset" })
      onOpenChange(false)
      onImportProject(draft, filename)
      return
    }
    if (!activeDryRun || !activeDryRun.ok) return
    const payload: CssImportCommit = {
      theme: activeDryRun.theme,
      importedBase: buildImportedBaseTheme(activeDryRun.theme),
      merge: state.merge,
      lightCount: activeDryRun.lightCount,
      darkCount: activeDryRun.darkCount,
      totalCount: activeDryRun.totalCount,
      sourceLabel: cssFilename || "pasted CSS",
    }
    dispatch({ type: "reset" })
    onOpenChange(false)
    onImportCss(payload)
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="import-panel">
        <DialogHeader>
          <DialogTitle>Import theme</DialogTitle>
          <DialogDescription>
            Upload a <code>.css</code> theme or <code>themattic.json</code>{" "}
            Project file, or paste CSS from Studio, Core, shadcn/ui v4, tweakcn,
            or Tailwind v3.
          </DialogDescription>
        </DialogHeader>

        <div
          className={cn("import-drop-zone", state.dragging && "is-dragging")}
          onDragOver={(e) => {
            e.preventDefault()
            dispatch({ type: "setDragging", dragging: true })
          }}
          onDragLeave={(e) => {
            if (e.currentTarget === e.target) {
              dispatch({ type: "setDragging", dragging: false })
            }
          }}
          onDrop={handleDrop}
        >
          <input
            ref={fileInputRef}
            hidden
            aria-label="Choose CSS or Project file"
            type="file"
            accept=".css,.json"
            onChange={(e) => {
              const f = e.target.files?.[0]
              e.target.value = ""
              if (f) void ingestFile(f)
            }}
          />
          <div className="import-drop-row">
            <p>
              Drop a <code>.css</code> or <code>.json</code> file here, or pick
              one from disk.
            </p>
            <Button
              size="sm"
              variant="outline"
              type="button"
              onClick={() => fileInputRef.current?.click()}
            >
              <FileUp data-icon="inline-start" />
              Choose file
            </Button>
          </div>
        </div>

        {state.fileError && (
          <div role="alert" className="import-alert">
            <AlertCircle aria-hidden="true" />
            <span>{state.fileError}</span>
          </div>
        )}

        {isProjectMode ? (
          <div className="import-project-card">
            <div className="import-project-head">
              <FileJson aria-hidden="true" />
              <code>{projectInput.filename}</code>
              <Button
                size="icon-xs"
                variant="ghost"
                type="button"
                aria-label="Clear selected project file"
                onClick={() => dispatch({ type: "clearProject" })}
              >
                <X />
              </Button>
            </div>
            {projectValidation?.ok ? (
              <div className="import-ready" role="status">
                <CheckCircle2 aria-hidden="true" />
                <span>
                  Themattic project ·{" "}
                  {draftThemeLabel(projectValidation.draft.source)} ·{" "}
                  {countDraftEdits(projectValidation.draft)} edits ·{" "}
                  {projectValidation.draft.mode}
                </span>
              </div>
            ) : (
              <div role="alert" className="import-alert">
                <AlertCircle aria-hidden="true" />
                <span>
                  {projectValidation?.error ?? "Invalid Themattic project."}
                </span>
              </div>
            )}
          </div>
        ) : (
          <>
            <div className="import-paste-field">
              <div className="import-paste-head">
                <Label htmlFor={textareaId}>
                  <FileCode2 aria-hidden="true" />
                  <span>
                    {cssFilename ? `CSS · ${cssFilename}` : "Paste CSS"}
                  </span>
                </Label>
                {(cssText || cssFilename) && (
                  <Button
                    size="xs"
                    variant="ghost"
                    type="button"
                    onClick={() => dispatch({ type: "clearCss" })}
                  >
                    Clear
                  </Button>
                )}
              </div>
              <Textarea
                id={textareaId}
                className="import-textarea"
                spellCheck={false}
                placeholder={
                  ":root {\n  --background: oklch(1 0 0);\n  --primary: oklch(0.55 0.22 262);\n}\n.dark {\n  --background: oklch(0.145 0 0);\n}"
                }
                value={cssText}
                onChange={(e) =>
                  dispatch({ type: "editCss", text: e.target.value })
                }
              />
            </div>

            {isDryRunPending && (
              <p className="import-status-note">Checking CSS…</p>
            )}

            {activeDryRun && activeDryRun.ok && (
              <div className="import-feedback">
                <div className="import-ready" role="status">
                  <CheckCircle2 aria-hidden="true" />
                  <span>
                    Ready: {activeDryRun.totalCount}{" "}
                    {activeDryRun.totalCount === 1 ? "token" : "tokens"} (
                    {activeDryRun.lightCount} light, {activeDryRun.darkCount}{" "}
                    dark)
                    {activeDryRun.skippedCount > 0 &&
                      ` · ${activeDryRun.skippedCount} skipped`}
                  </span>
                </div>
                <SkippedDisclosure
                  skippedCount={activeDryRun.skippedCount}
                  skippedGroups={activeDryRun.skippedGroups}
                />
              </div>
            )}

            {activeDryRun && !activeDryRun.ok && (
              <div className="import-feedback">
                <div role="alert" className="import-alert">
                  <AlertCircle aria-hidden="true" />
                  <span>{activeDryRun.message}</span>
                </div>
                <SkippedDisclosure
                  skippedCount={activeDryRun.skippedCount}
                  skippedGroups={activeDryRun.skippedGroups}
                />
              </div>
            )}

            <div className="import-options">
              <Label htmlFor={mergeId} className="import-merge-row">
                <Switch
                  id={mergeId}
                  size="sm"
                  checked={state.merge}
                  onCheckedChange={(merge) =>
                    dispatch({ type: "setMerge", merge })
                  }
                />
                <span>Merge into current theme</span>
              </Label>
              <p className="import-option-hint">
                {state.merge
                  ? generatedMode
                    ? "Overlays imported tokens onto your active edits as direct CSS overrides in Generated mode, keeping current typography, scale, radii, and materials."
                    : "Overlays imported tokens onto your active edits, keeping current Preset typography, scale, radii, and materials."
                  : "Starts a fresh Imported theme in Tokens mode on clean base defaults with zero prior materials or textures."}
              </p>
            </div>
          </>
        )}

        <DialogFooter>
          <DialogClose render={<Button size="sm" variant="outline" />}>
            Cancel
          </DialogClose>
          <Button
            size="sm"
            type="button"
            disabled={isProjectMode ? !canSubmitProject : !canSubmitCss}
            onClick={handleSubmit}
          >
            {isProjectMode
              ? "Import project"
              : state.merge
                ? "Merge CSS"
                : "Import CSS"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
