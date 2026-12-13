import { useState, type MouseEvent, type ReactNode } from "react"
import { createPortal } from "react-dom"
import { MousePointer2 } from "lucide-react"
import { isColor, type Tokens } from "@/theme/model"
import { cn } from "@/lib/utils"

function inspect(element: Element, root: Element) {
  const tokens = new Set<string>()
  let box = element
  for (
    let node: Element | null = element;
    node && root.contains(node);
    node = node.parentElement
  ) {
    for (const name of node.classList) {
      const match = name.match(
        /^(?:bg|text|border|fill|stroke|ring|from|to)-([\w-]+)/
      )
      if (match && isColor(match[1])) tokens.add(match[1])
    }
    for (const property of ["fill", "stroke", "style"]) {
      const value = node.getAttribute(property) ?? ""
      for (const [, name] of value.matchAll(/var\(--([\w-]+)\)/g)) {
        if (isColor(name)) tokens.add(name)
      }
    }
    if (tokens.size) {
      box = node
      break
    }
  }
  return {
    rect: box.getBoundingClientRect(),
    names: tokens.size ? Array.from(tokens) : ["background", "foreground"],
  }
}

type Props = {
  enabled: boolean
  tokens: Tokens
  edit: (token: string) => void
  children: ReactNode
}

export function TokenInspector({ enabled, tokens, edit, children }: Props) {
  const [selection, select] = useState<ReturnType<typeof inspect> | null>(null)

  function onClick(event: MouseEvent<HTMLDivElement>) {
    if (
      !(event.target instanceof Element) ||
      !event.currentTarget.contains(event.target)
    )
      return
    event.preventDefault()
    event.stopPropagation()
    edit(inspect(event.target, event.currentTarget).names[0])
    select(null)
  }

  return (
    <div
      className={cn(
        "min-h-0 flex-1 overflow-hidden",
        enabled && "cursor-crosshair **:cursor-crosshair"
      )}
      onPointerOver={
        enabled
          ? (event) => {
              if (
                event.target instanceof Element &&
                event.currentTarget.contains(event.target)
              )
                select(inspect(event.target, event.currentTarget))
            }
          : undefined
      }
      onPointerLeave={() => select(null)}
      onScrollCapture={() => select(null)}
      onPointerDownCapture={
        enabled
          ? (event) => {
              if (event.currentTarget.contains(event.target as Node)) {
                event.stopPropagation()
                event.preventDefault()
              }
            }
          : undefined
      }
      onClickCapture={enabled ? onClick : undefined}
    >
      {children}
      {enabled &&
        selection &&
        createPortal(
          <div className="pointer-events-none fixed inset-0 z-30">
            <div
              className="absolute rounded-sm ring-2 ring-ring"
              style={{
                top: selection.rect.top,
                left: selection.rect.left,
                width: selection.rect.width,
                height: selection.rect.height,
              }}
            />
            <div
              className="absolute flex w-64 flex-col gap-1.5 rounded-lg border bg-popover p-3 text-xs text-popover-foreground shadow-lg"
              style={{
                top:
                  selection.rect.top > 160
                    ? selection.rect.top - 8
                    : Math.min(selection.rect.bottom + 8, innerHeight - 160),
                transform:
                  selection.rect.top > 160 ? "translateY(-100%)" : undefined,
                left: Math.max(
                  8,
                  Math.min(innerWidth - 264, selection.rect.left)
                ),
              }}
            >
              <div className="flex items-center gap-1.5 text-muted-foreground">
                <MousePointer2 className="size-3" /> Click to edit --
                {selection.names[0]}
              </div>
              {selection.names.slice(0, 3).map((name) => (
                <div key={name} className="flex items-center gap-2">
                  <span
                    className="size-4 shrink-0 rounded-sm border"
                    style={{ backgroundColor: tokens[name] }}
                  />
                  <span>{name}</span>
                  <code className="truncate text-muted-foreground">
                    {tokens[name]}
                  </code>
                </div>
              ))}
            </div>
          </div>,
          document.body
        )}
    </div>
  )
}
