export const layerLimit = 5;
export const off = "0 0 #0000";
export type Layer = {
  x: number;
  y: number;
  blur: number;
  spread: number;
  alpha: number;
  color: string;
  inset?: boolean;
};
export function layer(y = 4, blur = 12, alpha = 12, spread = 0): Layer {
  return { x: 0, y, blur, spread, alpha, color: "#000000" };
}
export function encodeLayers(list: Layer[]) {
  return list
    .map(({ x, y, blur, spread, color, alpha, inset }) => {
      const rgb = color
        .slice(1)
        .match(/../g)!
        .map((x) => parseInt(x, 16))
        .join(" ");
      return `${inset ? "inset " : ""}${x}px ${y}px ${blur}px ${spread}px rgb(${rgb} / ${alpha}%)`;
    })
    .join(", ");
}
export function layers(value: string): Layer[] | undefined {
  if (value === "initial" || value === off) return [];
  const parts = value.split(/,\s*/);
  if (parts.length > layerLimit) return;
  const list: Layer[] = [];
  for (const part of parts) {
    const inset = part.startsWith("inset ");
    const m = (inset ? part.slice(6) : part).match(
      /^(-?\d+(?:\.\d+)?)px (-?\d+(?:\.\d+)?)px (\d+(?:\.\d+)?)px (-?\d+(?:\.\d+)?)px rgb\((\d+) (\d+) (\d+) \/ (\d+(?:\.\d+)?)%\)$/,
    );
    if (!m) return;
    const [x, y, blur, spread, r, g, b, alpha] = m.slice(1).map(Number);
    if (
      [r, g, b].some((v) => v > 255) ||
      [x, y, spread].some((v) => Math.abs(v) > 96) ||
      blur > 160 ||
      alpha > 100
    )
      return;
    list.push({
      inset,
      x,
      y,
      blur,
      spread,
      alpha,
      color:
        "#" + [r, g, b].map((n) => n.toString(16).padStart(2, "0")).join(""),
    });
  }
  return list;
}
