import { useEffect } from "react"
import { ArrowUpRight, Check } from "lucide-react"
import { Button } from "@/components/ui/button"
import type { Mode, Theme } from "@themattic/theme"
import { Artwork } from "./collectionCovers"
import collection from "./generated/collection.json"
import type { CollectionThemeName } from "./shell/themeResolution"
import { loadAllDisplayFonts } from "./themeFonts"
import "./collection.css"

export function Collection({
  mode,
  current,
  onPick,
  themes,
  featured,
  originals,
  page,
}: {
  mode: Mode
  current: string
  onPick: (name: string) => void
  themes: Readonly<Record<string, Theme>>
  featured: readonly CollectionThemeName[]
  originals: readonly string[]
  page: string
}) {
  useEffect(() => {
    void loadAllDisplayFonts()
  }, [])

  return (
    <section className="collection" aria-label="Theme collection">
      <div className="shelf">
        <h1>Theme collection</h1>
        <p>
          Choose a theme to see it in {page}. Switch between light and dark
          above.
        </p>
        <div className="covers">
          {featured.map((name) => {
            const theme = themes[name]
            if (!theme) return null
            const { light, dark } = theme
            const ink = { ...light, ...(mode === "dark" ? dark : {}) }
            const face = ink["tm-heading-font"]
              .replace("var(--font-sans)", ink["font-sans"])
              .replace("var(--font-serif)", ink["font-serif"])
            const { style, intent } = collection[name]
            return (
              <Button
                key={name}
                variant="ghost"
                className="cover"
                onClick={() => onPick(name)}
                aria-label={"Apply " + name + " · " + style}
                aria-description={intent}
                aria-current={name === current ? "true" : undefined}
              >
                <svg
                  viewBox="0 0 408 192"
                  aria-hidden="true"
                  className="art"
                  style={{ fontFamily: face }}
                >
                  <Artwork name={name} ink={ink} mode={mode} />
                </svg>
                <span className="caption">
                  <span>{style}</span>
                  <span aria-hidden className="inks">
                    {[
                      "background",
                      "primary",
                      "chart-2",
                      "chart-3",
                      "foreground",
                    ].map((key) => (
                      <i key={key} style={{ background: ink[key] }} />
                    ))}
                  </span>
                  {current === name ? <Check /> : <ArrowUpRight />}
                </span>
              </Button>
            )
          })}
        </div>
        <div className="other-themes">
          {originals.map((name) => (
            <Button
              size="sm"
              key={name}
              variant={name === current ? "secondary" : "ghost"}
              aria-current={name === current ? "true" : undefined}
              onClick={() => onPick(name)}
            >
              {name}
            </Button>
          ))}
        </div>
        <footer className="studio-legal-footer shelf-footer">
          <a href="/NOTICE" target="_blank" rel="noopener noreferrer">
            Licenses &amp; Notices
          </a>
          <span aria-hidden="true">·</span>
          <a href="/dependencies.md" target="_blank" rel="noopener noreferrer">
            Dependencies
          </a>
        </footer>
      </div>
    </section>
  )
}
