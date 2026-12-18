import { paintTargets, type PaintTarget, type Tokens } from "@themattic/theme"

export const paintTargetByKey = new Map(paintTargets.map((t) => [t.key, t]))

// The editor shows the parent's layers until the first edit. Do not serialize
// inherited values, or edits to a family would stop reaching its components.
export function resolvePaint(target: PaintTarget, tokens: Tokens) {
  let source = target
  while (!tokens[source.key] && source.parent) {
    const parent = paintTargetByKey.get(source.parent)
    if (!parent) break
    source = parent
  }
  let value = tokens[source.key] ?? "none"
  const seen = new Set([source.key])
  let reference: string | undefined
  while (true) {
    const alias = /^var\(\s*--([\w-]+)\s*\)$/.exec(value)?.[1]
    if (!alias || seen.has(alias) || !tokens[alias]) break
    reference ??= alias
    seen.add(alias)
    value = tokens[alias]
  }
  return { source, value, reference }
}

// Keep the preview's color variables off the inspector controls.
export function swatch(
  { colors, baseColor }: { colors: Record<string, string>; baseColor?: string },
  image: string
) {
  const vars: Record<string, string> = {}
  const queue = [image, baseColor ?? ""]
  for (const css of queue) {
    for (const [, key] of css.matchAll(/var\(\s*--([a-zA-Z_][\w-]*)/g)) {
      const name = "--" + key
      if (!(name in vars) && Object.hasOwn(colors, key)) {
        vars[name] = colors[key]
        queue.push(colors[key])
      }
    }
  }
  return { ...vars, backgroundImage: image, backgroundColor: baseColor }
}
