import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { ArrowUpRight, Check, ChevronRight, Copy, Download } from "lucide-react"
import { cn } from "cn"
import { Button, buttonVariants } from "@/components/ui/button"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Changes } from "../Changes"
import { ColorFiles } from "../ColorFiles"
import { Segments } from "../StudioControls"
import {
  EXPORT_COLOR_FORMAT_ITEMS,
  EXPORT_COLOR_FORMAT_LABELS,
  formatThemeColors,
  parseExportColorFormatLabel,
  type ExportColorFormat,
} from "../exportColorFormat"
import { deriveFontInstallHints } from "../fontHints"
import {
  serializeThemeCss,
  type Mode,
  type Plans,
  type Surface,
  type Theme,
  type Tokens,
} from "@themattic/theme"
import rules from "@themattic/core/rules.json"
import "./inspector-dialogs.css"

const coverageEntries = Object.entries(rules.files)
  .map(([file, list]) => ({ file, count: list.length }))
  .sort((a, b) => a.file.localeCompare(b.file))
const totalStockFiles = Object.keys(rules.upstream.components).length
const adaptedFileCount = coverageEntries.length
const passThroughCount = Math.max(0, totalStockFiles - adaptedFileCount)
const totalClassLists = coverageEntries.reduce((sum, r) => sum + r.count, 0)

const installCommands = [
  "pnpm add -D @themattic/core",
  "pnpm exec themattic sync --from stock --out src/components/ui",
  "pnpm exec themattic sync --check",
].join("\n")

const cssImportOrder = [
  '@import "tailwindcss";',
  '@source not "../stock";',
  '@import "tw-animate-css";',
  '@import "shadcn/tailwind.css";',
  '@import "@themattic/core";',
  '@import "./theme.css";',
].join("\n")

const tabs = ["CSS", "Files", "Install", "Stock classes"] as const
export type ExportTab = (typeof tabs)[number]

function useClipboardCopy(onWarn: (message: string) => void) {
  const [copied, setCopied] = useState(false)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) clearTimeout(timerRef.current)
    }
  }, [])

  const copy = useCallback(
    async (text: string, fallbackMessage: string) => {
      try {
        await navigator.clipboard.writeText(text)
        setCopied(true)
        if (timerRef.current !== null) clearTimeout(timerRef.current)
        timerRef.current = setTimeout(() => {
          timerRef.current = null
          setCopied(false)
        }, 1500)
      } catch {
        onWarn(fallbackMessage)
      }
    },
    [onWarn]
  )

  return { copied, copy }
}

function CopyableBlock({
  title,
  note,
  code,
  copyLabel,
  onWarn,
}: {
  title: string
  note?: string
  code: string
  copyLabel: string
  onWarn: (message: string) => void
}) {
  const { copied, copy } = useClipboardCopy(onWarn)

  return (
    <div className="install-block">
      <div className="install-block-head">
        <b>{title}</b>
        <Button
          variant="outline"
          size="xs"
          type="button"
          aria-label={copyLabel}
          onClick={() =>
            void copy(code, "Select the code block to copy manually.")
          }
        >
          {copied ? (
            <Check data-icon="inline-start" />
          ) : (
            <Copy data-icon="inline-start" />
          )}
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>
      {note && <p>{note}</p>}
      <pre>{code}</pre>
      <span className="sr-only" aria-live="polite">
        {copied ? `${title} copied to clipboard.` : ""}
      </span>
    </div>
  )
}

export function ExportDialog({
  open,
  onOpenChange,
  panel,
  onPanelChange,
  theme,
  activeTokens,
  plans,
  selectedZone,
  projectJson,
  hasColorOverrides,
  mode,
  onWarn,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  panel: ExportTab
  onPanelChange: (panel: ExportTab) => void
  theme: Theme
  activeTokens: Tokens
  plans: Plans | null
  selectedZone: Surface
  projectJson: string
  hasColorOverrides: boolean
  mode: Mode
  onWarn: (message: string) => void
}) {
  const [colorFormat, setColorFormat] = useState<ExportColorFormat>("oklch")
  const { copied: copiedCss, copy: copyCss } = useClipboardCopy(onWarn)

  const formattedCss = useMemo(() => {
    const converted = formatThemeColors(theme, colorFormat)
    return {
      sheet: serializeThemeCss(converted.theme),
      gamutMappedCount: converted.gamutMappedCount,
    }
  }, [theme, colorFormat])

  const fontHints = useMemo(
    () => deriveFontInstallHints(activeTokens),
    [activeTokens]
  )

  const fontSnippet = useMemo(() => {
    if (fontHints.systemOnly) {
      return "/* Active theme uses system fonts only — no @fontsource packages needed. */"
    }
    const parts: string[] = []
    if (fontHints.installCommand) {
      parts.push(fontHints.installCommand)
    }
    if (fontHints.cssImports) {
      parts.push(fontHints.cssImports)
    }
    if (fontHints.unlistedFamilies.length > 0) {
      parts.push(
        `/* Load custom/commercial fonts separately: ${fontHints.unlistedFamilies.join(", ")} */`
      )
    }
    return parts.join("\n\n")
  }, [fontHints])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="export-panel">
        <DialogHeader>
          <DialogTitle>Export &amp; tools</DialogTitle>
          <DialogDescription className="sr-only">
            Export CSS, download files, install @themattic/core, or inspect
            stock class changes.
          </DialogDescription>
        </DialogHeader>

        <Tabs
          value={panel}
          onValueChange={(next) => {
            if (
              next === "CSS" ||
              next === "Files" ||
              next === "Install" ||
              next === "Stock classes"
            ) {
              onPanelChange(next)
            }
          }}
          className="export-tabs"
        >
          <TabsList
            activateOnFocus
            aria-label="Export tools"
            className="export-tabs-list"
          >
            {tabs.map((tab) => (
              <TabsTrigger key={tab} value={tab} className="export-tab-trigger">
                {tab}
              </TabsTrigger>
            ))}
          </TabsList>

          <TabsContent value="CSS" className="export-tab-panel">
            <div className="export-format-row">
              <span className="export-format-label">Color format</span>
              <Segments
                label="CSS color format"
                items={EXPORT_COLOR_FORMAT_ITEMS}
                value={EXPORT_COLOR_FORMAT_LABELS[colorFormat]}
                onChange={(label) => {
                  const next = parseExportColorFormatLabel(label)
                  if (next) setColorFormat(next)
                }}
              />
              {formattedCss.gamutMappedCount > 0 && (
                <span className="gamut-badge" role="status">
                  Gamut-mapped to sRGB ({formattedCss.gamutMappedCount})
                </span>
              )}
            </div>
            <p>Both modes · CSS custom properties only</p>
            <pre className="export-css-preview">{formattedCss.sheet}</pre>
            <DialogFooter>
              <span className="sr-only" aria-live="polite">
                {copiedCss ? "Copied CSS to clipboard." : ""}
              </span>
              <Button
                variant="outline"
                size="sm"
                type="button"
                onClick={() =>
                  void copyCss(
                    formattedCss.sheet,
                    "Select the CSS to copy manually."
                  )
                }
              >
                {copiedCss ? (
                  <Check data-icon="inline-start" />
                ) : (
                  <Copy data-icon="inline-start" />
                )}
                {copiedCss ? "Copied" : "Copy CSS"}
              </Button>
              <a
                className={cn(buttonVariants({ size: "sm" }))}
                href={
                  "data:text/css;charset=utf-8," +
                  encodeURIComponent(formattedCss.sheet)
                }
                download="theme.css"
              >
                <Download data-icon="inline-start" /> theme.css
              </a>
            </DialogFooter>
          </TabsContent>

          <TabsContent value="Files" className="export-tab-panel">
            <ColorFiles
              theme={theme}
              plans={plans}
              selected={selectedZone}
              project={projectJson}
              overrides={hasColorOverrides}
              colorFormat={colorFormat}
              onColorFormatChange={setColorFormat}
            />
          </TabsContent>

          <TabsContent value="Install" className="export-tab-panel">
            <CopyableBlock
              title="1. Install & sync Core"
              note="Keep unmodified shadcn/ui Base Nova Stock components in stock/ and reserve src/components/ui for generated Synced adapters. For a one-off run without a devDependency, use npx @themattic/core sync --from stock --out src/components/ui."
              code={installCommands}
              copyLabel="Copy install and sync commands"
              onWarn={onWarn}
            />
            <CopyableBlock
              title="2. Canonical CSS import order"
              note="Import stylesheet layers in this exact order. Include your generated UI folder in Tailwind’s @source scan and exclude unmodified stock/ files with @source not."
              code={cssImportOrder}
              copyLabel="Copy canonical CSS imports"
              onWarn={onWarn}
            />
            <CopyableBlock
              title="3. Active theme fonts"
              note={
                fontHints.systemOnly
                  ? "This theme uses system fonts only — no external font package is required."
                  : fontHints.unlistedFamilies.length > 0
                    ? `Commercial, custom, or unlisted font families detected (${fontHints.unlistedFamilies.join(", ")}): load those families from your own font host or license.`
                    : `@themattic/core ships zero font binaries. Install and import these @fontsource packages for the active theme (${fontHints.packages.map((p) => p.family).join(", ")}).`
              }
              code={fontSnippet}
              copyLabel="Copy active theme font setup"
              onWarn={onWarn}
            />
            <DialogFooter className="install-footer">
              <a
                className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
                href={"/consumer.html?" + mode}
                target="_blank"
                rel="noopener noreferrer"
              >
                Standalone Core demo (Linear){" "}
                <ArrowUpRight data-icon="inline-end" />
              </a>
            </DialogFooter>
          </TabsContent>

          <TabsContent value="Stock classes" className="export-tab-panel">
            <Changes />
            <Collapsible defaultOpen={false} className="sub-disclosure">
              <CollapsibleTrigger
                render={
                  <Button variant="ghost" size="sm" className="sub-trigger" />
                }
              >
                <ChevronRight data-icon="inline-start" />
                <span>Adapter coverage · {adaptedFileCount} adapted files</span>
              </CollapsibleTrigger>
              <CollapsibleContent>
                <div className="sub-fields">
                  <p>
                    {totalStockFiles} Stock components · {adaptedFileCount}{" "}
                    adapted ({totalClassLists} class lists) · {passThroughCount}{" "}
                    pass-through
                  </p>
                  <div className="coverage-table-wrap">
                    <Table aria-label="Adapter coverage">
                      <TableHeader>
                        <TableRow>
                          <TableHead scope="col">Stock component</TableHead>
                          <TableHead scope="col" className="text-right">
                            Adapted class lists
                          </TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {coverageEntries.map((entry) => (
                          <TableRow key={entry.file}>
                            <TableCell>
                              <code>{entry.file}</code>
                            </TableCell>
                            <TableCell className="text-right">
                              <code>{entry.count}</code>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              </CollapsibleContent>
            </Collapsible>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  )
}
