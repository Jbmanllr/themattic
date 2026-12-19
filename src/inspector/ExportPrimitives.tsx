import { Download } from "lucide-react"
import { cn } from "cn"
import { buttonVariants } from "@/components/ui/button"
import { Segments } from "../Segments"
import {
  EXPORT_COLOR_FORMAT_ITEMS,
  EXPORT_COLOR_FORMAT_LABELS,
  parseExportColorFormatLabel,
  type ExportColorFormat,
} from "../exportColorFormat"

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
