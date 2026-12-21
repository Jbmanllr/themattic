import { Suspense, useEffect, useEffectEvent, useId, useRef } from "react"
import {
  isColorToken,
  modes,
  type ResolvedDraft,
  type Tokens,
} from "@themattic/theme"
import type { CssImportCommit } from "../inspector/ImportDialog"
import { createRetryableLazy, LazyErrorBoundary } from "../lib/lazy"
import type { DraftSession } from "./draftSession"
import { LazyChunkFallback } from "./LazyChunkFallback"
import type { CatalogReadiness } from "./studioCatalogs"
import {
  shallowEqual,
  useWorkspaceNavigation,
  useWorkspaceSelector,
} from "./workspaceAdapters"

const exportDialogLazy = createRetryableLazy(() =>
  import("../inspector/ExportDialog").then((m) => ({ default: m.ExportDialog }))
)
const ExportDialog = exportDialogLazy.Component

const importDialogLazy = createRetryableLazy(() =>
  import("../inspector/ImportDialog").then((m) => ({ default: m.ImportDialog }))
)
const ImportDialog = importDialogLazy.Component

function LazyDialogErrorFallback({
  label,
  onRetry,
  onClose,
}: {
  label: string
  onRetry: () => void
  onClose: () => void
}) {
  const dialogRef = useRef<HTMLDivElement>(null)
  const messageId = useId()
  const handleClose = useEffectEvent(onClose)

  useEffect(() => {
    const dialogEl = dialogRef.current
    const previousFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null
    dialogEl?.focus()

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return
      event.preventDefault()
      event.stopPropagation()
      handleClose()
    }
    window.addEventListener("keydown", onKeyDown, true)

    return () => {
      window.removeEventListener("keydown", onKeyDown, true)
      if (
        previousFocus &&
        previousFocus !== dialogEl &&
        previousFocus.isConnected
      ) {
        previousFocus.focus()
      }
    }
  }, [])

  return (
    <div
      className="studio-lazy-dialog-backdrop"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="studio-lazy-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={messageId}
      >
        <LazyChunkFallback
          label={label}
          onRetry={onRetry}
          onClose={onClose}
          role={null}
          messageId={messageId}
        />
      </div>
    </div>
  )
}

export function StudioDialogs({
  session,
  resolved,
  sourceDark,
  catalogReadiness,
  knownThemes,
  knownPalettes,
  onAnnounce,
}: {
  session: DraftSession
  resolved: ResolvedDraft
  sourceDark: Readonly<Tokens>
  catalogReadiness: CatalogReadiness
  knownThemes: ReadonlySet<string>
  knownPalettes: ReadonlySet<string>
  onAnnounce: (message: string) => void
}) {
  const navigation = useWorkspaceNavigation()
  const { activeDialog, selectedZone } = useWorkspaceSelector(
    navigation,
    (s) => ({
      activeDialog: s.activeDialog,
      selectedZone: s.activeDialog === "export" ? s.selection.zone : null,
    }),
    shallowEqual
  )

  if (activeDialog === "export") {
    const { draft, theme, actual, plans, enabled, mode } = resolved
    return (
      <LazyErrorBoundary
        resetKey="export"
        onError={() => {
          exportDialogLazy.reset()
        }}
        onRetry={() => {
          exportDialogLazy.reset()
        }}
        fallback={({ retry }) => (
          <LazyDialogErrorFallback
            label="export dialog"
            onRetry={retry}
            onClose={() => navigation.setExportOpen(false)}
          />
        )}
      >
        <Suspense fallback={null}>
          <ExportDialog
            open
            onOpenChange={navigation.setExportOpen}
            draft={draft}
            theme={theme}
            activeTokens={actual}
            plans={enabled ? plans : null}
            selectedZone={selectedZone ?? "page"}
            hasColorOverrides={modes.some((m) =>
              Object.keys(draft.edits[m]).some(isColorToken)
            )}
            mode={mode}
            catalogReadiness={catalogReadiness}
            onWarn={session.setValidationError}
          />
        </Suspense>
      </LazyErrorBoundary>
    )
  }

  if (activeDialog === "import") {
    return (
      <LazyErrorBoundary
        resetKey="import"
        onError={() => {
          importDialogLazy.reset()
        }}
        onRetry={() => {
          importDialogLazy.reset()
        }}
        fallback={({ retry }) => (
          <LazyDialogErrorFallback
            label="import dialog"
            onRetry={retry}
            onClose={() => navigation.setImportOpen(false)}
          />
        )}
      >
        <Suspense fallback={null}>
          <ImportDialog
            open
            onOpenChange={navigation.setImportOpen}
            knownThemes={knownThemes}
            knownPalettes={knownPalettes}
            generatedMode={resolved.enabled}
            onImportProject={(incoming, filename) => {
              session.importProject(incoming)
              onAnnounce(`Imported project ${filename}.`)
              navigation.returnToDemo()
            }}
            onImportCss={(payload: CssImportCommit) => {
              if (payload.merge) {
                session.importCss({
                  merge: true,
                  theme: payload.theme,
                  sourceDark,
                })
                onAnnounce(
                  `Merged ${payload.totalCount} tokens from ${payload.sourceLabel}.`
                )
              } else {
                session.importCss({
                  merge: false,
                  importedBase: payload.importedBase,
                  lightCount: payload.lightCount,
                  darkCount: payload.darkCount,
                })
                onAnnounce(
                  `Imported ${payload.totalCount} tokens from ${payload.sourceLabel}.`
                )
              }
              navigation.returnToDemo()
            }}
          />
        </Suspense>
      </LazyErrorBoundary>
    )
  }

  return null
}
