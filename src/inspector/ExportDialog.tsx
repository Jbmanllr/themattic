import { Suspense, useMemo, useState } from "react"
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
import type {
  Draft,
  Mode,
  Surface,
  SurfacePlans,
  Theme,
  Tokens,
} from "@themattic/theme"
import {
  exportDtcgFiles,
  exportProjectFile,
  exportShadcnCss,
  exportThemeCss,
  type ExportColorFormat,
} from "@themattic/theme/export"
import { useClipboardCopy } from "../lib/clipboard"
import { createRetryableLazy, LazyErrorBoundary } from "../lib/lazy"
import { LazyChunkFallback } from "../shell/LazyChunkFallback"
import { CORE_QUICK_START_URL } from "../shell/LegalFooter"
import {
  getPresetExportGate,
  getResolvedExportGate,
  type CatalogReadiness,
} from "../shell/studioCatalogs"
import { ColorFiles } from "./ColorFiles"
import {
  DownloadLink,
  ExportColorFormatRow,
  ExportGateNotice,
} from "./ExportPrimitives"
import {
  buildActiveThemeFontSetup,
  cssImportOrder,
  installCommands,
} from "./exportSnippets"
import "./export-dialog.css"

const stockClassesTabLazy = createRetryableLazy(() =>
  import("./StockClassesTab").then((m) => ({ default: m.StockClassesTab }))
)
const StockClassesTab = stockClassesTabLazy.Component

const tabs = ["CSS", "Files", "Install", "Stock classes"] as const
type ExportTab = (typeof tabs)[number]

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
  draft,
  theme,
  activeTokens,
  plans,
  selectedZone,
  hasColorOverrides,
  mode,
  catalogReadiness,
  onWarn,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  draft: Draft
  theme: Theme
  activeTokens: Tokens
  plans: SurfacePlans | null
  selectedZone: Surface
  hasColorOverrides: boolean
  mode: Mode
  catalogReadiness: CatalogReadiness
  onWarn: (message: string) => void
}) {
  const [panel, setPanel] = useState<ExportTab>("CSS")
  const [colorFormat, setColorFormat] = useState<ExportColorFormat>("oklch")
  const [surfaceOverride, setSurfaceOverride] = useState<{
    base: Surface
    value: Surface
  } | null>(null)
  const exportSurface =
    surfaceOverride?.base === selectedZone
      ? surfaceOverride.value
      : selectedZone
  const { copied: copiedCss, copy: copyCss } = useClipboardCopy()

  const resolvedGate = useMemo(
    () => getResolvedExportGate(catalogReadiness),
    [catalogReadiness]
  )
  const presetGate = useMemo(
    () => getPresetExportGate(catalogReadiness),
    [catalogReadiness]
  )

  const themeCss = useMemo(
    () =>
      panel === "CSS" && resolvedGate.kind === "ready"
        ? exportThemeCss({ theme, format: colorFormat })
        : null,
    [panel, resolvedGate.kind, theme, colorFormat]
  )

  const projectJson = useMemo(
    () => (panel === "Files" ? exportProjectFile(draft) : ""),
    [panel, draft]
  )

  const shadcnCss = useMemo(
    () =>
      panel === "Files" && resolvedGate.kind === "ready"
        ? exportShadcnCss({
            theme,
            plans,
            format: colorFormat,
            surface: exportSurface,
          })
        : null,
    [panel, resolvedGate.kind, theme, plans, colorFormat, exportSurface]
  )

  const dtcg = useMemo(
    () =>
      panel === "Files" && resolvedGate.kind === "ready"
        ? exportDtcgFiles(plans)
        : null,
    [panel, resolvedGate.kind, plans]
  )

  const fontSetup = useMemo(
    () =>
      panel === "Install" && presetGate.kind === "ready"
        ? buildActiveThemeFontSetup(activeTokens)
        : null,
    [panel, presetGate.kind, activeTokens]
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
            const matched = tabs.find((tab) => tab === next)
            if (matched) setPanel(matched)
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
            {resolvedGate.kind !== "ready" ? (
              <ExportGateNotice gate={resolvedGate} />
            ) : (
              themeCss && (
                <>
                  <ExportColorFormatRow
                    label="CSS color format"
                    value={colorFormat}
                    onChange={setColorFormat}
                    gamutMappedCount={themeCss.gamutMappedCount}
                  />
                  <p>Both modes · CSS custom properties only</p>
                  <pre className="export-css-preview">{themeCss.content}</pre>
                  <DialogFooter>
                    <span className="sr-only" aria-live="polite">
                      {copiedCss ? "Copied CSS to clipboard." : ""}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      type="button"
                      onClick={() =>
                        void copyCss(themeCss.content, () =>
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
                      file={themeCss.file}
                      data={themeCss.content}
                      variant="default"
                    />
                  </DialogFooter>
                </>
              )
            )}
          </TabsContent>

          <TabsContent value="Files" className="export-tab-panel">
            {panel === "Files" && (
              <ColorFiles
                shadcnCss={shadcnCss}
                dtcg={dtcg}
                hasPlans={Boolean(plans)}
                surface={exportSurface}
                onSurfaceChange={(next) =>
                  setSurfaceOverride({ base: selectedZone, value: next })
                }
                project={projectJson}
                overrides={hasColorOverrides}
                colorFormat={colorFormat}
                onColorFormatChange={setColorFormat}
                resolvedGate={resolvedGate}
              />
            )}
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
            {presetGate.kind !== "ready" ? (
              <div className="install-block">
                <div className="install-block-head">
                  <b>3. Active theme fonts</b>
                </div>
                <ExportGateNotice gate={presetGate} />
              </div>
            ) : (
              fontSetup && (
                <CopyableBlock
                  title="3. Active theme fonts"
                  note={fontSetup.note}
                  code={fontSetup.snippet}
                  copyLabel="Copy active theme font setup"
                  onWarn={onWarn}
                />
              )
            )}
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
              <a
                className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
                href={CORE_QUICK_START_URL}
                target="_blank"
                rel="noopener noreferrer"
              >
                Core setup docs <ArrowUpRight data-icon="inline-end" />
              </a>
            </DialogFooter>
          </TabsContent>

          <TabsContent value="Stock classes" className="export-tab-panel">
            {panel === "Stock classes" && (
              <LazyErrorBoundary
                onError={() => {
                  stockClassesTabLazy.reset()
                }}
                onRetry={() => {
                  stockClassesTabLazy.reset()
                }}
                fallback={({ retry }) => (
                  <LazyChunkFallback
                    label="stock class transforms"
                    onRetry={retry}
                  />
                )}
              >
                <Suspense fallback={<p>Loading stock class transforms…</p>}>
                  <StockClassesTab />
                </Suspense>
              </LazyErrorBoundary>
            )}
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  )
}
