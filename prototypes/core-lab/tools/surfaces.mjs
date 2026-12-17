import { px, py, gx, gy, times } from "./spacing.mjs";
// Maintenance only. Keep the original utility modifiers and let cn merge local classes.
const unit = (n) => "calc(var(--spacing)*" + n + ")";
const zero = "0_0_#0000";
const xl = "var(--radius-xl)";
const x2 = "calc(var(--radius) * 1.8)";
const x3 = "calc(var(--radius) * 2.2)";
const x4 = "calc(var(--radius) * 2.6)";
const md = "max(0px, calc(var(--radius) - 2px))";
const std = "var(--radius)";
const glow = (n, fallback) =>
  "shadow-[shadow:var(--tm-" + n + "-shadow," + fallback + ")]";
const text = (size, leading) => "text-[length:" + size + "]/[" + leading + "]";
const copy = text(
  "var(--tm-surface-size,var(--text-sm))",
  "var(--tm-surface-leading,var(--text-sm--line-height))",
);
const colorMix = "color-mix(in_oklab,var(--foreground)_10%,transparent)";

function thumb(s) {
  const interaction =
    "ring-[length:var(--tm-slider-interaction-width,3px)] ring-[color:color-mix(in_oklab,var(--_tm-zone-ring,var(--ring))_var(--tm-slider-interaction-opacity,50%),transparent)]";
  const state = (prefix) =>
    interaction
      .split(" ")
      .map((c) => prefix + ":" + c)
      .join(" ");
  return s
    .replace(
      "size-3",
      "h-[var(--tm-slider-thumb-height)] w-[var(--tm-slider-thumb-width)] data-vertical:h-[var(--tm-slider-thumb-width)] data-vertical:w-[var(--tm-slider-thumb-height)]",
    )
    .replace(
      "rounded-full border border-ring bg-white ring-ring/50",
      "rounded-[var(--tm-slider-radius,9999px)] border-[length:var(--tm-slider-edge,1px)] border-[color:var(--tm-slider-border,var(--_tm-zone-ring,var(--ring)))] bg-[color:var(--tm-slider-fill,white)] ring-[length:var(--tm-slider-ring,0px)] ring-black/10 " +
        glow("slider", zero),
    )
    .replace("hover:ring-3", state("hover"))
    .replace("active:ring-3", state("active"))
    .replace(
      "focus-visible:ring-3",
      "focus-visible:ring-[length:var(--tm-slider-focus-width,var(--tm-focus-width))] focus-visible:ring-[color:var(--_tm-focus)]",
    );
}

export function focusClasses(file, key, s) {
  if (file === "slider.tsx" && s.includes("hover:ring-3"))
    return "tm-focus " + thumb(s);
  if (file === "sidebar.tsx")
    return s.replace(
      "focus-visible:ring-2",
      "focus-visible:ring-[length:var(--tm-sidebar-focus-width,2px)]",
    );
  if (file === "resizable.tsx")
    return s.replace(
      "focus-visible:ring-1",
      "focus-visible:ring-[length:var(--tm-handle-focus-width,1px)]",
    );
  if (!s.includes("ring-ring/50")) return s;
  const owner = key.split("/")[0];
  let scope;
  if (
    [
      "badgeVariants",
      "CalendarDayButton",
      "itemVariants",
      "ScrollArea",
      "TabsTrigger",
    ].includes(owner)
  )
    scope = "compact";
  if (owner === "toggleVariants") scope = "toggle";
  if (owner === "RadioGroupItem") scope = "radio";
  if (
    [
      "Input",
      "Textarea",
      "InputGroup",
      "InputOTPSlot",
      "NativeSelect",
      "SelectTrigger",
    ].includes(owner)
  )
    scope = "field";
  if (owner === "attachmentVariants") scope = "attachment";
  const width = scope
    ? "var(--tm-" + scope + "-focus-width,var(--tm-focus-width))"
    : "var(--tm-focus-width)";
  const color = scope
    ? "var(--tm-" + scope + "-focus-color,var(--_tm-focus))"
    : "var(--_tm-focus)";
  // Only rewrite the width paired with this focus color. Leave invalid, disabled
  // and grouped ring-0 branches alone, including nested :has() conditions.
  const control = [
    "Input",
    "Textarea",
    "NativeSelect",
    "SelectTrigger",
    "buttonVariants",
  ].includes(owner);
  if (control) s = s.replace("outline-none", "tm-control-focus");
  const next = s.replace(
    /(\S+:)ring-(?:3|1|\[3px\]) \1ring-ring\/50/g,
    (_, prefix) =>
      prefix +
      "ring-[length:" +
      (control ? "var(--tm-control-ring-width," + width + ")" : width) +
      "] " +
      prefix +
      "ring-[color:" +
      color +
      "]",
  );
  return next === s ? s : "tm-focus " + next;
}

function tabs(owner, s) {
  if (owner === "tabsListVariants")
    return s
      .replace(
        "bg-muted",
        "bg-[color:var(--tm-tabs-fill,var(--muted))] gap-[var(--tm-tab-list-gap,0px)]",
      )
      .replace(
        "rounded-lg",
        "rounded-[var(--_tm-tabs-corner,var(--tm-tab-radius,var(--radius)))]",
      )
      .replace(
        "p-[3px]",
        "p-[var(--_tm-tabs-inset,var(--tm-tabs-padding,3px))]",
      )
      .replace(
        "tabs:h-8",
        "tabs:h-[var(--tm-tabs-height,var(--tm-control-height,var(--tm-control-base-height)))]",
      );
  if (owner === "TabsContent") return s.replace("text-sm", copy);
  if (owner !== "TabsTrigger") return s;
  return s
    .replaceAll(
      "data-active:text-foreground",
      "data-active:text-[color:var(--_tm-line-ink,var(--tm-tab-active-foreground,var(--_tm-zone-text,var(--foreground))))]",
    )
    .replace(
      "text-foreground/60",
      "text-[color:var(--tm-tab-rest-foreground,color-mix(in_oklab,var(--_tm-zone-text,var(--foreground))_60%,transparent))]",
    )
    .replace(
      "dark:text-muted-foreground",
      "dark:text-[color:var(--tm-tab-rest-foreground,var(--_tm-zone-muted,var(--muted-foreground)))]",
    )
    .replace("h-[calc(100%-1px)]", "h-[var(--tm-tab-height,calc(100%-1px))]")
    .replace(
      "data-active:bg-background",
      "data-active:bg-[color:var(--tm-tab-active-fill,var(--_tm-zone-active,var(--background)))] data-active:border-[color:var(--tm-tab-active-border,transparent)]",
    )
    .replace(
      "dark:data-active:border-input dark:data-active:bg-input/30",
      "dark:data-active:border-[color:var(--tm-tab-active-border,var(--input))] dark:data-active:bg-[color:var(--tm-tab-active-fill,var(--_tm-zone-active,color-mix(in_oklab,var(--input)_30%,transparent)))]",
    )
    .replace(
      " border border-transparent ",
      " border-[length:var(--tm-control-edge,1px)] border-transparent group-data-[variant=default]/tabs-list:not-data-active:border-[color:var(--tm-tab-rest-border,transparent)] group-data-[variant=default]/tabs-list:not-data-active:bg-[color:var(--tm-tab-rest-fill,transparent)] group-data-[variant=default]/tabs-list:not-data-active:hover:bg-[color:var(--tm-tab-hover,var(--_tm-zone-hover,var(--tm-tab-rest-fill,transparent)))] group-data-[variant=default]/tabs-list:not-data-active:hover:border-[color:var(--tm-tab-hover-border,var(--tm-tab-rest-border,transparent))] group-data-[variant=default]/tabs-list:not-data-active:" +
        glow("tab-rest", zero) +
        " ",
    )
    .replace(
      "rounded-md",
      "rounded-[var(--_tm-tab-corner,var(--tm-tab-trigger-radius,var(--tm-tab-radius,max(0px,calc(var(--radius)_-_2px)))))]",
    )
    .replace(
      "text-sm",
      text(
        "var(--tm-tab-size,var(--text-sm))",
        "var(--tm-tab-leading,var(--text-sm--line-height))",
      ),
    )
    .replace(
      "font-medium",
      "font-[number:var(--tm-tab-weight,500)] tracking-[var(--tm-tab-tracking,normal)] [text-transform:var(--tm-tab-case,none)]",
    )
    .replace("gap-1.5", "gap-[var(--tm-tab-gap," + times(gx, 1.5) + ")]")
    .replace(
      "px-1.5 py-0.5",
      "px-[var(--_tm-tab-x,var(--tm-tab-padding," +
        times(px, 1.5) +
        "))] py-[var(--_tm-tab-y,var(--tm-tab-inset," +
        times(py, 0.5) +
        "))]",
    )
    .replace(/:(pl|pr)-1\b/g, ":$1-[var(--tm-tab-icon-padding," + px + ")]")
    .replace(":size-4", ":size-[var(--tm-tab-icon-size," + unit(4) + ")]")
    .replace(
      "data-active:shadow-sm",
      "data-active:" + glow("tab", "var(--shadow-sm)"),
    );
}

function heading(owner, s) {
  const card = owner === "CardTitle";
  const alert = owner === "AlertDialogTitle";
  const baseSize = "var(--tm-title-size,var(--text-base))";
  const size = card
    ? baseSize
    : "var(--tm-" +
      (alert ? "alert" : "dialog") +
      "-title-size," +
      baseSize +
      ")";
  const leading = card
    ? "var(--tm-card-title-leading,1.375)"
    : alert
      ? "var(--tm-alert-title-leading,1.5)"
      : "var(--tm-dialog-title-leading,1)";
  return s
    .replace(" leading-none", "")
    .replace(" leading-snug", "")
    .replace("text-base", text(size, leading))
    .replace(
      "/card:text-sm",
      "/card:" +
        text(
          "var(--tm-card-title-size-sm,var(--tm-title-size,var(--text-sm)))",
          leading,
        ),
    )
    .replace(
      "font-medium",
      "font-[number:var(--tm-title-weight,500)] tracking-[var(--tm-title-tracking,normal)] [text-transform:var(--tm-title-case,none)]",
    );
}

function card(owner, s) {
  const radius = "var(--tm-card-radius,var(--radius-xl))";
  const inner = "var(--tm-card-inner-radius," + radius + ")";
  s = s.replace(/rounded-([tb])-xl/g, "rounded-$1-[" + inner + "]");
  s = s.replaceAll("px-(--card-spacing)", "px-(--card-inline)");
  if (owner === "CardHeader")
    return s.replace("gap-1 ", "gap-[var(--tm-card-header-gap," + gy + ")] ");
  if (owner === "CardFooter")
    return s.replace(
      "border-t bg-muted/50 p-(--card-spacing)",
      "border-t-[length:var(--tm-card-footer-width,1px)] bg-[color:var(--tm-card-footer-fill,color-mix(in_oklab,var(--muted)_50%,transparent))] px-(--card-inline) py-[var(--tm-card-footer-inset,var(--card-spacing))] [.border-t]:pt-(--card-spacing)",
    );
  return s
    .replace("rounded-xl", "rounded-[" + radius + "]")
    .replace("gap-(--card-spacing)", "gap-(--card-gap)")
    .replace(/\[--card-spacing:--spacing\(([34])\)\]/g, (_, n) => {
      const suffix = n === "3" ? "-sm" : "";
      const size = "var(--tm-card-steps" + suffix + "," + n + ")";
      const length = (axis) =>
        "var(--tm-card-space" + suffix + "," + times(axis, size) + ")";
      const prefix = suffix ? "data-[size=sm]:" : "";
      return [
        "[--card-spacing:" + length(py) + "]",
        "[--card-inline:" + length(px) + "]",
        "[--card-gap:" + length(gy) + "]",
      ].join(" " + prefix);
    })
    .replaceAll(
      "has-data-[slot=card-footer]:pb-0",
      "has-data-[slot=card-footer]:pb-[calc(var(--card-spacing)*var(--tm-card-bottom-factor,0))]",
    );
}

// Only actual surface hosts own elevation. Internal controls can reuse the fill.
const menus = new Set([
  "ComboboxContent",
  "ContextMenuContent",
  "DropdownMenuContent",
  "DropdownMenuSubContent",
  "HoverCardContent",
  "MenubarContent",
  "MenubarSubContent",
  "NavigationMenuPositioner",
  "PopoverContent",
  "SelectContent",
]);
const dialogs = new Set([
  "DialogContent",
  "AlertDialogContent",
  "DrawerContent",
  "SheetContent",
]);
export function surfaceClasses(file, key, s) {
  const owner = key.split("/")[0];
  if (file === "slider.tsx" && s.includes("data-horizontal:h-1 ")) {
    const thickness = "[var(--tm-slider-track-thickness,var(--spacing))]";
    return s
      .replace(
        "rounded-full bg-muted",
        "rounded-[var(--tm-slider-radius,9999px)] bg-[color:var(--tm-slider-track-fill,var(--muted))]",
      )
      .replace("data-horizontal:h-1 ", "data-horizontal:h-" + thickness + " ")
      .replace("data-vertical:w-1", "data-vertical:w-" + thickness);
  }
  if (file === "tabs.tsx") return tabs(owner, s);
  if (owner === "TableRow")
    return s.replace(
      "data-[state=selected]:bg-muted",
      "data-[state=selected]:bg-[color:var(--tm-table-selected-fill,var(--_tm-zone-surface,var(--muted)))]",
    );
  if (owner === "DialogOverlay" || owner === "AlertDialogOverlay")
    return s
      .replace(
        "bg-black/10",
        "bg-[color:var(--tm-overlay-fill,rgb(0_0_0/10%))]",
      )
      .replace(
        "backdrop-blur-xs",
        "backdrop-blur-[var(--tm-overlay-blur,var(--blur-xs))]",
      );
  if (owner === "TooltipContent") {
    if (s.includes("fill-foreground"))
      return (
        s.replace(
          "bg-foreground fill-foreground",
          "bg-[color:var(--_tm-zone-surface,var(--foreground))] fill-[var(--_tm-zone-surface,var(--foreground))]",
        ) + " opacity-[var(--tm-tooltip-arrow-opacity,100%)]"
      );
    return s
      .replace(
        "rounded-md bg-foreground",
        "rounded-[var(--tm-tooltip-radius,var(--radius-md))] bg-[color:var(--tm-tooltip-fill,var(--foreground))]",
      )
      .replace(
        "text-xs text-background",
        "text-[length:var(--tm-tooltip-size,var(--text-xs))]/[var(--text-xs--line-height)] text-[color:var(--tm-tooltip-foreground,var(--_tm-zone-text,var(--background)))] ring-[length:var(--tm-tooltip-width,0px)] ring-[color:var(--tm-tooltip-border,var(--_tm-zone-border,transparent))] " +
          glow("tooltip", zero),
      );
  }
  if (
    /^(SelectItem|(DropdownMenu|ContextMenu|Menubar)(Item|CheckboxItem|RadioItem|SubTrigger))$/.test(
      owner,
    ) &&
    s.includes("cursor-default")
  ) {
    return (
      s
        .replace(
          "rounded-md",
          "rounded-[var(--tm-menu-item-radius,var(--radius-md))]",
        )
        .replace(
          "gap-1.5",
          "gap-[var(--tm-menu-item-gap," + times(gx, 1.5) + ")]",
        )
        .replace(
          /(pl|px)-1.5 /,
          "$1-[var(--tm-menu-item-padding," + times(px, 1.5) + ")] ",
        ) +
      " min-h-[var(--tm-menu-item-height,0px)] font-[number:var(--tm-menu-item-weight,inherit)]"
    );
  }
  if (["DialogTitle", "AlertDialogTitle", "CardTitle"].includes(owner))
    return heading(owner, s);
  if (
    ["DialogDescription", "AlertDialogDescription", "CardDescription"].includes(
      owner,
    )
  )
    return (
      s.replace(
        "text-sm",
        text(
          "var(--tm-description-size,var(--text-sm))",
          "var(--tm-description-leading,var(--text-sm--line-height))",
        ),
      ) + " font-[number:var(--tm-description-weight,inherit)]"
    );
  if (file === "card.tsx") s = card(owner, s);
  if (owner === "SelectScrollUpButton" || owner === "SelectScrollDownButton")
    return s.replace(
      "bg-popover",
      "bg-[color:var(--tm-menu-fill,var(--_tm-zone-surface,var(--popover)))]",
    );
  if (owner === "CommandItem" && s.includes("group/command-item"))
    return (
      s
        .replace(
          "data-selected:bg-muted",
          "data-selected:bg-[color:var(--tm-command-item-active-fill,var(--_tm-zone-active,var(--muted)))]",
        )
        .replace(
          "rounded-sm",
          "rounded-[var(--tm-command-item-radius,var(--radius-sm))]",
        ) +
      " min-h-[var(--tm-command-item-height,0px)] font-[number:var(--tm-command-item-weight,inherit)]"
    );
  if (owner === "CommandInput" && s.startsWith("w-full text-sm"))
    return (
      s +
      " placeholder:text-[color:var(--tm-command-placeholder-color,color-mix(in_oklab,currentColor_50%,transparent))]"
    );
  if (owner === "CommandInput" && s.startsWith("h-8!"))
    return s
      .replace(
        "bg-input/30",
        "bg-[color:var(--tm-command-field-fill,color-mix(in_oklab,var(--input)_30%,transparent))]",
      )
      .replace(
        "h-8!",
        "h-[var(--tm-command-input-height,calc(var(--spacing)*8))]!",
      );
  if (owner === "Command")
    return s.replace(
      "rounded-xl!",
      "rounded-[var(--tm-command-radius,var(--tm-dialog-radius,var(--radius-xl)))]",
    );
  if (!s.includes("bg-popover") && owner !== "Card") return s;
  const role = menus.has(owner)
    ? "menu"
    : dialogs.has(owner)
      ? "dialog"
      : owner === "Card"
        ? "card"
        : null;
  if (!role) return s;
  s = "tm-" + role + " " + s;
  const navigation = owner === "NavigationMenuPositioner";
  if (navigation) s = "tm-navigation-popup " + s;
  const popup = owner === "HoverCardContent" || owner === "PopoverContent";
  let radius =
    role === "menu"
      ? "var(--tm-menu-radius,var(--radius))"
      : "var(--tm-dialog-radius,var(--radius-xl))";
  if (navigation) radius = "var(--tm-navigation-radius," + radius + ")";
  if (popup)
    radius =
      "var(--tm-" +
      (owner === "HoverCardContent" ? "hover-card" : "popover") +
      "-radius," +
      radius +
      ")";
  const original = s.match(/(?:^| )shadow(?:-(md|lg))?(?= |$)/);
  const fallback = original
    ? "var(--shadow-" + (original[1] || "sm") + ")"
    : zero;
  const sharedShadow =
    "var(--tm-" + role + "-shadow,var(--tm-surface-shadow," + fallback + "))";
  const elevation = navigation
    ? glow("navigation", sharedShadow)
    : owner.endsWith("SubContent")
      ? glow("submenu", sharedShadow)
      : "shadow-[shadow:" + sharedShadow + "]";
  let border =
    "var(--tm-" +
    role +
    "-border,var(--tm-surface-border,var(--_tm-zone-border," +
    colorMix +
    ")))";
  if (owner === "DropdownMenuContent")
    border = "var(--tm-dropdown-border," + border + ")";
  return (
    s
      .replace(
        /rounded-([tblr]-)?(?:lg|xl)\b/g,
        (_, side = "") => "rounded-" + side + "[" + radius + "]",
      )
      .replace(
        "ring-1 ",
        "ring-[length:var(--tm-" +
          role +
          "-width,var(--tm-surface-width,1px))] ",
      )
      .replace("ring-foreground/10", "ring-[color:" + border + "]")
      .replace(
        /bg-(popover|card)\b/,
        role === "menu"
          ? "bg-[color:var(--tm-menu-fill,var(--_tm-glass,var(--_tm-zone-surface,var(--$1))))]"
          : "bg-[color:var(--_tm-frost-panel,var(--tm-" +
              role +
              "-fill,var(--_tm-zone-surface,var(--$1))))]",
      )
      .replace(/\btext-sm\b/, copy)
      .replace(
        / p-(1|2\.5|4) /,
        (_, n) =>
          " p-[var(--tm-" +
          (popup ? "popover" : role) +
          "-padding," +
          times(py, n) +
          "_" +
          times(px, n) +
          ")] ",
      )
      .replace(/ shadow(?:-md|-lg)?(?= |$)/, "") +
    " " +
    elevation
  );
}

// The registry's elevation steps expressed in the editor's editable layer format.
const shadows = {
  xs: "0px 1px 2px 0px rgb(0 0 0 / 5%)",
  sm: "0px 1px 3px 0px rgb(0 0 0 / 10%), 0px 1px 2px -1px rgb(0 0 0 / 10%)",
  md: "0px 4px 6px -1px rgb(0 0 0 / 10%), 0px 2px 4px -2px rgb(0 0 0 / 10%)",
  lg: "0px 10px 15px -3px rgb(0 0 0 / 10%), 0px 4px 6px -4px rgb(0 0 0 / 10%)",
  xl: "0px 20px 25px -5px rgb(0 0 0 / 10%), 0px 8px 10px -6px rgb(0 0 0 / 10%)",
  xxl: "0px 25px 50px -12px rgb(0 0 0 / 25%)",
};
const none = "0 0 #0000";
const border = (opacity) =>
  "color-mix(in oklab, var(--foreground) " + opacity + "%, transparent)";
const compactSize = "var(--text-xs)";
const small = "var(--text-sm)";
const large = "var(--text-lg)";
const flat = "0px";
const pill = "9999px";

export function surfaceTheme(name, light, dark) {
  const set = (settings, mode = light) => {
    for (const [k, v] of Object.entries(settings)) mode["tm-" + k] = v;
  };
  const sliderWidth =
    { Vega: 4, Maia: 4, Rhea: 4, Luma: 4 }[name] ||
    parseFloat(light["tm-focus-width"]);
  set({
    "slider-interaction-width": sliderWidth + "px",
    "slider-interaction-opacity": light["tm-focus-opacity"],
  });
  if (sliderWidth !== parseFloat(light["tm-focus-width"]))
    set({ "slider-focus-width": sliderWidth + "px" });
  if (name === "Linear") {
    set({ "tab-leading": "1.4" });
    return;
  }
  const compact = ["Mira", "Lyra"].includes(name);
  const soft = ["Rhea", "Luma"].includes(name);
  const sharp = ["Sera", "Lyra"].includes(name);
  const broad = soft || name === "Maia";
  const standard = ["Nova", "Mira", "Lyra"].includes(name);
  set({
    "menu-radius": sharp
      ? flat
      : name === "Vega"
        ? md
        : name === "Luma"
          ? x3
          : broad
            ? x2
            : std,
    "dialog-radius": sharp
      ? flat
      : name === "Rhea"
        ? "min(" + x4 + ", 24px)"
        : broad
          ? x4
          : xl,
    "attachment-focus-width": "1px",
  });
  if (!standard) set({ "dialog-padding": unit(6), "popover-padding": unit(4) });
  if (name === "Luma" || name === "Sera") set({ "menu-padding": unit(1.5) });
  if (soft || name === "Maia") {
    set({ "menu-border": border(5), "dialog-border": border(5) });
    if (soft) {
      set({
        "card-border": border(5),
        "card-shadow": name === "Luma" ? shadows.md : shadows.sm,
        "menu-shadow": shadows.lg,
        "dialog-shadow": shadows.xl,
      });
      set(
        {
          "card-border": border(10),
          "menu-border": border(10),
          "dialog-border": border(10),
        },
        dark,
      );
    } else {
      set({ "dropdown-border": border(10) }, dark);
      set({
        "navigation-shadow": shadows.sm,
        "menu-shadow": shadows.xxl,
        "card-inner-radius": xl,
      });
    }
  }
  if (name === "Vega")
    set({
      "card-shadow": shadows.xs,
      "navigation-radius": std,
      "hover-card-radius": std,
    });
  if (name === "Rhea")
    set({
      "popover-radius": x3,
      "hover-card-radius": x3,
      "navigation-radius": x3,
      "command-radius": x3,
      "sidebar-focus-width": "3px",
    });
  if (name === "Mira") set({ "navigation-radius": xl });
  if (name === "Mira" || name === "Sera") set({ "submenu-shadow": shadows.md });
  if (name === "Sera")
    set({
      "card-shadow": shadows.sm,
      "card-border": border(5),
      "dialog-shadow": shadows.md,
      "navigation-shadow": shadows.md,
    });
  if (name !== "Nova" && name !== "Lyra")
    set({
      "card-footer-width": flat,
      "card-footer-inset": flat,
      "card-bottom-factor": "1",
    });
  if (name !== "Nova") set({ "card-footer-fill": "transparent" });
  if (compact)
    set({
      "surface-size": compactSize,
      "surface-leading": "1.625",
      "description-size": compactSize,
      "description-leading": "1.625",
      "title-size": small,
      "dialog-title-leading": "var(--text-sm--line-height)",
      "alert-title-leading": "var(--text-sm--line-height)",
    });
  if (name !== "Nova")
    set({
      "card-title-leading": compact ? "var(--text-sm--line-height)" : "1.5",
    });
  if (broad) set({ "card-title-size-sm": "var(--text-base)" });
  if (name === "Vega" || broad)
    set({
      "alert-title-size": large,
      "alert-title-leading": "var(--text-lg--line-height)",
    });
  if (name === "Sera")
    set({
      "title-size": large,
      "title-weight": "600",
      "title-case": "uppercase",
      "title-tracking": "0.05em",
      "card-title-leading": "var(--text-lg--line-height)",
      "alert-title-leading": "var(--text-lg--line-height)",
      "description-leading": "1.625",
    });
  if (soft || name === "Vega" || name === "Maia")
    set({
      "slider-thumb-height": unit(4),
      "slider-thumb-width": unit(name === "Luma" ? 6 : 4),
      "slider-shadow": soft ? shadows.md : shadows.sm,
      "slider-border": "var(--primary)",
    });
  if (soft || name === "Maia" || name === "Sera")
    set({ "card-header-gap": unit(name === "Maia" ? 2 : 1.5) });
  const trackSteps = { Vega: 1.5, Luma: 2, Maia: 3, Sera: 0.5 };
  if (trackSteps[name])
    set({ "slider-track-thickness": unit(trackSteps[name]) });
  if (soft || name === "Sera")
    set({
      "slider-track-fill":
        "color-mix(in oklab, var(--input) " +
        (soft ? 90 : 50) +
        "%, transparent)",
    });
  if (soft) {
    set({ "slider-edge": flat, "slider-ring": "1px" });
    set({ "tab-active-border": "transparent" }, dark);
  }
  if (name === "Sera")
    set({
      "slider-edge": flat,
      "slider-fill": "var(--primary)",
      "field-focus-width": flat,
    });
  if (sharp) set({ "slider-radius": flat, "tab-radius": flat });
  if (name === "Mira") set({ "slider-radius": md, "tabs-height": unit(8) });
  if (name === "Rhea") set({ "slider-radius": x2, "tab-radius": x2 });
  if (name === "Maia")
    set({ "slider-radius": x4, "tab-radius": x4, "tab-trigger-radius": xl });
  if (name === "Luma") set({ "tab-radius": pill });
  if (name === "Luma" || name === "Sera")
    set({ "tabs-padding": "var(--spacing)", "tab-gap": unit(2) });
  if (compact || name === "Sera")
    set({
      "tab-size": compactSize,
      "tab-leading": "var(--text-xs--line-height)",
    });
  if (name === "Vega" || name === "Maia")
    set({
      "tab-padding": unit(2),
      "tab-inset": "var(--spacing)",
      "tab-icon-padding": unit(1.5),
    });
  if (name === "Luma")
    set({
      "tab-padding": unit(3),
      "tab-inset": "var(--spacing)",
      "tab-icon-padding": unit(2),
    });
  if (name === "Sera")
    set({
      "tab-padding": unit(4),
      "tab-inset": unit(1.5),
      "tab-icon-padding": unit(2.5),
      "tab-weight": "600",
      "tab-case": "uppercase",
      "tab-tracking": "0.05em",
    });
  if (name === "Mira" || name === "Sera") set({ "tab-icon-size": unit(3.5) });
  if (name !== "Nova" && name !== "Vega") set({ "tab-shadow": none });
  if (compact) set({ "tab-vertical-inset": unit(1.25) });
  if (soft) set({ "tab-vertical-padding": unit(3) });
  if (name === "Rhea")
    set({
      "tabs-vertical-padding": "var(--spacing)",
      "tab-icon-padding": unit(1.5),
    });
  if (name === "Luma") set({ "tab-vertical-radius": x2 });
  if (name === "Maia")
    set({ "tab-vertical-padding": unit(2.5), "tabs-vertical-radius": x2 });
  if (name === "Maia" || name === "Luma")
    set({ "tab-vertical-inset": unit(1.5) });
  if (name === "Sera") set({ "tab-vertical-inset": unit(2) });
  if (name === "Lyra") set({ "menu-padding": flat });
  if (name === "Vega") set({ "dialog-title-size": small });
  if (light["tm-focus-width"] !== "3px")
    set({ "compact-focus-width": "3px", "toggle-focus-width": "3px" });
  if (light["tm-focus-opacity"] !== "50%")
    set({
      "compact-focus-color":
        "color-mix(in oklab, var(--_tm-zone-ring,var(--ring)) 50%, transparent)",
    });
  if (compact) set({ "radio-focus-width": "3px" });
  if (name === "Mira")
    set({
      "radio-focus-color":
        "color-mix(in oklab, var(--_tm-zone-ring,var(--ring)) 50%, transparent)",
      "toggle-focus-color":
        "color-mix(in oklab, var(--_tm-zone-ring,var(--ring)) 50%, transparent)",
    });
}
