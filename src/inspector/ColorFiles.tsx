import { useMemo, useState } from "react"
import {
  flatten,
  modes,
  serializeThemeCss,
  summarizeDtcg,
  surfaces,
  zones,
  type Surface,
  type SurfacePlans,
  type Theme,
} from "@themattic/theme"
import { formatThemeColors, type ExportColorFormat } from "../exportColorFormat"
import { Picker } from "../Picker"
import {
  DownloadLink,
  ExportColorFormatRow,
  ExportGateNotice,
  type ExportGateState,
} from "./ExportPrimitives"

export function ColorFiles({
  theme,
  plans,
  selected,
  project,
  overrides,
  colorFormat,
  onColorFormatChange,
  resolvedGate,
}: {
  theme: Theme
  plans: SurfacePlans | null
  selected: Surface
  project: string
  overrides: boolean
  colorFormat: ExportColorFormat
  onColorFormatChange: (next: ExportColorFormat) => void
  resolvedGate: ExportGateState
}) {
  const [override, setOverride] = useState<{
    base: Surface
    value: Surface
  } | null>(null)
  const zone = override?.base === selected ? override.value : selected

  const shadcnExport = useMemo(() => {
    if (resolvedGate.kind !== "ready") return null
    const flat = flatten(theme, plans, zone)
    const formatted = formatThemeColors(flat, colorFormat)
    return {
      cssText: serializeThemeCss(formatted.theme),
      gamutMappedCount: formatted.gamutMappedCount,
    }
  }, [resolvedGate.kind, theme, plans, zone, colorFormat])

  const dtcgStats = useMemo(() => {
    if (resolvedGate.kind !== "ready" || !plans) return null
    return modes.map((m) => ({
      mode: m,
      file: (m === "dark" ? "Dark" : "Light") + ".tokens.json",
      ...summarizeDtcg(plans[m], m),
    }))
  }, [resolvedGate.kind, plans])

  return (
    <div className="theme-files">
      <section className="file-section">
        <b>Editable project</b>
        <p>
          Lossless snapshot of both modes, Preset or Imported Theme, Palette,
          Surface plans, and overrides. Reopen with Import in the toolbar.
        </p>
        <DownloadLink file="themattic.json" data={project} />
      </section>

      <section className="file-section">
        <b>shadcn / tweakcn CSS</b>
        <p>
          Standard shadcn theme variables for both modes with zero{" "}
          <code>--tm-*</code> tokens. Contextual Surfaces and Surface plans are
          flattened.
        </p>
        {resolvedGate.kind !== "ready" ? (
          <ExportGateNotice gate={resolvedGate} />
        ) : (
          shadcnExport && (
            <>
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
                    items={zones.map((value) => ({
                      value,
                      label: surfaces[value],
                    }))}
                    value={zone}
                    onChange={(next) =>
                      setOverride({ base: selected, value: next })
                    }
                  />
                )}
                <DownloadLink file="shadcn.css" data={shadcnExport.cssText} />
              </div>
            </>
          )
        )}
      </section>

      <section className="file-section">
        <b>Figma · DTCG colors</b>
        {resolvedGate.kind !== "ready" ? (
          <ExportGateNotice gate={resolvedGate} />
        ) : dtcgStats ? (
          <>
            <p>
              W3C Design Tokens (DTCG) sRGB JSON: 7 Surfaces × 15 roles = 105
              tokens per mode. In Figma, open{" "}
              <strong>Variables → Import variables</strong> and load both mode
              files into one collection.{" "}
              {overrides ? "Direct CSS overrides are excluded." : ""}
            </p>
            <div className="dtcg-files-grid">
              {dtcgStats.map((stat) => (
                <div key={stat.mode} className="dtcg-mode-card">
                  <DownloadLink file={stat.file} data={stat.data} />
                  <small>
                    {stat.tokenCount} sRGB tokens · {stat.gamutMappedCount}{" "}
                    gamut-mapped to sRGB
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
