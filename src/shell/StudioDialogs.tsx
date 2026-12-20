import { lazy, Suspense } from "react"
import {
  isColorToken,
  modes,
  type ResolvedDraft,
  type Tokens,
} from "@themattic/theme"
import type { CssImportCommit } from "../inspector/ImportDialog"
import type { DraftSession } from "./draftSession"
import type { CatalogReadiness } from "./studioCatalogs"
import {
  shallowEqual,
  useWorkspaceNavigation,
  useWorkspaceSelector,
} from "./workspaceAdapters"

const ExportDialog = lazy(() =>
  import("../inspector/ExportDialog").then((m) => ({ default: m.ExportDialog }))
)
const ImportDialog = lazy(() =>
  import("../inspector/ImportDialog").then((m) => ({ default: m.ImportDialog }))
)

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
    )
  }

  if (activeDialog === "import") {
    return (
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
    )
  }

  return null
}
