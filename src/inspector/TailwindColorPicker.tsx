import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react"
import { Check, LayoutGrid, List, Search, X } from "lucide-react"
import { cn } from "cn"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { STUDIO_PALETTE_VIEW_STORAGE_KEY } from "../storage"
import {
  findTailwindMatch,
  tailwindFamilies,
  type TailwindSwatch,
} from "./tailwindColors"
import "./tailwind-color-picker.css"

type PaletteView = "list" | "grid"

let cachedView: PaletteView | null = null
const viewListeners = new Set<() => void>()

function getPaletteView(): PaletteView {
  if (cachedView !== null) return cachedView
  try {
    cachedView =
      localStorage.getItem(STUDIO_PALETTE_VIEW_STORAGE_KEY) === "grid"
        ? "grid"
        : "list"
  } catch {
    cachedView = "list"
  }
  return cachedView
}

function setPaletteView(next: PaletteView) {
  if (cachedView === next) return
  cachedView = next
  try {
    localStorage.setItem(STUDIO_PALETTE_VIEW_STORAGE_KEY, next)
  } catch {
    /* Storage is optional. */
  }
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
      <path d="M12.001 4.8c-3.2 0-5.2 1.6-6 4.8 1.2-1.6 2.6-2.2 4.2-1.8.913.228 1.565.89 2.288 1.624C13.666 10.618 15.027 12 18.001 12c3.2 0 5.2-1.6 6-4.8-1.2 1.6-2.6 2.2-4.2 1.8-.913-.228-1.565-.89-2.288-1.624C16.337 6.182 14.976 4.8 12.001 4.8zm-6 7.2c-3.2 0-5.2 1.6-6 4.8 1.2-1.6 2.6-2.2 4.2-1.8.913.228 1.565.89 2.288 1.624 1.177 1.194 2.538 2.576 5.512 2.576 3.2 0 5.2-1.6 6-4.8-1.2 1.6-2.6 2.2-4.2 1.8-.913-.228-1.565-.89-2.288-1.624C10.337 13.382 8.976 12 6.001 12z" />
    </svg>
  )
}

export function TailwindColorPicker({
  label,
  value,
  onSelect,
}: {
  label?: string
  value?: string
  onSelect: (swatch: TailwindSwatch) => void
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const view = useSyncExternalStore(subscribePaletteView, getPaletteView)
  const [hovered, setHovered] = useState<TailwindSwatch | null>(null)
  const searchRef = useRef<HTMLInputElement>(null)

  const active = useMemo(() => findTailwindMatch(value), [value])

  useEffect(() => {
    if (!open) return
    const id = requestAnimationFrame(() => {
      searchRef.current?.focus()
    })
    return () => cancelAnimationFrame(id)
  }, [open])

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
    setOpen(false)
    setQuery("")
    setHovered(null)
  }

  const triggerLabel = label
    ? `${label} Tailwind palette`
    : "Tailwind v4 palette"

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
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
            title={
              active
                ? `Tailwind v4 palette · ${active.name}`
                : "Tailwind v4 palette"
            }
          />
        }
      >
        <TailwindMark className="tw-mark" />
      </PopoverTrigger>
      <PopoverContent
        align="end"
        side="bottom"
        sideOffset={6}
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
