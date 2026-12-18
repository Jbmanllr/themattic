import { hoverColor } from "./zones.mjs";
import { px, gx, gy, times } from "./spacing.mjs";
// Prepared once for the pinned Base stock. The consumer sees ordinary utilities.
const v = (name, fallback) =>
  "var(--tm-" + name + (fallback ? "," + fallback : "") + ")";
const clear = "0_0_#0000";
const shadow = (name, fallback = clear) =>
  "shadow-[shadow:" + v(name + "-shadow", fallback) + "]";
const type = (size, leading) => "text-[length:" + size + "]/[" + leading + "]";
const radius = (role) => v(role + "-radius", v("control-radius"));
const svg = "[&_svg:not([class*='size-'])]:size-";
const step = (x) => "calc(var(--spacing)*" + x + ")";

function hover(s, role, variant) {
  const id = role === "toggle" ? role : "button-" + variant;
  const family = ["outline", "ghost", undefined].includes(variant)
    ? "neutral"
    : variant;
  return s.replace(/hover:(bg|text)-([^ ]+)/g, (_, prop, color) => {
    const [base, alpha] = color.split("/");
    const fallback = color.startsWith("[")
      ? color.slice(1, -1)
      : alpha
        ? "color-mix(in_oklab,var(--" + base + ")_" + alpha + "%,transparent)"
        : "var(--" + base + ")";
    const tail = prop === "bg" ? "-hover" : "-hover-foreground";
    const contextual = hoverColor(family, prop, fallback);
    const surface =
      family === "secondary" && prop === "bg"
        ? "var(--_tm-pressed-hover," + contextual + ")"
        : contextual;
    return (
      "hover:" +
      prop +
      "-[color:" +
      v(id + tail, v("action-" + family + tail, surface)) +
      "]"
    );
  });
}

function actionSize(role, kind) {
  const button = role === "button";
  const icon = kind.startsWith("icon");
  const size = kind.replace(/^icon-?|^default$/, "");
  const suffix = size ? "-" + size : "";
  const height = v(
    role + "-height" + suffix,
    v("control-height" + suffix, suffix ? undefined : v("control-base-height")),
  );
  const select = (name, fallback) =>
    suffix ? v(role + "-" + name + suffix, fallback) : fallback;
  const compact = size === "xs" || size === "sm";
  const natural = compact
    ? v("action-radius" + suffix, v("control-radius"))
    : v("control-radius");
  const corner = select("radius", v(role + "-radius", natural));
  const outer = select(
    "radius",
    v(role + "-radius", v(role + "-group-radius", v("control-radius"))),
  );
  const classes = [
    (icon ? "size" : "h") + "-[" + height + "]",
    "rounded-[" + corner + "]",
    "[--action-outer:" + outer + "]",
  ];
  if (button && compact)
    classes.push(
      "in-data-[slot=button-group]:rounded-[" +
        select(
          "radius",
          v("button-radius", v("group-radius" + suffix, "var(--action-outer)")),
        ) +
        "]",
    );
  const iconKind = icon ? "icon" : role;
  const iconSize = v(
    iconKind + "-svg" + suffix,
    step(
      icon
        ? size === "xs"
          ? 3
          : 4
        : size === "xs"
          ? 3
          : size === "sm"
            ? 3.5
            : 4,
    ),
  );
  classes.push(svg + "[" + iconSize + "]");
  if (icon) return classes.join(" ");

  const family = (key, fallback) =>
    suffix ? v("action-" + key + suffix, fallback) : fallback;
  const pad = select(
    "padding",
    v(
      role + "-padding",
      v(role + "-base-padding", family("padding", v("action-padding"))),
    ),
  );
  const cut = v("action-inset" + suffix, times(px, size === "sm" ? 1 : 0.5));
  const edge = "max(0px,calc(" + pad + "_-_" + cut + "))";
  classes.push(
    "px-[" + pad + "]",
    "has-data-[icon=inline-end]:pr-[" + edge + "]",
    "has-data-[icon=inline-start]:pl-[" + edge + "]",
  );
  if (button)
    classes.push(
      compact ? "gap-1" : "gap-[" + v("button-gap", times(gx, 1.5)) + "]",
    );
  else
    classes.push(
      "min-w-[" + height + "]",
      "[--joined-padding:" +
        select(
          "padding",
          v("toggle-padding", v("toggle-group-padding", times(px, 2))),
        ) +
        "]",
    );
  if (suffix) {
    const metric = (key, local) =>
      select(key, v(role + "-" + key, family(key, "var(--_tm-" + local + ")")));
    const leading = compact
      ? select(
          "leading",
          v(
            role + "-leading",
            v(
              "action-leading" + suffix,
              button
                ? v("action-button-leading" + suffix, "inherit")
                : "inherit",
            ),
          ),
        )
      : metric("leading", "leading");
    classes.push(type(metric("size", "type"), leading));
  }
  return classes.join(" ");
}

function groupClasses(role, key, s) {
  const base = radius(role);
  const outer = "var(--action-outer," + base + ")";
  if (key === "ButtonGroupText/cn") {
    return (
      s
        .replace("rounded-lg", "rounded-[" + base + "]")
        .replace(
          "bg-muted",
          "bg-[color:var(--tm-button-group-fill,var(--muted))]",
        )
        .replace(
          "text-sm",
          type(v("action-size", "var(--text-sm)"), v("action-leading", "20px")),
        )
        .replace("font-medium", "font-[number:var(--tm-action-weight,500)]")
        .replace(svg + "4", svg + "[" + v("button-svg", step(4)) + "]") +
      " [text-transform:var(--tm-action-case,none)] border-[color:var(--tm-button-group-border,var(--_tm-zone-border,var(--border)))] border-b-[color:var(--tm-button-group-bottom,var(--tm-button-group-border,var(--_tm-zone-border,var(--border))))] " +
      shadow("action-outline")
    );
  }
  if (key === "ToggleGroup/cn") {
    const rest = "var(--_tm-group-radius," + base + ")";
    return (
      s
        .replace(
          "gap-[--spacing(var(--gap))]",
          "gap-[var(--_tm-segment-gap," +
            times(gy, "var(--gap)") +
            "_" +
            times(gx, "var(--gap)") +
            ")]",
        )
        .replace("rounded-lg", "tm-toggle-group rounded-[" + rest + "]")
        .replace(
          "rounded-[min(var(--radius-md),10px)]",
          "rounded-[" +
            v(
              "toggle-radius-sm",
              v("toggle-radius", v("action-radius-sm", rest)),
            ) +
            "]",
        ) +
      " data-[spacing=0]:data-[variant=outline]:" +
      shadow("action-outline")
    );
  }
  if (key === "ToggleGroupItem/cn") {
    const edge =
      "max(0px,calc(var(--joined-padding)_-_" +
      v("toggle-group-inset", times(px, 0.5)) +
      "))";
    s =
      s
        .replace(":px-2", ":px-[var(--joined-padding)]")
        .replace(/:(pl|pr)-1\.5/g, ":$1-[" + edge + "]") +
      " group-data-[spacing=0]/toggle-group:shadow-none";
  }
  return s
    .replace(/rounded-([lrtb])-lg/g, "rounded-$1-[" + outer + "]")
    .replace(/rounded-([lrtb])-none/g, "rounded-$1-[var(--_tm-join,0px)]")
    .replace(/border-([lt])-0/g, "border-$1-[length:var(--_tm-seam,0px)]");
}

function switchClasses(s) {
  const border = "var(--switch-inner-edge)",
    inset = v("switch-inset", "0px");
  return s
    .replace(
      "bg-background",
      "bg-[color:var(--tm-thumb-fill,var(--_tm-zone-surface,var(--background)))]",
    )
    .replace(
      "dark:data-unchecked:bg-foreground",
      "dark:data-unchecked:bg-[color:var(--tm-thumb-fill,var(--_tm-zone-text,var(--foreground)))]",
    )
    .replace(
      "dark:data-checked:bg-primary-foreground",
      "dark:data-checked:bg-[color:var(--tm-thumb-fill,var(--_tm-zone-on-primary,var(--primary-foreground)))]",
    )
    .replace("rounded-full", "rounded-[" + v("switch-radius", "9999px") + "]")
    .replace(
      " border border-transparent ",
      " border-[length:" +
        border +
        "] border-transparent data-checked:border-[color:var(--tm-switch-on-border,transparent)] data-unchecked:border-[color:var(--tm-switch-off-border,transparent)] " +
        shadow("switch") +
        " ",
    )
    .replace(
      "data-checked:bg-primary ",
      "data-checked:bg-[color:var(--tm-switch-on-fill,var(--_tm-zone-primary,var(--primary)))] ",
    )
    .replace(
      "data-unchecked:bg-input dark:data-unchecked:bg-input/80",
      "tm-switch data-unchecked:bg-[color:var(--tm-switch-off-fill,var(--_tm-switch-off,var(--_tm-zone-field-edge,var(--input))))]",
    )
    .replace(
      /(default|sm)\]:(h|w)-\[[\d.]+px\]/g,
      (_, size, axis) =>
        size +
        "]:" +
        axis +
        "-[" +
        v(
          "switch-" +
            (axis === "h" ? "height" : "width") +
            (size === "sm" ? "-sm" : ""),
        ) +
        "]",
    )
    .replace(
      /(group-data-\[size=(default|sm)\]\/switch:)size-[34]/g,
      (_, prefix, size) => {
        const suffix = size === "sm" ? "-sm" : "",
          thumb = v("thumb" + suffix);
        return (
          prefix +
          "h-[" +
          thumb +
          "] " +
          prefix +
          "w-[" +
          v("thumb-width" + suffix, thumb) +
          "]"
        );
      },
    )
    .replace(
      /(default|sm)\]\/switch:data-checked:translate-x-\[calc\(100%-2px\)\]/g,
      (_, size) =>
        size +
        "]/switch:data-checked:translate-x-[calc(" +
        v("switch-width" + (size === "sm" ? "-sm" : "")) +
        "_-_100%_-_2*" +
        border +
        "_-_" +
        inset +
        ")]",
    )
    .replaceAll(
      "data-unchecked:translate-x-0",
      "data-unchecked:translate-x-[" + inset + "]",
    )
    .replace(
      "ring-0 transition-transform",
      "shrink-0 not-dark:[background-clip:var(--tm-thumb-clip,border-box)] ring-0 " +
        shadow("thumb") +
        " transition-transform",
    );
}

export function actionClasses(file, key, s) {
  const role = file.replace(".tsx", "");
  if (role === "switch" || role === "button")
    s = s.replace(
      "aria-invalid:ring-3",
      "aria-invalid:ring-[length:var(--tm-action-invalid-width,3px)]",
    );
  if (role === "switch") return switchClasses(s);
  if (role.endsWith("-group")) return groupClasses(role.split("-")[0], key, s);
  const [, part, kind] = key.split("/");
  if (part === "size") return actionSize(role, kind);
  const button = role === "button";
  if (part === "base") {
    if (button)
      s = s
        .replace(
          " border border-transparent",
          " border-[length:var(--tm-control-edge,1px)] border-transparent",
        )
        .replace("translate-y-px", "[translate:var(--tm-button-press,0_1px)]")
        .replace(
          "focus-visible:border-ring",
          "focus-visible:border-[color:var(--tm-button-focus-border,var(--_tm-zone-ring,var(--ring)))]",
        );
    s =
      (button ? "tm-action " : "tm-action tm-toggle ") +
      s
        .replace("rounded-lg ", "")
        .replace("text-sm", type("var(--_tm-type)", "var(--_tm-leading)"))
        .replace("font-medium", "font-[number:var(--tm-action-weight,500)]")
        .replace(
          "bg-clip-padding",
          "[background-clip:var(--tm-button-clip,padding-box)]",
        )
        .replace(" " + svg + "4", "")
        .replace("gap-1 ", "gap-[var(--tm-toggle-gap," + gx + ")] ");
    s +=
      " [text-transform:var(--tm-action-case,none)] tracking-[var(--tm-action-tracking,normal)]";
  }
  const variant = kind === "default" ? "primary" : kind;
  if (button && part === "variant") {
    if (["primary", "destructive"].includes(variant))
      s +=
        (variant === "primary" ? " tm-primary" : "") +
        " shadow-[shadow:var(--_tm-press-depth," +
        v("button-" + variant + "-shadow", v("control-shadow", clear)) +
        ")]";
    if (["secondary", "outline"].includes(variant))
      s += " tm-raised shadow-(shadow:--raised-shadow)";
    if (variant === "secondary")
      s =
        s
          .replaceAll(
            "bg-secondary",
            "bg-[color:var(--tm-button-secondary-fill,var(--tm-action-secondary-fill,var(--_tm-pressed-fill,var(--_tm-frost-control,var(--_tm-zone-control,var(--secondary))))))]",
          )
          .replaceAll(
            "text-secondary-foreground",
            "text-[color:var(--tm-button-secondary-foreground,var(--_tm-pressed-ink,var(--_tm-zone-ink,var(--secondary-foreground))))]",
          ) + " tm-secondary border-(color:--raised-border)";
    if (variant === "outline")
      s +=
        " text-[color:var(--tm-button-outline-foreground,var(--_tm-zone-ink,inherit))]";
    if (variant === "ghost")
      s +=
        " text-[color:var(--tm-button-ghost-foreground,var(--_tm-zone-muted,inherit))]";
    if (variant === "primary")
      s = s.replace(
        /^bg-primary text-primary-foreground/,
        "bg-[color:var(--tm-button-primary,var(--_tm-zone-primary,var(--primary)))] text-[color:var(--tm-button-foreground,var(--_tm-zone-on-primary,var(--primary-foreground)))]",
      );
    if (variant === "outline")
      s = s
        .replace(
          "border-border bg-background hover:bg-muted",
          "tm-outline dark:focus-visible:border-[color:var(--tm-outline-focus,var(--_tm-zone-ring,var(--ring)))] border-(color:--raised-border) bg-[color:var(--_tm-segment-rest,var(--_tm-frost-outline,var(--tm-outline-base,var(--_tm-zone-control,var(--_tm-outline-tint,var(--_tm-outline-fill))))))] hover:bg-[var(--_tm-outline-active,var(--_tm-outline-hover))]",
        )
        .replace(
          " dark:border-input dark:bg-input/30 dark:hover:bg-input/50",
          "",
        );
    if (["ghost", "outline"].includes(variant))
      s = s.replace(
        "aria-expanded:bg-muted",
        "aria-expanded:bg-[color:var(--tm-button-" +
          variant +
          "-expanded,var(--_tm-zone-active,var(--muted)))]",
      );
    if (variant === "ghost")
      s = s
        .replace(
          "hover:bg-muted ",
          "tm-ghost hover:bg-[var(--_tm-ghost-hover)] ",
        )
        .replace(" dark:hover:bg-muted/50", "");
    if (variant === "destructive")
      s = s
        .replace(
          "hover:bg-destructive/20 ",
          "tm-destructive hover:bg-[var(--_tm-destructive-hover)] ",
        )
        .replace("bg-destructive/10", "bg-[color:var(--_tm-destructive-fill)]")
        .replace(" dark:bg-destructive/20 dark:hover:bg-destructive/30", "");
    if (variant === "link")
      s += " [text-decoration-line:var(--tm-link-decoration,none)]";
  }
  if (!button && part === "base") {
    s = s
      .replaceAll(
        ":bg-muted",
        ":bg-[var(--tm-toggle-active-fill,var(--_tm-zone-active,var(--muted)))]",
      )
      .replace(
        "hover:bg-[var(--tm-toggle-active-fill,var(--_tm-zone-active,var(--muted)))]",
        "hover:bg-muted",
      );
    s +=
      " text-[color:var(--tm-toggle-foreground,var(--_tm-zone-ink,inherit))] aria-pressed:text-[color:var(--tm-toggle-active-foreground,var(--tm-toggle-foreground,var(--_tm-zone-text,inherit)))]";
  }
  if (!button && part === "variant" && kind === "default")
    s =
      s.replace(
        "bg-transparent",
        "bg-[color:var(--tm-toggle-fill,var(--_tm-zone-control,transparent))]",
      ) +
      " border-[length:var(--tm-toggle-edge,0px)] border-[color:var(--tm-toggle-border,transparent)] " +
      shadow("toggle") +
      " aria-pressed:" +
      shadow("toggle-active", v("toggle-shadow", clear));
  if (!button && part === "variant" && variant === "outline")
    s += " " + shadow("action-outline");
  return hover(s, role, variant);
}

// Stock differences are resolved when the presets are built, never at render time.
export function actionTheme(name, light, dark) {
  function set(key, value, mode = light) {
    mode["tm-" + key] = value;
  }
  for (const size of ["xs", "sm"]) {
    const old = "tm-button-radius-" + size;
    if (light[old] != null) {
      set("action-radius-" + size, light[old]);
      delete light[old];
    }
  }
  if (name === "Linear") {
    set("button-clip", "border-box");
    set("action-inset-sm", "2px");
    set("action-inset-xs", "2px");
    set("action-inset", "2px");
    set("action-inset-lg", "2px");
  }
  for (const size of ["sm", "xs"]) {
    const key = "tm-action-leading-" + size;
    if ((size === "sm" && name === "Nova") || name === "Mira")
      delete light[key];
    else light[key] ??= "var(--tm-action-leading)";
  }
  if (name === "Mira") {
    set("group-radius-xs", "calc(var(--radius) - 4px)");
    set("action-button-leading-sm", "var(--tm-action-leading)");
    set("toggle-size-sm", "0.625rem");
    set("toggle-base-leading", "1.3333333333");

    set("button-gap", step(1));
    set("action-inset-sm", step(0.5));
    set("button-svg-xs", step(2.5));
    set("button-svg-sm", step(3));
    set("button-svg", step(3.5));
    set("icon-svg-xs", step(2.5));
    set("icon-svg-sm", step(3));
    set("icon-svg", step(3.5));
    set("toggle-svg-sm", step(3));
    set("action-invalid-width", "2px");
  }
  if (name === "Lyra") set("action-invalid-width", "1px");
  if (!["Nova", "Mira", "Linear"].includes(name))
    set("toggle-svg-sm", step(name === "Sera" ? 3.5 : 4));
  if (["Vega", "Rhea", "Luma", "Maia"].includes(name))
    set("button-svg-sm", step(4));
  if (name === "Vega") {
    set("action-outline-shadow", "0 1px 2px 0 rgb(0 0 0 / 5%)");
    set("switch-shadow", "0 1px 2px 0 rgb(0 0 0 / 5%)");
  }
  if (name === "Rhea") set("toggle-base-padding", step(2.5));
  if (["Rhea", "Luma", "Maia"].includes(name)) set("action-inset-lg", step(1));
  if (["Luma", "Maia"].includes(name)) set("toggle-group-padding", step(3));
  if (["Rhea", "Luma", "Maia", "Sera"].includes(name))
    set("toggle-group-rest-radius", "0px");
  if (name === "Maia") set("toggle-group-radius", "calc(var(--radius) * 2.2)");
  if (name === "Sera") {
    set("button-svg", step(3.5));
    set("button-svg-lg", step(3.5));
    set("toggle-svg", step(3.5));
    set("toggle-svg-lg", step(3.5));
    set("icon-svg", step(3.5));
    set("icon-svg-sm", step(3.5));
    set("icon-svg-lg", step(3.5));
    set("toggle-gap", step(1.5));
    set("action-inset", step(2));
    set("action-inset-xs", step(1));
    set("action-inset-lg", step(3));
    set("toggle-group-padding", step(6));
    set("toggle-group-inset", step(2));
    set("button-group-fill", "transparent");
    set("button-group-border", "transparent");
    set("button-group-bottom", "var(--input)");
    set("action-invalid-width", "2px");
    set("link-decoration", "underline");
    set("switch-inset", step(0.25));
    set(
      "switch-off-border",
      "color-mix(in oklab,var(--input) 50%,transparent)",
    );
  }
  if (name === "Luma") {
    set("thumb-width", step(6));
    set("thumb-width-sm", step(4));
  }
  if (["Rhea", "Luma", "Sera"].includes(name))
    set("switch-on-border", "var(--primary)");
  if (["Rhea", "Luma"].includes(name)) {
    set("switch-edge", "2px");
    set("thumb-clip", "padding-box");
    set(
      "thumb-shadow",
      "0 1px 3px 0 rgb(0 0 0 / 10%), 0 1px 2px -1px rgb(0 0 0 / 10%)",
    );
    set("switch-off-opacity", "90%");
  } else if (name !== "Sera") set("switch-off-opacity", "80%", dark);

  if (["Rhea", "Luma", "Sera"].includes(name)) {
    set("outline-base", "transparent", dark);
    set("outline-active", "30%", dark);
  }
  if (["Mira", "Maia"].includes(name)) {
    if (name === "Mira") set("outline-base", "transparent");
    else set("outline-tint", "30%");
    set("outline-active", "50%");
    if (name === "Mira") set("outline-base", "initial", dark);
    if (name === "Mira") set("outline-active", "30%", dark);
  }
  if (name === "Sera") set("outline-base", "transparent");
  if (["Rhea", "Luma", "Sera", "Maia", "Mira"].includes(name))
    set("outline-edge", "var(--border)", dark);
  else set("outline-focus", "var(--input)", dark);
}
