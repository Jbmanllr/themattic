import { useCallback, useLayoutEffect, useRef, useState } from "react"
import { Toaster } from "sonner"
import { radiusRules } from "@/theme/radius"
import { fixedTrackRule, scale, spacingDefaults } from "@/theme/scale"
import { useThemeEditor } from "@/theme"
import { Picker, variants } from "./Picker"
import { initialPage, type Page } from "./Preview"
import { Studio } from "./Studio"
import { Inspector } from "./Inspector"
import { Focus } from "./Focus"

export type Editor = ReturnType<typeof useThemeEditor>
export type Workspace = {
  editor: Editor
  page: Page
  changePage: (page: Page) => void
}

const previewScope =
  ".demo-surface, body > [data-base-ui-portal]:has([data-demo])"
const themeScope = `${previewScope}, :root[data-follow-theme]`

const layouts = [Studio, Inspector, Focus]

function readVariant() {
  const value = Number(new URLSearchParams(location.search).get("v"))
  return Number.isInteger(value) && value >= 1 && value <= variants.length
    ? value - 1
    : 0
}

export function App() {
  const editor = useThemeEditor()
  const [page, changePage] = useState(initialPage)
  const [active, setActive] = useState(readVariant)
  const [revision, replay] = useState(0)
  const Layout = layouts[active]

  const select = useCallback((index: number) => {
    setActive(index)
    replay((n) => n + 1)
  }, [])

  useLayoutEffect(() => {
    const url = new URL(location.href)
    url.searchParams.set("v", String(active + 1))
    url.searchParams.set("p", page)
    history.replaceState(null, "", url)
  }, [active, page])

  useLayoutEffect(() => {
    const root = document.documentElement
    root.classList.toggle("dark", editor.mode === "dark")
    root.toggleAttribute("data-follow-theme", editor.settings.followTheme)
  }, [editor.mode, editor.settings.followTheme])

  // Base UI portals live outside the preview. Keep demo portals themed even
  // when the editor uses its own defaults. CSSOM keeps values out of selectors.
  const styles = useRef<{
    theme: CSSStyleDeclaration
    preview: CSSStyleDeclaration
  } | null>(null)
  useLayoutEffect(() => {
    const sheet = new CSSStyleSheet()
    sheet.replaceSync(
      `${themeScope} {}\n${previewScope} {}\n${radiusRules(themeScope)}\n${fixedTrackRule(previewScope)}`
    )
    styles.current = {
      theme: (sheet.cssRules[0] as CSSStyleRule).style,
      preview: (sheet.cssRules[1] as CSSStyleRule).style,
    }
    document.adoptedStyleSheets.push(sheet)
    return () => {
      document.adoptedStyleSheets = document.adoptedStyleSheets.filter(
        (s) => s !== sheet
      )
    }
  }, [])

  useLayoutEffect(() => {
    const { theme, preview } = styles.current!
    // Custom applies the original token inside the embedded document.
    const factor =
      page === "custom" ? 1 : parseFloat(editor.tokens[scale.key]) / 100
    preview.setProperty("--preview-scale", String(factor))
    for (const [name, value] of Object.entries(editor.tokens)) {
      if (name === scale.key) continue
      // Keep editor controls stable and color values monospaced while editing.
      const local =
        name === "spacing" ||
        Object.hasOwn(spacingDefaults, name) ||
        name === "font-mono"
      if (!local) theme.setProperty("--" + name, value)
      if (local || name.startsWith("radius"))
        preview.setProperty(
          "--" + name,
          /\drem$/.test(value) ? `calc(${value} * var(--preview-scale))` : value
        )
    }
  }, [editor.tokens, page])

  return (
    <>
      <main className="flex h-dvh flex-col overflow-hidden">
        {editor.recovery && (
          <p
            role="alert"
            className="shrink-0 border-b bg-muted px-4 py-2 text-sm"
          >
            {editor.recovery}
          </p>
        )}
        <Layout
          key={revision}
          editor={editor}
          page={page}
          changePage={changePage}
        />
      </main>
      <Picker active={active} select={select} />
      <Toaster
        theme={editor.mode}
        position="bottom-right"
        offset={{ bottom: 76 }}
        mobileOffset={{ bottom: 76 }}
      />
    </>
  )
}
