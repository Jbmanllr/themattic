import { shared, fadedAction } from "./directions.mjs";
import { control, gx, gy, px, py, times } from "./spacing.mjs";

const grid = (n) => times("var(--spacing)", n);
const inset = (n) => times(py, n) + " " + times(px, n);

// The short, uneven grain catches the same light on every faceplate.
const satin =
  "repeating-linear-gradient(0deg, rgb(255 255 255 / 4%) 0 1px, rgb(9 13 18 / 3%) 1px 2px, transparent 2px 4px, rgb(9 13 18 / 2%) 4px 5px, rgb(255 255 255 / 3%) 5px 6px, transparent 6px 7px)";
const lamp =
  "radial-gradient(ellipse 80% 55% at 32% 0%, rgb(255 252 227 / 18%), transparent 95%)";
const keyCap =
  "linear-gradient(180deg, rgb(255 255 255 / 22%), transparent 37%, rgb(14 22 26 / 6%) 85%, rgb(14 22 26 / 15%))";
const well = "linear-gradient(180deg, rgb(23 18 10 / 12%), transparent 6px)";
const lens =
  "linear-gradient(180deg, rgb(0 0 0 / 32%), transparent 34%, rgb(255 243 195 / 24%) 52%, transparent 66%, rgb(0 0 0 / 19%))";

// Keep the peak separate from the metered part of each bar, even on
// short bars. Both series use the same divisions and height scale.
const meter = (peak, signal) =>
  `linear-gradient(180deg, var(--${peak}) 0 3px, var(--card) 3px 5px, transparent 5px), ` +
  `repeating-linear-gradient(0deg, var(--${signal}) 0 4px, color-mix(in srgb, var(--card) 58%, var(--${signal})) 4px 5px)`;

function panel(p) {
  return {
    ...p,
    "card-foreground": p.foreground,
    "popover-foreground": p.foreground,
    "secondary-foreground": p.foreground,
    "accent-foreground": p.foreground,
    "sidebar-foreground": p.foreground,
    "sidebar-primary": p.primary,
    "sidebar-primary-foreground": p["primary-foreground"],
    "sidebar-accent-foreground": p.foreground,
    "sidebar-border": p.border,
    "sidebar-ring": p.ring,
    "chart-1": p.primary,
    "tm-field-hover-border": p.primary,
    "tm-dialog-fill": p.card,
    "tm-sidebar-hover": p["sidebar-accent"],
    "tm-tooltip-fill": p.foreground,
    "tm-tooltip-foreground": p.card,
  };
}

const Studio = {
  style: "Skeuomorphism",
  intent: "Satin aluminium, warm meter scales and a lacquered rocker",
  light: {
    ...shared,
    ...panel({
      background: "#d0d1ce",
      foreground: "#171c21",
      card: "#e7e7e3",
      popover: "#f3f3ef",
      primary: "#a1220c",
      "primary-foreground": "#fffdf7",
      secondary: "#ededea",
      muted: "#d6d8d7",
      "muted-foreground": "#393f44",
      accent: "#f6d094",
      destructive: "#971338",
      "destructive-foreground": "#ffffff",
      border: "#9a9d9c",
      input: "#51575b",
      ring: "#005484",
      "chart-2": "#965207",
      "chart-3": "#15697b",
      "chart-4": "#424955",
      "chart-5": "#596633",
      sidebar: "#d9dbd9",
      "sidebar-accent": "#f0c685",
      "tm-action-primary-hover": "#912009",
      "tm-action-secondary-hover": "#ced4d6",
      "tm-action-destructive-hover": "#fedde5",
      "tm-field-fill": "#fff8e9",
      "tm-overlay-fill": "rgb(14 18 22 / 46%)",
    }),
    "font-sans": '"Archivo Variable", "Helvetica Neue", sans-serif',
    "font-mono": '"IBM Plex Mono", monospace',
    "tm-heading-font": "var(--font-sans)",
    "tm-heading-size": "1.9375rem",
    "tm-heading-tracking": "-0.042em",
    "tm-heading-weight": "680",
    "tm-title-size": "1.125rem",
    "tm-title-tracking": "-0.023em",
    "tm-title-weight": "670",
    "tm-card-title-size-sm": "1rem",
    "tm-figure-size": "2.5rem",
    "tm-figure-color": "var(--foreground)",
    "tm-description-size": "0.875rem",
    "tm-dialog-title-size": "1.375rem",
    "tm-action-weight": "610",
    "tm-action-tracking": "0.005em",
    "tm-tab-weight": "620",
    "tm-tab-size": "var(--text-sm)",
    "tm-field-size": "0.9375rem",
    "tm-input-weight": "480",
    "tm-select-weight": "540",
    "tm-menu-item-weight": "500",
    "tm-sidebar-weight": "560",
    "tm-badge-size": "0.75rem",
    "tm-badge-tracking": "0.012em",
    "tm-badge-secondary-fill": "var(--accent)",
    "tm-badge-secondary-foreground": "var(--foreground)",

    radius: "0.375rem",
    "tm-card-radius": "calc(var(--radius) * 2)",
    "tm-dialog-radius": "calc(var(--radius) * 2)",
    "tm-menu-radius": "calc(var(--radius) * 1.5)",
    "tm-sidebar-radius": "var(--radius)",
    "tm-badge-radius": "calc(var(--radius) * 0.67)",
    "tm-checkbox-radius": "calc(var(--radius) * 0.5)",
    "tm-control-radius": "var(--radius)",
    "tm-input-radius": "var(--radius)",
    "tm-select-base-radius": "var(--radius)",
    "tm-group-radius": "var(--radius)",
    "tm-region-gap": times(gy, 5.5) + " " + times(gx, 5.5),
    "tm-card-steps": "5",
    "tm-card-steps-sm": "4",
    "tm-card-footer-inset": times(py, 4),
    "tm-card-footer-width": "1px",
    "tm-card-footer-fill": "transparent",
    "tm-control-height-xs": times(control, 6.5),
    "tm-control-height-sm": times(control, 8),
    "tm-control-base-height": times(control, 9.5),
    "tm-control-height-lg": times(control, 11),
    "tm-menu-padding": inset(1.25),
    "tm-duration": "115ms",
    "tm-control-easing": "cubic-bezier(0.2,0.7,0.3,1)",
    "tm-button-press": "0 1px",

    // Powder-coated chassis, brushed faceplate, polished dialog bevel.
    "tm-page-period": "4px",
    "tm-page-image":
      "radial-gradient(circle at 2px 2px, rgb(32 40 43 / 5%) 0 0.5px, transparent 1px)",
    "tm-canvas-image":
      "radial-gradient(ellipse 105% 115% at 26% 4%, rgb(255 255 255 / 39%), transparent 65%, rgb(19 29 35 / 12%))",
    "tm-surface-image":
      satin +
      ", linear-gradient(110deg, rgb(255 255 255 / 38%), transparent 26%, rgb(66 78 91 / 6%) 47%, rgb(255 255 255 / 25%) 69%, rgb(59 65 73 / 6%))",
    "tm-dialog-image":
      satin +
      ", linear-gradient(180deg, rgb(255 255 255 / 50%), transparent 9px), linear-gradient(119deg, rgb(255 255 255 / 42%), transparent 36%, rgb(36 49 58 / 9%) 92%)",
    "tm-menu-image":
      "linear-gradient(180deg, rgb(255 255 255 / 15%), transparent 24px, rgb(23 32 38 / 6%))",
    ...fadedAction,
    "tm-action-image":
      "repeating-linear-gradient(90deg, transparent 0 5px, rgb(39 45 50 / 12%) 5px 7px, rgb(255 255 255 / 36%) 7px 8px)",

    // Lacquer catches a narrow highlight. The upper lip shades the cap
    // as the key is pushed in and the reflection moves to the lower edge.
    "tm-primary-image":
      lamp +
      ", linear-gradient(180deg, rgb(255 205 166 / 12%), transparent 38%, rgb(85 3 0 / 9%) 40%, transparent 76%, rgb(76 6 0 / 25%))",
    "tm-button-primary-hover-image":
      lamp +
      ", linear-gradient(168deg, rgb(255 241 217 / 23%), rgb(255 215 172 / 6%) 41%, transparent 43%, rgb(71 8 1 / 16%))",
    "tm-button-primary-pressed-image":
      "linear-gradient(180deg, rgb(67 8 0 / 30%), transparent 45%, rgb(255 211 157 / 16%) 94%, transparent)",
    "tm-secondary-image": satin + ", " + keyCap,
    "tm-button-secondary-hover-image": lamp + ", " + satin + ", " + keyCap,
    "tm-button-secondary-pressed-image":
      satin +
      ", linear-gradient(180deg, rgb(15 23 31 / 18%), transparent 55%, rgb(255 255 255 / 12%))",
    "tm-button-outline-image":
      "linear-gradient(180deg, rgb(255 255 255 / 10%), transparent 25% 78%, rgb(24 33 40 / 7%))",
    "tm-button-outline-hover-image": keyCap,
    "tm-button-outline-pressed-image":
      "linear-gradient(0deg, rgb(255 255 255 / 9%), transparent 48%, rgb(19 28 34 / 12%))",

    // The input inherits the illuminated meter window. Taller readouts
    // lose the reflection and selectors get the relief of a physical key.
    "tm-field-image":
      well +
      ", linear-gradient(176deg, rgb(255 246 213 / 10%), transparent 45%, rgb(235 155 40 / 7%))",
    "tm-textarea-image": well,
    "tm-input-group-image":
      well +
      ", linear-gradient(90deg, rgb(225 145 34 / 12%), transparent 36px), linear-gradient(270deg, rgb(225 145 34 / 9%), transparent 36px)",
    "tm-select-image": keyCap,
    "tm-native-select-image":
      "linear-gradient(270deg, rgb(21 26 28 / 7%) 0 24px, transparent 24px), " +
      keyCap,
    "tm-select-dark-hover": "var(--tm-action-secondary-hover)",
    "tm-surface-width": "1px",
    "tm-surface-shadow":
      "inset 1px 1px 0px 0px rgb(255 255 255 / 94%), inset 0px -2px 0px 0px rgb(59 60 57 / 13%), 0px 1px 0px 0px rgb(22 26 30 / 31%), 0px 3px 5px -2px rgb(22 26 30 / 22%), 2px 13px 18px -11px rgb(22 26 30 / 40%)",
    "tm-dialog-shadow":
      "inset 1px 1px 0px 0px rgb(255 255 255 / 95%), inset 0px -3px 0px 0px rgb(43 47 52 / 16%), 0px 2px 1px 0px rgb(9 14 18 / 43%), 3px 22px 36px -9px rgb(12 15 18 / 50%)",
    "tm-menu-shadow":
      "inset 0px 1px 0px 0px rgb(255 255 255 / 95%), 0px 2px 3px 0px rgb(15 18 21 / 18%), 1px 10px 17px -6px rgb(15 18 21 / 35%)",
    "tm-control-shadow":
      "inset 0px 1px 0px 0px rgb(255 255 255 / 96%), inset 0px -1px 0px 0px rgb(27 32 36 / 19%), 0px 1px 0px 0px rgb(40 43 42 / 49%), 0px 2px 3px 0px rgb(22 26 30 / 18%)",
    "tm-button-primary-shadow":
      "inset 0px 1px 0px 0px rgb(255 248 227 / 35%), inset 0px 0px 0px 1px rgb(77 13 4 / 32%), 0px 1px 0px 0px rgb(79 14 3 / 90%), 0px 3px 4px -1px rgb(40 15 9 / 31%)",
    "tm-field-shadow":
      "inset 0px 1px 3px 0px rgb(52 42 27 / 26%), 0px 1px 0px 0px rgb(255 255 255 / 82%)",
    "tm-pressed-shadow":
      "inset 0px 2px 3px 0px rgb(13 16 19 / 37%), 0px 1px 0px 0px rgb(255 255 255 / 62%)",
    "tm-select-shadow": "var(--tm-control-shadow)",
    "tm-button-secondary-border": "var(--border)",
    "tm-button-secondary-hover-border": "var(--input)",
    "tm-toggle-active-shadow": "var(--tm-pressed-shadow)",
    "tm-segment-gap": times(gx, 0.75),
    "tm-segment-padding": grid(1),
    "tm-segment-radius": "var(--radius)",
    "tm-segment-fill": "#c3c6c5",
    "tm-segment-shadow": "var(--tm-field-shadow)",
    "tm-segment-rest-fill": "var(--secondary)",
    "tm-segment-rest-shadow": "var(--tm-control-shadow)",
    "tm-segment-border": "var(--border)",
    "tm-selected-image":
      "linear-gradient(180deg, rgb(51 13 5 / 22%), transparent 29%, rgb(255 213 152 / 7%) 85%, rgb(73 10 0 / 21%))",
    "tm-selected-toggle-image":
      "radial-gradient(ellipse 80% 110% at 50% 90%, rgb(255 181 56 / 21%), transparent), " +
      well,
    "tm-selected-tab-image":
      "linear-gradient(0deg, var(--chart-2) 0 2px, transparent 2px), " + keyCap,
    "tm-tabs-fill": "var(--tm-segment-fill)",
    "tm-tab-active-fill": "var(--accent)",
    "tm-tab-active-foreground": "var(--accent-foreground)",
    "tm-tab-active-border": "var(--input)",
    "tm-tabs-padding": inset(1),
    "tm-tab-list-gap": times(gx, 0.75),
    "tm-tab-shadow": "var(--tm-control-shadow)",

    // The two sizes keep a 2px channel around the molded rocker.
    "tm-switch-radius": "calc(var(--radius) * 0.67)",
    "tm-switch-width": grid(11),
    "tm-switch-height": grid(6),
    "tm-switch-width-sm": grid(9),
    "tm-switch-height-sm": grid(5),
    "tm-thumb": grid(5),
    "tm-thumb-width": grid(5.5),
    "tm-thumb-sm": grid(4),
    "tm-thumb-width-sm": grid(4.5),
    "tm-switch-on-fill": "#371a14",
    "tm-switch-off-fill": "#2b3034",
    "tm-switch-off-border": "#303538",
    "tm-switch-on-border": "#51251b",
    "tm-switch-shadow":
      "inset 0px 2px 3px 0px rgb(5 7 9 / 72%), 0px 1px 1px 0px rgb(255 255 255 / 85%)",
    // Sliding the rocker exposes the pilot lamp at the left of the slot.
    "tm-switch-image":
      "radial-gradient(circle at 22% 50%, #ffedac 0 1px, #ff9f33 1.5px 2px, rgb(255 102 6 / 40%) 3px, transparent 7px), linear-gradient(180deg, rgb(0 0 0 / 44%), transparent 76%, rgb(255 241 224 / 8%))",
    "tm-thumb-fill": "#ff512c",
    "tm-thumb-image":
      "linear-gradient(90deg, rgb(102 9 1 / 35%), transparent 23%, rgb(255 241 206 / 32%) 69%, transparent 78%, rgb(114 11 0 / 44%)), repeating-linear-gradient(90deg, transparent 0 2px, rgb(103 8 0 / 26%) 2px 3px, rgb(255 240 174 / 21%) 3px 4px)",
    "tm-thumb-shadow":
      "inset 0px 1px 0px 0px rgb(255 224 186 / 61%), inset 0px -1px 0px 0px rgb(94 6 0 / 56%), 0px 0px 0px 1px rgb(49 9 2 / 84%), 0px 2px 3px 0px rgb(10 9 7 / 56%)",
    "tm-slider-radius": "calc(var(--radius) * 0.5)",
    "tm-slider-thumb-width": grid(4),
    "tm-slider-thumb-height": grid(5),
    "tm-slider-edge": "1px",
    "tm-slider-fill": "#d1d4d5",
    "tm-slider-border": "#41474a",
    "tm-slider-track-thickness": grid(1.5),
    "tm-slider-track-fill": "var(--input)",
    "tm-slider-shadow":
      "inset 0px 1px 0px 0px rgb(255 255 255 / 97%), inset 0px -1px 0px 0px rgb(10 14 17 / 42%), 0px 1px 1px 0px rgb(15 19 22 / 63%), 1px 3px 4px 0px rgb(11 16 21 / 32%)",
    "tm-slider-thumb-image":
      "linear-gradient(90deg, transparent 42%, #32373b 42% 58%, transparent 58%), linear-gradient(90deg, rgb(0 0 0 / 27%), white 16%, transparent 29% 64%, white 84%, rgb(0 0 0 / 37%)), " +
      keyCap,
    "tm-range-image": lens,
    "tm-progress-image":
      "repeating-linear-gradient(90deg, transparent 0 6px, var(--card) 6px 7px), " +
      lens +
      ", linear-gradient(90deg, var(--chart-2), var(--primary))",
    "tm-chart-image": meter("primary", "chart-2"),
    "tm-chart-alt-fill": meter("chart-4", "chart-4"),
    "tm-chart-alt-opacity": "100%",
    "tm-chart-radius": "1px",
    "tm-axis-width": "1px",
    "tm-axis-border": "var(--input)",
  },
  dark: {
    ...panel({
      background: "#191b1e",
      foreground: "#fffaf0",
      card: "#2a2d31",
      popover: "#303438",
      primary: "#ff8661",
      "primary-foreground": "#241009",
      secondary: "#3b4046",
      muted: "#282b30",
      "muted-foreground": "#c3c6c6",
      accent: "#534128",
      destructive: "#ff8ba3",
      "destructive-foreground": "#200612",
      border: "#656970",
      input: "#aeb4bb",
      ring: "#a6daff",
      "chart-2": "#ffbd54",
      "chart-3": "#75ccdb",
      "chart-4": "#bfc9cc",
      "chart-5": "#accc86",
      sidebar: "#202226",
      "sidebar-accent": "#5b4324",
      "tm-action-primary-hover": "#ffab82",
      "tm-action-secondary-hover": "#505860",
      "tm-action-destructive-hover": "#632133",
      "tm-field-fill": "#17191c",
      "tm-overlay-fill": "rgb(5 6 7 / 64%)",
    }),
    "tm-page-image":
      "radial-gradient(circle at 2px 2px, rgb(171 180 187 / 6%) 0 0.5px, transparent 1px)",
    "tm-canvas-image":
      "radial-gradient(ellipse 105% 115% at 26% 4%, rgb(196 204 213 / 7%), transparent 60%, rgb(0 0 0 / 35%))",
    "tm-surface-image":
      satin +
      ", linear-gradient(110deg, rgb(241 245 255 / 7%), transparent 26%, rgb(5 9 13 / 12%) 47%, rgb(241 245 255 / 4%) 69%, rgb(4 7 9 / 17%))",
    "tm-dialog-image":
      satin +
      ", linear-gradient(180deg, rgb(255 255 255 / 16%), transparent 9px), linear-gradient(119deg, rgb(238 243 249 / 8%), transparent 36%, rgb(6 10 14 / 22%) 92%)",
    "tm-action-image":
      "repeating-linear-gradient(90deg, transparent 0 5px, rgb(0 0 0 / 35%) 5px 7px, rgb(255 255 255 / 9%) 7px 8px)",
    "tm-surface-shadow":
      "inset 1px 1px 0px 0px rgb(255 255 255 / 18%), inset 0px -2px 0px 0px rgb(0 0 0 / 27%), 0px 1px 0px 0px rgb(0 0 0 / 80%), 0px 3px 5px -2px rgb(0 0 0 / 58%), 2px 13px 18px -11px rgb(0 0 0 / 74%)",
    "tm-dialog-shadow":
      "inset 1px 1px 0px 0px rgb(255 255 255 / 20%), inset 0px -3px 0px 0px rgb(0 0 0 / 38%), 0px 2px 1px 0px rgb(0 0 0 / 70%), 3px 22px 36px -9px rgb(0 0 0 / 70%)",
    "tm-menu-shadow":
      "inset 0px 1px 0px 0px rgb(255 255 255 / 13%), 0px 2px 3px 0px rgb(0 0 0 / 48%), 1px 10px 17px -6px rgb(0 0 0 / 62%)",
    "tm-control-shadow":
      "inset 0px 1px 0px 0px rgb(255 255 255 / 21%), inset 0px -1px 0px 0px rgb(0 0 0 / 24%), 0px 1px 0px 0px rgb(0 0 0 / 74%), 0px 2px 3px 0px rgb(0 0 0 / 36%)",
    "tm-field-shadow":
      "inset 0px 2px 3px 0px rgb(0 0 0 / 57%), 0px 1px 0px 0px rgb(255 255 255 / 15%)",
    "tm-pressed-shadow":
      "inset 0px 2px 3px 0px rgb(0 0 0 / 52%), 0px 1px 0px 0px rgb(255 255 255 / 14%)",
    "tm-segment-fill": "#1d2023",
    "tm-switch-off-fill": "#101214",
    "tm-switch-off-border": "#787f86",
    "tm-switch-shadow":
      "inset 0px 2px 3px 0px rgb(0 0 0 / 72%), 0px 1px 1px 0px rgb(255 255 255 / 28%)",
  },
};
export default { Studio };
