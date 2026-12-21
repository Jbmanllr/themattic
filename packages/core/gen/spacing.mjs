// One fallback chain for generated presets, component recipes and numeric Tailwind utilities.
/** @param {string} direction */
const axis = (direction) => "var(--tm-spacing-" + direction + ",var(--spacing))"
/**
 * @param {string} group
 * @param {string} direction
 */
const step = (group, direction) =>
  "var(--tm-" + group + "-" + direction + "," + axis(direction) + ")"
export const px = step("padding", "x"),
  py = step("padding", "y")
export const gx = step("gap", "x"),
  gy = step("gap", "y")
export const control = "var(--_tm-control-unit)"
/**
 * Spaced CSS `calc()` multiplication for theme and stylesheet declarations.
 *
 * @param {string} unit
 * @param {string | number} n
 */
export const cssTimes = (unit, n) => `calc(${unit} * ${n})`

/**
 * Spaced CSS `--spacing` multiple for theme and stylesheet declarations.
 *
 * @param {string | number} n
 */
export const cssSpacing = (n) => cssTimes("var(--spacing)", n)

/**
 * Compact `calc()` multiplication (zero spaces) for Tailwind arbitrary utility
 * values in `rules.json` only.
 *
 * @param {string} unit
 * @param {string | number} n
 */
export const twTimes = (unit, n) => `calc(${unit}*${n})`

/**
 * Compact `--spacing` multiple (zero spaces) for Tailwind arbitrary utility
 * values in `rules.json` only.
 *
 * @param {string | number} n
 */
export const twSpacing = (n) => twTimes("var(--spacing)", n)

/**
 * Preset generators express their measurements as multiples of the stock step.
 * Keep physical sizes (icons, sliders and switches) on the native square grid.
 *
 * @param {string} key
 * @param {string} value
 * @returns {string}
 */
export function dimension(key, value) {
  if (!value.includes("var(--spacing)")) return value
  /** @param {string} unit */
  const using = (unit) => value.replaceAll("var(--spacing)", unit)
  if (/^tm-(control-height|tabs-height)/.test(key)) return using(control)
  if (key === "tm-card-header-gap") return using(gy)
  if (key.endsWith("-gap")) return using(gx)
  if (/^tm-(dialog|popover|menu|tabs|tabs-vertical)-padding$/.test(key))
    return using(py) + " " + using(px)
  if (
    /-padding-y\b|^tm-(addon|group-textarea|tab|tab-vertical)-inset$/.test(key)
  )
    return using(py)
  if (/-padding\b|^tm-(action|toggle-group|native-select)-inset/.test(key))
    return using(px)
  return value
}

// Leave arbitrary values, fractions, auto margins and responsive precedence to Tailwind.
export function utilities() {
  /** @type {string[]} */
  const rules = []
  /**
   * @param {string} name
   * @param {string} body
   */
  function add(name, body) {
    rules.push("@utility " + name + "-* {\n  " + body + "\n}")
  }
  for (const [name, prop, x, y] of [
    ["p", "padding", px, py],
    ["m", "margin", axis("x"), axis("y")],
    ["-m", "margin", axis("x"), axis("y")],
    ["gap", "gap", gx, gy],
  ]) {
    /** @param {string} unit */
    const value = (unit) =>
      "calc(" +
      unit +
      (name.startsWith("-") ? " * -1" : "") +
      " * --value(number))"
    add(name, prop + ": " + value(y) + " " + value(x) + ";")
    if (name === "gap") {
      add("gap-x", "column-gap: " + value(x) + ";")
      add("gap-y", "row-gap: " + value(y) + ";")
      continue
    }
    for (const [suffix, side, unit] of [
      ["x", "inline", x],
      ["y", "block", y],
      ["l", "left", x],
      ["r", "right", x],
      ["s", "inline-start", x],
      ["e", "inline-end", x],
      ["t", "top", y],
      ["b", "bottom", y],
      ["bs", "block-start", y],
      ["be", "block-end", y],
    ])
      add(name + suffix, prop + "-" + side + ": " + value(unit) + ";")
  }
  for (const [dir, side, unit, order] of [
    ["x", "inline", gx, "row"],
    ["y", "block", gy, "column"],
  ]) {
    for (const sign of ["", "-"]) {
      const reverse = "var(--tw-space-" + dir + "-reverse,0)"
      const distance =
        "calc(" + unit + (sign ? " * -1" : "") + " * --value(number))"
      add(
        sign + "space-" + dir,
        ":where(& > :not(:last-child)) {\n" +
          "    --tw-sort: " +
          order +
          "-gap;\n" +
          "    margin-" +
          side +
          "-start: calc(" +
          distance +
          " * " +
          reverse +
          ");\n" +
          "    margin-" +
          side +
          "-end: calc(" +
          distance +
          " * (1 - " +
          reverse +
          "));\n  }"
      )
    }
  }
  return rules.join("\n")
}
