// Adapted from tweakcn typography, HSL and shadow controls (Apache-2.0).
import { useId } from "react"
import { Accordion } from "@/components/ui/accordion"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { defaults } from "./defaults"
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
        className="w-16 shrink-0 text-xs text-muted-foreground"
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
          onChange={(v) => editor.edit("tracking-normal", v + "em")}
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

export function Other({ editor }: EditorProps) {
  const { tokens, adjustments, adjust, edit } = editor
  return (
    <Accordion
      className="px-4 pb-20 md:pb-5"
      multiple
      defaultValue={[
        "HSL Adjustments",
        "Radius",
        ...(editor.target?.name === "shadow-color" ? ["Shadow"] : []),
      ]}
    >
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
      <Section title="Radius">
        <Scale
          label="Radius"
          unit="rem"
          min={0}
          max={5}
          step={0.025}
          value={parseFloat(tokens.radius)}
          onChange={(v) => edit("radius", v + "rem")}
        />
      </Section>
      <Section title="Spacing">
        <Scale
          label="Spacing"
          unit="rem"
          min={0.15}
          max={0.35}
          step={0.01}
          value={parseFloat(tokens.spacing)}
          onChange={(v) => edit("spacing", v + "rem")}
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
              onChange={(v) => edit(name, v + unit)}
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
