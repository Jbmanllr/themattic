import { NO_SHADOW_UTILITY, typed, v } from "./css-helpers.mjs"
import { gx, px, py } from "./spacing.mjs"

/** @param {string} field */
const fieldInset = (field) => v(field + "-padding", v("field-padding"))

const FIELD_OWNERS = [
  "Input",
  "Textarea",
  "InputGroup",
  "NativeSelect",
  "SelectTrigger",
]

/**
 * @param {import("./token-plan.mjs").ParsedSite} site
 * @param {import("./token-plan.mjs").TokenPlan} plan
 */
export function fieldClasses(site, plan) {
  const { role, owner, group, kind } = site

  if (owner === "SelectTrigger" && group === "className") {
    plan.replace(
      "size-4",
      "size-[" + v("select-icon-size", "calc(var(--spacing)*4)") + "]"
    )
  }
  if (
    owner === "NativeSelect" &&
    group === "className" &&
    plan.startsWith("pointer-events-none")
  ) {
    plan.replace(
      "size-4",
      "size-[" + v("select-icon-size", "calc(var(--spacing)*4)") + "]"
    )
  }
  if (FIELD_OWNERS.includes(owner) && plan.has("border-input")) {
    const select = owner.includes("Select")
    const isSelectTrigger = owner === "SelectTrigger"
    const edgeVar = select ? "--_tm-select-edge" : "--_tm-edges"
    const fillVar = select ? "--_tm-select-bg" : "--_tm-fill"
    const focusVar = select ? "--_tm-select-focus" : "--_tm-field-focus"
    // Keep the actual declarations in Tailwind. A plain local h-*, rounded-* or
    // bg-* can replace them even when a size or a mode selected their value.
    plan.add("tm-field")
    if (select) plan.add("tm-select")
    if (plan.has("border")) {
      plan.replace("border", "border-[length:" + v("control-edge", "1px") + "]")
      plan.replace(
        "border-input",
        isSelectTrigger
          ? "border-(color:--_tm-raised-border)"
          : "border-[color:var(--_tm-hover-edge,var(" + edgeVar + "))]"
      )
    }
    plan.replace("bg-transparent", "bg-[color:var(" + fillVar + ")]", {
      firstOnly: true,
    })
    plan.remove("dark:bg-input/30")
    plan.replace("rounded-lg", "rounded-[var(--_tm-field-radius)]", {
      firstOnly: true,
    })
    plan.replaceLast(/(^|.*:)text-sm$/, "$1" + typed("var(--_tm-type)"))
    plan.replace(
      /^(.*)disabled:bg-input\/50$/,
      "$1disabled:bg-[color:var(--_tm-disabled-fill)]"
    )
    plan.remove("dark:disabled:bg-input/80")
    plan.replace(
      "focus-visible:border-ring",
      "focus-visible:border-[color:var(" + focusVar + ")]"
    )
    plan.replace(
      "aria-invalid:border-destructive",
      "aria-invalid:border-[color:var(--_tm-field-invalid)]"
    )
    plan.remove("dark:aria-invalid:border-destructive/50")
    plan.replace(
      "aria-invalid:ring-3",
      "aria-invalid:ring-[length:" + v("field-invalid-width", "3px") + "]"
    )
    if (select) {
      const native = owner === "NativeSelect"
      plan.replace(
        /^(?:data-\[size=default\]:)?h-8$/,
        "h-[var(--_tm-select-height)]",
        { firstOnly: true }
      )
      plan.remove("data-[size=sm]:h-7")
      plan.remove("data-[size=sm]:rounded-[min(var(--radius-md),10px)]")
      plan.replace("pl-2.5", "pl-[var(--_tm-select-start)]")
      plan.replace(
        /^pr-(?:2|8)$/,
        native
          ? "pr-[" + v("native-select-inset", "calc(" + px + "*8)") + "]"
          : "pr-[var(--_tm-select-end)]"
      )
      plan.replace(/^py-(?:1|2)$/, "py-[var(--_tm-select-y)]")
      plan.remove("data-[size=sm]:py-0.5")
      plan.replace(
        "dark:hover:bg-input/50",
        "hover:bg-[color:" +
          v(
            role + "-hover",
            v(
              "action-neutral-hover",
              "var(--_tm-zone-hover,var(--_tm-select-hover))"
            )
          ) +
          "]"
      )
      plan.add(
        "font-[number:" + v("select-weight", "400") + "]",
        "text-[color:" +
          v("select-foreground", "var(--_tm-zone-ink,inherit)") +
          "]"
      )
    } else {
      plan.replace(
        "h-8",
        "h-[" +
          v(
            "input-height",
            v(
              "control-height",
              v("input-base-height", v("control-base-height"))
            )
          ) +
          "]"
      )
      plan.replace("px-2.5", "px-[" + fieldInset("input") + "]")
      plan.replace("py-1", "py-[" + v("input-padding-y", py) + "]")
      plan.replace(
        "py-2",
        "py-[" + v("textarea-padding-y", "calc(" + py + "*2)") + "]"
      )
      plan.replace(
        "text-base",
        typed(
          v("field-mobile-size", "var(--text-base)"),
          v("field-mobile-leading", "var(--text-base--line-height,1.5)")
        )
      )
      if (owner === "InputGroup") {
        plan.replace(
          /^(.*)(pl|pr)-1\.5$/,
          "$1$2-[" + v("input-gap", "calc(" + gx + "*1.5)") + "]"
        )
        plan.add("bg-[color:var(--_tm-fill)]")
      } else {
        plan.add(
          "font-[number:" + v("input-weight", "400") + "]",
          "tracking-[" + v("input-tracking", "normal") + "]"
        )
      }
    }
    const shadow = v("field-shadow", v("control-shadow", NO_SHADOW_UTILITY))
    if (isSelectTrigger) {
      plan.add("tm-raised", "shadow-(shadow:--_tm-raised-shadow)")
    } else {
      plan.add(
        "shadow-[shadow:" + (select ? v("select-shadow", shadow) : shadow) + "]"
      )
    }
  }
  if (owner === "inputGroupAddonVariants" && group === "base") {
    plan.replace(
      "text-sm",
      typed(v("field-size", "var(--text-sm)"), v("field-leading", "20px"))
    )
    plan.replace("gap-2", "gap-[" + v("addon-gap", "calc(" + gx + "*2)") + "]")
    plan.replace(
      "py-1.5",
      "py-[" + v("addon-inset", "calc(" + py + "*1.5)") + "]"
    )
  }
  if (owner === "InputGroupTextarea") {
    plan.replace(
      "py-2",
      "py-[" + v("group-textarea-inset", "calc(" + py + "*2)") + "]"
    )
  }
  if (owner === "inputGroupAddonVariants" && group === "align") {
    plan.replace(
      /^(.*)(pt|pb)-2$/,
      "$1$2-[" + v("addon-padding-y", "calc(" + py + "*2)") + "]"
    )
    plan.replace(/^(pl|pr|px)-2(?:\.5)?$/, "$1-[" + fieldInset("input") + "]", {
      firstOnly: true,
    })
    plan.remove(/^has-\[>(?:button|kbd)\]:m[lr]-\[-[.\d]+rem\]$/)
  }
  if (owner === "InputGroupInput") plan.add("h-full")
  if (owner === "inputGroupButtonVariants" && group === "size") {
    const sizeUnit = kind?.includes("xs") ? "xs" : "sm"
    const h =
      "[min(" +
      v("control-height-" + sizeUnit) +
      ",calc(" +
      v(
        "input-height",
        v("control-height", v("input-base-height", v("control-base-height")))
      ) +
      "_-_4px))]"
    plan.replace(/^(h|size)-\d+$/, "$1-" + h)
    plan.replace(
      "rounded-[calc(var(--radius)-3px)]",
      "rounded-[max(0px,calc(" +
        v("input-radius", v("control-radius")) +
        "_-_3px))]"
    )
    if (kind === "sm") plan.add("h-" + h)
  }
  if (owner === "Label") {
    plan.replace(
      "text-sm",
      typed(
        v("label-size", "var(--text-sm)"),
        "var(--text-sm--line-height,1.42857)"
      )
    )
    plan.replace(
      "font-medium",
      "font-[number:" + v("label-weight", "500") + "]"
    )
  }
  if (owner === "Checkbox") {
    plan.replace(
      "size-4",
      "size-[" + v("checkbox-size", "calc(var(--spacing)*4)") + "]"
    )
    plan.replace(
      /^(.*)border-input$/,
      "$1border-[color:" +
        v("checkbox-border", "var(--_tm-zone-field-edge,var(--input))") +
        "]"
    )
    plan.replace(
      "dark:bg-input/30",
      "dark:bg-[color:" +
        v("checkbox-fill", "color-mix(in_oklab,var(--input)_30%,transparent)") +
        "]"
    )
    plan.replace(
      "rounded-[4px]",
      "rounded-[" +
        v("checkbox-radius", "min(4px,calc(var(--radius)*0.5))") +
        "]"
    )
  }
}
