import { shared, fadedAction } from "./directions.mjs";
import { control, gx, gy, px, py, times } from "./spacing.mjs";

const grid = (units) => times("var(--spacing)", units);
const inset = (units) => times(py, units) + " " + times(px, units);

// The same upper-left light illuminates every moulded edge. Inside the wells
// the lower-right wall catches the light. Keep all layers editable in Studio.
function depth(dark) {
  const key = dark ? "151 198 248" : "255 255 255";
  const shade = dark ? "3 11 24" : "96 125 164";
  const edge = dark ? 24 : 92;
  const shine = dark ? 11 : 88;
  const cast = dark ? 71 : 44;
  const light = (alpha) => `rgb(${key} / ${alpha}%)`;
  const shadow = (alpha) => `rgb(${shade} / ${alpha}%)`;
  const raised = (x, y, blur, spread) =>
    [
      `inset 1px 1px 1px 0px ${light(edge)}`,
      `inset -1px -1px 2px 0px ${shadow(19)}`,
      `1px 2px 3px -1px ${shadow(dark ? 36 : 16)}`,
      `-${x}px -${y}px ${blur}px ${spread}px ${light(shine)}`,
      `${x}px ${y}px ${blur}px ${spread}px ${shadow(cast)}`,
    ].join(", ");
  const well = (offset, blur, reflection = shine) =>
    [
      `inset ${offset}px ${offset}px ${blur}px 0px ${shadow(cast)}`,
      `inset -${offset}px -${offset}px ${blur}px 0px ${light(reflection)}`,
      `1px 1px 1px 0px ${light(edge)}`,
    ].join(", ");
  const surface = `linear-gradient(137deg, ${light(dark ? 7 : 20)}, transparent 52%, ${shadow(7)})`;
  const secondary = `linear-gradient(150deg, ${light(dark ? 16 : 65)}, transparent 62%, ${shadow(9)})`;
  const field = `linear-gradient(170deg, ${shadow(8)}, transparent 45%, ${light(dark ? 5 : 24)})`;
  const select = `linear-gradient(180deg, ${light(dark ? 12 : 58)}, transparent 78%, ${shadow(10)})`;
  const thumb = `radial-gradient(circle at 31% 24%, ${light(dark ? 32 : 96)}, transparent 46%, ${shadow(26)} 90%)`;
  const grooves = [9, 25, 41, 57, 73, 89].map(
    (r) =>
      `transparent ${r - 1}px, ${shadow(15)} ${r}px, ${light(dark ? 13 : 70)} ${r + 1}px, transparent ${r + 2}px`,
  );
  return {
    "tm-surface-shadow": raised(8, 9, 19, -2),
    "tm-dialog-shadow": raised(13, 17, 32, -6),
    "tm-menu-shadow": raised(5, 7, 15, -1),
    "tm-control-shadow": raised(3, 4, 7, 0),
    "tm-button-outline-shadow": raised(2, 3, 6, -1),
    "tm-select-shadow": raised(2, 3, 5, -1),
    "tm-button-primary-shadow": [
      "inset 1px 1px 1px 0px rgb(255 229 198 / 63%)",
      "inset -1px -2px 3px 0px rgb(126 34 4 / 28%)",
      `-3px -3px 7px 0px ${light(shine)}`,
      `4px 5px 9px -1px ${shadow(cast)}`,
      "1px 4px 8px -3px rgb(248 77 19 / 42%)",
    ].join(", "),
    "tm-field-shadow": well(3, 6),
    "tm-pressed-shadow": well(3, 5, dark ? 10 : 42),
    "tm-segment-shadow": well(3, 6),
    "tm-switch-shadow": [
      "inset 2px 2px 4px 0px rgb(5 23 50 / 48%)",
      "inset -1px -1px 2px 0px rgb(218 238 255 / 28%)",
      `1px 1px 2px 0px ${light(edge)}`,
    ].join(", "),
    "tm-thumb-shadow": [
      `inset 1px 1px 2px 0px ${light(edge)}`,
      "inset -1px -1px 2px 0px rgb(25 49 76 / 26%)",
      "1px 2px 3px 0px rgb(12 32 56 / 44%)",
    ].join(", "),
    "tm-slider-shadow": raised(2, 3, 5, 0),

    // One diffuse source on the porcelain. The narrower rims on a menu
    // and the crown of a dialog catch more light than the card face.
    "tm-canvas-image": `linear-gradient(138deg, ${light(dark ? 4 : 24)}, transparent 45%, ${shadow(8)})`,
    "tm-surface-image": surface,
    "tm-dialog-image": `radial-gradient(ellipse at 30% 0%, ${light(dark ? 9 : 38)}, transparent 65%), ${surface}`,
    "tm-menu-image": `linear-gradient(180deg, ${light(dark ? 12 : 50)}, transparent 18px), ${surface}`,
    ...fadedAction,
    "tm-action-image": `radial-gradient(circle at 92% 6%, ${grooves.join(", ")})`,

    // Secondary keys share the raised face. Outlines catch less light.
    "tm-secondary-image": secondary,
    "tm-button-secondary-hover-image": `radial-gradient(ellipse at 40% 0%, ${light(dark ? 20 : 63)}, transparent 76%), ${secondary}`,
    "tm-button-secondary-pressed-image": "var(--tm-field-image)",
    "tm-button-outline-image": `linear-gradient(160deg, ${light(dark ? 6 : 23)}, transparent 62%)`,
    "tm-button-outline-hover-image": "var(--tm-secondary-image)",
    "tm-button-outline-pressed-image": `linear-gradient(140deg, ${shadow(18)}, transparent 70%, ${light(dark ? 11 : 40)})`,

    "tm-field-image": field,
    "tm-textarea-image": `linear-gradient(180deg, ${shadow(13)}, transparent 18px), ${field}`,
    "tm-input-group-image": `linear-gradient(90deg, ${shadow(11)}, transparent 36px, transparent 85%, ${light(dark ? 6 : 25)}), ${field}`,
    "tm-select-image": select,
    "tm-native-select-image": `linear-gradient(270deg, ${shadow(14)}, transparent 34px), ${select}`,
    "tm-selected-toggle-image": `linear-gradient(155deg, ${shadow(16)}, transparent 55%, ${light(dark ? 10 : 30)})`,
    "tm-selected-tab-image": `linear-gradient(180deg, ${light(dark ? 16 : 47)}, transparent 62%, ${shadow(7)})`,
    "tm-thumb-image": thumb,
    "tm-slider-thumb-image": `radial-gradient(circle, ${shadow(44)} 0 2px, ${light(edge)} 3px, transparent 4px), ${thumb}`,
  };
}

function porcelain(colors) {
  return {
    ...colors,
    "card-foreground": colors.foreground,
    "popover-foreground": colors.foreground,
    "secondary-foreground": colors.foreground,
    "accent-foreground": colors.foreground,
    "sidebar-foreground": colors.foreground,
    "sidebar-primary": colors.primary,
    "sidebar-primary-foreground": colors["primary-foreground"],
    "sidebar-accent": colors.accent,
    "sidebar-accent-foreground": colors.foreground,
    "sidebar-border": colors.border,
    "sidebar-ring": colors.ring,
    "tm-sidebar-hover": colors["tm-action-secondary-hover"],
    "tm-field-hover-border": colors.ring,
    "tm-tooltip-fill": colors.foreground,
    "tm-tooltip-foreground": colors.card,
    "tm-dialog-fill": colors.card,
  };
}

const primary =
  "linear-gradient(162deg, rgb(255 183 92 / 17%), transparent 47%, rgb(133 28 2 / 16%)), linear-gradient(180deg, rgb(255 67 13 / 24%), transparent)";
const range =
  "linear-gradient(180deg, rgb(255 227 161 / 40%), transparent 40%, rgb(130 22 2 / 29%))";

const Relief = {
  style: "Neumorphism",
  intent: "Powder-blue porcelain, recessed tracks and tangerine keys",
  light: {
    ...shared,
    ...porcelain({
      background: "#dce6f2",
      foreground: "#152945",
      card: "#e1eaf4",
      popover: "#eaf2fa",
      primary: "#a73607",
      "primary-foreground": "#fffaf5",
      secondary: "#e0eaf5",
      muted: "#d2deec",
      "muted-foreground": "#425776",
      accent: "#c8d9eb",
      destructive: "#981b3f",
      "destructive-foreground": "#fff8fb",
      border: "#afc1d6",
      input: "#5b7190",
      ring: "#245a9d",
      "chart-1": "#d34817",
      "chart-2": "#3768a8",
      "chart-3": "#347782",
      "chart-4": "#8a501b",
      "chart-5": "#6d5a97",
      sidebar: "#d6e2f1",
      "tm-action-primary-hover": "#952903",
      "tm-action-secondary-hover": "#c8daee",
      "tm-action-destructive-hover": "#ffdae3",
      "tm-field-fill": "#d9e4f1",
      "tm-thumb-fill": "#f9fcff",
      "tm-switch-on-fill": "#1965be",
      "tm-overlay-fill": "rgb(36 58 88 / 32%)",
    }),
    ...depth(false),
    "font-sans": '"Nunito Variable", "Segoe UI", sans-serif',
    "font-mono": '"IBM Plex Mono", monospace',
    "tm-heading-font": "var(--font-sans)",
    "tm-heading-size": "2rem",
    "tm-heading-weight": "800",
    "tm-heading-tracking": "-0.038em",
    "tm-figure-size": "2.75rem",
    "tm-figure-color": "var(--foreground)",
    "tm-title-size": "1.3125rem",
    "tm-title-weight": "780",
    "tm-title-tracking": "-0.025em",
    "tm-card-title-size-sm": "1.125rem",
    "tm-dialog-title-size": "1.5rem",
    "tm-description-size": "0.875rem",
    "tm-description-weight": "550",
    "tm-label-weight": "700",
    "tm-label-size": "0.875rem",
    "tm-action-weight": "760",
    "tm-tab-weight": "750",
    "tm-sidebar-weight": "680",
    "tm-input-weight": "590",
    "tm-select-weight": "650",
    "tm-menu-item-weight": "630",
    "tm-badge-weight": "750",
    "tm-control-base-height": times(control, 10),
    "tm-control-height-lg": times(control, 12),
    "tm-region-gap": times(gy, 7) + " " + times(gx, 7),
    "tm-action-padding": times(px, 4),
    "tm-action-padding-lg": times(px, 5),
    "tm-field-padding": times(px, 3.5),
    "tm-control-edge": "1px",
    "tm-card-steps": "6",
    "tm-card-steps-sm": "4.5",
    "tm-card-footer-inset": times(py, 4),
    "tm-card-footer-width": "0px",
    "tm-card-footer-fill": "transparent",
    "tm-card-width": "0px",
    "tm-dialog-width": "0px",
    "tm-menu-padding": inset(1.5),
    "tm-menu-item-height": times(control, 9),
    radius: "0.875rem",
    "tm-control-radius": "var(--radius)",
    "tm-input-radius": "var(--radius)",
    "tm-select-base-radius": "var(--radius)",
    "tm-textarea-radius": "var(--radius)",
    "tm-checkbox-radius": "calc(var(--radius) * 0.4)",
    "tm-checkbox-size": grid(4.5),
    "tm-badge-radius": "var(--radius)",
    "tm-menu-radius": "calc(var(--radius) * 1.3)",
    "tm-menu-item-radius": "calc(var(--radius) * 0.85)",
    "tm-card-radius": "calc(var(--radius) * 1.85)",
    "tm-dialog-radius": "var(--tm-card-radius)",
    "tm-tab-radius": "var(--radius)",
    "tm-tab-active-fill": "var(--card)",
    "tm-tab-active-foreground": "var(--ring)",
    "tm-tab-active-border": "transparent",
    "tm-tab-shadow": "var(--tm-control-shadow)",
    "tm-tabs-fill": "var(--muted)",
    "tm-tabs-padding": inset(1.25),
    "tm-tabs-height": times(control, 11),
    "tm-tab-list-gap": times(gx, 1),
    "tm-toggle-active-shadow": "var(--tm-field-shadow)",
    "tm-toggle-active-fill": "var(--accent)",
    "tm-toggle-active-foreground": "var(--foreground)",
    "tm-segment-rest-shadow": "0 0 #0000",
    "tm-segment-rest-fill": "transparent",
    "tm-segment-active-hover": "var(--tm-action-primary-hover)",
    "tm-button-secondary-pressed-hover": "var(--tm-action-primary-hover)",
    "tm-segment-border": "transparent",
    "tm-segment-fill": "var(--muted)",
    "tm-segment-gap": "2px",
    "tm-segment-padding": "5px",
    "tm-segment-radius": "calc(var(--radius) * 1.45)",
    "tm-button-secondary-border": "transparent",
    "tm-outline-edge": "var(--border)",
    "tm-switch-radius": "var(--radius)",
    "tm-switch-width": grid(12),
    "tm-switch-width-sm": grid(9.5),
    "tm-switch-height": grid(6.5),
    "tm-switch-height-sm": grid(5),
    "tm-switch-edge": grid(0.75),
    "tm-switch-edge-sm": grid(0.5),
    "tm-thumb": grid(5),
    "tm-thumb-sm": grid(4),
    "tm-slider-radius": "var(--radius)",
    "tm-slider-track-thickness": grid(2),
    "tm-slider-thumb-height": grid(5),
    "tm-slider-thumb-width": grid(5),
    "tm-slider-fill": "var(--card)",
    "tm-slider-border": "var(--input)",
    "tm-chart-radius": "var(--radius)",
    "tm-chart-image":
      "linear-gradient(90deg, rgb(238 248 255 / 24%), transparent 43%, rgb(14 40 81 / 27%)), linear-gradient(180deg, var(--chart-2), var(--ring))",
    "tm-chart-alt-fill":
      "linear-gradient(90deg, rgb(255 207 142 / 28%), transparent 43%, rgb(136 32 3 / 21%)), linear-gradient(180deg, var(--chart-1), var(--primary))",
    "tm-chart-alt-opacity": "100%",
    "tm-primary-image": primary,
    "tm-button-primary-hover-image": `radial-gradient(ellipse at 35% 0%, rgb(255 156 76 / 19%), transparent 68%), ${primary}`,
    "tm-button-primary-pressed-image":
      "linear-gradient(155deg, rgb(95 19 0 / 42%), transparent 58%, rgb(255 151 83 / 23%))",
    "tm-selected-image": "var(--tm-primary-image)",
    "tm-switch-image":
      "linear-gradient(175deg, rgb(7 28 65 / 29%), transparent 48%, rgb(217 240 255 / 22%))",
    "tm-range-image": range,
    "tm-progress-image": `repeating-linear-gradient(90deg, transparent 0 11px, rgb(255 251 226 / 50%) 11px 12px), ${range}`,
    "tm-overlay-blur": "4px",
    "tm-button-press": "none",
    "tm-duration": "180ms",
    "tm-control-easing": "cubic-bezier(0.2, 0.75, 0.3, 1)",
  },
  dark: {
    ...porcelain({
      background: "#1d2b3d",
      foreground: "#eef5ff",
      card: "#223349",
      popover: "#283c54",
      primary: "#ffa365",
      "primary-foreground": "#25170b",
      secondary: "#26394e",
      muted: "#192638",
      "muted-foreground": "#b5c8df",
      accent: "#304962",
      destructive: "#ffacbb",
      "destructive-foreground": "#381021",
      border: "#465b77",
      input: "#90aac8",
      ring: "#86caff",
      "chart-1": "#ff8751",
      "chart-2": "#82aff8",
      "chart-3": "#5ed2ce",
      "chart-4": "#ffcd83",
      "chart-5": "#c1adf6",
      sidebar: "#1a293c",
      "tm-action-primary-hover": "#ffbb86",
      "tm-action-secondary-hover": "#334f6e",
      "tm-action-destructive-hover": "#552536",
      "tm-field-fill": "#1e2d41",
      "tm-thumb-fill": "#132238",
      "tm-switch-on-fill": "#7ac6ff",
      "tm-overlay-fill": "rgb(5 13 23 / 58%)",
    }),
    ...depth(true),
  },
};

export default { Relief };
