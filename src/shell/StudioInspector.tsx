import { lazy, Suspense } from "react"
import { Search, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Toggle } from "@/components/ui/toggle"
import type { SpacingGroup } from "@themattic/theme"
import type { Links } from "../inspector/Sizing"
import type { InspectorHelpers } from "../inspector/types"
import { LegalFooter } from "../LegalFooter"
import { Segments } from "../Segments"
import {
  shallowEqual,
  useWorkspaceNavigation,
  useWorkspaceSelector,
} from "./workspaceAdapters"
import { BREAKPOINT_DRAWER } from "./workspaceNavigation"

const FoundationsTab = lazy(() =>
  import("../inspector/FoundationsTab").then((m) => ({
    default: m.FoundationsTab,
  }))
)
const ComponentsTab = lazy(() =>
  import("../inspector/ComponentsTab").then((m) => ({
    default: m.ComponentsTab,
  }))
)
const SearchPanel = lazy(() =>
  import("../inspector/SearchPanel").then((m) => ({ default: m.SearchPanel }))
)

export function StudioInspector({
  attachInspector,
  helpers,
  themeName,
  themeKeys,
  modifiedKeys,
  otherModeModifiedCount,
  hasColorSystemEdits,
  links,
  onLinkChange,
  typefaces,
  onCloseDrawer,
}: {
  attachInspector: (aside: HTMLElement | null) => void
  helpers: InspectorHelpers
  themeName: string
  themeKeys: readonly string[]
  modifiedKeys: ReadonlySet<string>
  otherModeModifiedCount: number
  hasColorSystemEdits: boolean
  links: Links
  onLinkChange: (group: SpacingGroup, linked: boolean) => void
  typefaces: readonly string[]
  onCloseDrawer: (restoreFocus?: boolean) => void
}) {
  const navigation = useWorkspaceNavigation()
  const { searchOpen, inspectorTab } = useWorkspaceSelector(
    navigation,
    (s) => ({
      searchOpen: s.searchOpen,
      inspectorTab: s.inspectorTab,
    }),
    shallowEqual
  )

  return (
    <aside
      id="studio-inspector"
      ref={attachInspector}
      tabIndex={-1}
      aria-label="Theme inspector"
    >
      <div className="inspector">
        <Segments
          label="Inspector tabs"
          items={["Foundations", "Components"] as const}
          value={inspectorTab === "foundations" ? "Foundations" : "Components"}
          onChange={(next) =>
            navigation.setInspectorTab(
              next === "Foundations" ? "foundations" : "components"
            )
          }
        />
        <Toggle
          size="sm"
          className="icon search-toggle"
          aria-label="Find a token"
          title="Find a token (⌘K)"
          pressed={searchOpen}
          onPressedChange={navigation.setSearchOpen}
        >
          <Search />
        </Toggle>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Close inspector"
          className="mobileClose"
          onClick={() => onCloseDrawer(window.innerWidth <= BREAKPOINT_DRAWER)}
          title="Close inspector"
        >
          <X />
        </Button>
      </div>

      <div className="scroll">
        {searchOpen ? (
          <Suspense
            fallback={
              <div className="fields">
                <small className="hint">Loading token search…</small>
              </div>
            }
          >
            <SearchPanel
              helpers={helpers}
              themeKeys={themeKeys}
              modifiedKeys={modifiedKeys}
              otherModeModifiedCount={otherModeModifiedCount}
              hasColorSystemEdits={hasColorSystemEdits}
            />
          </Suspense>
        ) : inspectorTab === "foundations" ? (
          <Suspense
            fallback={
              <div className="fields">
                <small className="hint">Loading inspector…</small>
              </div>
            }
          >
            <FoundationsTab
              helpers={helpers}
              themeName={themeName}
              links={links}
              onLinkChange={onLinkChange}
              typefaces={typefaces}
            />
          </Suspense>
        ) : (
          <Suspense
            fallback={
              <div className="fields">
                <small className="hint">Loading components…</small>
              </div>
            }
          >
            <ComponentsTab helpers={helpers} themeName={themeName} />
          </Suspense>
        )}

        <LegalFooter className="inspector-footer" />
      </div>
    </aside>
  )
}
