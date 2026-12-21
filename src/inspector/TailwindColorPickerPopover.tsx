import { useMemo, useRef, useState, useSyncExternalStore } from "react"
import { Check, LayoutGrid, List, Search, X } from "lucide-react"
import { cn } from "cn"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  readStorage,
  STUDIO_PALETTE_VIEW_STORAGE_KEY,
  writeStorage,
} from "../shell/storage"
import {
  TAILWIND_MARK_PATH,
  tailwindFamilies,
  type TailwindSwatch,
} from "./tailwindColors"
import "./tailwind-color-picker.css"

type PaletteView = "list" | "grid"

let cachedView: PaletteView | null = null
const viewListeners = new Set<() => void>()

function getServerPaletteView(): PaletteView {
  return "list"
}

function getPaletteView(): PaletteView {
  if (cachedView !== null) return cachedView
  cachedView =
    readStorage(STUDIO_PALETTE_VIEW_STORAGE_KEY) === "grid" ? "grid" : "list"
  return cachedView
}

function setPaletteView(next: PaletteView) {
  if (cachedView === next) return
  cachedView = next
  writeStorage(STUDIO_PALETTE_VIEW_STORAGE_KEY, next)
  for (const listener of viewListeners) listener()
}

function subscribePaletteView(listener: () => void) {
  viewListeners.add(listener)
  return () => {
    viewListeners.delete(listener)
  }
}

function TailwindMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d={TAILWIND_MARK_PATH} />
    </svg>
  )
}

export function TailwindColorPickerPopover({
  open,
  onOpenChange,
  active,
  triggerLabel,
  triggerTitle,
  onSelect,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  active: TailwindSwatch | undefined
  triggerLabel: string
  triggerTitle: string
  onSelect: (swatch: TailwindSwatch) => void
}) {
  const [query, setQuery] = useState("")
  const view = useSyncExternalStore(
    subscribePaletteView,
    getPaletteView,
    getServerPaletteView
  )
  const [hovered, setHovered] = useState<TailwindSwatch | null>(null)
  const searchRef = useRef<HTMLInputElement>(null)

  const trimmed = query.trim().toLowerCase()
  const filteredFamilies = useMemo(() => {
    if (!trimmed) return tailwindFamilies
    const tokens = trimmed.split(/\s+/).filter(Boolean)
    return tailwindFamilies
      .map((family) => ({
        ...family,
        swatches: family.swatches.filter((swatch) => {
          const hay = `${swatch.name} ${swatch.family.toLowerCase()} ${swatch.hex}`
          return tokens.every((part) => hay.includes(part))
        }),
      }))
      .filter((family) => family.swatches.length > 0)
  }, [trimmed])

  const firstMatch = filteredFamilies[0]?.swatches[0]
  const preview = hovered ?? active ?? firstMatch ?? null

  function choose(swatch: TailwindSwatch) {
    onSelect(swatch)
    onOpenChange(false)
    setQuery("")
    setHovered(null)
  }

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next)
        if (!next) setQuery("")
        setHovered(null)
      }}
    >
      <PopoverTrigger
        render={
          <button
            type="button"
            className={cn("tw-palette-trigger", active && "is-matched")}
            aria-label={triggerLabel}
            title={triggerTitle}
          />
        }
      >
        <TailwindMark className="tw-mark" />
      </PopoverTrigger>
      <PopoverContent
        align="end"
        side="bottom"
        sideOffset={6}
        initialFocus={searchRef}
        className="tw-palette-popover"
      >
        <div className="tw-palette-head">
          <span className="tw-palette-title">
            <TailwindMark className="tw-mark tw-mark-brand" />
            Tailwind v4
          </span>
          <div
            className="tw-palette-views"
            role="group"
            aria-label="Palette view"
          >
            <button
              type="button"
              className={cn("tw-view-btn", view === "list" && "is-active")}
              aria-label="List view"
              aria-pressed={view === "list"}
              title="List view"
              onClick={() => setPaletteView("list")}
            >
              <List />
            </button>
            <button
              type="button"
              className={cn("tw-view-btn", view === "grid" && "is-active")}
              aria-label="Grid view"
              aria-pressed={view === "grid"}
              title="Grid view"
              onClick={() => setPaletteView("grid")}
            >
              <LayoutGrid />
            </button>
          </div>
        </div>

        <div className="tw-palette-search">
          <Search className="tw-search-icon" aria-hidden="true" />
          <input
            ref={searchRef}
            type="search"
            aria-label="Search Tailwind colors"
            placeholder="Search Tailwind colors..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && firstMatch) {
                e.preventDefault()
                choose(firstMatch)
              }
            }}
          />
          {query && (
            <button
              type="button"
              className="tw-search-clear"
              aria-label="Clear color search"
              onClick={() => {
                setQuery("")
                searchRef.current?.focus()
              }}
            >
              <X />
            </button>
          )}
        </div>

        <div className="tw-palette-body">
          {filteredFamilies.length === 0 ? (
            <p className="tw-palette-empty">
              No Tailwind colors matching “{query}”.
            </p>
          ) : view === "list" ? (
            filteredFamilies.map((family) => (
              <div className="tw-family" key={family.name}>
                <div className="tw-family-label">{family.name}</div>
                <div className="tw-list">
                  {family.swatches.map((swatch) => {
                    const isSelected = active?.name === swatch.name
                    return (
                      <button
                        type="button"
                        key={swatch.name}
                        className={cn(
                          "tw-list-item",
                          isSelected && "is-selected"
                        )}
                        aria-label={`${swatch.name} ${swatch.hex}`}
                        onClick={() => choose(swatch)}
                        onMouseEnter={() => setHovered(swatch)}
                        onFocus={() => setHovered(swatch)}
                      >
                        <span
                          className="tw-dot"
                          style={{ backgroundColor: swatch.oklch }}
                          aria-hidden="true"
                        />
                        <span className="tw-name">{swatch.name}</span>
                        <span className="tw-meta">
                          <code>{swatch.hex}</code>
                          {isSelected && (
                            <Check className="tw-check" aria-hidden="true" />
                          )}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            ))
          ) : (
            filteredFamilies.map((family) => (
              <div className="tw-family tw-family-grid" key={family.name}>
                <div className="tw-family-label">{family.name}</div>
                <div className="tw-grid">
                  {family.swatches.map((swatch) => {
                    const isSelected = active?.name === swatch.name
                    return (
                      <button
                        type="button"
                        key={swatch.name}
                        className={cn(
                          "tw-grid-chip",
                          isSelected && "is-selected"
                        )}
                        style={{ backgroundColor: swatch.oklch }}
                        aria-label={`${swatch.name} ${swatch.hex}`}
                        title={`${swatch.name} · ${swatch.hex}`}
                        onClick={() => choose(swatch)}
                        onMouseEnter={() => setHovered(swatch)}
                        onFocus={() => setHovered(swatch)}
                      />
                    )
                  })}
                </div>
              </div>
            ))
          )}
        </div>

        {view === "grid" && preview && (
          <div className="tw-palette-foot">
            <span
              className="tw-dot tw-dot-sm"
              style={{ backgroundColor: preview.oklch }}
              aria-hidden="true"
            />
            <span className="tw-foot-name">{preview.name}</span>
            <code className="tw-foot-hex">{preview.hex}</code>
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}
