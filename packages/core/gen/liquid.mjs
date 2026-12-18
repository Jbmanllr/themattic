import { shared, fadedAction } from "./directions.mjs";
import { control, gx, gy, px, py, times } from "./spacing.mjs";

const grid = (steps) => times("var(--spacing)", steps);
const inset = (steps) => times(py, steps) + " " + times(px, steps);

const layers = (...images) => images.join(", ");

// Keep the brightest reflections outside the label. A tilt moves them
// across opposite edges, a press reverses the curve of the lens.
const glint = (x) =>
  `radial-gradient(ellipse 38% 16% at ${x}% 2%, white, rgb(225 253 255 / 58%) 33%, transparent)`;
const caustic = (x) =>
  `radial-gradient(ellipse 54% 29% at ${x}% 113%, transparent 36%, rgb(102 255 251 / 78%) 49%, rgb(30 217 255 / 37%) 72%, transparent)`;
const dome =
  "linear-gradient(177deg, rgb(142 232 255 / 26%), transparent 34%, rgb(0 42 143 / 10%) 68%, rgb(53 219 255 / 26%))";
const well =
  "linear-gradient(184deg, rgb(0 24 75 / 29%), transparent 45%, rgb(124 240 255 / 23%))";

function panels(dark) {
  const light = dark ? "rgb(190 245 255 / 52%)" : "white";
  const ripple = dark ? "rgb(107 236 255 / 16%)" : "rgb(255 255 255 / 75%)";
  const water = dark ? "rgb(0 146 223 / 19%)" : "rgb(0 175 232 / 18%)";
  const sun = dark ? "rgb(255 190 117 / 14%)" : "rgb(255 221 135 / 55%)";
  return {
    "tm-surface-image": layers(
      `radial-gradient(ellipse 39% 8px at 27% 0%, ${light}, transparent)`,
      `radial-gradient(ellipse 34% 9px at 78% 100%, ${ripple}, transparent)`,
      `radial-gradient(ellipse 57% 42% at 106% 122%, transparent 55%, ${water} 64%, ${ripple} 66%, transparent 69%)`,
      dark
        ? "linear-gradient(146deg, rgb(135 226 255 / 10%), transparent 42%, rgb(9 226 244 / 5%))"
        : "linear-gradient(146deg, rgb(255 255 255 / 45%), transparent 42%, rgb(84 223 255 / 8%))",
    ),
    "tm-dialog-image": layers(
      `radial-gradient(ellipse 41% 12px at 32% 0%, ${light}, transparent)`,
      `radial-gradient(ellipse 54% 75% at 110% -10%, ${sun} 35%, ${ripple} 59%, transparent 62%)`,
      `radial-gradient(ellipse 82% 50% at 19% 137%, ${water} 70%, ${ripple} 81%, transparent 83%)`,
      `linear-gradient(152deg, ${water}, transparent 33%, transparent 74%, ${water})`,
    ),
    "tm-dialog-opacity": dark ? "83%" : "76%",
    "tm-menu-image": layers(
      `radial-gradient(ellipse 60% 9px at 36% 0%, ${light}, transparent)`,
      `radial-gradient(ellipse 8px 52% at 100% 68%, ${ripple}, transparent)`,
      `linear-gradient(165deg, ${water}, transparent 30%, transparent 78%, ${water})`,
    ),
    "tm-menu-opacity": dark ? "88%" : "81%",
    ...fadedAction,
    "tm-action-image": layers(
      `radial-gradient(ellipse 98% 88% at 108% -9%, ${sun} 51%, ${ripple} 75%, transparent 76%)`,
      `radial-gradient(ellipse 89% 106% at 104% -8%, transparent 56%, ${water} 75%, ${light} 79%, transparent 80%)`,
      `radial-gradient(ellipse 124% 96% at 115% 1%, transparent 44%, ${water} 70%, ${ripple} 73%, transparent 74%)`,
    ),
  };
}

function controls(dark) {
  const sheen = dark ? "rgb(142 232 255 / 18%)" : "rgb(255 255 255 / 84%)";
  const edge = dark ? "rgb(109 248 255 / 28%)" : "rgb(49 193 255 / 32%)";
  const hollow = dark ? "rgb(0 4 24 / 40%)" : "rgb(30 93 170 / 16%)";
  const pearl = `linear-gradient(169deg, ${sheen}, transparent 51%, ${edge})`;
  const pool = `linear-gradient(180deg, ${hollow}, transparent 41%, transparent 80%, ${sheen})`;
  return {
    "tm-secondary-image": layers(glint(25), pearl),
    "tm-button-secondary-hover-image": layers(glint(58), caustic(27), pearl),
    "tm-button-secondary-pressed-image": layers(caustic(49), well),
    "tm-button-outline-image": layers(
      `radial-gradient(ellipse 61% 36% at 21% -9%, ${sheen}, transparent)`,
      `radial-gradient(ellipse 42% 34% at 78% 109%, ${edge}, transparent)`,
    ),
    "tm-button-outline-hover-image": layers(
      glint(66),
      `linear-gradient(145deg, ${edge}, transparent 41%, ${sheen})`,
    ),
    "tm-button-outline-pressed-image": layers(
      `radial-gradient(ellipse 67% 24% at 38% 103%, ${sheen}, transparent)`,
      pool,
    ),
    "tm-button-outline-opacity": dark ? "60%" : "42%",
    "tm-field-image": layers(
      `radial-gradient(ellipse 53% 14% at 69% 100%, ${sheen}, transparent)`,
      pool,
    ),
    "tm-input-group-image": layers(
      `radial-gradient(ellipse 58px 130% at 0% 85%, ${edge}, transparent)`,
      `radial-gradient(ellipse 32% 20% at 88% 100%, ${sheen}, transparent)`,
      pool,
    ),
    "tm-textarea-image": layers(
      `radial-gradient(ellipse 41% 31px at 92% 114%, ${edge}, transparent)`,
      `linear-gradient(180deg, ${hollow}, transparent 12px)`,
    ),
    "tm-textarea-opacity": dark ? "90%" : "82%",
    "tm-select-image": layers(
      glint(24),
      `radial-gradient(ellipse 42px 140% at 100% 80%, ${edge}, transparent)`,
      pearl,
    ),
    "tm-native-select-image": layers(
      `radial-gradient(ellipse 36px 60% at 100% 95%, ${edge}, transparent)`,
      `linear-gradient(176deg, ${sheen}, transparent 47%, ${hollow})`,
    ),
    "tm-selected-toggle-image": layers(
      `radial-gradient(ellipse 73% 43% at 37% -13%, ${sheen}, transparent)`,
      `radial-gradient(ellipse 102% 47% at 50% 120%, ${edge}, transparent)`,
      dome,
    ),
    "tm-selected-tab-image": layers(
      glint(53),
      `linear-gradient(180deg, ${sheen}, transparent 24%, transparent 79%, ${edge})`,
    ),
  };
}

function reflections(dark) {
  const rim = dark ? "190 237 255 / 46%" : "255 255 255 / 98%";
  const bounce = dark ? "68 216 255 / 25%" : "187 251 255 / 94%";
  const sea = dark ? "0 2 19 / 48%" : "4 65 130 / 22%";
  const glass = (lift, spread) =>
    [
      `inset 1px 1px 0px 0px rgb(${rim})`,
      `inset -1px -1px 1px 0px rgb(${bounce})`,
      `0px 1px 3px 0px rgb(${sea})`,
      `0px ${lift}px ${lift * 2}px -${spread}px rgb(${sea})`,
    ].join(", ");
  return {
    "tm-surface-shadow": glass(20, 13),
    "tm-dialog-shadow": glass(32, 14),
    "tm-menu-shadow": glass(18, 7),
    "tm-control-shadow": glass(5, 4),
    "tm-segment-shadow": glass(7, 5),
    "tm-button-outline-shadow": glass(3, 3),
    "tm-select-shadow": glass(4, 3),
    "tm-toggle-active-shadow": glass(4, 3),
    "tm-slider-shadow": glass(7, 3),
    "tm-button-primary-shadow": [
      "inset 1px 1px 1px 0px rgb(232 252 255 / 80%)",
      "inset -1px -2px 2px 0px rgb(45 223 255 / 58%)",
      "inset 0px -3px 6px 0px rgb(0 42 160 / 27%)",
      "0px 2px 4px -1px rgb(1 32 94 / 30%)",
      "0px 6px 15px -4px rgb(1 124 255 / 47%)",
    ].join(", "),
    "tm-field-shadow": `inset 0px 2px 4px -1px rgb(${sea}), 0px 1px 1px 0px rgb(${rim})`,
    "tm-pressed-shadow": `inset 0px 2px 5px 0px rgb(${sea}), inset 0px -1px 1px 0px rgb(${bounce}), 0px 1px 2px 0px rgb(${sea})`,
    "tm-switch-shadow": `inset 0px 2px 4px 0px rgb(${sea}), 0px 1px 1px 0px rgb(${rim})`,
    "tm-thumb-shadow": `inset 1px 1px 1px 0px rgb(${rim}), inset -1px -2px 3px 0px rgb(${bounce}), 0px 2px 5px 0px rgb(0 25 62 / 44%)`,
  };
}

function palette(colors) {
  return {
    ...colors,
    "card-foreground": colors.foreground,
    "popover-foreground": colors.foreground,
    "secondary-foreground": colors.foreground,
    "accent-foreground": colors.foreground,
    "chart-1": colors.primary,
    "sidebar-foreground": colors.foreground,
    "sidebar-primary": colors.primary,
    "sidebar-primary-foreground": colors["primary-foreground"],
    "sidebar-accent": colors.accent,
    "sidebar-accent-foreground": colors.foreground,
    "sidebar-border": colors.border,
    "sidebar-ring": colors.ring,
    "tm-sidebar-hover": colors["tm-action-secondary-hover"],
    "tm-field-hover-border": colors.primary,
    "tm-tooltip-fill": colors.popover,
    "tm-tooltip-foreground": colors.foreground,
    "tm-dialog-fill": colors.card,
  };
}

const Liquid = {
  style: "Liquid Glass",
  intent: "Sunlit swells, clear lenses and electric blue controls",
  light: {
    ...shared,
    ...reflections(false),
    ...panels(false),
    ...controls(false),
    ...palette({
      background: "#cae8fc",
      foreground: "#031d39",
      card: "#f5fcff",
      popover: "#f9fdff",
      primary: "#0046bb",
      "primary-foreground": "#ffffff",
      secondary: "#e5f5ff",
      muted: "#d8edf7",
      "muted-foreground": "#2e4b66",
      accent: "#aef1ea",
      destructive: "#a50738",
      "destructive-foreground": "#ffffff",
      border: "#a1c9df",
      input: "#405e80",
      ring: "#003baa",
      "chart-2": "#007e82",
      "chart-3": "#a75400",
      "chart-4": "#5342bd",
      "chart-5": "#16709f",
      sidebar: "#dfedfd",
      "tm-action-primary-hover": "#00379d",
      "tm-action-secondary-hover": "#bfe4ff",
      "tm-action-destructive-hover": "#ffe3ec",
      "tm-field-fill": "#f7fdff",
      "tm-overlay-fill": "rgb(4 35 73 / 34%)",
    }),
    "font-sans": 'system-ui, -apple-system, "Inter Variable", sans-serif',
    "tm-heading-font": "var(--font-sans)",
    "tm-heading-size": "2rem",
    "tm-heading-weight": "690",
    "tm-heading-tracking": "-0.035em",
    "tm-figure-size": "2.75rem",
    "tm-figure-color": "var(--foreground)",
    "tm-title-size": "1.375rem",
    "tm-title-weight": "660",
    "tm-title-tracking": "-0.025em",
    "tm-card-title-size-sm": "1.125rem",
    "tm-dialog-title-size": "1.5rem",
    "tm-description-size": "0.875rem",
    "tm-description-weight": "500",
    "tm-action-weight": "610",
    "tm-tab-weight": "600",
    "tm-menu-item-weight": "510",
    "tm-sidebar-weight": "560",
    "tm-input-weight": "480",
    "tm-control-base-height": times(control, 10.5),
    "tm-control-height-lg": times(control, 12),
    "tm-action-padding": times(px, 4.5),
    "tm-action-padding-lg": times(px, 5),
    "tm-field-padding": times(px, 4),
    "tm-region-gap": times(gy, 6) + " " + times(gx, 6),
    radius: "1rem",
    "tm-control-radius": "calc(var(--radius) * 2)",
    "tm-checkbox-radius": "calc(var(--radius) * 0.4)",
    "tm-textarea-radius": "var(--radius)",
    "tm-badge-radius": "var(--tm-control-radius)",
    "tm-badge-padding": times(px, 2.25),
    "tm-card-radius": "calc(var(--radius) * 1.875)",
    "tm-card-inner-radius": "var(--radius)",
    "tm-dialog-radius": "var(--tm-card-radius)",
    "tm-card-steps": "6",
    "tm-card-steps-sm": "4.5",
    "tm-card-footer-width": "0px",
    "tm-card-footer-inset": times(py, 5),
    "tm-card-footer-fill": "transparent",
    "tm-surface-width": "0px",
    "tm-menu-radius": "calc(var(--radius) * 1.5)",
    "tm-menu-item-radius": "var(--radius)",
    "tm-menu-padding": inset(2),
    "tm-menu-item-height": times(control, 9.5),
    "tm-overlay-blur": "6px",
    "tm-duration": "175ms",
    "tm-control-easing": "cubic-bezier(0.2, 0.85, 0.25, 1)",
    "tm-button-press": "0px 1px",
    "tm-button-secondary-border": "transparent",
    "tm-button-secondary-hover-border": "transparent",
    "tm-switch-radius": "var(--tm-control-radius)",
    "tm-switch-off-fill": "#546479",
    "tm-switch-height": grid(6.5),
    "tm-switch-width": grid(12.5),
    "tm-switch-height-sm": grid(5),
    "tm-switch-width-sm": grid(10),
    "tm-thumb": grid(5.5),
    "tm-thumb-width": grid(6.5),
    "tm-thumb-sm": grid(4),
    "tm-thumb-width-sm": grid(5),
    "tm-slider-radius": "var(--tm-control-radius)",
    "tm-slider-thumb-height": grid(5.5),
    "tm-slider-thumb-width": grid(7),
    "tm-slider-track-thickness": grid(1.75),
    "tm-slider-track-fill": "color-mix(in srgb, var(--input) 38%, var(--card))",
    "tm-chart-radius": "var(--radius)",
    "tm-chart-image": layers(
      "radial-gradient(ellipse 60% 6px at 34% 1px, rgb(234 255 255 / 48%), transparent)",
      "linear-gradient(90deg, transparent, rgb(132 255 253 / 17%) 28%, transparent 70%, rgb(0 48 139 / 20%))",
      "linear-gradient(178deg, var(--chart-2), var(--chart-1) 74%)",
    ),
    "tm-chart-alt-fill": layers(
      "radial-gradient(ellipse 60% 6px at 34% 1px, rgb(255 244 212 / 52%), transparent)",
      "linear-gradient(177deg, color-mix(in srgb, var(--chart-3) 80%, gold), var(--chart-3) 68%)",
    ),
    "tm-chart-alt-opacity": "100%",
    "tm-tabs-padding": inset(1),
    "tm-tabs-fill": "var(--muted)",
    "tm-tab-radius": "var(--tm-control-radius)",
    "tm-tab-trigger-radius": "var(--tm-tab-radius)",
    "tm-tab-active-fill": "var(--card)",
    "tm-tab-active-foreground": "var(--primary)",
    "tm-tab-active-border": "transparent",
    "tm-tab-shadow": "var(--tm-control-shadow)",
    "tm-tab-list-gap": times(gx, 0.5),
    "tm-segment-fill": "var(--secondary)",
    "tm-segment-padding": times(py, 1),
    "tm-segment-radius": "var(--tm-control-radius)",
    "tm-segment-gap": times(gx, 0.5),
    "tm-segment-border": "transparent",
    "tm-segment-rest-fill": "transparent",
    "tm-segment-rest-shadow": "0 0 #0000",
    "tm-segment-active-hover":
      "var(--tm-zone-page-action-hover, var(--tm-action-primary-hover))",
    "tm-button-secondary-pressed-hover":
      "var(--tm-zone-page-action-hover, var(--tm-action-primary-hover))",

    // The wallpaper is visible through a diffuse sheet. Reserve the bright
    // refracted edges for small, interactive objects.
    "tm-canvas-image": [
      "radial-gradient(ellipse 88% 83% at 13% 120%, rgb(11 177 241 / 31%), rgb(8 230 214 / 34%) 78%, rgb(114 252 240 / 51%) 83%, rgb(227 255 255 / 80%) 84%, rgb(23 200 224 / 25%) 84.5%, rgb(239 255 255 / 84%) 90%, transparent 90.5%)",
      "radial-gradient(ellipse 73% 96% at 101% 100%, rgb(40 103 255 / 21%) 30%, rgb(4 225 214 / 39%) 72%, rgb(252 255 246 / 72%) 80%, rgb(42 203 243 / 20%) 80.5%, rgb(255 255 255 / 51%) 82%, transparent 82.5%)",
      "radial-gradient(ellipse 45% 56% at 88% 8%, #fff9d6, #ffdc90 29%, transparent 73%)",
      "linear-gradient(138deg, rgb(70 152 255 / 31%), transparent 43%)",
    ].join(", "),
    "tm-surface-blur": "22px",
    "tm-surface-filter": "blur(var(--tm-surface-blur, 13px)) saturate(1.42)",
    "tm-surface-opacity": "65%",
    "tm-finish-blur": "18px",
    "tm-finish-filter": "blur(var(--tm-finish-blur, 13px)) saturate(1.5)",
    "tm-finish-opacity": "73%",
    "tm-dialog-blur": "28px",
    "tm-dialog-filter": "blur(var(--tm-dialog-blur, 28px)) saturate(1.56)",
    "tm-menu-blur": "16px",
    "tm-menu-filter": "blur(var(--tm-menu-blur, 16px)) saturate(1.27)",
    "tm-control-blur": "9px",
    "tm-control-filter": "blur(var(--tm-control-blur, 13px)) saturate(1.35)",
    "tm-control-opacity": "63%",
    "tm-button-outline-blur": "6px",
    "tm-button-outline-filter":
      "blur(var(--tm-button-outline-blur, 6px)) saturate(1.24)",
    "tm-select-blur": "12px",
    "tm-select-filter": "blur(var(--tm-select-blur, 12px)) saturate(1.5)",
    "tm-select-opacity": "70%",
    "tm-primary-image": layers(glint(28), caustic(76), dome),
    "tm-button-primary-hover-image": layers(
      glint(61),
      caustic(26),
      "radial-gradient(ellipse 12% 75% at 100% 70%, rgb(59 255 245 / 55%), transparent)",
      dome,
    ),
    "tm-button-primary-pressed-image": layers(
      "radial-gradient(ellipse 48% 15% at 51% 97%, rgb(214 255 255 / 86%), transparent)",
      well,
    ),
    "tm-selected-image": layers(glint(38), caustic(58), dome),
    "tm-switch-image": layers(
      "radial-gradient(ellipse 63% 18% at 50% 103%, rgb(136 255 240 / 61%), transparent)",
      "linear-gradient(180deg, rgb(0 44 113 / 22%), transparent 57%, rgb(149 253 255 / 24%))",
    ),
    "tm-thumb-image": layers(
      "radial-gradient(ellipse 28% 19% at 32% 17%, white 12%, transparent)",
      "radial-gradient(ellipse 65% 49% at 68% 108%, rgb(56 245 248 / 76%), transparent)",
      "linear-gradient(142deg, rgb(255 255 255 / 32%), transparent 53%, rgb(0 150 255 / 47%))",
    ),
    "tm-slider-thumb-image": layers(glint(36), caustic(75), dome),
    "tm-range-image": layers(
      "linear-gradient(180deg, rgb(188 251 255 / 43%), transparent 55%, rgb(0 32 122 / 24%))",
      "linear-gradient(90deg, var(--primary), var(--chart-2))",
    ),
    "tm-progress-image": layers(
      "radial-gradient(ellipse 19px 110% at 99% 8%, rgb(235 255 255 / 82%), transparent)",
      "linear-gradient(180deg, rgb(151 240 255 / 41%), transparent 50%, rgb(0 41 108 / 22%))",
      "linear-gradient(104deg, var(--chart-2), var(--primary) 78%, var(--chart-2))",
    ),
  },
  dark: {
    ...reflections(true),
    ...panels(true),
    ...controls(true),
    ...palette({
      background: "#001127",
      foreground: "#f4fcff",
      card: "#071d38",
      popover: "#0d2946",
      primary: "#65ceff",
      "primary-foreground": "#001b37",
      secondary: "#17405e",
      muted: "#14314b",
      "muted-foreground": "#c1def1",
      accent: "#044952",
      destructive: "#ffb9bf",
      "destructive-foreground": "#310419",
      border: "#365978",
      input: "#8dbbdc",
      ring: "#63ffde",
      "chart-2": "#49e7cd",
      "chart-3": "#ffc16c",
      "chart-4": "#b1abff",
      "chart-5": "#81aaff",
      sidebar: "#031b34",
      "tm-action-primary-hover": "#a2eaff",
      "tm-action-secondary-hover": "#1d5076",
      "tm-action-destructive-hover": "#532038",
      "tm-field-fill": "#021931",
      "tm-switch-off-fill": "#889db6",
      "tm-overlay-fill": "rgb(0 8 29 / 55%)",
    }),
    "tm-canvas-image": [
      "radial-gradient(ellipse 88% 83% at 13% 120%, rgb(0 76 226 / 41%), rgb(0 163 174 / 22%) 78%, rgb(0 152 193 / 21%) 83%, rgb(19 190 207 / 22%) 84%, rgb(0 76 131 / 17%) 84.5%, rgb(19 190 207 / 22%) 90%, transparent 90.5%)",
      "radial-gradient(ellipse 73% 96% at 101% 100%, rgb(24 70 255 / 41%) 30%, rgb(11 179 210 / 19%) 72%, rgb(82 163 253 / 23%) 80%, rgb(4 57 143 / 16%) 80.5%, rgb(82 163 253 / 21%) 82%, transparent 82.5%)",
      "radial-gradient(ellipse 45% 56% at 88% 8%, rgb(255 176 64 / 32%), rgb(255 102 40 / 18%) 29%, transparent 73%)",
      "linear-gradient(138deg, rgb(11 129 255 / 34%), transparent 43%)",
    ].join(", "),
    "tm-control-opacity": "77%",
    "tm-finish-opacity": "81%",
  },
};

export default { Liquid };
