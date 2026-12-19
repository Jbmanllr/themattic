import { useMemo, useState } from "react"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Picker } from "./Picker"
import {
  DownloadLink,
  ExportColorFormatRow,
} from "./inspector/ExportPrimitives"
import { formatThemeColors, type ExportColorFormat } from "./exportColorFormat"
import {
  flatten,
  serializeThemeCss,
  summarizeDtcg,
  surfaces,
  zones,
  type Plans,
  type Surface,
  type Theme,
} from "@themattic/theme"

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
      cssText: serializeThemeCss(formatted.theme),
      gamutMappedCount: formatted.gamutMappedCount,
    }
  }, [theme, plans, zone, colorFormat])

  const dtcgStats = useMemo(() => {
    if (!plans) return null
    return exportModes.map((m) => ({
      mode: m,
      file: (m === "dark" ? "Dark" : "Light") + ".tokens.json",
      ...summarizeDtcg(plans[m], m, reduce),
    }))
  }, [plans, reduce])

  return (
    <div className="theme-files">
      <section className="file-section">
        <b>Editable project</b>
        <p>
          Lossless snapshot of both modes, Preset or Imported Theme, Palette,
          Surface rules, and overrides. Reopen with Import in the toolbar.
        </p>
        <DownloadLink file="themattic.json" data={project} />
      </section>

      <section className="file-section">
        <b>shadcn / tweakcn CSS</b>
        <p>
          Standard shadcn theme variables for both modes with zero{" "}
          <code>--tm-*</code> tokens. Contextual surfaces and recipes are
          flattened.
        </p>
        <ExportColorFormatRow
          label="shadcn CSS color format"
          value={colorFormat}
          onChange={onColorFormatChange}
          gamutMappedCount={shadcnExport.gamutMappedCount}
        />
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
          <DownloadLink file="shadcn.css" data={shadcnExport.cssText} />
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
                  <DownloadLink file={stat.file} data={stat.data} />
                  <small>
                    {stat.tokenCount} sRGB tokens · {stat.clippedCount}{" "}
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
