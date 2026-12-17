// Adapted from tweakcn typography, HSL and shadow controls (Apache-2.0).
import { useId, type ReactNode } from "react"
import { Link2, Unlink2 } from "lucide-react"
import { Accordion } from "@/components/ui/accordion"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Toggle } from "@/components/ui/toggle"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { defaults } from "./defaults"
import {
  controlSize,
  followSpacing,
  overrides,
  type SpacingGroup,
  scale,
  spacing,
  spacingMovement,
  spacingValues,
} from "./scale"
import { decimal } from "./radius"
import { fontKeys, initialHsl, type Adjustments } from "./model"
import { Scale, Section } from "./controls"
import { ColorField } from "./ColorField"
import type { EditorProps } from "./useThemeEditor"

const fonts = {
  "font-sans": [
    "Geist, sans-serif",
    "Inter, sans-serif",
    "Arial, sans-serif",
    "Verdana, sans-serif",
    "Trebuchet MS, sans-serif",
    "Georgia, serif",
  ],
  "font-serif": [
    '"Source Serif 4", serif',
    "Georgia, serif",
    "Times New Roman, serif",
    "Palatino, serif",
  ],
  "font-mono": [
    "JetBrains Mono, monospace",
    "Menlo, monospace",
    "Courier New, monospace",
    "Monaco, monospace",
  ],
}
const labels = {
  "font-sans": "Sans-serif",
  "font-serif": "Serif",
  "font-mono": "Mono",
}

function FontPicker({
  editor,
  name,
}: EditorProps & { name: (typeof fontKeys)[number] }) {
  const id = useId()
  const system = defaults.light[name]
  const value = editor.theme[editor.mode][name]
  const items = Array.from(new Set([system, ...fonts[name], value])).map(
    (font) => ({
      label:
        font === system ? "System" : font.split(",")[0].replaceAll(/["']/g, ""),
      value: font,
    })
  )
  return (
    <div className="flex items-center gap-2">
      <Label
        htmlFor={id}
        className="w-[4.5rem] shrink-0 text-xs whitespace-nowrap text-muted-foreground"
      >
        {labels[name]}
      </Label>
      <Select
        items={items}
        value={value}
        onValueChange={(v) => {
          if (v) editor.edit(name, v)
        }}
      >
        <SelectTrigger id={id} className="min-w-0 flex-1">
          <SelectValue />
        </SelectTrigger>
        <SelectContent alignItemWithTrigger={false}>
          <SelectGroup>
            {items.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    </div>
  )
}

export function Typography({ editor }: EditorProps) {
  return (
    <Accordion
      className="px-4 pb-20 md:pb-5"
      multiple
      defaultValue={["Font Family", "Letter Spacing"]}
    >
      <Section title="Font Family">
        {fontKeys.map((name) => (
          <FontPicker key={name} name={name} editor={editor} />
        ))}
      </Section>
      <Section title="Letter Spacing">
        <Scale
          label="Tracking"
          value={parseFloat(editor.tokens["tracking-normal"])}
          min={-0.5}
          max={0.5}
          step={0.005}
          unit="em"
          onChange={(v) => editor.edit("tracking-normal", decimal(v) + "em")}
        />
      </Section>
      <div
        className="mt-2 flex flex-col gap-3 rounded-lg border p-4"
        style={{ letterSpacing: editor.tokens["tracking-normal"] }}
      >
        {fontKeys.map((name) => (
          <span
            key={name}
            className="text-xl"
            style={{ fontFamily: editor.tokens[name] }}
          >
            Aa Bb Cc 123
          </span>
        ))}
      </div>
      <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
        Embed custom fonts in your app to match this preview. Unavailable fonts
        use the next family in the font stack.
      </p>
    </Accordion>
  )
}

const filters: Record<string, Adjustments> = {
  "Hue invert": { ...initialHsl, hue: 180 },
  Grayscale: { ...initialHsl, saturation: 0 },
  Muted: { ...initialHsl, saturation: 0.6 },
  Vibrant: { ...initialHsl, saturation: 1.4 },
  Dimmer: { ...initialHsl, lightness: 0.8 },
  Brighter: { ...initialHsl, lightness: 1.2 },
}
const shadows: [string, string, number, number, number][] = [
  ["shadow-opacity", "Opacity", 0, 1, 0.01],
  ["shadow-blur", "Blur", 0, 50, 0.5],
  ["shadow-spread", "Spread", -50, 50, 0.5],
  ["shadow-x", "Offset X", -50, 50, 0.5],
  ["shadow-y", "Offset Y", -50, 50, 0.5],
]

const labelsByGroup = {
  spacing: "Spacing",
  padding: "Padding",
  gap: "Gap",
  control: "Control size",
}

function SpacingPair({
  editor,
  group,
  labelAction,
}: EditorProps & { group: SpacingGroup; labelAction?: ReactNode }) {
  const values = spacingValues(editor.tokens, group)
  const movement = spacingMovement(values.x, values.y)
  const linked = editor.links[`${group}Linked`]
  const Link = linked ? Link2 : Unlink2
  const label = labelsByGroup[group]
  const blocked = linked && movement.min >= movement.max
  return (
    <>
      <div className="flex min-w-0 flex-1 items-center gap-1">
        <div className="flex w-12 shrink-0 flex-col items-start">
          <span className="text-xs font-medium text-muted-foreground">
            {label}
          </span>
          {labelAction}
        </div>
        <div className="relative flex w-8 shrink-0 items-center self-stretch">
          <span
            aria-hidden="true"
            data-linked={linked}
            className="absolute inset-y-1/4 right-0 left-3.5 border-y border-input data-[linked=true]:rounded-l-sm data-[linked=true]:border-l"
          />
          <Toggle
            size="sm"
            className="relative px-0"
            pressed={linked}
            onPressedChange={(next) => editor.linkSpacing(group, next)}
            aria-label={
              group === "spacing" ? "Link X and Y" : `Link ${group} X and Y`
            }
            title={
              linked
                ? "Unlink X and Y"
                : "Link X and Y, preserving the difference"
            }
          >
            <Link className="-rotate-90" />
          </Toggle>
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-[4px]">
          {(["x", "y"] as const).map((axis) => (
            <Scale
              key={axis}
              label={label}
              axis={axis}
              unit="rem"
              {...spacing}
              value={values[axis]}
              onChange={(v) => editor.editSpacing(group, axis, v)}
            />
          ))}
        </div>
      </div>

      {(blocked || group === "spacing") && (
        <p className="mt-1 text-xs text-muted-foreground">
          {blocked
            ? "Unlink X and Y to adjust them. Their difference spans the full range."
            : "X sets horizontal spacing. Y sets vertical spacing and control height. Linking keeps the difference."}
        </p>
      )}
    </>
  )
}

function SpacingOverrides({ editor }: EditorProps) {
  const { tokens, theme } = editor
  const groups = (["control", "padding", "gap"] as const).map((group) => ({
    group,
    active: Object.keys(overrides[group]).some(
      (key) =>
        theme.light[key] !== followSpacing || theme.dark[key] !== followSpacing
    ),
  }))
  const count = groups.filter(({ active }) => active).length
  return (
    <Section
      title="Spacing overrides"
      action={
        <span className="ml-auto text-[11px] text-muted-foreground">
          {count ? `${count} active` : "All global"}
        </span>
      }
    >
      {groups.map(({ group, active }) => {
        const label = labelsByGroup[group]
        const reset = active ? (
          <Button
            size="xs"
            variant="link"
            className="px-0 text-[11px]"
            aria-label={`Reset ${label.toLowerCase()}`}
            title="Follow global spacing"
            onClick={() => editor.resetSpacing(group)}
          >
            Reset
          </Button>
        ) : (
          <span className="flex h-6 items-center text-[11px] text-muted-foreground">
            Global
          </span>
        )
        return (
          <div key={group} className="border-b py-1">
            {group === "control" ? (
              <Scale
                label={label}
                labelAction={reset}
                unit="rem"
                {...spacing}
                value={parseFloat(
                  tokens[controlSize] === followSpacing
                    ? tokens.spacing
                    : tokens[controlSize]
                )}
                onChange={(v) => editor.edit(controlSize, decimal(v) + "rem")}
              />
            ) : (
              <SpacingPair group={group} editor={editor} labelAction={reset} />
            )}
          </div>
        )
      })}
      <p className="mt-1 text-xs text-muted-foreground">
        Values follow Spacing until edited. Control size sets height and keeps
        icon buttons square.
      </p>
    </Section>
  )
}

export function Other({ editor }: EditorProps) {
  const { tokens, adjustments, adjust, edit } = editor
  return (
    <Accordion
      className="px-4 pb-20 md:pb-5"
      multiple
      defaultValue={[
        "Scale & spacing",
        "HSL Adjustments",
        ...(editor.target?.name === "shadow-color" ? ["Shadow"] : []),
      ]}
    >
      <Section title="Scale & spacing">
        <Scale
          label="Scale"
          unit="%"
          min={scale.min}
          max={scale.max}
          step={0.5}
          value={parseFloat(tokens[scale.key])}
          onChange={(v) => edit(scale.key, decimal(v) + "%")}
        />
        <SpacingPair group="spacing" editor={editor} />
      </Section>
      <SpacingOverrides editor={editor} />
      <Section title="HSL Adjustments">
        <div className="mb-1 flex items-center gap-2">
          <Select
            items={Object.keys(filters).map((value) => ({
              value,
              label: value,
            }))}
            value={null}
            onValueChange={(v) => {
              if (v) adjust(filters[v])
            }}
          >
            <SelectTrigger size="sm" className="flex-1" aria-label="HSL preset">
              <SelectValue placeholder="Apply preset" />
            </SelectTrigger>
            <SelectContent alignItemWithTrigger={false}>
              <SelectGroup>
                {Object.keys(filters).map((name) => (
                  <SelectItem key={name} value={name}>
                    {name}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          <Button size="sm" variant="ghost" onClick={() => adjust(initialHsl)}>
            Reset HSL
          </Button>
        </div>
        <Scale
          label="Hue"
          unit="°"
          min={-180}
          max={180}
          step={1}
          value={adjustments.hue}
          onChange={(hue) => adjust({ ...adjustments, hue }, "hue")}
        />
        <Scale
          label="Saturation"
          unit="×"
          min={0}
          max={2}
          step={0.01}
          value={adjustments.saturation}
          onChange={(saturation) =>
            adjust({ ...adjustments, saturation }, "saturation")
          }
        />
        <Scale
          label="Lightness"
          unit="×"
          min={0.2}
          max={2}
          step={0.01}
          value={adjustments.lightness}
          onChange={(lightness) =>
            adjust({ ...adjustments, lightness }, "lightness")
          }
        />
      </Section>
      <Section title="Shadow">
        <ColorField editor={editor} name="shadow-color" label="Color" />
        {shadows.map(([name, label, min, max, step]) => {
          const unit = name === "shadow-opacity" ? "" : "px"
          return (
            <Scale
              key={name}
              label={label}
              unit={unit}
              min={min}
              max={max}
              step={step}
              value={parseFloat(tokens[name])}
              onChange={(v) => edit(name, decimal(v) + unit)}
            />
          )
        })}
        <div className="my-4 flex justify-evenly gap-2">
          {["sm", "md", "lg", "xl"].map((size) => (
            <div
              key={size}
              style={{ boxShadow: tokens["shadow-" + size] }}
              className="grid size-10 place-items-center rounded-lg border bg-background text-xs"
            >
              {size}
            </div>
          ))}
        </div>
      </Section>
    </Accordion>
  )
}
