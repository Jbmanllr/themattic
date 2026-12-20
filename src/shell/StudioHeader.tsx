import type { RefObject } from "react"
import {
  CodeXml,
  FileUp,
  LayoutGrid,
  Moon,
  PanelRight,
  Redo2,
  RotateCcw,
  Sun,
  Undo2,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Toggle } from "@/components/ui/toggle"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { modes, type Mode } from "@themattic/theme"
import { isPlainLeftClick } from "../lib/navigation"
import { Picker, type Choice } from "../Picker"
import type { StudioThemePref } from "../storage"
import { StudioAppearanceMenu } from "./StudioAppearanceMenu"

export function StudioHeader({
  homeHref,
  onNavigateHome,
  themeLabel,
  themeChoices,
  onThemeChange,
  themeTriggerRef,
  primaryColor,
  editCount,
  browsing,
  onToggleBrowsing,
  mode,
  onModeChange,
  undo,
  redo,
  onUndo,
  onRedo,
  onReset,
  studioThemePref,
  onStudioThemePrefChange,
  onOpenImport,
  onOpenExport,
  inspectorHidden,
  onToggleInspector,
  toggleInspectorRef,
}: {
  homeHref: string
  onNavigateHome: () => void
  themeLabel: string
  themeChoices: readonly Choice[]
  onThemeChange: (next: string) => void
  themeTriggerRef: RefObject<HTMLButtonElement | null>
  primaryColor: string | undefined
  editCount: number
  browsing: boolean
  onToggleBrowsing: (open: boolean) => void
  mode: Mode
  onModeChange: (next: Mode) => void
  undo: (() => void) | undefined
  redo: (() => void) | undefined
  onUndo: () => void
  onRedo: () => void
  onReset: () => void
  studioThemePref: StudioThemePref
  onStudioThemePrefChange: (next: StudioThemePref) => void
  onOpenImport: () => void
  onOpenExport: () => void
  inspectorHidden: boolean
  onToggleInspector: (visible: boolean) => void
  toggleInspectorRef: RefObject<HTMLButtonElement | null>
}) {
  return (
    <header className="top">
      <div className="top-left">
        <a
          href={homeHref}
          className="brand"
          aria-label="Themattic — Overview"
          onClick={(e) => {
            if (!isPlainLeftClick(e)) return
            e.preventDefault()
            onNavigateHome()
          }}
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 26 26"
            fill="none"
            aria-hidden="true"
          >
            <path d="M2 5 13 1l11 4-11 5Z" fill="var(--studio-brand-top)" />
            <path
              d="m2 9 11 5 11-5v5l-11 5-11-5Z"
              fill="var(--studio-brand-mid)"
            />
            <path
              d="m2 17 11 5 11-5v4l-11 5-11-5Z"
              fill="var(--studio-brand-bot)"
            />
          </svg>
          <strong>Themattic</strong>
        </a>
        <Picker
          label="Theme"
          value={themeLabel}
          onChange={onThemeChange}
          triggerRef={themeTriggerRef}
          className="themePick"
          items={themeChoices}
        >
          <i
            aria-hidden="true"
            data-edited={editCount > 0 || undefined}
            style={{ background: primaryColor }}
          />
        </Picker>
        <Toggle
          size="sm"
          className="themes-toggle"
          aria-label="Browse themes"
          title="Browse all themes"
          pressed={browsing}
          onPressedChange={onToggleBrowsing}
        >
          <LayoutGrid aria-hidden="true" />
          <span className="themes-label">Themes</span>
        </Toggle>
        <ToggleGroup
          size="sm"
          className="mode"
          aria-label="Color mode"
          value={[mode]}
          onValueChange={([next]) => {
            if (next === "light" || next === "dark") onModeChange(next)
          }}
        >
          {modes.map((m) => (
            <ToggleGroupItem
              key={m}
              value={m}
              title={m === "light" ? "Light preview" : "Dark preview"}
              aria-label={m}
            >
              {m === "light" ? <Sun /> : <Moon />}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>

      <div className="top-right">
        <div className="history-tools">
          <Button
            size="icon-xs"
            variant="ghost"
            className="icon"
            aria-label="Undo"
            title="Undo (⌘Z)"
            onClick={onUndo}
            disabled={!undo}
          >
            <Undo2 />
          </Button>
          <Button
            size="icon-xs"
            variant="ghost"
            className="icon"
            aria-label="Redo"
            title="Redo (⇧⌘Z / Ctrl+Y)"
            onClick={onRedo}
            disabled={!redo}
          >
            <Redo2 />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="reset-btn"
            disabled={!editCount}
            title="Reset edits"
            onClick={onReset}
          >
            <RotateCcw data-icon="inline-start" />
            <span className="reset-label">Reset</span>
            {editCount > 0 && <span className="edit-pill">{editCount}</span>}
          </Button>
        </div>

        <span className="header-sep" aria-hidden="true" />

        <StudioAppearanceMenu
          studioThemePref={studioThemePref}
          onChange={onStudioThemePrefChange}
        />

        <Button
          size="icon-sm"
          variant="ghost"
          className="icon"
          aria-label="Import theme CSS"
          title="Import a CSS theme or Themattic JSON project"
          onClick={onOpenImport}
        >
          <FileUp />
        </Button>
        <Button
          size="sm"
          className="cta"
          aria-label="Export"
          title="Export"
          onClick={onOpenExport}
        >
          <CodeXml data-icon="inline-start" />
          <span className="cta-label">Export</span>
        </Button>
        <Toggle
          ref={toggleInspectorRef}
          size="sm"
          className="icon"
          aria-label="Toggle inspector"
          title="Toggle inspector"
          disabled={browsing}
          pressed={!inspectorHidden && !browsing}
          onPressedChange={onToggleInspector}
        >
          <PanelRight />
        </Toggle>
      </div>
    </header>
  )
}
