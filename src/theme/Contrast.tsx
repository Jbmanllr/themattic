import { useState } from "react"
import { Contrast as ContrastIcon, Check, TriangleAlert } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Toggle } from "@/components/ui/toggle"
import { ScrollArea } from "@/components/ui/scroll-area"
import { contrastResults, titleOf } from "./model"
import type { EditorProps } from "./useThemeEditor"

export function Contrast({ editor }: EditorProps) {
  const [open, setOpen] = useState(false)
  const [issuesOnly, setIssuesOnly] = useState(false)
  const pairs = contrastResults(editor.tokens, editor.mode)
  const issues = pairs.filter((p) => p.ratio < 4.5)
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            aria-label="Check contrast"
            title="Check contrast"
          />
        }
      >
        <ContrastIcon />
      </DialogTrigger>
      <DialogContent>
        <DialogHeader className="pe-8">
          <DialogTitle>Contrast checker</DialogTitle>
          <DialogDescription>
            Normal text needs a 4.5∶1 contrast ratio for WCAG AA. Choose a pair
            to edit its foreground.
          </DialogDescription>
        </DialogHeader>
        <div className="flex items-center justify-between">
          <span className="text-sm">{titleOf(editor.mode)} mode</span>
          <Toggle
            size="sm"
            variant="outline"
            pressed={issuesOnly}
            onPressedChange={setIssuesOnly}
          >
            Issues only ({issues.length})
          </Toggle>
        </div>
        <ScrollArea className="h-[min(50dvh,26rem)]">
          <div className="flex flex-col gap-1 pr-2">
            {issuesOnly && !issues.length && (
              <div className="py-2 text-sm">All pairs pass.</div>
            )}
            {(issuesOnly ? issues : pairs).map(
              ({ label, background, foreground, fgKey, ratio }) => (
                <Button
                  variant="ghost"
                  size="lg"
                  className="w-full justify-start"
                  key={label}
                  onClick={() => {
                    setOpen(false)
                    editor.focusColor(fgKey)
                  }}
                >
                  <span
                    className="rounded border px-1.5"
                    style={{
                      backgroundColor: background,
                      color: foreground,
                    }}
                  >
                    Aa
                  </span>
                  <span className="truncate">{label}</span>
                  <span className="ml-auto font-mono text-xs">
                    {(Math.floor(ratio * 100) / 100).toFixed(2)}∶1
                  </span>
                  {ratio < 4.5 ? (
                    <TriangleAlert
                      data-icon="inline-end"
                      aria-label="Fail"
                      className="text-destructive"
                    />
                  ) : (
                    <Check data-icon="inline-end" aria-label="Pass" />
                  )}
                </Button>
              )
            )}
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  )
}
