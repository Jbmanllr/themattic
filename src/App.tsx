import { useCallback, useLayoutEffect, useRef, useState } from "react"
import { Toaster } from "sonner"
import { radiusRules } from "@/theme/radius"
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
    document.documentElement.classList.toggle("dark", editor.mode === "dark")
  }, [editor.mode])

  // Base UI moves menus and dialogs outside the preview. Target only the
  // portals marked by demos. Use CSSOM so values can't create new rules.
  const preview = useRef<CSSStyleDeclaration | null>(null)
  useLayoutEffect(() => {
    const sheet = new CSSStyleSheet()
    sheet.replaceSync(`${previewScope} {}\n${radiusRules(previewScope)}`)
    preview.current = (sheet.cssRules[0] as CSSStyleRule).style
    document.adoptedStyleSheets.push(sheet)
    return () => {
      document.adoptedStyleSheets = document.adoptedStyleSheets.filter(
        (s) => s !== sheet
      )
    }
  }, [])

  useLayoutEffect(() => {
    for (const [name, value] of Object.entries(editor.tokens)) {
      preview.current!.setProperty("--" + name, value)
    }
  }, [editor.tokens])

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
