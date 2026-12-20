import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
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
import {
  countDraftEdits,
  parseProjectFile,
  type Draft,
  type Theme,
} from "@themattic/theme"
import { tokenValue } from "../editor"
import {
  buildImportedBaseTheme,
  parseCssImport,
  type CssImportResult,
  type SkippedGroup,
} from "../importCss"
import { draftThemeLabel } from "../shell/themeResolution"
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
    <StudioSubsection
      title={`Skipped declarations (${skippedCount})`}
      className="import-skipped"
    >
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

  const [dragging, setDragging] = useState(false)
  const [cssText, setCssText] = useState("")
  const [cssFilename, setCssFilename] = useState("")
  const [merge, setMerge] = useState(false)

  const [projectInput, setProjectInput] = useState<{
    filename: string
    text: string
  } | null>(null)
  const [fileError, setFileError] = useState("")
  const [readingFile, setReadingFile] = useState(false)

  const [dryRunState, setDryRunState] = useState<{
    source: string
    result: CssImportResult | null
  }>({ source: "", result: null })
  const dryRunTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const isOpenRef = useRef(open)
  const readSeqRef = useRef(0)

  const projectValidation = useMemo(
    () =>
      projectInput
        ? parseProjectFile(projectInput.text, {
            knownThemes,
            knownPalettes,
            validateToken: (k, v) => tokenValue(k, v),
          })
        : null,
    [projectInput, knownThemes, knownPalettes]
  )

  function cancelDryRun() {
    if (dryRunTimerRef.current !== null) {
      clearTimeout(dryRunTimerRef.current)
      dryRunTimerRef.current = null
    }
  }

  function scheduleDryRun(snapshot: string) {
    cancelDryRun()
    if (!snapshot.trim()) {
      setDryRunState({ source: "", result: null })
      return
    }
    dryRunTimerRef.current = setTimeout(() => {
      dryRunTimerRef.current = null
      if (!isOpenRef.current) return
      setDryRunState({
        source: snapshot,
        result: parseCssImport(snapshot),
      })
    }, DRY_RUN_DEBOUNCE_MS)
  }

  useEffect(() => {
    isOpenRef.current = open
    if (!open) {
      readSeqRef.current += 1
      cancelDryRun()
    }
    return () => {
      isOpenRef.current = false
      readSeqRef.current += 1
      cancelDryRun()
    }
  }, [open])

  function resetAll() {
    readSeqRef.current += 1
    setReadingFile(false)
    cancelDryRun()
    setDragging(false)
    setCssText("")
    setCssFilename("")
    setMerge(false)
    setProjectInput(null)
    setFileError("")
    setDryRunState({ source: "", result: null })
  }

  function handleOpenChange(next: boolean) {
    if (!next) resetAll()
    onOpenChange(next)
  }

  async function ingestFile(f: File) {
    const seq = ++readSeqRef.current
    setFileError("")
    const lower = f.name.toLowerCase()
    if (!lower.endsWith(".css") && !lower.endsWith(".json")) {
      setReadingFile(false)
      setFileError(
        `Unsupported file “${f.name}”. Choose a .css stylesheet or themattic.json Project file.`
      )
      return
    }
    setReadingFile(true)
    try {
      const text = await f.text()
      if (!isOpenRef.current || seq !== readSeqRef.current) return
      setReadingFile(false)
      setFileError("")
      if (lower.endsWith(".json")) {
        cancelDryRun()
        setDryRunState({ source: "", result: null })
        setProjectInput({ filename: f.name, text })
        setCssText("")
        setCssFilename("")
      } else {
        setProjectInput(null)
        setCssFilename(f.name)
        setCssText(text)
        scheduleDryRun(text)
      }
    } catch {
      if (!isOpenRef.current || seq !== readSeqRef.current) return
      setReadingFile(false)
      setFileError(`Could not read “${f.name}”.`)
    }
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault()
    setDragging(false)
    const dropped = e.dataTransfer.files?.[0]
    if (dropped) void ingestFile(dropped)
  }

  const isProjectMode = projectInput !== null
  const hasCss = !isProjectMode && cssText.trim().length > 0
  const isDryRunFresh = hasCss && dryRunState.source === cssText
  const activeDryRun = isDryRunFresh ? dryRunState.result : null
  const isDryRunPending = hasCss && !isDryRunFresh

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
      resetAll()
      onOpenChange(false)
      onImportProject(draft, filename)
      return
    }
    if (!activeDryRun || !activeDryRun.ok) return
    const payload: CssImportCommit = {
      theme: activeDryRun.theme,
      importedBase: buildImportedBaseTheme(activeDryRun.theme),
      merge,
      lightCount: activeDryRun.lightCount,
      darkCount: activeDryRun.darkCount,
      totalCount: activeDryRun.totalCount,
      sourceLabel: cssFilename || "pasted CSS",
    }
    resetAll()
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
          className={cn("import-drop-zone", dragging && "is-dragging")}
          onDragOver={(e) => {
            e.preventDefault()
            if (!dragging) setDragging(true)
          }}
          onDragLeave={(e) => {
            if (e.currentTarget === e.target) setDragging(false)
          }}
          onDrop={handleDrop}
        >
          <input
            ref={fileInputRef}
            hidden
            className="hidden"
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

        {fileError && (
          <div role="alert" className="import-alert">
            <AlertCircle aria-hidden="true" />
            <span>{fileError}</span>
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
                onClick={() => {
                  readSeqRef.current += 1
                  setReadingFile(false)
                  setProjectInput(null)
                  setFileError("")
                }}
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
                    onClick={() => {
                      readSeqRef.current += 1
                      setReadingFile(false)
                      cancelDryRun()
                      setCssText("")
                      setCssFilename("")
                      setFileError("")
                      setDryRunState({ source: "", result: null })
                    }}
                  >
                    Clear
                  </Button>
                )}
              </div>
              <textarea
                id={textareaId}
                className="import-textarea"
                spellCheck={false}
                placeholder={
                  ":root {\n  --background: oklch(1 0 0);\n  --primary: oklch(0.55 0.22 262);\n}\n.dark {\n  --background: oklch(0.145 0 0);\n}"
                }
                value={cssText}
                onChange={(e) => {
                  const next = e.target.value
                  readSeqRef.current += 1
                  setReadingFile(false)
                  setFileError("")
                  setCssText(next)
                  scheduleDryRun(next)
                }}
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
                  checked={merge}
                  onCheckedChange={setMerge}
                />
                <span>Merge into current theme</span>
              </Label>
              <p className="import-option-hint">
                {merge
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
              : merge
                ? "Merge CSS"
                : "Import CSS"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
