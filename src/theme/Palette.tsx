// Adapted from tweakcn color-preview (Apache-2.0) with responsive editing.
import { Copy, SquarePen } from "lucide-react"
import { Button } from "@/components/ui/button"
import { colorKeys, titleOf } from "./model"
import type { EditorProps } from "./useThemeEditor"
import { copyText } from "./clipboard"

const groups: [string, string[]][] = [
  [
    "Primary Theme Colors",
    ["background", "foreground", "primary", "primary-foreground"],
  ],
  [
    "Secondary & Accent Colors",
    ["secondary", "secondary-foreground", "accent", "accent-foreground"],
  ],
  [
    "UI Component Colors",
    [
      "card",
      "card-foreground",
      "popover",
      "popover-foreground",
      "muted",
      "muted-foreground",
    ],
  ],
  ["Utility & Form Colors", ["border", "input", "ring"]],
  ["Status & Feedback Colors", ["destructive", "destructive-foreground"]],
  [
    "Chart & Visualization Colors",
    colorKeys.filter((k) => k.startsWith("chart-")),
  ],
  [
    "Sidebar & Navigation Colors",
    colorKeys.filter((k) => k.startsWith("sidebar")),
  ],
]

export function Palette({
  editor,
  onEdit,
}: EditorProps & { onEdit: (name: string) => void }) {
  return (
    <div className="@container flex flex-col gap-6">
      {groups.map(([label, keys]) => (
        <section key={label} className="flex flex-col gap-3">
          <h3 className="text-sm font-semibold text-muted-foreground">
            {label}
          </h3>
          <div className="grid gap-3 @lg:grid-cols-2 @3xl:grid-cols-3 @5xl:grid-cols-4">
            {keys.map((key) => {
              const color = editor.tokens[key]
              const name = titleOf(key)
              return (
                <div
                  key={key}
                  className="group flex items-center gap-2 rounded-md p-1 hover:bg-muted/60"
                >
                  <Button
                    size="icon-lg"
                    variant="outline"
                    aria-label={"Edit " + name}
                    title={"Edit " + name}
                    onClick={() => onEdit(key)}
                    style={{ backgroundColor: color }}
                  />
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="text-sm leading-tight font-medium">
                      {name}
                    </span>
                    <span
                      className="truncate font-mono text-xs text-muted-foreground"
                      title={color}
                    >
                      {color}
                    </span>
                  </div>
                  <div className="flex flex-col transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 pointer-fine:opacity-0">
                    <Button
                      size="icon-xs"
                      variant="ghost"
                      aria-label={"Focus " + name}
                      title="Edit color"
                      onClick={() => onEdit(key)}
                    >
                      <SquarePen />
                    </Button>
                    <Button
                      size="icon-xs"
                      variant="ghost"
                      aria-label={"Copy " + name}
                      title="Copy color"
                      onClick={() => copyText(color)}
                    >
                      <Copy />
                    </Button>
                  </div>
                </div>
              )
            })}
          </div>
        </section>
      ))}
    </div>
  )
}
