import { useMemo, useState } from "react"
import { Download } from "lucide-react"
import { cn } from "cn"
import { buttonVariants } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Picker } from "./Picker"
import { Segments } from "./StudioControls"
import { css, type Theme } from "./editor"
import {
  EXPORT_COLOR_FORMATS,
  EXPORT_COLOR_FORMAT_LABELS,
  formatThemeColors,
  type ExportColorFormat,
} from "./exportColorFormat"
import {
  checks,
  clipped,
  dtcg,
  fitSrgb,
  flatten,
  matrix,
  roles,
  surfaces,
  zones,
  type Plans,
  type Surface,
} from "@themattic/theme"

function FileLink({ file, data }: { file: string; data: string }) {
  const mime = file.endsWith(".json") ? "application/json" : "text/css"
  return (
    <a
      className={cn(buttonVariants({ size: "sm", variant: "outline" }))}
      href={"data:" + mime + ";charset=utf-8," + encodeURIComponent(data)}
      download={file}
    >
      <Download data-icon="inline-start" />
      {file}
    </a>
  )
}

const formatItems = EXPORT_COLOR_FORMATS.map(
  (fmt) => EXPORT_COLOR_FORMAT_LABELS[fmt]
)

function parseFormatLabel(label: string): ExportColorFormat | undefined {
  return EXPORT_COLOR_FORMATS.find(
    (fmt) => EXPORT_COLOR_FORMAT_LABELS[fmt] === label
  )
}

const exportModes = ["light", "dark"] as const

export function ColorFiles({
  theme,
  plans,
  selected,
  project,
  overrides,
  colorFormat,
  onColorFormatChange,
}: {
  theme: Theme
  plans: Plans | null
  selected: Surface
  project: string
  overrides: boolean
  colorFormat: ExportColorFormat
  onColorFormatChange: (next: ExportColorFormat) => void
}) {
  const [zone, setZone] = useState(selected)
  const [reduce, setReduce] = useState(false)

  const shadcnExport = useMemo(() => {
    const flat = flatten(theme, plans, zone)
    const formatted = formatThemeColors(flat, colorFormat)
    return {
      cssText: css(formatted.theme),
      gamutMappedCount: formatted.gamutMappedCount,
    }
  }, [theme, plans, zone, colorFormat])

  const dtcgStats = useMemo(() => {
    if (!plans) return null
    return exportModes.map((m) => {
      const rows = Object.values(matrix(plans[m], m))
      const clippedCount = rows
        .flatMap((row) => Object.values(row))
        .filter(clipped).length
      const audit = rows.flatMap((row) => {
        const nextRow = { ...row }
        if (reduce) {
          for (const role of roles) nextRow[role] = fitSrgb(nextRow[role])
        }
        return checks(nextRow)
      })
      return {
        mode: m,
        file: (m === "dark" ? "Dark" : "Light") + ".tokens.json",
        data: dtcg(plans[m], m, reduce),
        clippedCount,
        belowTarget: audit.filter((t) => !t.unknown && t.score < t.target)
          .length,
        unknownCount: audit.filter((t) => t.unknown).length,
      }
    })
  }, [plans, reduce])

  return (
    <div className="theme-files">
      <section className="file-section">
        <b>Editable project</b>
        <p>
          Lossless snapshot of both modes, Preset or Imported Theme, Palette,
          Surface rules, and overrides. Reopen with Import in the toolbar.
        </p>
        <FileLink file="themattic.json" data={project} />
      </section>

      <section className="file-section">
        <b>shadcn / tweakcn CSS</b>
        <p>
          Standard shadcn theme variables for both modes with zero{" "}
          <code>--tm-*</code> tokens. Contextual surfaces and recipes are
          flattened.
        </p>
        <div className="export-format-row">
          <span className="export-format-label">Color format</span>
          <Segments
            label="shadcn CSS color format"
            items={formatItems}
            value={EXPORT_COLOR_FORMAT_LABELS[colorFormat]}
            onChange={(label) => {
              const next = parseFormatLabel(label)
              if (next) onColorFormatChange(next)
            }}
          />
          {shadcnExport.gamutMappedCount > 0 && (
            <span className="gamut-badge" role="status">
              Gamut-mapped to sRGB ({shadcnExport.gamutMappedCount})
            </span>
          )}
        </div>
        <div className="file-actions-row">
          {plans && (
            <Picker
              label="Export surface"
              items={zones.map((value) => ({ value, label: surfaces[value] }))}
              value={zone}
              onChange={(v) => {
                const z = zones.find((x) => x === v)
                if (z) setZone(z)
              }}
            />
          )}
          <FileLink file="shadcn.css" data={shadcnExport.cssText} />
        </div>
      </section>

      <section className="file-section">
        <b>Figma · DTCG colors</b>
        {dtcgStats ? (
          <>
            <p>
              W3C Design Tokens (DTCG) sRGB JSON: 7 Surfaces × 15 roles = 105
              tokens per mode. In Figma, open{" "}
              <strong>Variables → Import variables</strong> and load both mode
              files into one collection.{" "}
              {overrides ? "Direct CSS overrides are excluded." : ""}
            </p>
            <Label htmlFor="fit-gamut" className="dtcg-switch-row">
              <Switch
                id="fit-gamut"
                size="sm"
                checked={reduce}
                onCheckedChange={setReduce}
              />{" "}
              Reduce chroma to fit sRGB
            </Label>
            <div className="dtcg-files-grid">
              {dtcgStats.map((stat) => (
                <div key={stat.mode} className="dtcg-mode-card">
                  <FileLink file={stat.file} data={stat.data} />
                  <small>
                    105 sRGB tokens · {stat.clippedCount}{" "}
                    {reduce ? "adjusted" : "clipped"} in sRGB
                  </small>
                  <small>
                    {stat.belowTarget} below target · {stat.unknownCount}{" "}
                    unknown
                  </small>
                </div>
              ))}
            </div>
          </>
        ) : (
          <p>
            DTCG exports require the 7 contextual Surfaces from{" "}
            <strong>Generated</strong> mode. Switch to{" "}
            <strong>Generated</strong> under{" "}
            <strong>Foundations → Colors</strong> to generate Light and Dark
            Figma token files without altering your current Tokens edits here.
          </p>
        )}
      </section>
    </div>
  )
}
