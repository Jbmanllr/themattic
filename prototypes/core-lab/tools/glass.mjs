import { shared, fadedAction } from "./directions.mjs";
import { control, gx, gy, px, py, times } from "./spacing.mjs";

const grid = (n) => times("var(--spacing)", n);
const inset = (n) => times(py, n) + " " + times(px, n);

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
    "tm-sidebar-hover": t.secondary,
    "tm-field-hover-border": t.primary,
    "tm-tooltip-fill": t.popover,
    "tm-tooltip-foreground": t.foreground,
  };
}

// Let light collect along the curved lips of the four overlapping petals.
// Keep the centre open so the page colour shows through the frost.
function petals(rose, apricot, plum, pearl) {
  return [
    `radial-gradient(ellipse 51% 71% at 116% -18%, transparent 47%, ${apricot} 71%, ${rose} 91%, ${pearl} 99.5%, ${plum} 100%, transparent 113%)`,
    `radial-gradient(ellipse 69% 64% at 94% -35%, ${rose} 43%, ${plum} 76%, ${rose} 94%, ${pearl} 99.7%, ${rose} 100%, transparent 118%)`,
    `radial-gradient(ellipse 60% 66% at -17% 111%, ${plum} 48%, ${rose} 79%, ${apricot} 96%, ${pearl} 99.7%, ${plum} 100%, transparent 112%)`,
    `radial-gradient(ellipse 79% 62% at 16% 131%, ${rose} 58%, ${plum} 81%, ${apricot} 96%, ${pearl} 99.6%, ${rose} 100%, transparent 116%)`,
    `linear-gradient(133deg, ${apricot}, transparent 44%, ${plum} 85%, ${rose} 113%)`,
  ].join(", ");
}

// The shorter folds sit behind the date choices, away from the card title.
function bloom(rose, plum, pearl) {
  return [
    `radial-gradient(ellipse 39% 92% at 101% -20%, ${rose}, ${pearl} 99%, ${plum} 100%, transparent 132%)`,
    `radial-gradient(ellipse 76% 67% at 106% -9%, ${plum} 33%, ${rose} 79%, ${pearl} 99%, ${rose} 100%, transparent 130%)`,
    `radial-gradient(ellipse 73% 48% at 92% -14%, ${rose} 67%, ${pearl} 99%, ${plum} 100%, transparent 121%)`,
  ].join(", ");
}

const Glass = {
  style: "Glassmorphism",
  intent: "Frosted panels over folds of rose, apricot and plum",
  light: {
    ...shared,
    ...palette({
      background: "#fff5f3",
      foreground: "#30152c",
      card: "#fffafd",
      popover: "#fffbfc",
      primary: "#82144e",
      "primary-foreground": "#ffffff",
      secondary: "#ffeff4",
      muted: "#f7e5ec",
      "muted-foreground": "#592742",
      accent: "#ffd3e5",
      destructive: "#920524",
      "destructive-foreground": "#ffffff",
      border: "#d09aaf",
      input: "#804561",
      ring: "#63114d",
      "chart-1": "#b1215e",
      "chart-2": "#864a88",
      "chart-3": "#a64425",
      "chart-4": "#0e6766",
      "chart-5": "#8a5b17",
      sidebar: "#fbe4ed",
      "tm-dialog-fill": "#fff7fa",
      "tm-action-primary-hover": "#670935",
      "tm-action-secondary-hover": "#ffc6db",
      "tm-action-destructive-hover": "#ffdfe3",
      "tm-field-fill": "#fffafc",
      "tm-overlay-fill": "rgb(60 9 42 / 32%)",
    }),
    "font-sans": '"Source Sans 3 Variable", "Segoe UI", sans-serif',
    "font-serif": '"Newsreader Variable", Georgia, serif',
    "tm-heading-font": "var(--font-serif)",
    "tm-heading-size": "2.125rem",
    "tm-heading-weight": "530",
    "tm-heading-tracking": "-0.035em",
    "tm-title-size": "1.5rem",
    "tm-title-weight": "580",
    "tm-title-tracking": "-0.025em",
    "tm-card-title-size-sm": "1.25rem",
    "tm-dialog-title-size": "1.625rem",
    "tm-description-size": "0.9375rem",
    "tm-figure-size": "2.75rem",
    "tm-figure-color": "var(--foreground)",
    "tm-action-size": "0.9375rem",
    "tm-action-weight": "650",
    "tm-tab-weight": "650",
    "tm-menu-item-weight": "550",
    "tm-sidebar-weight": "600",
    "tm-input-weight": "500",
    "tm-select-size": "0.9375rem",
    radius: "0.875rem",
    "tm-control-radius": "var(--radius)",
    "tm-control-base-height": times(control, 10),
    "tm-control-height-lg": times(control, 12),
    "tm-action-padding": times(px, 4.5),
    "tm-action-padding-lg": times(px, 5),
    "tm-field-padding": times(px, 3.5),
    "tm-card-radius": "calc(var(--radius) * 2)",
    "tm-card-inner-radius": "var(--radius)",
    "tm-card-steps": "6",
    "tm-card-steps-sm": "4.5",
    "tm-card-footer-inset": times(py, 5),
    "tm-card-footer-width": "0px",
    "tm-card-footer-fill": "transparent",
    "tm-dialog-radius": "var(--tm-card-radius)",
    "tm-overlay-blur": "7px",
    "tm-region-gap": times(gy, 6) + " " + times(gx, 6),
    "tm-surface-width": "1px",
    "tm-surface-border": "rgb(255 255 255 / 85%)",
    "tm-badge-radius": "var(--radius)",
    "tm-badge-padding": times(px, 2),
    "tm-menu-radius": "calc(var(--radius) * 1.4)",
    "tm-menu-item-radius": "calc(var(--radius) * 0.8)",
    "tm-menu-padding": inset(1.5),
    "tm-sidebar-radius": "var(--radius)",
    "tm-checkbox-radius": "calc(var(--radius) * 0.36)",
    "tm-button-secondary-border": "var(--input)",
    "tm-button-secondary-hover-border": "var(--primary)",
    "tm-tabs-padding": inset(1),
    "tm-tabs-fill": "var(--muted)",
    "tm-tab-radius": "var(--radius)",
    "tm-tab-trigger-radius": "calc(var(--radius) * 0.75)",
    "tm-tab-active-fill": "var(--primary)",
    "tm-tab-active-foreground": "var(--primary-foreground)",
    "tm-tab-line-foreground": "var(--primary)",
    "tm-tab-active-border": "transparent",
    "tm-tab-shadow": "var(--tm-button-primary-shadow)",
    "tm-tab-list-gap": times(gx, 0.5),
    "tm-segment-fill": "var(--card)",
    "tm-segment-radius": "var(--radius)",
    "tm-segment-padding": times(py, 1),
    "tm-segment-gap": times(gx, 0.5),
    "tm-segment-rest-fill": "transparent",
    "tm-segment-rest-shadow": "0 0 #0000",
    "tm-segment-border": "transparent",
    "tm-switch-radius": "var(--radius)",
    "tm-switch-height": grid(6),
    "tm-switch-width": grid(11),
    "tm-switch-height-sm": grid(5),
    "tm-switch-width-sm": grid(9),
    "tm-thumb": grid(5),
    "tm-thumb-sm": grid(4),
    "tm-slider-radius": "var(--radius)",
    "tm-slider-thumb-width": grid(4.5),
    "tm-slider-thumb-height": grid(4.5),
    "tm-slider-track-thickness": grid(1.5),
    "tm-switch-on-fill": "var(--primary)",
    "tm-switch-shadow":
      "inset 0px 2px 4px -1px rgb(45 8 39 / 48%), 0px 1px 1px 0px rgb(255 248 240 / 47%)",
    "tm-slider-shadow":
      "inset 0px 1px 2px 0px rgb(255 239 224 / 67%), 0px 2px 5px -1px rgb(54 13 42 / 47%)",
    "tm-chart-radius": "var(--radius-md)",
    "tm-chart-image":
      "linear-gradient(100deg, rgb(255 233 211 / 19%), transparent 42%, rgb(101 10 65 / 15%)), linear-gradient(180deg, var(--chart-1), var(--primary))",
    "tm-chart-alt-fill":
      "linear-gradient(180deg, var(--chart-2), color-mix(in srgb, var(--chart-2) 58%, var(--primary)))",
    "tm-chart-alt-opacity": "100%",
    "tm-duration": "165ms",
    "tm-control-easing": "cubic-bezier(0.22, 0.75, 0.26, 1)",
    "tm-button-press": "0px 1px",
    "tm-canvas-image": petals(
      "rgb(255 110 158 / 29%)",
      "rgb(255 181 111 / 33%)",
      "rgb(154 88 184 / 29%)",
      "rgb(255 255 253 / 88%)",
    ),
    ...fadedAction,
    "tm-action-image": bloom(
      "rgb(238 89 141 / 22%)",
      "rgb(155 77 178 / 26%)",
      "rgb(255 255 255 / 90%)",
    ),
    "tm-surface-blur": "22px",
    "tm-surface-filter": "blur(var(--tm-surface-blur, 13px)) saturate(145%)",
    "tm-surface-opacity": "58%",
    "tm-surface-image":
      "radial-gradient(ellipse 70% 73% at 3% -12%, rgb(255 255 255 / 78%), transparent), linear-gradient(125deg, transparent 50%, rgb(242 195 228 / 12%) 78%, rgb(255 255 255 / 48%))",
    "tm-dialog-blur": "32px",
    "tm-dialog-filter": "blur(var(--tm-dialog-blur, 32px)) saturate(116%)",
    "tm-dialog-opacity": "83%",
    "tm-dialog-image":
      "radial-gradient(ellipse 66% 82% at 106% -26%, rgb(252 174 195 / 56%), transparent), radial-gradient(ellipse 78% 50% at 0% 116%, rgb(192 134 211 / 27%), transparent), linear-gradient(158deg, rgb(255 255 255 / 85%), transparent 68%)",
    "tm-menu-blur": "26px",
    "tm-menu-filter": "blur(var(--tm-menu-blur, 26px)) saturate(108%)",
    "tm-menu-opacity": "92%",
    "tm-menu-image":
      "linear-gradient(162deg, rgb(255 255 255 / 89%), transparent 36%, rgb(255 214 193 / 16%)), radial-gradient(ellipse 48% 100% at 114% 33%, rgb(224 158 209 / 24%), transparent)",
    "tm-finish-blur": "16px",
    "tm-finish-filter": "blur(var(--tm-finish-blur, 13px)) saturate(125%)",
    "tm-finish-opacity": "79%",

    // The highlight widens on hover and moves below the finger on press.
    "tm-primary-image":
      "radial-gradient(ellipse 82% 102% at 30% -26%, rgb(255 249 229 / 36%), transparent 73%), linear-gradient(117deg, rgb(244 97 86 / 23%), transparent 48%, rgb(120 33 135 / 18%)), linear-gradient(180deg, transparent 60%, rgb(52 3 37 / 18%))",
    "tm-button-primary-hover-image":
      "radial-gradient(ellipse 91% 117% at 62% -19%, rgb(255 243 214 / 36%), transparent 78%), linear-gradient(139deg, rgb(255 126 112 / 28%), transparent 62%, rgb(145 42 134 / 16%))",
    "tm-button-primary-pressed-image":
      "radial-gradient(ellipse 91% 87% at 58% 127%, rgb(255 200 152 / 37%), transparent 93%), linear-gradient(176deg, rgb(60 3 50 / 29%), transparent 63%)",
    "tm-control-opacity": "74%",
    "tm-button-secondary-opacity": "86%",
    "tm-secondary-image":
      "linear-gradient(155deg, rgb(255 255 255 / 85%), transparent 71%), radial-gradient(ellipse 98% 94% at 78% 130%, rgb(249 140 178 / 40%), transparent)",
    "tm-button-secondary-hover-image":
      "radial-gradient(ellipse 74% 95% at 62% -18%, rgb(255 255 255 / 85%), transparent), linear-gradient(117deg, rgb(255 203 179 / 28%), transparent 67%, rgb(184 94 173 / 16%))",
    "tm-button-secondary-pressed-image":
      "linear-gradient(168deg, rgb(90 27 83 / 17%), transparent 57%, rgb(255 231 218 / 32%))",
    "tm-button-outline-blur": "10px",
    "tm-button-outline-filter":
      "blur(var(--tm-button-outline-blur, 10px)) saturate(126%)",
    "tm-button-outline-opacity": "43%",
    "tm-button-outline-image":
      "linear-gradient(120deg, rgb(255 255 255 / 61%), transparent 35%, transparent 77%, rgb(255 249 234 / 58%))",
    "tm-button-outline-hover-image":
      "linear-gradient(142deg, rgb(255 255 255 / 67%), transparent 59%, rgb(255 136 177 / 25%))",
    "tm-button-outline-pressed-image":
      "radial-gradient(ellipse 98% 129% at 55% -7%, rgb(113 31 90 / 18%), transparent 80%)",

    "tm-field-image":
      "linear-gradient(180deg, rgb(114 37 83 / 8%), transparent 39%, rgb(255 255 255 / 59%))",
    "tm-textarea-opacity": "91%",
    "tm-textarea-image":
      "linear-gradient(180deg, rgb(129 53 106 / 7%), transparent 13px), radial-gradient(ellipse 75% 80% at 0% 115%, rgb(255 220 190 / 21%), transparent)",
    "tm-input-group-image":
      "linear-gradient(104deg, rgb(208 134 205 / 15%), transparent 24%, transparent 79%, rgb(255 195 192 / 26%))",
    "tm-select-blur": "9px",
    "tm-select-filter": "blur(var(--tm-select-blur, 9px)) saturate(118%)",
    "tm-select-opacity": "63%",
    "tm-select-image":
      "radial-gradient(ellipse 38% 130% at 103% 56%, rgb(217 137 190 / 34%), transparent), linear-gradient(165deg, rgb(255 255 255 / 78%), transparent 68%, rgb(252 177 179 / 24%))",
    "tm-native-select-opacity": "86%",
    "tm-native-select-image":
      "linear-gradient(176deg, rgb(255 255 255 / 84%), transparent 51%, rgb(201 112 188 / 15%))",

    "tm-selected-image":
      "radial-gradient(ellipse 76% 119% at 12% -27%, rgb(255 230 206 / 33%), transparent), linear-gradient(155deg, transparent 32%, rgb(112 25 96 / 18%))",
    "tm-selected-toggle-image":
      "linear-gradient(118deg, rgb(220 109 163 / 22%), transparent 54%, rgb(175 118 206 / 19%)), linear-gradient(180deg, rgb(255 255 255 / 14%), transparent 48%)",
    "tm-selected-tab-image":
      "radial-gradient(ellipse 77% 86% at 51% 132%, rgb(255 185 138 / 46%), transparent), linear-gradient(173deg, rgb(255 242 218 / 14%), transparent 54%, rgb(82 6 55 / 12%))",
    "tm-switch-image":
      "radial-gradient(ellipse 93% 95% at 45% 126%, rgb(255 180 148 / 33%), transparent), linear-gradient(180deg, rgb(57 7 46 / 14%), transparent 54%)",
    "tm-thumb-image":
      "radial-gradient(circle at 37% 21%, rgb(255 255 255 / 94%), transparent 36%), radial-gradient(circle at 45% 30%, transparent 34%, rgb(202 85 161 / 30%) 73%, rgb(255 242 229 / 86%))",
    "tm-slider-thumb-image":
      "radial-gradient(circle at 48% 59%, rgb(213 102 160 / 42%), transparent 55%), linear-gradient(144deg, rgb(255 244 225 / 61%), transparent 53%, rgb(183 82 169 / 26%))",
    "tm-range-image":
      "linear-gradient(180deg, rgb(255 224 219 / 27%), transparent 61%, rgb(61 8 60 / 19%))",
    "tm-progress-image":
      "linear-gradient(180deg, rgb(255 255 255 / 19%), transparent 72%), linear-gradient(90deg, var(--chart-2), var(--primary) 57%, var(--chart-1))",

    "tm-dialog-shadow":
      "inset 0px 1px 1px 0px rgb(255 255 255 / 96%), 0px 7px 19px -9px rgb(88 17 61 / 27%), 0px 30px 80px -24px rgb(79 10 80 / 36%)",
    "tm-button-outline-shadow":
      "inset 0px 1px 1px 0px rgb(255 255 255 / 89%), 0px 1px 2px 0px rgb(118 53 79 / 12%)",
    "tm-select-shadow":
      "inset 0px 1px 0px 0px rgb(255 255 255 / 87%), 0px 3px 6px -3px rgb(87 12 72 / 27%)",
    "tm-surface-shadow":
      "inset 0px 1px 0px 0px rgb(255 255 255 / 95%), 0px 2px 5px -2px rgb(105 12 60 / 15%), 0px 20px 42px -18px rgb(99 32 105 / 34%)",
    "tm-menu-shadow":
      "inset 0px 1px 0px 0px rgb(255 255 255 / 95%), 0px 4px 9px -4px rgb(69 3 47 / 21%), 0px 18px 38px -10px rgb(100 21 62 / 24%)",
    "tm-control-shadow":
      "inset 0px 1px 0px 0px rgb(255 255 255 / 96%), 0px 3px 8px -3px rgb(126 18 70 / 29%)",
    "tm-button-primary-shadow":
      "inset 0px 1px 0px 0px rgb(255 223 229 / 56%), inset 0px -1px 0px 0px rgb(65 2 38 / 34%), 0px 6px 15px -5px rgb(165 13 82 / 49%)",
    "tm-field-shadow":
      "inset 0px 2px 4px -2px rgb(114 18 57 / 19%), 0px 1px 0px 0px rgb(255 255 255 / 91%)",
    "tm-pressed-shadow":
      "inset 0px 2px 5px -1px rgb(68 4 33 / 37%), inset 0px -1px 0px 0px rgb(255 255 255 / 32%)",
    "tm-thumb-shadow":
      "inset 0px 1px 1px 0px rgb(255 255 255 / 90%), 0px 1px 4px 0px rgb(45 4 25 / 43%)",
    "tm-segment-shadow":
      "inset 0px 0px 0px 1px rgb(255 255 255 / 83%), 0px 2px 7px -2px rgb(101 12 66 / 25%)",
  },
  dark: {
    ...palette({
      background: "#1c1025",
      foreground: "#fff8fa",
      card: "#321d35",
      popover: "#35203a",
      primary: "#ffc2d6",
      "primary-foreground": "#370f2b",
      secondary: "#4d2542",
      muted: "#44253f",
      "muted-foreground": "#f9daea",
      accent: "#682347",
      destructive: "#ffb9ab",
      "destructive-foreground": "#3d0a0f",
      border: "#955174",
      input: "#e1aacb",
      ring: "#ffdc9e",
      "chart-1": "#ff8fa8",
      "chart-2": "#d2acff",
      "chart-3": "#ffb595",
      "chart-4": "#8bdace",
      "chart-5": "#f9d77a",
      sidebar: "#2e1028",
      "tm-dialog-fill": "#321a35",
      "tm-action-primary-hover": "#ffcee1",
      "tm-action-secondary-hover": "#743054",
      "tm-action-destructive-hover": "#631b30",
      "tm-field-fill": "#1f0e23",
      "tm-overlay-fill": "rgb(22 3 22 / 56%)",
    }),
    "tm-canvas-image": petals(
      "rgb(236 43 119 / 18%)",
      "rgb(255 140 99 / 13%)",
      "rgb(134 74 195 / 25%)",
      "rgb(255 192 207 / 17%)",
    ),
    "tm-action-image": bloom(
      "rgb(233 76 137 / 26%)",
      "rgb(167 111 236 / 24%)",
      "rgb(255 211 200 / 37%)",
    ),
    "tm-surface-border": "rgb(251 198 235 / 27%)",
    "tm-surface-image":
      "radial-gradient(ellipse 64% 77% at 5% -14%, rgb(255 202 185 / 17%), transparent), linear-gradient(126deg, transparent 56%, rgb(224 112 178 / 6%) 81%, rgb(226 175 255 / 16%))",
    "tm-dialog-image":
      "radial-gradient(ellipse 66% 82% at 106% -26%, rgb(242 112 178 / 22%), transparent), radial-gradient(ellipse 78% 50% at 0% 116%, rgb(161 101 211 / 19%), transparent), linear-gradient(158deg, rgb(255 209 196 / 10%), transparent 68%)",
    "tm-menu-image":
      "linear-gradient(162deg, rgb(252 179 177 / 12%), transparent 42%, rgb(107 55 149 / 11%)), radial-gradient(ellipse 48% 100% at 114% 33%, rgb(224 158 209 / 9%), transparent)",
    "tm-secondary-image":
      "linear-gradient(155deg, rgb(255 189 216 / 21%), transparent 72%), radial-gradient(ellipse 98% 94% at 78% 130%, rgb(231 112 173 / 17%), transparent)",
    "tm-button-secondary-hover-image":
      "radial-gradient(ellipse 74% 95% at 62% -18%, rgb(255 212 198 / 19%), transparent), linear-gradient(117deg, rgb(255 169 135 / 9%), transparent 67%, rgb(184 94 173 / 14%))",
    "tm-button-secondary-pressed-image":
      "linear-gradient(168deg, rgb(37 3 33 / 35%), transparent 57%, rgb(255 189 174 / 13%))",
    "tm-button-outline-image":
      "linear-gradient(120deg, rgb(255 204 218 / 16%), transparent 35%, transparent 77%, rgb(240 199 250 / 10%))",
    "tm-button-outline-hover-image":
      "linear-gradient(142deg, rgb(255 200 211 / 18%), transparent 59%, rgb(231 128 220 / 13%))",
    "tm-button-outline-pressed-image":
      "radial-gradient(ellipse 98% 129% at 55% -7%, rgb(31 3 35 / 38%), transparent 80%)",
    "tm-field-image":
      "linear-gradient(180deg, rgb(24 1 22 / 27%), transparent 39%, rgb(255 158 194 / 7%))",
    "tm-textarea-image":
      "linear-gradient(180deg, rgb(20 0 11 / 26%), transparent 13px), radial-gradient(ellipse 75% 80% at 0% 115%, rgb(193 87 162 / 11%), transparent)",
    "tm-input-group-image":
      "linear-gradient(104deg, rgb(179 102 203 / 14%), transparent 24%, transparent 79%, rgb(255 174 158 / 11%))",
    "tm-select-image":
      "radial-gradient(ellipse 38% 130% at 103% 56%, rgb(222 136 211 / 19%), transparent), linear-gradient(165deg, rgb(255 208 192 / 16%), transparent 68%, rgb(252 130 170 / 8%))",
    "tm-native-select-image":
      "linear-gradient(176deg, rgb(255 214 216 / 13%), transparent 51%, rgb(205 139 212 / 12%))",
    "tm-thumb-image":
      "radial-gradient(circle at 37% 21%, rgb(255 206 220 / 48%), transparent 34%), radial-gradient(circle at 45% 30%, transparent 34%, rgb(22 0 23 / 56%) 73%, rgb(191 89 164 / 41%))",
    "tm-dialog-shadow":
      "inset 0px 1px 1px 0px rgb(255 216 212 / 31%), 0px 7px 19px -9px rgb(19 0 18 / 58%), 0px 30px 80px -24px rgb(11 0 10 / 87%)",
    "tm-button-outline-shadow":
      "inset 0px 1px 1px 0px rgb(255 229 237 / 19%), 0px 1px 2px 0px rgb(18 0 10 / 32%)",
    "tm-select-shadow":
      "inset 0px 1px 0px 0px rgb(255 222 219 / 25%), 0px 3px 6px -3px rgb(20 0 23 / 51%)",
    "tm-surface-shadow":
      "inset 0px 1px 0px 0px rgb(255 237 237 / 25%), 0px 2px 5px -2px rgb(23 1 12 / 25%), 0px 18px 44px -19px rgb(14 0 12 / 65%)",
    "tm-menu-shadow":
      "inset 0px 1px 0px 0px rgb(255 237 237 / 24%), 0px 4px 9px -4px rgb(22 0 13 / 49%), 0px 18px 38px -10px rgb(12 0 11 / 66%)",
    "tm-control-shadow":
      "inset 0px 1px 0px 0px rgb(255 226 211 / 22%), 0px 3px 8px -3px rgb(15 1 11 / 62%)",
    "tm-button-primary-shadow":
      "inset 0px 1px 0px 0px rgb(255 249 244 / 87%), inset 0px -1px 0px 0px rgb(111 10 68 / 37%), 0px 6px 16px -6px rgb(255 61 148 / 44%)",
    "tm-field-shadow":
      "inset 0px 2px 4px -2px rgb(14 0 7 / 56%), 0px 1px 0px 0px rgb(255 231 243 / 16%)",
    "tm-pressed-shadow":
      "inset 0px 2px 5px -1px rgb(52 2 28 / 35%), inset 0px -1px 0px 0px rgb(255 208 213 / 31%)",
    "tm-thumb-shadow":
      "inset 0px 1px 1px 0px rgb(255 195 209 / 36%), 0px 1px 4px 0px rgb(17 2 9 / 73%)",
    "tm-segment-shadow":
      "inset 0px 0px 0px 1px rgb(255 206 217 / 28%), 0px 2px 7px -2px rgb(16 2 11 / 59%)",
  },
};

export default { Glass };
