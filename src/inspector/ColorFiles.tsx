import {
  modes,
  surfaces,
  zones,
  type Mode,
  type Surface,
} from "@themattic/theme"
import type {
  ExportColorFormat,
  ExportedCssFile,
  ExportedDtcgFile,
} from "@themattic/theme/export"
import { Picker } from "@/components/Picker"
import type { ExportGateState } from "../shell/studioCatalogs"
import {
  DownloadLink,
  ExportColorFormatRow,
  ExportGateNotice,
} from "./ExportPrimitives"

export function ColorFiles({
  shadcnCss,
  dtcg,
  hasPlans,
  surface,
  onSurfaceChange,
  project,
  overrides,
  colorFormat,
  onColorFormatChange,
  resolvedGate,
}: {
  shadcnCss: ExportedCssFile<"shadcn.css"> | null
  dtcg: Record<Mode, ExportedDtcgFile> | null
  hasPlans: boolean
  surface: Surface
  onSurfaceChange: (next: Surface) => void
  project: string
  overrides: boolean
  colorFormat: ExportColorFormat
  onColorFormatChange: (next: ExportColorFormat) => void
  resolvedGate: ExportGateState
}) {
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
          shadcnCss && (
            <>
              <ExportColorFormatRow
                label="shadcn CSS color format"
                value={colorFormat}
                onChange={onColorFormatChange}
                gamutMappedCount={shadcnCss.gamutMappedCount}
              />
              <div className="file-actions-row">
                {hasPlans && (
                  <Picker
                    label="Export surface"
                    items={zones.map((value) => ({
                      value,
                      label: surfaces[value],
                    }))}
                    value={surface}
                    onChange={onSurfaceChange}
                  />
                )}
                <DownloadLink file={shadcnCss.file} data={shadcnCss.content} />
              </div>
            </>
          )
        )}
      </section>

      <section className="file-section">
        <b>Figma · DTCG colors</b>
        {resolvedGate.kind !== "ready" ? (
          <ExportGateNotice gate={resolvedGate} />
        ) : dtcg ? (
          <>
            <p>
              W3C Design Tokens (DTCG) sRGB JSON: 7 Surfaces × 15 roles = 105
              tokens per mode. In Figma, open{" "}
              <strong>Variables → Import variables</strong> and load both mode
              files into one collection.{" "}
              {overrides ? "Direct CSS overrides are excluded." : ""}
            </p>
            <div className="dtcg-files-grid">
              {modes.map((m) => {
                const stat = dtcg[m]
                return (
                  <div key={stat.mode} className="dtcg-mode-card">
                    <DownloadLink file={stat.file} data={stat.content} />
                    <small>
                      {stat.tokenCount} sRGB tokens · {stat.gamutMappedCount}{" "}
                      gamut-mapped to sRGB
                    </small>
                    <small>
                      {stat.belowTarget} below target · {stat.unknownCount}{" "}
                      unknown
                    </small>
                  </div>
                )
              })}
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
