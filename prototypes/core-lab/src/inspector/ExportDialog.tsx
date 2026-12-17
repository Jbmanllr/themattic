import { useState } from "react";
import { ArrowUpRight, Check, ChevronRight, Copy, Download } from "lucide-react";
import { cn } from "cn";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Changes } from "../Changes";
import { ColorFiles } from "../ColorFiles";
import { Segments } from "../StudioControls";
import type { Mode, Theme } from "../editor";
import type { Plans } from "../colorTheme";
import type { Surface } from "../chroma";
import coverage from "../coverage.json";

const download = "themattic-core-0.1.0-proto.1.tgz";
const install =
  "pnpm add -D ./" +
  download +
  "\npnpm exec themattic sync --from stock --out src/components/ui\npnpm exec themattic sync --check";
const intro =
  '@import "tailwindcss";\n@import "tw-animate-css";\n@import "shadcn/tailwind.css";\n@import "@themattic/core";\n@import "./theme.css";';

const tabs = ["CSS", "Files", "Install", "Stock classes"] as const;
export type ExportTab = (typeof tabs)[number];

export function ExportDialog({
  open,
  onOpenChange,
  panel,
  onPanelChange,
  sheet,
  theme,
  plans,
  selectedZone,
  projectJson,
  hasColorOverrides,
  mode,
  onWarn,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  panel: ExportTab;
  onPanelChange: (panel: ExportTab) => void;
  sheet: string;
  theme: Theme;
  plans: Plans | null;
  selectedZone: Surface;
  projectJson: string;
  hasColorOverrides: boolean;
  mode: Mode;
  onWarn: (message: string) => void;
}) {
  const [copied, setCopied] = useState(false);

  const standaloneLink = (
    <a
      className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
      href={"/consumer.html?" + mode}
      target="_blank"
      rel="noopener noreferrer"
    >
      Standalone preview <ArrowUpRight data-icon="inline-end" />
    </a>
  );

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
        <Segments
          label="Export tools"
          items={[...tabs]}
          value={panel}
          onChange={(next) => {
            if (
              next === "CSS" ||
              next === "Files" ||
              next === "Install" ||
              next === "Stock classes"
            ) {
              onPanelChange(next);
            }
          }}
        />
        {panel === "CSS" ? (
          <>
            <p>Both modes · CSS custom properties only</p>
            <pre>{sheet}</pre>
            <DialogFooter>
              {standaloneLink}
              <Button
                variant="outline"
                size="sm"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(sheet);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1500);
                  } catch {
                    onWarn("Select the CSS to copy manually.");
                  }
                }}
              >
                {copied ? (
                  <Check data-icon="inline-start" />
                ) : (
                  <Copy data-icon="inline-start" />
                )}
                {copied ? "Copied" : "Copy CSS"}
              </Button>
              <a
                className={cn(buttonVariants({ size: "sm" }))}
                href={"data:text/css;charset=utf-8," + encodeURIComponent(sheet)}
                download="theme.css"
              >
                <Download data-icon="inline-start" /> theme.css
              </a>
            </DialogFooter>
          </>
        ) : panel === "Files" ? (
          <>
            <ColorFiles
              theme={theme}
              plans={plans}
              selected={selectedZone}
              project={projectJson}
              overrides={hasColorOverrides}
            />
            <DialogFooter>{standaloneLink}</DialogFooter>
          </>
        ) : panel === "Install" ? (
          <>
            <p>
              Use a separate stock/ folder for the supported shadcn Base Nova
              files. Keep existing @/components/ui imports and reserve the
              output directory for generated files.
            </p>
            <pre>{install}</pre>
            <p>
              Import these styles in order. Include the generated folder in
              Tailwind’s sources and load your chosen fonts.
            </p>
            <pre>{intro}</pre>
            <DialogFooter>
              {standaloneLink}
              <a
                className={cn(buttonVariants({ size: "sm" }))}
                href={"/" + download}
                download
              >
                <Download data-icon="inline-start" /> @themattic/core
              </a>
            </DialogFooter>
          </>
        ) : (
          <>
            <Changes />
            <Collapsible defaultOpen={false} className="sub-disclosure">
              <CollapsibleTrigger
                render={
                  <Button variant="ghost" size="sm" className="sub-trigger" />
                }
              >
                <ChevronRight data-icon="inline-start" />
                <span>
                  Adapter coverage · {Object.keys(coverage).length} adapted
                  files
                </span>
              </CollapsibleTrigger>
              <CollapsibleContent>
                <div className="sub-fields">
                  <p>
                    58 TSX files · {Object.keys(coverage).length} adapted ·{" "}
                    {Object.values(coverage).reduce((a, b) => a + b, 0)} class
                    lists
                  </p>
                  <pre>
                    {Object.entries(coverage)
                      .map(([k, n]) => k.padEnd(30) + n)
                      .join("\n")}
                  </pre>
                </div>
              </CollapsibleContent>
            </Collapsible>
            <DialogFooter>{standaloneLink}</DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
