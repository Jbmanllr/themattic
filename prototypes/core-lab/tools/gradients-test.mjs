import assert from "node:assert/strict";
import {
  angleDegrees,
  positionExtent,
  parseLayers,
  encodeLayers,
  makeGradient,
  stopPositions,
  positionUnit,
} from "../src/gradients.ts";
import themes from "../src/themes.json" with { type: "json" };

const clay = parseLayers(themes.Clay.light["tm-primary-image"]);
assert.equal(clay.length, 2);
assert.equal(clay[0].kind, "radial");
assert.equal(clay[0].size, "92% 88%");
assert.equal(clay[0].x, "29%");
assert.deepEqual(clay[0].stops[0], {
  color: "rgb(255 255 255 / 15%)",
  position: "",
  end: "",
});
clay[0].x = "45%";
assert.equal(
  encodeLayers(clay),
  themes.Clay.light["tm-primary-image"].replace("29% 0%", "45% 0%"),
);

let count = 0,
  layers = 0,
  aliases = 0;
for (const [name, theme] of Object.entries(themes)) {
  for (const [mode, tokens] of Object.entries(theme)) {
    for (const [key, css] of Object.entries(tokens)) {
      if (!key.endsWith("-image")) continue;
      const stack = parseLayers(css);
      const label = [name, mode, key].join(" ");
      assert.equal(encodeLayers(stack), css, label);
      if (css.startsWith("var(")) {
        assert.deepEqual(stack, [{ kind: "raw", css }]);
        aliases++;
      } else {
        assert.ok(
          stack.every((layer) => layer.kind !== "raw"),
          label,
        );
        layers += stack.length;
      }
      count++;
    }
  }
}
console.log(
  "PASS",
  count,
  "paint tokens across all presets,",
  layers,
  "editable gradients,",
  aliases,
  "preserved aliases",
);

const custom =
  "linear-gradient(to right, var(--primary, rgb(0, 20, 0)) 0 4px, color-mix(in oklab, var(--accent) 24%, transparent) 4px 6px)";
const fallback = "linear-gradient(in oklch, red, 30%, blue)";
const stack = parseLayers(custom + ", " + fallback);
assert.deepEqual(stack[1], { kind: "raw", css: fallback });
assert.equal(stack[0].angle, "to right");
assert.deepEqual(stack[0].stops[0], {
  color: "var(--primary, rgb(0, 20, 0))",
  position: "0",
  end: "4px",
});
stack[0].repeating = true;
assert.equal(encodeLayers(stack), "repeating-" + custom + ", " + fallback);
const conic =
  "repeating-conic-gradient(from .125turn at -1% 120%, rgba(0, 0, 0, 0.5) 0 40deg, #ddd 180deg)";
const [dial] = parseLayers(conic);
assert.equal(dial.kind, "conic");
assert.equal(dial.x, "-1%");
assert.equal(dial.angle, ".125turn");
assert.equal(encodeLayers([dial]), conic);
assert.deepEqual(parseLayers("none"), []);
assert.equal(encodeLayers([]), "none");
console.log(
  "PASS nested values, two-position stops, conic angles, raw CSS preservation",
);

const [fade] = parseLayers(
  "linear-gradient(white, red 30% 50%, gold, green, black 110%)",
);
assert.deepEqual(stopPositions(fade), [0, 30, 70, 90, 110]);
assert.equal(positionUnit(fade), "%");
assert.equal(positionUnit(stack[0]), "px");
assert.deepEqual(stopPositions(stack[0]), [0, 4]);
assert.equal(positionUnit(dial), "deg");
assert.deepEqual(stopPositions(dial), [0, 180]);
assert.deepEqual(
  stopPositions(parseLayers("linear-gradient(red -25%, green, blue)")[0]),
  [-25, 37.5, 100],
);
assert.equal(
  positionUnit(parseLayers("linear-gradient(red 2px, blue 100%)")[0]),
  undefined,
);
for (const kind of ["linear", "radial", "conic"]) {
  const layer = makeGradient(kind);
  assert.deepEqual(parseLayers(encodeLayers([layer])), [layer]);
}
console.log("PASS implicit stops, ranges, units, layer creation");
for (const css of [
  "conic-gradient(in oklab at 35% 40%, teal, purple)",
  "linear-gradient(red, calc(50% - 4px), green)",
  "radial-gradient(ellipse at left 3px top 2px, red, blue)",
  "linear-gradient(rgb(255 0 0), blue",
]) {
  assert.deepEqual(parseLayers(css), [{ kind: "raw", css }]);
  assert.equal(encodeLayers(parseLayers(css)), css);
}
console.log("PASS unfamiliar syntax stays in the CSS editor");
assert.equal(angleDegrees(dial), 45);
assert.equal(angleDegrees(stack[0]), 90);
assert.equal(angleDegrees(fade), 180);
assert.equal(angleDegrees({ ...fade, angle: "-100grad" }), 270);
assert.equal(angleDegrees({ ...fade, angle: "to top right" }), undefined);
assert.equal(positionExtent("deg"), 360);
assert.equal(positionExtent("px"), undefined);
console.log("PASS angle controls and conic extents");
