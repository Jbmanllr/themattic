import { Download } from "lucide-react"
import { cn } from "cn"
import { Button, buttonVariants } from "@/components/ui/button"
import {
  EXPORT_COLOR_FORMATS,
  type ExportColorFormat,
} from "@themattic/theme/export"
import { Segments } from "../Segments"

const EXPORT_COLOR_FORMAT_LABELS = {
  oklch: "OKLCH",
  hex: "HEX",
  hsl: "HSL",
  rgb: "RGB",
} as const satisfies Record<ExportColorFormat, string>

type ExportColorFormatLabel =
  (typeof EXPORT_COLOR_FORMAT_LABELS)[ExportColorFormat]

const EXPORT_COLOR_FORMAT_ITEMS: readonly ExportColorFormatLabel[] =
  EXPORT_COLOR_FORMATS.map((fmt) => EXPORT_COLOR_FORMAT_LABELS[fmt])

function parseExportColorFormatLabel(
  label: string
): ExportColorFormat | undefined {
  return EXPORT_COLOR_FORMATS.find(
    (fmt) => EXPORT_COLOR_FORMAT_LABELS[fmt] === label
  )
}

export type ExportCatalogStatus = "idle" | "loading" | "ready" | "error"

export type ExportCatalogReadiness = {
  readonly presetsStatus: ExportCatalogStatus
  readonly palettesStatus: ExportCatalogStatus
  readonly activePresetReady: boolean
  readonly activePaletteReady: boolean
  readonly isResolvedReady: boolean
  readonly onRetryPresets: () => void
  readonly onRetryPalettes: () => void
  readonly onRetryAll: () => void
}

export type ExportGateState =
  | { readonly kind: "ready" }
  | { readonly kind: "loading"; readonly message: string }
  | {
      readonly kind: "error"
      readonly message: string
      readonly onRetry: () => void
    }

export function getResolvedExportGate(
  readiness: ExportCatalogReadiness
): ExportGateState {
  if (readiness.isResolvedReady) return { kind: "ready" }
  const presetBlocked = !readiness.activePresetReady
  const paletteBlocked = !readiness.activePaletteReady
  const presetErrored = presetBlocked && readiness.presetsStatus === "error"
  const paletteErrored = paletteBlocked && readiness.palettesStatus === "error"

  if (presetErrored && paletteErrored) {
    return {
      kind: "error",
      message:
        "Failed to load the Preset and Palette catalogs. Retry to enable this export.",
      onRetry: readiness.onRetryAll,
    }
  }
  if (presetErrored) {
    return {
      kind: "error",
      message:
        "Failed to load the Preset catalog. Retry to enable this export.",
      onRetry: readiness.onRetryPresets,
    }
  }
  if (paletteErrored) {
    return {
      kind: "error",
      message:
        "Failed to load the Palette catalog. Retry to enable this export.",
      onRetry: readiness.onRetryPalettes,
    }
  }
  if (presetBlocked && paletteBlocked) {
    return {
      kind: "loading",
      message: "Loading active Preset and Palette…",
    }
  }
  if (presetBlocked) {
    return {
      kind: "loading",
      message: "Loading active Preset…",
    }
  }
  return {
    kind: "loading",
    message: "Loading active Palette…",
  }
}

export function getPresetExportGate(
  readiness: ExportCatalogReadiness
): ExportGateState {
  if (readiness.activePresetReady) return { kind: "ready" }
  if (readiness.presetsStatus === "error") {
    return {
      kind: "error",
      message:
        "Failed to load the Preset catalog. Retry to view active theme font setup.",
      onRetry: readiness.onRetryPresets,
    }
  }
  return {
    kind: "loading",
    message: "Loading active Preset…",
  }
}

export function ExportGateNotice({
  gate,
}: {
  gate: Exclude<ExportGateState, { readonly kind: "ready" }>
}) {
  if (gate.kind === "loading") {
    return (
      <div className="export-gate export-gate-loading" role="status">
        <span>{gate.message}</span>
      </div>
    )
  }
  return (
    <div className="export-gate export-gate-error" role="alert">
      <span>{gate.message}</span>
      <Button variant="outline" size="xs" type="button" onClick={gate.onRetry}>
        Retry
      </Button>
    </div>
  )
}

export function ExportColorFormatRow({
  label,
  value,
  onChange,
  gamutMappedCount,
}: {
  label: string
  value: ExportColorFormat
  onChange: (next: ExportColorFormat) => void
  gamutMappedCount: number
}) {
  return (
    <div className="export-format-row">
      <span className="export-format-label">Color format</span>
      <Segments
        label={label}
        items={EXPORT_COLOR_FORMAT_ITEMS}
        value={EXPORT_COLOR_FORMAT_LABELS[value]}
        onChange={(nextLabel) => {
          const next = parseExportColorFormatLabel(nextLabel)
          if (next) onChange(next)
        }}
      />
      {gamutMappedCount > 0 && (
        <span className="gamut-badge" role="status">
          Gamut-mapped to sRGB ({gamutMappedCount})
        </span>
      )}
    </div>
  )
}

export function DownloadLink({
  file,
  data,
  variant = "outline",
}: {
  file: string
  data: string
  variant?: "default" | "outline"
}) {
  const mime = file.endsWith(".json") ? "application/json" : "text/css"
  return (
    <a
      className={cn(buttonVariants({ size: "sm", variant }))}
      href={`data:${mime};charset=utf-8,${encodeURIComponent(data)}`}
      download={file}
    >
      <Download data-icon="inline-start" />
      {file}
    </a>
  )
}
