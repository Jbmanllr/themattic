import { z } from "zod"
import { independentRadii } from "./radius"
import { validTokens } from "./css"
import { radiusDefaults } from "./defaults"
import type { Mode, Preset, Tokens } from "./model"

const tokensSchema = z
  .record(z.string(), z.string())
  .transform((tokens): Tokens => ({ ...radiusDefaults, ...tokens }))
  .refine(validTokens)
const stylesSchema = z.object({ light: tokensSchema, dark: tokensSchema })
const independent = z
  .array(z.string().refine((key) => Object.hasOwn(radiusDefaults, key)))
  .optional()
const presetSchema = z.object({
  label: z.string().min(1),
  styles: stylesSchema,
  independent,
})
const draftSchema = z
  .object({
    preset: presetSchema,
    source: stylesSchema,
    adjustments: z.object({
      hue: z.number(),
      saturation: z.number(),
      lightness: z.number(),
    }),
    synced: z.boolean(),
    independent,
  })
  .transform((draft) => ({
    ...draft,
    independent: independentRadii(draft.source, draft.independent),
  }))
export type Revision = z.infer<typeof draftSchema>

function read<T>(key: string, schema: z.ZodType<T>, fallback: T) {
  let raw: string | null = null
  try {
    raw = localStorage.getItem("themattic." + key)
    return {
      value: raw === null ? fallback : schema.parse(JSON.parse(raw)),
      damaged: false,
      raw,
    }
  } catch (error) {
    console.warn("Could not load " + key + " from this browser.", error)
    return { value: fallback, damaged: true, raw }
  }
}

export function loadThemes(fallback: Revision) {
  const draft = read("draft", draftSchema, fallback)
  const mode = read("mode", z.enum(["light", "dark"]), "light")
  const list = read("saved", z.array(z.unknown()), [])
  const saved = list.value.flatMap((item) => {
    const entry = presetSchema.safeParse(item)
    return entry.success ? [entry.data] : []
  })
  const damaged = list.damaged || saved.length !== list.value.length
  let needsBackup = damaged
  const recovery = [
    draft.damaged &&
      "Draft unreadable. Autosave paused. Save a named theme or download CSS.",
    mode.damaged && "Color mode unreadable. Mode changes won’t be saved.",
    damaged &&
      "Some saved themes couldn’t be read. The original list is retained for recovery.",
  ]
    .filter(Boolean)
    .join(" ")

  return {
    draft: draft.value,
    mode: mode.value,
    saved,
    recovery,
    storeDraft(next: Revision, current: Mode) {
      if (!draft.damaged)
        localStorage.setItem(
          "themattic.draft",
          JSON.stringify(draftSchema.parse(next))
        )
      if (!mode.damaged)
        localStorage.setItem("themattic.mode", JSON.stringify(current))
    },
    storeSaved(themes: Preset[]) {
      const next = JSON.stringify(z.array(presetSchema).parse(themes))
      if (needsBackup) {
        if (list.raw === null)
          throw new Error("Cannot recover unreadable themes")
        // Keep the entire original list, including any malformed JSON, before replacing it.
        const key = "themattic.recovery.saved."
        let i = 1
        while (
          localStorage.getItem(key + i) !== null &&
          localStorage.getItem(key + i) !== list.raw
        )
          i++
        localStorage.setItem(key + i, list.raw)
        needsBackup = false
      }
      localStorage.setItem("themattic.saved", next)
    },
  }
}
