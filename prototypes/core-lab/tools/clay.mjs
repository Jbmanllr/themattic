import { shared, fadedAction } from "./directions.mjs";
import { control, gx, gy, px, py, times } from "./spacing.mjs";

const grid = (steps) => times("var(--spacing)", steps);

// The top left catches the light. On press the highlight moves under the lip.
const press =
  "linear-gradient(165deg, rgb(41 10 83 / 20%), transparent 51%, rgb(255 245 255 / 16%))";
const bar = (color) =>
  `radial-gradient(ellipse 76% 9px at 32% 2px, rgb(255 255 255 / 36%), transparent 80%), linear-gradient(90deg, transparent, rgb(255 255 255 / 12%) 30%, transparent 64%, rgb(52 6 116 / 22%)), linear-gradient(180deg, var(--${color}), color-mix(in srgb, var(--${color}) 85%, var(--primary)))`;

function palette(t) {
  return {
    ...t,
    "card-foreground": t.foreground,
    "popover-foreground": t.foreground,
    "secondary-foreground": t.foreground,
    "accent-foreground": t.foreground,
    "sidebar-foreground": t.foreground,
    "sidebar-primary": t.primary,
    "sidebar-primary-foreground": t["primary-foreground"],
    "sidebar-accent": t.accent,
    "sidebar-accent-foreground": t.foreground,
    "sidebar-border": t.border,
    "sidebar-ring": t.ring,
    "tm-sidebar-hover": t.accent,
    "tm-field-hover-border": t.primary,
    "tm-tooltip-foreground": t.foreground,
    "tm-tooltip-fill": t.popover,
  };
}

const Clay = {
  style: "Claymorphism",
  intent: "Whipped lavender, grape keys and a soft mint centre",
  light: {
    ...shared,
    ...palette({
      background: "#f6f1ff",
      foreground: "#271748",
      card: "#e5d8ff",
      popover: "#f2eaff",
      primary: "#5226b2",
      "primary-foreground": "#fffaff",
      secondary: "#ffb9b0",
      muted: "#eadffb",
      "muted-foreground": "#553c78",
      accent: "#a4efda",
      destructive: "#920737",
      "destructive-foreground": "#fffaff",
      border: "#c2a9ea",
      input: "#79549d",
      ring: "#4530a8",
      "chart-1": "#6337b9",
      "chart-2": "#b7315d",
      "chart-3": "#006d63",
      "chart-4": "#884287",
      "chart-5": "#994512",
      sidebar: "#ede4ff",
      "tm-dialog-fill": "#eee3ff",
      "tm-action-primary-hover": "#401891",
      "tm-action-secondary-hover": "#ff9d95",
      "tm-action-destructive-hover": "#ffc9d3",
      "tm-field-fill": "#fdfaff",
      "tm-overlay-fill": "rgb(45 19 99 / 32%)",
    }),
    "font-sans": '"Nunito Variable", "Segoe UI", sans-serif',
    "tm-heading-font": "var(--font-sans)",
    "tm-heading-size": "2rem",
    "tm-heading-weight": "890",
    "tm-heading-tracking": "-0.04em",
    "tm-figure-size": "2.625rem",
    "tm-figure-color": "var(--primary)",
    "tm-title-size": "1.375rem",
    "tm-title-weight": "850",
    "tm-title-tracking": "-0.035em",
    "tm-card-title-size-sm": "1.125rem",
    "tm-dialog-title-size": "1.5rem",
    "tm-description-size": "var(--text-sm)",
    "tm-label-weight": "750",
    "tm-input-weight": "600",
    "tm-select-weight": "720",
    "tm-action-weight": "820",
    "tm-action-tracking": "-0.01em",
    "tm-badge-weight": "800",
    "tm-tab-weight": "800",
    "tm-menu-item-weight": "700",
    "tm-sidebar-weight": "750",

    radius: "1rem",
    "tm-control-radius": "var(--radius)",
    "tm-control-base-height": times(control, 10),
    "tm-control-height-lg": times(control, 12),
    "tm-action-padding": times(px, 4),
    "tm-action-padding-lg": times(px, 5),
    "tm-field-padding": times(px, 3.5),
    "tm-checkbox-radius": "calc(var(--radius) * 0.375)",
    "tm-badge-radius": "calc(var(--radius) * 0.625)",
    "tm-badge-secondary-fill": "var(--accent)",
    "tm-badge-secondary-foreground": "var(--accent-foreground)",
    "tm-badge-padding": times(px, 2),
    "tm-card-radius": "calc(var(--radius) * 2)",
    "tm-card-inner-radius": "calc(var(--radius) * 1.5)",
    "tm-dialog-radius": "var(--tm-card-radius)",
    "tm-menu-radius": "calc(var(--radius) * 1.25)",
    "tm-menu-item-radius": "calc(var(--radius) * 0.75)",
    "tm-menu-padding": times(py, 1.5) + " " + times(px, 1.5),
    "tm-surface-width": "0px",
    "tm-card-steps": "6",
    "tm-card-steps-sm": "4.5",
    "tm-card-footer-fill": "transparent",
    "tm-card-footer-width": "0px",
    "tm-card-footer-inset": times(py, 5),
    "tm-region-gap": times(gy, 6) + " " + times(gx, 6),
    "tm-overlay-blur": "5px",
    "tm-duration": "165ms",
    "tm-control-easing": "cubic-bezier(0.2, 0.85, 0.35, 1)",
    "tm-button-press": "0px 1px",
    "tm-button-secondary-border": "transparent",
    "tm-button-secondary-hover-border": "transparent",
    "tm-select-shadow": "var(--tm-control-shadow)",

    "tm-switch-radius": "var(--radius)",
    "tm-switch-height": grid(6.5),
    "tm-switch-width": grid(12),
    "tm-switch-height-sm": grid(5),
    "tm-switch-width-sm": grid(9.5),
    "tm-switch-edge": grid(0.75),
    "tm-switch-edge-sm": grid(0.5),
    "tm-thumb": grid(5),
    "tm-thumb-sm": grid(4),
    "tm-switch-on-fill": "var(--chart-3)",
    "tm-thumb-fill": "#fffaf2",
    "tm-slider-radius": "var(--radius)",
    "tm-slider-thumb-height": grid(5),
    "tm-slider-thumb-width": grid(5),
    "tm-slider-track-thickness": grid(2.5),
    "tm-slider-fill": "#ffda77",
    "tm-slider-track-fill": "var(--border)",
    "tm-slider-shadow": "var(--tm-thumb-shadow)",
    "tm-switch-shadow": "var(--tm-segment-shadow)",
    "tm-chart-radius": "var(--radius)",
    "tm-chart-image": bar("chart-1"),
    "tm-chart-alt-fill": bar("chart-2"),
    "tm-chart-alt-opacity": "100%",
    "tm-tabs-padding": times(py, 1) + " " + times(px, 1),
    "tm-tabs-fill": "var(--muted)",
    "tm-tab-radius": "var(--radius)",
    "tm-tab-trigger-radius": "calc(var(--radius) * 0.8)",
    "tm-tab-active-fill": "var(--accent)",
    "tm-tab-active-border": "transparent",
    "tm-tab-shadow": "var(--tm-control-shadow)",
    "tm-tab-list-gap": times(gx, 1),
    "tm-segment-fill": "var(--muted)",
    "tm-segment-padding": times(py, 1),
    "tm-segment-gap": times(gx, 0.5),
    "tm-segment-radius": "var(--radius)",
    "tm-segment-border": "transparent",
    "tm-segment-rest-fill": "transparent",
    "tm-segment-rest-shadow": "0 0 #0000",
    "tm-segment-toggle-active-fill": "var(--accent)",
    "tm-segment-toggle-active-foreground": "var(--accent-foreground)",
    "tm-segment-tab-active-fill": "var(--secondary)",
    "tm-segment-tab-active-foreground": "var(--secondary-foreground)",
    "tm-toggle-active-shadow": "var(--tm-control-shadow)",

    "tm-canvas-image":
      "linear-gradient(42deg, rgb(128 240 209 / 33%), transparent 31% 65%, rgb(255 173 168 / 42%))",
    "tm-page-period": "18px",
    "tm-page-image":
      "radial-gradient(circle at 50% 50%, rgb(94 43 164 / 8%) 0.6px, transparent 1.3px)",
    ...fadedAction,
    "tm-action-image":
      "radial-gradient(circle at 88% 30px, #fff8ce, #ffce58 9px, #e68942 13px, transparent 14px), radial-gradient(circle at 33% 21px, #fff1e8, #ff9d96 12px, #cd5f89 16px, transparent 17px), radial-gradient(circle at 64% 58px, #d2fff1, #77e7cf 19px, #509eb7 27px, transparent 28px)",

    // The card takes the family light. Dialogs cast a longer shadow and menus
    // have a narrower rim so it stays clear of the first and last rows.
    "tm-surface-image":
      "radial-gradient(ellipse 87% 78% at 17% 0%, rgb(255 255 255 / 46%), transparent 90%), radial-gradient(ellipse 69% 66% at 92% 100%, rgb(157 102 245 / 13%), transparent 92%)",
    "tm-dialog-image":
      "radial-gradient(ellipse 84% 64% at 10% 0%, rgb(255 255 255 / 63%), transparent 90%), radial-gradient(ellipse 65% 85% at 100% 100%, rgb(255 159 179 / 20%), transparent 83%)",
    "tm-menu-image":
      "linear-gradient(159deg, rgb(255 255 255 / 50%), transparent 45%, rgb(151 91 227 / 9%))",

    // Primary, coral and outline keys have progressively shallower domes.
    "tm-primary-image":
      "radial-gradient(ellipse 92% 88% at 29% 0%, rgb(255 255 255 / 15%), transparent 78%), linear-gradient(165deg, transparent 54%, rgb(44 13 94 / 11%))",
    "tm-button-primary-hover-image":
      "radial-gradient(ellipse 86% 78% at 35% 5%, rgb(255 229 255 / 27%), transparent 81%), linear-gradient(172deg, transparent 53%, rgb(41 8 96 / 24%))",
    "tm-button-primary-pressed-image": press,
    "tm-secondary-image":
      "radial-gradient(ellipse 90% 70% at 31% 3%, rgb(255 249 222 / 35%), transparent 86%), linear-gradient(168deg, transparent 45%, rgb(187 41 83 / 18%))",
    "tm-button-secondary-hover-image":
      "radial-gradient(ellipse 95% 86% at 31% 5%, rgb(255 246 191 / 46%), transparent 77%), linear-gradient(173deg, transparent 57%, rgb(205 29 80 / 23%))",
    "tm-button-secondary-pressed-image":
      "linear-gradient(164deg, rgb(146 24 75 / 25%), transparent 53%, rgb(255 240 187 / 25%))",
    // Outline and select share a contextual fill with secondary. Keep a trace
    // of the local color in the lavender and apricot washes.
    "tm-button-outline-image":
      "linear-gradient(166deg, rgb(255 255 255 / 39%), transparent 52%, rgb(139 78 220 / 10%)), linear-gradient(170deg, color-mix(in srgb, var(--popover) 96%, transparent), color-mix(in srgb, var(--card) 88%, transparent))",
    "tm-button-outline-hover-image":
      "radial-gradient(ellipse 82% 82% at 24% 0%, rgb(255 255 255 / 46%), transparent), linear-gradient(166deg, color-mix(in srgb, var(--accent) 90%, transparent), color-mix(in srgb, var(--accent) 70%, transparent))",
    "tm-button-outline-pressed-image": press,

    // Recess typing areas. The select is a raised key with a warmer end cap.
    "tm-field-image":
      "linear-gradient(174deg, rgb(53 18 102 / 10%), transparent 55%, rgb(255 255 255 / 7%))",
    "tm-textarea-image":
      "linear-gradient(180deg, rgb(58 13 120 / 9%), transparent 23px), radial-gradient(ellipse at 100% 100%, rgb(148 103 242 / 9%), transparent 68%)",
    "tm-input-group-image":
      "linear-gradient(90deg, rgb(140 83 236 / 12%), transparent 48px), linear-gradient(180deg, rgb(73 35 134 / 8%), transparent 50%)",
    "tm-select-image":
      "radial-gradient(ellipse 38px 39px at 98% 74%, rgb(255 118 78 / 30%), transparent), linear-gradient(167deg, rgb(255 245 197 / 95%), rgb(255 210 96 / 74%))",
    "tm-native-select-image":
      "linear-gradient(180deg, rgb(255 245 209 / 94%), rgb(255 215 112 / 74%) 60%, rgb(255 188 98 / 57%))",

    "tm-selected-image":
      "radial-gradient(ellipse 85% 87% at 30% 0%, rgb(255 255 255 / 12%), transparent 72%), linear-gradient(158deg, transparent 44%, rgb(51 9 90 / 19%))",
    "tm-selected-toggle-image":
      "radial-gradient(ellipse 86% 80% at 27% 3%, rgb(255 254 213 / 30%), transparent 81%), linear-gradient(173deg, transparent 53%, rgb(22 122 99 / 20%))",
    "tm-selected-tab-image":
      "linear-gradient(174deg, rgb(255 255 255 / 26%), transparent 42%, rgb(93 43 156 / 12%))",
    "tm-switch-image":
      "linear-gradient(175deg, rgb(34 6 64 / 28%), transparent 49%, rgb(255 255 255 / 15%))",
    "tm-thumb-image":
      "radial-gradient(circle at 33% 24%, rgb(255 255 255 / 77%), transparent 47%, rgb(107 58 163 / 25%) 84%)",
    "tm-slider-thumb-image":
      "radial-gradient(circle at 30% 23%, rgb(255 255 236 / 78%), transparent 49%, rgb(243 95 39 / 52%) 85%)",
    "tm-range-image":
      "linear-gradient(180deg, rgb(255 255 255 / 32%), transparent 55%, rgb(60 6 108 / 34%))",
    "tm-progress-image":
      "linear-gradient(180deg, rgb(255 255 255 / 24%), transparent 45%, rgb(73 14 110 / 27%)), linear-gradient(90deg, transparent 28%, var(--chart-2))",

    "tm-surface-shadow":
      "inset 3px 4px 7px 0px rgb(255 255 255 / 94%), inset -5px -8px 14px -1px rgb(130 74 212 / 26%), 2px 5px 8px -5px rgb(90 36 152 / 24%), 5px 15px 26px -11px rgb(79 38 147 / 34%)",
    "tm-dialog-shadow":
      "inset 4px 5px 8px 0px rgb(255 255 255 / 92%), inset -6px -10px 16px -2px rgb(130 66 200 / 28%), 3px 9px 15px -7px rgb(52 15 108 / 29%), 8px 28px 55px -14px rgb(48 12 100 / 38%)",
    "tm-menu-shadow":
      "inset 2px 3px 5px 0px rgb(255 255 255 / 83%), inset -3px -4px 10px -2px rgb(127 76 202 / 20%), 4px 12px 32px -8px rgb(55 18 128 / 35%)",
    "tm-control-shadow":
      "inset 2px 2px 3px 0px rgb(255 255 255 / 56%), inset -2px -4px 6px -1px rgb(82 22 127 / 24%), 2px 5px 9px -3px rgb(67 17 129 / 31%)",
    "tm-button-primary-shadow":
      "inset 2px 3px 4px -1px rgb(229 199 255 / 59%), inset -2px -5px 7px -1px rgb(36 5 91 / 55%), 2px 6px 10px -3px rgb(70 15 158 / 41%)",
    "tm-pressed-shadow":
      "inset 1px 3px 5px 0px rgb(40 7 81 / 33%), inset -1px -1px 2px 0px rgb(255 255 255 / 34%)",
    "tm-field-shadow":
      "inset 2px 3px 6px -1px rgb(92 48 157 / 22%), inset -1px -2px 4px 0px rgb(255 255 255 / 79%), 0px 1px 2px 0px rgb(255 255 255 / 68%)",
    "tm-segment-shadow":
      "inset 2px 3px 5px -1px rgb(79 37 142 / 20%), inset -2px -2px 4px -1px rgb(255 255 255 / 72%)",
    "tm-thumb-shadow":
      "inset 1px 1px 3px 0px rgb(255 255 255 / 78%), inset -2px -2px 3px 0px rgb(69 29 132 / 22%), 1px 2px 4px 0px rgb(45 12 98 / 35%)",
  },
  dark: {
    ...palette({
      background: "#211830",
      foreground: "#fff9ff",
      card: "#3b295b",
      popover: "#443166",
      primary: "#ceb2ff",
      "primary-foreground": "#281045",
      secondary: "#5a2c46",
      muted: "#38284c",
      "muted-foreground": "#d8c7f2",
      accent: "#235b55",
      destructive: "#ffadbe",
      "destructive-foreground": "#320a1d",
      border: "#67518c",
      input: "#ba9fe4",
      ring: "#83f8d6",
      "chart-1": "#b18bff",
      "chart-2": "#ff958c",
      "chart-3": "#80e3c9",
      "chart-4": "#f397e0",
      "chart-5": "#ffd483",
      sidebar: "#312344",
      "tm-dialog-fill": "#412f60",
      "tm-action-primary-hover": "#e1cbff",
      "tm-action-secondary-hover": "#70334d",
      "tm-action-destructive-hover": "#642440",
      "tm-field-fill": "#2a1e43",
      "tm-overlay-fill": "rgb(15 6 38 / 64%)",
    }),
    "tm-thumb-fill": "var(--primary-foreground)",
    "tm-slider-border": "var(--primary-foreground)",
    "tm-canvas-image":
      "linear-gradient(42deg, rgb(104 210 191 / 15%), transparent 31% 65%, rgb(255 138 142 / 16%))",
    "tm-page-image":
      "radial-gradient(circle at 50% 50%, rgb(231 212 255 / 9%) 0.6px, transparent 1.3px)",
    "tm-surface-image":
      "radial-gradient(ellipse 87% 78% at 17% 0%, rgb(209 173 255 / 14%), transparent 90%), radial-gradient(ellipse 69% 66% at 92% 100%, rgb(27 4 61 / 22%), transparent 92%)",
    "tm-dialog-image":
      "radial-gradient(ellipse 84% 64% at 10% 0%, rgb(218 193 255 / 14%), transparent 90%), radial-gradient(ellipse 65% 85% at 100% 100%, rgb(251 98 172 / 12%), transparent 83%)",
    "tm-menu-image":
      "linear-gradient(159deg, rgb(227 210 255 / 10%), transparent 45%, rgb(31 0 72 / 20%))",
    "tm-button-outline-image":
      "linear-gradient(166deg, rgb(208 178 255 / 13%), transparent 52%, rgb(40 7 86 / 18%)), linear-gradient(170deg, color-mix(in srgb, var(--popover) 96%, transparent), color-mix(in srgb, var(--card) 88%, transparent))",
    "tm-button-outline-hover-image":
      "radial-gradient(ellipse 82% 82% at 24% 0%, rgb(217 255 248 / 15%), transparent), linear-gradient(166deg, color-mix(in srgb, var(--accent) 90%, transparent), color-mix(in srgb, var(--accent) 70%, transparent))",
    "tm-secondary-image":
      "radial-gradient(ellipse 90% 70% at 31% 3%, rgb(255 203 158 / 17%), transparent 86%), linear-gradient(168deg, transparent 45%, rgb(163 18 70 / 20%))",
    "tm-button-secondary-hover-image":
      "radial-gradient(ellipse 95% 86% at 31% 5%, rgb(255 190 152 / 19%), transparent 77%), linear-gradient(173deg, transparent 57%, rgb(151 13 59 / 27%))",
    "tm-select-image":
      "radial-gradient(ellipse 38px 39px at 98% 74%, rgb(255 119 37 / 16%), transparent), linear-gradient(167deg, rgb(126 82 40 / 85%), rgb(98 55 37 / 80%))",
    "tm-native-select-image":
      "linear-gradient(180deg, rgb(126 82 40 / 88%), rgb(98 55 37 / 80%) 53%, rgb(111 39 27 / 63%))",
    "tm-selected-toggle-image":
      "radial-gradient(ellipse 86% 80% at 27% 3%, rgb(175 255 233 / 12%), transparent 81%), linear-gradient(173deg, transparent 53%, rgb(7 66 67 / 25%))",
    "tm-thumb-image":
      "radial-gradient(circle at 33% 24%, rgb(243 207 255 / 32%), transparent 47%, rgb(14 2 48 / 45%) 84%)",
    "tm-surface-shadow":
      "inset 3px 4px 7px -1px rgb(222 195 255 / 33%), inset -5px -8px 14px -1px rgb(14 6 36 / 45%), 2px 5px 8px -5px rgb(9 3 22 / 47%), 5px 15px 26px -11px rgb(9 3 22 / 67%)",
    "tm-dialog-shadow":
      "inset 4px 5px 8px -1px rgb(227 200 255 / 36%), inset -6px -10px 16px -2px rgb(13 5 36 / 52%), 3px 9px 15px -7px rgb(10 1 29 / 54%), 8px 28px 55px -14px rgb(6 1 18 / 76%)",
    "tm-menu-shadow":
      "inset 2px 3px 5px -1px rgb(227 203 255 / 27%), inset -3px -4px 10px -1px rgb(18 5 46 / 35%), 4px 12px 32px -8px rgb(6 1 19 / 64%)",
    "tm-control-shadow":
      "inset 2px 2px 3px 0px rgb(255 231 255 / 27%), inset -2px -4px 6px -1px rgb(20 4 49 / 39%), 2px 5px 9px -3px rgb(9 3 23 / 57%)",
    "tm-button-primary-shadow":
      "inset 2px 3px 4px -1px rgb(255 255 255 / 79%), inset -2px -5px 7px -1px rgb(93 39 180 / 45%), 2px 6px 10px -3px rgb(12 2 37 / 60%)",
    "tm-pressed-shadow":
      "inset 1px 3px 5px 0px rgb(27 7 69 / 47%), inset -1px -1px 2px 0px rgb(255 242 255 / 19%)",
    "tm-field-shadow":
      "inset 2px 3px 6px -1px rgb(7 2 22 / 39%), inset -1px -2px 4px 0px rgb(206 163 246 / 8%), 0px 1px 2px 0px rgb(202 163 248 / 16%)",
    "tm-segment-shadow":
      "inset 2px 3px 5px -1px rgb(17 2 37 / 37%), inset -2px -2px 4px -1px rgb(255 212 255 / 14%)",
    "tm-thumb-shadow":
      "inset 1px 1px 2px 0px rgb(239 212 255 / 24%), inset -2px -2px 3px 0px rgb(11 0 33 / 50%), 1px 2px 4px 0px rgb(12 0 34 / 40%)",
  },
};

export default { Clay };
