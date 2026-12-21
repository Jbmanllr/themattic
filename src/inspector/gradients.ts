import { mixPaintedColors, toPaintedSrgb } from "@themattic/theme"

// Keep CSS values (including var(), color-mix() and omitted stop positions)
// as authored. Numeric controls are a view over them, never a storage format.
export const round = (n: number) => Number(n.toFixed(3))
export type Stop = { color: string; position: string; end: string }
type Center = { x: string; y: string }
type Geometry =
  | { kind: "linear"; angle: string }
  | ({
      kind: "radial"
      shape: "" | "ellipse" | "circle"
      size: string
    } & Center)
  | ({ kind: "conic"; angle: string } & Center)
export type Kind = Geometry["kind"]
export type Gradient = Geometry & { repeating: boolean; stops: Stop[] }
type Layer = Gradient | { kind: "raw"; css: string }

export function makeGradient(kind: Kind = "linear"): Gradient {
  const base = {
    repeating: false,
    stops: [
      { color: "rgb(255 255 255 / 32%)", position: "0%", end: "" },
      { color: "transparent", position: "100%", end: "" },
    ],
  }
  switch (kind) {
    case "linear":
      return { ...base, kind, angle: "135deg" }
    case "radial":
      return { ...base, kind, shape: "ellipse", size: "", x: "50%", y: "50%" }
    case "conic":
      return { ...base, kind, angle: "0deg", x: "50%", y: "50%" }
  }
}

// Only inspect separators outside CSS functions. Leave unfamiliar syntax in
// the original layer so editing a neighbouring gradient cannot flatten it.
function split(css: string, separator: "," | " ") {
  const out: string[] = []
  let depth = 0,
    start = 0,
    quote = ""
  for (let i = 0; i < css.length; i++) {
    const ch = css[i]
    if (ch === "\\") {
      i++
      continue
    }
    if (quote) {
      if (ch === quote) quote = ""
      continue
    }
    if (ch === '"' || ch === "'") quote = ch
    else if (ch === "(") depth++
    else if (ch === ")") {
      if (--depth < 0) return
    } else if (
      depth === 0 &&
      (separator === "," ? ch === "," : /\s/.test(ch))
    ) {
      if (separator === "," || start < i) out.push(css.slice(start, i).trim())
      start = i + 1
    }
  }
  if (depth || quote) return
  out.push(css.slice(start).trim())
  return out
}

const measure = /^[+-]?(?:\d*\.)?\d+([a-z]+|%)$/i
const angle = /^(?:[+-]?(?:\d*\.)?\d+(?:deg|grad|turn|rad)|0)$/i
const length = (s: string) => s === "0" || measure.test(s)
const centerWord = (s: string) =>
  length(s) || /^(?:top|left|center|right|bottom)$/i.test(s)
const linearDirection =
  /^to\s+(?:(?:top|bottom)(?:\s+(?:left|right))?|(?:left|right)(?:\s+(?:top|bottom))?)$/i
const extentKeyword = /^(?:closest|farthest)-(?:corner|side)$/i

function geometry(kind: Kind, parts: string[]): Geometry | undefined {
  const first = parts[0]
  if (kind === "linear") {
    if (/^to(?:\s|$)/i.test(first)) {
      if (!linearDirection.test(first)) return
      return { kind, angle: parts.shift() ?? "" }
    }
    return { kind, angle: angle.test(first) ? (parts.shift() ?? "") : "" }
  }
  const words = split(first, " ")
  if (!words) return
  const at = words.findIndex((w) => w.toLowerCase() === "at")
  const center = at === -1 ? [] : words.splice(at).slice(1)
  if (
    at >= 0 &&
    (!center.length || center.length > 2 || !center.every(centerWord))
  )
    return
  const [x = "", y = ""] = center
  if (kind === "conic") {
    const from = words[0]?.toLowerCase() === "from"
    if (from && (words.length !== 2 || !angle.test(words[1]))) return
    if (at >= 0 && !from && words.length) return
    if (from || at >= 0) parts.shift()
    return { kind, angle: from ? words[1] : "", x, y }
  }
  const rawShape = words[0]?.toLowerCase()
  const shape = rawShape === "ellipse" || rawShape === "circle" ? rawShape : ""
  if (shape) words.shift()
  const isExtent = words.length > 0 && extentKeyword.test(words[0])
  const sized = words.length > 0 && (length(words[0]) || isExtent)
  if (!shape && !sized && at === -1) return { kind, shape, size: "", x, y }
  if (
    words.length > 2 ||
    (words.length && !sized) ||
    (isExtent && words.length > 1) ||
    (shape === "circle" && words.length > 1) ||
    (words.length === 1 &&
      !isExtent &&
      (shape === "ellipse" || words[0].endsWith("%"))) ||
    (words.length === 2 && !length(words[1]))
  )
    return
  parts.shift()
  return { kind, shape, size: words.join(" "), x, y }
}

// A CSS interpolation hint such as calc(50% - 4px) is not a color stop.
const colorToken =
  /^(?:#[\da-f]+|[a-z][\w-]*|(?:var|rgba?|hsla?|hwb|(?:ok)?l(?:ab|ch)|color|color-mix|light-dark)\([\s\S]*\))$/i

function parseLayer(css: string): Layer {
  const raw: Layer = { kind: "raw", css }
  const match =
    /^(repeating-)?(linear|radial|conic)-gradient\(([\s\S]*)\)$/i.exec(css)
  if (!match) return raw
  const [, repeat, rawKind, body] = match
  const kind = rawKind.toLowerCase()
  if (kind !== "linear" && kind !== "radial" && kind !== "conic") return raw
  const parts = split(body, ",")
  if (!parts || parts.some((p) => !p)) return raw
  const geo = geometry(kind, parts)
  if (!geo || parts.length < 2) return raw
  const stops: Stop[] = []
  for (const part of parts) {
    const fields = split(part, " ")
    if (!fields || fields.length > 3) return raw
    const [color, position = "", end = ""] = fields
    if (!colorToken.test(color)) return raw
    if ((position && !length(position)) || (end && !length(end))) return raw
    stops.push({ color, position, end })
  }
  return { ...geo, repeating: !!repeat, stops }
}

export function parseLayers(css: string): Layer[] {
  const value = css.trim()
  const lower = value.toLowerCase()
  if (!value || lower === "none" || lower === "initial") return []
  const parts = split(value, ",")
  return parts?.every(Boolean)
    ? parts.map(parseLayer)
    : [{ kind: "raw", css: value }]
}

const words = (...terms: string[]) => terms.filter(Boolean).join(" ")
function prelude(layer: Gradient) {
  if (layer.kind === "linear") return layer.angle
  const at = layer.x || layer.y ? words("at", layer.x, layer.y) : ""
  if (layer.kind === "radial") return words(layer.shape, layer.size, at)
  return words(layer.angle && "from", layer.angle, at)
}
export function layerCss(layer: Layer): string {
  if (layer.kind === "raw") return layer.css
  const args = layer.stops.map((s) => words(s.color, s.position, s.end))
  const prefix = prelude(layer)
  if (prefix) args.unshift(prefix)
  return (
    (layer.repeating ? "repeating-" : "") +
    layer.kind +
    "-gradient(" +
    args.join(", ") +
    ")"
  )
}
export function encodeLayers(layers: Layer[]): string {
  return layers.map(layerCss).join(", ") || "none"
}

// Position handles only share a rail when their CSS units agree. In
// particular, the implicit end of a length gradient is 100%, not 100px.
const extent: Record<string, number> = {
  "%": 100,
  deg: 360,
  turn: 1,
  grad: 400,
  rad: 2 * Math.PI,
}
function positionExtent(unit: string): number | undefined {
  return Object.hasOwn(extent, unit) ? extent[unit] : undefined
}

// Corner directions depend on the actual box aspect ratio. They cannot
// be displayed as a fixed angle without changing the authored direction.
export function angleDegrees(g: Gradient): number | undefined {
  if (g.kind === "radial") return
  const normalized = g.angle.trim().toLowerCase().replace(/\s+/g, " ")
  switch (normalized) {
    case "":
      return g.kind === "linear" ? 180 : 0
    case "0":
    case "to top":
      return 0
    case "to right":
      return 90
    case "to bottom":
      return 180
    case "to left":
      return 270
  }
  const unit = measure.exec(normalized)?.[1]
  if (!unit) return
  const turn = positionExtent(unit)
  if (!turn) return
  const degrees = (parseFloat(normalized) * 360) / turn
  if (!Number.isFinite(degrees)) return
  return degrees >= 0 && degrees <= 360
    ? degrees
    : ((degrees % 360) + 360) % 360
}

export function positionUnit({
  stops,
}: {
  stops: readonly Stop[]
}): string | undefined {
  let unit = ""
  for (const { position, end } of stops) {
    for (const point of [position, end]) {
      if (!point || point === "0") continue
      const suffix = measure.exec(point)?.[1].toLowerCase()
      if (!suffix || !Number.isFinite(parseFloat(point))) return
      if (unit && unit !== suffix) return
      unit = suffix
    }
  }
  if (unit && !positionExtent(unit) && !stops.at(-1)?.position) return
  return unit || "%"
}

// Distribute omitted stops between the preceding stop's *end* and the
// following start. Keep offsets outside the rail (common for large glows).
function stopPositions(gradient: { stops: readonly Stop[] }): number[] {
  const unit = positionUnit(gradient)
  if (!unit) return []
  const { stops } = gradient
  const positions: number[] = []
  let previous = -Infinity
  for (const [index, stop] of stops.entries()) {
    if (!stop.position && index !== 0 && index !== stops.length - 1) continue
    const start = stop.position
      ? parseFloat(stop.position)
      : index === 0
        ? 0
        : extent[unit]
    if (!Number.isFinite(start)) return []
    const fixed = Math.max(previous, start)
    const span = index - positions.length + 1
    for (let i = 1; i < span; i++) {
      const interp = previous + ((fixed - previous) * i) / span
      if (!Number.isFinite(interp)) return []
      positions.push(interp)
    }
    positions.push(fixed)
    const endNum = stop.end ? parseFloat(stop.end) : fixed
    if (!Number.isFinite(endNum)) return []
    previous = Math.max(fixed, endNum)
  }
  return positions
}

export function changeGradientKind(
  gradient: Gradient,
  nextKind: Kind
): Gradient {
  if (nextKind === gradient.kind) return gradient
  const next = makeGradient(nextKind)
  if (
    gradient.kind !== "radial" &&
    next.kind !== "radial" &&
    !/^to\s/i.test(gradient.angle)
  ) {
    next.angle = gradient.angle
  }
  if (gradient.kind !== "linear" && next.kind !== "linear") {
    next.x = gradient.x
    next.y = gradient.y
  }
  const unit = positionUnit(gradient)
  const positions = stopPositions(gradient)
  // Conic gradients take angles or percentages, never lengths.
  const convert =
    (nextKind === "conic" || gradient.kind === "conic") &&
    Boolean(unit) &&
    unit !== "%" &&
    positions.length > 0
  const values = [
    ...positions,
    ...gradient.stops.map((stop) => {
      const n = parseFloat(stop.end)
      return Number.isFinite(n) ? n : 0
    }),
  ]
  const max =
    (unit && positionExtent(unit)) || Math.max(1, ...values.map(Math.abs))
  const percent = (text: string) =>
    text ? round((parseFloat(text) / max) * 100) + "%" : ""
  return {
    ...next,
    repeating: gradient.repeating,
    stops: convert
      ? gradient.stops.map((s) => ({
          ...s,
          position: percent(s.position),
          end: percent(s.end),
        }))
      : gradient.stops,
  }
}

export function tintStopColor(hex: string, alpha: number): string | undefined {
  if (!Number.isFinite(alpha)) return undefined
  const c = toPaintedSrgb(hex)
  if (!c) return undefined
  const clamped = Math.min(100, Math.max(0, alpha))
  const channels = [c.r, c.g, c.b].map((v) => round(v * 255)).join(" ")
  if (clamped === 100) {
    return (c.alpha ?? 1) >= 0.999999 ? hex.trim() : `rgb(${channels})`
  }
  return `rgb(${channels} / ${round(clamped)}%)`
}

type InsertedStopResult = {
  stops: Stop[]
  index: number
  stop: Stop | undefined
}

export function insertMidpointStop(
  stops: readonly Stop[],
  index: number
): InsertedStopResult {
  if (stops.length < 2) {
    return {
      stops: [...stops],
      index: Math.max(0, stops.length - 1),
      stop: stops[0],
    }
  }
  const normalizedIndex = Number.isFinite(index) ? Math.trunc(index) : 0
  const clampedIndex = Math.max(0, Math.min(normalizedIndex, stops.length - 1))
  const at = Math.min(clampedIndex + 1, stops.length - 1)
  const unit = positionUnit({ stops })
  const coords = stopPositions({ stops })
  const prevStop = stops[at - 1]
  const nextStop = stops[at]
  const start = prevStop.end
    ? Math.max(parseFloat(prevStop.end), coords[at - 1])
    : coords[at - 1]
  const midPos = start + (coords[at] - start) / 2
  const position =
    unit && coords.length === stops.length && Number.isFinite(midPos)
      ? round(midPos) + unit
      : ""
  const before = prevStop.color
  const after = nextStop.color
  const mid =
    mixPaintedColors(before, after, 0.5) ??
    "color-mix(in srgb, " + before + ", " + after + ")"
  const inserted: Stop = { position, color: mid, end: "" }
  return {
    stops: stops.toSpliced(at, 0, inserted),
    index: at,
    stop: inserted,
  }
}

type StopRail = {
  unit: string | undefined
  positions: number[]
  min: number
  max: number
  ramp: string
}

export function buildStopRail(stops: readonly Stop[]): StopRail {
  const unit = positionUnit({ stops })
  const positions = stopPositions({ stops })
  const min = Math.min(0, ...positions)
  const max = Math.max(
    (unit && positionExtent(unit)) || 1,
    ...positions,
    ...stops.map((stop) => {
      const n = parseFloat(stop.end)
      return Number.isFinite(n) ? n : 0
    })
  )
  if (
    !unit ||
    positions.length !== stops.length ||
    !Number.isFinite(max - min) ||
    max === min
  ) {
    return { unit, positions, min, max, ramp: "" }
  }
  const loc = (n: number) => round(((n - min) / (max - min)) * 100) + "%"
  const ramp =
    "linear-gradient(to right, " +
    stops
      .map(
        (item, j) =>
          item.color +
          " " +
          loc(positions[j]) +
          (item.end ? " " + loc(parseFloat(item.end)) : "")
      )
      .join(", ") +
    ")"
  return { unit, positions, min, max, ramp }
}

// A single var() defers CSS grammar checks until computed-value time.
// Replace stop colors with "black" so geometry and stop positions can be
// validated independently with CSS.supports().
export function stripVarForValidation(gradient: Gradient): string {
  return layerCss({
    ...gradient,
    stops: gradient.stops.map((stop) => ({ ...stop, color: "black" })),
  })
}
