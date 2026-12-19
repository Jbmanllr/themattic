import { useMemo, useState } from "react"
import { ArrowUpRight, Check, Copy } from "lucide-react"
import { cn } from "cn"
import { Button, buttonVariants } from "@/components/ui/button"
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
import { formatThemeColors, type ExportColorFormat } from "../exportColorFormat"
import { useClipboardCopy } from "../lib/clipboard"
import { DownloadLink, ExportColorFormatRow } from "./ExportPrimitives"
import { StudioSubsection } from "./StudioField"
import {
  adapterCoverageStats,
  buildActiveThemeFontSetup,
  cssImportOrder,
  installCommands,
} from "./exportSnippets"
import {
  serializeConsumerThemeCss,
  type Mode,
  type Plans,
  type Surface,
  type Theme,
  type Tokens,
} from "@themattic/theme"
import "./inspector-dialogs.css"

const {
  entries: coverageEntries,
  totalStockFiles,
  adaptedFileCount,
  passThroughCount,
  totalClassLists,
} = adapterCoverageStats

const tabs = ["CSS", "Files", "Install", "Stock classes"] as const
export type ExportTab = (typeof tabs)[number]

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
  const { copied, copy } = useClipboardCopy()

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
            void copy(code, () =>
              onWarn("Select the code block to copy manually.")
            )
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
  const { copied: copiedCss, copy: copyCss } = useClipboardCopy()

  const formattedCss = useMemo(() => {
    const converted = formatThemeColors(theme, colorFormat)
    return {
      sheet: serializeConsumerThemeCss(converted.theme),
      gamutMappedCount: converted.gamutMappedCount,
    }
  }, [theme, colorFormat])

  const fontSetup = useMemo(
    () => buildActiveThemeFontSetup(activeTokens),
    [activeTokens]
  )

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
            <ExportColorFormatRow
              label="CSS color format"
              value={colorFormat}
              onChange={setColorFormat}
              gamutMappedCount={formattedCss.gamutMappedCount}
            />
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
                  void copyCss(formattedCss.sheet, () =>
                    onWarn("Select the CSS to copy manually.")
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
              <DownloadLink
                file="theme.css"
                data={formattedCss.sheet}
                variant="default"
              />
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
              note={fontSetup.note}
              code={fontSetup.snippet}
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
            <StudioSubsection
              title={`Adapter coverage · ${adaptedFileCount} adapted files`}
            >
              <p>
                {totalStockFiles} Stock components · {adaptedFileCount} adapted
                ({totalClassLists} class lists) · {passThroughCount}{" "}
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
            </StudioSubsection>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  )
}
