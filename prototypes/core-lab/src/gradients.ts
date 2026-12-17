// Keep CSS values (including var(), color-mix() and omitted stop positions)
// as authored. Numeric controls are a view over them, never a storage format.
export type Stop = { color: string; position: string; end: string };
type Center = { x: string; y: string };
type Geometry =
  | { kind: "linear"; angle: string }
  | ({
      kind: "radial";
      shape: "" | "ellipse" | "circle";
      size: string;
    } & Center)
  | ({ kind: "conic"; angle: string } & Center);
export type Kind = Geometry["kind"];
export type Gradient = Geometry & { repeating: boolean; stops: Stop[] };
export type Layer = Gradient | { kind: "raw"; css: string };

export function makeGradient(kind: Kind = "linear"): Gradient {
  const base = {
    repeating: false,
    stops: [
      { color: "rgb(255 255 255 / 32%)", position: "0%", end: "" },
      { color: "transparent", position: "100%", end: "" },
    ],
  };
  switch (kind) {
    case "linear":
      return { ...base, kind, angle: "135deg" };
    case "radial":
      return { ...base, kind, shape: "ellipse", size: "", x: "50%", y: "50%" };
    case "conic":
      return { ...base, kind, angle: "0deg", x: "50%", y: "50%" };
  }
}

// Only inspect separators outside CSS functions. Leave unfamiliar syntax in
// the original layer so editing a neighbouring gradient cannot flatten it.
function split(css: string, separator: "," | " ") {
  const out: string[] = [];
  let depth = 0,
    start = 0,
    quote = "";
  for (let i = 0; i < css.length; i++) {
    const ch = css[i];
    if (ch === "\\") {
      i++;
      continue;
    }
    if (quote) {
      if (ch === quote) quote = "";
      continue;
    }
    if (ch === '"' || ch === "'") quote = ch;
    else if (ch === "(") depth++;
    else if (ch === ")") {
      if (--depth < 0) return;
    } else if (
      depth === 0 &&
      (separator === "," ? ch === "," : /\s/.test(ch))
    ) {
      if (separator === "," || start < i) out.push(css.slice(start, i).trim());
      start = i + 1;
    }
  }
  if (depth || quote) return;
  out.push(css.slice(start).trim());
  return out;
}

const measure = /^[+-]?(?:\d*\.)?\d+([a-z]+|%)$/i;
const angle = /^(?:[+-]?(?:\d*\.)?\d+(?:deg|grad|turn|rad)|0)$/i;
const length = (s: string) => s === "0" || measure.test(s);
const centerWord = (s: string) =>
  length(s) || /^(?:top|left|center|right|bottom)$/.test(s);

function geometry(kind: Kind, parts: string[]): Geometry | undefined {
  const first = parts[0];
  if (kind === "linear") {
    const directed =
      angle.test(first) ||
      /^to (?:top|left|bottom|right)(?: (?:top|left|bottom|right))?$/.test(
        first,
      );
    return { kind, angle: directed ? (parts.shift() ?? "") : "" };
  }
  const words = split(first, " ");
  if (!words) return;
  const at = words.indexOf("at");
  const center = at === -1 ? [] : words.splice(at).slice(1);
  if (
    at >= 0 &&
    (!center.length || center.length > 2 || !center.every(centerWord))
  )
    return;
  const [x = "", y = ""] = center;
  if (kind === "conic") {
    const from = words[0] === "from";
    if (from && (words.length !== 2 || !angle.test(words[1]))) return;
    if (at >= 0 && !from && words.length) return;
    if (from || at >= 0) parts.shift();
    return { kind, angle: from ? words[1] : "", x, y };
  }
  const shape = words[0] === "ellipse" || words[0] === "circle" ? words[0] : "";
  if (shape) words.shift();
  const sized =
    words.length > 0 &&
    (length(words[0]) || /^(closest|farthest)-(corner|side)$/.test(words[0]));
  if (!shape && !sized && at === -1) return { kind, shape, size: "", x, y };
  if (
    words.length > 2 ||
    (words.length && (!sized || (words.length === 2 && !length(words[1]))))
  )
    return;
  parts.shift();
  return { kind, shape, size: words.join(" "), x, y };
}

// A CSS interpolation hint such as calc(50% - 4px) is not a color stop.
const colorToken =
  /^(?:#[\da-f]+|[a-z][\w-]*|(?:var|rgba?|hsla?|hwb|(?:ok)?l(?:ab|ch)|color|color-mix|light-dark)\([\s\S]*\))$/i;

function parseLayer(css: string): Layer {
  const raw: Layer = { kind: "raw", css };
  const match =
    /^(repeating-)?(linear|radial|conic)-gradient\(([\s\S]*)\)$/.exec(css);
  if (!match) return raw;
  const [, repeat, kind, body] = match;
  if (kind !== "linear" && kind !== "radial" && kind !== "conic") return raw;
  const parts = split(body, ",");
  if (!parts || parts.some((p) => !p)) return raw;
  const geo = geometry(kind, parts);
  if (!geo || parts.length < 2) return raw;
  const stops: Stop[] = [];
  for (const part of parts) {
    const fields = split(part, " ");
    if (!fields || fields.length > 3) return raw;
    const [color, position = "", end = ""] = fields;
    if (!colorToken.test(color)) return raw;
    if ((position && !length(position)) || (end && !length(end))) return raw;
    stops.push({ color, position, end });
  }
  return { ...geo, repeating: !!repeat, stops };
}

export function parseLayers(css: string): Layer[] {
  const value = css.trim();
  if (!value || value === "none" || value === "initial") return [];
  const parts = split(value, ",");
  return parts?.every(Boolean)
    ? parts.map(parseLayer)
    : [{ kind: "raw", css: value }];
}

const words = (...terms: string[]) => terms.filter(Boolean).join(" ");
function prelude(layer: Gradient) {
  if (layer.kind === "linear") return layer.angle;
  const at = layer.x || layer.y ? words("at", layer.x, layer.y) : "";
  if (layer.kind === "radial") return words(layer.shape, layer.size, at);
  return words(layer.angle && "from", layer.angle, at);
}
export function layerCss(layer: Layer): string {
  if (layer.kind === "raw") return layer.css;
  const args = layer.stops.map((s) => words(s.color, s.position, s.end));
  const prefix = prelude(layer);
  if (prefix) args.unshift(prefix);
  return (
    (layer.repeating ? "repeating-" : "") +
    layer.kind +
    "-gradient(" +
    args.join(", ") +
    ")"
  );
}
export function encodeLayers(layers: Layer[]): string {
  return layers.map(layerCss).join(", ") || "none";
}

// Position handles only share a rail when their CSS units agree. In
// particular, the implicit end of a length gradient is 100%, not 100px.
const extent: Record<string, number> = {
  "%": 100,
  deg: 360,
  turn: 1,
  grad: 400,
  rad: 2 * Math.PI,
};
export function positionExtent(unit: string): number | undefined {
  return Object.hasOwn(extent, unit) ? extent[unit] : undefined;
}

// Corner directions depend on the actual box aspect ratio. They cannot
// be displayed as a fixed angle without changing the authored direction.
export function angleDegrees(g: Gradient): number | undefined {
  if (g.kind === "radial") return;
  switch (g.angle.toLowerCase()) {
    case "":
      return g.kind === "linear" ? 180 : 0;
    case "0":
    case "to top":
      return 0;
    case "to right":
      return 90;
    case "to bottom":
      return 180;
    case "to left":
      return 270;
  }
  const unit = measure.exec(g.angle)?.[1];
  if (!unit) return;
  const turn = positionExtent(unit.toLowerCase());
  if (!turn) return;
  const degrees = (parseFloat(g.angle) * 360) / turn;
  if (!Number.isFinite(degrees)) return;
  return degrees >= 0 && degrees <= 360
    ? degrees
    : ((degrees % 360) + 360) % 360;
}

export function positionUnit({ stops }: Gradient): string | undefined {
  let unit = "";
  for (const { position, end } of stops) {
    for (const point of [position, end]) {
      if (!point || point === "0") continue;
      const suffix = measure.exec(point)?.[1].toLowerCase();
      if (!suffix || (unit && unit !== suffix)) return;
      unit = suffix;
    }
  }
  if (unit && !positionExtent(unit) && !stops.at(-1)?.position) return;
  return unit || "%";
}

// Distribute omitted stops between the preceding stop's *end* and the
// following start. Keep offsets outside the rail (common for large glows).
export function stopPositions(gradient: Gradient): number[] {
  const unit = positionUnit(gradient);
  if (!unit) return [];
  const { stops } = gradient;
  const positions: number[] = [];
  let previous = -Infinity;
  for (const [index, stop] of stops.entries()) {
    if (!stop.position && index !== 0 && index !== stops.length - 1) continue;
    const start = stop.position
      ? parseFloat(stop.position)
      : index === 0
        ? 0
        : extent[unit];
    const fixed = Math.max(previous, start);
    const span = index - positions.length + 1;
    for (let i = 1; i < span; i++)
      positions.push(previous + ((fixed - previous) * i) / span);
    positions.push(fixed);
    previous = stop.end ? Math.max(fixed, parseFloat(stop.end)) : fixed;
  }
  return positions;
}
